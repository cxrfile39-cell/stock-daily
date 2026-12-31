const $ = (s, r = document) => r.querySelector(s);
const view = $("#view"), tip = $("#tip");
/* 建立元素；文字一律用 textContent，避免把外部資料當 HTML */
function h(tag, attrs = {}, ...kids) {
  const ns = ["svg", "path", "line", "text", "circle", "rect", "g"].includes(tag);
  const e = ns ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat(Infinity).filter(x => x != null && x !== false));
  return e;
}
const cache = {};
const load = p => cache[p] ??= fetch(`data/${p}.json`, { cache: "no-cache" }).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).catch(e => { delete cache[p]; throw e; });
const fmt = (x, n = 2) => x == null ? "–" : x.toLocaleString("zh-TW", { minimumFractionDigits: n, maximumFractionDigits: n });
const sg = (x, n = 2, u = "%") => x == null ? "–" : (x > 0 ? "+" : "") + fmt(x, n) + u;
const cls = x => x > 0 ? "up" : x < 0 ? "dn" : "";
const day = d => { const t = new Date(d + "T00:00"); return `${t.getFullYear()} 年 ${t.getMonth() + 1} 月 ${t.getDate()} 日（${"日一二三四五六"[t.getDay()]}）`; };

function showTip(x, y, lines) {
  tip.replaceChildren(...lines.map((l, i) => h(i ? "div" : "b", {}, l)));
  tip.hidden = false;
  const r = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(x + 14, innerWidth - r.width - 8)) + "px";
  tip.style.top = Math.max(8, y - r.height - 14) + "px";
}
const hideTip = () => { tip.hidden = true; };
addEventListener("scroll", hideTip, { passive: true });

/* ---- 自選股：只存在這個瀏覽器 ---- */
const Mine = {
  mem: [],
  get() { try { const v = JSON.parse(localStorage.getItem("mine")); return Array.isArray(v) ? v : []; } catch { return this.mem; } },
  set(v) { this.mem = v; try { localStorage.setItem("mine", JSON.stringify(v)); return true; } catch { return false; } },
  has(k) { return this.get().includes(k); },
  toggle(k) { const v = this.get(); return this.set(v.includes(k) ? v.filter(x => x !== k) : [...v, k]); },
};
function star(key, name, after) {
  const b = h("button", { class: "star", onclick: () => { Mine.toggle(key); paint(); after?.(); } });
  const paint = () => { const on = Mine.has(key); b.textContent = on ? "★" : "☆"; b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", `${on ? "移除" : "加入"}自選股：${name}`); };
  paint(); return b;
}

/* ---- 指數走勢 ---- */
let range = 126;
function indexChart(c) {
  const box = h("div"), series = [["close", "收盤", "--s1"], ["ma20", "月線", "--s2"], ["ma60", "季線", "--s3"]];
  const seg = h("div", { class: "seg", role: "group", "aria-label": "期間" }, [[63, "3 個月"], [126, "6 個月"], [252, "1 年"]].map(([n, t]) =>
    h("button", { "data-n": n, onclick: () => { range = n; draw(); } }, t)));
  function draw() {
    seg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.n === range));
    const W = Math.max(300, box.clientWidth || view.clientWidth || 340), H = W < 560 ? 230 : 300, L = 52, R = 10, T = 12, B = 26;
    const from = Math.max(0, c.dates.length - range), ds = c.dates.slice(from), n = ds.length;
    const val = Object.fromEntries(series.map(([k]) => [k, c[k].slice(from)]));
    const all = Object.values(val).flat().filter(v => v != null), lo = Math.min(...all), hi = Math.max(...all);
    const raw = (hi - lo) / 4, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * p).find(v => v >= raw);
    const y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step;
    const X = i => L + i / (n - 1) * (W - L - R), Y = v => T + (y1 - v) / (y1 - y0) * (H - T - B);
    const svg = h("svg", { viewBox: `0 0 ${W} ${H}`, height: H, tabindex: 0, role: "img", "aria-label": `${c.name}走勢圖，可用左右鍵查看每日數值` });
    for (let v = y0; v <= y1 + step / 2; v += step) svg.append(h("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: "var(--line)" }), h("text", { x: L - 8, y: Y(v) + 4, "text-anchor": "end" }, fmt(v, 0)));
    let lastX = -99;
    ds.forEach((d, i) => { if (i && d.slice(0, 7) !== ds[i - 1].slice(0, 7) && X(i) - lastX > 56 && X(i) < W - 24) { lastX = X(i); svg.append(h("text", { x: X(i), y: H - 6, "text-anchor": "middle" }, `${+d.slice(5, 7)} 月`)); } });
    for (const [k, , col] of [...series].reverse()) {
      let s = ""; val[k].forEach((v, i) => { if (v != null) s += `${s ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; });
      svg.append(h("path", { d: s, fill: "none", stroke: `var(${col})`, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    }
    svg.append(h("circle", { cx: X(n - 1), cy: Y(val.close[n - 1]), r: 4.5, fill: "var(--s1)", stroke: "var(--bg)", "stroke-width": 2 }));
    const cross = h("line", { y1: T, y2: H - B, stroke: "var(--axis)", visibility: "hidden" }); svg.append(cross);
    let at = n - 1;
    const point = (i, cy) => {
      at = Math.max(0, Math.min(n - 1, i)); const r = svg.getBoundingClientRect();
      cross.setAttribute("x1", X(at)); cross.setAttribute("x2", X(at)); cross.setAttribute("visibility", "visible");
      showTip(r.left + X(at) * r.width / W, cy ?? r.top + 60, [fmt(val.close[at]), ds[at], ...series.slice(1).map(([k, t]) => `${t} ${fmt(val[k][at])}`)]);
    };
    const out = () => { cross.setAttribute("visibility", "hidden"); hideTip(); };
    const mv = e => { const r = svg.getBoundingClientRect(); point(Math.round(((e.clientX - r.left) * W / r.width - L) / (W - L - R) * (n - 1)), e.clientY); };
    svg.addEventListener("pointermove", mv); svg.addEventListener("pointerdown", mv); svg.addEventListener("pointerleave", out); svg.addEventListener("blur", out);
    svg.addEventListener("keydown", e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); point(at + s); } });
    box.replaceChildren(svg);
  }
  const root = h("section", {}, h("div", { class: "chart-h" }, h("h2", {}, `${c.name}${/\w$/.test(c.name) ? " " : ""}走勢`), seg),
    h("div", { class: "legend" }, series.map(([, t, col]) => h("span", {}, h("i", { style: `background:var(${col})` }), t))), box);
  let w = 0;
  new ResizeObserver(() => { if (box.clientWidth !== w) { w = box.clientWidth; draw(); } }).observe(box);
  return root;
}
function spark(v) {
  const lo = Math.min(...v), hi = Math.max(...v), d = v.map((x, i) => `${i ? "L" : "M"}${(i / (v.length - 1) * 80 + 2).toFixed(1)} ${(23 - (x - lo) / (hi - lo || 1) * 20).toFixed(1)}`).join("");
  return h("svg", { viewBox: "0 0 84 26", "aria-hidden": "true" }, h("path", { d, fill: "none", stroke: "var(--ink2)", "stroke-width": 1.5, "stroke-linejoin": "round" }));
}

/* ---- 市場頁 ---- */
const srcLine = (ids, src) => h("p", { class: "src" }, "資料來源：", ids.flatMap((k, i) => [i ? "、" : "", h("a", { href: src[k].url, target: "_blank", rel: "noopener" }, src[k].name)]));
function reportBlocks(rep, src) {
  return h("div", { class: "cols" }, rep.sections.map(s => h("div", {}, h("h3", {}, s.title), h("p", {}, s.text), srcLine(s.sources, src))),
    rep.watch.length && h("div", {}, h("h3", {}, "接下來可以留意"), h("ul", {}, rep.watch.map(w => h("li", {}, w)))));
}
function quotes(idx, macro, br) {
  const items = idx.map(x => [x.name, fmt(x.close), sg(x.d1), x.d1]);
  for (const m of macro) items.push(m.name.includes("殖利率") ? [m.name, fmt(m.close) + "%", sg(m.chg * 100, 0, " 個基點"), m.chg] : [m.name, fmt(m.close), sg(m.d1), m.d1]);
  if (br) items.push([`${br.scope}上漲／下跌`, `${fmt(br.up, 0)}／${fmt(br.down, 0)}`, `持平 ${fmt(br.flat, 0)}`, 0]);
  return h("div", { class: "quotes" }, items.map(([n, v, c, d]) => h("div", {}, h("span", {}, n), h("b", {}, v), h("i", { class: cls(d) }, c), h("small", {}, MEANING[n]?.[0] ?? (br && n.startsWith(br.scope) ? breadthMean(br)[0] : "")))));
}
function board(d) {
  const groups = {}; d.stocks.forEach(s => (groups[s.sector] ??= []).push(s));
  const med = Object.fromEntries(d.report.sectors.map(s => [s.name, s.d1]));
  return h("div", { class: "board" }, Object.entries(groups).map(([g, l]) => h("div", { class: "sect" },
    h("div", {}, h("div", {}, g), med[g] != null && h("div", { class: cls(med[g]) }, sg(med[g]))),
    h("div", { class: "tiles" }, [...l].sort((a, b) => b.d1 - a.d1).map(s => {
      const a = Math.min(Math.abs(s.d1) / 5, 1) * .5 + (s.d1 ? .08 : 0);
      return h("button", { class: "tile num", title: `${s.name} ${s.code}`, style: `background:${s.d1 ? `rgba(var(--${s.d1 > 0 ? "up" : "dn"}-rgb),${a.toFixed(2)})` : "var(--soft)"}`,
        "aria-label": `${s.name} ${sg(s.d1)}，查看 S.W.A.T. 檢核`, onclick: () => openSwat(`${d.market}:${s.code}`) },
        h("b", {}, s.name), sg(s.d1));
    })))));
}
const SORTS = { d1: "今日漲跌", d20: "近 20 日漲跌", rsi: "RSI", pos52: "一年區間位置", foreign: "外資買賣超" };
function table(d) {
  const tw = d.market === "tw", body = h("tbody");
  const sel = h("select", { id: "sort", onchange: fill }, Object.entries(SORTS).filter(([k]) => tw || k !== "foreign").map(([k, t]) => h("option", { value: k }, t)));
  function fill() {
    const k = sel.value;
    body.replaceChildren(...[...d.stocks].sort((a, b) => (b[k] ?? -1e12) - (a[k] ?? -1e12)).map(s => h("tr", { id: "s-" + s.code },
      h("td", {}, swLink(`${d.market}:${s.code}`, h("span", {}, s.name), h("small", {}, s.code))), h("td", {}, fmt(s.close)), h("td", { class: cls(s.d1) }, sg(s.d1)), h("td", { class: cls(s.d20) }, sg(s.d20)),
      tw && h("td", { class: cls(s.foreign) }, sg(s.foreign, 0, "")), h("td", {}, fmt(s.rsi, 0)), h("td", {}, s.pos52 == null ? "–" : fmt(s.pos52, 0) + "%"), h("td", {}, s.trend), h("td", {}, spark(s.spark)), h("td", {}, star(`${d.market}:${s.code}`, s.name)))));
  }
  fill();
  return h("section", {}, h("div", { class: "tools" }, h("h2", {}, "個股一覽"), h("label", { class: "note" }, "排序 ", sel)),
    h("div", { class: "scroll", tabindex: 0, role: "region", "aria-label": "個股一覽表" }, h("table", {}, h("thead", {}, h("tr", {}, ["名稱", "收盤", "今日", "近 20 日", tw && "外資（張）", "RSI", "一年區間", "均線", "近 60 日", "自選"].filter(Boolean).map(t => h("th", { scope: "col" }, t)))), body)),
    h("p", { class: "note" }, "一年區間：0% 是近一年最低收盤價，100% 是最高。RSI 採 14 日。漲跌幅未還原除權息。", d.absent.length ? `今日尚無資料：${d.absent.join("、")}。` : ""));
}
async function market(mk) {
  const [d, meta] = await Promise.all([load(mk), load("meta")]);
  const mac = (mk === "tw" ? ["TWD=X"] : ["^VIX", "^TNX"]).map(k => meta.macro[k]).filter(Boolean);
  return [h("p", { class: "date" }, `${day(d.date)}收盤`), h("p", { class: "lead" }, d.report.headline), quotes(d.indices, mac, d.breadth), meanings(d.indices, mac, d.breadth),
    h("h2", {}, "今日解析"), reportBlocks(d.report, meta.sources), h("h2", {}, "市值前 50 大個股漲跌"), h("p", { class: "note" }, d.picked ? (mk === "tw" ? `上市公司依市值選出前 50 大，另加 4 檔常見 ETF。名單每月更新，目前依 ${d.picked} 的市值。點任一檔可看 S.W.A.T. 檢核。` : `S&P 500 成分股依市值選出前 50 大，另加 4 檔常見 ETF。名單每月更新，目前依 ${d.picked} 的市值。點任一檔可看 S.W.A.T. 檢核。`) : ""), board(d), indexChart(d.chart), table(d)];
}

/* ---- 自選股頁 ---- */
async function mine() {
  const [tw, us] = await Promise.all([load("pool-tw"), load("pool-us")]);
  const pool = new Map();
  for (const [m, l] of [["tw", tw], ["us", us]]) for (const s of l) pool.set(`${m}:${s.code}`, { ...s, m });
  const norm = x => x.toLowerCase().replace(/\s/g, "");
  const all = [...pool].map(([k, s]) => ({ k, s, code: norm(s.code), text: norm(s.name), en: norm(s.en || "") }));
  const search = q => {
    q = norm(q); if (!q) return [];
    const rank = x => x.code === q ? 0 : x.code.startsWith(q) ? 1 : x.text.startsWith(q) ? 2 : x.text.includes(q) || x.en.includes(q) ? 3 : 9;
    return all.map(x => [rank(x), x]).filter(r => r[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 30).map(r => r[1]);
  };
  const hits = h("ul", { class: "hits" }), list = h("div"), msg = h("p", { class: "note", role: "status" });
  const input = h("input", { type: "search", id: "q", placeholder: "輸入代號或名稱，例如 2330、鴻海、AAPL", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "搜尋股票" });
  const sel = h("select", { onchange: paint }, [["add", "加入順序"], ["d1", "今日漲跌"], ["d20", "近 20 日漲跌"], ["rsi", "RSI"]].map(([v, x]) => h("option", { value: v }, x)));
  const find = () => {
    const q = input.value, codes = q.split(/[,，、;\s]+/).filter(Boolean);
    if (codes.length > 1 && codes.every(c => all.some(x => x.code === norm(c)))) {
      return hits.replaceChildren(h("li", {}, h("button", { onclick: () => {
        const ks = codes.map(c => all.find(x => x.code === norm(c)).k); Mine.set([...new Set([...Mine.get(), ...ks])]); input.value = ""; hits.replaceChildren(); paint(); } }, `加入這 ${codes.length} 檔`)));
    }
    const r = search(q);
    hits.replaceChildren(...(r.length ? r.map(x => h("li", {}, h("button", { onclick: () => { if (!Mine.has(x.k)) Mine.toggle(x.k); input.value = ""; hits.replaceChildren(); paint(); } },
      h("span", {}, x.s.name, " ", h("small", {}, x.s.code)), h("small", {}, Mine.has(x.k) ? "已加入" : x.s.m === "tw" ? "台股" : "美股")))) : q.trim() ? [h("li", {}, h("p", { class: "note" }, "找不到這檔股票。可以改用代號搜尋，或確認它在收錄範圍內。"))] : []));
  };
  input.addEventListener("input", find);
  input.addEventListener("keydown", e => { if (e.key === "Escape") { input.value = ""; find(); } if (e.key === "Enter" && !e.isComposing) $("button", hits)?.click(); });
  const say = x => { msg.textContent = x; };
  function paint() {
    const ks = Mine.get(), k = sel.value, rows = ks.map(x => pool.get(x) || { miss: true, key: x });
    if (k !== "add") rows.sort((a, b) => (b[k] ?? -1e9) - (a[k] ?? -1e9));
    const latest = { tw: tw.reduce((a, x) => a > x.date ? a : x.date, ""), us: us.reduce((a, x) => a > x.date ? a : x.date, "") };
    if (!ks.length) return list.replaceChildren(h("p", {}, "還沒有自選股。在上面搜尋加入，或到台股、美股頁的個股一覽點星號。"));
    list.replaceChildren(h("div", { class: "tools" }, h("p", { class: "note", style: "margin:0" }, `${ks.length} 檔，台股 ${latest.tw.slice(5).replace("-", "/")}、美股 ${latest.us.slice(5).replace("-", "/")} 收盤`), h("label", { class: "note" }, "排序 ", sel)),
      h("ul", { class: "mine", style: "margin-top:10px" }, rows.map(s => s.miss ? h("li", {}, h("div", { class: "nm" }, s.key.split(":")[1], h("small", {}, "目前沒有資料")), h("span"), h("span"), star(s.key, s.key, paint))
        : h("li", {}, h("div", { class: "nm" }, swLink(`${s.m}:${s.code}`, s.name), h("small", {}, `${s.code}　${s.m === "tw" ? "台股" : "美股"}`)), spark(s.spark),
          h("div", { class: "px num" }, h("b", {}, fmt(s.close)), h("span", { class: cls(s.d1) }, sg(s.d1))), star(`${s.m}:${s.code}`, s.name, paint),
          h("p", {}, `${s.trend}，近 5 日 ${sg(s.d5)}、近 20 日 ${sg(s.d20)}。RSI ${fmt(s.rsi, 0)}${s.rsi >= 70 ? "（偏熱）" : s.rsi <= 30 ? "（偏弱）" : ""}，位在一年區間的 ${fmt(s.pos52, 0)}%。`,
            s.foreign ? `外資${s.foreign > 0 ? "買超" : "賣超"} ${fmt(Math.abs(s.foreign), 0)} 張。` : "", s.date < latest[s.m] ? `資料日期 ${s.date}。` : "",
            s.sw && swLink(`${s.m}:${s.code}`, `S.W.A.T.：${STAGE[s.sw.st]}`))))),
      h("div", { class: "acts" }, h("button", { class: "ghost", onclick: async () => {
        const c = Mine.get().map(x => x.split(":")[1]).join(",");
        try { await navigator.clipboard.writeText(c); say("已複製。到另一個裝置，把它貼到搜尋框就能一次加入。"); } catch { say("清單：" + c); } } }, "複製清單"),
        h("button", { class: "ghost", onclick: () => { if (confirm("要清空所有自選股嗎？")) { Mine.set([]); paint(); } } }, "清空")), msg);
  }
  paint();
  return [h("p", { class: "lead" }, "自選股"), h("div", { class: "find" }, input, hits), list,
    h("p", { class: "note", style: "margin-top:22px" }, `可選 ${tw.length} 檔台股（上市、上櫃成交金額較大者）和 ${us.length} 檔美股（S&P 500、常見 ETF 與 ADR）。`),
    h("p", { class: "note" }, "清單只存在這個瀏覽器，不會上傳，其他人也看不到。清除瀏覽資料會一併刪除。iPhone 主畫面的 app 和 Safari 是分開儲存的，建議先加到主畫面，再從 app 裡選股。")];
}

/* ---- 投資配置 ---- */
function plan() {
  const out = h("div", { "aria-live": "polite" }); let saved = {};
  try { saved = JSON.parse(localStorage.getItem("plan")) || {}; } catch { }
  const sels = Object.fromEntries(FIELDS.map(([k, , o]) => [k, h("select", { onchange: run }, o.map(([v, t]) => h("option", { value: v, selected: saved[k] === v }, t)))]));
  function run() {
    const a = Object.fromEntries(Object.entries(sels).map(([k, s]) => [k, s.value]));
    try { localStorage.setItem("plan", JSON.stringify(a)); } catch { }
    const p = makePlan(a), order = [];
    const cite = ids => ids.map(k => { if (!order.includes(k)) order.push(k); const n = order.indexOf(k) + 1; return h("sup", {}, h("a", { href: "#ref-" + n, "aria-label": `來源 ${n}`, onclick: e => { e.preventDefault(); document.getElementById("ref-" + n).scrollIntoView({ block: "center" }); } }, `[${n}]`)); });
    const parts = [
      p.first && h("div", { class: "first" }, h("h3", {}, p.first[0]), h("p", {}, p.first[1], cite(p.first[2]))),
      h("h2", { style: "margin-top:0" }, "參考配置"),
      p.stock ? h("div", { class: "mix", role: "img", "aria-label": `股票 ${p.stock}%，債券 ${100 - p.stock}%` }, h("div", { style: `flex:${p.stock};background:#2370cd` }, `股票 ${p.stock}%`), h("div", { style: `flex:${100 - p.stock};background:#566274` }, `債券 ${100 - p.stock}%`))
        : h("div", { class: "mix" }, h("div", { style: "flex:1;background:#566274" }, "以現金類資產為主")),
      h("p", {}, p.why[0], cite(p.why[1])), h("h2", {}, "執行時的建議"),
      h("ul", { class: "advice" }, p.tips.map(([t, r]) => h("li", {}, t, cite(r))))];
    out.replaceChildren(...parts.filter(Boolean), h("h2", {}, "參考資料"),
      h("ol", { class: "refs" }, order.map((k, i) => h("li", { id: "ref-" + (i + 1) }, h("a", { href: REFS[k][1], target: "_blank", rel: "noopener" }, REFS[k][0])))),
      h("p", { class: "note" }, "來源查核日期：2026 年 12 月 25 日。SEC、FINRA 與 Vanguard 是美國資料，稅務與商品規定和台灣不同。"),
      h("p", { class: "note" }, "選項和配置的對應規則是本站設定的簡化版本，屬於一般理財教育，不推介個股。沒有考慮你的收入、稅務與家庭狀況，做決定前請諮詢合格的理財顧問。"));
  }
  run();
  return [h("p", { class: "lead" }, "依你的財務分類，看參考配置"), h("div", { class: "form" }, FIELDS.map(([k, t]) => h("label", {}, t, sels[k]))), out];
}

/* ---- 歷史對照 ---- */
let echoMk = "tw";
const span = (a, b) => { const f = d => `${+d.slice(0, 4)} 年 ${+d.slice(5, 7)} 月`; return `${f(a)}至 ${a.slice(0, 4) === b.slice(0, 4) ? `${+b.slice(5, 7)} 月` : f(b)}`; };
function twinChart(now, m, lo, hi) {
  const W = 360, H = 190, L = 40, R = 8, T = 10, B = 24, N = m.path.length - 1, Z = now.length - 1;
  const step = [5, 10, 20, 25, 50].find(s => (hi - lo) / s <= 5) || 100, y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step;
  const X = i => L + i / N * (W - L - R), Y = v => T + (y1 - v) / (y1 - y0) * (H - T - B);
  const line = v => v.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(p).toFixed(1)}`).join("");
  const svg = h("svg", { viewBox: `0 0 ${W} ${H}`, tabindex: 0, role: "img", "aria-label": `最近走勢與 ${span(m.start, m.end)} 的比較，之後 60 個交易日 ${sg(m.a60, 1)}` });
  for (let v = y0; v <= y1; v += step) svg.append(h("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: v ? "var(--line)" : "var(--axis)" }), h("text", { x: L - 6, y: Y(v) + 4, "text-anchor": "end" }, `${v > 0 ? "+" : ""}${v}%`));
  svg.append(h("line", { x1: X(Z), x2: X(Z), y1: T, y2: H - B, stroke: "var(--ink2)", "stroke-width": 1.5, "stroke-dasharray": "6 4" }));
  for (const [i, s, a] of [[0, "60 日前", "start"], [Z, "現在", "middle"], [N, "60 日後", "end"]]) svg.append(h("text", { x: X(i), y: H - 6, "text-anchor": a }, s));
  const p = (d, c) => h("path", { d, fill: "none", stroke: `var(${c})`, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" });
  svg.append(p(line(m.path), "--s2"), p(line(now), "--s1"), h("circle", { cx: X(N), cy: Y(m.path[N]), r: 4.5, fill: "var(--s2)", stroke: "var(--bg)", "stroke-width": 2 }));
  const cross = h("line", { y1: T, y2: H - B, stroke: "var(--axis)", visibility: "hidden" }); svg.append(cross);
  let at = Z;
  const point = (i, cy) => { at = Math.max(0, Math.min(N, i)); const r = svg.getBoundingClientRect(); cross.setAttribute("x1", X(at)); cross.setAttribute("x2", X(at)); cross.setAttribute("visibility", "visible");
    showTip(r.left + X(at) * r.width / W, cy ?? r.top + 40, [at === Z ? "基準日" : at < Z ? `${Z - at} 個交易日前` : `${at - Z} 個交易日後`, `當時 ${sg(m.path[at], 1)}`, ...(at <= Z ? [`最近 ${sg(now[at], 1)}`] : [])]); };
  const mv = e => { const r = svg.getBoundingClientRect(); point(Math.round(((e.clientX - r.left) * W / r.width - L) / (W - L - R) * N), e.clientY); };
  const out = () => { cross.setAttribute("visibility", "hidden"); hideTip(); };
  svg.addEventListener("pointermove", mv); svg.addEventListener("pointerdown", mv); svg.addEventListener("pointerleave", out); svg.addEventListener("blur", out);
  svg.addEventListener("keydown", e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); point(at + s); } });
  return svg;
}
const st = (t, v, n = 1) => h("span", {}, t + " ", h("b", { class: cls(v) }, sg(v, n)));
async function echo() {
  const d = await load("history-" + echoMk), s = d.summary, ev = Object.fromEntries(d.events.map(e => [e.id, e]));
  const all = [...d.now, ...d.matches.flatMap(m => m.path)], lo = Math.min(...all), hi = Math.max(...all);
  const seg = h("div", { class: "seg", role: "group", "aria-label": "市場" }, [["tw", "台股"], ["us", "美股"]].map(([k, t]) => h("button", { "aria-pressed": String(k === echoMk), onclick: () => { echoMk = k; route(true); } }, t)));
  const rec = e => e.rec == null ? "沒有跌破" : e.rec < 0 ? "尚未收復" : e.rec > 500 ? `約 ${fmt(e.rec / 250, 0)} 年` : `${e.rec} 個交易日`;
  return [seg, h("p", { class: "date", style: "margin-top:12px" }, `${d.name}，${day(d.date)}收盤`),
    h("p", { class: "lead" }, `歷史上最像的 ${s.n} 段走勢，之後 ${d.after} 個交易日有 ${s.up60} 段上漲`),
    h("p", { style: "max-width:44em" }, `五段的中位數是 ${sg(s.med60, 1)}。作為對照，${d.name}在 ${d.from.slice(0, 4)} 年以來的任意一天，往後 60 個交易日有 ${fmt(d.base.up60, 0)}% 的時候上漲，中位數 ${sg(d.base.med60, 1)}。`),
    h("p", { class: "warn" }, h("b", {}, "走勢相似，不代表後續會一樣"), "五段樣本很少，每次的利率、產業和政策背景也不同。這裡只供回顧，不是預測。"),
    h("h2", {}, "最近走勢和當年的比較"),
    h("div", { class: "legend", style: "margin-bottom:14px" }, h("span", {}, h("i", { style: "background:var(--s1)" }), "最近 60 個交易日"), h("span", {}, h("i", { style: "background:var(--s2)" }), "當年，以及之後 60 個交易日")),
    h("div", { class: "twins" }, d.matches.map(m => h("div", {}, h("h3", {}, span(m.start, m.end)), twinChart(d.now, m, lo, hi),
      h("div", { class: "stat" }, st("之後 20 日", m.a20), st("之後 60 日", m.a60), st("期間最低", m.low), h("span", {}, "相關係數 ", h("b", {}, fmt(m.cor)))),
      h("p", {}, m.events.filter(i => ev[i]).length ? ["同一時期：", m.events.filter(i => ev[i]).flatMap((i, n) => [n ? "、" : "", h("a", { href: "#echo", onclick: e => { e.preventDefault(); document.getElementById("e-" + i).scrollIntoView({ block: "center" }); } }, ev[i].title)])] : "同一時期沒有收錄的重大事件。")))),
    h("h2", {}, `重大事件後，${d.name}怎麼走`),
    h("p", { class: "note" }, "漲跌幅都和事件前最後一個收盤價比較。「最低」取事件後 120 個交易日內的收盤價，「收復」是回到事件前收盤價所需的時間。"),
    h("ul", { class: "events" }, d.events.map(e => h("li", { id: "e-" + e.id }, h("div", {}, h("h3", {}, e.title), h("p", { class: "note" }, day(e.date)), h("p", {}, e.desc), h("p", { class: "src" }, "資料來源：", h("a", { href: e.url, target: "_blank", rel: "noopener" }, e.src))),
      h("div", { class: "stat", style: "align-content:start" }, st("首日", e.d1), st("20 日", e.d20), st("60 日", e.d60), st(e.full ? "最低" : "目前最低", e.low), h("span", {}, "收復 ", h("b", {}, rec(e))))))),
    h("p", { class: "note", style: "margin-top:16px" }, `比對方式：把最近 ${d.win} 個交易日的累積報酬路徑，和 ${d.from.slice(0, 4)} 年以來的每一段比較，取平均差距最小、時間不重疊的五段。指數資料來自 Yahoo Finance，不含股息。`,
      d.market === "tw" ? "台股資料從 1997 年 7 月開始，因此不含 1990 年的萬點崩盤。" : "")];
}

/* ---- 過去日報 ---- */
async function past() {
  const [list, meta] = await Promise.all([load("archive/index"), load("meta")]);
  const ul = h("ul", { class: "past" });
  const sel = h("select", { onchange: fill }, [["", "全部市場"], ["tw", "台股"], ["us", "美股"]].map(([v, t]) => h("option", { value: v }, t)));
  function fill() {
    ul.replaceChildren(...list.filter(x => !sel.value || x.market === sel.value).map(x => {
      const box = h("div"), b = h("button", { "aria-expanded": "false", onclick: async () => {
        const open = b.getAttribute("aria-expanded") === "true"; b.setAttribute("aria-expanded", !open);
        if (open) return box.replaceChildren();
        try { const d = await load("archive/" + x.key); box.replaceChildren(h("div", { style: "padding:18px 0 28px" }, reportBlocks(d.report, meta.sources))); }
        catch { box.replaceChildren(h("p", { class: "note" }, "這一天的解析載入失敗，請連上網路後再點一次。")); b.setAttribute("aria-expanded", "false"); }
      } }, h("small", {}, `${x.market === "tw" ? "台股" : "美股"}　${day(x.date)}`), x.headline);
      return h("li", {}, b, box);
    }));
  }
  fill();
  return [h("div", { class: "tools" }, h("p", { class: "lead", style: "margin-bottom:10px" }, "過去日報"), sel), ul];
}

/* ---- 風險聲明 ---- */
const LEGAL = [
  ["投資風險", "股票、ETF、基金與債券的價格都會波動，可能損失部分或全部本金。海外投資另有匯率、稅務與當地法規風險。過去績效、歷史走勢與技術指標都不能保證未來結果。"],
  ["內容性質", "本站為免費的個人網站，供親友參考，內容是公開資料整理與一般理財教育，不是任何有價證券的買賣要約、招攬或推介，也不是針對特定人的投資、法律或稅務建議。"],
  ["本站身分", "本站不是證券投資顧問事業，未收取報酬提供證券分析或推介，也不代客操作、不經營付費群組。若有人以本站名義收費或邀請加入群組，請勿相信。"],
  ["投資配置頁", "選單結果由簡化規則產生，未考慮你的收入、負債細節、稅務與家庭狀況。投資前請閱讀公開說明書，必要時諮詢合格的專業人員。"],
  ["瀏覽統計", "本站使用 GoatCounter 計算瀏覽人次，只記錄造訪次數等統計資料。你的自選股、財務分類選項都只存在自己的瀏覽器，不會傳出去。"],
  ["資料正確性", "行情與法人資料來自第三方，可能延遲、缺漏或有誤，也可能事後更正。交易前請以交易所與券商公布的資料為準。"],
  ["責任範圍", "使用者應獨立判斷並自行承擔投資結果。在法律允許的範圍內，本站不對因使用或無法使用本站內容而產生的損失負責。"],
  ["第三方名稱", "本站引用的機構、公司與商標屬於各自的權利人。引用不代表該機構認可本站，也不代表本站推薦其商品。"],
];
const risk = () => [h("p", { class: "lead" }, "投資風險與免責聲明"), h("div", { class: "legal" }, LEGAL.map(([t, x]) => [h("h2", {}, t), h("p", {}, x)]).flat())];

/* ---- 路由 ---- */
let seq = 0;
async function route(keep) {
  const deep = /^#swat:(tw|us):([\w.-]+)$/.exec(location.hash);  // 分享單一個股的網址
  if (deep) { swMode = "stock"; swPick = `${deep[1]}:${deep[2]}`; swFrom = null; history.replaceState(null, "", "#swat"); }
  const r = { tw: () => market("tw"), us: () => market("us"), mine, swat, plan, echo, past, start, terms, guide, risk }, k = location.hash.slice(1), key = k === "guide" ? "start" : r[k] ? k : "tw", me = ++seq;
  document.querySelectorAll(".tabs a").forEach(a => a.hash === "#" + key ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  const cur = $(".tabs [aria-current]"), bar = $(".tabs"); if (cur) bar.scrollLeft = cur.offsetLeft - bar.clientWidth / 2 + cur.offsetWidth / 2;
  hideTip();
  let nodes;
  try { nodes = await r[key](); } catch { nodes = [h("p", { class: "lead" }, "資料載入失敗"), h("p", {}, "請確認網路連線，再重新整理一次。"), h("button", { class: "solid", onclick: route }, "重新載入")]; }
  if (me !== seq) return;
  const help = await pageHelp(key === "us" ? "tw" : key);
  if (me !== seq) return;
  view.replaceChildren(...(help ? [help] : []), ...nodes); annotate(view);
  let y = 0; if (key === "start" && tour) { y = tour.y; tour = null; }
  if (swFrom && swFrom.k === key) { y = swFrom.y; swFrom = null; } else if (key !== "swat") swFrom = null;
  try { y = +sessionStorage.getItem("y") || y; sessionStorage.removeItem("y"); } catch { }
  if (keep !== true) scrollTo(0, y);
  afterRoute(key);
}
addEventListener("hashchange", route); route();
load("meta").then(m => { $("#updated").textContent = `最後更新：${m.updated.slice(0, 16).replace("T", " ")}（台北時間）。每個交易日收盤後自動更新。`; }).catch(() => { });

/* 瀏覽人次：GoatCounter（和其他站共用 cxrfile2 帳號，只取本站路徑）。
   今日以台北時間起算；數字由對方快取，最多延遲約 4 小時；讀不到就不顯示 */
(async () => {
  const u = "https://cxrfile2.goatcounter.com/counter/" + encodeURIComponent("/stock-daily/") + ".json", day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const get = async q => { const r = await fetch(u + q); if (r.status === 404) return null; if (!r.ok) throw Error(r.status); return String((await r.json()).count).trim(); };
  const show = async () => {
    const [today, total] = await Promise.all([get("?start=" + day), get("")]);
    if (total == null) return false;  // 還沒有任何紀錄
    $("#v-today").textContent = today ?? "0"; $("#v-total").textContent = total; $("#views").hidden = false; return true;
  };
  try { if (await show()) return; } catch { }
  setTimeout(() => show().catch(() => { }), 12000);  // 第一位訪客：等這次造訪記錄後再試一次
})();

/* 頁面局部更新（例如換股票）後，補上名詞解釋 */
let pend = 0;
new MutationObserver(() => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; annotate(view); }); }).observe(view, { childList: true, subtree: true });
document.addEventListener("click", e => { if (!e.target.closest(".term,svg")) hideTip(); });

/* ---- 從背景切回來時檢查有沒有新內容，有就重新載入並回到原本位置 ---- */
let updated = null, checked = Date.now();
load("meta").then(m => { updated = m.updated; }).catch(() => { });
async function refresh() {
  if (document.visibilityState !== "visible" || Date.now() - checked < 60000) return;
  if ($("#howto").open || $("#sharebox").open || document.activeElement?.value && document.activeElement.type === "search") return;
  checked = Date.now();
  try {
    const m = await fetch("data/meta.json", { cache: "no-cache" }).then(r => r.json());
    if (updated && m.updated !== updated) { try { sessionStorage.setItem("y", scrollY); } catch { } location.reload(); }
    updated = m.updated;
  } catch { /* 離線時維持目前畫面 */ }
}
document.addEventListener("visibilitychange", refresh);
addEventListener("pageshow", refresh); addEventListener("online", refresh);

/* ---- 分享：網址會指向目前這一頁；在個股檢核時指向那一檔 ---- */
function shareInfo() {
  const base = location.origin + location.pathname, k = location.hash.slice(1), tab = document.querySelector(".tabs [aria-current]");
  if (k === "swat" && swMode === "stock" && swShown) return { url: `${base}#swat:${swShown.key}`, text: `${swShown.name}的 S.W.A.T. 檢核` };
  return tab && k && k !== "tw" ? { url: `${base}#${k === "guide" ? "start" : k}`, text: tab.textContent } : { url: base, text: "台股與美股每日收盤解析" };
}
$("#share").addEventListener("click", async () => {
  const s = shareInfo();
  if (navigator.share) { try { await navigator.share({ title: `台美股日報：${s.text}`, url: s.url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  $("#share-what").textContent = s.text; $("#share-url").value = s.url; $("#share-copy").textContent = "複製網址"; $("#sharebox").showModal();
});
$("#share-copy").addEventListener("click", async () => {
  const i = $("#share-url"); let ok = true;
  try { await navigator.clipboard.writeText(i.value); } catch { i.select(); ok = document.execCommand("copy"); }
  $("#share-copy").textContent = ok ? "已複製，可以貼上了" : "請長按網址複製";
});

/* ---- 加到主畫面 ---- */
const btn = $("#install"), nudge = $("#nudge"), UA = navigator.userAgent;
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), isAndroid = /Android/.test(UA);
const inApp = /Line\/|FBAN|FBAV|Instagram|MicroMessenger|; wv\)/.test(UA) || (/iPhone|iPod/.test(UA) && !/Safari\//.test(UA));
let prompt = null, dismissed = false;
try { dismissed = localStorage.getItem("nudge") === "off"; } catch { }
btn.hidden = standalone;
nudge.hidden = standalone || dismissed || !(isIOS || isAndroid);
addEventListener("beforeinstallprompt", e => { e.preventDefault(); prompt = e; $("#nudge-go").textContent = "加入"; });
addEventListener("appinstalled", () => { btn.hidden = nudge.hidden = true; });
$("#nudge-x").addEventListener("click", () => { nudge.hidden = true; try { localStorage.setItem("nudge", "off"); } catch { } });
const glyph = d => h("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, h("path", { d, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" }));
const SHARE = "M12 15V3M8 7l4-4 4 4M7 10H5v11h14V10h-2", PLUS = "M4 4h16v16H4zM12 8v8M8 12h8", DOTS = "M5 12h.01M12 12h.01M19 12h.01", VDOTS = "M12 5h.01M12 12h.01M12 19h.01";
async function addHome() {
  if (prompt) { prompt.prompt(); await prompt.userChoice; prompt = null; return; }
  const open = inApp && h("li", {}, `你正在用 app 內建的瀏覽器。請先從選單選「${isIOS ? "用 Safari 開啟" : "用 Chrome 開啟"}」，再繼續`);
  const steps = isIOS ? [open, h("li", {}, "點分享", glyph(SHARE), "。沒看到的話，先點", glyph(DOTS), "就會出現"), h("li", {}, "往下滑，選「加入主畫面」", glyph(PLUS)), h("li", {}, "有「以網頁 App 開啟」的話請保持開啟，再點「加入」")]
    : isAndroid ? [open, h("li", {}, "點 Chrome 右上角的選單", glyph(VDOTS)), h("li", {}, "選「加到主畫面」或「安裝應用程式」"), h("li", {}, "點「安裝」或「新增」")]
      : [h("li", {}, "用手機開啟這個網頁，就會看到手機的步驟"), h("li", {}, "電腦請用 Chrome 或 Edge，點網址列右側的安裝圖示")];
  const url = location.href.split("#")[0], cp = h("button", { class: "ghost", type: "button", style: "margin-top:6px", onclick: async () => { try { await navigator.clipboard.writeText(url); cp.textContent = "已複製網址"; } catch { cp.textContent = url; } } }, "複製網址");
  $("#howto-b").replaceChildren(h("ol", { class: "steps" }, steps.filter(Boolean)), ...(inApp ? [cp] : []));
  $("#howto").showModal();
}
btn.addEventListener("click", addHome); $("#nudge-go").addEventListener("click", addHome);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { });
