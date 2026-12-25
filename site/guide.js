/* 教學頁。例子用當天的實際數字。 */
const GUIDE = {
  tw: ["台股、美股", d => [
    ["最上面的大字", "一句話講完當天：指數漲跌多少，以及全市場多數股票有沒有跟著走。"],
    ["指數數字", `紅色是漲，綠色是跌。例如加權指數 ${fmt(d.tw.indices[0].close)}，${d.tw.indices[0].d1 >= 0 ? "上漲" : "下跌"} ${fmt(Math.abs(d.tw.indices[0].d1))}%。`],
    ["今日解析", "分成大盤、類股、法人、匯率或利率幾段。只有一分鐘的話，看這裡就好。"],
    ["市值前 50 大個股漲跌", "照公司規模選出最大的 50 家，不是推薦名單。每一格是一檔股票，顏色越深代表漲跌越大。先看哪個類股整排是紅的或綠的，再點格子，直接看那檔的 S.W.A.T. 檢核。"],
    ["走勢圖", "藍線是收盤，橘線是月線，綠線是季線。手指在圖上滑動，可以看每一天的數字。"],
    ["個股一覽", "點股票名稱可看 S.W.A.T. 檢核，往右滑還有更多欄位。右上角可以換排序，最右邊的星號可以加入自選股。"]]],
  mine: ["自選股", () => [
    ["加入", "輸入代號或名稱，點搜尋結果就會加入。點股票名稱可看 S.W.A.T. 檢核，點黃色星號就移除。"],
    ["每檔下面的文字", "依序是均線位置、近 5 日和 20 日漲跌、RSI，以及現在的價格位在近一年高低點之間的哪裡。0% 是最低，100% 是最高。"],
    ["清單存在哪裡", "只存在你的手機裡，別人看不到。換手機前先按「複製清單」，再貼到新手機的搜尋框。"]]],
  swat: ["S.W.A.T.", d => [
    ["這是什麼", "把一套投資紀律變成檢查表。S 看公司和估值，W 看均線和成交量，A 看漲跌的力道，T 管資金和停損。"],
    ["符號的意思", "藍底 ✓ 是符合，灰框 ✗ 是還沒達到，– 是資料不足或只供參考。標題旁會寫符合幾項。一個階段要全部打勾，才算符合條件。"],
    ["大盤 ETF 怎麼看", `先看 ERP。目前台股是 ${d.sw.erp}%，屬於「${d.sw.zoneName}」。ERP 越高，股票相對公債越便宜。再看三槍各有幾項打勾。`],
    ["個股檢核怎麼看", "先看大字的狀態，再看 S 有幾項符合。S 好但 W 不好，代表公司不錯，但股價還在弱勢。"],
    ["五種狀態", "試探、主攻、追擊，是條件由弱到強的三個階段。「維持觀察」最常見，代表條件還不完整。「撤退訊號」代表達到停利或停損條件。"]]],
  plan: ["投資配置", () => [
    ["怎麼用", "選好四個選單，下面就會換成對應的股票和債券比例。如果出現紅框，代表有更優先的事，例如先還高利負債。"],
    ["小數字 [1]", "點下去會跳到這句話的資料來源。"]]],
  echo: ["歷史對照", d => [
    ["圖怎麼看", "藍線是最近 60 個交易日，橘線是當年。虛線是現在，虛線右邊是當年後來的走勢。"],
    ["標題的意思", `「${d.ec.summary.n} 段有 ${d.ec.summary.up60} 段上漲」只是過去的紀錄，不代表接下來上漲的機率。`],
    ["重大事件", "可以看當時跌多深，以及花多久才回到原本的價格。"]]],
  past: ["過去日報", () => [["怎麼用", "點任一天的標題，就會展開那天的解析。右上角可以只看台股或美股。"]]],
};
const TERMS = [
  ["買賣基本功", [["張", "台股的交易單位，1 張是 1,000 股。股價 100 元，買 1 張要 10 萬元。"], ["零股", "不滿 1 張的股數。可以只買 1 股，適合小額開始。美股本來就以 1 股為單位。"], ["漲停、跌停", "台股一天最多漲或跌 10%，碰到上限就是漲停，碰到下限就是跌停。美股沒有這個限制。"],
    ["限價單", "指定價格才成交。例如只願意用 100 元以下買。可能買不到，但不會買貴。"], ["市價單", "不指定價格，用當下的價格盡快成交。快，但價格可能和預期不同。"], ["交割日", "真正付錢和拿到股票的日子。台股是成交後第 2 個營業日，美股是第 1 個營業日。"],
    ["手續費", "付給券商的費用，買和賣都要付。"], ["證券交易稅", "賣出時才付的稅。台股股票是成交金額的 0.3%。"], ["成交量", "當天買賣了多少股。量大代表很多人在交易。"], ["停損", "事先決定賠到哪裡就賣出，避免越賠越多。"], ["停利", "事先決定賺到什麼程度就賣出，把獲利留住。"],
    ["當沖", "同一天買進又賣出。成本高、判斷時間短，不適合新手。"], ["融資、融券", "融資是借錢買股票，融券是借股票來賣。虧損會放大，不適合新手。"]]],
  ["市場與指數", [["加權指數", "台灣所有上市股票合起來的成績單。台積電占比很大，所以常受它影響。"], ["S&P 500", "美國約 500 家大公司的指數，最常用來代表美股。"], ["那斯達克", "科技股比重高的美股指數，漲跌通常比較大。"], ["道瓊工業", "美國 30 家大型公司的指數。"], ["費城半導體", "美國上市的半導體公司指數，和台股電子股關係密切。"],
    ["市值", "股價乘以總股數，也就是買下整家公司要多少錢。"], ["權值股", "市值很大、足以影響指數的股票，例如台積電。"], ["類股", "同一種產業的股票，例如金融、半導體。"], ["中位數", "把數字由小排到大，最中間的那個。比平均值不容易被一兩檔大漲大跌影響。"], ["多頭、空頭", "多頭是長期往上的市場，空頭是長期往下。看多就是認為會漲。"], ["除權息", "公司發股利的那天，股價會先扣掉股利。所以除息日下跌，不一定是真的跌。"], ["殖利率（股票）", "一年股利除以股價。股價大跌時殖利率也會變高，不一定是好事。"]]],
  ["ETF 與資產配置", [["ETF", "一次買進一籃子股票或債券的基金，像股票一樣買賣。"], ["市值型 ETF", "照公司大小買進整個市場的大公司，例如 0050、006208、VOO。"], ["高股息 ETF", "挑股利較高的公司，例如 0056、00878。配息多，不代表總報酬比較高。"], ["債券 ETF", "買進一籃子債券。波動通常比股票小，但利率上升時價格會跌。"], ["定期定額", "固定時間投入固定金額。不用猜高低點，價格低時會自動買到比較多。"], ["分散投資", "不把錢集中在一檔或一個產業，避免一次看錯就傷得很重。"],
    ["再平衡", "定期把股票和債券調回原本的比例。"], ["緊急預備金", "放在存款、應付失業或意外的生活費，常見建議是約 6 個月。這筆錢不拿來投資。"], ["收益平準金", "ETF 為了讓配息穩定而設的機制。配息的一部分可能來自投資人自己投入的錢。"], ["RR1 至 RR5", "基金的風險等級，數字越大風險越高。"], ["戰備現金", "先留著不投入的錢，等市場大跌、條件符合時再分批使用。"], ["海外所得", "買美股的股息和價差屬於這一類，金額大時要申報最低稅負。"]]],
  ["均線與走勢", [["月線（20 日線）", "最近 20 個交易日的平均收盤價。股價在上面，代表短線偏強。"], ["季線", "台股美股頁用 60 日，S.W.A.T. 依文件用 50 日，所以兩邊的數字會不同。"], ["年線（200 日線）", "常用來分辨長期是多頭還是空頭。"], ["乖離率", "股價離均線多遠。-10% 就是比均線低一成。"], ["均線糾結", "幾條均線靠得很近，代表方向還不明確。"], ["黃金交叉", "短期的線由下往上穿過長期的線，代表短期轉強。反過來叫死亡交叉。"],
    ["支撐、壓力", "支撐是跌到附近常有人買的價位，壓力是漲到附近常有人賣的價位。"], ["破底翻", "跌破重要價位後，很快又漲回來。"], ["長下影線", "盤中跌很深，但收盤前拉回來，代表低檔有人買。"], ["爆量、量縮", "爆量是成交量比平常大很多，量縮是變少。本站以前 20 日均量的 1.5 倍當作帶量。"], ["一年區間", "現在的價格在近一年最低和最高之間的位置。0% 是最低，100% 是最高。"], ["ADX", "趨勢有多強，不分漲跌。35 以上代表趨勢很強，轉彎向下代表力道減弱。"]]],
  ["漲跌力道", [["RSI", "0 到 100，看漲得或跌得急不急。70 以上偏熱，30 以下偏冷。S.W.A.T. 用較嚴格的 80。"], ["MACD", "看漲跌的力道正在變強還是變弱。紅柱放大是轉強，綠柱縮短是跌勢放緩。"], ["底背離", "價格創新低，但 RSI 沒有跟著創新低，代表下跌的力道可能在減弱。"], ["RS", "和同市場其他股票比，近一年誰比較強。80 代表贏過約八成的股票。"], ["OBV", "把上漲日的量加起來、下跌日的量扣掉，用來看資金進出。"], ["相關係數", "兩段走勢的形狀有多像。1 是完全一樣，0 是沒有關係。"]]],
  ["市場氣氛", [["VIX", "美股的恐慌程度。20 以下算平靜，30 以上代表市場很緊張。"], ["VIX3M", "市場對未來三個月波動的預期。平常會比 VIX 高，如果 VIX 反而比較高，代表眼前特別恐慌。"], ["三大法人", "外資、投信、自營商。買超是買的比賣的多。"], ["外資", "國外的投資機構，資金大，對台股影響最明顯。"], ["投信", "台灣的基金公司。"], ["自營商", "券商用自己的錢買賣，常有避險交易，方向比較短線。"], ["外資期貨淨空單", "外資押注下跌或避險的部位。減少很多，可能代表態度轉向。"], ["ADR 溢價", "台積電在美國的價格比台北貴多少。"],
    ["公債殖利率", "買美國政府公債的年報酬率。它上升時，股票相對沒那麼吸引人。"], ["基點", "0.01 個百分點。利率上升 25 個基點，就是 0.25%。"]]],
  ["公司好不好、貴不貴", [["EPS 每股盈餘", "公司賺的錢平均分給每一股是多少。"], ["營收", "公司賣東西收到的錢，還沒扣成本。"], ["本益比", "股價是每股盈餘的幾倍，越高代表越貴。"], ["PEG", "本益比除以盈餘成長率。小於 1.5 代表價格和成長相比不算貴。"], ["自由現金流", "公司賺到、而且扣掉投資支出後真正留下的現金。"], ["Price/FCF", "市值是自由現金流的幾倍，越低越便宜。"], ["ROE、ROIC", "公司用錢賺錢的效率。ROIC 把借來的錢也算進去，比較不會被負債美化。"], ["ROA", "公司用全部資產賺錢的效率。"],
    ["D/E 負債比", "總負債是股東資金的幾倍，越高代表借越多。"], ["營業利益率", "每 100 元營收，本業賺幾元。"], ["ERP", "股票的預期報酬比公債多多少。太低代表買股票承擔風險不划算。"], ["風報比", "可能賺的和可能賠的比例。1：2 是冒 1 元的風險，換 2 元的機會。"]]],
];
const item = ([t, x]) => [h("dt", {}, t), h("dd", {}, x)];
const guideData = async () => { const [tw, sw, ec] = await Promise.all(["tw", "swat-tw", "history-tw"].map(load)); return { tw, sw, ec }; };

/* 每頁最上方的說明：第一次打開該頁時展開，之後記住收合狀態 */
async function pageHelp(k) {
  if (!GUIDE[k]) return null;
  let d; try { d = await guideData(); } catch { return null; }
  const key = "help-" + k; let seen = false;
  try { seen = localStorage.getItem(key) === "1"; if (!(k === "swat" && swFrom)) localStorage.setItem(key, "1"); } catch { }
  if (k === "swat" && swFrom) seen = true;  // 從個股點進來時直接看結果
  return h("div", { class: "helpwrap" }, h("details", { class: "help", open: !seen }, h("summary", {}, "怎麼看這頁"), h("dl", {}, GUIDE[k][1](d).map(item)),
    h("p", { class: "note" }, "有虛線底線的名詞，點一下會出現解釋。", h("a", { href: "#terms" }, "看所有名詞"))),
    goLesson(LESSON_OF[k], `新手教學第 ${LESSON_OF[k]} 課：${LESSON_NAME[LESSON_OF[k]]} ›`));
}

/* 名詞解釋：在頁面上第一次出現的名詞加上可點的解釋 */
const DICT = Object.fromEntries(TERMS.flatMap(([, l]) => l));
const TIPS = [["外資期貨淨空單", /淨空單/], ["三大法人", /三大法人/], ["自由現金流", /自由現金流/], ["營業利益率", /營業利益率/], ["ROE、ROIC", /\bROIC\b|\bROE\b/], ["PEG", /\bPEG\b/], ["ERP", /\bERP\b/], ["本益比", /本益比/],
  ["風報比", /風報比/], ["ADR 溢價", /ADR (?=換算)/], ["基點", /基點/], ["VIX", /\bVIX\b/], ["MACD", /\bMACD\b/], ["RSI", /\bRSI\b/], ["OBV", /\bOBV\b/], ["ADX", /\bADX\b/], ["RS", /\bRS\b/],
  ["乖離率", /乖離/], ["年線（200 日線）", /年線|200 日線/], ["季線", /季線|50 日線/], ["月線（20 日線）", /月線|20 日線/], ["相關係數", /相關係數/],
  ["漲停、跌停", /漲停|跌停/], ["市值", /市值/], ["類股", /類股/], ["中位數", /中位數/], ["公債殖利率", /公債殖利率|年期公債/], ["黃金交叉", /黃金交叉/], ["底背離", /底背離/], ["長下影線", /長下影線/], ["均線糾結", /糾結/], ["VIX3M", /VIX3M/],
  ["戰備現金", /戰備現金/], ["ROA", /\bROA\b/], ["D/E 負債比", /D\/E/], ["Price/FCF", /Price\/FCF/], ["EPS 每股盈餘", /每股盈餘/], ["收益平準金", /收益平準金/], ["緊急預備金", /緊急預備金/], ["海外所得", /海外所得/], ["定期定額", /定期定額/], ["RR1 至 RR5", /RR\d/], ["零股", /零股/], ["限價單", /限價單/], ["停損", /停損/], ["ETF", /ETF/]];
function annotate(root) {
  const left = TIPS.filter(([k]) => !root.querySelector(`.term[data-k="${k}"]`)); if (!left.length) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest("a,button,svg,select,label,summary,.help,.term,.lead,.legend,.dict,.quiz") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (let n of nodes) while (n) {  // 同一段文字可能有好幾個名詞
    let best = null;
    left.forEach(([k, re], i) => { const m = re.exec(n.data); if (m && (!best || m.index < best.at)) best = { i, k, at: m.index, len: m[0].length }; });
    if (!best) break;
    left.splice(best.i, 1);
    const mid = n.splitText(best.at), rest = mid.splitText(best.len), word = mid.data;
    mid.replaceWith(h("button", { class: "term", type: "button", "data-k": best.k, "aria-label": `${word}：${DICT[best.k]}`, onclick: e => { const r = e.currentTarget.getBoundingClientRect(); showTip(r.left - 14, r.top + 6, [best.k, DICT[best.k]]); e.stopPropagation(); }, onblur: hideTip }, word));
    n = rest;
  }
}

async function terms() {
  const n = TERMS.reduce((s, [, l]) => s + l.length, 0), out = h("div", { class: "faq dict" }), norm = x => x.toLowerCase().replace(/\s/g, "");
  const input = h("input", { type: "search", placeholder: "搜尋名詞，例如 零股、本益比", autocomplete: "off", "aria-label": "搜尋名詞" });
  const paint = () => {
    const q = norm(input.value), g = TERMS.map(([t, l]) => [t, q ? l.filter(([a, b]) => norm(a + b).includes(q)).sort((x, y) => norm(y[0]).includes(q) - norm(x[0]).includes(q)) : l]).filter(([, l]) => l.length);
    out.replaceChildren(...(g.length ? g.map(([t, l], i) => h("details", { open: q || !i }, h("summary", {}, `${t}（${l.length}）`), h("dl", {}, l.map(item)))) : [h("p", { style: "padding:14px 0" }, "找不到這個名詞。可以換個說法，或告訴分享網站給你的人補上。")]));
  };
  input.addEventListener("input", paint); paint();
  return [h("p", { class: "lead" }, "名詞解釋"), h("p", {}, `${n} 個常見用語，用一兩句白話說明。`), h("div", { class: "find" }, input), out];
}

/* ---- 新手教學 ---- */
const START_REFS = [["證交所：集中市場交易制度", "https://www.twse.com.tw/zh/products/system/trading.html"], ["證交所：盤中零股新制（2026 年 12 月 7 日起）", "https://www.twse.com.tw/staticFiles/publish/article/8a8216d6a19afd9c01a1c06da4ec040f.pdf"],
  ["美國證管會：美股交易時間", "https://www.investor.gov/additional-resources/news-alerts/alerts-bulletins/investor-bulletin-after-hours-trading"], ["FINRA：交割日說明", "https://www.finra.org/investors/insights/understanding-settlement-cycles"],
  ["中央社：債券 ETF 停徵證交稅延長", "https://www.cna.com.tw/news/afe/202612220192.aspx"], ["美國證管會：存錢與投資的順序", "https://www.investor.gov/news-alerts/investor-bulletins/12-saving-investing-tips-2012"], ["行政院：投資詐騙查證管道", "https://www.ey.gov.tw/Page/88F151FFCE5C741E/d201b094-fdc7-4d6b-9ed3-982b4c425594"]];
/* 教學與各頁的雙向對應 */
let tour = null, tourHead = null, lessonGo = null;  // 目前從哪一課離開、要捲到的標題、要打開的課
const openLessons = new Set([1]);
const LESSON_OF = { tw: 4, us: 4, past: 4, mine: 5, swat: 5, plan: 2, echo: 6, risk: 6, terms: 1 };
const LESSON_NAME = { 1: "股票和 ETF 是什麼", 2: "開始之前，先確認三件事", 3: "怎麼買賣", 4: "跟著看一次今天的盤", 5: "怎麼看一檔股票", 6: "新手最容易賠錢的事" };
const PAGE_USE = [["tw", "台股", "收盤後看大盤、類股和前 50 大個股"], ["us", "美股", "同上，看美國市場"], ["past", "過去日報", "翻閱以前每一天的解析"], ["mine", "自選股", "追蹤自己關心的股票"], ["swat", "S.W.A.T.", "檢查公司、估值、走勢和風險"], ["plan", "投資配置", "依財務狀況看股票和債券比例"], ["echo", "歷史對照", "大跌時看過去花多久恢復"], ["terms", "名詞解釋", "查看不懂的詞"], ["risk", "風險聲明", "了解本站的限制與風險"]];
const goLesson = (n, ...kids) => h("a", { href: "#start", onclick: e => { e.preventDefault(); openLessons.clear(); openLessons.add(n); lessonGo = n; tour = null; if (location.hash === "#start") route(); else location.hash = "start"; } }, ...kids);
/* 跳到其他頁的指定段落；head 是該段標題開頭或 CSS 選擇器 */
const jump = (n, page, head, label, before) => h("button", { class: "jump", type: "button", onclick: () => { tour = { n, y: scrollY }; tourHead = head; before?.(); location.hash = page; } }, h("span", {}, label));
const jumps = (...x) => h("div", { class: "jumps" }, h("b", {}, "到網站上看"), ...x);
const toStock = () => { swMode = "stock"; swPick = "tw:2330"; }, toEtf = () => { swMode = "etf"; swMk = "tw"; };
/* 每次換頁後由 route 呼叫 */
function afterRoute(key) {
  let bar = $("#tour");
  if (!bar) document.body.append(bar = h("button", { id: "tour", type: "button", onclick: () => { location.hash = "start"; } }));
  bar.hidden = !tour || key === "start"; if (tour) bar.textContent = `‹ 回第 ${tour.n} 課`;
  document.body.classList.toggle("touring", !bar.hidden);
  if (key === "start" && lessonGo) { const n = lessonGo; lessonGo = null; setTimeout(() => $("#l-" + n)?.scrollIntoView({ block: "start" }), 60); }
  if (!tourHead) return;
  const q = tourHead; tourHead = null;
  setTimeout(() => {  // 等圖表畫完，位置才準
    const el = q.startsWith(".") ? $(q, view) : [...view.querySelectorAll("h2,h3,summary")].find(e => !e.closest(".helpwrap") && e.textContent.includes(q));
    if (!el) return;
    if (el.tagName === "SUMMARY") el.parentElement.open = true;
    el.scrollIntoView({ block: "start" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 2600);
  }, 200);
}
const QUIZ = [
  ["0050 一股 90 元，想先小額試試，可以怎麼做？", ["一定要買 1 張，也就是 9 萬元", "買幾股零股就好"], 1, "零股可以從 1 股開始買。"],
  ["RSI 到了 75，代表什麼？", ["漲得比較急，短線偏熱", "明天一定會跌"], 0, "偏熱只是提醒，強勢的股票可以熱很久。"],
  ["一年後要付頭期款的錢，適合放哪裡？", ["存款或貨幣型商品", "拿去買股票，賺快一點"], 0, "短期要用的錢，可能來不及等股價漲回來。"],
  ["S.W.A.T. 顯示「符合試探階段條件」，該怎麼想？", ["馬上買進", "條件達到門檻，還要自己判斷"], 1, "它是檢查表，不是買賣建議，也不保證會漲。"],
  ["有人在 LINE 群組說「老師帶你買飆股，保證獲利」？", ["先投一點點試試", "這是詐騙，不要加入"], 1, "保證獲利就是詐騙的特徵。有疑問可以打 165。"],
];
function quiz() {
  let score = 0, done = 0; const total = h("p", { class: "note", role: "status" });
  return h("div", { class: "quiz" }, QUIZ.map(([q, opts, ans, why], i) => {
    const say = h("p", { class: "note", role: "status" }), bs = opts.map((o, k) => h("button", { class: "ghost", type: "button", onclick: () => {
      bs.forEach((b, j) => { b.disabled = true; if (j === ans) b.classList.add("right"); else if (j === k) b.classList.add("wrong"); });
      say.textContent = (k === ans ? "答對了。" : "不是這個。") + why; done++; score += k === ans; if (done === QUIZ.length) total.textContent = `答完了，${QUIZ.length} 題答對 ${score} 題。`;
    } }, o));
    return h("div", {}, h("h3", {}, `${i + 1}. ${q}`), h("div", { class: "opts" }, bs), say);
  }), total);
}
async function start() {
  const d = await guideData(), go = (k, t) => h("a", { href: "#" + k }, t), tw = d.tw, ix = tw.indices[0], br = tw.breadth, e50 = tw.stocks.find(s => s.code === "0050"), P = (...x) => h("p", {}, ...x), cite = n => h("sup", {}, h("a", { href: START_REFS[n - 1][1], target: "_blank", rel: "noopener", "aria-label": `來源 ${n}` }, `[${n}]`));
  const lesson = (n, t, ...k) => h("details", { class: "lesson", id: "l-" + n, open: openLessons.has(n), ontoggle: e => { if (e.target.open) openLessons.add(n); else openLessons.delete(n); } }, h("summary", {}, h("span", { class: "lesson-no" }, n), t), h("div", { class: "in" }, ...k));
  const row = (a, b, c) => h("tr", {}, h("td", {}, a), h("td", {}, b), h("td", {}, c));
  return [h("p", { class: "lead" }, "完全沒買過股票，從這裡開始"), P("六堂短課，每堂約兩分鐘。看完會知道怎麼開始、怎麼看這個網站，以及哪些事不要做。"),
    h("div", { class: "faq" },
      lesson(1, "股票和 ETF 是什麼", P("買股票，就是買下一家公司的一小部分。公司賺錢，股價可能上漲，也可能發股利給你。公司變差，股價就會跌，最壞的情況會賠光。"),
        P("ETF 是一次買進一籃子股票。例如 0050 買的是台灣 50 家大公司，買 1 股就等於每家都買一點點。"), h("p", { class: "key" }, h("b", {}, "新手重點"), "不知道怎麼挑公司時，先了解涵蓋整個市場的 ETF，會比猜哪一檔會漲容易。"), jumps(jump(1, "tw", "市值前 50 大", "台灣最大的 50 家公司"), jump(1, "terms", "ETF 與資產配置", "各種 ETF 的差別"))),
      lesson(2, "開始之前，先確認三件事", h("ol", { class: "steps" }, h("li", {}, "高利負債先還清，例如信用卡循環利息。", cite(6)), h("li", {}, "先存約 6 個月生活費，放在存款。", cite(6)), h("li", {}, "這筆錢 5 年內用不到，比較適合放在股票。")), P("接著選四個選單，看看和你情況接近的股票、債券比例。"), jumps(jump(2, "plan", ".form", "選擇我的財務分類"), jump(2, "plan", "參考配置", "看股票和債券比例"))),
      lesson(3, "怎麼買賣，要付哪些錢", P("先到證券公司開戶，現在多半能用手機完成。買美股可以開海外券商，或用台灣券商的「複委託」。"),
        h("div", { class: "scroll", tabindex: 0, role: "region", "aria-label": "台股和美股交易規則" }, h("table", { class: "cmp" }, h("thead", {}, h("tr", {}, ["", "台股", "美股"].map(x => h("th", { scope: "col" }, x)))), h("tbody", {},
          row("交易時間（台灣時間）", ["9:00 至 13:30", cite(1)], ["夏令 21:30 至 4:00，冬令 22:30 至 5:00", cite(3)]), row("單位", ["1 張是 1,000 股，零股可買 1 股，9:00 起撮合", cite(2)], "1 股"), row("單日漲跌限制", ["10%", cite(1)], "沒有"), row("交割", "成交後第 2 個營業日", ["成交後第 1 個營業日", cite(4)]), row("賣出時的稅", ["股票 0.3%，股票 ETF 0.1%，債券 ETF 目前停徵", cite(5)], "價差要看是否達到海外所得申報門檻")))),
        P("買和賣都要付手續費。台股常見是成交金額的 0.1425% 再打折，部分券商有最低收費，小額買零股前先問清楚。"),
        e50 && h("p", { class: "key" }, h("b", {}, "算算看"), `0050 收盤 ${fmt(e50.close)} 元。買 10 股約 ${fmt(e50.close * 10, 0)} 元，買 1 張約 ${fmt(e50.close * 1000, 0)} 元，都還沒加手續費。`), P("第一次下單用限價單，自己決定最高願意付多少，比較不會買貴。記得在交割日前把錢放進帳戶，沒付錢會變成違約交割，影響信用。"), jumps(jump(3, "terms", "買賣基本功", "張、零股、限價單的意思"), jump(3, "mine", ".find", "搜尋一檔想了解的股票"))),
      lesson(4, "跟著看一次今天的盤", P("用最近一次的台股收盤來練習。每一步都可以點按鈕，對照台股頁的實際位置："),
        h("ol", { class: "steps" }, h("li", {}, `先看指數。加權指數 ${fmt(ix.close)}，${ix.d1 >= 0 ? "上漲" : "下跌"} ${fmt(Math.abs(ix.d1))}%。單日超過 2% 就算波動很大。`, jump(4, "tw", ".quotes", "看指數數字"), jump(4, "tw", "這些數字代表什麼", "每個指數的意義")), br && h("li", {}, `再看多數股票有沒有同方向。這天 ${br.up} 檔上漲、${br.down} 檔下跌，${br.up > br.down * 1.5 ? "是普遍上漲" : br.down > br.up * 1.5 ? "是普遍下跌" : "漲跌互見"}。`, jump(4, "tw", "漲跌家數與類股", "看漲跌家數")), h("li", {}, `看哪個產業最強。這天是${tw.report.sectors[0].name}（${sg(tw.report.sectors[0].d1)}），最弱是${tw.report.sectors.at(-1).name}（${sg(tw.report.sectors.at(-1).d1)}）。`, jump(4, "tw", "市值前 50 大", "看各產業的顏色")), h("li", {}, `最後看位置。指數目前${ix.close >= ix.ma20 && ix.close >= ix.ma60 ? "在月線和季線之上，走勢偏強" : ix.close < ix.ma20 && ix.close < ix.ma60 ? "在月線和季線之下，走勢還偏弱" : "在月線和季線之間，方向不明"}。`, jump(4, "tw", "指數走勢", "看走勢圖"))),
        h("p", { class: "key" }, h("b", {}, "新手重點"), "一天的漲跌不重要。連續看兩三個星期，才會開始有感覺。")),
      lesson(5, "怎麼看一檔股票", P("問自己三個問題，順序不要反過來。按鈕會用台積電示範："), h("ol", { class: "steps" }, h("li", {}, h("b", {}, "這家公司好嗎？"), "看它有沒有持續賺錢，現金流是不是正的。", jump(5, "swat", "S：基本面", "看台積電的基本面", toStock)), h("li", {}, h("b", {}, "現在貴不貴？"), "看本益比和 PEG。好公司買太貴也會賠。", jump(5, "swat", ".stds", "看台積電的 PEG", toStock)), h("li", {}, h("b", {}, "走勢還在跌嗎？"), "看股價在年線之上還是之下。", jump(5, "swat", "W：均線", "看台積電的均線", toStock))), P("這三題就是 S.W.A.T. 的 S 和 W。之後把關心的股票加入自選股，點名稱就能做同樣的檢查。"), jumps(jump(5, "mine", ".find", "加入我的第一檔自選股"), jump(5, "swat", "三階段加碼條件", "大盤 ETF 的檢查表", toEtf))),
      lesson(6, "新手最容易賠錢的事", h("ul", {}, h("li", {}, "借錢買股票，或把生活費拿來投資。"), h("li", {}, "全部買同一檔。", jump(6, "plan", "執行時的建議", "看分散投資的建議")), h("li", {}, "漲很多才追，一跌就慌著賣。", jump(6, "echo", "重大事件後", "看過去大跌後花多久恢復")), h("li", {}, "只看配息高就買。"), h("li", {}, "沒想好賠多少要賣。", jump(6, "swat", "T：風險控管", "看停損和風報比", toStock))),
        h("p", { class: "warn" }, h("b", {}, "小心投資詐騙"), "「保證獲利」、「老師帶單」、「加 LINE 領飆股」都是詐騙。不要匯款到個人帳戶。有疑問打 165，或打 02-2737-3434 查詢是不是合法業者。", cite(7)))),
    h("h2", {}, "小測驗"), quiz(),
    h("h2", {}, "之後每天三分鐘"), h("ol", { class: "steps" }, h("li", {}, "打開", go("tw", "台股"), "或", go("us", "美股"), "，看大字標題和「今日解析」"), h("li", {}, "到", go("mine", "自選股"), "，看關心的股票有沒有大漲大跌"), h("li", {}, "想加碼或賣出前，到", go("swat", "S.W.A.T."), "看條件符合幾項"), h("li", {}, "遇到大跌心慌時，到", go("echo", "歷史對照"), "看過去花多久恢復")),
    P("資料是收盤後的，不是即時報價。每一頁最上方都有「怎麼看這頁」，看不懂的詞可以查", go("terms", "名詞解釋"), "。"),
    h("h2", {}, "每一頁對應哪一課"), h("ul", { class: "map" }, PAGE_USE.map(([k, n, u]) => h("li", {}, h("div", {}, go(k, n), h("small", {}, u)), goLesson(LESSON_OF[k], `第 ${LESSON_OF[k]} 課`)))),
    h("h2", {}, "參考資料"), h("ol", { class: "refs" }, START_REFS.map(([n, u]) => h("li", {}, h("a", { href: u, target: "_blank", rel: "noopener" }, n)))), h("p", { class: "note" }, "規則查核日期：2026 年 12 月 26 日。制度可能修改，下單前以券商和主管機關公告為準。")];
}
const guide = start;  // 舊的教學網址

/* ---- 台股、美股頁最上方數字的意義 ----
   名稱: [一句話, 意義, 依今天數字的解讀 x => 文字]；x 有 close、d1（漲跌 %）、chg（漲跌值） */
const big = x => { const a = Math.abs(x.d1); return `${x.d1 > 0 ? "上漲" : x.d1 < 0 ? "下跌" : "持平"}${a ? ` ${fmt(a)}%，` : "，"}${a >= 2 ? "波動很大" : a >= 1 ? "波動偏大" : "屬於平常的波動"}。`; };
const MEANING = {
  "加權指數": ["台股整體成績單", "把所有上市股票依公司大小加總。大公司影響大，尤其是台積電，所以指數上漲時，你的股票不一定跟著漲。", big],
  "S&P 500": ["最能代表美股", "美國約 500 家大公司，涵蓋各種產業。想知道美股整體好不好，看這個就夠了。", big],
  "那斯達克": ["偏重科技股", "科技公司比重高，漲跌通常比 S&P 500 大。它跌得比較多時，代表科技股較弱。", big],
  "道瓊工業": ["30 家老牌大公司", "只有 30 家，而且股價高的公司影響較大，代表性不如 S&P 500。它強而那斯達克弱時，常是資金轉向傳統產業。", big],
  "費城半導體": ["晶片股，和台股最相關", "美國上市的主要半導體公司。它大漲或大跌時，台積電等台灣電子股下一個交易日常受影響。", big],
  "美元兌台幣": ["1 美元換多少台幣", "數字變大是台幣貶值，變小是台幣升值。外資匯入買台股時，台幣常會升值。買美股的人也要留意，台幣升值會讓換回來的錢變少。", x => x.d1 > 0 ? "今天數字變大，台幣貶值。" : x.d1 < 0 ? "今天數字變小，台幣升值。" : "今天幾乎沒變。"],
  "VIX 波動率指數": ["市場有多緊張", "又叫恐慌指數，和股市常常相反。這裡的紅色代表 VIX 上升，也就是市場變緊張，不是好消息。", x => `${fmt(x.close)} 屬於${x.close < 15 ? "很平靜" : x.close < 20 ? "平靜" : x.close < 30 ? "偏緊張" : "非常緊張"}。一般以 20 以下為平靜，30 以上為緊張。`],
  "美國 10 年期公債殖利率": ["利率高低，影響股價", "買美國公債每年大約能拿到的報酬。它上升時，借錢成本變高，股票的吸引力下降，科技股通常最受影響。", x => { const b = Math.round(x.chg * 100); return `目前 ${fmt(x.close)}%，${b ? `單日${b > 0 ? "上升" : "下降"} ${Math.abs(b)} 個基點${Math.abs(b) >= 10 ? "，變動很大" : ""}` : "和前一天差不多"}。`; }],
};
const breadthMean = br => ["多少股票跟著漲", `${br.scope}當中，上漲和下跌各有幾檔。指數可能只靠幾家大公司撐著，看這個才知道是不是大家都在漲。`,
  br.up > br.down * 1.5 ? "上漲的明顯比較多，是普遍上漲。" : br.down > br.up * 1.5 ? "下跌的明顯比較多，是普遍下跌。" : "兩邊差不多，漲跌互見。"];
function meanings(idx, macro, br) {
  const rows = [...idx, ...macro].filter(x => MEANING[x.name]).map(x => [x.name, MEANING[x.name][1], MEANING[x.name][2](x)]);
  if (br) { const m = breadthMean(br); rows.push([`${br.scope}上漲／下跌`, m[1], m[2]]); }
  return h("details", { class: "help mean" }, h("summary", {}, "這些數字代表什麼"), h("dl", {}, rows.map(([n, a, b]) => [h("dt", {}, n), h("dd", {}, a, h("span", { class: "now" }, "這次：" + b))])));
}
