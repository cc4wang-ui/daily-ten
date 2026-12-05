# 目標契約｜vitality-training（2026-12-05，凍結）

代號：daily-ten#S11｜分支 `claude/keen-maxwell-8amjtu`（交接檔寫 `vitality-training`；這個 session 只能推這個分支）

Cross 原話：`裡面為何沒有互動式介面 應該引導我進行學習及實際操作`；`把訓練部分交付到另一個對話 我要融合進 daily ten repo`

Cross 的猜測：⚠️ 這次沒有（交接檔寫「規格已定好，不用再問 Cross」）。

目標：Cross 在 Daily Ten 裡，每天被引導完成有氧、阻力、骨盆底肌、停－動訓練，並看到自己的進度。

成功指標：有互動介面；引導學習（小測驗）；引導實際操作（計時器、今日任務）；看得到進度；在 Daily Ten repo 裡。

唯一數字來源：cross-vault `Attachments/male-vitality/S05/content.py`（v3）。健康相關的秒數、次數、週次、百分比、門檻，不得出現來源以外的數字。遊戲數字（XP）不在此限，放 `data/game.json`。

## STOP 條件
1. **入口與隱私**：模組預設關閉。設定頁 1 次點擊開啟。開啟後今日頁有入口卡。設定可把入口卡從今日頁隱藏；可把停－動練習從模組的今日清單隱藏。關閉後紀錄保留。
2. **安全檢查**：第一次進模組先過安全檢查。勾到胸痛、心臟病史、硝酸鹽類藥物 → 顯示先就醫，不解鎖。勾到骨盆痛、排尿困難 → 顯示先找骨盆底物理治療師，骨盆底肌與停－動不解鎖。全部沒有 → 解鎖。可重做。
3. **基線**：輸入年齡 → 顯示 220−年齡與 55%、70%、79% 心率。設開始日期。可記 EHS（1–4，自己的話描述）、射精時間、腰圍、體重。沒有 IIEF-5 題目。
4. **今日任務**：依開始日期算週次（第 0 週只量現況）。清單照 v3 `plan`、`aero`、`pf12` 表。每項 1 次點擊可勾。完成給 XP，進既有等級。
5. **骨盆底肌計時器**：依週次帶入 v3 `pf12` 的收／放秒數與次數；慢收後接快收；收放圓圈動畫（只動 transform／opacity，尊重減少動態）；口令含吐氣時收、臀腿腹不出力；姿勢提示；可暫停、離開；做完記 1 組。
6. **有氧計時器**：間歇課 5＋5×(4＋2)＋5＝40 分；一般課依週次的分鐘數。每段顯示目標心率（由年齡算）與談話測試提示。做完記分鐘數。倒數用 deadline 換算（同伸展引導）。
7. **停－動引導**：選階段 1–5；按「停」開始 30 秒倒數並計次；記總時長；最近一次連續達 10 分鐘 → 提示可進下一階段，並標「單一研究，證據低」。沒有 1–10 興奮度分數。
8. **阻力**：不另做計時器。顯示 v3 `resist` 表的當週處方，並說明由健身房 4 次／週涵蓋（第 5 週起每週 2 天）。
9. **小測驗**：6 章 × 3 題。答完顯示正解與 v3 的證據等級。
10. **進度圖**：每週 EHS、射精時間、腰圍、完成率。純 SVG。放在模組內，不放進度分頁。
11. **手冊連結**：每個區塊有「為什麼」連結到手冊（`https://claude.ai/artifact/M6iLW8jmZ1PZygCB6X7EQP`），並寫對應章名。
12. **降敏感**：只顯示「找泌尿科」路徑。沒有市售產品操作。
13. **資料**：新欄位 `state.v4.vitality`（選填；舊資料沒有 → 補空值，容器版本不升）。舊 state fixture 全部照舊通過。備份匯出再匯入後 vitality 資料一致。壞資料不白屏。
14. **既有行為不變**：連續天數、Perfect Day、三環、每週目標的計算結果，與沒有 vitality 資料時相同。離線可用。前端沒有 AI 呼叫。
15. **檢查全過**：`npm test`、`npm run test:unit`、`npm run lint`、`check:repo`、`check:glossary`；`sw.js` CACHE +1，新檔進預快取。
16. **文字**：中文每句 ≤30 字；不是診斷語氣；用語表 0 新違規；用 v3 `TERMS` 的用詞。

失敗定義：出現來源以外的健康數字；舊資料壞掉；模組沒開啟卻出現在今日頁。

等級：L（碰 state）。把關：獨立 qa-checker。預算：預估 ~600k token，上限 ~900k。

保留事項：無新增。合併依 D22（QA PASS＋CI 綠）。⚠️ repo 是公開的：模組內容會公開可見，所以預設關閉、命名用「活力訓練」。

授權範圍：`cc4wang-ui/daily-ten` 分支 `claude/keen-maxwell-8amjtu`、PR、合併（D22）；`cc4wang-ui/cross-vault` 寫步驟總表、交接、成績單。

前例：`runs/home-workout/contract.md`（選填欄位＋fillMissing 的做法）；`runs/photo-kcal/contract.md`。

路由：派工鏈｜領域：個人生活／Daily Ten｜skill：daily-ten-dev（data-guardian、game-designer、ui-engineer、qa-checker）。

## ⚠️ 假設（預設值，Cross 可推翻）
- 畫面名稱「活力訓練」。入口在今日頁的卡片，不加第六個分頁。
- vitality 只給 XP。不算連續天數、Perfect Day、每週三環（不改既有成功指標的意思）。
- XP：骨盆底肌當日組數達標 20、有氧一次 30、停－動一次 20、每週量測 10、小測驗每章第一次全對 10。
- 一般有氧課是單段倒數。熱身與緩和各 5–10 分鐘只用文字提示（v3 沒寫是否含在 30 分鐘內）。
- 第 1–2 週慢收預設「收 5 秒、放 5 秒，每組 6 下」，可改「收 3 秒、放 3 秒」。範圍值（8–12、10–20）預設取下限，可調到上限。
- 快收節奏每秒 1 下（v3 第 3–4 週的寫法），其他週沿用。
- 預估超過 300 行（約 1,500 行）：8 個模組是 Cross 定的規格，無法再縮。

## 介面（三組共用，凍結）

### state.v4.vitality（data-guardian）
```
{ enabled: false, showOnHome: true, showSs: true,
  safety: null | { passedAt: ISO, pelvicFlag: boolean },      // pelvicFlag＝骨盆痛或排尿困難 → 只鎖骨盆底肌與停－動
  baseline: null | { age: 整數 18–99, startDate: 'YYYY-MM-DD' },
  measures: [ { date, ehs: 1–4|null, ejSec: 整數 1–7200|null, waistCm: 40–200|null, weightKg: 20–400|null, at: ISO } ],  // 一天一筆，重記覆蓋，依日期排序
  days: { 'YYYY-MM-DD'（遊戲日）: { pf: 整數 0–10, aerobicMin: 整數 0–300, aerobicKind: 'steady'|'interval'|null } },
  ss: { stage: 1–5, sessions: [ { id, date, stage: 1–5, stops: 整數 0–50, seconds: 整數 0–7200, at: ISO } ] },   // 最多 2000 筆
  quiz: { 章 id: { correct: 整數, total: 整數, at: ISO } } }
```
- `defaultV4()` 帶這個預設；`fillMissing` 補缺；`parseV4(state).vitality` 回乾淨副本（壞值 → null 或丟掉，不丟例外）。
- 寫入函式（`js/state/v4.js` 匯出，只改記憶體）：`setVitalityFlags(v4, {enabled?, showOnHome?, showSs?})`、`setVitalitySafety(v4, {passed, pelvicFlag, now})`（passed=false → safety=null）、`setVitalityBaseline(v4, {age, startDate})`、`upsertVitalityMeasure(v4, {date, ehs, ejSec, waistCm, weightKg, now})`、`removeVitalityMeasure(v4, date)`、`setVitalityPf(v4, date, n)`、`setVitalityAerobic(v4, date, {minutes, kind})`（minutes=0 → 清掉）、`addVitalitySs(v4, {date, stage, stops, seconds, now})` 回 id、`removeVitalitySs(v4, id)`、`setVitalitySsStage(v4, n)`、`setVitalityQuiz(v4, chapterId, {correct, total, now})`。
- 個人數值不進 repo：fixture 用假數字。

### data/vitality.json ＋ js/game/vitality.js（game-designer）
- `data/vitality.json`：`handbookUrl`、`safety`（題目）、`hr`（55、64、70、79、公式 220）、`aerobic.plan`（週次列）、`aerobic.interval`（warm 5、work 4、easy 2、rounds 5、cool 5）、`pf.plan`（週次列：姿勢、慢收 hold/relax/reps 範圍、快收 reps 範圍、每天組數、功能性收縮）、`pf.cues`、`pf.mistakes`、`resist.plan`、`ss.stages`（5 階段）、`ss.pauseSec` 30、`ss.advanceSec` 600、`quiz.chapters`（6 章 × 3 題：題目、選項、正解、解說、證據等級、手冊章名）、`measures`（EHS 四級的自己的話描述）、`referral`（第 12 週門檻、泌尿科路徑）。每個數字旁有 `src` 欄寫 content.py 的出處（圖表鍵或行號）。
- `data/game.json` 加 `habits.vitality.xp`（上面的假設值）。
- `js/game/vitality.js` 純函式（輸入 parseV4 的 vitality、資料檔、日期）：
  - `vitalityWeek(startDate, today)` → 整數週次（未到開始日回 null）
  - `hrZones(age, data)` → `{ max, p55, p64, p70, p79 }`（四捨五入到整數）
  - `planForWeek(week, data)` → `{ aerobic, pf, resist, label }`
  - `pfSegments(week, data, { hold?, slowReps?, fastReps? })` → `[ { kind: 'hold'|'relax'|'fast', seconds, rep, of } ]`
  - `aerobicSegments(kind, minutes, data, zones)` → `[ { name, seconds, hr: {lo, hi}|null, talk } ]`
  - `vitalityToday(vit, data, today)` → `{ week, locked: {...}, tasks: [ { id: 'pf'|'aerobic'|'ss'|'measure'|'resist', title, sub, done, progress } ] }`
  - `ssAdvice(vit, data)` → `{ stage, canAdvance: boolean }`
  - `weeklySeries(vit, data, today)` → `[ { week, ehs, ejSec, waistCm, completion: 0–1 } ]`
  - `gradeQuiz(chapter, answers)` → `{ correct, total, items: [...] }`
  - `vitalityXpEvents(vit, data, rules)` → `[ { date, kind, xp, label } ]`
- `summarize()`（core.js）：把 `vitalityXpEvents` 併進 XP 總計（`xp.by.vitality`、`today.xp`）；不動 streak、Perfect Day、週目標。`v4.vitality` 不存在或未開啟時結果與現在逐欄相同（`xp.by.vitality` 為 0 除外）。
- 單元測試：`tests/vitality.test.mjs`（含「資料檔所有健康數字都能在 content.py 找到」的對照測試，用內嵌的白名單，不讀 vault 路徑）。

### 畫面（ui-engineer，第 2 波）
- `index.html` 加 `<section class="screen" id="s-vitality">`（返回今日鍵，同營養頁）。
- `js/ui/vitality.js`（畫面）＋`js/ui/vitality-guide.js`（三個引導，用既有 `#guide` 浮層與 `.inner.guide` 樣式）。
- 今日頁入口卡（`enabled && showOnHome` 才出現）；設定頁開關三個。
- `guideOpen` 類的忙碌判斷要涵蓋新引導（`#guide` 顯示中已算忙碌）。
