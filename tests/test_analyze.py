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
