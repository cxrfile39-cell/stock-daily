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
  ["均線與走勢", [["月線（20 日線）", "最近 20 個交易日的平均收盤價。股價在上面，代表短線偏強。"], ["季線", "台股美股頁用 60 日，S.W.A.T. 依文件用 50 日，所以兩邊的數字會不同。"], ["年線（200 日線）", "常用來分辨長期是多頭還是空頭。"], ["乖離率", "股價離均線多遠。-10% 就是比均線低一成。"], ["ADX", "趨勢有多強，不分漲跌。35 以上代表趨勢很強，轉彎向下代表力道減弱。"]]],
  ["漲跌力道", [["RSI", "0 到 100，看漲得或跌得急不急。70 以上偏熱，30 以下偏冷。S.W.A.T. 用較嚴格的 80。"], ["MACD", "看漲跌的力道正在變強還是變弱。紅柱放大是轉強，綠柱縮短是跌勢放緩。"], ["RS", "和同市場其他股票比，近一年誰比較強。80 代表贏過約八成的股票。"], ["OBV", "把上漲日的量加起來、下跌日的量扣掉，用來看資金進出。"]]],
  ["市場氣氛", [["VIX", "美股的恐慌程度。20 以下算平靜，30 以上代表市場很緊張。"], ["三大法人", "外資、投信、自營商。買超是買的比賣的多。"], ["外資期貨淨空單", "外資押注下跌或避險的部位。減少很多，可能代表態度轉向。"], ["ADR 溢價", "台積電在美國的價格比台北貴多少。"], ["相關係數", "兩段走勢的形狀有多像。1 是完全一樣，0 是沒有關係。"], ["基點", "0.01 個百分點。利率上升 25 個基點，就是 0.25%。"]]],
  ["公司好不好、貴不貴", [["本益比", "股價是每股盈餘的幾倍，越高代表越貴。"], ["PEG", "本益比除以盈餘成長率。小於 1.5 代表價格和成長相比不算貴。"], ["自由現金流", "公司賺到、而且扣掉投資支出後真正留下的現金。"], ["ROE、ROIC", "公司用錢賺錢的效率。ROIC 把借來的錢也算進去，比較不會被負債美化。"], ["營業利益率", "每 100 元營收，本業賺幾元。"], ["ERP", "股票的預期報酬比公債多多少。太低代表買股票承擔風險不划算。"], ["風報比", "可能賺的和可能賠的比例。1：2 是冒 1 元的風險，換 2 元的機會。"]]],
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
  return h("details", { class: "help", open: !seen }, h("summary", {}, "怎麼看這頁"), h("dl", {}, GUIDE[k][1](d).map(item)),
    h("p", { class: "note" }, "有虛線底線的名詞，點一下會出現解釋。", h("a", { href: "#guide" }, "看所有名詞與常見誤會")));
}

/* 名詞解釋：在頁面上第一次出現的名詞加上可點的解釋 */
const DICT = Object.fromEntries(TERMS.flatMap(([, l]) => l));
const TIPS = [["外資期貨淨空單", /淨空單/], ["三大法人", /三大法人/], ["自由現金流", /自由現金流/], ["營業利益率", /營業利益率/], ["ROE、ROIC", /\bROIC\b|\bROE\b/], ["PEG", /\bPEG\b/], ["ERP", /\bERP\b/], ["本益比", /本益比/],
  ["風報比", /風報比/], ["ADR 溢價", /ADR (?=換算)/], ["基點", /基點/], ["VIX", /\bVIX\b/], ["MACD", /\bMACD\b/], ["RSI", /\bRSI\b/], ["OBV", /\bOBV\b/], ["ADX", /\bADX\b/], ["RS", /\bRS\b/],
  ["乖離率", /乖離/], ["年線（200 日線）", /年線|200 日線/], ["季線", /季線|50 日線/], ["月線（20 日線）", /月線|20 日線/], ["相關係數", /相關係數/]];
function annotate(root) {
  const left = TIPS.filter(([k]) => !root.querySelector(`.term[data-k="${k}"]`)); if (!left.length) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest("a,button,svg,select,label,summary,.help,.term,.lead,.legend") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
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

async function guide() {
  const d = await guideData();
  const go = (k, t) => h("a", { href: "#" + k }, t);
  return [h("p", { class: "lead" }, "使用教學與名詞解釋"),
    h("h2", { style: "margin-top:0" }, "每天三分鐘的看法"),
    h("ol", { class: "steps" }, h("li", {}, "打開", go("tw", "台股"), "或", go("us", "美股"), "，看大字標題和「今日解析」"), h("li", {}, "到", go("mine", "自選股"), "，看自己關心的股票有沒有大漲大跌"), h("li", {}, "想加碼或賣出前，到", go("swat", "S.W.A.T."), "看條件符合幾項"), h("li", {}, "遇到大跌心慌時，到", go("echo", "歷史對照"), "看過去類似情況花多久恢復")),
    h("p", { class: "note" }, "資料是收盤後的，不是即時報價。台股約 17:23、美股約 06:37 更新，有時會晚一些。"),
    h("h2", {}, "每一頁怎麼看"),
    h("div", { class: "faq" }, Object.entries(GUIDE).map(([k, [t, f]]) => h("details", { id: "g-" + k }, h("summary", {}, t), h("dl", {}, f(d).map(item)), h("p", {}, go(k, `前往 ${t === "台股、美股" ? "台股" : t}`))))),
    h("h2", {}, "名詞解釋"),
    h("div", { class: "faq" }, TERMS.map(([t, l]) => h("details", {}, h("summary", {}, t), h("dl", {}, l.map(item))))),
    h("h2", {}, "最容易誤會的事"),
    h("ul", { style: "max-width:44em" }, h("li", {}, "條件符合不等於應該買。它只代表數字達到門檻，沒有保證會漲。"), h("li", {}, "RSI 過熱不等於馬上會跌。強勢的股票可以熱很久。"), h("li", {}, "走勢像 2008 年，不代表會發生 2008 年的事。"), h("li", {}, "單一指標很容易出錯。幾個指標方向一致時，參考價值才比較高。")),
    h("p", {}, "用語看不懂，或數字怪怪的，請直接問分享這個網站給你的人。")];
}
