"""依市值選出每日解析的前 50 大個股，每月更新一次名單。

台股：證交所上市公司基本資料的已發行普通股數 × 收盤價。美股：S&P 500 成分股的 Yahoo Finance 市值。
"""
import csv
import json
from collections import Counter
from pathlib import Path

import requests

import fundamentals as F
from config import US_NAMES

N = 50
TW_SECTOR = {"24": "半導體", "28": "電子零組件", "25": "電腦與週邊", "17": "金融"} | {k: "其他電子" for k in ("26", "27", "29", "30", "31")}
TELECOM = ("2412", "3045", "4904")
SP = Path(__file__).parent / "sp500.csv"


def fold(rows, small):
    """不到 3 檔的類股併成一組，避免一檔股票就代表一個類股。"""
    n = Counter(r[3] for r in rows)
    return [(*r[:3], r[3] if n[r[3]] >= 3 else small) for r in rows]


def pick_tw(info, quotes):
    px = {r[0]: r[3] for r in quotes if r[3]}
    z = sorted(((px[x["公司代號"]] * float(x["已發行普通股數或TDR原股發行股數"]), x) for x in info if x["公司代號"] in px), key=lambda r: -r[0])[:N]
    return fold([(f"{x['公司代號']}.TW", x["公司代號"], x["公司簡稱"].rstrip("*"), "傳產與民生" if x["公司代號"] in TELECOM else TW_SECTOR.get(x["產業別"], "傳產與民生")) for _, x in z], "傳產與民生")


def pick_us(q, rows):
    z = sorted((r for r in rows if r[0] != "GOOG" and (q.get(r[0]) or {}).get("marketCap")), key=lambda r: -q[r[0]]["marketCap"])[:N]
    return fold([(s, s, US_NAMES.get(s, n), g) for s, n, g in z], "其他")


def sp500():
    with open(SP, encoding="utf-8") as f:
        return list(csv.reader(f))


def load(path, day, quotes, usq):
    """回傳 {tw:{asof,list}, us:{…}}。同一個月沿用，抓取失敗也沿用上次名單。"""
    old = json.loads(path.read_text("utf-8")) if path.exists() else {}
    out, month = dict(old), day.isoformat()[:7]
    if old.get("tw", {}).get("asof", "")[:7] != month and quotes:
        try:
            info = requests.get("https://openapi.twse.com.tw/v1/opendata/t187ap03_L", headers={"User-Agent": "Mozilla/5.0 (stock-daily)"}, timeout=60).json()
            r = pick_tw(info, quotes)
            if len(r) == N:
                out["tw"] = {"asof": day.isoformat(), "list": r}
        except (requests.RequestException, ValueError, KeyError) as e:
            print("市值名單 tw", repr(e)[:200])
    if old.get("us", {}).get("asof", "")[:7] != month and len(usq) > 450:
        r = pick_us(usq, sp500())
        if len(r) == N:
            out["us"] = {"asof": day.isoformat(), "list": r}
    for k in ("tw", "us"):
        print("市值名單", k, out.get(k, {}).get("asof"), dict(Counter(r[3] for r in out.get(k, {}).get("list", []))))
    return out


def us_breadth(q):
    """S&P 500 成分股漲跌家數與所屬交易日（以紐約時間判斷）。"""
    import datetime as dt
    from zoneinfo import ZoneInfo
    v = [(dt.datetime.fromtimestamp(x["regularMarketTime"], ZoneInfo("America/New_York")).date(), x["regularMarketChangePercent"]) for x in q.values()
         if x.get("regularMarketTime") and x.get("regularMarketChangePercent") is not None]
    if len(v) < 450:
        return None
    day = Counter(d for d, _ in v).most_common(1)[0][0]
    c = [p for d, p in v if d == day]
    return {"date": day.isoformat(), "scope": "S&P 500 成分股", "up": sum(p > 0 for p in c), "down": sum(p < 0 for p in c), "flat": sum(p == 0 for p in c)}
