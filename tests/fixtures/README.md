# State fixtures（擁有者：data-guardian）

qa-checker 依這份寫 e2e。所有預期值都已由 `tests/state.*.spec.js` 驗證（單元測試裡的 `EXPECTED` 表與本檔相同）。

- 格式來源：v1 = `addc5be:index.html`、v2 = `ec87e03:index.html`。`v2-real`／`v3`／`v3-reverted-to-v2` 是**重播真實 App 的 `recordSession`／`logMetric`／Boss 流程**產生的，所以 `xp`、`streak` 與 `sessions` 完全一致（xp = sessions.xp 加總；streak = 連續出席天數）。
- 檔案是靜態資料，不要重新產生；schema 改版時另加新 fixture。
- 載入方式：把檔案**原文**寫進 `localStorage['daily-ten-state']`（例如 `page.addInitScript`）後開 App。
- 「現在」：單元測試用 `2026-10-02T15:30:00+09:00`（Asia/Tokyo）。v1／v2 遷移時新建的 DJ 探索項目 `createdAt` = 載入當下時間，其餘結果與時間無關。

## 1. 載入（`loadState()`）與遷移結果

`game.xp.sleep`、`game.xp.explore` 一律為 0；`game.xp.total = move + sleep + explore`；`game.streaks.train` 與 `streak` 相同。
畫面欄位：首頁 `#h-streak` = streak.current、`#h-best` = streak.best、`#h-xp` = xp、`#h-level` = `L` + level。

| Fixture | 用途 | status | level | xp | streak current / best / lastDate | game.xp.move / total | game.streaks.life current / best / lastDate |
|---|---|---|---|---|---|---|---|
| `v1-minimal.json` | v1 最小：無 body／profile／band，prs 只有 hrp／plank／run2mi，3 筆 session（含 1 天中斷） | `migrated` | 2 | 35 | 1 / 2 / 2026-08-05 | 35 / 35 | 1 / 2 / 2026-08-05 |
| `v2-real.json` | v2 真實：32 筆 session（full 16、cycle 5、boss 5、rest 3、minimal 2、rain 1；含同日保底→完整版升級）、六種 PR 共 11 筆、body 30 筆（含睡眠誤填 30）、`settings.band:false`、`beep:false`、level 3 | `migrated` | 3 | 361 | 9 / 11 / 2026-09-28 | 361 / 361 | 9 / 11 / 2026-09-28 |
| `v2-missing-fields.json` | v2 缺欄位：缺 level、xp、streak.best、body、profile、prs 的 pushup／pike／sideplank、settings.beep／band | `migrated`（缺少的欄位補預設值不算修補） | 2 | 60（由 sessions 加總） | 3 / 3 / 2026-09-20（best 由 sessions 推導） | 60 / 60 | 3 / 3 / 2026-09-20 |
| `v2-wrong-types.json` | v2 型別錯：`"3"`、`"120"`、`"4"` 等字串數字、非陣列的桶、形狀錯的陣列項目、`profile:"none"`、`settings` 字串布林 | `repaired`（`error.backupKey = daily-ten-state.bak-v2`） | 3 | 120 | 4 / 6 / 2026-09-20 | 120 / 120 | 4 / 4 / 2026-09-20 |
| `empty-arrays.json` | v2 全空（v2 的 DEFAULT_STATE 存檔） | `migrated` | 2 | 0 | 0 / 0 / null | 0 / 0 | 0 / 0 / null |
| `v3.json` | M1 寫出的 v3（v2-real 遷移後又練 3 天；`meta.lastBackupAt = 2026-09-30T21:15:00+09:00`；DJ `createdAt = 2026-09-28T07:30:00+09:00`） | `ok`（遷移是 no-op，內容不變） | 3 | 396 | 12 / 12 / 2026-10-01 | 396 / 396 | 12 / 12 / 2026-10-01 |
| `v3-reverted-to-v2.json` | D12：v3 被舊版 App 改回 `version:2`，舊版又記了 2026-10-02 一次 full；legacy xp／streak 前進，game 沒動（檔內 `game.xp.move = 396`） | `migrated` | 3 | 406 | 13 / 13 / 2026-10-02 | **406 / 406**（不是 396＋406＝802，也不是 396） | 13 / 13 / 2026-10-02 |
| `corrupt-state.txt` | 截斷的 v2 JSON（非 JSON） | `recovered`，`error.code = parse`，`backupKey = daily-ten-state.bak-v2` | 2 | 0 | 0 / 0 / null（改用空白資料） | 0 / 0 | 0 / 0 / null |

`v2-wrong-types.json` 修補後：sessions 剩 6 筆（丟掉字串項目、日期 `2026/09/16`、缺 type 的各 1 筆；`"10"`→10、`null`→0）、`prs.hrp` 2 筆（`"12"`→12，丟掉缺 date 的）、`prs.run2mi`／`prs.pushup` → `[]`、`body.weight` 1 筆、`body.rhr` → `[]`、`body.sleep[0].v` `"7.5"`→7.5、`profile` → `{heightCm:null, age:null}`、`settings` → `{voice:false, beep:true, band:true, …}`。共 20 筆 issue。

### 載入的共同規則
- 主 key **不會**被 `loadState` 覆寫（任何 status）；遷移結果在下次 `saveState()` 才寫入。
- `repaired`／`recovered`：原始字串先存到 `daily-ten-state.bak-v{N}`（N = 原資料的 version；壞 JSON 從字串找 `"version": N`；辨識不出用 2）。該 key 已有**不同**內容 → `daily-ten-state.bak-v{N}-{YYYYMMDDHHmmss}`（同一秒再衝突加 `-2`）；已有**相同**內容（含先前另開的 key）就沿用——重複開 App 不會一直複製。
- 另存失敗（容量不足）：`backupKey = 'daily-ten-state'`（原字串仍在主 key），訊息改為「…原始資料另存失敗，請先下載保存再繼續記錄。」
- 訊息：`repaired` =「部分資料格式異常，已自動修復。原始資料已另存，可下載保存。」；`recovered` =「讀取資料時發生問題，已改用空白資料。原始資料已另存，可下載保存。」
- 其他 recovered：JSON 合法但不是物件（`null`、`[]`、`"字串"`、`42`）→ `error.code = migrate`。`version` 大於 3 → `repaired`（存到 `bak-v4`）。

### B1 早安打卡 fixture（V1）
v3 欄位形狀不變（沒有升版）：`habits.sleep.log[]` 每筆 `{date, lightsOut, wake, lightsOutEdited}`，選填 `wakeEdited`（boolean）與 `target:{bedtime, wakeTime, windowMin}`（打卡當下的目標）；`sessions[].plus`（boolean，加一輪）。`loadState()` 在 `phase.startedAt` 缺少時以載入時間補上（只改記憶體，下次存檔才寫入，已有值不覆寫）。

| Fixture | 內容 | 載入結果 |
|---|---|---|
| `v3-checkin.json` | 從 `v3.json` 接續 10-02～10-04 三天打卡（每筆都有 `target`；10-03 晚上就寢目標改成 23:30，所以前兩筆 23:00、第三筆 23:30，`settings.bedtime` 也是 23:30；10-04 起床往前改成 06:45，`wakeEdited: true`）；10-02 的訓練有 `plus: true`；`startedAt` 2026-10-02T06:50:10+09:00。內容逐字等於重播 B1 寫入流程的結果 | `ok`（遷移不改內容）；xp 411，streak 14 / 14 |
| `v3-checkin-reverted-to-v2.json` | D12：上一個檔案被舊版 App 改回 `version:2`，舊版又做一次保底 | `migrated`；xp 414，`game.xp.move` 414（不是 411＋414）；3 筆打卡與 `plus` 都保留 |
| `v3-bad-sleep.json` | 11 筆壞掉的睡眠項目＋`startedAt: "yesterday"` | `repaired`（存到 `bak-v3`）：修補 9 處、留下 6 筆（10-02、10-04、10-05、10-02、10-10、10-11）；匯入回 9 筆錯誤 |

e2e 可用的時間點：2026-10-04T07:30+09:00（今天已打卡）、2026-10-05T06:50+09:00（今天還沒打卡）。

### V2a 遊戲核心 fixture
v3 欄位形狀不變（沒有升版）；`game` 新增選填 `seen:{level, perfectDay}`、`deload:{restoredOn}`；舊資料沒有就維持沒有（舊 fixture 結果不變、開 App 不寫入）。

| Fixture | 內容 | 載入結果 |
|---|---|---|
| `v3-v2a.json` | 從 `v3-checkin.json` 接續 V2a 第一次開啟的 10-05：06:40 開 App → `ensureSeenInitialized(7,'2026-10-05')`（只改記憶體）→ 06:41 早安打卡（熄燈改 01:45、起床 06:41:20：睡不到 6 小時＋熄燈晚於時段 90 分以上 → D6 降量）→ `setDeloadRestored('2026-10-05')` → 晚上主課表 full → `markPerfectDaySeen('2026-10-05')`；當天沒升級。逐字等於重播寫入流程的結果 | `ok`（遷移是 no-op）；`game.seen={level:7, perfectDay:'2026-10-05'}`、`game.deload={restoredOn:'2026-10-05'}`；xp 421、streak 1 / 14 / 2026-10-05；打卡 4 筆 |
| `v3-v2a-reverted-to-v2.json` | D12：上一個檔案被舊版 App 改回 `version:2`，舊版又在 10-06 做一次保底 | `migrated`；seen／deload 原樣（不重設、不補發）；xp 424、`game.xp.move` 424（不是 421＋424）；streak 2 / 14 / 2026-10-06；打卡 4 筆不重複 |
| `v3-v2a-bad-fields.json` | 手改壞新欄位：`seen.level:"7"`、`seen.perfectDay:"2026/10/05"`、`deload:"2026-10-05"` | `repaired`（原字串存 `bak-v3`）：修補 3 處（level coerced → 7、perfectDay → null、deload → `{restoredOn:null}`），其他資料與 `v3-v2a.json` 相同 |

匯入：`v3-v2a-bad-fields.json` ✗（`invalid_type` `game.seen.level`、`out_of_range` `game.seen.perfectDay`、`invalid_type` `game.deload`）；`v3-v2a.json`、`v3-v2a-reverted-to-v2.json` ✓（seen／deload 原樣）。
e2e 時間點：2026-10-05T20:00+09:00（已恢復、已慶祝、無升級卡）；2026-10-06T06:50+09:00（restoredOn 是昨天 → 未恢復；今天的 Perfect Day 可慶祝一次）。等級以 engine 計算為準。

## 2. 匯入（`parseImport(text)`）

壞檔一律 `{ok:false, errors:[{code, path, message}]}`（最多 10 筆），**`getState()` 與 localStorage 都不變**。

| 檔案 | 結果 | errors（code：path） |
|---|---|---|
| `import-bad-not-json.txt` | ✗ | `not_json`：`''` |
| `import-bad-missing-fields.json` | ✗ | `missing_field`：`streak`、`sessions` |
| `import-bad-wrong-types.json` | ✗ | `invalid_type`：`xp`、`sessions`、`prs.hrp[0].date`、`settings.voice` |
| `import-bad-oversized.json`（超大值） | ✗ | `out_of_range`：`level`、`xp`、`streak.current`、`streak.best`、`prs.hrp[0].reps`、`body.weight[0].v` |
| `corrupt-state.txt` | ✗ | `not_json` |
| 任何 > 5,000,000 字元的文字（測試時現場產生，不放檔案） | ✗ | `too_large` |
| `v2-missing-fields.json` | ✗ | `invalid_type`：`streak.best`（匯入是嚴格驗證，不修補） |
| `v2-wrong-types.json` | ✗ | 20 筆（19 `invalid_type`＋1 `out_of_range`），回傳前 10 筆 |
| `v1-minimal.json`、`v2-real.json`、`empty-arrays.json`、`v3.json`、`v3-reverted-to-v2.json` | ✓ | `incoming` 為 v3（數值同第 1 節） |

訊息範例：「缺少必要欄位：連續天數（streak）」「XP（xp）應為數字」「XP（xp）數值超出合理範圍（應介於 0–10,000,000）」「檔案不是有效的 JSON 格式，可能已損壞或不是 Daily Ten 的備份檔」。

### 好檔的差異摘要（目前 = `v3.json`，匯入 `v2-real.json`）
`summary.rows`（依序；`current` → `incoming`）：版本 `v3` → `v2 → v3`、課表強度 `L3` → `L3`、最後訓練日 `2026-10-01` → `2026-09-28`、訓練紀錄筆數 `35 筆` → `32 筆`、PR 筆數 `11 筆` → `11 筆`、身體指標筆數 `31 筆` → `30 筆`、睡眠紀錄筆數 `0 筆` → `0 筆`、最後備份 `2026-09-30 21:15` → `從未備份`。V1 起不顯示 XP 與連續天數：這兩個值改由 engine 從紀錄推導，legacy 欄位只為舊版 App 保留（D12），顯示出來會和畫面上的數字不一致。

`summary.warnings`：
1. 訓練紀錄會從 35 筆變成 32 筆
2. 身體指標紀錄會從 31 筆變成 30 筆
3. 匯入檔的最後訓練日（2026-09-28）比目前（2026-10-01）舊

反過來（目前 = `v2-real.json`，匯入 `v3.json`）→ `warnings = []`。確認後 `applyImport(incoming)` 才覆蓋並儲存（覆蓋前的資料存到 `daily-ten-state.pre-import`）。

## 3. 備份與提醒（注入時鐘）

- `downloadBackup({now})`：檔名 `daily-ten-backup-YYYY-MM-DD.json`（本地日期）；檔案內容 = 儲存後的 state（`meta.lastBackupAt = isoLocal(now)`，其餘欄位與下載前相同，game 已同步）。分享被取消 → `{ok:false, reason:'cancelled'}`，不寫入。
- `needsBackupReminder(state, now)`（> 7 天才提醒；剛好 7 天不提醒）：

| 載入的 fixture | 2026-10-02 15:30 | 何時開始提醒 |
|---|---|---|
| `v1-minimal`、`v2-real`、`v2-missing-fields`、`v2-wrong-types`（從未備份、有資料） | `true` | 立刻 |
| `v3`、`v3-reverted-to-v2`（lastBackupAt 2026-09-30T21:15:00+09:00） | `false` | 2026-10-07T21:15:00+09:00 仍是 `false`；再過 1 ms 起 `true` |
| `empty-arrays`、`corrupt-state`（沒有任何紀錄） | `false` | 不提醒 |

- `recovered` 後的錯誤卡：`downloadRawBackup(error.backupKey)` 下載 `daily-ten-raw-YYYY-MM-DD.txt`，內容 = 原始字串（`corrupt-state.txt` 原文）。

## 4. 其他檔案
- `harness.html`：`tests/state.browser.spec.js` 用的同源空白頁（在頁面內 `import('/js/state/*.js')`），不是 App 畫面，也不是 fixture。
- `v4-no-nutrition.json`：`v3.json` 加上營養工具卡（2026-11-19）之前的 `state.v4`（沒有 `nutrition` 欄，也沒有 2026-12-05 的 `vitality` 欄，見第 6 節；伸展 2 筆、健身房日 一三五六、提示音關）。預期：開啟正常、沒有錯誤卡、`v4.nutrition = { meals: {}, weights: [], entries: {} }`（2026-11-20 起多 `entries`，只補在記憶體、不寫入）、原有 v4 欄位不變（`tests/e2e/nutrition.spec.js`、`tests/nutrition.test.mjs`、`tests/state.v4.spec.js`）。

## 5. 實際吃的（`v4.nutrition.entries`，D30，2026-11-20）

契約：`runs/photo-kcal/contract.md`〈State〉。容器版本不升（仍是 v3，`v4.version` 仍是 1）；容器的載入、備份、匯入都不認得 `state.v4`，原樣保留，清理在讀取時由 `parseNutrition` 做。三個檔案都是 `v4-no-nutrition.json` 加上 `v4.nutrition`，內容全是假資料；預期值由 `tests/state.v4.spec.js` 驗證。

`Entry = { id, at（含 offset 的 ISO｜null）, slot（餐 id｜null）, name（1–40 字）, kcal（整數 1–5000）, proteinG／fatG（整數 0–500｜null）, carbG（整數 0–1000｜null）, source（'photo'｜'manual'） }`，每天最多 20 筆。state 只存文字與數字，不存照片。

| Fixture | 內容 | 預期 |
|---|---|---|
| `v4-entries.json` | 好資料。打勾：11-19 早餐＋晚餐、11-20 早餐；體重 2 筆；entries：11-19 午餐「雞肉沙拉碗」405（photo）；11-20 午餐「牛肉麵」650（photo）、其他「拿鐵」180（manual，三大營養素 null）、晚餐「便當（排骨）」820（manual） | 載入 `ok`、不寫入；`parseV4(state).nutrition` 與檔案內容完全相同；備份 → 匯入 → 套用後 entries 原樣 |
| `v4-entries-bad.json` | 壞資料。11-20 有 13 個項目（字串、null、沒有 id、名稱全空白、kcal 0／5001／`"500"`／缺少、小數、營養素超出範圍、`at: "yesterday"`、`slot: 7`、`source: "camera"`、多出的 `image`／`photo` 欄、id 重複、名稱 50 字）；11-21 空陣列；11-22 不是陣列；`2026-02-30`、`20261120` 不是日期；11-23 有 25 筆；11-24 kcal 5000 | 載入 `ok`（不出錯卡）、不寫入；讀取後剩三天：11-20 留 4 筆（`g1` kcal 499.6 → 500、蛋白質 30.4 → 30、脂肪 501 與碳水 −1 → null；`g2` `at`／`slot` → null、蛋白質 `"20"` → null、source → manual、沒有圖片欄；`g3` 名稱截到 40 字；`g4` 只有必要欄位）、11-23 留前 20 筆、11-24 留 1 筆；打勾（早餐、午餐）不被 parse 改動 |
| `v4-entries-wrong-type.json` | `entries` 是陣列（型別錯）；打勾 1 筆、體重 1 筆 | 載入 `ok`；`entries` 讀成 `{}`，打勾與體重照常；`addEntry` 會在記憶體把它換成物件後寫入 |

寫入規則（`js/state/v4.js`，只改記憶體，呼叫端 `saveState`）：
- `addEntry(v4, { date, slot, name, kcal, proteinG, fatG, carbG, source, now })` → 回傳 id（`e-{時間 base36}-{序號}`，同一天不重複）。日期不對、名稱去空白後是空的、kcal 四捨五入後不在 1–5000、當天已有 20 筆 → 回 `null`，什麼都不寫。數字四捨五入；營養素不是數字或超出範圍 → `null`；名稱超過 40 字截斷。`slot` 有值時把該餐在 `meals[date]` 的打勾拿掉。
- `removeEntry(v4, date, id)` → 回傳是否刪到；當天刪光就拿掉日期；不會把打勾加回去。
- 舊資料（沒有 `nutrition` 或沒有 `entries`）：`ensureV4` 只在記憶體補 `entries: {}`，`created` 是 `false`，開 App 不寫入。
- 匯入：這三個檔案 `parseImport` 都回 `ok: true`（容器不驗 `v4`）；差異摘要目前沒有營養的列。


## 6. 活力訓練（`v4.vitality`，2026-12-05）

契約：`runs/vitality-training/contract.md`〈介面 → state.v4.vitality〉。容器版本不升（仍是 v3，`v4.version` 仍是 1）；容器的載入、備份、匯入都不認得 `state.v4`，原樣保留，清理在讀取時由 `parseVitality` 做。兩個檔案都是 `v4-entries.json` 加上 `v4.vitality`，內容全是假資料（不是任何人的真實數值）；預期值由 `tests/state.vitality.spec.js` 驗證。

預設值（模組關閉）：`{ enabled: false, showOnHome: true, showSs: true, safety: null, baseline: null, measures: [], days: {}, ss: { stage: 1, sessions: [] }, quiz: {} }`。
沒有 `vitality` 的舊資料（`v4-no-nutrition.json`、`v4-entries*.json`）：`ensureV4` 只在記憶體補上面的預設值，`created` 是 `false`，開 App 不寫入，其他 v4 欄位不變。⚠️ 所以「開啟後的 v4 與檔案相同」這類比對要先拿掉 `vitality`（與 `nutrition` 相同）。

| Fixture | 內容 | 預期 |
|---|---|---|
| `v4-vitality.json` | 好資料。模組開啟、`showSs: false`；安全檢查通過（`pelvicFlag: false`）；基線 40 歲、開始日 12-01；量測 3 筆（12-01 四欄都有、12-08 與 12-15 各有 null 欄）；`days` 4 天（含只有骨盆底肌、只有有氧、上限值 `pf: 10`／`aerobicMin: 300`／種類 null）；停－動 `stage: 2`、3 筆（含 `stops: 0, seconds: 0`）；小測驗 `ch1` 3/3、`ch2` 1/3 | 載入 `ok`、不寫入；`parseV4(state).vitality` 與檔案內容完全相同；`ensureV4` 不改任何東西；備份 → 匯入 → 套用 → 重新載入後 vitality 逐欄相同 |
| `v4-vitality-bad.json` | 壞資料。`enabled: "yes"`、`showOnHome: 0`、多出的 `note` 欄；`safety.passedAt: "yesterday"`；`baseline.age: 17`；量測 10 個項目（字串、null、陣列、`2026-02-30`、沒有日期、同一天兩筆、全部超出範圍、字串數字、小數秒數、多出的 `photo` 欄、`at: "bad"`、缺欄位）；`days` 12 天（超出範圍、全 0、字串、陣列、小數、負數、不是日期的 key、0 分鐘卻有種類、不認得的種類、缺欄位）；停－動 `stage: 6`、15 個項目（null、字串、沒有 id、id 重複、id 不是字串、空 id、各欄超出範圍、小數、字串數字、不存在的日期、`at: "bad"`）；小測驗 8 章（答對數大於題數、字串、小數、題數 0、空的章 id、null） | 載入 `ok`（不出錯卡）、不寫入；讀取後：`enabled: false`、`showOnHome: true`、`showSs: false`、`safety: null`、`baseline: null`；量測剩 3 筆（11-24 `ehs 1, ejSec 7200`；12-08 取最後一筆 `ehs 4, ejSec null, waistCm 40, weightKg 400`；12-15 `ehs null, ejSec null, waistCm 200, weightKg 20, at null`）；`days` 剩 5 天（12-01 `3／30／steady`、12-04 `0／40／null`、12-05 `10／0／null`、12-09 `0／300／interval`、12-11 `0／20／null`）；停－動 `stage: 1`、剩 `s1`（第一筆）、`s6`（`at: null`）、`s8`；小測驗剩 `ch1` 3/3、`ch4` 0/3（`at: null`）；多餘欄位不帶出 |

讀取規則（`parseVitality`，範圍＝`VITALITY_LIMITS`，整數欄位不四捨五入）：
- `enabled` 只有 `true` 才算開；`showOnHome`／`showSs` 只有 `false` 才算關。
- `safety`：`passedAt` 不是含 offset 的 ISO 或 `pelvicFlag` 不是布林 → `null`（重做安全檢查，不猜）。`baseline`：`age` 不是 18–99 的整數或 `startDate` 不是真實日期 → 整個 `null`。
- `measures`：日期不對 → 丟掉；`ehs` 1–4 整數、`ejSec` 1–7200 整數、`waistCm` 40–200、`weightKg` 20–400，不合格的欄 → `null`；四欄都是 `null` → 丟掉；同一天取最後一筆合格的；依日期排序。
- `days`：`pf` 0–10 整數、`aerobicMin` 0–300 整數，不合格 → 0；0 分鐘 → 種類 `null`；三欄都是 0／`null` → 不帶出。
- `ss`：`stage` 不是 1–5 → 1；每筆要有 id（1–80 字）、真實日期、`stage` 1–5、`stops` 0–50、`seconds` 0–7200（都是整數），任一欄不合格 → 整筆丟掉（`at` 不合格 → `null`）；id 重複只留第一筆；最多帶出最後 2000 筆。
- `quiz`：章 id 1–40 字；`total` ≥ 1、0 ≤ `correct` ≤ `total` 的整數才留。

寫入規則（`js/state/v4.js`，只改記憶體，呼叫端 `saveState`；不合格的輸入不寫、state 逐字不變）：
- `setVitalityFlags(v4, { enabled?, showOnHome?, showSs? })` → boolean。只收布林；有一個不是布林就全部不寫。
- `setVitalitySafety(v4, { passed, pelvicFlag, now })` → boolean。`passed: false` → `safety = null`；`passed: true` 時 `pelvicFlag` 必須是布林。
- `setVitalityBaseline(v4, { age, startDate })` → boolean。
- `upsertVitalityMeasure(v4, { date, ehs, ejSec, waistCm, weightKg, now })` → 寫入的那筆（副本）｜`null`。沒給的欄存 `null`；整筆覆蓋（不合併）；有給但不合格、或四欄都是 `null` → 不寫。
- `removeVitalityMeasure(v4, date)` → boolean（是否刪到）。
- `setVitalityPf(v4, date, n)` → boolean。`n` 是當天組數（0–10）；0 且沒有有氧 → 拿掉日期。
- `setVitalityAerobic(v4, date, { minutes, kind })` → boolean。`minutes: 0` → 清掉；`kind` 是 `'steady'`｜`'interval'`｜沒給（`null`）。
- `addVitalitySs(v4, { date, stage, stops, seconds, now })` → id（`ss-{now 的毫秒 base36}-{序號}`，同樣的輸入得到同樣的 id）｜`null`。不改 `ss.stage`。
- `removeVitalitySs(v4, id)` → boolean。`setVitalitySsStage(v4, n)` → boolean。
- `setVitalityQuiz(v4, chapterId, { correct, total, now })` → boolean。每章一筆、重考覆蓋；已有全對紀錄時不被之後的結果蓋掉（保留第一次全對與它的時間）。
- 匯入：兩個檔案 `parseImport` 都回 `ok: true`（容器不驗 `v4`）；差異摘要目前沒有活力訓練的列。
