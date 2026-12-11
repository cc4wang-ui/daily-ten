# Daily Ten

Cross 的個人習慣遊戲（PWA，無帳號、離線可用、資料只在裝置上）。三個習慣：

| 習慣 | 目標 | 怎麼算 |
|---|---|---|
| 健身房 | 一週 4 次（日子自選） | 課表 Upper A → Lower A → Upper B → Lower B 輪替（D33 起肩背優先：上半身肩 5 組、背 5 組、胸 2 組、手臂 2 組；D34 起腿日不練小腿，第 3 個動作是保加利亞分腿蹲；課表卡顯示預估分鐘數）；逐組記錄重量×次數；上次數字預填；休息計時；完整課 +100 XP，部分 +50。不在健身房時切到「居家全身」（自重＋彈力帶 7 個動作，只記次數），一樣算 1 次 |
| 晨間伸展 | 每天 15 分鐘 | 8 項引導倒數（含胸椎、肩膀活動度）；5 分鐘短版 5 項；完整 +40 XP、短版 +20 |
| 探索 | 一週 1 件新事物 | 任務池 67 件（東京實地＋在家），每週抽 1 件、可換；完成給 1–5 興趣分，+60 XP |

遊戲化：XP、等級（每級 200 + 50×(等級−1)）、連續天數（連續 7 天得 1 張 Freeze，漏一天自動補）、Perfect Day（健身房＋伸展同一天，+30）、Perfect Week（4／6／1，+200）、每週目標各 +50、PR +10、回歸 +20、32 個成就。漏掉的日子不扣 XP。所有數值在 `data/*.json`。

營養（工具卡，不是第四個習慣）：今日頁的營養卡顯示每天 3,400 kcal 與三大營養素目標；點進去可逐餐打勾 5 餐（04:00 換日後重新開始）、記早上體重、看 7 天平均與每週調整建議（不動／每天 +150／每天 −150 kcal）。不計 XP、不算連續天數。數字在 `data/nutrition.json`，計算在 `js/game/nutrition.js`。

活力訓練（選用模組，預設關閉，D32）：設定 → 活力訓練 → 開啟後，今日頁出現入口卡。內容有安全檢查、今日任務、教學卡、三個計時引導、小測驗與進度圖。只給 XP，不算連續天數與三環。數字在 `data/vitality.json`，計算在 `js/game/vitality.js`。一般性參考，不是醫療建議。

示範影片：每個健身房動作與伸展項目各 1 支 YouTube Short，是搜尋結果中相關且觀看數最高者（`data/videos.json` 記錄觀看數、頻道、查核時間；研究方法見 `runs/redo-v1/reports/videos.md`）。D33 的反向飛鳥、腿推機小腿推與 6 個備用動作 2026-12-09 補上查證過的 Short（`runs/demo-shorts/reports/videos.md`）；換動作清單裡的 77 個備用動作（健身房 53、伸展 24）也補上查證過的 Short（`runs/demo-shorts/reports/videos-alternates.md`），每個備用下面都有示範連結。影片在 YouTube 開啟，不內嵌；離線時照文字口令做。

正式網址：`https://daily-ten-app.vercel.app/`（Vercel 轉送 GitHub Pages，main merge 即更新；見 `docs/DEPLOY.md`）。

## 結構
```
index.html  css/{tokens,app}.css  js/app.js
js/state/   store.js migrate.js schema.js backup.js（v3 容器，原樣保留）、v4.js（三習慣資料：state.v4）
js/game/    core.js（XP／等級／連續／Perfect／成就／PR，純函式）、gym.js、explore.js、nutrition.js（營養合計與每週調整，純函式）、vitality.js（活力訓練，純函式）
js/ui/      home gym stretch explore nutrition vitality vitality-guide progress settings celebrate videos model nav dom toast icons backup update relocate
data/       game.json gym.json stretch.json explore.json achievements.json coach.json videos.json nutrition.json vitality.json
tests/      core.test.mjs、nutrition.test.mjs、vitality.test.mjs（node --test）、state.*.spec.js、e2e/*.spec.js（Playwright）
```

## 開發
```
npm ci
npm run test:unit          # 引擎單元測試
npm run check:repo         # 預快取、外部網址、示範影片登錄
npm run check:glossary     # 台灣繁中用語表
npm test                   # Playwright（state 單元＋e2e）
npm run serve              # http://127.0.0.1:4173
```
改了 App 檔就把 `sw.js` 的 `CACHE` +1；新增檔案要加進 `ASSETS`。

醫療免責：訓練、伸展與健康文字都是一般性參考，不是醫療建議。健身房模板是草案，未經教練簽核。
