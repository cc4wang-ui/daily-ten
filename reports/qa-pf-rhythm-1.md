# QA｜pf-rhythm（D35）第 1 輪

驗收對象：分支 `claude/pf-rhythm-game`，head `6752341`（PR #47）。契約：`runs/pf-rhythm/contract.md`。
模式：Loop mode（照 STOP 1–11 判定）。驗收員沒有改任何產品檔。

```
VERDICT: FAIL
ROUND  : 1 / 2
```

## 一句話

遊戲能玩、資料安全、數字對得上。**但計分不分辨「照規則做」和「亂按」**：
- 整輪每 0.25 秒亂點一下（放鬆時也點）→ **86%、A、0 漏掉、全連續**。
- 收的時候照譜、放鬆的時候也一直按著 → **100%、S**。

STOP 3 寫的玩法是「結束時放開」「快收每下點 1 次」，遊戲沒有判這兩件事。放鬆是這個訓練的一半，分數卻看不出來。

## 逐條判定

| 條件 | 判定 | 類別 | 證據 |
|---|---|---|---|
| 1 主按鈕＋安靜計時不變 | PASS | — | `#vg-rhythm` 是 `btn-primary`、字「開始節奏遊戲」；`startPf` 沒改。活力訓練相關 e2e（vitality、qa-vitality、qa-vitality-2、pf-rhythm、offline、qa-sw-precache）**160 條全過**；我的 QA-RG-S5 用安靜計時做 1 組，`days[今天]`＝`{pf:1,aerobicMin:0,aerobicKind:null}`。 |
| 2 秒數次數＝pfSegments；vitality.json 不動 | PASS | — | `git diff origin/main...HEAD --quiet -- data/vitality.json` → 空。我重算：第 1 週 4+(5+5)×6+10×1＝**74 秒**、16 音符；第 3 週 **114 秒**、20；第 5 週 4+(8+8)×8+10＝**142 秒**、18；第 9 週 4+(10+10)×10+10＝**214 秒**、20。`rhythmChart` 輸出與畫面 `#vg-total`、`.rg-note` 數量都一致（QA-RG-S2 ×4 全過）。 |
| 3 玩法與即時判定 | **FAIL** | 其他 | 見下方「問題 O1」。按下／撐住／放開三項有算，判定字與連續數有即時顯示（做事方 RG-5、我的 S2 有看到「收／放」切換）。但「結束時放開」「每下點 1 次」沒有被判：QA-RG-SPAM → `86% A 完美 10・不錯 6・漏掉 0・最多連續 16 下`；QA-RG-RELAX → `100% S`。 |
| 4 Web Audio 合成、離線、關閉或不支援不出錯 | PASS | — | `rhythm-audio.js` 沒有 fetch／音檔／網址（grep 0 筆）；測試守門記錄 0 個外部請求；offline.spec 過。QA-RG-S4（AudioContext 建構就丟錯）、S4b（resume 被拒）都玩完 100%、0 個頁面錯誤。提示音關閉：做事方 RG-10b 過。 |
| 5 結果頁、記 1 組、XP 不變、可復原 | PASS | — | 準確度＝每個音符分數的平均×100（hold 與 tap 同權重）。我手算一條長音符（晚 200ms 按、早 500ms 放）：0.3×1＋0.5×0.86＋0.2×0.6＝**0.85**，函式回 0.85。QA-RG-S5：節奏遊戲與安靜計時的 XP 字一樣。S5b：已有 2 組＋pfBest 40＋有氧 20 分 → 玩完 → 結果頁復原 → **整份 v4 與玩之前 toStrictEqual**。S5c：toast 第 5 秒復原 → 當天那筆消失、整份 v4 相同。 |
| 6 pfBest 選填、壞值丟掉、備份匯入 | PASS | — | QA-RG-S6：`'abc'`、101、55.5、0、-5、1e308、pf=0 時的 80 全部不帶出；合法 77 保留，開始前頁顯示「歷來最佳 77%」。S6b：舊資料沒有 pfBest，原樣不變。S6c：備份下載含 pfBest 88；匯入改壞的備份 → 不白屏、App 讀到的值乾淨（壞值不見、66 保留）。 |
| 7 暫停、離開、鎖螢幕 | PASS | — | QA-RG-S7：暫停 60 秒，剩餘時間不動；暫停中按大按鈕不算；繼續後在原定時間＋60 秒才結束，只記 1 組。S7b：中途離開 → 不記錄、空白鍵不出錯。S7c：按住時鎖螢幕、跨過整輪再回前景（觸發 2 次）→ 只記 1 組。 |
| 8 參數在 game.json | PASS | — | `habits.vitality.rhythm` 有 beatsPerSecond、leadSeconds、windowMs、weights、goodScore、perfectAt、goodAt、grades；`rhythmConfig` 只從這裡讀，缺值用預設。 |
| 9 CACHE＋1、預快取、全綠 | PASS | — | `sw.js` `daily-ten-v49`→`v50`，`rhythm.js`、`rhythm-audio.js` 在 ASSETS。`npm run test:unit` 103/103；`npx eslint js tests` 0；`check:repo` 通過（main v49）；`check:glossary` 新增違規 0。`npm test` 全套：GitHub 上 head 6752341 的 `e2e (Playwright)`、`check`、`Required` 都是 success。 |
| 10 375px、≥44px、用語表 | PASS | — | QA-RG-S10（第 9 週）：開始前、進行中、結果頁（含復原鈕）都沒有橫向溢出；`#guide` 每個看得到的按鈕寬與高都 ≥44px。用語表見 9。 |
| 11 正式站升級驗收 | NOT-PROVEN | — | 要合併並部署後才能驗（從 v49 升級，看到「開始節奏遊戲」）。這次沒有證據。 |

## 契約忠實度

| Cross 原話 | 契約有沒有接住 | 判定 |
|---|---|---|
| 「做在 Daily Ten」 | 做進活力訓練的骨盆底肌引導 | 忠實 |
| 「音樂遊戲」 | STOP 3、4：音符軌＋即時合成音樂＋分數 | 忠實 |
| 「幫助我訓練盆底肌」 | 只寫「玩一輪＝做完一組、記 1 組」。**沒有一條要求「放鬆」也要被判** | **縮小了** |

說明：手冊的規則是「放鬆時間不短於收緊時間」，放鬆是這個訓練的一半。契約 STOP 3 只寫按下、撐住、放開三項計分，沒寫「放的期間不能按著」「快收不能連點」。所以就算照字面做完，分數也幫不了 Cross 練放鬆。建議下一版契約補一條：「放鬆時段按著、或快收一下點多次，要扣分或判漏掉」。

## 問題清單

### 跑不完
- 無。所有功能流程都跑得完，我寫的 20 條裡功能類 18 條全過。

### 會壞資料
- 無。復原逐欄回原狀、舊資料不受影響、壞值不帶出、鎖螢幕不多記。
- 觀察（不是 FAIL）：匯入壞的 pfBest（例 `"x"`）後，localStorage 裡仍留著原文 `"x"`，App 讀取時才丟掉。這和其他活力訓練欄位的做法一樣（讀取時才清），下載備份會把原文再帶出去。

### 其他
- **O1（FAIL，STOP 3）亂按拿高分。**
  重現：第 1 週 → 開始節奏遊戲 → 從頭到尾每 0.25 秒點一下（不看譜、放鬆時也點）→ 結果 86%、A、0 漏掉。
  重現 2：每次長條照譜按住、放開，但放鬆的 5 秒裡又按住 3 秒 → 100%、S。
  原因位置：`js/game/rhythm.js` `scoreNote()` 只看音符範圍內的按壓；放鬆時段的按壓、快收時多出來的點，都不扣分。單元重算（`/tmp/qa/score.mjs`）：第 9 週亂點 82% A，不論快慢（每秒 2、3.3、4、8 下）都一樣。
  修正指示（不給 code）：`scoreNote`／`rhythmSummary` 要讓「放鬆時段按著」與「一個快收點多下」被扣分；判定與等級門檻仍放 `data/game.json`。由做事方（game-designer）修。
- O2 結果頁的「復原這一組」沒有 10 秒時限，一直到離開都能按；離開後 toast 再給 10 秒。契約寫「10 秒內可復原」，這是給得比 10 秒多，不算違反。
- O3 結果頁按「再玩一組」：剛記的那組不再有復原入口（不跳 toast）。資料沒有錯，只是少一次反悔機會。
- O4 按住不放整輪＝21%、C（沒有灌分數，記錄供參考）。

## FLIP
結論最依賴這一條：**STOP 3 的「慢收＝結束時放開；快收＝每下點 1 次」是要被計分的規則，不只是畫面上的說明。** 如果協調者或 Cross 認定它只是玩法說明，STOP 3 就翻成 PASS，整份變 PASS。

## NOT-PROVEN
- 真機的聲音：iPhone 喇叭聽不聽得出收／放、靜音鍵開著時真的沒聲音、藍牙耳機的延遲會不會讓判定變不準。
- 真手指的手感：判定範圍（慢收 ±350／800ms、快收 ±160／380ms）對真人是太鬆還是太緊。
- 真機鎖螢幕、切 App、來電時的 pointer 事件（測試用的是模擬事件）。
- STOP 11 正式站升級。
- 全套 e2e 我沒有在本機跑，靠 GitHub CI 的 success 結果。

## Cross iPhone 真機清單
1. 開提示音、喇叭外放玩一組：聽得出「收」「放」「快收」三種段落。
2. 打開靜音鍵再玩一組：沒有聲音，遊戲照常，做完有記 1 組。
3. 玩到一半鎖螢幕 20 秒再打開：時間接得上，不會多記。

## 我新增的檔案與結果
- `tests/e2e/qa-pf-rhythm.spec.js`：20 條，**18 過、2 紅**（QA-RG-SPAM、QA-RG-RELAX，就是 O1）。
- 指令：`PORT=4273 PW_CHROMIUM_PATH=/usr/bin/google-chrome npx playwright test tests/e2e/qa-pf-rhythm.spec.js --trace off --reporter=line`
- 活力訓練相關既有 e2e：160 條全過。單元 103/103、lint 0、check:repo 過、check:glossary 0 新增違規。
