"""抓取行情 → 計算 → 寫入 site/data。任何一個來源失敗都不會用假資料頂替。"""
import datetime as dt
import json
import sys
import time
from collections import Counter
from pathlib import Path
from zoneinfo import ZoneInfo

import requests
import yfinance as yf

sys.path.insert(0, str(Path(__file__).parent))
import analyze as A
import history as H
import universe as U
from config import INDICES, MACRO, MARKET_NAME, STOCKS

DATA = Path(__file__).resolve().parent.parent / "site" / "data"
TPE, NY = ZoneInfo("Asia/Taipei"), ZoneInfo("America/New_York")
# 收盤後多久才採用當日資料，避免把盤中價當收盤價
CLOSE = {"tw": (TPE, dt.time(13, 45)), "us": (NY, dt.time(16, 20))}


def download(symbols, tries=3, wait=20, quiet=False):
    """回傳 {代號: [(date, close), ...]}，缺漏的重試三次。"""
    got = {}
    for i in range(tries):
        todo = [x for x in symbols if x not in got]
        if not todo:
            break
        if i:
            time.sleep(wait * i)
        try:
            df = yf.download(todo, period="15mo", interval="1d", auto_adjust=False, group_by="ticker", threads=2, progress=False)
        except Exception as e:  # noqa: BLE001
            print("download error", e)
            continue
        for x in todo:
            try:
                col = df[x]["Close"].dropna()
            except KeyError:
                continue
            if len(col) < 65:
                if not quiet:
                    print("bars", x, len(col))
            else:
                got[x] = [(k.date(), float(v)) for k, v in col.items()]
    miss = [x for x in symbols if x not in got]
    if miss:
        print("missing:", len(miss), miss[:20])
    for d, n in [] if quiet else Counter(r[-1][0] for r in got.values()).most_common():
        print("最後日期", d, n, [k for k in got if got[k][-1][0] == d][:8])
    return got


def full_history(sym, mk):
    df = yf.download(sym, period="max", interval="1d", auto_adjust=False, progress=False, multi_level_index=False)
    return settled([(k.date(), float(v)) for k, v in df["Close"].dropna().items()], mk)


def settled(rows, mk):
    tz, t = CLOSE[mk]
    now = dt.datetime.now(tz)
    rows = [r for r in rows if r[0] < now.date() or (r[0] == now.date() and now.time() >= t)]
    return A.unsplit(rows) if mk == "tw" else rows


def twse(path, base="fund", **params):
    for i in range(3):
        try:
            r = requests.get(f"https://www.twse.com.tw/rwd/zh/{base}/{path}", params={**params, "response": "json"},
                             headers={"User-Agent": "Mozilla/5.0 (stock-daily)"}, timeout=30)
            j = r.json()
            return j if j.get("stat") == "OK" else None
        except (requests.RequestException, ValueError) as e:
            print("twse", path, type(e).__name__, e)
            time.sleep(6)
    return None


def num(x):
    return int(str(x).replace(",", ""))


def institutions(day):
    """三大法人買賣金額（元）與個股外資買賣超（張）。"""
    d = day.strftime("%Y%m%d")
    total, per = None, {}
    j = twse("BFI82U", type="day", dayDate=d)
    if j and str(j.get("date")) == d:
        row = {r[0]: num(r[3]) for r in j["data"]}
        print("BFI82U", d, row)
        total = {
            "dealer": sum(v for k, v in row.items() if k.startswith("自營商")),
            "trust": row["投信"],
            "foreign": next(v for k, v in row.items() if k.startswith("外資及陸資")),
            "total": row["合計"],
        }
    time.sleep(4)
    j = twse("T86", date=d, selectType="ALLBUT0999")
    if j and str(j.get("date")) == d:
        col = next(i for i, f in enumerate(j["fields"]) if f.startswith("外陸資買賣超股數"))
        per = {r[0].strip(): round(num(r[col]) / 1000) for r in j["data"]}
    return total, per


def twse_quotes(day):
    """證交所每日收盤行情：[(代號, 名稱, 成交金額, 收盤價)]"""
    d = day.strftime("%Y%m%d")
    j = twse("MI_INDEX", base="afterTrading", date=d, type="ALLBUT0999")
    if not j or str(j.get("date")) != d:
        return []
    for tb in j.get("tables", []):
        f = tb.get("fields") or []
        if "證券代號" in f and "收盤價" in f:
            k = [f.index(x) for x in ("證券代號", "證券名稱", "成交金額", "收盤價")]
            return [(r[k[0]].strip(), r[k[1]].strip(), U.flt(r[k[2]]), U.flt(r[k[3]])) for r in tb["data"]]
    return []


def fill_tw(px):
    """只在缺少的剛好是最近一個交易日時補上，不跨日猜測。"""
    ix = settled(px.get(INDICES["tw"][0][0], []), "tw")
    if len(ix) < 2:
        return []
    last, prev = ix[-1][0], ix[-2][0]
    lag = [(s, c) for s, c, *_ in STOCKS["tw"] if (r := settled(px.get(s, []), "tw")) and r[-1][0] == prev]
    rows = twse_quotes(last)
    off = {r[0]: r[3] for r in rows if r[3]}
    for sym, code in lag:
        if code in off:
            px[sym] = settled(px[sym], "tw") + [(last, off[code])]
            print("證交所收盤價補上", code, off[code])
    time.sleep(4)
    return rows


def write(p, obj):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False), encoding="utf-8")


def build(mk, px, macro, adr):
    idx, chart, dates = [], None, None
    for sym, name in INDICES[mk]:
        rows = settled(px.get(sym, []), mk)
        if len(rows) < 65:
            continue
        # 所有報價以主要指數的日期為準
        if dates is None:
            if sym != INDICES[mk][0][0]:
                return None
            dates = rows[-1][0]
            c = [r[1] for r in rows]
            n = min(252, len(c))
            chart = {"name": name, "dates": [r[0].isoformat() for r in rows[-n:]], "close": [round(x, 2) for x in c[-n:]]}
            for k in (20, 60):
                chart[f"ma{k}"] = [A.rnd(A.sma(c[:i + 1], k)) for i in range(len(c) - n, len(c))]
        if rows[-1][0] == dates:
            idx.append({"name": name, **A.metrics([r[1] for r in rows])})
    if not dates:
        return None
    total, per = institutions(dates) if mk == "tw" else (None, {})
    stocks, absent = [], []
    for sym, code, name, sector in STOCKS[mk]:
        rows = settled(px.get(sym, []), mk)
        if len(rows) < 65 or rows[-1][0] != dates:
            absent.append(name)
            continue
        c = [r[1] for r in rows]
        m = A.metrics(c)
        stocks.append({"code": code, "name": name, "sector": sector, **m, "trend": A.trend(m),
                       "spark": [round(x, 2) for x in c[-60:]], "foreign": per.get(code)})
    if len(stocks) < len(STOCKS[mk]) * .6:
        print(mk, "個股資料不足，不更新", len(stocks))
        return None
    rep = A.report(mk, idx, stocks, macro, total, adr)
    return {"market": mk, "name": MARKET_NAME[mk], "date": dates.isoformat(), "indices": idx, "chart": chart,
            "stocks": stocks, "inst": total, "absent": absent, "report": rep}, per


def main():
    syms = [s for m in INDICES.values() for s, _ in m] + list(MACRO) + [s[0] for m in STOCKS.values() for s in m]
    px = download(syms)
    rows = fill_tw(px)
    macro = {k: {"name": n, **A.metrics([v for _, v in settled(px[k], "us")])} for k, n in MACRO.items() if k in px}
    adr = None
    a, b = settled(px.get("TSM", []), "us"), settled(px.get("2330.TW", []), "tw")
    if a and b and "TWD=X" in macro:  # 1 ADR = 5 股普通股
        adr = {"premium": A.rnd((a[-1][1] * macro["TWD=X"]["close"] / 5 / b[-1][1] - 1) * 100, 1),
               "us_date": a[-1][0].isoformat(), "tw_date": b[-1][0].isoformat()}
    ok, todo = 0, []
    ipath = DATA / "archive" / "index.json"
    index = json.loads(ipath.read_text("utf-8")) if ipath.exists() else []
    for mk in ("tw", "us"):
        try:
            res, per = build(mk, px, macro, adr) or (None, {})
        except Exception as e:  # noqa: BLE001  單一市場失敗不影響另一個
            print(mk, "failed:", repr(e))
            res = None
        if not res:
            print(mk, "保留上一次資料")
            continue
        ok += 1
        write(DATA / f"{mk}.json", res)
        key = f"{mk}-{res['date']}"
        write(DATA / "archive" / f"{key}.json", {k: res[k] for k in ("market", "name", "date", "indices", "report")})
        index = [x for x in index if x["key"] != key] + [{"key": key, "market": mk, "date": res["date"], "headline": res["report"]["headline"]}]
        todo.append((mk, per))
        print(key, res["report"]["headline"], "| 個股", len(res["stocks"]), "| 法人", bool(res["inst"]), "| 缺", res["absent"])
    if not ok:
        sys.exit("兩個市場都沒有取得資料，網站維持上一次內容")
    index.sort(key=lambda x: (x["date"], x["market"]), reverse=True)
    write(ipath, index)
    write(DATA / "meta.json", {"updated": dt.datetime.now(TPE).isoformat(timespec="minutes"), "macro": macro, "sources": A.SRC})
    for mk, _ in todo:
        try:
            sym, name = INDICES[mk][0]
            rows_h = full_history(sym, mk)
            if rows_h[-1][0] != settled(px[sym], mk)[-1][0]:
                raise ValueError(f"完整歷史只到 {rows_h[-1][0]}")
            res = H.build(mk, name, rows_h)
            write(DATA / f"history-{mk}.json", res)
            print("歷史對照", mk, res["from"], res["days"], res["summary"], [(m["start"], m["end"], m["gap"], m["cor"], m["a60"], m["events"]) for m in res["matches"]], "事件", len(res["events"]))
        except Exception as e:  # noqa: BLE001
            print("歷史對照", mk, "failed:", repr(e))
    for mk, per in todo:
        try:
            ix = settled(px[INDICES[mk][0][0]], mk)
            write(*U.update(mk, ix[-1][0], ix[-2][0], px, download, settled, rows, per, DATA))
        except Exception as e:  # noqa: BLE001  自選股資料失敗不影響每日解析
            print("股票池", mk, "failed:", repr(e))


if __name__ == "__main__":
    main()
