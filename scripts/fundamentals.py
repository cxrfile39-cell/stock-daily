"""個股財報指標（Yahoo Finance）。每檔約每週更新一次，抓不到的欄位留空，不推估。"""
import datetime as dt
import time
from concurrent.futures import ThreadPoolExecutor

from yfinance.data import YfData

import analyze as A

ITEMS = ("FreeCashFlow", "OperatingIncome", "EBIT", "TaxRateForCalcs", "TotalDebt", "TotalLiabilitiesNetMinorityInterest", "StockholdersEquity",
         "CashAndCashEquivalents", "NetIncome", "TotalAssets", "OperatingRevenue", "TotalRevenue")
TYPES = ",".join(f"{p}{i}" for i in ITEMS for p in ("annual", "quarterly")) + ",trailingFreeCashFlow,trailingOperatingIncome,trailingNetIncome"
TS = "https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/"


def series(sym):
    now = int(time.time())
    j = YfData().get(TS + sym, params={"symbol": sym, "type": TYPES, "period1": now - 5 * 365 * 86400, "period2": now}).json()
    out, cur = {}, None
    for x in j["timeseries"]["result"]:
        k = x["meta"]["type"][0]
        v = [(a["asOfDate"], a["reportedValue"]["raw"]) for a in x.get(k) or [] if a]
        cur = next((a.get("currencyCode") for a in x.get(k) or [] if a), None) or cur
        if v:
            out[k] = sorted(v)
    return out, cur


def quotes(syms):
    out = {}
    for i in range(0, len(syms), 100):
        try:
            j = YfData().get("https://query1.finance.yahoo.com/v7/finance/quote", params={"symbols": ",".join(syms[i:i + 100])}).json()
            out |= {q["symbol"]: q for q in j["quoteResponse"]["result"]}
        except Exception as e:  # noqa: BLE001
            print("quote", type(e).__name__, str(e)[:120])
        time.sleep(.5)
    return out


def days(a, b):
    return (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days


def compute(f, cur, q, fx):
    """f：財報序列；q：報價；fx：1 美元兌台幣。"""
    def ttm(k):
        z = f.get("quarterly" + k, [])[-4:]
        if len(z) == 4 and 260 < days(z[0][0], z[3][0]) < 290:
            return sum(x[1] for x in z), z[3][0]
        t, a = f.get("trailing" + k, []), f.get("annual" + k, [])
        return max(t[-1:] + a[-1:], key=lambda x: x[0])[::-1] if t or a else (None, None)

    def last(k):
        z = f.get("quarterly" + k, [])[-1:] + f.get("annual" + k, [])[-1:]
        return max(z, key=lambda x: x[0])[1] if z else None
    p = lambda a, b: A.rnd(a / b * 100, 1) if a is not None and b and b > 0 else None
    ni, asof = ttm("NetIncome")
    eq, oi = last("StockholdersEquity"), ttm("OperatingIncome")[0]
    r = {"asof": asof, "roe": p(ni, eq), "roa": p(ni, last("TotalAssets"))}
    pe, e0, e1 = q.get("trailingPE"), q.get("epsTrailingTwelveMonths"), q.get("epsForward")
    r["pe"] = A.rnd(pe, 1)
    if pe and pe > 0 and e0 and e1 and e0 > 0 and e1 > e0:
        r["g"] = A.rnd((e1 / e0 - 1) * 100, 1)
        r["peg"] = A.rnd(pe / ((e1 / e0 - 1) * 100), 2)
    elif e0 and e1:
        r["g"] = A.rnd((e1 / e0 - 1) * 100, 1) if e0 > 0 else None
    if oi is None:  # 銀行、保險沒有營業利益科目，現金流與負債比的意義也不同
        return r | {"fin": 1}
    fcf, ann = ttm("FreeCashFlow")[0], f.get("annualFreeCashFlow", [])
    r["fcf"] = A.rnd(fcf / 1e8, 1) if fcf is not None else None
    r["cur"] = cur
    if len(ann) >= 2:
        a, b = ann[-2][1], ann[-1][1]
        r["fcfg"] = A.rnd((b / a - 1) * 100, 1) if a > 0 else None
        r["turn"] = int(a > 0 and fcf is not None and fcf < 0)
    cap, qc = q.get("marketCap"), q.get("currency")
    if cap and fcf and fcf > 0:
        k = 1 if cur == qc else 1 / fx if (cur, qc) == ("TWD", "USD") and fx else None
        r["pfcf"] = A.rnd(cap / (fcf * k), 1) if k else None
    debt, cash, tax, ebit = last("TotalDebt"), last("CashAndCashEquivalents"), last("TaxRateForCalcs"), ttm("EBIT")[0]
    if None not in (cash, eq, ebit):
        r["roic"] = p(ebit * (1 - (tax if tax is not None else .21)), eq + (debt or 0) - cash)
    li = last("TotalLiabilitiesNetMinorityInterest")
    r["de"] = A.rnd(li / eq, 2) if li is not None and eq and eq > 0 else None
    rev = ttm("OperatingRevenue")[0] or ttm("TotalRevenue")[0]
    r["om"] = p(oi, rev)
    qr, qo = dict(f.get("quarterlyOperatingRevenue") or f.get("quarterlyTotalRevenue") or []), dict(f.get("quarterlyOperatingIncome") or [])
    mq = [qo[d] / qr[d] for d in sorted(qo) if qr.get(d)][-3:]
    r["omup"] = int(len(mq) == 3 and mq[0] < mq[1] < mq[2]) if len(mq) == 3 else None
    ks = sorted(qr)
    if len(ks) >= 5 and qr[ks[-5]] > 0:
        r["rg"] = A.rnd((qr[ks[-1]] / qr[ks[-5]] - 1) * 100, 1)
    return r


def update(old, syms, fx, today, cap=700):
    """old：{代號: 指標}。優先更新沒抓過與最舊的。"""
    age = lambda s: old.get(s, {}).get("t", "0")
    todo = [s for s in sorted(syms, key=age) if age(s) <= (today - dt.timedelta(days=7)).isoformat()][:cap]
    if not todo:
        return {s: old[s] for s in syms if s in old}
    q, got, err = quotes(todo), {}, []

    def one(s):
        for k in range(2):
            try:
                f, cur = series(s)
                return s, compute(f, cur, q.get(s, {}), fx) if f else {}
            except Exception as e:  # noqa: BLE001
                err.append(repr(e)[:90])
                time.sleep(2 + 3 * k)
        return s, None
    with ThreadPoolExecutor(4) as ex:
        for s, r in ex.map(one, todo):
            if r is not None:
                got[s] = r | {"t": today.isoformat()}
    print("財報", "待抓", len(todo), "成功", len(got), "報價", len(q), "有內容", sum(len(x) > 1 for x in got.values()), "錯誤", len(err), err[:2])
    return {s: got.get(s) or old[s] for s in syms if s in got or s in old}
