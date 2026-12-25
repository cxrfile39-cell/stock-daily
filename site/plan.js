/* 投資配置參考。規則與來源都在這裡，查核日期 2026-12-25。
   只談資產類別與風險等級，不推介個股、不提供買賣時點。 */
const REFS = {
  sec6: ["美國證管會 SEC：Saving and Investing Tips", "https://www.investor.gov/news-alerts/investor-bulletins/12-saving-investing-tips-2012"],
  finra: ["FINRA：Build an Emergency Fund／Financial Foundations", "https://www.finra.org/investors/start-emergency-fund"],
  alloc: ["美國證管會 SEC：Beginners’ Guide to Asset Allocation, Diversification, and Rebalancing", "https://www.investor.gov/additional-resources/general-resources/publications-research/info-sheets/beginners-guide-asset"],
  van: ["Vanguard：LifeStrategy Funds 目標配置與建議投資年期", "https://investor.vanguard.com/mutual-funds/lifestrategy"],
  rr: ["投信投顧公會「基金風險報酬等級分類標準」（MoneyDJ 轉載全文）", "https://www.moneydj.com/funddj/notes/rrnotes/rrnotes.htm"],
  fit: ["「信託業建立非專業投資人商品適合度規章應遵循事項」第六條之一附件", "https://www.rootlaw.com.tw/Attach/L-Doc/A040390041055600-1120706-6001-001.odt"],
  eq: ["臺灣證券交易所：一起看懂 ETF「收益平準金」配息機制（2026-05-29）", "https://www.twse.com.tw/staticFiles/news/news/tsecnews/8a8216d69e6379f4019e730ff47e0096.pdf"],
};
const FIELDS = [
  ["money", "財務狀況", [["ok", "已有緊急預備金、沒有高利負債"], ["nofund", "還沒有緊急預備金"], ["debt", "有信用卡循環或其他高利負債"]]],
  ["years", "這筆錢多久後要用", [["long", "5 年以上"], ["mid", "3 至 5 年"], ["short", "3 年以內"]]],
  ["risk", "風險屬性", [["mod", "穩健型：能接受一定幅度的漲跌"], ["low", "保守型：很難接受本金虧損"], ["high", "積極型：能承受大幅虧損"]]],
  ["goal", "投資目標", [["grow", "長期累積（退休、資產成長）"], ["income", "定期領取現金流"]]],
];
const RISK_NAME = { low: "保守型", mod: "穩健型", high: "積極型" };
const RR = { low: "RR1 至 RR2", mod: "RR1 至 RR4", high: "RR1 至 RR5" };

function makePlan(a) {
  const tips = [];
  let first = null, stock = null, why;
  if (a.money === "debt") first = ["先還清高利負債，再開始投資", "SEC 指出，很少有投資的報酬能勝過還清高利負債，風險也更低。下面的配置可以等還清之後再參考。", ["sec6", "finra"]];
  if (a.money === "nofund") first = ["先存到約 6 個月生活費", "這筆錢放在存款，用來應付失業或突發支出，避免被迫在低點賣出投資。存夠之後再參考下面的配置。", ["sec6", "finra"]];

  if (a.years === "short") {
    why = ["短期要用的錢以現金類資產為主，例如存款或貨幣市場基金。SEC 認為以股票為主的組合不適合短期目標，因為下跌後可能等不到回升。", ["alloc"]];
  } else {
    stock = a.years === "mid" ? 20 : { low: 20, mod: 60, high: 80 }[a.risk] - (a.goal === "income" && a.risk !== "low" ? 20 : 0);
    why = [`參考 Vanguard LifeStrategy 系列中「股票 ${stock}%、債券 ${100 - stock}%」這一檔的目標配置。` + (stock === 20 ? "Vanguard 將它對應到 3 至 5 年的投資年期，是四檔中股票比例最低的。" : "Vanguard 將它對應到 5 年以上的投資年期。"), ["van"]];
    if (a.years === "mid" && a.risk === "high") tips.push(["你選了積極型，但 3 至 5 年內就要用錢，所以這裡以年期為準，採用較低的股票比例。", ["alloc"]]);
  }
  tips.push([`在台灣透過信託業者買基金時，${RISK_NAME[a.risk]}投資人可對應的風險等級是 ${RR[a.risk]}。台股一般型基金屬於 RR4，已開發市場投資等級債券基金屬於 RR2，貨幣市場基金屬於 RR1。`, ["fit", "rr"]]);
  if (a.risk === "low" && stock) tips.push(["股票型基金至少是 RR3，單獨購買會超出保守型的對應範圍。如果連兩成的股票部位都不能接受，可以全部放在 RR1 至 RR2 的產品。", ["fit", "rr"]]);
  if (stock) {
    tips.push(["股票部位要分散。SEC 提醒，只持有四、五檔個股不算分散，涵蓋整體市場的指數型基金比較容易做到。", ["alloc"]]);
    tips.push(["每 6 或 12 個月檢查一次比例，偏離目標時再調整。用新投入的錢補足比例偏低的部分，可以減少賣出。", ["alloc"]]);
  }
  if (a.goal === "income") tips.push(["配息率高不代表績效好。買 ETF 前先看配息組成，確認有多少來自股利，多少來自收益平準金。", ["eq"]]);
  if (stock >= 60) tips.push(["先想好最壞的情況。依 SEC 說明，大型股整體平均大約每三年就有一年是虧損的。", ["alloc"]]);
  return { first, stock, why, tips };
}
if (typeof module !== "undefined") module.exports = { makePlan, REFS, FIELDS };
