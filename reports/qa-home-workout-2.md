# QA｜home-workout｜第 2 輪複驗（2026-11-30）

Verdict：**PASS**

驗的 commit：`817f0c2`（分支 `claude/bodyweight-training-block-5cvaak`）。範圍：第 1 輪的 D1、D2 修法與副作用。

## 結果

| 項目 | 結果 | 證據 |
|---|---|---|
| STOP 3（沿用健身房操作、無 kg） | PASS | D1、D2 原步驟重現都已不出現怪字樣（下兩列）；第 1 輪的操作測試 QA-H2／H3／H3b／H4／H16 仍通過 |
| D1 進度頁「0 kg」 | 已修 | 原步驟實測文字：「健身房 1 次」（QA-H12）；有健身房課時仍顯示「2 次 · 1,920 kg」之類（QA-H19） |
| D2 只勾不填記成 0 下 | 已修 | 原步驟實測總結：「總次數 186 下 完成組數 18 / 18」（QA-H13）；186＝各組次數下限合計 |
| D2 修法副作用 | 無 | 健身房課第一次開課重量與次數仍是空的（QA-H17）；居家課換動作後預填備用動作的下限、復原後數字還在、再完成只有 1 筆（QA-H18） |
| 測試斷言有沒有被改 | 沒有發現 | QA-H12、QA-H13 的斷言逐行看過，只少了 `test.fail`；其餘測試的行號位移剛好是少兩行。我沒有留原檔可逐位元組比對 |
| `npm test` | 通過 | 504 passed（含本輪新增 3 條） |
| `TZ=Asia/Tokyo npm run test:unit` | 通過 | 49 pass、0 fail |
| lint／check:repo／check:glossary | 通過 | exit 0；「CACHE daily-ten-v42，main 為 v41」；新增違規 0 |

## 仍在的缺陷

| # | 類別 | 內容 | 狀態 |
|---|---|---|---|
| D3 | 其他 | 居家課會解鎖成就「第一次踏進健身房」 | 已知未修，寫在 PROJECT_STATE.md |
| D4 | 其他 | 居家課把次數手動改成 0 再按勾，仍會記成 0 下（健身房課同樣機制） | 新列，邊角情況，沒有擋 |

## 觀察（不是缺陷）

- D2 的預填沒有對應的單元測試（單元仍是 49 條），只有 e2e 守住。
- 修正 commit 沒有再把 `sw.js` CACHE 往上加，仍是 v42；同一個 PR 內相對 main 已 +1，check:repo 通過。
- 修正 commit 的作者是 `Claude <noreply@anthropic.com>`，上一個 commit 是 `cc4wang-ui`。

## Cross iPhone 真機清單

- [ ] 7 支示範 Short 點開的內容與動作相符、做法不需要固定點。
- [ ] 主畫面 App 開飛航模式，居家課從開始到完成都能用。
- [ ] 居家課填次數時，鍵盤不遮住休息計時。
