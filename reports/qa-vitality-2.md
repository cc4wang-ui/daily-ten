# QA 報告｜vitality-training（活力訓練）第 2 輪（最後一輪）

- 日期：2026-12-05｜分支 `claude/keen-maxwell-8amjtu`｜HEAD `976a399`｜對照 `origin/main`｜這一輪的改動：`git diff be6a5dd..976a399`
- 契約：`runs/vitality-training/contract.md`（凍結）
- 驗收員新增：`tests/e2e/qa-vitality-2.spec.js`（35 條，全部通過）。第 1 輪的 `tests/e2e/qa-vitality.spec.js` 89 條沒有改任何期望值，全部通過。
- 產品碼：未修改。未 commit、未 push。
- ⚠️ 這一輪拿不到 cross-vault 的 `content.py`。數字對照用的是第 1 輪報告的〈數字出處表〉與 `tests/vitality.test.mjs` 的白名單，見 NOT-PROVEN。

## Verdict：PASS

契約 STOP 1–16 在新 HEAD 仍成立；〈失敗定義〉三條都沒觸發；沒有「跑不完」「會壞資料」。DoD 七條裡機器能驗的都過（第 7 條的真機清單在本報告最後）。

不擋合併的問題 7 個（N1–N7），其中 1 個是這一輪新做的功能裡的缺陷（N1：螢幕恆亮在競態下會留一個鎖沒放掉）。第 1 輪的 P3–P7、P9、A3、A4 與有氧每週 XP 上限照做事方所說沒有修。

---

## A. 做事方 5 項宣稱：逐項找反證

| # | 宣稱 | 判定 | 證據（測試都在 `tests/e2e/qa-vitality-2.spec.js`） |
|---|---|---|---|
| 1 | 教學卡「怎麼做」，只用資料檔既有內容；第 0 週自動展開 pf；鎖住或隱藏時不顯示 | 成立 | QA2-L1：第 0 週 `#vit-learn-pf` 自動展開，`innerText`（只算真的顯示的字）含找肌肉 6 步、鏡子自查 2 句、6 個錯誤、4 項日常練習，每個 `<li>` 可見。QA2-L2：第 1 週三張卡預設收起（`.vit-learn-body` 不可見），逐一 tap 點開後可見。QA2-L4：`pelvicFlag: true` → 沒有 `#vit-learn-pf`、`#vit-learn-ss`，整個 `#s-vitality` 的 `textContent` 也找不到那些步驟。QA2-L5：`showSs: false` → 沒有停－動卡。`git diff` 的 `data/vitality.json` 只加 3 個字串鍵，教學內容沒有新增或改寫 |
| 2 | 停－動每週上限 | 成立（有 2 個邊界行為值得知道，N2、N3） | 見 C 節 |
| 3 | 第 25 週起標籤與說明 | 成立（有 1 處漏網，N4） | QA2-P1：第 24 週標籤「第 13–24 週」、沒有 `#vit-past`；第 25、60 週標籤「第 24 週之後・維持」、`#vit-past` 可見；阻力卡與任務標題除標籤外與第 24 週逐字相同 |
| 4 | wake lock | 大致成立；競態下有 1 個缺陷（N1） | 見 D 節 |
| 5 | 文件與 CACHE v44 | 成立 | `PROJECT_STATE.md` L3–L18 有 D32 的決策表、已知未修與踩坑 7 點；`HANDOFF.md` L3、`README.md` L15 有 D32。`sw.js` L6 `daily-ten-v44`（main v42、上一個 commit v43）。`check-repo` 通過 |

做事方的數字有 1 處對不上：宣稱「全套 643 passed」，我在加入自己的 spec 之前實跑是 **644 passed**（540＋第 1 輪 89＋做事方這輪 `tests/e2e/vitality.spec.js` 15）。沒有失敗，只是數字差 1。unit 77、lint 0 相符。

---

## B. 契約 STOP 1–16 與〈失敗定義〉

基本盤：`tests/e2e/qa-vitality.spec.js` 89 條在 HEAD `976a399` 全過，沒有任何一條因為這輪改動而需要改期望值。下表只寫這一輪有動到或我另外補驗的 STOP；其餘（2、3、8、9、10、12）以 89 條為證。

| STOP | 判定 | 這一輪的補充證據 |
|---|---|---|
| 1 入口與隱私 | PASS | QA2-H1（全新、3 個 fixture）、H2（`enabled: false` 但有第 25 週與已滿的停－動資料）、H3（`showOnHome: false`）：`#s-home` 的 HTML 不含 `怎麼做／點開看步驟／找肌肉／鏡子自查／常見錯誤／日常練習／往上加／出現這些情況就停／螢幕恆亮／本週次數已滿／第 24 週之後／維持期／vit-learn／vg-wake` 以及第 1 輪的 6 個模組詞。H4：開啟後入口卡不帶教學內容 |
| 4 今日任務 | PASS | QA-V4a–d 原樣通過。停－動「完成」的定義這一輪變了（今天有練，或本週已到上限），見 C 節 |
| 5、6、7 三個引導 | PASS | 第 1 輪的實跑（QA-V5a/b、V6a–d、V7a–c）原樣通過：加了螢幕恆亮後，段落、秒數、暫停、記錄都沒變。QA2-W9：計時器停擺 5 分鐘後回前景，有氧「剩 30:00」→「剩 25:00」；停－動的 30 秒倒數停擺 12 秒後是 18、總時間 0:12 |
| 11 手冊連結 | PASS | QA2-L2：教學卡 3 個連結都是手冊網址、`target=_blank`、`rel=noopener`、文字「看手冊：〈章名〉」、高度 ≥44px |
| 13 資料 | PASS | 這一輪沒有動 `js/state/**`。QA-V13a–c 原樣通過（21 個 fixture、壞檔、備份來回）。state spec 392 條通過 |
| 14 既有行為不變 | PASS | QA-V14a/b 原樣通過。引擎實算（scratchpad `probe.mjs`）：`summarize` 在「沒有 `vitality` 欄位」「有資料但 `enabled: false`」「不傳資料檔」三種情況的輸出 JSON 與基準逐字相同；開啟後只差 `xp.total`、`xp.by.vitality`、`xp.events`、`level.into`、`level.pct`。`js/game/core.js` 不在這輪 diff 內。QA2-S5：關閉模組 → 今日頁 XP 與沒有模組時相同 |
| 15 檢查全過 | PASS | 見〈指令逐字結果〉。這輪沒有新的 App 檔；預快取 50 項不變 |
| 16 文字 | PASS | 見 E 節 |

### 〈失敗定義〉

| 條件 | 結果 | 證據 |
|---|---|---|
| 來源以外的健康數字 | 沒有（對照的是第 1 輪出處表，不是 content.py 本身） | 見 E 節 |
| 舊資料壞掉 | 沒有 | QA-V13a–c、state spec 392 條、既有 540 條全過 |
| 模組沒開啟卻出現在今日頁 | 沒有 | QA2-H1–H3（6 條）＋第 1 輪 QA-V1a/b/d |

---

## C. 停－動每週上限（邊界）

XP 20／次是遊戲數字。上限來自 `ss.stages[].perWeek.max`（階段 1、3、4、5 是 3；階段 2 是 null）。

| 情境 | 結果 | 證據 |
|---|---|---|
| 差 1：本週練過 2 天，今天沒練 | 未完成、`2/2–3`、沒有「本週次數已滿」。點一下 → `+20 XP`、`3/2–3`、完成 | QA2-S1 |
| 復原 | 回到 `2/2–3`、未完成、紀錄 3 → 2 筆、今日頁 XP 回到原值 | QA2-S1 |
| 剛好達標：本週已練 3 天，今天沒練 | 完成、`3/2–3`、「本週次數已滿。」；點圓圈不新增紀錄 | QA2-S2 |
| 已滿後仍用引導練一次 | 有記錄（4 筆、`4/2–3`），toast「停－動練習 1:01，已記錄」，XP 不變 | QA2-S2 |
| 跨訓練週 | 上一個訓練週滿 3 天，新一週第 1 天是 `0/2–3`、未完成；點一下 `+20 XP` | QA2-S3；引擎：第 11–17 天連續 7 天 → 給第 11、12、13、14、15、16 天 |
| 同一天多筆 | 1 天 5 筆＋另 1 天 1 筆 → `2/2–3`；XP 一天一次 | QA2-S4；引擎 B3 |
| 總 XP | 第 1 週 7 天都有紀錄：階段 1 → 60；階段 2 → 140 | QA2-S5 |
| 階段切換 | 階段 1 滿 3 天後切到階段 2 → 不再算滿、`3/3`、再點 `+20 XP`（N2） | QA2-S6 |
| 同一天兩筆不同階段 | 看陣列裡當天第一筆的階段決定有沒有上限 | 引擎 B4：先階段 2 後階段 1 → 4 筆 XP；順序反過來 → 3 筆 |
| 沒有基線 | 畫面停在基線表單，沒有任務。XP 不分週、沒有上限（只可能來自匯入的資料） | 引擎 B5：5 天 → 5 筆 |
| 開始日之前／第 0 週的紀錄 | 開始日之前不分週、沒有上限；第 0 週照階段上限 | 引擎 B5 |
| 關閉 showSs | 沒有停－動列與教學卡；既有紀錄的 XP 不變（60） | QA2-S5、L5 |
| 骨盆項目鎖住 | 列鎖住、不算完成、不顯示「本週次數已滿」 | QA2-S7 |
| 壞資料（`ss` 是 null、字串、缺 sessions、sessions 夾雜 null／數字／壞日期） | 不丟例外 | 引擎 B10 |

---

## D. 螢幕恆亮（wake lock）

全部用 `addInitScript` 換掉 `navigator.wakeLock` 的假物件驗的；真機行為見真機清單。

| 情境 | 結果 | 證據 |
|---|---|---|
| 支援 | 開始前那一頁不要求；按開始要求 1 次；提示隱藏 | QA2-W1 |
| 暫停時 | 鎖繼續握著、不重複要求（N5） | QA2-W1 觀察值 `{"requests":1,"releases":0,"live":1}` |
| 離開 | 放掉（1 次） | QA2-W1 |
| 做完自動結束 | 骨盆底肌 70 秒跑完 → 放掉，記 1 組 | QA2-W2 |
| 有氧提早結束、停－動結束並記錄 | 都放掉 | QA2-W3 |
| request 還沒回來就離開 | 回來後立刻放掉，不留鎖、沒有錯誤 | QA2-W4 |
| **request 還沒回來時回到前景** | **發出第 2 次 request；兩個都回來後離開，只放掉 1 個，另 1 個留著（N1）** | QA2-W5 觀察值：`離開後 {"requests":2,"releases":1,"live":1}` |
| **request 還沒回來就離開、馬上再開另一個引導** | **同上，留 1 個鎖沒放（N1）** | QA2-W6 觀察值：`離開後 {"requests":2,"releases":1,"live":1}` |
| 系統放掉鎖後回前景 | 重新要求（共 2 次）；還握著時回前景不重複要求；`visibilityState` 是 hidden 時不要求；沒有引導在跑時不要求 | QA2-W7 |
| 不支援／被拒絕／request 同步丟例外 | 三個引導都顯示「這台裝置不能保持螢幕恆亮。回到 App 時間會自動跟上。」；計時照常；骨盆底肌可做完並記錄；提示不超出 375px；0 個頁面錯誤 | QA2-W8（3 條） |
| 整堂課都在鎖螢幕 | 回前景直接結算 30 分鐘，鎖放掉 | QA2-W10 |
| 裝飾性動畫 | 引導進行中動到的屬性只有 `opacity, transform`；教學卡箭頭的 transition 只有 `transform`；`prefers-reduced-motion` 下沒有轉場、`document.getAnimations()` 是 0 | QA2-W11、QA2-L6、QA-V15a/b |

---

## E. 來源外健康數字與文字

### 這一輪新增的數字

`git diff be6a5dd..976a399 -- js css data` 的新增行逐行看過：

| 位置 | 數字 | 性質 |
|---|---|---|
| `data/vitality.json` `weeks.pastLabel`、`weeks.pastNote` | 24 | 第 1 輪出處表：`weeks.rows` 週次標籤（整合執行表到第 24 週）。不是新數字 |
| `data/vitality.json` `ss.weekFullText` | 沒有數字 | — |
| `js/ui/vitality-guide.js` `#vg-wake` 提示字 | 沒有數字 | — |
| `js/ui/vitality.js` 教學卡小標 | 沒有數字 | — |
| `js/game/vitality.js` | `stages[0]`、`n + 1`、`0` | 陣列索引與計數，不是健康數字。上限值讀 `perWeek.max` |
| `css/app.css` | `.2s`、`90deg`、`1px` | 樣式 |
| `js/ui/vitality.js` | 圖示 `size: 18` | 樣式 |

新增的健康數字：0 筆。單元測試的白名單測試（`tests/vitality.test.mjs` L446–490）通過，白名單本身這一輪沒有改。

QA2-L3：三張教學卡全展開後畫面上的數字是 `1, 2, 3, 4, 5, 10, 12, 24, 30, 50`，都在第 1 輪出處表內（`pf` 其他：每週最多 1 次、50%；`aerobic`：5–10、3 段、每段 10 分鐘；`ss`：30 秒、3 次、第 4 次、2–3 次；手冊章名裡的 12、4、24、5）。

有 1 處不是數字、但屬於「來源沒寫」的推論：`pastLabel` 的「維持」與 `pastNote` 的「之後沿用維持期的量」。來源只寫到第 24 週；畫面有明寫「表只寫到第 24 週」，第 1 輪歧義 ⑧ 已判可接受，這一輪維持同樣判斷。

### 文字

| 檢查 | 結果 |
|---|---|
| 每句 ≤30 字 | 新 UI 字串最長 19 字（「表只寫到第 24 週。之後沿用維持期的量。」切成 9 字與 10 字兩句）；螢幕恆亮提示兩句各 13、13 字。`data/vitality.json` 全檔 435 句（這輪腳本連選項一起切，算法與第 1 輪不同），超過 30 字 0 句。腳本另外抓到 2 段超過 30 字的都是檔頭程式註解，不是畫面字串 |
| 診斷語氣 | `確診、診斷、罹患、你有、你是、患者` 0 次 |
| 用語表 | `check-glossary --ci`：新增違規 0 |
| TERMS 不用詞 | 12 個詞 0 次 |

### 375px 實看

QA2-L1、L2 在 375×667、`isMobile`、`hasTouch` 下用 tap 點開。三張 `<summary>` 高度都 ≥44px；教學卡內每個可見元素的左右緣都在 0–375 內；`scrollWidth ≤ innerWidth`。截圖（scratchpad，不進 repo，會被清掉）：`/tmp/claude-0/s/331892828707/scratchpad/shots/qa2-week0-learn.png`、`/tmp/claude-0/s/331892828707/scratchpad/shots/qa2-week1-learn-open.png`。我看過第 2 張：三張卡展開後文字都在卡片內，沒有被右緣切掉。

---

## 問題清單

分類只有四種：跑不完／壞資料／來源外數字／其他。這一輪沒有前三種。全部不擋合併。

| # | 分類 | 嚴重度 | 問題 | 重現或位置 | 建議歸屬 |
|---|---|---|---|---|---|
| N1 | 其他 | 低 | 螢幕恆亮的競態：`wakeOn()` 只在 `await` 之前檢查 `if (wake) return`，兩個 request 同時掛著時，第二個回來會蓋掉 `wake`，第一個鎖沒人放。離開引導後螢幕會繼續恆亮，直到 App 切到背景（系統那時會自動放掉） | `js/ui/vitality-guide.js` L63–74。重現（QA2-W5）：把 `navigator.wakeLock.request` 換成不會馬上回來的版本 → 有氧引導按開始 → 觸發 `visibilitychange` → 讓兩個 request 都回來 → 按離開 → 還有 1 個鎖沒放。QA2-W6：按開始 → 離開 → 馬上開停－動引導並按開始，結果相同。真機上 request 通常幾毫秒就回來，要撞到很難 | ui-engineer |
| N2 | 其他 | 低 | 停－動上限可以靠切階段繞過：階段 1 滿 3 天後切到階段 2，任務變回未完成、每天都給 XP。來源對階段 2 只寫「至少」，所以符合資料；但第 1 輪 P2 要解決的「鼓勵做得比來源多」在階段 2 仍在 | QA2-S6 觀察值：`完成=false、3/3 次／週、再點 toast「停－動練習 +20 XP」` | game-designer（要不要擋由 Cross 決定） |
| N3 | 其他 | 低 | 已滿之後 XP 歸屬會隨資料移動：XP 給同一訓練週「日期最早的 3 天」。改開始日期會重新分週，總 XP 可能變。目前沒有畫面能刪舊紀錄，所以只有改開始日會碰到 | 引擎 B9：4 天都有紀錄時給前 3 天；拿掉第 1 天後改給後 3 天。`js/game/vitality.js` L346–356 | game-designer |
| N4 | 其他 | 低 | 第 25 週起，量現況那一列仍寫「第 24 週全部再量一次。」；骨盆底肌引導標題仍是「第 13 週起」（這個沒問題），有氧引導標題是「第 24 週之後・維持・有氧」 | QA2-P1 的 `[QA observed]`。`planForWeek` 只換 `label`，`record` 沿用最後一列（`js/game/vitality.js` L61） | game-designer |
| N5 | 其他 | 低 | 暫停時鎖一直握著。暫停後放著不管，螢幕不會自己暗 | QA2-W1 觀察值 | ui-engineer（要不要改由 Orchestrator 定） |
| N6 | 其他 | 低 | 第 0 週就看得到停－動教學卡，但第 0 週沒有停－動任務（今日任務只有量現況） | QA2-L1 觀察值：`vit-learn-pf(open), vit-learn-aerobic, vit-learn-ss；今日任務：measure` | ui-engineer |
| N7 | 其他 | 低 | 做事方回報的 Playwright 總數（643）與實跑（644）差 1 | 見〈指令逐字結果〉 | Orchestrator（PR 描述用實跑數字） |

### 第 1 輪問題的現況

| # | 第 1 輪問題 | 現況 |
|---|---|---|
| P0 | PROJECT_STATE 沒有 D32 | 已修（`PROJECT_STATE.md` L3–L18） |
| P1／A1 | App 內沒有教學內容 | 已修（教學卡）。`aerobic.rules`、`pf.find`、`pf.mirror`、`pf.mistakes`、`pf.functional.items` 都有畫面使用 |
| P2 | 清單與 XP 鼓勵做得比來源多 | 停－動已修（階段 2 除外，N2）。**有氧沒有修**：每天仍列為未完成、每天給 XP。`PROJECT_STATE.md` 已知未修有寫 |
| P8 | 第 25 週標籤 | 已修（有 1 處漏網，N4） |
| P3、P4、P5、P6 | 進階沒擋 2 週／間歇段沒有心率／沒有醫師許可的路／關閉後 XP 下降 | 未修，`PROJECT_STATE.md` 已知未修有寫 |
| A3、A4 | 小測驗 6 章、沒有 IIEF-5 沒列為假設 | `PROJECT_STATE.md` 的 ⚠️ 假設列已補寫；契約檔本身是凍結的，沒有動 |
| P7、P9 | 降敏感卡章名不完整／白名單是值層級 | 未修，`PROJECT_STATE.md` **沒有**列。QA-V11 的觀察值仍是 `["降低敏感度"]` |
| A2 | 沒有排進今日頁的「下一步」 | 未修；`HANDOFF.md` L3 列為下一輪可做 |
| E1 | 探索分頁 375px 溢出（既有） | 未修，`PROJECT_STATE.md` 踩坑 ⑤ 有寫。這一輪兩次全套都沒撞到 |

---

## DoD（CLAUDE.md §9）

| # | 項目 | 結果 | 證據 |
|---|---|---|---|
| 1 | `npm test` 全綠 | 通過 | 679 passed（含我的 35 條）；加入前 644 passed |
| 2 | `sw.js` CACHE +1、新檔在預快取 | 通過 | v44（main v42、上一個 commit v43）；`check-repo` 通過；這輪沒有新 App 檔，第 1 輪的 4 個檔在 `sw.js` L25、L32、L57、L58 |
| 3 | 動作同步 `demos.js`／`VIDEOS` | 不適用 | D29 起已移除；這輪沒有新動作 |
| 4 | `PROJECT_STATE.md` 更新、README 網址正確 | 通過 | 見 A 節第 5 項；README 的網址行不在這輪 diff 內 |
| 5 | 用語表 | 通過 | 新增違規 0 |
| 6 | qa-checker PASS | 本報告 | — |
| 7 | 真機清單 | 見最後 | — |

---

## FLIP

與第 1 輪相同，而且這一輪更重：**我驗的是「App＝資料檔＝第 1 輪核對過的 content.py」，沒有驗「content.py 本身對不對」，這一輪連 content.py 都沒有直接看。** 教學卡把「怎麼找肌肉」「停－動步驟」第一次放到 Cross 眼前；這些字如果在來源裡就不對，測試照樣全綠。

## COUNTER（最強的反對 PASS 的理由）

1. 螢幕恆亮是這一輪為了補第 1 輪 COUNTER 第 3 點而做的，但它在 iPhone 主畫面 App 上有沒有用，沒有任何實測；我只證明了「假的 wakeLock 物件有被呼叫與釋放」。真機不支援時會退回提示字，40 分鐘有氧課螢幕仍會自己鎖，鎖住後沒有聲音提示換段。這個缺口與第 1 輪相同，只是多了一行提示。
2. 第 1 輪 P2 只修了一半：有氧仍然每天列為未完成、每天給 XP（來源是每週 3–4 次）；停－動在階段 2 也沒有上限。「不鼓勵做得比來源多」目前只在停－動的 4 個階段成立。
3. 第 1 輪 COUNTER 第 2 點沒有動：模組預設關閉、沒有接進今日頁的「下一步」。合併後 Cross 打開 App 仍看不到任何變化，要先去設定頁開。

## NOT-PROVEN（我沒有證據的範圍）

- **這一輪沒有直接對 content.py**（cross-vault 存取被擋）。「沒有來源外數字」的依據是：這輪 diff 的新增行逐行檢查＋第 1 輪報告的〈數字出處表〉＋單元測試的值層級白名單。白名單是值層級（第 1 輪 P9），本身擋不住「數字放錯位置」。
- 教學卡的內容與 content.py 逐字是否相符：這些字串第 1 輪就在資料檔裡，當時的出處表核對的是數字，不是每一句話。
- 真機上 `navigator.wakeLock` 的行為（iOS 版本、主畫面 App、省電模式）、螢幕鎖住再回來的表現、提示音。
- N1 的競態在真機上會不會發生：只在人為延遲 request 的情況下重現。
- 訓練引導進行中，App 自動更新會不會打斷（第 1 輪就沒實跑，這輪也沒有）。
- 跨時區：這一輪沒有另外跑。
- CI（GitHub Actions）綠不綠：只在本機跑。
- 截圖只存在 scratchpad，沒有進 repo。

## Cross iPhone 真機清單

- [ ] 設定 → 活力訓練 → 開啟；進模組點開「怎麼做」的三張卡，字看得清楚、沒有被切掉。
- [ ] 有氧引導按開始後放著 5 分鐘：螢幕有沒有保持亮著；如果出現「這台裝置不能保持螢幕恆亮」那一行，請告知。
- [ ] 引導進行中鎖螢幕 1 分鐘再解鎖：剩餘時間有沒有跟上；換段有沒有聲音。

---

## 指令逐字結果

### `npm run test:unit`
```
1..77
# tests 77
# suites 0
# pass 77
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 215.666099
unit exit=0
```

### `npm run lint`
```
> daily-ten@0.0.0 lint
> eslint js tests

lint exit=0
```
（`npx eslint tests/e2e/qa-vitality-2.spec.js`：exit=0）

### `node .github/scripts/check-repo.mjs`
```
check-repo：通過（App 檔 49 個、預快取 50 項、CACHE daily-ten-v44，main 為 v42）
repo exit=0
```

### `node tools/jev/check-glossary.js --self-test`、`--ci --no-report`
```
[glossary self-test] 108/108 通過
selftest exit=0
[glossary] 掃描 44 檔、UI 字串 2236 筆：新增違規 0、既有違規 0（不擋）、baseline 未出現 2
ci exit=0
```

### CACHE 版號
```
origin/main:sw.js   6:const CACHE = 'daily-ten-v42';
be6a5dd:sw.js       6:const CACHE = 'daily-ten-v43';
sw.js               6:const CACHE = 'daily-ten-v44';
```

### `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm test -- --trace off`
加入我的 spec 之前：
```
  644 passed (4.0m)
exit=0
```
加入 `tests/e2e/qa-vitality-2.spec.js` 之後：
```
  679 passed (4.6m)
exit=0
```
- 清單裡有 2 條 `✘`：`qa-gym-type-import.spec.js` 的 QA-I4、QA-I5，是 `test.fail` 的既有預期失敗。
- 分組：`tests/e2e/qa-vitality.spec.js` 89 條全過；`tests/e2e/vitality.spec.js`（做事方）15 條全過；`tests/e2e/qa-vitality-2.spec.js` 35 條全過。
- 我的 spec 第一次跑是 31 passed、4 failed。4 條都是我測試寫錯，不是產品缺陷：復原鈕的 id 寫成 `#toast-act`（正確是 `#toast-action`，1 條）；3 條用了 `setTimeout` 等待，假時鐘暫停時永遠不會回來。修正後 35 條全過，沒有放寬任何斷言。
- QA2-W5、W6、S6、S8 是「觀察」測試：只印出現況，不判定通過與否（N1、N2 的證據來自它們的輸出）。

### 驗收員的引擎實算（scratchpad `probe.mjs`，沒有進 repo）
```
B1 2days {"done":false,"weekFull":false,"prog":{"done":2,"target":2,"max":3,"unit":"次／週"},"sub":"階段 1：自己練・每週 2–3 次"}
B1 3days {"done":true,"weekFull":true,"prog":{"done":3,"target":2,"max":3,"unit":"次／週"},"sub":"階段 1：自己練・每週 2–3 次・本週次數已滿。"}
B2 xp cross [11,12,13,14,15,16]
B3 same day x5 xp ["2026-09-14"]
B4 s1x3 then s2x2 xp 5
B4 s2x3 then s1 xp 3
B4 same day stage 2 first then 1 4
B4 same day stage 1 first then 2 3
B4 stage3 5 days xp 3 ｜ stage4 3 ｜ stage5 3
B5 no baseline xp 5 ｜ before start xp 5 ｜ week0 xp 3
B6 showSs false xp 3
B8 after 3 [true,3] → after undo [done:false, 2/2–3, xp 2]
B9 4 days xp ["14","15","16"] → remove d7 ["15","16","17"]
B10 bad：4 種壞資料都沒有丟例外
P8 w24 label 第 13–24 週 ｜ w25、w26、w100 label 第 24 週之後・維持，pf 第 13 週起，record「第 24 週全部再量一次。」
S1 A==B true ｜ A==C true ｜ A==Cn true
S2 enabled diff keys ["xp.total","xp.by.vitality","xp.events","level.into","level.pct"]
```

### 測試輸出的觀察值
```
[QA observed] 第 0 週教學卡：vit-learn-pf(open), vit-learn-aerobic, vit-learn-ss；今日任務：measure
[QA observed] 教學卡出現的數字：1, 2, 3, 4, 5, 10, 12, 24, 30, 50
[QA observed] 第 25 週有氧引導標題：第 24 週之後・維持・有氧
[QA observed] 第 25 週骨盆底肌引導標題：第 13 週起・骨盆底肌
[QA observed] 本週已滿後用引導再練：toast「停－動練習 1:01，已記錄」
[QA observed] 階段 1 滿 3 天後切到階段 2：完成=false、列＝「停－動練習 3/3 次／週 階段 2：改刺激・每週 至少 3 次 …」、再點 toast「停－動練習 +20 XP」
[QA observed] 停－動本週已滿、今天沒練時的入口卡：「活力訓練 第 1 週 · 1/4 完成」
[QA observed] 暫停中的 Wake Lock：{"requests":1,"releases":0,"live":1,"pending":0}
[QA observed] W5 回前景時 request 未回：掛著 {"requests":2,"releases":0,"live":0,"pending":2} → 都回來 {"requests":2,"releases":0,"live":2,"pending":0} → 離開後 {"requests":2,"releases":1,"live":1,"pending":0}
[QA observed] W6 離開後馬上再開：掛著 {"requests":2,"releases":0,"live":0,"pending":2} → 都回來 {"requests":2,"releases":0,"live":2,"pending":0} → 離開後 {"requests":2,"releases":1,"live":1,"pending":0}
[QA observed] W10 整堂課都在鎖螢幕後回來：{"requests":1,"releases":1,"live":0,"pending":0}；記錄 {"pf":0,"aerobicMin":30,"aerobicKind":"steady"}
[QA observed] 第 2 輪骨盆底肌引導動到的屬性：opacity, transform
```
