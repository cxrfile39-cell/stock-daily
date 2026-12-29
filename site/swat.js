/* S.W.A.T. 頁。門檻取自策略文件（2026 年 12 月版），計算在 scripts/swat.py。 */
let swMode = "etf", swMk = "tw", swPick = null;
/* 從其他頁點個股進來時，記住來源頁與捲動位置，方便返回 */
let swFrom = null, swShown = null;  // swShown：目前畫面上的個股，供分享用
const openSwat = key => { const k = location.hash.slice(1) || "tw"; swFrom = { k, y: scrollY }; swMode = "stock"; swPick = key; location.hash = "swat"; };
const swLink = (key, ...kids) => h("a", { class: "go", href: "#swat", onclick: e => { e.preventDefault(); openSwat(key); } }, ...kids);
const STAGE = { 1: "符合試探階段條件", 2: "符合主攻階段條件", 3: "符合追擊階段條件", 4: "維持觀察", 5: "出現撤退訊號" };
const COND = {
  c1: ["第 1 階段：試探（30%）", ["回測 50 日線或年線（3% 內）", "股價在年線之上", "近 5 日量縮", "停止破底，或帶量跌破後三天內收紅站回", "MACD 在零軸下，綠柱連續縮短"]],
  c2: ["第 2 階段：主攻（50%）", ["股價在 50 日線之上", "三天內以 1.5 倍以上的量突破 20 日線", "20 日線走平或上揚", "五天內 MACD 黃金交叉", "股價在年線之上"]],
  c3: ["第 3 階段：追擊（20%）", ["20 日內 20 日線向上穿越 50 日線", "帶量突破近一年高點", "OBV 比股價先創新高"]],
};
const EXIT = { tp: "移動停利：RSI 曾超過 80、MACD 紅柱縮短，且收盤跌破 20 日線", sl: "停損：帶量跌破 50 日線，三天內沒有站回" };
const swRefs = () => h("p", { class: "src" }, "指標與門檻：S.W.A.T. 策略文件（2026 年 12 月版）。資料來源：", [["Yahoo Finance", "https://finance.yahoo.com/"], ["證交所", "https://www.twse.com.tw/zh/trading/historical/fmtqik.html"], ["期交所 OpenAPI", "https://openapi.taifex.com.tw/"]].flatMap(([n, u], i) => [i ? "、" : "", h("a", { href: u, target: "_blank", rel: "noopener" }, n)]));
const mark = ok => h("span", { class: "mk " + (ok === true ? "y" : ok === false ? "n" : "") , "aria-label": ok === true ? "符合" : ok === false ? "未達" : "僅供參考" }, ok === true ? "✓" : ok === false ? "✗" : "–");
const check = (t, v, ok) => h("li", { class: ok === true ? "yes" : ok === false ? "no" : "na" }, mark(ok), h("div", {}, t, v != null && h("small", {}, v)), h("span", { class: "tag" }, ok === true ? "符合" : ok === false ? "未達" : "參考"));
/* 階段標題：符合幾項的進度 */
const stageHead = (t, oks) => { const n = oks.filter(Boolean).length, all = n === oks.length; return h("div", { class: "stage" + (all ? " all" : "") }, h("h3", {}, t), h("span", { class: "cnt" }, all ? "全部符合" : `符合 ${n}／${oks.length}`), h("div", { class: "prog", "aria-hidden": "true" }, oks.map((_, i) => h("i", { class: i < n ? "on" : null })))); };

async function swatEtf() {
  const [d, meta] = await Promise.all([load("swat-" + swMk), load("meta")]);
  const vix = meta.macro["^VIX"], tw = d.market === "tw", rng = (r, f = x => fmt(x, 0)) => !r ? "" : r[0] == null ? `${f(r[1])} 以下` : r[1] == null ? `${f(r[0])} 以上` : `${f(r[0])} 至 ${f(r[1])}`;
  const erpR = e => e[0] == null ? `低於 ${e[1]}%` : e[1] == null ? `${e[0]}% 以上` : `${e[0]}% 至 ${e[1]}%`;
  const cash = h("input", { type: "number", min: 0, step: 10000, inputmode: "numeric", placeholder: "例如 1000000", "aria-label": "可投資總額" }), res = h("div", { class: "stat", role: "status" });
  cash.addEventListener("input", () => { const v = +cash.value; res.replaceChildren(...(v > 0 ? [["核心定期定額 70%", .7], ["戰備現金 30%", .3], ["第一槍", .09], ["第二槍", .15], ["第三槍", .06]].map(([t, k]) => h("span", {}, t + " ", h("b", {}, fmt(v * k, 0)))) : [])); });
  return [h("div", { class: "seg", role: "group", "aria-label": "市場" }, [["tw", "台股"], ["us", "美股"]].map(([k, t]) => h("button", { "aria-pressed": String(k === swMk), onclick: () => { swMk = k; route(true); } }, t))),
    h("p", { class: "date", style: "margin-top:12px" }, `${d.name}，${day(d.date)}收盤`),
    h("p", { class: "lead" }, `估值在「${d.zoneName}」，${d.hit ? `已符合第 ${"一二三"[d.hit - 1]}槍的所有條件` : "三槍的條件都還沒齊備"}`),
    h("div", { class: "quotes" }, [["股票風險溢酬 ERP", d.erp + "%"], ["預估本益比", d.pe + " 倍"], ["美國 10 年期公債", d.y10 + "%"], ["VIX", vix ? fmt(vix.close) : "–"], ...d.etf.map(e => [e.code, fmt(e.px)])].map(([t, v]) => h("div", {}, h("span", {}, t), h("b", {}, v)))),
    h("p", { style: "margin-top:14px;max-width:44em" }, `ERP 是「1 ÷ 預估本益比」減去美國 10 年期公債殖利率，越高代表股票相對便宜。這裡假設 2027 年大盤每股盈餘為 ${fmt(d.eps, 0)}。`,
      d.epsHi ? h("b", {}, `如果改用樂觀的 ${fmt(d.epsHi, 0)}，ERP 會變成 ${d.erpHi}%，落在「${d.zoneHi}」。`) : "", d.epsHi ? "兩種假設的結論差很多，本頁一律採保守值判斷。" : ""),
    h("h2", {}, "三階段加碼條件"), h("div", { class: "cols" }, d.shots.map(s => h("div", {}, stageHead(`${s.name}（戰備現金 ${s.pct}%）`, s.rows.map(r => r.ok === true)), h("ul", { class: "checks" }, s.rows.map(r => check(r.t, r.v, r.ok === true)))))),
    h("h2", {}, "其他觀察指標"), h("ul", { class: "checks two" }, d.more.map(r => check(r.t, r.v, r.ok))),
    tw && h("p", { class: "note" }, "台指選擇權波動率（VIXTWN）目前無法自動取得，文件建議 35 以上才算恐慌極值，可到", h("a", { href: "https://www.taifex.com.tw/cht/7/vixMinNew", target: "_blank", rel: "noopener" }, "期交所網站"), "查看。外資期貨空單從 2026 年 12 月 24 日開始累積，滿 5 天後才會判斷是否大幅回補。"),
    h("h2", {}, "ERP 對照的指數位置"), h("div", { class: "scroll", tabindex: 0, role: "region", "aria-label": "ERP 對照表" }, h("table", {}, h("thead", {}, h("tr", {}, ["區間", "ERP", d.epsHi ? "指數（保守）" : "指數", d.epsHi && "指數（樂觀）", ...d.etf.map(e => e.code + " 參考價")].filter(Boolean).map(t => h("th", { scope: "col" }, t)))),
      h("tbody", {}, d.table.map((r, i) => h("tr", { class: i === d.zone ? "hit" : null }, h("td", {}, r.zone, i === d.zone && h("small", {}, "目前位置")), h("td", {}, erpR(r.erp)), h("td", {}, rng(r.idx)), r.hi && h("td", {}, rng(r.hi)), ...r.etf.map(x => h("td", {}, rng(x, v => fmt(v, 1))))))))),
    h("p", { class: "note" }, `依今天的殖利率 ${d.y10}% 重新計算，所以和文件裡以 5.0% 算的數字略有不同。ETF 參考價用目前的價格和指數等比例換算。每股盈餘是 ${d.asof} 的假設值，不會自動更新。`,
      tw ? "" : "美股第一到三槍採文件中美股專用的 ERP 分界（0.8%、1.2%、1.7%）。"),
    h("h2", {}, "資金分配試算"), h("p", {}, "文件的分配方式：70% 固定定期定額，30% 當戰備現金，再依三槍投入 30%、50%、20%。"), h("div", { class: "find" }, cash), res,
    h("h3", { style: "margin-top:20px" }, "稅務重點"), h("ul", { style: "max-width:44em" },
      h("li", {}, "009816 不分配收益，股息留在基金內。", h("a", { href: "https://www.twse.com.tw/zh/ETFortune/etfInfo/009816", target: "_blank", rel: "noopener" }, "證交所基金資料")),
      h("li", {}, "VOO、VTI 的股息和價差屬於海外所得。一個申報戶全年滿 100 萬元，就要全數計入基本所得額。", h("a", { href: "https://www.etax.nat.gov.tw/etwmain/alien-tax-service/individual-income-basic-tax/bovNZmM", target: "_blank", rel: "noopener" }, "財政部說明"))), swRefs()];
}

const lvl = (v, ok, mid) => v == null ? null : ok(v) ? true : mid?.(v) ? "mid" : false;
function sRow(t, v, std, r) {
  return h("tr", {}, h("td", {}, t, h("small", {}, std)), h("td", {}, v), h("td", {}, r === "mid" ? h("span", { class: "res" }, "合理") : r == null ? "無資料" : h("span", { class: "res " + (r === true ? "yes" : r === false ? "no" : "") }, typeof r === "string" ? r : [mark(r), r ? "符合" : "未達"])));
}
async function swatStock() {
  const [tw, us, ftw, fus] = await Promise.all(["pool-tw", "pool-us", "fund-tw", "fund-us"].map(load));
  const all = [...tw.map(s => ({ ...s, m: "tw" })), ...us.map(s => ({ ...s, m: "us" }))], by = new Map(all.map(s => [`${s.m}:${s.code}`, s]));
  const nm = x => x.toLowerCase().replace(/\s/g, ""), out = h("div"), hits = h("ul", { class: "hits" });
  const input = h("input", { type: "search", placeholder: "輸入代號或名稱，例如 2330、NVDA", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "搜尋要檢核的股票" });
  const pick = k => { swPick = k; input.value = ""; hits.replaceChildren(); paint(); };
  input.addEventListener("input", () => {
    const q = nm(input.value), rk = s => nm(s.code) === q ? 0 : nm(s.code).startsWith(q) ? 1 : nm(s.name).startsWith(q) ? 2 : nm(s.name).includes(q) || nm(s.en || "").includes(q) ? 3 : 9;
    const r = q ? all.map(s => [rk(s), s]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 20) : [];
    hits.replaceChildren(...(r.length ? r.map(([, s]) => h("li", {}, h("button", { onclick: () => pick(`${s.m}:${s.code}`) }, h("span", {}, s.name, " ", h("small", {}, s.code)), h("small", {}, s.m === "tw" ? "台股" : "美股")))) : q ? [h("li", {}, h("p", { class: "note" }, "找不到這檔股票，請改用代號搜尋。"))] : []));
  });
  input.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) $("button", hits)?.click(); });
  function paint() {
    const mine = Mine.get().filter(k => by.has(k)), k = by.has(swPick) ? swPick : mine[0] || "tw:2330", s = by.get(k), w = s.sw, f = (s.m === "tw" ? ftw : fus)[s.y] || {};
    swShown = { key: k, name: s.name };
    const chips = mine.length > 0 && h("div", { class: "chips" }, mine.map(x => h("button", { class: "ghost", "aria-pressed": String(x === k), onclick: () => pick(x) }, by.get(x).name)));
    const head = [h("p", { class: "date" }, `${s.name} ${s.code}，${day(s.date)}收盤 ${fmt(s.close)}`, " ", h("span", { class: cls(s.d1) }, sg(s.d1)))];
    if (!w) return out.replaceChildren(...[chips, ...head, h("p", { class: "lead" }, "上市時間太短，還無法檢核"), h("p", {}, "年線需要至少 200 個交易日的資料。")].filter(Boolean));
    const [dif, dea, hi, h1] = w.mc, cur = f.cur === "TWD" ? "新台幣" : f.cur === "USD" ? "美元" : f.cur || "";
    const S = [["PEG 本益成長比", fmt(f.peg), "小於 1.5；1.5 至 2.0 為合理", lvl(f.peg, v => v < 1.5, v => v <= 2)], ["自由現金流（億）", f.fcf == null ? "–" : `${cur} ${fmt(f.fcf, 0)}`, "必須為正", lvl(f.fcf, v => v > 0)],
      ["自由現金流年增率", sg(f.fcfg, 0), "大於 10%", lvl(f.fcfg, v => v > 10)], ["Price/FCF", fmt(f.pfcf, 1), "小於 15 便宜；15 至 35 為合理", lvl(f.pfcf, v => v < 15, v => v <= 35)],
      ["ROIC 投入資本回報率", f.roic == null ? "–" : fmt(f.roic, 1) + "%", "大於 15%", lvl(f.roic, v => v > 15)], ["ROE", f.roe == null ? "–" : fmt(f.roe, 1) + "%", "大於 15%", lvl(f.roe, v => v > 15)],
      ["ROA", f.roa == null ? "–" : fmt(f.roa, 1) + "%", "大於 10%（科技股適用）", lvl(f.roa, v => v > 10)], ["D/E 負債比", fmt(f.de), "小於 0.5（總負債 ÷ 股東權益）", lvl(f.de, v => v < .5)],
      ["營業利益率", f.om == null ? "–" : fmt(f.om, 1) + "%", "大於 20%" + (f.omup === 1 ? "；目前連三季上升" : ""), lvl(f.om, v => v > 20)]];
    const known = S.filter(x => x[3] != null), okN = known.filter(x => x[3] === true).length;
    const why = w.nt === "tangle" ? "20 日線和 50 日線糾結，方向不明。" : w.nt === "drop" ? "剛出量下跌並落在 50 日線之下，還沒量縮打底。" : "還沒有任何一個階段的條件全部齊備。";
    out.replaceChildren(...[chips, ...head, h("p", { class: "lead" }, STAGE[w.st]),
      w.st === 5 ? h("div", { class: "first" }, w.ex.map(x => h("p", {}, EXIT[x]))) : w.st === 4 ? h("p", {}, why) : null,
      f.turn ? h("p", { class: "warn" }, h("b", {}, "基本面警訊"), "自由現金流由正轉負。文件把它列為撤退條件之一。") : null,
      h("h2", {}, "各階段條件"), h("div", { class: "cols" }, ["c1", "c2", "c3"].map(c => h("div", {}, stageHead(COND[c][0], [...w[c]].map(x => x === "1")), h("ul", { class: "checks" }, COND[c][1].map((t, i) => check(t, null, w[c][i] === "1")))))),
      h("h2", {}, "S：基本面與估值"), h("p", {}, f.asof ? (f.fin ? "金融業沒有營業利益科目，現金流、ROIC 和負債比不適用，只列可比較的項目。" : `有資料的 ${known.length} 項中，${okN} 項符合標準。財報截至 ${f.asof}。`) : "這檔是 ETF 或沒有財報資料，請改看走勢指標。"),
      f.asof && h("table", { class: "stds" }, h("tbody", {}, S.filter(x => !f.fin || x[3] != null).map(x => sRow(...x)))),
      h("h2", {}, "W：均線與量價"), h("table", { class: "stds" }, h("tbody", {},
        sRow("20 日線", `${fmt(w.m20)}（${sg((s.close / w.m20 - 1) * 100, 1)}）`, `站上且上揚；5 日斜率 ${sg(w.sl20, 1)}`, s.close > w.m20 && w.sl20 > 0), sRow("50 日線", `${fmt(w.m50)}（${sg((s.close / w.m50 - 1) * 100, 1)}）`, "法人防守線，股價應在其上", s.close > w.m50),
        sRow("200 日線", `${fmt(w.m200)}（${sg((s.close / w.m200 - 1) * 100, 1)}）`, "牛熊分界，跌破不接刀", s.close > w.m200), sRow("成交量", w.vr == null ? "–" : `均量 ${fmt(w.vr, 1)} 倍`, "1.5 倍以上才算帶量", w.vr == null ? null : w.vr >= 1.5))),
      h("h2", {}, "A：動能"), h("table", { class: "stds" }, h("tbody", {},
        sRow("RS 相對強弱", w.rs == null ? "–" : String(w.rs), "大於 80", w.rs == null ? null : w.rs > 80), sRow("MACD", dif > 0 ? "零軸之上" : "零軸之下", `柱狀體為${hi >= 0 ? "紅" : "綠"}，比前一天${Math.abs(hi) > Math.abs(h1) ? "放大" : "縮短"}；零軸上紅柱放大為點火`, dif > 0 && dif > dea && hi > h1),
        sRow("RSI（14 日）", fmt(s.rsi, 0), "低於 30 超賣，高於 80 過熱", s.rsi > 80 ? "過熱" : s.rsi < 30 ? "超賣" : "正常"), sRow("OBV 能量潮", w.ob === 2 ? "盤整中創高" : w.ob === 1 ? "創 60 日新高" : "未創新高", "股價盤整但 OBV 先創高", w.ob === 2))),
      h("h2", {}, "T：風險控管"), h("table", { class: "stds" }, h("tbody", {}, sRow("風報比", w.rr == null ? "–" : `1：${fmt(w.rr, 1)}`, `至少 1：2。上檔以近一年高點計，停損設 ${fmt(w.stop)}`, w.rr == null ? null : w.rr >= 2), sRow("移動停利線", fmt(w.m20), "獲利拉開後，收盤跌破 20 日線", s.close >= w.m20 ? "未跌破" : "已跌破"))),
      h("p", { class: "note", style: "margin-top:16px" }, "RS 是在本站收錄的同市場股票中的排名，近 3 個月報酬權重加倍。PEG 用預估每股盈餘成長率計算，只看未來一年，景氣循環股容易失真。文件裡沒有給數字的條件，例如「附近」和「盤整」，由本站自訂範圍。財報指標每週更新一次。"), swRefs()].filter(Boolean));
  }
  paint();
  return [h("div", { class: "find" }, input, hits), out];
}
async function swat() {
  const body = await (swMode === "etf" ? swatEtf() : swatStock());
  const from = swFrom && { tw: "台股", us: "美股", mine: "自選股", start: "新手教學", guide: "新手教學" }[swFrom.k];
  return [swMode === "stock" && from ? h("p", { style: "margin:0 0 12px" }, h("a", { class: "ghost back", href: "#" + swFrom.k }, `‹ 回${from}`)) : "", h("div", { class: "seg big", role: "group", "aria-label": "檢核類型" }, [["etf", "大盤 ETF"], ["stock", "個股檢核"]].map(([k, t]) => h("button", { "aria-pressed": String(k === swMode), onclick: () => { swMode = k; route(); } }, t))),
    ...body, h("p", { class: "warn", style: "margin-top:22px" }, h("b", {}, "這是條件檢核，不是買賣建議"), "符合條件只代表數字達到文件設定的門檻，沒有經過歷史回測，也不保證獲利。")];
}
