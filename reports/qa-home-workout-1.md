# QA｜home-workout｜第 1 輪（2026-11-30）

Verdict：**FAIL**（STOP 3 一項；其餘 6 條 PASS）

驗的 commit：`ba4ccd9`（分支 `claude/bodyweight-training-block-5cvaak`），契約 `runs/home-workout/contract.md`。
新增測試：`tests/e2e/qa-home-workout.spec.js`（28 條：26 條通過，2 條以 `test.fail` 標記已知缺陷）。

## 逐條結果

| STOP | 結果 | 證據 |
|---|---|---|
| 1 切換 | PASS | QA-H1：切換是 `#gym-body` 第一個元素、1 次點擊寫入 `gym.place='home'`、重新整理後 `aria-pressed=true`、進行中的課切換鈕數量 0 |
| 2 課表與器材 | PASS | QA-H14：7 個動作 18 組（推／拉／腿／髖／肩×2／核心）；7 個動作＋21 個備用的名稱與口令無門扣、固定點、器械字眼；逐條人工讀過 |
| 3 沿用健身房操作、無 kg | **FAIL** | 操作全部通過（QA-H2／H3／H3b／H4／H16）；但只有居家課紀錄時進度頁顯示「健身房 1 次 · 0 kg」（QA-H12），另有「總次數 0 下」（QA-H13） |
| 4 算 1 次、不影響輪替 | PASS | QA-H2（+100、本週 1/4）、QA-H7（Perfect Day +30）、QA-H5（Upper A → 居家 → 仍是 Lower A；`pick` 保留） |
| 5 舊資料、備份、離線 | PASS | QA-H8（5 個舊 fixture）、main 與 HEAD 逐畫面比對 7 個 fixture 只差新切換鈕與一句說明、QA-H9（8 種亂值）、QA-H10（備份往返）、QA-H16（離線全流程） |
| 6 指令全過、CACHE +1 | PASS | `npm test` 501 passed；`TZ=Asia/Tokyo npm run test:unit` 49 pass；lint exit 0；check:repo「CACHE daily-ten-v42，main 為 v41」；check:glossary 新增違規 0 |
| 7 語氣與用語 | PASS | QA-H14：無診斷語氣字眼、`homeGeneral` 含「不是醫療建議」、用語表 0 違規 |

## 缺陷

| # | 類別 | 內容 | 重現 | 位置 | 建議交給 |
|---|---|---|---|---|---|
| D1 | 其他 | 只有居家課紀錄時，進度頁健身房磚顯示「1 次 · 0 kg」 | 新資料 → 健身房頁切居家 → 完成一次 → 進度分頁 | `js/ui/progress.js:15` | ui-engineer |
| D2 | 壞資料 | 第一次居家課次數欄是空的，只勾選不填就記成 0 下：總結「總次數 0 下」、紀錄「0 下 · 18 組」、仍得 +100 XP，下次沒有「上次」 | 新資料 → 切居家 → 開始訓練 → 18 組只按勾 → 完成訓練 | `js/game/gym.js:56-63`（`buildExercise` 預填 0）、`js/ui/gym.js:206` | game-designer |
| D3 | 其他 | 居家課會解鎖成就「第一次踏進健身房」 | 同 D1，看進度頁成就 | `data/achievements.json`（`first-gym`） | game-designer |

## 沒有驗到的

- 7 支示範 Short：網址都回 200、oEmbed 標題與動作相符，但影片內容沒有看過（例如彈力帶硬舉是踩帶還是綁固定點）。

## Cross iPhone 真機清單

- [ ] 7 支示範 Short 點開的內容與動作相符、做法不需要固定點。
- [ ] 主畫面 App 開飛航模式，居家課從開始到完成都能用。
- [ ] 居家課組數表在手機上填次數、按勾的手感（鍵盤不遮住休息計時）。
