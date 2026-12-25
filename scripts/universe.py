"""自選股可搜尋的股票池：上市與上櫃成交金額前段班、S&P 500，以及常見 ETF 與 ADR。

這部分是附加資料，抓不到時保留舊值，不影響每日解析。
"""
import csv
import json
import time
from pathlib import Path

import requests

import analyze as A
from config import STOCKS

HERE = Path(__file__).parent
TOP_TWSE, TOP_TPEX, CHUNK = 350, 120, 80
US_EXTRA = {
    "VOO": "Vanguard S&P 500 ETF", "VT": "Vanguard 全球股市 ETF", "VXUS": "Vanguard 美國以外股市 ETF", "SCHD": "Schwab 美國股息 ETF",
    "DIA": "道瓊工業 ETF", "IWM": "羅素 2000 ETF", "SMH": "VanEck 半導體 ETF", "SOXX": "iShares 半導體 ETF", "TLT": "20 年期以上美債 ETF",
    "IEF": "7-10 年期美債 ETF", "SHY": "1-3 年期美債 ETF", "GLD": "SPDR 黃金 ETF", "VNQ": "Vanguard 房地產 ETF", "VWO": "Vanguard 新興市場 ETF",
    "ARM": "Arm 安謀", "ASML": "ASML 艾司摩爾", "BABA": "阿里巴巴 ADR", "NVO": "諾和諾德 ADR", "SONY": "索尼 ADR", "TM": "豐田 ADR",
    "UMC": "聯電 ADR", "ASX": "日月光投控 ADR", "SHOP": "Shopify", "SPOT": "Spotify", "MSTR": "Strategy", "RDDT": "Reddit", "RKLB": "Rocket Lab",
}


def flt(x):
    try:
        return float(str(x).replace(",", ""))
    except ValueError:
        return None


def twse_list(rows):
    """rows：證交所每日收盤行情 [(代號, 名稱, 成交金額, 收盤價)]。排除權證等 6 碼以上非 ETF 代號。"""
    ok = [r for r in rows if r[3] and (len(r[0]) == 4 or r[0].startswith("00"))]
    return sorted(ok, key=lambda r: -(r[2] or 0))[:TOP_TWSE]


def tpex_list(day):
    try:
        j = requests.get("https://www.tpex.org.tw/openapi/v1/tpex_mainboard_quotes", headers={"User-Agent": "Mozilla/5.0 (stock-daily)"}, timeout=40).json()
    except (requests.RequestException, ValueError) as e:
        print("tpex", type(e).__name__, e)
        return []
    roc = f"{day.year - 1911}{day:%m%d}"
    if j:
        print("tpex 日期", j[0].get("Date"), "筆數", len(j))
    out = [(r["SecuritiesCompanyCode"].strip(), r["CompanyName"].strip(), flt(r.get("TransactionAmount")), flt(r["Close"]) if r.get("Date") == roc else None)
           for r in j if len(r.get("SecuritiesCompanyCode", "").strip()) == 4 or r.get("SecuritiesCompanyCode", "").startswith("00")]
    return sorted(out, key=lambda r: -(r[2] or 0))[:TOP_TPEX]


def candidates(mk, day, rows):
    """{Yahoo 代號: (代號, 名稱, 官方收盤價或 None)}"""
    out = {s: (c, n, None) for s, c, n, _ in STOCKS[mk]}
    if mk == "tw":
        for c, n, _, p in twse_list(rows):
            out[f"{c}.TW"] = (c, n, p)
        for c, n, _, p in tpex_list(day):
            out[f"{c}.TWO"] = (c, n, p)
    else:
        with open(HERE / "sp500.csv", encoding="utf-8") as f:
            for c, n in csv.reader(f):
                out.setdefault(c, (c, n, None))
        for c, n in US_EXTRA.items():
            out.setdefault(c, (c, n, None))
    return out


def update(mk, day, prev_day, px, download, settled, rows, per, data):
    path = data / f"pool-{mk}.json"
    old = {x["y"]: x for x in (json.loads(path.read_text("utf-8")) if path.exists() else [])}
    cand = candidates(mk, day, rows)
    for y, x in old.items():  # 曾收錄過的留著，避免使用者的自選股消失
        cand.setdefault(y, (x["code"], x["name"], None))
    iso = day.isoformat()
    need = [y for y in cand if y not in px and old.get(y, {}).get("date") != iso]
    print("股票池", mk, "候選", len(cand), "待抓", len(need))
    got = {}
    for i in range(0, len(need), CHUNK):
        got.update(download(need[i:i + CHUNK], tries=2, wait=8, quiet=True))
        time.sleep(3)
    out = []
    for y, (code, name, close) in cand.items():
        r = settled(got.get(y) or px.get(y) or [], mk)
        if close and r and r[-1][0] == prev_day:
            r = r + [(day, close)]
        if len(r) < 65 or (day - r[-1][0]).days > 10:
            if y in old:
                out.append(old[y])
            continue
        m = A.metrics([v for _, v in r])
        out.append({"y": y, "code": code, "name": name, "date": r[-1][0].isoformat(), "close": m["close"], "d1": m["d1"], "d5": m["d5"], "d20": m["d20"],
                    "rsi": m["rsi"], "pos52": m["pos52"], "trend": A.trend(m), "spark": [float(f"{v:.5g}") for _, v in r[-40:]],
                    "foreign": per.get(code) if r[-1][0] == day and y.endswith(".TW") else None})
    fresh = sum(x["date"] == iso for x in out)
    print("股票池", mk, "收錄", len(out), "當日", fresh)
    return path, out
