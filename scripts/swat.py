"""S.W.A.T. 指標。門檻來自使用者提供的策略文件（2026 年 12 月版），這裡只負責計算與比對，不連網。"""
import analyze as A

# 每年檢視一次：大盤預估 EPS 與 ERP 分界（%）。取自策略文件，非自動更新。
CFG = {
    "asof": "2026-12",
    "tw": {"eps": 2650, "eps_hi": 3050, "erp": [.8, 1.5, 2.2, 2.8, 3.5], "etf": [("009816.TW", "009816")], "deep": -12},
    "us": {"eps": 415, "eps_hi": None, "erp": [0, .3, .8, 1.2, 1.7], "etf": [("VOO", "VOO"), ("VTI", "VTI")], "deep": -10},
}
ZONES = ["泡沫警戒", "估值偏貴", "中性合理", "第一槍區間", "第二槍區間", "第三槍區間"]


def ema(v, n):
    k, out = 2 / (n + 1), [v[0]]
    for x in v[1:]:
        out.append(out[-1] + k * (x - out[-1]))
    return out


def macd(c):
    dif = [a - b for a, b in zip(ema(c, 12), ema(c, 26))]
    dea = ema(dif, 9)
    return dif, dea, [a - b for a, b in zip(dif, dea)]


def mean(v):
    return sum(v) / len(v)


def ma_at(c, n, i):
    return mean(c[i - n + 1:i + 1]) if i - n + 1 >= 0 else None


def adx(h, lo, c, n=14):
    """Wilder ADX 序列。"""
    tr, pdm, ndm = [], [], []
    for i in range(1, len(c)):
        tr.append(max(h[i] - lo[i], abs(h[i] - c[i - 1]), abs(lo[i] - c[i - 1])))
        u, d = h[i] - h[i - 1], lo[i - 1] - lo[i]
        pdm.append(u if u > d and u > 0 else 0)
        ndm.append(d if d > u and d > 0 else 0)
    if len(tr) < 2 * n:
        return []
    a, p, m, dx = sum(tr[:n]), sum(pdm[:n]), sum(ndm[:n]), []
    for i in range(n, len(tr) + 1):
        s = p + m
        dx.append(100 * abs(p - m) / s if s else 0)
        if i < len(tr):
            a, p, m = a - a / n + tr[i], p - p / n + pdm[i], m - m / n + ndm[i]
    out = [mean(dx[:n])]
    for x in dx[n:]:
        out.append((out[-1] * (n - 1) + x) / n)
    return out


def rsi_series(c, n=14):
    out = [None] * n
    d = [b - a for a, b in zip(c, c[1:])]
    up, dn = mean([max(x, 0) for x in d[:n]]), mean([max(-x, 0) for x in d[:n]])
    val = lambda: 100 - 100 / (1 + up / dn) if dn else (100 if up else 50)
    out.append(val())
    for x in d[n:]:
        up, dn = (up * (n - 1) + max(x, 0)) / n, (dn * (n - 1) + max(-x, 0)) / n
        out.append(val())
    return out


def rs_raw(c):
    """近 3、6、9、12 個月報酬加權（近 3 個月權重加倍）；用來在同市場股票池中排百分位。"""
    if len(c) < 253:
        return None
    r = lambda n: c[-1] / c[-1 - n] - 1
    return .4 * r(63) + .2 * r(126) + .2 * r(189) + .2 * r(252)


def stock(c, o, h, lo, v):
    """單一股票。開高低量可能含 None（官方補值日），遇到就視為無法判斷。資料不足 200 天時回傳 None。"""
    n = len(c)
    if n < 205:
        return None
    i = n - 1
    m = lambda k, j=i: ma_at(c, k, j)
    m20, m50, m200 = m(20), m(50), m(200)
    dif, dea, hist = macd(c)
    rs = rsi_series(c)

    def vr(j):  # 當日量 ÷ 前 20 日均量
        base = [x for x in v[j - 20:j] if x]
        return v[j] / mean(base) if v[j] and len(base) >= 15 else None
    big = lambda j: (vr(j) or 0) >= 1.5
    slope = (m20 / m(20, i - 5) - 1) * 100
    near = lambda a: abs(c[i] / a - 1) <= .03
    vv = [x or 0 for x in v]
    ob = [0]
    for j in range(1, n):
        ob.append(ob[-1] + (vv[j] if c[j] > c[j - 1] else -vv[j] if c[j] < c[j - 1] else 0))
    obv_hi = ob[i] >= max(ob[i - 59:i + 1])
    flat = max(c[i - 19:]) / min(c[i - 19:]) < 1.1
    quiet = [x for x in v[i - 4:] if x]
    dry = bool(quiet) and mean(quiet) < mean([x for x in v[i - 24:i - 4] if x] or [0])
    hold = min(c[i - 2:]) >= min(c[i - 12:i - 2])
    shrink = hist[i] < 0 and hist[i] > hist[i - 1] > hist[i - 2]
    # 破底翻：三天內帶量跌破季線或年線後收紅站回
    trap = any(big(j) and c[j] < a * .995 for j in range(i - 3, i) for a in (m(50, j), m(200, j))) and c[i] >= min(m50, m200) and c[i] > (o[i] or c[i])
    c1 = [near(m50) or near(m200), c[i] >= m200, dry, hold or trap, dif[i] < 0 and shrink]
    up20 = any(big(j) and c[j] > m(20, j) and c[j - 1] <= m(20, j - 1) for j in range(i - 2, i + 1)) and c[i] > m20
    cross = any(dif[j] > dea[j] and dif[j - 1] <= dea[j - 1] for j in range(i - 4, i + 1)) and dif[i] > dea[i]
    c2 = [c[i] >= m50, up20, slope >= -.1, cross, c[i] >= m200]
    gold = any(m(20, j) > m(50, j) and m(20, j - 1) <= m(50, j - 1) for j in range(i - 19, i + 1)) and m20 > m50
    prior = max(c[max(0, i - 252):i - 2])
    brk = c[i] >= prior and any(big(j) for j in range(i - 2, i + 1))
    ob_lead = max(ob[i - 22:i - 2]) >= max(ob[max(0, i - 252):i - 2])
    c3 = [gold, brk, ob_lead]
    ex = []
    if max(x for x in rs[i - 19:]) > 80 and hist[i] < hist[i - 1] and c[i] < m20 and any(c[j] >= m(20, j) for j in range(i - 3, i)):
        ex.append("tp")
    for j in range(i - 9, i - 2):  # 帶量跌破季線且之後三天以上都沒站回
        if big(j) and c[j] < m(50, j) and c[j - 1] >= m(50, j - 1) and all(c[k] < m(50, k) for k in range(j, i + 1)):
            ex.append("sl")
            break
    st = 5 if ex else 3 if all(c3) else 2 if all(c2) else 1 if all(c1) else 4
    note = "tangle" if abs(m20 / m50 - 1) < .015 else "drop" if any(big(j) and c[j] / c[j - 1] < .95 for j in range(i - 4, i + 1)) and c[i] < m50 else None
    stop = m50 if c[i] > m50 else min(c[i - 19:])
    hi = max(c[-252:])
    rr = (hi - c[i]) / (c[i] - stop) if c[i] > stop * 1.005 and hi > c[i] else None
    bits = lambda x: "".join("1" if q else "0" for q in x)
    return {"m20": A.rnd(m20), "m50": A.rnd(m50), "m200": A.rnd(m200), "sl20": A.rnd(slope, 1), "vr": A.rnd(vr(i), 1),
            "mc": [A.rnd(dif[i]), A.rnd(dea[i]), A.rnd(hist[i]), A.rnd(hist[i - 1])], "ob": 2 if obv_hi and flat else 1 if obv_hi else 0,
            "st": st, "c1": bits(c1), "c2": bits(c2), "c3": bits(c3), "ex": ex, "nt": note, "stop": A.rnd(stop), "rr": A.rnd(rr, 1), "rsw": rs_raw(c)}


def rank(rows):
    """把 rsw 換成 1–99 的同市場百分位。"""
    val = sorted(x["sw"]["rsw"] for x in rows if x.get("sw") and x["sw"].get("rsw") is not None)
    for x in rows:
        w = x.get("sw")
        if w:
            r = w.pop("rsw", None)
            if r is not None:
                w["rs"] = max(1, min(99, round(sum(q < r for q in val) / len(val) * 100)))


def weekly(rows):
    out, key = [], None
    for d, c, *_ in rows:
        k = d.isocalendar()[:2]
        if k == key:
            out[-1] = c
        else:
            out.append(c)
            key = k
    return out


def vix_state(v, thr):
    """門檻：20 日內曾突破；止穩：高點後至少 3 日不創高，且跌破 5 日均線。"""
    w = v[-20:]
    pk = max(range(len(w)), key=w.__getitem__)
    return max(w) >= thr, len(w) - 1 - pk >= 3 and v[-1] < mean(v[-5:])


def erp_levels(eps, y10, bounds):
    return [eps / ((y10 + b) / 100) for b in bounds]


def etf(mk, name, long_rows, ohlc, amount, y10, vix, vix3m, prices, fut, spot):
    """long_rows：完整歷史 [(日期, 收盤)]；ohlc：近期 (o,h,l,c)；amount：與 ohlc 尾端對齊的成交量或成交金額；fut：外資台指期淨部位 [(日期, 口數)]。"""
    cfg = CFG[mk]
    c = [r[1] for r in long_rows]
    px, m50, m200 = c[-1], A.sma(c, 50), A.sma(c, 200)
    bias = (px / m200 - 1) * 100
    erp = cfg["eps"] / px * 100 - y10
    erp_hi = cfg["eps_hi"] / px * 100 - y10 if cfg["eps_hi"] else None
    zone = sum(erp >= b for b in cfg["erp"])
    wk = weekly(long_rows[-1500:])
    wr = rsi_series(wk)
    a = min(range(len(wk) - 3, len(wk)), key=wk.__getitem__)
    b = min(range(len(wk) - 26, len(wk) - 6), key=wk.__getitem__)
    div = wk[a] < wk[b] and wr[a] > wr[b]
    dif, dea, hist = macd(c[-400:])
    ax = adx([x[1] for x in ohlc], [x[2] for x in ohlc], [x[3] for x in ohlc])
    ax_turn = bool(ax) and max(ax[-20:]) > 35 and ax[-1] < ax[-2] < ax[-3]
    sh = hist[-1] < 0 and hist[-1] > hist[-2] > hist[-3]
    # 近 5 日是否出現爆量長下影線：量 1.5 倍以上，下影線至少為實體 2 倍且占全日振幅一半
    tail, vr = False, None
    if amount and len(amount) >= 25:
        vr = amount[-1] / mean(amount[-21:-1])
        for j in range(-5, 0):
            o, h, lo, cl = ohlc[j]
            w = min(o, cl) - lo
            if amount[j] >= 1.5 * mean(amount[j - 20:j]) and h > lo and w >= 2 * abs(o - cl) and w >= .5 * (h - lo):
                tail = True
    v = vix[-1]
    ratio = v / vix3m
    fcover = None
    if fut and len(fut) >= 5:
        w = [-q for _, q in fut[-20:]]
        fcover = max(w) >= 50000 and w[-1] <= .7 * max(w)
    e1, e2, e3 = cfg["erp"][2:]
    p1, s1 = vix_state(vix, 28)
    p2, s2 = vix_state(vix, 35)
    f = lambda x, n=2: f"{x:.{n}f}"
    row = lambda k, t, val, ok: {"k": k, "t": t, "v": val, "ok": ok}
    sE, sB, sV, sR = f"目前 {f(erp)}%", f"目前乖離 {bias:+.1f}%", f"目前 {f(v)}，20 日高點 {f(max(vix[-20:]))}", f"目前 {f(wr[-1], 0)}"
    fut_t = f"目前淨{'空' if fut[-1][1] < 0 else '多'}單 {abs(fut[-1][1]):,} 口" + ("" if fcover is not None else f"，紀錄累積中（{len(fut)} 天）") if fut else "無資料"
    s2w = [row("W", "低於年線 15% 以上", sB, bias <= -15)]
    if mk == "tw":
        s2w.append(row("W", "外資期貨空單大幅回補", fut_t, fcover))
    shots = [
        {"name": "第一槍：試單", "pct": 30, "rows": [row("S", f"ERP 達 {e1}% 以上", sE, erp >= e1), row("W", "回測年線（2% 內）或低於年線 8% 以上", sB, abs(bias) <= 2 or bias <= -8), row("A", "VIX 突破 28 後開始止穩", sV, p1 and s1)]},
        {"name": "第二槍：主力", "pct": 50, "rows": [row("S", f"ERP 達 {e2}% 以上", sE, erp >= e2), *s2w, row("A", "VIX 突破 35 後跌破 5 日均線", sV, p2 and s2), row("A", "週線 RSI 低於 35", sR, wr[-1] < 35)]},
        {"name": "第三槍：極端恐慌", "pct": 20, "rows": [row("S", f"ERP 達 {e3}% 以上", sE, erp >= e3), row("W", "低於年線 20% 以上", sB, bias <= -20), row("W", "爆量長下影線（近 5 日）", "有" if tail else "沒有", tail), row("A", "VIX 高於 45", sV, max(vix[-20:]) > 45), row("A", "VIX／VIX3M 大於 1.10", f"目前 {f(ratio)}", ratio > 1.1)]},
    ]
    for q in shots:
        q["hit"] = all(r["ok"] is True for r in q["rows"])
    hit = max((k + 1 for k, q in enumerate(shots) if q["hit"]), default=0)
    more = [
        row("W", "年線位置", f"{px:,.0f}，年線 {m200:,.0f}（{bias:+.1f}%）", None),
        row("W", "中長期趨勢", "50 日均線高於年線（多頭排列）" if m50 > m200 else "50 日均線低於年線（空頭排列）", m50 > m200),
        row("W", f"負乖離極值（低於年線 {-cfg['deep']}% 以上）", f"{bias:+.1f}%", bias <= cfg["deep"]),
        row("W", "爆量長下影線（近 5 日）", ("有" if tail else "沒有") + (f"，今日量為 20 日均量 {f(vr, 1)} 倍" if vr else ""), tail),
        row("A", "週線 14RSI", f(wr[-1], 0) + ("，超賣" if wr[-1] < 35 else ""), wr[-1] < 35),
        row("A", "週線 RSI 底背離", "出現" if div else "沒有", div),
        row("A", "ADX 由 35 以上轉彎向下", f"目前 {f(ax[-1], 0)}" if ax else "無資料", ax_turn if ax else None),
        row("A", "日線 MACD 負值柱狀體連續縮短", "是" if sh else "否" if hist[-1] < 0 else "否，柱狀體為正", sh),
        row("A", "VIX／VIX3M", f"{f(ratio)}（大於 1.10 為期限結構倒掛）", ratio > 1.1),
    ]
    if mk == "tw":
        more.insert(4, row("W", "外資台指期淨部位", fut_t, fcover))
        if spot is not None:
            more.insert(5, row("W", "外資現貨賣超收斂至百億元內", f"{'買超' if spot >= 0 else '賣超'} {abs(spot) / 1e8:,.0f} 億元", spot > -1e10))
    lv, lvh = erp_levels(cfg["eps"], y10, cfg["erp"]), erp_levels(cfg["eps_hi"], y10, cfg["erp"]) if cfg["eps_hi"] else None
    table = []
    for k, z in enumerate(ZONES):
        rng = lambda L: [None if k == 5 else round(L[k]), None if k == 0 else round(L[k - 1])]
        table.append({"zone": z, "erp": [None if k == 0 else cfg["erp"][k - 1], None if k == 5 else cfg["erp"][k]], "idx": rng(lv), "hi": rng(lvh) if lvh else None,
                      "etf": [[None if q is None else round(q / px * p, 1) for q in rng(lv)] for _, p in prices]})
    return {"market": mk, "name": name, "date": long_rows[-1][0].isoformat(), "asof": CFG["asof"], "px": A.rnd(px), "eps": cfg["eps"], "epsHi": cfg["eps_hi"], "pe": A.rnd(px / cfg["eps"], 1),
            "y10": A.rnd(y10), "erp": A.rnd(erp), "erpHi": A.rnd(erp_hi), "zone": zone, "zoneName": ZONES[zone], "zoneHi": ZONES[sum(erp_hi >= q for q in cfg["erp"])] if erp_hi is not None else None,
            "hit": hit, "shots": shots, "more": more, "table": table, "etf": [{"code": a, "px": A.rnd(p)} for a, p in prices]}
