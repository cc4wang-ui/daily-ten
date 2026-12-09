# QA 驗收｜D33 肩背加強＋小腿不用提踵機（第 1 輪）

- 驗收對象：分支 `claude/modest-allen-dl73ag` commit `1a8ecec`；基準 main `7fcec83`
- 契約：`runs/shoulder-back-calf/contract.md`（STOP 1–6、假設 a–e）
- 驗收員：qa-checker（獨立重跑，不採信做事者自述的證據）
- 日期：2026-12-09

## 結論

**對契約 STOP 1–6 全部 PASS**。但契約本身有 1 處把 Cross 的目標縮小了（下面 F1）：「肩＋背」合計算，結果健身房上半身的**背**完全沒有加組數（4→4），增加的 3 組全在肩。這一點要由 Orchestrator 拿去問 Cross，不是做事者的錯。

| STOP | 判定 | 一句話證據 |
|---|---|---|
| 1 上半身 | PASS | 肩背 6→9 組、胸 4→2 組、2630→2595 秒（自己用 main 的 `data/gym.json` 逐項重算） |
| 2 腿日 | PASS | 主動作＝腿推機小腿推（不用提踵機）；換動作 3 個：腳尖農夫走、脛前肌抬起、原地彈跳；2040→2040 秒 |
| 3 居家 | PASS | 肩背 7→8 組、2640→2610 秒 |
| 4 畫面 | PASS | 課表卡「約 43 分 · 肩背 9 組」、改版說明一行、新動作與 3 個小腿備用都有 YouTube 搜尋入口（截圖 3 張） |
| 5 舊資料 | PASS | 進行中的舊上半身（平板臥推）與舊腿日（提踵、已換成坐姿提踵）都能做完、各 +100 XP；同一份舊紀錄在 main 與分支算出的 XP 完全相同 |
| 6 指令與 CACHE | PASS | lint、unit 85/85、glossary 新增 0、check:repo 通過；e2e 第 2 輪 700/700（第 1 輪 1 條不穩定，見下）；CACHE v45→v46 |

## 1. 契約忠實度（Cross 原話對 STOP）

| # | Cross 原話 | 契約怎麼量 | 判斷 |
|---|---|---|---|
| F1 | 「特別加強肩膀**跟**背部的肌肉增長」 | STOP 1／3 用「肩＋背**合計**」組數 | **縮小了**。用 `data/gym.json` 自己標的 `muscle` 分開算：健身房上半身 肩 2→5、**背 4→4**；居家 肩 2→2、背 5→6。Cross 一週 2 堂上半身，背每週 8 組，低於契約自己引用的前例（每肌群每週 10–20 組，優先肩、背）。做事者在 HANDOFF 也把「超級組把背再加 1 組」列成下一輪，代表他們知道背沒有加。 |
| F2 | 「找出**提踵之外**的小腿訓練模式」「健身房沒有提踵機械」 | STOP 2：主動作不用提踵機；換動作 ≥3 個不是提踵 | 部分縮小。主動作「腿推機小腿推」其實還是提踵的動作（搜尋字就是 `leg press calf raise form`），只是換到腿推機上做。不是提踵的做法只放在「換」裡面。契約有明寫允許這樣做，所以判 PASS。3 個備用裡：脛前肌抬起練的是小腿**前側**；原地彈跳是彈跳練習，增肌刺激低；腳尖農夫走要看怎麼解讀「站著踮腳」（見 FLIP 備註）。 |
| F3 | 「不增加目前訓練時間長度」 | 每一堂的公式預估秒數 ≤ 改版前（假設 a） | 合理的替代量法，但不是實際時間：每組固定 40 秒，不分 6–10 下或 10–15 下，也不含熱身。休息秒數就是 App 計時器用的數值（150／75、90／60），所以照 App 練時兩邊會一致。每週總時間也沒變（一樣 4 堂）。實際練的時間沒有被量過，列在 NOT-PROVEN。 |
| F4 | 「現在的 daily ten 要好好做出改變」 | STOP 4：打開健身房頁就看得到 | 有涵蓋。 |
| — | 凍結後的更正 | 居家基準 2650→2640 | 我自己重算是 **2640**，原本 2650 確實是算錯。新的 2610 比 2640 和 2650 都小，更正不影響結果。 |

## 2. STOP 逐條證據

### 自己重算（公式：每組 40 秒＋休息；複合 150／孤立 75，居家 90／60；每個動作再加 60 秒；組數範圍取下限）
腳本放在驗收員的 scratchpad（`calc.py`，不進 repo），算法就是上面的公式。改版前讀 `git show 7fcec83:data/gym.json`；改版前沒有 `muscle` 欄位，我按動作 id 自己分類，沒有用做事者寫的 `OLD` 表。

| 課 | 改版前（秒） | 改版後（秒） | 肩＋背（前→後） | 胸（前→後） |
|---|---:|---:|---|---|
| 上半身 | 440+440+290+440+440+290+290 = **2630** | 440+440+405+440+290+290+290 = **2595** | 6 → **9** | 4 → **2** |
| 腿日 | 440+440+290×4 = **2040** | 同左 = **2040** | 0 → 0 | — |
| 居家 | 450×4+320+260+260 = **2640** | 320+450×3+320+360+260 = **2610** | 7 → **8** | 3 → 2 |

- 腿日把小腿換成 3 個備用的任一個：都是孤立、組數 2–3，所以預估還是 2040 秒（QA-SB2 在畫面上確認換成脛前肌抬起後，課表卡還是「約 34 分」）。
- 上半身／居家把每一格都換成預估最久的備用：最多 2595 秒／2610 秒，還是 ≤ 改版前。

### STOP 1 — PASS
- `data/gym.json:9` 側平舉 3 組、`:11` 反向飛鳥 2 組（孤立）；平板臥推不在 `templates.upper`，改放在 `data/swaps.json` `gym.incline-db-press` 的第 4 個備用。
- 公式：`data/game.json:103` `estimate`；`js/game/gym.js:77` `estimateSeconds`、`:86` `focusSets`。

### STOP 2 — PASS（附註 F2）
- `data/gym.json:18` `leg-press-calf-press`，口令寫「不用提踵機：坐上腿推機…安全卡榫一直鎖著」。
- `data/swaps.json` `gym.leg-press-calf-press` = `tiptoe-farmer-walk`、`tibialis-raise`、`pogo-hop`；舊的 `calf-raise` 備用（坐姿提踵、器械站姿提踵、單腿啞鈴提踵）整組移除。
- 畫面：截圖 `reports/qa-shoulder-back-1-lower-calf-swap.png`。

### STOP 3 — PASS
- `data/gym.json:24` 伏地挺身 2 組、`:29` 彈力帶開肩 3 組；居家的換動作組數也一起改（push-up 備用 3→2、band-pull-apart 備用 2→3）。

### STOP 4 — PASS
- `js/ui/gym.js:53-56`：課表卡副標題顯示「約 N 分 · 肩背 N 組」；說明在 `data/gym.json:37` `changeNotes`。
- 375px 截圖：
  - 上半身：`reports/qa-shoulder-back-1-upper.png`（「上半身 · 7 個動作 · 約 43 分 · 肩背 9 組 · 本週 0/4」；反向飛鳥是搜尋縮圖＋「在 YouTube 找示範」；底下有「改版」說明）
  - 腿日小腿換動作面板：`reports/qa-shoulder-back-1-lower-calf-swap.png`（3 個備用都寫「不是提踵」，各有「在 YouTube 找『…』示範」）
  - 居家：`reports/qa-shoulder-back-1-home.png`（「約 44 分 · 肩背 8 組」）
- 腿日卡只顯示「約 34 分」，不顯示「肩背 0 組」，這是刻意的設計（契約沒有要求每一種課都要顯示肩背組數）。

### STOP 5 — PASS（附註 O1、O2）
| 情境 | 測試 | 結果 |
|---|---|---|
| 進行中的舊腿日（含 `calf-raise`），12 組全做 | QA-SB4 | 不白屏、12/12、不是部分完成、健身房 XP +100、紀錄保留 `calf-raise` |
| 進行中的舊腿日，小腿已換成坐姿提踵（舊對應） | QA-SB5 | 做完 +100 XP；但「換回」鈕不會動（O2） |
| 進行中的舊上半身（含 `bench-press`，14 組）全做 | QA-SB6 | 14/14、訓練量 2,800 kg、+100 XP；之後的課表已是新的（有反向飛鳥、沒有平板臥推） |
| 舊的換動作對應＋平板臥推歷史 | QA-SB7 | 新課表沒有「已替換」標籤；上斜臥推換成平板臥推時，預填舊重量 62.5；進度頁正常 |
| v1／v2／v3／被改回 v2（2 種）／v4 fixture | QA-SB8 ×6 | 健身房頁顯示「約 N 分」，重開兩次畫面文字與 v4 完全相同 |
| 同一份舊紀錄（4 堂完整＋1 堂部分，含平板臥推／提踵／坐姿提踵），在 main 與分支各算一次 XP | 驗收員 scratchpad 的 `xp-parity.mjs`（main 用 `git worktree` 7fcec83，兩邊各用自己的 `summarize`、`parseV4` 和 data；不進 repo） | 兩邊都是 total 520、gym 450、Lv3、結果 `complete×4, partial`：**PARITY OK** |

### STOP 6 — PASS
| 指令 | 結果 |
|---|---|
| `npm run lint` | exit 0 |
| `npm run test:unit` | 85 pass / 0 fail |
| `npm run check:glossary` | 新增違規 0、既有違規 0；新增字串另外用 §11 的禁用詞 grep，0 筆 |
| `npm run check:repo` | 通過（App 檔 49、預快取 50、CACHE v46，main 為 v45）；SEARCH_ONLY 2 項 |
| `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test --trace off` 第 1 輪（只有原本的 686 條） | 685 passed、1 failed：`today.spec.js:29`，點「進度」分頁時被 `nav#tabs` 擋住點擊而逾時。這條測試和健身房改動無關；單獨跑 `--repeat-each=8` 是 8/8 通過 |
| 同上，第 2 輪（含本次新增的 14 條） | **700 passed、EXIT 0**（3 條 `[已知問題] test.fail`：QA-I4、QA-I5、QA-SW3 照預期失敗，算在 passed 裡） |
| `sw.js:6` | `daily-ten-v45` → `daily-ten-v46` |

## 3. 特別檢查

### 3a. 改過的舊測試：是課表本來就該改，還是放水？→ 都是課表改了的必然結果，沒有放水
| 檔案 | 改了什麼 | 判斷 |
|---|---|---|
| `habits.spec.js` | 14→15 列；訓練量 2,240→2,400 | 15×20×8＝2,400，算術正確；斷言強度不變 |
| `gym-rest.spec.js` | 勾 7→8 組 | 7/15＝0.467，低於 `partialMinRatio` 0.5，按完成會被擋下來，所以改成 8 是必要的（`js/game/core.js:52-67`） |
| `qa-home-workout.spec.js` | 4 → `GYM.templates.home[0].sets + 1` | 伏地挺身改成 2 組是契約假設 d；改成跟著資料走，但仍驗證「加一組」 |
| `swap.spec.js` | 上斜臥推的備用 3→4；進行中換動作改用滑輪下拉 | 平板臥推已經不在課表，要測同一個機制只能換別的動作；斷言數量不變 |
| `swap.spec.js`「換過動作的課能完成」 | 多勾第 8 組 | 不需要：7 個動作各勾 1 組就已經算完整（`allHaveOne`）。註解寫「達 partial 門檻」不正確，但沒有放水 |
| `core.test.mjs` 示範覆蓋 | 允許沒有 Short，但名單用 `deepEqual` 固定成剛好 2 個 | 只放到假設 e 的範圍，名單變長就會失敗 |

### 3b. check-repo 放寬：只放到假設 e 的範圍 → 是
在 scratch worktree 做了 4 個反向測試（`CHECK_BASE_REF=7fcec83`）：
| 竄改 | check-repo 結果 |
|---|---|
| 第 3 個課表動作（rdl→rdl-new）沒有 Short、有 demoQuery | 失敗：`健身房動作缺示範：rdl-new` |
| 搜尋網址寫在 `js/ui/gym.js` | 失敗：`[frontend] js/ui/gym.js 外部網址` |
| `reverse-fly` 拿掉 demoQuery | 失敗：`健身房動作缺示範：reverse-fly` |
| `js/ui/videos.js` 放其他 YouTube 網址（watch?v=） | 失敗 |

搜尋網址只在使用者按下時開啟（`target=_blank rel=noopener`）。QA-SB9 在離線狀態下也確認 App 不會自己去連 `youtube.com/results`。

### 3c. 375px 與觸控
- 上半身、腿日（換動作面板打開）、居家、進行中的課：都沒有橫向捲動（QA-SB1–3）。
- 搜尋縮圖 56×56。搜尋連結 155×36；swap-demo 連結 246×36、293×38、233×36，和上方選項只隔 6px、和下一個選項隔 8px。專案的規則是「寬或高其中一邊 ≥44」（`helpers.js` 的 `expectTouchTargets`），照這個規則 PASS。但高度只有 36px，跟原本的「看示範 Short」連結一樣，沒有達到 44×44（O4）。
- 離線（QA-SB9）：SW v46 安裝後斷網重開，健身房課表卡、腿日換動作面板、開課做完 +100 XP 都可以用。
- `prefers-reduced-motion`：CSS 只加了 3 條背景色和顏色，沒有新的動畫或 transition（看 `git diff` 確認）。

## 4. 不擋 merge 的發現
| # | 發現 | 證據 | 退給誰 |
|---|---|---|---|
| O1 | PROJECT_STATE 寫「舊的換動作對應 bench-press／calf-raise…下次寫入時清掉」，**這不是事實**。`cleanSwapMap` 在正式程式裡沒有任何地方呼叫（只有 `js/game/swap.js` 定義和單元測試在用），unit test 標題「寫入時清掉」只測了純函式。畫面上的結果：明明沒有換任何動作，卻出現「全部換回原動作（2 項已換）」 | QA-SB7 `[QA observed]`；`grep -rn cleanSwapMap js` | data-guardian（要嘛真的接上清理，要嘛改文件） |
| O2 | 進行中的舊課，小腿已換成坐姿提踵：換動作面板顯示「換回原動作：**坐姿提踵**」（名稱錯了，應該是提踵），按下去沒有反應（`swapExercise` 找不到模板就直接 return）。舊提踵卡的換動作面板是空的（0 個選項）。不白屏，也做得完 | QA-SB4、QA-SB5 `[QA observed]` | ui-engineer |
| O3 | 375px 時課表卡副標題變長，「+100 XP」標籤從右邊被擠到下一行；居家卡的「本週 0/4」斷成兩行。只影響外觀 | main 在 375px 時「+100 XP」標籤的位置是 tagTop 219、subTop 233、tagLeft 278（跟副標題同一行、靠右）；分支版見 `reports/qa-shoulder-back-1-upper.png` | ui-engineer |
| O4 | 新的搜尋連結高 36px，跟換動作選項只隔 6–8px，在 iPhone 上可能誤觸 | QA-SB2 `[QA observed]` | ui-engineer（建議送真機確認） |
| O5 | 徒手的小腿備用（原地彈跳、脛前肌抬起）次數做到範圍頂端後，漸進建議會寫「加 5 kg」（`lowerIncrementKg`），原地彈跳加重量不合理 | `js/game/gym.js` `progression` | game-designer |
| O6 | e2e 第 1 輪 `today.spec.js:29` 出現 1 次不穩定（被 nav 擋住點擊而逾時） | 第 1 輪全套 log（scratchpad）；單獨跑 8/8 通過，第 2 輪全套通過 | qa-checker 之後觀察 |

## 5. FLIP（結論最依賴的一條假設）
**「肩＋背合計」就是 Cross 說的「肩膀跟背部」。** 如果 Cross 的意思是肩和背**都要**加，健身房上半身的背是 4→4 組（每週 8 組），Cross 原話的一半沒有做到，這次 PASS 就翻成「沒有達到 Cross 的目標」。次一條：如果「腳尖農夫走」被算成「站著踮腳」，STOP 2 的非提踵備用只剩 2 個（< 3），STOP 2 就會 FAIL。

## 6. NOT-PROVEN（機器驗不了／沒有證據）
- 實際練一堂的時間有沒有變長：只驗了公式，沒有真實的訓練紀錄可以比對。
- 肩、背的肌肉會不會因此長更多：只驗了組數。
- 3 個 demoQuery 的 YouTube 搜尋結果是否相關、安全：這個環境連不到 YouTube（假設 e）。
- Cross 的健身房有沒有腿推機、腿推機能不能安全地做小腿推（假設 c）。
- iPhone 主畫面 App 點 `target=_blank` 的搜尋連結後，回到 App 時進行中的課會不會不見。
- `today.spec.js:29` 的不穩定是不是 main 上原本就有：沒有在 main 跑全套來比對。

## 7. Cross iPhone 真機清單（≤3 條）
- [ ] 健身房頁 → 反向飛鳥的「在 YouTube 找示範」→ 看完回到 Daily Ten，進行中的課和組數都還在。
- [ ] 照新課表練一堂上半身，完成卡上的「時間」不比改版前的上半身長。
- [ ] 你的健身房腿推機可以做小腿推（前腳掌踩踏板下緣、腳跟懸空、安全卡榫鎖著）。

## 新增的驗收檔
- `tests/e2e/qa-shoulder-back.spec.js`（14 條：QA-SB1–SB9；第 2 輪全套一起跑，全部通過）
- `reports/qa-shoulder-back-1-upper.png`、`reports/qa-shoulder-back-1-lower-calf-swap.png`、`reports/qa-shoulder-back-1-home.png`

VERDICT: PASS
