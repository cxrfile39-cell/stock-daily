import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import analyze as A


def test_metrics():
    c = [100 + i for i in range(80)]
    m = A.metrics(c)
    assert m["close"] == 179 and m["ma20"] == 169.5 and m["ma60"] == 149.5
    assert m["rsi"] == 100 and m["pos52"] == 100 and A.trend(m) == "站上月線與季線"
    assert A.rsi([5.0] * 30) == 50


def test_wilder_rsi_known_series():
    # StockCharts 公開的 RSI 教學數列，第一個 14 日值約 70.5
    v = [44.3389, 44.0902, 44.1497, 43.6124, 44.3278, 44.8264, 45.0955, 45.4245, 45.8433, 46.0826, 45.8931, 46.0328, 45.6140, 46.2820, 46.2820]
    assert abs(A.rsi(v) - 70.5) < .1


def test_report_divergence():
    m = A.metrics([100 + i % 5 for i in range(80)])
    st = [{"name": n, "sector": "半導體", **m, "d1": d, "foreign": f} for n, d, f in (("甲", -1, 5), ("乙", -2, -9), ("丙", 1, 0))]
    r = A.report("tw", [{"name": "加權指數", **m, "d1": .5}], st, {}, {"total": -2e8, "foreign": -3e8, "trust": 1e8, "dealer": 0})
    txt = "".join(x["text"] for x in r["sections"])
    assert "少數權值股" in txt and "賣超 2.0 億元" in txt and "9 張" in txt


def test_pool_filters_warrants():
    import universe as U
    r = U.twse_list([("2330", "台積電", 9.0, 1.0), ("030001", "權證", 99.0, 1.0), ("00878", "ETF", 5.0, 1.0), ("9999", "無成交", 0.0, None)])
    assert [x[0] for x in r] == ["2330", "00878"]
    assert U.flt("1,234.5") == 1234.5 and U.flt("--") is None


def test_unsplit():
    assert [round(v, 2) for _, v in A.unsplit([(1, 100.0), (2, 104.0), (3, 26.0), (4, 27.0)])] == [25, 26, 26, 27]


def _days(n):
    import datetime as dt
    return [dt.date(2000, 1, 1) + dt.timedelta(days=i) for i in range(n)]


def test_analog_finds_planted_copy():
    import random
    import history as H
    rnd = random.Random(1)
    c = [100.0]
    for _ in range(1499):
        c.append(c[-1] * (1 + rnd.gauss(0, .01)))
    k = [c[i + 1] / c[i] for i in range(400, 460)]
    for r in k:  # 把第 400 天起的走勢接到最後
        c.append(c[-1] * r)
    a = H.analogs(_days(len(c)), c)
    assert a["matches"][0]["start"] == _days(401)[400].isoformat() and a["matches"][0]["gap"] == 0
    assert a["matches"][0]["path"][60] == 0 and len(a["matches"][0]["path"]) == 121


def test_reaction():
    import history as H
    d, c = _days(200), [100.0] * 10 + [90.0] * 5 + [80.0] * 5 + [101.0] * 180
    r = H.reaction(d, c, d[10].isoformat())
    assert (r["d1"], r["low"], r["rec"]) == (-10, -20, 11)


def test_swat_indicators():
    import swat as W
    up = [100 + i * .5 for i in range(260)]
    ax = W.adx([x + 1 for x in up], [x - 1 for x in up], up)
    assert ax[-1] > 95  # 單邊趨勢
    assert abs(W.rsi_series(up)[-1] - 100) < 1e-9
    s = W.stock(up, up, up, up, [1000] * 260)
    assert s["st"] == 4 and s["rs" "w"] is not None and s["m20"] > s["m50"] > s["m200"]
    # 每週取最後一個收盤
    import datetime as dt
    d = [(dt.date(2026, 12, 14) + dt.timedelta(days=i), i) for i in range(12)]
    assert W.weekly(d) == [6, 11]
    assert W.vix_state([20] * 10 + [36, 30, 28, 26, 24], 35) == (True, True)
    assert W.vix_state([20] * 14 + [36], 35) == (True, False)


def test_swat_stage2_and_stop():
    import swat as W
    # 長多後回檔到季線附近，再帶量站上月線
    c = [100 + i * .2 for i in range(230)] + [146 - i * .35 for i in range(18)] + [139.9, 139.8, 139.9, 145.5]
    v = [1000] * (len(c) - 1) + [2500]
    r = W.stock(c, c, c, c, v)
    assert r["vr"] == 2.5 and r["c2"][1] == "1"
    c = [100 + i * .2 for i in range(240)] + [128, 127, 126, 125, 124]
    r = W.stock(c, c, c, c, [1000] * 240 + [3000, 1000, 1000, 1000, 1000])
    assert r["st"] == 5 and r["ex"] == ["sl"]


def test_swat_erp_table_matches_document():
    import swat as W
    # 文件以 5.0% 殖利率計算：保守 EPS 2,650 → 45,600 / 40,800 / 36,800 / 33,900 / 31,300（四捨五入到百位）
    got = [round(x, -2) for x in W.erp_levels(2650, 5.0, W.CFG["tw"]["erp"])]
    assert all(abs(a - b) <= 100 for a, b in zip(got, [45600, 40800, 36800, 33900, 31300]))
    got = W.erp_levels(415, 5.0, W.CFG["us"]["erp"])
    assert all(abs(a - b) <= 25 for a, b in zip(got, [8300, 7840, 7140, 6680, 6180]))


def test_fundamentals():
    import fundamentals as F
    q = lambda v: [("2025-12-31", v), ("2026-03-31", v), ("2026-06-30", v), ("2026-09-30", v)]
    f = {"quarterlyNetIncome": q(10), "quarterlyOperatingIncome": q(12), "quarterlyEBIT": q(12), "quarterlyFreeCashFlow": q(5), "quarterlyOperatingRevenue": q(50),
         "quarterlyStockholdersEquity": q(100), "quarterlyTotalDebt": q(20), "quarterlyCashAndCashEquivalents": q(40), "quarterlyTotalAssets": q(200),
         "quarterlyTotalLiabilitiesNetMinorityInterest": q(100), "quarterlyTaxRateForCalcs": q(.25), "annualFreeCashFlow": [("2024-12-31", 10), ("2025-12-31", 12)]}
    r = F.compute(f, "TWD", {"marketCap": 20, "currency": "USD", "trailingPE": 20, "epsTrailingTwelveMonths": 1, "epsForward": 1.2}, 32)
    assert (r["roe"], r["roa"], r["roic"], r["om"], r["de"], r["fcfg"], r["pfcf"], r["peg"]) == (40, 20, 45, 24, 1, 20, 32, 1)


def test_top_lists():
    import tops as T
    info = [{"公司代號": str(1000 + i), "公司簡稱": f"甲{i}*", "產業別": "24" if i % 2 else "17", "已發行普通股數或TDR原股發行股數": str(1000 - i)} for i in range(80)]
    r = T.pick_tw(info, [(str(1000 + i), "", 1, 10.0) for i in range(80)])
    assert len(r) == 50 and r[0][:3] == ("1000.TW", "1000", "甲0") and {x[3] for x in r} == {"半導體", "金融"}
    q = {s: {"marketCap": 1e12 - i} for i, (s, *_ ) in enumerate(T.sp500())}
    u = T.pick_us(q, T.sp500())
    assert len(u) == 50 and "GOOG" not in [x[0] for x in u]


def test_breadth_text():
    import update as U
    import datetime as dt
    b = U.parse_breadth([{"title": "漲跌證券數合計", "data": [["上漲(漲停)", "5,024(48)", "651(18)"], ["下跌(跌停)", "4,695(139)", "321(1)"], ["持平", "798", "105"]]}], dt.date(2026, 12, 24))
    assert (b["up"], b["limUp"], b["down"], b["limDown"], b["flat"]) == (651, 18, 321, 1, 105)
    m = A.metrics([100 + i % 5 for i in range(80)])
    st = [{"name": "甲", "sector": "金融", **m, "d1": 1}]
    r = A.report("tw", [{"name": "加權指數", **m, "d1": 1}], st, {}, br=b)
    assert "全體上市股票有 651 檔上漲" in r["sections"][1]["text"] and "多數個股同步走高" in r["headline"]


def test_never_overwrite_with_older(tmp_path, monkeypatch):
    import datetime as dt
    import json
    import update as U
    monkeypatch.setattr(U, "DATA", tmp_path)
    (tmp_path / "tw.json").write_text(json.dumps({"date": "2026-12-29"}))
    assert U.is_older("tw.json", "2026-12-28") and not U.is_older("tw.json", "2026-12-29") and not U.is_older("us.json", "2026-12-01")
    d = dt.date
    assert U.extend([(d(2026, 12, 24), 1.0)], [(d(2026, 12, 24), 1.0), (d(2026, 12, 28), 2.0)])[-1] == (d(2026, 12, 28), 2.0)


def test_fill_index_from_twse(monkeypatch):
    import datetime as dt
    import update as U
    monkeypatch.setattr(U.time, "sleep", lambda s: None)
    data = {"FMTQIK": [["115/12/28", "1", "1", "1", "37,870.34", "-1"], ["115/12/29", "1", "1", "1", "38,774.44", "1"]], "MI_5MINS_HIST": [["115/12/29", "38,230.33", "38,928.34", "38,116.57", "38,774.44"]]}
    monkeypatch.setattr(U, "twse", lambda p, base, date: {"data": data[p]})
    px = {"^TWII": [(dt.date(2026, 12, 24), 38040.0), (dt.date(2026, 12, 28), 37870.0)]}
    U.fill_index(px, dt.date(2026, 12, 29))
    assert px["^TWII"][-1] == (dt.date(2026, 12, 29), 38774.44) and len(px["^TWII"]) == 3
    assert U.BARS["^TWII"][dt.date(2026, 12, 29)][1] == 38928.34
