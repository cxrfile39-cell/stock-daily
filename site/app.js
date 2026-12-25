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
  e.append(...kids.flat().filter(x => x != null && x !== false));
  return e;
}
const cache = {};
const load = p => cache[p] ??= fetch(`data/${p}.json`).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).catch(e => { delete cache[p]; throw e; });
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
function quotes(idx, macro) {
  const items = idx.map(x => [x.name, fmt(x.close), sg(x.d1), x.d1]);
  for (const m of macro) items.push(m.name.includes("殖利率") ? [m.name, fmt(m.close) + "%", sg(m.chg * 100, 0, " 個基點"), m.chg] : [m.name, fmt(m.close), sg(m.d1), m.d1]);
  return h("div", { class: "quotes" }, items.map(([n, v, c, d]) => h("div", {}, h("span", {}, n), h("b", {}, v), h("i", { class: cls(d) }, c))));
}
function board(d) {
  const groups = {}; d.stocks.forEach(s => (groups[s.sector] ??= []).push(s));
  const med = Object.fromEntries(d.report.sectors.map(s => [s.name, s.d1]));
  return h("div", { class: "board" }, Object.entries(groups).map(([g, l]) => h("div", { class: "sect" },
    h("div", {}, h("div", {}, g), med[g] != null && h("div", { class: cls(med[g]) }, sg(med[g]))),
    h("div", { class: "tiles" }, [...l].sort((a, b) => b.d1 - a.d1).map(s => {
      const a = Math.min(Math.abs(s.d1) / 5, 1) * .5 + (s.d1 ? .08 : 0);
      return h("button", { class: "tile num", title: `${s.name} ${s.code}`, style: `background:${s.d1 ? `rgba(var(--${s.d1 > 0 ? "up" : "dn"}-rgb),${a.toFixed(2)})` : "var(--soft)"}`,
        onclick: () => { const r = document.getElementById("s-" + s.code); document.querySelectorAll("tr.hit").forEach(x => x.classList.remove("hit")); r.classList.add("hit"); r.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } },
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
      h("td", {}, s.name, h("small", {}, s.code)), h("td", {}, fmt(s.close)), h("td", { class: cls(s.d1) }, sg(s.d1)), h("td", { class: cls(s.d20) }, sg(s.d20)),
      tw && h("td", { class: cls(s.foreign) }, sg(s.foreign, 0, "")), h("td", {}, fmt(s.rsi, 0)), h("td", {}, s.pos52 == null ? "–" : fmt(s.pos52, 0) + "%"), h("td", {}, s.trend), h("td", {}, spark(s.spark)))));
  }
  fill();
  return h("section", {}, h("div", { class: "tools" }, h("h2", {}, "個股一覽"), h("label", { class: "note" }, "排序 ", sel)),
    h("div", { class: "scroll", tabindex: 0, role: "region", "aria-label": "個股一覽表" }, h("table", {}, h("thead", {}, h("tr", {}, ["名稱", "收盤", "今日", "近 20 日", tw && "外資（張）", "RSI", "一年區間", "均線", "近 60 日"].filter(Boolean).map(t => h("th", { scope: "col" }, t)))), body)),
    h("p", { class: "note" }, "一年區間：0% 是近一年最低收盤價，100% 是最高。RSI 採 14 日。漲跌幅未還原除權息。", d.absent.length ? `今日尚無資料：${d.absent.join("、")}。` : ""));
}
async function market(mk) {
  const [d, meta] = await Promise.all([load(mk), load("meta")]);
  const mac = (mk === "tw" ? ["TWD=X"] : ["^VIX", "^TNX"]).map(k => meta.macro[k]).filter(Boolean);
  return [h("p", { class: "date" }, `${day(d.date)}收盤`), h("p", { class: "lead" }, d.report.headline), quotes(d.indices, mac),
    h("h2", {}, "今日解析"), reportBlocks(d.report, meta.sources), h("h2", {}, "追蹤個股漲跌"), board(d), indexChart(d.chart), table(d)];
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

/* ---- 歷史 ---- */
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
  return [h("div", { class: "tools" }, h("p", { class: "lead", style: "margin-bottom:10px" }, "歷史解析"), sel), ul];
}

/* ---- 風險聲明 ---- */
const LEGAL = [
  ["投資風險", "股票、ETF、基金與債券的價格都會波動，可能損失部分或全部本金。海外投資另有匯率、稅務與當地法規風險。過去績效、歷史走勢與技術指標都不能保證未來結果。"],
  ["內容性質", "本站為免費的個人網站，供親友參考，內容是公開資料整理與一般理財教育，不是任何有價證券的買賣要約、招攬或推介，也不是針對特定人的投資、法律或稅務建議。"],
  ["本站身分", "本站不是證券投資顧問事業，未收取報酬提供證券分析或推介，也不代客操作、不經營付費群組。若有人以本站名義收費或邀請加入群組，請勿相信。"],
  ["投資配置頁", "選單結果由簡化規則產生，未考慮你的收入、負債細節、稅務與家庭狀況。投資前請閱讀公開說明書，必要時諮詢合格的專業人員。"],
  ["資料正確性", "行情與法人資料來自第三方，可能延遲、缺漏或有誤，也可能事後更正。交易前請以交易所與券商公布的資料為準。"],
  ["責任範圍", "使用者應獨立判斷並自行承擔投資結果。在法律允許的範圍內，本站不對因使用或無法使用本站內容而產生的損失負責。"],
  ["第三方名稱", "本站引用的機構、公司與商標屬於各自的權利人。引用不代表該機構認可本站，也不代表本站推薦其商品。"],
];
const risk = () => [h("p", { class: "lead" }, "投資風險與免責聲明"), h("div", { class: "legal" }, LEGAL.map(([t, x]) => [h("h2", {}, t), h("p", {}, x)]).flat())];

/* ---- 路由 ---- */
let seq = 0;
async function route() {
  const r = { tw: () => market("tw"), us: () => market("us"), plan, past, risk }, k = location.hash.slice(1), key = r[k] ? k : "tw", me = ++seq;
  document.querySelectorAll(".tabs a").forEach(a => a.hash === "#" + key ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  hideTip();
  let nodes;
  try { nodes = await r[key](); } catch { nodes = [h("p", { class: "lead" }, "資料載入失敗"), h("p", {}, "請確認網路連線，再重新整理一次。"), h("button", { class: "solid", onclick: route }, "重新載入")]; }
  if (me !== seq) return;
  view.replaceChildren(...nodes); scrollTo(0, 0);
}
addEventListener("hashchange", route); route();
load("meta").then(m => { $("#updated").textContent = `最後更新：${m.updated.slice(0, 16).replace("T", " ")}（台北時間）。每個交易日收盤後自動更新。`; }).catch(() => { });

/* ---- 加到主畫面 ---- */
const btn = $("#install"), standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
let prompt = null;
btn.hidden = standalone;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); prompt = e; });
addEventListener("appinstalled", () => { btn.hidden = true; });
btn.addEventListener("click", async () => {
  if (prompt) { prompt.prompt(); await prompt.userChoice; prompt = null; return; }
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/.test(navigator.userAgent);
  const steps = ios ? ["用 Safari 開啟這個網頁", "點「分享」按鈕（方框加向上箭頭）", "往下滑，選「加入主畫面」", "點右上角的「加入」"]
    : android ? ["用 Chrome 開啟這個網頁", "點右上角的選單（三個點）", "選「加到主畫面」或「安裝應用程式」"]
      : ["用 Chrome 或 Edge 開啟這個網頁", "點網址列右側的安裝圖示", "在手機上開啟時，可以直接加到主畫面"];
  $("#howto-b").replaceChildren(h("ol", { style: "padding-left:1.3em;margin:0" }, steps.map(s => h("li", {}, s))));
  $("#howto").showModal();
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { });
