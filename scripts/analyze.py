"""技術指標與文字解析。純函式，不連網，方便測試。"""
import math
import re
from statistics import median

SRC = {
    "yahoo": {"name": "Yahoo Finance 行情", "url": "https://finance.yahoo.com/"},
    "mi": {"name": "證交所 每日收盤行情", "url": "https://www.twse.com.tw/zh/trading/historical/mi-index.html"},
    "bfi": {"name": "證交所 三大法人買賣金額統計表", "url": "https://www.twse.com.tw/zh/trading/foreign/bfi82u.html"},
    "t86": {"name": "證交所 三大法人買賣超日報", "url": "https://www.twse.com.tw/zh/trading/foreign/t86.html"},
}


def rnd(x, n=2):
    return None if x is None or (isinstance(x, float) and not math.isfinite(x)) else round(float(x), n)


def sma(v, n):
    return sum(v[-n:]) / n if len(v) >= n else None


def rsi(v, n=14):
    """Wilder RSI。"""
    if len(v) <= n:
        return None
    d = [b - a for a, b in zip(v, v[1:])]
    up = sum(max(x, 0) for x in d[:n]) / n
    dn = sum(max(-x, 0) for x in d[:n]) / n
    for x in d[n:]:
        up = (up * (n - 1) + max(x, 0)) / n
        dn = (dn * (n - 1) + max(-x, 0)) / n
    if up == dn == 0:
        return 50.0
    return 100.0 if dn == 0 else 100 - 100 / (1 + up / dn)


def pct(v, n):
    return (v[-1] / v[-1 - n] - 1) * 100 if len(v) > n else None


def unsplit(rows):
    """台股單日漲跌幅上限 10%，收盤價單日跳動超過 30% 視為分割或減資，把先前價格按比例還原。"""
    out, k = [], 1.0
    for i in range(len(rows) - 1, -1, -1):
        if i + 1 < len(rows):
            q = rows[i + 1][1] / rows[i][1]
            if q < .7 or q > 1.3:
                k *= q
        out.append((rows[i][0], rows[i][1] * k))
    return out[::-1]


def metrics(closes):
    c = [float(x) for x in closes]
    yr = c[-252:]
    lo, hi = min(yr), max(yr)
    return {
        "close": rnd(c[-1]), "chg": rnd(c[-1] - c[-2]), "d1": rnd(pct(c, 1)), "d5": rnd(pct(c, 5)), "d20": rnd(pct(c, 20)),
        "ma20": rnd(sma(c, 20)), "ma60": rnd(sma(c, 60)), "rsi": rnd(rsi(c), 1),
        "hi": rnd(hi), "lo": rnd(lo),
        "pos52": rnd((c[-1] - lo) / (hi - lo) * 100 if hi > lo else 50, 0),
    }


def trend(m):
    c, a, b = m["close"], m["ma20"], m["ma60"]
    if a is None or b is None:
        return "資料不足"
    if c >= a and c >= b:
        return "站上月線與季線"
    if c < a and c < b:
        return "低於月線與季線"
    return "站上月線、低於季線" if c >= a else "低於月線、站上季線"


def s(x, n=2, unit="%"):
    return f"{'+' if x > 0 else ''}{x:,.{n}f}{unit}"


def updown(x):
    return f"上漲 {abs(x):.2f}%" if x > 0 else f"下跌 {abs(x):.2f}%" if x < 0 else "持平"


def space(t):
    """中文與英數字之間補空格。"""
    t = re.sub(r"([\u4e00-\u9fff])([A-Za-z0-9])", r"\1 \2", t)
    return re.sub(r"([A-Za-z0-9%])([\u4e00-\u9fff])", r"\1 \2", t)


def yi(x):
    """元 → 億元文字"""
    return f"{'買超' if x >= 0 else '賣超'} {abs(x) / 1e8:,.1f} 億元"


def sectors(stocks):
    g = {}
    for x in stocks:
        if x["sector"] != "ETF":
            g.setdefault(x["sector"], []).append(x["d1"])
    return sorted(({"name": k, "d1": rnd(median(v)), "n": len(v)} for k, v in g.items()), key=lambda r: -r["d1"])


def report(mk, idx, stocks, macro, inst=None, adr=None, br=None):
    """回傳 {headline, sections:[{title,text,sources}], watch:[...]}"""
    main = idx[0]
    eq = [x for x in stocks if x["sector"] != "ETF"]
    up = sum(x["d1"] > 0 for x in eq)
    dn = sum(x["d1"] < 0 for x in eq)
    sec = sectors(stocks)
    d = main["d1"]
    tone = "收高" if d > 0 else "收低" if d < 0 else "平盤"
    bu, bd = (br["up"], br["down"]) if br else (up, dn)  # 漲跌家數優先用全市場統計
    bn = bu + bd + (br["flat"] if br else len(eq) - up - dn)
    width = "多數個股同步走高" if bu >= bn * .6 and d > 0 else "多數個股上漲" if bu >= bn * .6 else "多數個股走低" if bd >= bn * .6 else "個股漲跌互見"
    headline = f"{main['name']}{tone} {abs(d):.2f}%，{width}"
    out = []

    t = f"{main['name']}收 {main['close']:,.2f} 點，{updown(d)}，近 20 個交易日 {s(main['d20'])}，目前{trend(main)}。"
    r = main["rsi"]
    if r is not None:
        t += f"14 日 RSI 為 {r:.0f}，" + ("進入一般定義的過熱區（70 以上），短線追價風險較高。" if r >= 70 else "進入一般定義的超賣區（30 以下），跌勢集中但不代表已止跌。" if r <= 30 else "位在中性區間。")
    t += "".join(f"{x['name']}{updown(x['d1'])}。" for x in idx[1:])
    out.append({"title": "大盤走勢", "text": t, "sources": ["yahoo"]})

    best, worst = max(eq, key=lambda x: x["d1"]), min(eq, key=lambda x: x["d1"])
    t = ""
    if br:
        lim = f"（漲停 {br['limUp']} 檔、跌停 {br['limDown']} 檔）" if br.get("limUp") is not None else ""
        t = f"全體{br['scope']}有 {bu:,} 檔上漲、{bd:,} 檔下跌、{br['flat']:,} 檔持平{lim}。"
    t += f"市值前 {len(eq)} 大個股中 {up} 檔上漲、{dn} 檔下跌。"
    if len(sec) > 1:
        t += f"以這 {len(eq)} 檔的類股中位數來看，{sec[0]['name']}（{s(sec[0]['d1'])}）最強，{sec[-1]['name']}（{s(sec[-1]['d1'])}）最弱。"
    t += f"單日表現最好的是{best['name']}（{s(best['d1'])}），最弱的是{worst['name']}（{s(worst['d1'])}）。"
    if d * (bu - bd) < 0:
        t += "指數方向與多數個股相反，代表漲跌由少數權值股主導。"
    out.append({"title": "漲跌家數與類股", "text": t, "sources": ["mi", "yahoo"] if br and mk == "tw" else ["yahoo"]})

    if mk == "tw" and inst:
        t = f"三大法人合計{yi(inst['total'])}，其中外資{yi(inst['foreign'])}、投信{yi(inst['trust'])}、自營商{yi(inst['dealer'])}。"
        src = ["bfi"]
        fl = [x for x in eq if x.get("foreign") is not None]
        if fl:
            b, w = max(fl, key=lambda x: x["foreign"]), min(fl, key=lambda x: x["foreign"])
            if b["foreign"] > 0:
                t += f"市值前 50 大中，外資買超張數最多的是{b['name']}（{b['foreign']:,} 張）。"
            if w["foreign"] < 0:
                t += f"賣超張數最多的是{w['name']}（{-w['foreign']:,} 張）。"
            src.append("t86")
        out.append({"title": "法人動向", "text": t, "sources": src})

    t = ""
    v, y, fx = (macro.get(k) for k in ("^VIX", "^TNX", "TWD=X"))
    if mk == "us":
        if v:
            lv = "偏低，市場情緒平穩" if v["close"] < 15 else "中等" if v["close"] < 20 else "偏高，市場避險需求上升" if v["close"] < 30 else "很高，市場處於明顯恐慌"
            t += f"VIX 收 {v['close']:.2f}，水準{lv}。"
        if y:
            bp = y["chg"] * 100
            t += f"10 年期公債殖利率 {y['close']:.2f}%，{'與前一日持平' if round(bp) == 0 else '單日變動 ' + s(bp, 0, ' 個基點')}。"
    else:
        if fx:
            w = "台幣貶值" if fx["d20"] > 0 else "台幣升值"
            t += f"美元兌台幣約 {fx['close']:.2f}，近 20 個交易日{w} {abs(fx['d20']):.2f}%。"
        if adr:
            t += f"台積電 ADR 換算後相對台北股價{'溢價' if adr['premium'] >= 0 else '折價'} {abs(adr['premium']):.1f}%（ADR 為 {adr['us_date']}、台股為 {adr['tw_date']} 收盤）。"
    if t:
        out.append({"title": "利率與波動" if mk == "us" else "匯率與跨市場", "text": t, "sources": ["yahoo"]})

    watch = []
    for lab, k in (("月線（20 日均線）", "ma20"), ("季線（60 日均線）", "ma60")):
        if main[k]:
            g = (main["close"] / main[k] - 1) * 100
            watch.append(f"{main['name']}{lab}在 {main[k]:,.0f} 點，收盤價{'高於' if g >= 0 else '低於'}它 {abs(g):.1f}%。")
    hot = [x["name"] for x in eq if (x["rsi"] or 50) >= 70]
    cold = [x["name"] for x in eq if (x["rsi"] or 50) <= 30]
    if hot:
        watch.append(f"RSI 在 70 以上（短線偏熱）：{'、'.join(hot[:6])}{' 等' if len(hot) > 6 else ''}。")
    if cold:
        watch.append(f"RSI 在 30 以下（短線偏弱）：{'、'.join(cold[:6])}{' 等' if len(cold) > 6 else ''}。")
    headline = space(headline)
    watch = [space(w) for w in watch]
    for x in out:
        x["text"] = space(x["text"])
    return {"headline": headline, "sections": out, "watch": watch, "sectors": sec, "up": up, "down": dn}
