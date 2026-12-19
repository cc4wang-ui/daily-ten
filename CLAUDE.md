# Daily Ten — Project Instructions (redo-v1: 健身房 · 晨間伸展 · 探索)

> 2026-11-04 D29 起：三個習慣＝健身房 4 次／週、晨間伸展 15 分／天、探索 1 件／週（見 README、`runs/redo-v1/contract.md`）。本檔 §1、§5、§6、§7、§8 的睡眠先行／分階段解鎖描述是歷史，與 D29 衝突時以 D29 為準；§0、§2、§9、§10、§11 照舊。

> 本檔是 Claude Code 在此 repo 的最高指示。與 PLAN.md 衝突時以本檔 §2 原則為準，其餘以 PLAN.md 為準。
> 開發流程一律走 skill `daily-ten-dev`（`.claude/skills/daily-ten-dev/SKILL.md`）。
> 2026-10-02 方向重定（D15–D21）：第三支柱由「律」改為「探」、睡眠先行分階段解鎖、三層目標、M2 拆為 M2a/M2b。

## 0. 與 Cross 協作的方式
- Cross 是 COO，**不是工程師**。回覆用繁體中文（台灣用語），技術名詞保留英文。
- 結論先行；表格優於長段落；一次最多問一個單選問題。
- 不交付「你試試看再告訴我」。交付前自己跑完驗證（§9），只留下**只有真機才能驗的項目**給 Cross。
- Cross 說「繼續」就夠：讀 `HANDOFF.md`、`docs/ITERATION.md`，直接進下一輪（D22）。
- 每個 Milestone 開始前、方向改變時，停下來給 checkpoint（做什麼／不做什麼／風險）。
- 遇到原則衝突：點名衝突，不要自己折衷。

## 1. 產品北極星
Daily Ten 是 Cross 的**個人成長遊戲**：穩定養成習慣、即時正向回饋、每週與季度里程碑，讓肌肉、睡眠、知識持續成長。

**身分宣言**（預設，可在設定改）：「我是獨立、自律、持續成長的人。」教練台詞、Perfect Day、週回顧都以「為這個身分投一票」為語氣。

### 1.1 三支柱
| 支柱 | 代號 | 色系 | 每日任務 | 解鎖 |
|---|---|---|---|---|
| 動 Move | `move` | 珊瑚橘 `#FF6B4A` | 完成當日課表（保底版也算） | 一開始就有（沿用既有 App） |
| 眠 Sleep | `sleep` | 靛紫 `#6C5CE7` | 早上 1 次打卡：起床＋確認昨晚熄燈時間 | P1（第 1 天） |
| 探 Explore | `explore` | 青綠 `#00B894` | 探索 ≥10 分鐘，打卡時給 1–5 興趣分 | P2 |

### 1.2 分階段解鎖（一次只加一個新習慣）
| 階段 | 預設期間 | 內容 | 進入下一階段 |
|---|---|---|---|
| P1 睡飽 | 第 1–2 週 | 動（現狀）＋眠 | 近 14 天中 ≥10 天起床在時段內 |
| P2 探索 | 第 3–6 週 | ＋探；第一個探索實驗＝DJ | 自動進入 P3 的條件見 §6 |
| P3 深化 | 第 7 週起 | 興趣分夠高的探索項目升級為「學習專案」 | — |

### 1.3 三層目標
| 層 | 節奏 | 內容 |
|---|---|---|
| 每日習慣 | 每天 | 三支柱打卡、即時 XP |
| 每週目標 | 週日結算 | 本週戰績＋從 3 個建議中選下週 1 個目標 |
| 季度目標 | 12 週 | 每支柱 1 個成長指標（預設見 §6） |

### 1.4 時間分配
起床時間是一天的錨點：就寢＝起床 −8 小時；睡前 30 分鐘放下手機；動與探排進剩下的時間。週回顧顯示時間預算（計畫 vs 實際）。

成功指標（App 內可見）：連續天數、7 日起床穩定度、每週 Perfect Day 數、AFT 三項差距、季度目標進度。

## 2. 不可違反的原則
1. **無帳號、無雲端、無訂閱**。所有使用者資料只在裝置 localStorage。
2. **離線可用**。任何新功能在飛航模式下必須完整運作。
3. **低摩擦**：每一項打卡都是 1 次點擊；新習慣**分階段解鎖**，不一次加滿；預設不讓使用者選；保底版永遠存在。
4. **不宣稱正式 AFT 通過**；17–21 歲標準只稱「自選目標」。
5. **舊資料不能壞**：結構變更必有遷移＋舊資料 fixture 測試。
6. 健康、睡眠、熱量文字都是一般性參考，**不是醫療建議**；不出現診斷語氣。
7. **Jev 只在 build time 使用**（D2）。前端程式碼不得呼叫任何 AI API、不得含任何 API key。
8. **遊戲化不懲罰**：漏掉的日子不扣 XP、不羞辱；中斷後隔天就提供回歸任務。
9. **動態但省電**：動畫只用 `transform`/`opacity`；尊重 `prefers-reduced-motion`；訓練進行中暫停所有裝飾性動畫（動作示範除外）。
10. **規則即資料**：所有數值（XP、等級曲線、時段、階段條件、目標、成就條件）放在 `data/*.json`，程式只做決定性計算。
11. **台灣繁中**：UI 字串遵守 §11 用語表；CI 檢查違規詞。

> D30 例外（Cross 2026-11-20 同意）：原則 1、2、7 對「照片估熱量」一項放行，範圍與條件見 §3 D30。其他功能不得援用。

## 3. 已鎖定決策（Cross 可推翻，推翻須寫入 PLAN.md 決策紀錄）
| # | 題目 | 決策 |
|---|---|---|
| D1 | 方向 | 個人使用優先，無帳號 |
| D2 | Jev 用法 | Build-time 編譯產生／驗證 `data/*.json`；runtime 只查表 |
| D3 | AFT | 維持男性 17–21 歲三項自選目標＋差距自動計算 |
| D4 | 資料保護 | 下載 `.json` 備份；匯入前驗證與預覽；~~7 天未備份提醒卡~~（D27：只留在設定頁，不提醒） |
| D5 | 就寢提醒 | `.ics` 每日提醒檔＋iOS 捷徑教學頁（不做 Web Push） |
| D6 | 自動降量 | 睡眠 <6h 或熄燈晚於時段 90 分以上 → 當日預設降一級，可一鍵恢復 |
| D7 | 架構 | 無 build；原生 ES modules |
| D8 | 測試 | `package.json`（dev only）＋Playwright＋GitHub Actions CI |
| D9 | 範圍拆分 | ~~三個 PR~~ → 由 D20 取代 |
| D10 | 專案指示檔 | `CLAUDE.md`、`.claude/**` commit 進 repo |
| D11 | 失效網址 | ~~README、HANDOFF 全改為 `cc4wang-ui.github.io/daily-ten/`~~ → 由 D24 取代 |
| D12 | 舊版 App 覆寫風險 | v3 保留並雙寫舊欄位 `xp`、`streak`；以 `game` 物件存在與否判斷已遷移 |
| D13 | `body.sleep` | 與 `habits.sleep.log` 並存不合併；`body.sleep` 不計 XP |
| D14 | `window.storage` | M1 保留，M3 評估移除 |
| D15 | 方向重定 | 第三支柱「律 Rhythm」→「探 Explore」；新增身分宣言、三層目標；原「睡前放下手機」併入眠作為睡前提示，每日回顧併入週回顧 |
| D16 | 分階段解鎖 | P1 睡飽 → P2 探索 → P3 學習專案（§1.2） |
| D17 | 眠打卡 | 早上 1 次點擊同時記錄起床＋確認昨晚熄燈（預填就寢目標，可改）；不要求睡前拿手機 |
| D18 | 時段計分 | 漸進：時段內滿分、超出 ≤30 分得一半、之後得基本分；不做全有全無 |
| D19 | 回歸任務 | 中斷隔天完成任一支柱即得回歸徽章；3 天內完成 2 支柱日另得 XP ×1.5 一天 |
| D20 | 範圍拆分 | ~~四個 Milestone、四個 PR：M1／M2a／M2b／M3~~ → 由 D26 取代 |
| D21 | 文案 | 台灣繁中用語表（§11）；成就以「行為」命名，避免純刷量型佔多數 |
| D22 | 低輸入模式 | qa-checker PASS＋CI 綠燈 → Orchestrator 直接 merge；Cross 只做方向單選與 ≤3 條真機確認（流程見 `docs/ITERATION.md`） |
| D23 | 自動更新 | 新版上線後，App 在開啟或回到前景時自動檢查並套用；只在閒置時重新載入，訓練中不打斷；SETUP 顯示 App 版本 |
| D24 | 部署平台 | 正式網址 Vercel `daily-ten-app.vercel.app`，轉送 GitHub Pages 的內容（Vercel 連不到這個 repo；main merge 即兩邊更新，見 `docs/DEPLOY.md`）；`cc4wang-ui.github.io/daily-ten/` 是內容來源、不能關，首頁顯示搬家卡（D27 起只引導打開新網址、加入主畫面，不含備份步驟） |
| D25 | 每週週報 | Cross 每週把備份存到自己的 Google Drive；排程 session 只讀最新備份 → 週報＋3 個提案 → Cross 單選後才開發；只讀不寫、個人數據不進公開 repo；契約與節奏見 `docs/ITERATION.md`。屬開發流程、不是 App 功能：App 仍無帳號、無雲端、無 runtime AI（原則 1、7 不變）；用 Cross 自存的備份做分析，Cross 2026-10-03 選 A 時同意。**D27 起暫停**（Cross 放棄備份）；Cross 說「恢復週報」才重開排程 |
| D26 | 改版順序 | Cross 2026-10-04 選 B：亮色外觀、三環、早安打卡一起先上（第一版就接近 mockup）；Milestone 改為 V1–V5（§8）；設計以 `docs/vnext-mockup/` 為準，與 §2 衝突時 §2 優先 |
| D27 | 放棄備份 | Cross 2026-10-06：「把首頁備份檔的部分 我放棄備份」。今日頁移除 7 天備份提醒卡與新網址匯入卡；舊網址搬家卡只留打開新網址＋加入主畫面；設定頁保留下載／匯入（不提醒）；D25 週報暫停。風險：紀錄只在這支手機的這個主畫面 App 裡，換手機、刪掉圖示或清除 Safari 網站資料就會遺失 |
| D28 | V2 拆分 | Cross 2026-10-06 選 A：V2 拆兩個 PR——**V2a 遊戲核心**（Perfect Day＋慶祝、升級卡、Freeze、D6 降量卡、D19 回歸任務、90 天 sim）→ **V2b 目標分頁**（週回顧、選下週目標、季度目標、階段卡、`.ics`）。理由：範圍最大的一版拆小，降低中斷風險、更早看到變化 |
| D29 | 全面重做（redo-v1） | Cross 2026-11-03：「主要目標是一週四次健身房、每天早上伸展15分鐘、一個禮拜嘗試一個新的事物，套入遊戲化框架；UI 照主流習慣養成及健身 app；示範影片用 YouTube 點擊率最多相關性最高的 Shorts；給你所有授權」。三支柱改為 **健身房／晨間伸展／探索**（睡眠打卡退出主循環；舊欄位保留不顯示）；分頁今日／健身房／伸展／探索／進度；規則在 `data/game.json` v2；示範影片 `data/videos.json`（只連結不內嵌）；舊訓練／Boss／AFT／影格全部移除。§1、§6、§7、§8 中與此衝突的舊描述以本列為準 |
| D30 | 照片估熱量（原則 1、2、7 的唯一例外） | Cross 2026-11-20：「營養部份要支援照片算熱量。我不一定照建議吃」，選 A。營養可記實際吃的（照建議打勾／拍照估算／手動）。**只有「照片估熱量」這一項可以連線**：App 把縮圖送到同網域 `/api/meal`（Vercel 轉送到 Cloudflare Worker `daily-ten-meal`，Workers AI 免費額度，沒有金鑰、不產生費用），回傳只有品項與數字。照片不保存在任何地方（伺服器、state、快取都沒有）。離線、失敗或額度用完時退回手動輸入，其他功能離線照舊。前端仍不得含任何金鑰、不得直接呼叫 AI 服務。契約：`runs/photo-kcal/contract.md`；部署：`docs/DEPLOY.md` |
| D31 | 居家全身（自重＋彈力帶） | Cross 2026-11-30：「我在台灣時沒辦法去健身房。Daily ten 要新增全身的自重訓練。我有中等重量的彈力帶。一樣參照現在健身房的UiUX規格來做一個新的區塊」。健身房頁加「健身房｜居家」切換；居家全身課表在 `data/gym.json` 的 `templates.home`，操作與健身房課相同但不記重量。⚠️ 代理的假設（Cross 可推翻）：居家課算進健身房 4 次／週（`data/game.json` `habits.gym.homeCounts`）。契約：`runs/home-workout/contract.md` |
| D32 | 活力訓練（選用模組） | Cross 2026-12-05：「裡面為何沒有互動式介面 應該引導我進行學習及實際操作」「把訓練部分交付到另一個對話 我要融合進 daily ten repo」。把個人健康手冊 v3 的訓練部分做成選用模組：安全檢查、基線、今日任務、骨盆底肌計時器、有氧計時器、停－動引導、小測驗、進度圖。**預設關閉**，在設定頁開啟；入口卡可從今日頁隱藏。資料只在裝置（`state.v4.vitality`，選填欄位）。健康數字只來自手冊 v3，放 `data/vitality.json`。⚠️ 代理的假設（Cross 可推翻）：只給 XP，不算連續天數、Perfect Day、每週三環；阻力訓練由健身房 4 次／週涵蓋。文字是一般性參考，不是醫療建議（原則 6）。契約：`runs/vitality-training/contract.md` |
| D33 | 肩背加強＋小腿不用提踵機 | Cross 2026-12-09：「我要在不增加目前訓練時間長度的前提下，特別加強肩膀跟背部的肌肉增長」「要想辦法找出提踵之外的小腿訓練模式」「我的健身房沒有提踵機械」。肩、背分開算，兩個都要增加。上半身（A＝B）：平板臥推移出課表（改當上斜臥推的備用，舊紀錄照樣預填）、側平舉 2→3 組、新增反向飛鳥（後三角）2 組、滑輪下拉 2→3 組、二頭與三頭各 2→1 組 → 肩 2→5、背 4→5、胸 4→2、手臂 4→2（一週 2 堂：肩、背各 10 組）；腿日：提踵換成腿推機小腿推，換動作是 3 個不是提踵的做法（腳尖農夫走、脛前肌抬起、原地彈跳；後兩個只用體重，漸進建議不寫加 kg）；居家：伏地挺身 3→2、死蟲式 2→1、彈力帶開肩 2→3、彈力帶坐姿划船 3→4 → 肩 4→5、背 3→4（開肩和反向飛鳥同一種動作，都算肩）。預估時間公式在 `data/game.json` `estimate`（每組 40 秒＋休息＋每個動作 60 秒）：上半身 2630→2555 秒、腿日 2040 不變、居家 2640 不變；課表卡第二行顯示「約 N 分 · 肩 N 組 · 背 N 組」。⚠️ 代理的假設（Cross 可推翻）：時間以每一堂為上限；讓出的是胸和手臂（手臂不動也行，但要保留下拉與划船兩個複合動作就得把胸降到 1 組，或把滑輪下拉換成直臂下拉）；健身房有腿推機；居家也套用。示範：反向飛鳥、腿推機小腿推與 6 個小腿／後三角備用都是查證過的 Short（2026-12-09 返工，Cross：「youtube沒有開 完全不可以原諒」；`runs/demo-shorts/contract.md`），不用 YouTube 搜尋。契約：`runs/shoulder-back-calf/contract.md` |
| D34 | 腿日：小腿推換成保加利亞分腿蹲 | Cross 2026-12-11：「我要把小腿推換掉 其他更有效且普遍的腿部訓練」。腿日第 3 個動作從腿推機小腿推（D33）換成**保加利亞分腿蹲**（`bulgarian-split-squat`，複合，2–3 組 × 每邊 8–12 下，重量填兩個啞鈴合計），腿日不再練小腿。理由：課表已有深蹲，研究顯示深蹲對臀部的增肌不輸臀推、大腿長得更多（Plotkin 2023、Barbalho 2020），所以不選臀推；課表缺的是單腳、臀部拉長位置的動作；小腿本來就難長（Kinoshita 2023），弓箭步也會中度練到小腿（Escamilla 2025）。換動作：前弓箭步、行走弓箭步、啞鈴後跨弓箭步；腿前伸展的分腿蹲、前弓箭步備用搬過來，改補西斯深蹲、腳跟墊高高腳杯深蹲（同一堂不會做兩次弓箭步）。小腿推與 3 個小腿備用移出課表與備用表，影片登錄保留（舊課程卡照樣有示範）；舊的換動作對應自動失效。4 支新示範都是查證過的 Short。⚠️ 代理的假設（Cross 可推翻）：分腿蹲是複合動作、休息比較久，腿日預估 2040→2190 秒（約 34→37 分）；這次以「更有效」為先，不套 D33 的「每堂不變長」。要時間不變就拿掉內收肌器械（分腿蹲也練到內收大肌）。契約與依據：`runs/leg-split-squat/contract.md`、`runs/leg-split-squat/reports/evidence.md` |
| D35 | 骨盆底肌節奏遊戲 | Cross 2026-12-19：「做一個盆底肌運動的音樂遊戲 幫助我訓練盆底肌」，選「直接做進 Daily Ten」。活力訓練的骨盆底肌引導多一種跑法：「開始節奏遊戲」（主按鈕）；原本的計時改名「安靜計時（不用按）」，行為不變。玩法：音符軌往下掉，長條碰到線＝收緊並按住大按鈕，走完＝放鬆並鬆手；圓點＝快收，每下點 1 次。秒數與次數照舊來自 `pfSegments()`（`data/vitality.json` 沒有動）。音樂用 Web Audio 即時合成（沒有音檔、離線可用），跟著「提示音」開關。計分在 `js/game/rhythm.js`、音樂在 `js/ui/rhythm-audio.js`、參數在 `data/game.json` `habits.vitality.rhythm`。做完記 1 組（同一個欄位、XP 規則不變），另存當天最佳準確度 `state.v4.vitality.days[日期].pfBest`（選填）。⚠️ 代理的假設（Cross 可推翻）：手機量不到肌肉，按住＝自己回報「正在收」，分數只代表節奏、不影響組數與 XP；不蓋過 iPhone 靜音鍵；開始前有 4 秒預備拍。契約：`runs/pf-rhythm/contract.md` |

## 4. 目標架構
```
index.html            # 殼：markup + 載入 js/app.js（module）
css/tokens.css        # 設計 token
css/app.css
js/app.js             # 啟動、路由、畫面切換
js/state/             # store.js / migrate.js / schema.js / backup.js   ← data-guardian
js/game/              # engine.js（XP/等級/streak/成就/Perfect Day/階段/目標）, day.js  ← game-designer
js/habits/            # move.js / sleep.js / explore.js
js/ui/                # 各畫面元件、動畫、圖表（純 SVG）  ← ui-engineer
demos.js              # 既有動畫引擎（保留）
data/game.json        # XP、等級曲線、時段、階段條件、劑量規則
data/goals.json       # 每週目標建議池、季度目標預設
data/achievements.json
data/coach-candidates.json
data/coach-table.json # Jev 編譯產物
tools/jev/            # build-time 腳本（Node）；含 zh-tw-glossary.json
tools/sim/            # 90 天平衡模擬
tests/                # Playwright + fixtures（v1、v2、v3 state）
sw.js                 # 任何檔案變動 → CACHE 版號 +1，並更新預快取清單
vercel.json, .vercelignore  # D24 部署設定；只上線 App 檔（CI 檢查不會排除預快取的檔案）
```

## 5. State v3（localStorage key 不變：`daily-ten-state`）
M1 一次把 v3 欄位建好（空值），避免 M2 再升 v4。
- `habits.sleep.log[]`：`{date, lightsOut, wake, lightsOutEdited}`（ISO 含 offset）
- `habits.explore.items[]`：`{id, name, minimalAction, createdAt, status: "trying"|"project"|"dropped"}`
- `habits.explore.log[]`：`{date, itemId, interest(1–5)}`
- `goals`：`{identity, weekly:[{weekStart, goalId, target, result}], season:[{id, pillar, startDate, metric, target, status}]}`
- `phase`：`{current: "P1"|"P2"|"P3", startedAt, history:[]}`
- `game`：`{xp:{move,sleep,explore,total}, level, streaks:{train,life}, freezeTokens, achievements:{id:unlockedAt}, perfectDays[]}`
- `settings` 新增：`bedtime`, `wakeTime`, `windowMin`, `phoneDownMin`
- `meta.lastBackupAt`
- 遷移：既有 `xp` → `game.xp.move` 與 `total`（D12 雙寫）；既有 streak → `streaks.train`；`streaks.life` 由出席回推（只算 move）；`phase.current = "P1"`；`goals.identity` = 預設宣言。
- 冪等；失敗時原字串存 `daily-ten-state.bak-v2`，顯示可匯出錯誤卡，**不可白屏**。

## 6. 遊戲規格（初始值，全部在 `data/*.json`，由 sim 校準）
| 系統 | 規則 |
|---|---|
| 遊戲日 | 04:00 換日 |
| XP（每支柱上限 60） | 動：保底 30／主課表 50／加一輪 60。眠：起床在時段 30＋熄燈在時段 20＋睡滿 7h 10（D18 漸進）。探：完成 ≥10 分 40／≥25 分 60 |
| Perfect Day | **已解鎖**的支柱全完成 +30，觸發慶祝動畫 |
| 等級 | 下一級需 `200 + 50 × (level−1)` XP；三支柱各自等級 |
| Streak | `train`：有練就算；`life`：當日 ≥2 支柱完成；每連續 7 天得 1 張 Freeze，最多 2 張，自動使用 |
| 時段 | 預設就寢 23:00、起床 07:00，各 ±30 分；睡前 30 分放下手機（提示，不計分） |
| 穩定度 | 近 7 天起床時間標準差 → 0–100 |
| 階段 | P1→P2：近 14 天 ≥10 天起床在時段內；P2→P3：任一探索項目做過 ≥6 次且平均興趣分 ≥4（Cross 一鍵確認升級為學習專案） |
| 每週目標 | 週日結算；達成 +50 XP；下週目標從 `goals.json` 依狀態挑 3 個建議，1 次點擊選定 |
| 季度目標 | 12 週；預設：眠＝起床穩定度 ≥80 連續 4 週；動＝AFT 三項任一達自選目標；探＝試過 ≥4 項並選定 1 項學習專案；達成 +200 XP＋徽章 |
| 探索 | 每個項目有「兩分鐘版本」（例 DJ：練 1 個 transition）；第一個預設項目＝DJ |
| 成就 | ≥30 個，條件以資料描述（累積、連續、Perfect、Boss、PR、回歸、階段、目標、探索） |
| 回歸任務 | D19 |
| Boss Day | 沿用週日測驗＋週回顧卡 |
| 教練一句話 | `coach-table.json` 依狀態桶查表，同日固定（日期 hash） |

## 7. UI 設計系統：明亮、動態、資訊密度高
設計目標畫面：`docs/vnext-mockup/`（Cross 2026-10-02 看過的 v-next mockup）；與 §2 衝突時 §2 優先（例：系統字型取代 Google Fonts）。
- 預設亮色；暗色依系統。背景 `#FAFAF7`，卡片白底圓角 20px，柔和陰影。
- 主要按鈕用深墨 `#1B1D1A`＋白字；支柱色只用在環、圖表、色塊；支柱色文字用加深版（動 `#B8401F`、眠 `#5446D6`、探 `#00795B`）以符合 WCAG AA。
- **今日**：三環＋中央等級（未解鎖支柱顯示虛線環＋解鎖進度）；身分宣言；本週目標卡；一顆「下一步」主按鈕；教練一句；AFT 差距卡；條件卡（D6 降量）。
- **早安打卡**：1 次點擊完成眠；10 秒內可復原。
- **目標**：週回顧（戰績、時間預算、選下週目標）、季度目標、探索清單。
- **動態**：環形填充 600ms ease-out、XP 數字滾動、升級全螢幕卡、Perfect Day 彩帶（Canvas，≤1.5 秒）；`prefers-reduced-motion` 改淡入。
- **圖表**：熱力圖、14 天起床分布圖、睡眠時數長條、AFT 差距條。原生 SVG，不引入圖表庫。
- 字型：離線可用（系統字型或自帶字型），不依賴 Google Fonts。
- 觸控 ≥44px；文字對比 ≥ WCAG AA；訓練畫面字級沿用。
- 分頁：今日／訓練／目標／統計／成就；設定在今日右上角。

## 8. Milestones（每個一個 PR；D26 起為 V1–V5）
| V | 內容 | 完成條件 |
|---|---|---|
| M1 地基 ✅ | 指示檔進 repo；修正失效網址；ES module 拆分（行為零變更）；state v3（含 D15–D17 欄位）＋遷移；備份／匯入驗證／提醒；設計 token；Playwright＋CI；用語表檢查 | 已交付（PR #8） |
| V1 外觀＋三環＋早安打卡 ✅ | 亮色外觀；分頁今日／訓練／統計＋右上設定；今日三環（動、眠；探鎖定＋解鎖進度）、中央遊戲等級、「下一步」主按鈕；早安打卡（D17、D18、10 秒復原）；engine 第一刀（04:00 遊戲日、XP 由紀錄推導、等級、P1→P2 條件、探索閘門）；現有功能全部搬進新分頁 | 已交付（PR #12） |
| V2a 遊戲核心（D28）✅ | Perfect Day＋慶祝、升級卡、Freeze、D6 降量卡（一鍵恢復）、D19 回歸任務；90 天 sim（三人設） | 已交付（PR #14） |
| V2b 目標分頁（D28） | 目標分頁（週回顧、選下週目標、季度目標、階段卡）、`.ics` 就寢提醒＋iOS 設定說明；sim 加入目標 XP 重跑 | engine 單元測試覆蓋目標規則；e2e：週結算、選目標、季度進度 |
| V3 統計＋成就 | 統計圖表（起床分布、睡眠時數、三支柱熱力圖、KPI）、成就分頁（≥30 個，條件資料化） | 圖表純 SVG；成就條件全在 `data/achievements.json` |
| V4 探索（原 M2b） | 探支柱、探索清單、興趣分、學習專案升級、時間預算（先補探索分鐘數規格） | P2/P3 轉換的 e2e 測試通過 |
| V5 收尾（原 M3 其餘） | 暗色（依系統）、教練一句（`coach-table.json`）、文案合規、訓練畫面新風格、離線字型定案 | Lighthouse PWA 通過；文案合規 0 違規；Cross 真機清單 |

## 9. Definition of Done（每個 PR）
1. `npm test`（Playwright：首頁、訓練流程、遷移、離線重開、匯入壞檔不白屏）全綠。
2. `sw.js` CACHE 已 +1，新檔案在預快取清單內。
3. 新／改動作已同步 `demos.js` 的 `MAP`/`def` 與 `js/ui/content.js` 的 `VIDEOS`（訓練分頁 › 動作庫）。
4. `PROJECT_STATE.md` 更新決策與踩坑；README 網址正確。
5. UI 字串通過 §11 用語表檢查。
6. qa-checker 回傳 PASS（附證據）。
7. PR 描述附「Cross iPhone 真機清單」（只列機器驗不了的項目，逐條可勾）。

## 10. 已知坑
- 網址：正式網址 `daily-ten-app.vercel.app`（D24）；`cc4wang-ui.github.io/daily-ten/` 只剩搬家卡；更早的 `crosswang-collab.github.io` 已失效。
- 不同網址的 localStorage 不互通，iPhone 主畫面 App 與 Safari 的儲存也分開 → 換網址只能靠備份檔搬資料，而且要在主畫面 App 裡匯入。
- iOS Safari：TTS 需使用者手勢觸發；wake lock 要做 fallback；PWA 無背景執行。
- 匯入會覆蓋 → 必須先預覽差異並二次確認。
- 跨時區：時間存 ISO 含 offset，遊戲日以當地時間計。
- 舊版 SW 快取的 App 會把 `version` 改回 2（D12）。
- 開發環境連不到需要的網站（2026-12-09，例：YouTube 查示範 Short）：代理自己申請開網路（`get_environment` → `update_environment`／`create_environment`），不把示範降級成搜尋連結，也不把「要不要開」丟給 Cross（Cross 2026-12-09：「代理自己開網路沒問題」）。
- CDN 新舊混合（2026-12-05）：部署後約 10 分鐘內 CDN 可能還回舊檔。`sw.js` 預快取一律用 `?v=<版號>` 抓檔，不可改回 `cache.addAll`。上線驗收不能只看 `sw.js` 的版號：要從上一版升級一次，並確認新功能的畫面元素存在。

## 11. 台灣繁中用語表（`tools/jev/zh-tw-glossary.json` 為機器可讀版）
| 不用 | 改用 |
|---|---|
| 窗口（時間） | 時段 |
| 時長 | 時數／時間 |
| 散點 | 分布圖 |
| 數據（分頁、標題） | 統計／紀錄 |
| 斷線（非網路情境） | 中斷 |
| 設置 | 設定 |
| 撤銷／撤回 | 復原 |
| 俯臥撐 | 伏地挺身 |
| 視頻 | 影片 |
| 信息 | 訊息 |
| N 連（例：7 連） | 連續 N 天 |
| 收下 | 領取 |
| 錨點（使用者畫面） | 小習慣（程式內部可用 anchor） |
保留：打卡、保底版、熄燈、復原。品牌名詞保留英文（Perfect Day、Boss Day）；數值概念用中文（streak → 連續天數）。
