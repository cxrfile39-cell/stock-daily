# 台美股日報

台股與美股每日收盤解析網站。GitHub Actions 自動抓資料、計算、產生文字解析並存回這個 repo。

## 更新時間（台北時間）
| 市場 | 主要更新 | 補抓 |
|---|---|---|
| 台股 | 週一至週五 15:52 起 | 17:23、18:47、20:41 |
| 美股 | 週二至週六 05:33 起 | 06:37、07:49、09:13 |

GitHub 排程可能延遲數小時，所以安排多個時間點。要立即更新：Actions → 每日更新 → Run workflow。

## 上線（只需做一次）
1. Settings → General → 最下方 Change visibility → 改為 Public（免費方案的 GitHub Pages 需要公開 repo）。
2. Settings → Pages → Source 選 **GitHub Actions**。
3. Actions → 每日更新 → Run workflow。

網址：https://cxrfile39-cell.github.io/stock-daily/

## 修改
- 每日解析的個股：`scripts/tops.py` 每月依市值自動選前 50 大；固定追蹤的 ETF 在 `scripts/config.py`。S&P 500 成分股清單 `scripts/sp500.csv` 需人工更新
- 自選股可搜尋的範圍：`scripts/universe.py`（使用者的清單只存在各自的瀏覽器）
- 解析規則：`scripts/analyze.py`
- S.W.A.T. 門檻與大盤預估 EPS：`scripts/swat.py` 的 `CFG`（EPS 需人工更新）
- 歷史相似走勢：`scripts/history.py`；重大事件清單：`scripts/events.py`（每月自動檢查來源連結）
- 投資配置規則與來源：`site/plan.js`

## 資料來源與限制
- 行情：Yahoo Finance（透過非官方套件 yfinance，可能限流或中斷）；台股延遲時以證交所每日收盤行情補上。
- 財報指標：Yahoo Finance，每檔約每週更新。外資台指期部位：期交所 OpenAPI，每天累積。
- 三大法人：臺灣證券交易所。數字以抓取當下的官方資料為準，可能和當日新聞的初步數字不同。
- 抓取失敗時保留上一次資料，該次 Actions 會標記為失敗。
- 解析由固定規則產生。投資配置屬一般理財教育，不構成投資建議。
- 在台灣，未經許可而收取報酬提供證券分析或推介，違反證券投資信託及顧問法。請勿把本站內容改為收費服務。

## 投資風險警語
投資一定有風險，可能損失全部本金，過去績效不代表未來報酬。本站內容僅供資訊參考與理財教育，不是買賣要約或投資建議，投資人應獨立判斷並自負盈虧。
