"""歷史對照：找出和最近走勢最像的時期，並計算重大事件後的市場反應。"""
import datetime as dt
from statistics import median

import numpy as np

import analyze as A
from events import EVENTS

WIN, AFTER, TOP = 60, 60, 5


def analogs(dates, close):
    """比較『累積報酬路徑』：形狀與漲跌幅都要接近。平均差距越小越像。"""
    lg = np.log(np.asarray(close, float))
    n = len(lg)
    w = np.lib.stride_tricks.sliding_window_view(lg, WIN + 1)
    p = w - w.mean(axis=1, keepdims=True)
    now = p[-1]
    last = n - 1 - WIN - AFTER * 2  # 避開和最近走勢重疊，且要有完整的後續走勢
    cand = p[:last + 1]
    gap = np.sqrt(((cand - now) ** 2).mean(axis=1))
    cor = (cand @ now) / np.sqrt((cand ** 2).sum(axis=1) * (now ** 2).sum())
    out, used = [], []
    for i in np.argsort(gap):
        i = int(i)
        if len(out) == TOP:
            break
        if any(abs(i - u) < WIN for u in used):  # 同一段時期只取一次
            continue
        used.append(i)
        e = i + WIN
        path = (np.exp(lg[i:e + AFTER + 1] - lg[e]) - 1) * 100
        out.append({"start": dates[i].isoformat(), "end": dates[e].isoformat(), "until": dates[e + AFTER].isoformat(),
                    "gap": A.rnd(gap[i] * 100, 1), "cor": A.rnd(cor[i], 2), "path": [A.rnd(v, 2) for v in path],
                    "a20": A.rnd(path[WIN + 20], 1), "a60": A.rnd(path[WIN + 60], 1), "low": A.rnd(path[WIN:].min(), 1)})
    base = {}
    for k in (20, 60):
        r = np.exp(lg[k:] - lg[:-k]) - 1
        base[f"up{k}"], base[f"med{k}"] = A.rnd((r > 0).mean() * 100, 0), A.rnd(float(np.median(r)) * 100, 1)
    cur = (np.exp(lg[-WIN - 1:] - lg[-1]) - 1) * 100
    return {"now": [A.rnd(v, 2) for v in cur], "nowStart": dates[-WIN - 1].isoformat(), "matches": out, "base": base}


def reaction(dates, close, start):
    s = dt.date.fromisoformat(start)
    i = next((k for k, d in enumerate(dates) if d >= s), None)
    if i is None or i == 0 or (dates[i] - s).days > 14:
        return None
    c0, n = close[i - 1], len(close)
    at = lambda k: A.rnd((close[i + k - 1] / c0 - 1) * 100, 1) if i + k - 1 < n else None
    seg = close[i:i + 120]
    lo = min(range(len(seg)), key=seg.__getitem__)
    rec = None
    if seg[lo] < c0:
        rec = next((k - i + 1 for k in range(i + lo, n) if close[k] >= c0), -1)  # -1：尚未收復
    return {"day": dates[i].isoformat(), "d1": at(1), "d20": at(20), "d60": at(60), "low": A.rnd((seg[lo] / c0 - 1) * 100, 1), "rec": rec, "full": len(seg) == 120}


def build(mk, name, rows):
    dates, close = [r[0] for r in rows], [r[1] for r in rows]
    a = analogs(dates, close)
    ev = []
    for e in EVENTS:
        r = reaction(dates, close, e[mk]) if e[mk] else None
        if r:
            ev.append({k: e[k] for k in ("id", "date", "title", "desc", "src", "url")} | r)
    for m in a["matches"]:
        m["events"] = [e["id"] for e in EVENTS if e[mk] and m["start"] <= e["date"] <= m["until"]]
    ups = sum(m["a60"] > 0 for m in a["matches"])
    a["summary"] = {"up60": ups, "med60": A.rnd(median(m["a60"] for m in a["matches"]), 1), "n": len(a["matches"])}
    return {"market": mk, "name": name, "date": dates[-1].isoformat(), "from": dates[0].isoformat(), "days": len(dates), "win": WIN, "after": AFTER, **a, "events": ev[::-1]}
