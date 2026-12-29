"""抓取行情 → 計算 → 寫入 site/data。任何一個來源失敗都不會用假資料頂替。"""
import datetime as dt
import json
import os
import sys
import time
from collections import Counter
from pathlib import Path
from zoneinfo import ZoneInfo

import requests
import yfinance as yf

sys.path.insert(0, str(Path(__file__).parent))
import analyze as A
import fundamentals as F
import history as H
import swat as W
import tops as T
import universe as U
from config import ETFS, INDICES, MACRO, MARKET_NAME, STOCKS

DATA = Path(__file__).resolve().parent.parent / "site" / "data"
TPE, NY = ZoneInfo("Asia/Taipei"), ZoneInfo("America/New_York")
# 收盤後多久才採用當日資料，避免把盤中價當收盤價
EXTRA = ["2330.TW", "TSM", "VOO", "009816.TW", "^VIX3M"]
PICKED = {}
BARS = {}  # {代號: {日期: (開, 高, 低, 量)}}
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
                BARS[x] = {k.date(): tuple(None if v != v else float(v) for v in r) for k, r in zip(df.index, df[x][["Open", "High", "Low", "Volume"]].values)}
    miss = [x for x in symbols if x not in got]
    if miss:
        print("missing:", len(miss), miss[:20])
    for d, n in [] if quiet else Counter(r[-1][0] for r in got.values()).most_common():
        print("最後日期", d, n, [k for k in got if got[k][-1][0] == d][:8])
    return got


def full_history(sym, mk):
    df = yf.download(sym, period="max", interval="1d", auto_adjust=False, progress=False, multi_level_index=False)
    rows = [(k.date(), float(v)) for k, v in df["Close"].dropna().items()]
    return settled(rows, mk)


def extend(rows, recent):
    """長期歷史缺最近幾天時，用已補齊的近期資料接上。"""
    return rows + [r for r in recent if r[0] > rows[-1][0]]


def saved(name):
    p = DATA / name
    return json.loads(p.read_text("utf-8")) if p.exists() else {}


def is_older(name, date):
    """避免資料來源倒退時，用舊的一天蓋掉已經存好的新資料。"""
    d = saved(name).get("date", "")
    if d > date:
        print(name, "已有", d, "，不用較舊的", date, "覆蓋")
    return d > date


def complete(have, us):
    """最新一天是否都已齊全；齊全就不必重抓。美股盤中視為上一個交易日已處理。"""
    if not have[0] or not us:
        return False
    tw, u, iso = saved("tw.json"), saved("us.json"), have[0].isoformat()
    if tw.get("date") != iso or not tw.get("inst") or any(saved(f"{n}-tw.json").get("date") != iso for n in ("swat", "history")):
        return False
    pool = saved("pool-tw.json") or []
    if sum(x["date"] == iso for x in pool) < len(pool) * .95 or iso not in dict(saved("futures.json") or []):
        return False
    day = dt.date.fromisoformat(us["date"])
    if not settled([(day, 0.0)], "us"):
        return bool(u.get("date")) and (day - dt.date.fromisoformat(u["date"])).days <= 4
    return u.get("date") == us["date"] and all(saved(f"{n}-us.json").get("date") == us["date"] for n in ("swat", "history"))


def settled(rows, mk):
    tz, t = CLOSE[mk]
    now = dt.datetime.now(tz)
    rows = [r for r in rows if r[0] < now.date() or (r[0] == now.date() and now.time() >= t)]
    return A.unsplit(rows) if mk == "tw" else rows


def ohlcv(sym, rows, raw):
    """rows 為還原後收盤，raw 為原始收盤；開高低用同一比例還原。"""
    b, k = BARS.get(sym, {}), {d: v for d, v in raw}
    o, h, lo, v = [], [], [], []
    for d, c in rows:
        x, f = b.get(d, (None,) * 4), c / k[d] if k.get(d) else 1
        o.append(x[0] and x[0] * f)
        h.append(x[1] and x[1] * f)
        lo.append(x[2] and x[2] * f)
        v.append(x[3] and x[3] / f)
    return o, h, lo, v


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


BREADTH = {}  # 上市股票漲跌家數


def latest_quotes():
    """最近一個交易日的證交所行情，往前找最多 12 天（連假）。"""
    now = dt.datetime.now(TPE)
    day = now.date() if now.time() >= dt.time(14, 30) else now.date() - dt.timedelta(days=1)
    for _ in range(12):
        if day.weekday() < 5:
            r = twse_quotes(day)
            if r:
                return day, r
            time.sleep(4)
        day -= dt.timedelta(days=1)
    return None, []


def parse_breadth(tables, day):
    for tb in tables:
        if "漲跌證券數" in str(tb.get("title")):
            v = {r[0]: r[2] for r in tb["data"]}
            pair = lambda s: [num(x) for x in s.rstrip(")").split("(")]
            (up, lu), (dn, ld) = pair(v["上漲(漲停)"]), pair(v["下跌(跌停)"])
            return {"date": day.isoformat(), "scope": "上市股票", "up": up, "down": dn, "flat": num(v["持平"]), "limUp": lu, "limDown": ld}
    return None


def twse_quotes(day):
    """證交所每日收盤行情：[(代號, 名稱, 成交金額, 收盤價)]"""
    d = day.strftime("%Y%m%d")
    j = twse("MI_INDEX", base="afterTrading", date=d, type="ALLBUT0999")
    if not j or str(j.get("date")) != d:
        return []
    try:
        BREADTH["tw"] = parse_breadth(j.get("tables", []), day)
    except (KeyError, ValueError) as e:
        print("漲跌家數", repr(e))
    for tb in j.get("tables", []):
        f = tb.get("fields") or []
        if "證券代號" in f and "收盤價" in f:
            k = [f.index(x) for x in ("證券代號", "證券名稱", "成交金額", "收盤價", "開盤價", "最高價", "最低價", "成交股數")]
            return [(r[k[0]].strip(), r[k[1]].strip(), *(U.flt(r[i]) for i in k[2:])) for r in tb["data"]]
    return []


def fill_index(px, day):
    """Yahoo 的加權指數缺最近幾天時，用證交所公布的收盤指數補上。"""
    sym = INDICES["tw"][0][0]
    rows = settled(px.get(sym, []), "tw")
    if not rows or not day or rows[-1][0] >= day:
        return
    off, hl = {}, {}
    for m in sorted({rows[-1][0].replace(day=1), day.replace(day=1)}):
        d = m.strftime("%Y%m%d")
        roc = lambda s: (lambda y, mo, q: dt.date(y + 1911, mo, q))(*map(int, s.split("/")))
        for r in (twse("FMTQIK", base="afterTrading", date=d) or {}).get("data", []):
            off[roc(r[0])] = U.flt(r[4])
        time.sleep(4)
        for r in (twse("MI_5MINS_HIST", base="TAIEX", date=d) or {}).get("data", []):
            hl[roc(r[0])] = (U.flt(r[1]), U.flt(r[2]), U.flt(r[3]), None)
        time.sleep(4)
    add = [(d, v) for d, v in sorted(off.items()) if rows[-1][0] < d <= day and v]
    px[sym] = rows + add
    BARS.setdefault(sym, {}).update({d: hl[d] for d, _ in add if d in hl})
    print("證交所指數補上", add, "開高低", [d.isoformat() for d, _ in add if d in hl])


def fill_tw(px, have):
    """只在缺少的剛好是最近一個交易日時補上，不跨日猜測。"""
    ix = settled(px.get(INDICES["tw"][0][0], []), "tw")
    if len(ix) < 2:
        return have[1]
    last, prev = ix[-1][0], ix[-2][0]
    rows = have[1] if have[0] == last else twse_quotes(last)
    lag = [(s, c) for s, c in [(x[0], x[1]) for x in STOCKS["tw"]] + [("009816.TW", "009816")] if (r := settled(px.get(s, []), "tw")) and r[-1][0] == prev]
    off = {r[0]: r[3] for r in rows if r[3]}
    bar = {r[0]: tuple(r[4:8]) for r in rows}
    for sym, code in lag:
        if code in off:
            px[sym] = [r for r in px[sym] if r[0] < last] + [(last, off[code])]
            BARS.setdefault(sym, {})[last] = bar[code]
            print("證交所收盤價補上", code, off[code])
    time.sleep(4)
    return rows


def futures(day):
    """期交所 OpenAPI：外資台指期未平倉淨口數。只提供最新一日，逐日累積。"""
    p = DATA / "futures.json"
    h = {d: n for d, n in (json.loads(p.read_text("utf-8")) if p.exists() else [])}
    try:
        j = requests.get("https://openapi.taifex.com.tw/v1/MarketDataOfMajorInstitutionalTradersDetailsOfFuturesContractsBytheDate",
                         headers={"User-Agent": "Mozilla/5.0 (stock-daily)", "Accept": "application/json"}, timeout=40).json()
        for x in j:
            if x["ContractCode"] == "臺股期貨" and x["Item"].startswith("外資"):
                d = x["Date"]
                h[f"{d[:4]}-{d[4:6]}-{d[6:]}"] = num(x["OpenInterest(Net)"])
        write(p, sorted(h.items())[-250:])
    except (requests.RequestException, ValueError, KeyError) as e:
        print("期交所", repr(e)[:200])
    return [(d, n) for d, n in sorted(h.items()) if d <= day.isoformat()]


def turnover(day):
    """上市成交金額（近兩個月以上），用來判斷爆量。"""
    out = {}
    m = day.replace(day=1)
    for _ in range(3):
        j = twse("FMTQIK", base="afterTrading", date=m.strftime("%Y%m%d"))
        for r in (j or {}).get("data", []):
            y, mo, d = map(int, r[0].split("/"))
            out[dt.date(y + 1911, mo, d)] = num(r[2])
        m = (m - dt.timedelta(days=1)).replace(day=1)
        time.sleep(4)
    return out


def swat_etf(mk, px, macro):
    sym, name = INDICES[mk][0]
    rows = settled(px[sym], mk)
    day = rows[-1][0]
    long_rows = extend(full_history(sym, mk), rows)
    if long_rows[-1][0] != day:
        raise ValueError(f"完整歷史只到 {long_rows[-1][0]}")
    b = BARS[sym]
    use = [(d, c) for d, c in rows if d in b and None not in b[d][:3]]
    ohlc = [(*b[d][:3], c) for d, c in use]
    amt = turnover(day) if mk == "tw" else {d: b[d][3] for d, _ in use}
    amount = []
    for d, _ in reversed(use):  # 遇到缺值就停，避免錯位
        if not amt.get(d):
            break
        amount.insert(0, amt[d])
    vix = [v for d, v in settled(px["^VIX"], "us") if d <= day]
    v3 = [v for d, v in settled(px["^VIX3M"], "us") if d <= day]
    prices = [(n, settled(px[s], mk)[-1][1]) for s, n in W.CFG[mk]["etf"]]
    spot = json.loads((DATA / "tw.json").read_text("utf-8")).get("inst") if mk == "tw" else None
    return W.etf(mk, name, long_rows, ohlc, amount, macro["^TNX"]["close"], vix, v3[-1], prices, futures(day) if mk == "tw" else None, spot["foreign"] if spot else None)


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
    last = saved(f"{mk}.json")
    if mk == "tw" and not total and last.get("date") == dates.isoformat():  # 這次沒抓到就沿用同一天已存的
        total, per = last.get("inst"), {x["code"]: x["foreign"] for x in last["stocks"] if x.get("foreign") is not None}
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
    br = BREADTH.get(mk)
    if not br or br["date"] != dates.isoformat():  # 日期對不上就沿用同一天的舊統計，沒有就不顯示
        p = DATA / f"{mk}.json"
        last = json.loads(p.read_text("utf-8")) if p.exists() else {}
        br = last.get("breadth") if last.get("date") == dates.isoformat() else None
    rep = A.report(mk, idx, stocks, macro, total, adr, br)
    return {"market": mk, "name": MARKET_NAME[mk], "date": dates.isoformat(), "indices": idx, "chart": chart,
            "stocks": stocks, "inst": total, "breadth": br, "picked": PICKED[mk], "absent": absent, "report": rep}, per


def main():
    have = latest_quotes()
    usq = F.quotes([r[0] for r in T.sp500()])
    BREADTH["us"] = T.us_breadth(usq)
    print("漲跌家數", BREADTH)
    if os.environ.get("GITHUB_EVENT_NAME") == "schedule" and complete(have, BREADTH["us"]):
        print("資料已是最新，這次不需要更新")
        return
    tops = T.load(DATA / "tops.json", have[0] or dt.datetime.now(TPE).date(), have[1], usq)
    for mk in STOCKS:
        STOCKS[mk][:] = [tuple(r) for r in tops[mk]["list"]] + ETFS[mk]
        PICKED[mk] = tops[mk]["asof"]
    write(DATA / "tops.json", tops)
    syms = [s for m in INDICES.values() for s, _ in m] + list(MACRO) + EXTRA + [s[0] for m in STOCKS.values() for s in m]
    syms = list(dict.fromkeys(syms))
    px = download(syms)
    fill_index(px, have[0])
    rows = fill_tw(px, have)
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
        if is_older(f"{mk}.json", res["date"]):
            continue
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
            rows_h = extend(full_history(sym, mk), settled(px[sym], mk))
            if rows_h[-1][0] != settled(px[sym], mk)[-1][0]:
                raise ValueError(f"完整歷史只到 {rows_h[-1][0]}")
            res = H.build(mk, name, rows_h)
            write(DATA / f"history-{mk}.json", res)
            print("歷史對照", mk, res["from"], res["days"], res["summary"], [(m["start"], m["end"], m["gap"], m["cor"], m["a60"], m["events"]) for m in res["matches"]], "事件", len(res["events"]))
        except Exception as e:  # noqa: BLE001
            print("歷史對照", mk, "failed:", repr(e))
    for mk, _ in todo:
        try:
            res = swat_etf(mk, px, macro)
            write(DATA / f"swat-{mk}.json", res)
            print("SWAT", mk, res["date"], "ERP", res["erp"], res["erpHi"], res["zoneName"], "hit", res["hit"], [(r["t"], r["v"], r["ok"]) for r in res["more"]], res["etf"])
        except Exception as e:  # noqa: BLE001
            print("SWAT", mk, "failed:", repr(e))
    for mk, per in todo:
        try:
            ix = settled(px[INDICES[mk][0][0]], mk)
            path, pool = U.update(mk, ix[-1][0], ix[-2][0], px, download, settled, rows, per, DATA, ohlcv, BARS)
            write(path, pool)
            fp = DATA / f"fund-{mk}.json"
            old = json.loads(fp.read_text("utf-8")) if fp.exists() else {}
            write(fp, F.update(old, [x["y"] for x in pool], (macro.get("TWD=X") or {}).get("close"), dt.datetime.now(TPE).date()))
        except Exception as e:  # noqa: BLE001  自選股資料失敗不影響每日解析
            print("股票池", mk, "failed:", repr(e))


if __name__ == "__main__":
    main()
