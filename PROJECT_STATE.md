# Daily Ten — Project State

2026-12-19 **返工：骨盆底肌節奏遊戲改成太鼓式（D36，v51）**（分支 claude/pf-taiko-game，CACHE v51，契約 runs/pf-taiko/contract.md）：Cross「這遊戲品質糟透了 參考太鼓達人的玩法方式進行改造 並且要有音樂 更動感 更有節奏 現在他媽的根本不是遊戲」。D35 的玩法整個換掉；入口（「開始節奏遊戲」）、做完記 1 組、`pfBest`、安靜計時都不變。

做了什麼：
- 玩法：橫向音符軌（深色），音符由右往左流向左邊 20% 的判定圈；下面一面鼓，中間紅色「咚」＝收，左右藍色「咔」＝放。鍵盤 F／J／空白＝咚，D／K＝咔。多指可以同時按。
- 譜面（`js/game/rhythm.js` `rhythmChart`）：仍然是 `pfSegments()` 前面加預備拍。慢收＝紅色長條（開頭＋每一拍的拍分＋結尾的大藍色音符）；放鬆＝從第 1 秒起每秒一顆藍色呼吸拍，每 2 顆前面多一顆早半拍的「咔咔」；快收＝每一下一顆咚、半秒後一顆咔。第 1 週一輪 68 顆音符＋54 個拍分（D35 是 16 顆）。任何時候下一顆不超過 2 秒。
- 計分（`createRhythmGame`）：判定「良／可／不可」；長條開頭與結尾的範圍比點擊寬（±250／500 毫秒對 ±90／180）；連擊每 10 個分數多 0.1 倍；過關量表達標線 70%。準確度＝（得分 − 沒放鬆的扣分）÷ 可得分，不含連擊加成。
- 畫面（`js/ui/rhythm-view.js`，從 vitality-guide.js 拆出來）：只建立畫面內的音符，每一格更新各自的 transform；判定字、連擊、量表、分數、拍線、打中的光圈、每 10 連擊的字樣、收／放的背景色、按住時判定圈發光並顯示剩幾秒。
- 音樂（`js/ui/rhythm-audio.js`）：兩首原創曲「祭典」（D 五聲音階笛子、太鼓、鉦、撥弦）與「電音」（A 小調、四四拍大鼓、反拍 hi-hat、鋸齒波主奏、跟著大鼓起伏的和聲）。每一段從自己的第一拍起小節；收＝全編制，最後一拍過門；放＝拿掉大鼓、藍色音符的位置有邊擊；快收＝咚的位置大鼓、咔的位置小鼓；預備＝鼓棒數拍；結尾＝鈸＋和弦。總輸出：高通 → 壓縮器 → 軟削波（峰值 ≤ 0.94）。打擊音不進壓縮器，按下就響。
- 開始前頁：圖例、曲子選擇、聲音狀態列（關著時寫「音樂關閉中」＋「打開音樂」）；兩顆開始按鈕固定在畫面下方（不用捲動）。結果頁：過關／再挑戰、等級、分數、準確度、最大連擊、良／可／不可、按住的拍、量表。

| 決策／假設 | 內容 |
|---|---|
| 健康數字 | 一個都沒加。`data/vitality.json` 沒有動；`tests/rhythm.test.mjs` 逐週比對譜面與 `pfSegments()`。呼吸拍、判定範圍、分數都是遊戲參數，在 `data/game.json` `habits.vitality.rhythm`。 |
| 防亂按 | 放鬆時段按「咚」（不在紅色音符的判定範圍內）、或長條結束 2 拍後還按著＝沒放鬆：連擊歸零、量表倒扣、準確度每次扣 100 分。長條的拍分只認前 2 次按壓（容許手滑 1 次）。模擬：兩顆鼓面輪流亂點（每秒 2–16 下、各種起點）最高 41%、都不過關；長條用點的其他全良＝55–67%、不過關；整輪按著不放＝14–42%、不過關；照譜全良 100%；全部晚 120 毫秒仍過關（70–80%）；完全不打呼吸拍仍過關（69–78%）。 |
| ⚠️ 蓋過靜音鍵 | D35 的假設反過來。開始遊戲的那一下：`navigator.audioSession.type='playback'`＋循環播一段程式產生的靜音 `<audio>`（Blob），Web Audio 就走媒體通道。離開、結束後還原並釋放。「提示音」關閉＝完全不建立音訊。 |
| ⚠️ 自動暫停 | 切走或鎖螢幕（`visibilitychange` hidden）自動暫停，回來要按「繼續」。D35 是照時間戳一路跑完（回來已經整段漏掉）。沒收到 hidden 事件時仍然用時間戳追上，不會多記。 |
| ⚠️ 曲子不存檔 | state 結構不變，所以選的曲子只記在這次開 App 的記憶體裡，重開回到「祭典」。 |
| ⚠️ 其他 | 放鬆時打藍色音符只動手指，不影響放鬆；拍速維持每秒 2 拍（收放秒數才會剛好落在拍點）；手機量不到肌肉，分數不影響組數與 XP；準確度 0% 不存成最佳。 |
| 音樂量測 | `PW_CHROMIUM_PATH=/usr/bin/google-chrome node tools/dev/rhythm-preview.mjs`（OfflineAudioContext 跑同一份編曲 → `/tmp/taiko-<曲名>.wav`；`--hits` 加上照譜的打擊音）。第 3 週前 3 下慢收＋6 下快收（40 秒）：祭典 RMS 0.274、峰值 0.940、300–4000Hz 72.6%、收 0.341／放 0.178、最長無聲 0.10 秒；電音 RMS 0.243、峰值 0.940、300–4000Hz 52.4%、收 0.279／放 0.188、最長無聲 0 秒。 |

已知限制：① 代理聽不到聲音：只量過音量、頻段、各段強弱、有沒有破音與空檔，並看過頻譜圖（旋律線、鼓點都在）；好不好聽要 Cross 用試聽檔與 iPhone 判斷。② 靜音鍵的做法只在測試裡確認「有呼叫」，iPhone 上實際有沒有出聲要真機確認。③ 藍牙耳機的聲音會慢 0.15–0.25 秒，跟著聲音打會偏晚（多半落在「可」）；沒有做延遲校正。④ 遊戲進行中系統的「正在播放」可能出現 Daily Ten（那段靜音 `<audio>`），而且會打斷手機原本在播的音樂。⑤ 黑箱測試 `tests/e2e/qa-pf-rhythm.spec.js` 是 D35 的畫面，這一版會紅，等驗收員改寫（做事方沒有動它）。⑤b `tests/e2e/qa-vitality.spec.js` 的 QA-V14b（離線重開）在這個分支偶爾紅（本機接在其他測試後面跑約 3／14；單獨跑 34／34 過）：它等 SW 裝好的那一行是 `page.waitForFunction(async …)`，Playwright 不等 async 的回傳值，等於沒等，SW 還在安裝就斷網。App 的離線沒有壞（裝好時快取 53／53）。同樣的寫法還在 qa-gym-type、qa-shoulder-back、qa-home-workout、nutrition-entries 四個檔，要請驗收員改成 `expect.poll(() => page.evaluate(async …))`；做事方的 `offline.spec.js` 已改。⑥ 結果頁的復原鈕沒有 10 秒限制、按「再玩一組」後上一組沒有復原入口（D35 就有，沒改）。

**舞台演出（2026-12-22 補）**：第一版畫面還是 App 的白底，不夠「動感」。遊戲進行中與結果頁換成深色舞台（`#guide.rg-live`，配色跟著曲子，token 改寫在 `css/tokens.css` 最下面）：燈籠、光束、等化器、三個跳舞的壺鈴（原創）都跟著拍子動；打中的音符飛進量表；每 10 連擊、過線、過關放煙火。全部由 `rhythm-view.js` 的 `dance()` 依時間戳算，暫停就停；減少動態時靜止。原則 9「訓練中暫停裝飾動畫」在這個遊戲放寬，依 Cross 原話「更動感」；仍然只動 transform／opacity。螢幕高度 715px 以下不顯示壺鈴（空間讓給音符軌）。

**把關（2026-12-22）**：第 1 輪 FAIL 一項：收 3 秒時長條全用連點也能過關（`reports/qa-pf-taiko-1.md`）。修正：過關多一個條件，長條的拍要按住一半以上（`gauge.holdClearAt`），沒達到時結果頁寫明。順便修：暫停時停掉靜音 `<audio>`，不佔 iPhone 的媒體通道。離線測試偶發紅的原因是 `page.waitForFunction(async …)` 不等回傳值，改用 `expect.poll`。

踩坑：① Web Audio 的 `DynamicsCompressorNode` 自己會補增益（threshold −16、ratio 4 時約 +7dB），再乘自己的 makeup 就整首貼著削波、收放一樣大聲 → 壓縮放輕（−12／3:1）、放鬆段的樂器音量另外調低。② 假時鐘下整輪播放用 `clock.fastForward`；按壓用 `page.evaluate` 直接送 `PointerEvent`（一次送 down＋up），68 顆音符 3 秒跑完。③ 播 `<audio>` 時 Chromium 會去抓 `icon-192.png`（系統的「正在播放」要用），測「不抓聲音檔」時要排除圖片。④ 長條的拍分只認前 2 次按壓：測試裡在長條進行中連按好幾個鍵，之後按住也拿不到拍分（規則正確，測試要改在預備拍試鍵）。⑤ `page.waitForFunction(async () => …)` 不會等 Promise（Promise 是 truthy，立刻通過）；要等非同步條件用 `expect.poll(() => page.evaluate(async …)).toBe(true)`。⑥ `.overlay` 的捲動容器底部有 32px padding，`position:sticky;bottom:0` 會浮在 padding 上面，要用負的 bottom 貼齊。

（以下 D35 的玩法、計分與音樂已被上面這一段取代；資料欄位與記錄流程照舊。）

2026-12-19 **骨盆底肌節奏遊戲（D35）**（分支 claude/pf-rhythm-game，CACHE v50，契約 runs/pf-rhythm/contract.md）：Cross「做一個盆底肌運動的音樂遊戲 幫助我訓練盆底肌」，選「直接做進 Daily Ten」。活力訓練 → 骨盆底肌 → 開始前頁多一顆主按鈕「開始節奏遊戲」；原本的「開始一組」改名「安靜計時（不用按）」，行為不變。遊戲畫面：音符軌（長條＝慢收、圓點＝快收）往下掉到線上，下面一顆大按鈕；收的時候按住、放的時候鬆手、快收每下點 1 次。每個音符定案時顯示「完美／不錯／漏掉」、準確度與連續數。結束頁：等級（S／A／B／C）、準確度、統計、今天與歷來最佳；自動記 1 組，結果頁有「復原這一組」，按完成後照舊跳 10 秒可復原的 toast。

| 決策／假設 | 內容 |
|---|---|
| 健康數字 | 一個都沒加。譜面＝`pfSegments()` 的結果前面加預備拍；`data/vitality.json` 沒有動。`tests/rhythm.test.mjs` 逐週比對譜面與 `pfSegments()`。 |
| 計分 | `js/game/rhythm.js`（純函式）。慢收＝（按下 30%＋撐住 50%＋放開 20%）× 放鬆；放鬆時段按著多久就扣多少（整段按著＝那一條 0 分）；從上一段一路按著沒放＝按下那一項 0 分；中途放開再按回去容許 1 次（手滑），再多就當連點、撐住那一項打折。快收＝離拍點最近的一次按下，同一拍點 n 次就除以 n。把關第 1 輪指出「亂點拿 86%、放鬆時按著拿 100%」，第 2 版補上這三條（契約 STOP 3b）。判定範圍：慢收 ±350／800 毫秒、快收 ±160／380 毫秒。全部在 `data/game.json` `habits.vitality.rhythm`。 |
| 音樂 | `js/ui/rhythm-audio.js`：Web Audio 即時合成，120 BPM（每秒 2 拍，所以秒數照資料走）。收＝鼓＋貝斯＋往上爬的琶音，最後一拍小鼓連打；放＝往下掉的鐘聲，最後 3 拍倒數；快收＝每秒一個重拍。每 0.3 秒往前排程，切走再回來不補播。沒有音檔、不連網。 |
| 資料 | `state.v4.vitality.days[日期].pfBest`（選填，1–100 的整數）：當天最佳準確度。有組數才帶；壞值不帶；組數歸零一起清掉。沒有這欄的舊資料逐欄不變（`tests/state.pfbest.spec.js`）。容器版本不升。 |
| ⚠️ 假設 | 手機量不到肌肉：按住＝自己回報「正在收」，分數只代表手指的節奏，不影響組數與 XP（原則 8）；音樂跟著「提示音」，不蓋過 iPhone 靜音鍵；預備拍 4 秒；準確度 0% 不存成最佳。 |
| 把關 | qa-checker 第 1 輪 FAIL（計分分不出照做和亂按）→ 補 STOP 3b → 第 2 輪 PASS（`reports/qa-pf-rhythm-1.md`、`-2.md`；黑箱測試 `tests/e2e/qa-pf-rhythm.spec.js` 26 條）。亂點從 86% A 降到 23% C；放鬆時一直按著從 100% S 降到 67% B。 |
| 已知未修 | N1 長條改用連點、快收照拍，仍有 82% A（準確度是每個音符平均，快收的音符比較多）；N2 放鬆時段頭尾各 0.8 秒不檢查（收 3 秒放 3 秒時，一半以上的放鬆時間沒檢查）；N3 放鬆結算只會把分數往下改；結果頁的復原鈕沒有 10 秒限制；按「再玩一組」後上一組沒有復原入口。 |
| 已知限制 | 聲音與畫面的同步靠裝置的音訊延遲，藍牙耳機會慢一點（判定範圍已放寬）；代理聽不到聲音，只量過音量與各段強弱（沒有破音，收比放大聲），好不好聽要 Cross 用 iPhone 聽；按「再玩一組」後上一組就不能從 toast 復原（結果頁的復原鈕在離開前都可用）。 |

踩坑：① toast 的 z-index 比引導浮層低，引導開著時 toast 看不到 → 結果頁自己放「復原這一組」。② 假時鐘下 `requestAnimationFrame` 每 16 毫秒跑一次，整輪用 `clock.runFor` 會很慢 → 測試的整輪播放改用 `clock.fastForward`（按壓時間點照樣精準）。③ fixture `v4-no-nutrition.json` 的提示音是關的，要測音樂得自己打開。④ 本機沒有 `/opt/pw-browsers/chromium` 時用 `PW_CHROMIUM_PATH=/usr/bin/google-chrome`。

2026-12-11 **腿日：小腿推換成保加利亞分腿蹲（D34）**（分支 claude/leg-training-swap-5eid7i，CACHE v49，契約 runs/leg-split-squat/contract.md）：Cross「我要把小腿推換掉 其他更有效且普遍的腿部訓練」。腿日第 3 個動作 `leg-press-calf-press` → `bulgarian-split-squat`（複合、2–3 組 × 每邊 8–12 下、重量填兩個啞鈴合計）；腿日沒有小腿了。分腿蹲的備用：前弓箭步（從腿前伸展搬過來）、行走弓箭步、啞鈴後跨弓箭步；腿前伸展的備用改成單腿腿前伸展、西斯深蹲、腳跟墊高高腳杯深蹲。4 支新 Short 照 demo-shorts 方法查證（runs/leg-split-squat/reports/videos.md）；依據 5 篇論文（reports/evidence.md）。小腿推與 3 個小腿備用移出 `data/swaps.json`，`data/videos.json` 的登錄保留（舊課程卡照樣有示範）。舊的換動作對應（小腿推→任一備用、腿前伸展→分腿蹲／前弓箭步）自動失效，`cleanSwapMap` 會清掉。⚠️ 代理的假設：腿日預估 2040→2190 秒（約 34→37 分），這次以有效為先；要時間不變就拿掉內收肌器械。踩坑：① `validateSwaps` 規定備用 id 不可與任何課表動作 id 重複，所以把分腿蹲升成課表動作時，必須把它從腿前伸展的備用移走；② `check-repo` 規定 youtubeId 全站不重複，同一支影片不能掛兩個 id；③ qa-shoulder-back／qa-demo-shorts-alts 有寫死 D33 小腿的驗收，D34 由 qa-checker 改成新狀態。

2026-12-09 **Cross 回覆兩個 🔒 提案**：「代理自己開網路沒問題」→ CLAUDE.md §10 加一條：連不到需要的網站時代理自己申請開網路；「不擋下」→ check-repo 不加「資料出現 demoQuery 就失敗」的關卡（撤回）。

2026-12-09 **範圍二：77 個備用動作補上示範 Short**（CACHE v48，同一份契約 runs/demo-shorts/contract.md）：換動作清單裡的備用動作（健身房 53、伸展 24）原本從來沒有示範。用同一套方法研究（背景代理，每個候選看 4 張影格），`data/videos.json` 115 筆，健身房與伸展的每個備用動作都有 Short；畫面不用改（上一個 PR 的 `swapDemoHtml` 已經會顯示）。踩坑：研究選中的 4 支（seated-leg-curl、bulgarian-split-squat、barbell-rdl、child-pose）和原課表動作是同一支影片，`check-repo` 不准 youtubeId 重複 → 改用研究列的第一個備選（報告最後一段）。研究自己標「沒那麼確定」的 11 支列在報告裡。新 e2e `tests/e2e/alt-demos.spec.js`。把關兩輪：第 1 輪換兒童式（`VbeOZ8yH_4E`，觀看數較高也符合口令；「對錯比較開場」不能當否決理由，其他選片也接受對錯片）；第 2 輪換椅子屈體推（`MCBTDomXANM`）。定案規則：居家動作的口令寫椅子，示範就用椅子或家裡有的東西，不用健身房跳箱（椅子登階同理）。

2026-12-09 **返工：D33 新動作的示範改成查證過的 Short**（分支 claude/modest-allen-dl73ag，CACHE v47，契約 runs/demo-shorts/contract.md）：Cross「youtube沒有開 完全不可以原諒」。D33 交付時開發環境連不到 YouTube，代理沒有自己申請開網路，反而把反向飛鳥、腿推機小腿推與 6 個備用動作做成 YouTube 搜尋連結，又把「開 YouTube」當成選項留給 Cross。已改：建立個人環境「Daily Ten 開發（含 YouTube）」（www.youtube.com、youtube.com、i.ytimg.com），照 D29 方法研究 8 支 Short（`/shorts/` 與縮圖皆 200、精確觀看數），每個候選看 4 張影格判斷是不是同一個動作，再取符合口令的候選中觀看數最高者（報告 `runs/demo-shorts/reports/videos.md`）。`data/videos.json` 新增 8 筆，共 38 筆。`demoQuery`、`demoQueryFor`、`searchThumbHtml`、`searchLinkHtml`、`.thumb-search` 全部刪除。換動作清單（健身房與伸展）的備用動作有 Short 就顯示「看「名稱」示範 Short」（`js/ui/videos.js` `swapDemoHtml`），之後只要加資料就會出現。`check-repo` 刪掉 `SEARCH_ONLY`，回到 D29 規則：課表動作缺 Short 就失敗。（「資料出現 `demoQuery` 也失敗」是新增關卡，🔒 等 Cross 同意，沒加。）踩坑：一個 Short 的頁面會帶好幾支影片的觀看數，必須用 viewCountEntityKey（base64 內含影片 id）對到「N views」；頁面 JSON 是 `\x22` 跳脫，要先還原。

2026-12-09 **肩背加強＋小腿不用提踵機（D33）**（分支 claude/modest-allen-dl73ag，CACHE v46，契約 runs/shoulder-back-calf/contract.md）：Cross「在不增加目前訓練時間長度的前提下，特別加強肩膀跟背部」「找出提踵之外的小腿訓練模式」「健身房沒有提踵機械」。依據：vault `Notes/2026-12-05 Research 男性生理魅力生活習慣實證.md`（每肌群每週 10–20 組，優先肩、背）。改了：`data/gym.json` 上半身＝上斜臥推 2、滑輪下拉 3、側平舉 3、上背划船 2、反向飛鳥 2、二頭 1、三頭 1（14 組；肩 2→5、背 4→5、胸 4→2、手臂 4→2；預估 2630→2555 秒）；腿日的提踵 → 腿推機小腿推（`swaps.json` 備用：腳尖農夫走、脛前肌抬起、原地彈跳；後兩個 `bodyweight: true`，漸進建議改說「換難一點的做法」，不寫加 kg）；居家伏地挺身 3→2、死蟲式 2→1、彈力帶開肩 2→3、彈力帶坐姿划船 3→4（肩 4→5、背 3→4；預估 2640 不變）；每個課表動作加 `muscle`（彈力帶開肩算肩，和反向飛鳥同一種動作）；`focus`（肩、背兩組，分開算）、`changeNotes`。`data/game.json` `estimate`＋`js/game/gym.js` `estimateSeconds`／`focusSets`：課表卡第二行顯示「約 N 分 · 肩 N 組 · 背 N 組」，下方一行「改版」說明。上半身一週 2 堂：肩 4→10、背 8→10 組。把關第 1 輪指出「肩＋背合計」讓背沒有增加（契約補齊 STOP 1b、3b），第 2 版已改成分開算、兩個都增加。沒有 Short 的動作（反向飛鳥、腿推機小腿推、小腿與後三角備用）用 `demoQuery` 開 YouTube 搜尋（`js/game/swap.js` `demoQueryFor`、`js/ui/videos.js` `searchThumbHtml`）。舊資料：平板臥推、提踵的舊紀錄與進行中的舊課表照常；舊的換動作對應 `bench-press`／`calf-raise` 留在資料裡（不刪），不影響新課表，也不算進「全部換回（N 項已換）」（`js/game/swap.js` `activeSwapCounts`，健身房、伸展頁共用）；按「全部換回」才清空。進行中的舊課表裡已不在課表的動作（平板臥推、提踵）不顯示「換動作」鈕（沒有選項，也換不回去），照常做完。上半身仍是 14 組，部分完成門檻不變（7 組）。

~~已知未修：反向飛鳥、腿推機小腿推沒有驗證過觀看數的 Short~~ → 2026-12-09 返工已補（見最上面一段）。

踩坑：① 本機 Playwright 釘 1.56.1，找不到預裝瀏覽器時要設 `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`，不然全部測試在 2 毫秒內失敗（不是程式壞）。② 改課表組數會牽動 e2e 的組數、partial 門檻與訓練量數字（habits、gym-rest、swap、qa-home-workout）。

2026-12-05 **重大 bug：顯示 v44 卻跑舊程式**（分支 claude/keen-maxwell-8amjtu，CACHE v45）：活力訓練上線後，Cross 的 iPhone 設定頁寫「App 版本 v44」，但沒有「活力訓練」卡。伺服器上 50 個檔都是新的。根因（本機重現相符；沒有 Cross 手機的直接證據）：新版 Service Worker 安裝時，`cache:'reload'` 只繞過瀏覽器的 HTTP 快取，繞不過 CDN（GitHub Pages `max-age=600`，經 Vercel 轉送）。剛部署完的幾分鐘內 CDN 還回舊的 `settings.js`，被存進 `daily-ten-v44` 快取。之後 App 一律先讀快取，所以不會自己好。修法：`sw.js` 預快取的每個請求加 `?v=<版號>`（CDN 上是新的 key），存回原網址；任何一個檔不是 200 就整個安裝失敗。v45 上線後，卡在 v44 的手機會重新抓全部檔案。測試：`tests/sw.test.mjs`（假 CDN 回舊檔）。本機重現：舊做法「v44、沒有卡、重開也沒用」；新做法正常。

其他符合症狀的解釋（驗收員指出，`reports/qa-sw-precache-1.md`）：H2 新版還在安裝或安裝失敗時，新名字的快取已經存在，版本行就顯示新版號；H3 新版已啟用但頁面還沒重新載入（有 toast、慶祝卡、引導或輸入框有焦點時不會自動重新載入）。H2、H3 會自己好（安裝完成、閒置 2 秒或滑掉重開）。Cross 的手機當時是哪一種，沒有證據。已知未修：版本行在安裝中或安裝失敗時會顯示新版號（QA-SW3，`test.fail`）；試過「全部抓到手才建快取」，離線測試 4 條變紅，已還原。已知限制：修法的前提是 CDN 把 query 算進快取 key。

踩坑：① 「正式站的 sw.js 是新版號」不等於「使用者拿到新程式」；上線驗收要從舊版升級一次，再確認新功能的畫面元素真的在。② 版本行讀的是 Cache Storage 的名字，不是實際在跑的程式。③ 部署後 10 分鐘內 CDN 可能新舊混合。

2026-12-05 **活力訓練（選用模組，D32）**（分支 claude/keen-maxwell-8amjtu，契約 runs/vitality-training/contract.md，PR #40）：Cross「裡面為何沒有互動式介面 應該引導我進行學習及實際操作」「把訓練部分交付到另一個對話 我要融合進 daily ten repo」。把個人健康手冊 v3 的訓練部分做成選用模組。預設關閉；設定 → 活力訓練 → 開啟後，今日頁出現入口卡 → 畫面 `s-vitality`：安全檢查 → 年齡與開始日 → 依週次的今日任務（1 次點擊可勾、10 秒內可復原）→ 怎麼做（教學卡）→ 量現況 → 進度圖（純 SVG）→ 小測驗（6 章 × 3 題）→ 阻力處方 → 找泌尿科路徑。三個引導（骨盆底肌、有氧、停－動）共用 `#guide` 浮層，時間由時間戳換算。CACHE v44。

| 決策／假設 | 內容 |
|---|---|
| 定位 | 選用模組，不是第四個習慣。只給 XP（`xp.by.vitality`）；不算連續天數、Perfect Day、每週三環、每週目標。關閉或沒有資料時 `summarize` 結果與之前逐欄相同。 |
| 預設關閉 | repo 與網站是公開的；模組名稱用「活力訓練」，沒開啟時今日頁沒有任何相關字樣。 |
| 資料 | `state.v4.vitality`（選填，`fillMissing` 補空值，容器版本不升）。個人數值不進 repo，fixture 全是假數字。 |
| 數字來源 | 健康數字只在 `data/vitality.json`，每個區塊有 `src`；程式不寫健康數字。來源是手冊 v3（不在這個 repo）。`tests/vitality.test.mjs` 有數字白名單。XP 在 `data/game.json` `habits.vitality.xp`。 |
| 教學卡（第 2 輪） | 「怎麼做」三張可展開的卡：骨盆底肌（找肌肉 6 步、鏡子自查、常見錯誤、日常練習）、有氧（熱身、緩和、往上加的規則、停止徵兆）、停－動（開始前、步驟）。只用資料檔既有內容。第 0 週自動展開骨盆底肌那張。骨盆項目鎖住或隱藏停－動時，對應的卡不出現。 |
| 停－動每週上限（第 2 輪） | 進度算「有練的天數」。到該階段的每週上限（`ss.stages[].perWeek.max`）→ 今天算完成、顯示「本週次數已滿」，同一個訓練週的 XP 只給到上限。階段 2 來源只寫「至少」，沒有上限。 |
| 第 25 週起（第 2 輪） | 來源只寫到第 24 週。之後內容沿用最後一列，標籤改成 `weeks.pastLabel`，並顯示 `weeks.pastNote`。 |
| 螢幕恆亮（第 2 輪） | 三個引導按「開始」後要求 Wake Lock，離開或做完就放掉，回到前景重新要求並先用時間戳追上畫面。不支援或被拒絕 → 顯示一行提示，計時照常。 |
| ⚠️ 假設 | 一般有氧課是單段倒數，熱身緩和只用文字；第 1–2 週慢收預設收 5 秒 × 6 下，可改 3 秒；快收每秒 1 下沿用到所有週；小測驗只考訓練與安全 6 章（手冊有 12 章）；沒有 IIEF-5 題目與分數欄。 |
| 已知未修 | 間歇課的熱身、輕鬆、緩和段沒有目標心率（來源沒有這些數字）；安全檢查勾到就醫類後沒有「已取得醫師許可」的路，要重做；關閉模組後總 XP 會少掉模組的部分，再開啟會回來；有氧沒有每週 XP 上限；停－動進階提示只看 10 分鐘，沒擋「至少 2 週」。降敏感卡的手冊章名不是完整章名；數字白名單是值層級，不是路徑層級。停－動上限可靠切到階段 2 繞過（來源對階段 2 只寫「至少」）；改開始日期會重新分週，XP 可能變；暫停時螢幕仍保持恆亮。 |

踩坑：① 本機要先 `npm ci`，再用 `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm test -- --trace off`。② `qa-gym-type-import.spec.js` 的 QA-I4、QA-I5 是 `test.fail` 的既有預期失敗。③ 同分支連續 push 會讓舊的 CI run 顯示取消，不是真失敗。④ `tests/e2e/qa-home-workout.spec.js` 的 QA-H15 原本釘死 CACHE 版號，已改成「不低於」。⑤ 探索分頁抽到長地點名稱時 375px 會橫向溢出（既有問題，與本模組無關，另開工作）。⑥ Wake Lock 在測試裡用 `addInitScript` 換掉 `navigator.wakeLock`；真機行為要 Cross 在 iPhone 上確認。⑦ 教學卡用原生 `<details>`，收起時內容仍在 DOM，測試要用 `textContent` 而不是 `innerText`。

2026-11-30 **居家全身（自重＋彈力帶）**（分支 claude/bodyweight-training-block-5cvaak，契約 runs/home-workout/contract.md，D31）：Cross「我在台灣時沒辦法去健身房，要新增全身的自重訓練，我有中等重量的彈力帶」。健身房頁最上面加「健身房｜居家（自重＋彈力帶）」切換（寫選填欄位 `state.v4.gym.place = 'home'`，切回健身房就刪掉）。居家全身 7 個動作 18 組：伏地挺身、彈力帶坐姿划船、保加利亞分腿蹲、彈力帶羅馬尼亞硬舉、彈力帶肩上推、彈力帶開肩、死蟲式；只要體重、一條彈力帶、一張椅子。課表在 `data/gym.json` 的 `templates.home`，備用動作 21 個在 `data/swaps.json`，示範 Short 7 支在 `data/videos.json`（2026-11-30 查核，/shorts/ 與縮圖皆 200）。畫面共用健身房那一套，只差沒有 kg 欄、訓練量改顯示總次數、休息 90／60 秒、建議只看次數。居家課存在同一個 `gym.sessions`（label「居家全身」），算健身房習慣 1 次；`habits.gym.homeCounts` 改 false 就只拿 XP。CACHE v41 → v42。踩坑：① 新動作 id 會撞到既有備用動作 id（`bulgarian-split-squat`、`single-leg-rdl`）→ 居家版加 `home-` 前綴，兩邊的上次紀錄不共用。② 居家標籤不在 `sequence` 裡，舊的 `gymTypeOf` 會把它當成上半身、打亂輪替 → 輪替只看 `sequence` 裡的課。③ `qa-gym-type.spec.js` 把快取名寫死 v41 → 改成讀 `sw.js`。獨立驗收第 1 輪 FAIL（`reports/qa-home-workout-1.md`）後修兩項：只有居家課時進度頁出現「0 kg」→ 訓練量是 0 就不顯示 kg；第一次居家課只按勾會記成 0 下 → 第一次預填次數範圍下限。已知未修：居家課也會解鎖「第一次踏進健身房」成就（居家課算健身房習慣，名稱不貼切）。已知限制：居家課不記重量所以沒有 PR；復原後 `draft.type` 會不見，所以畫面一律用標籤判斷是不是居家課。

2026-11-23 **重大 bug：上半身／腿日不能切換**（分支 claude/daily-ten-toggle-bug-oox4of）：Cross「我要切換腿日或上半身的時候沒辦法切換。這是重大bug 要記起來」。根因：redo-v1 起下一課只照「完成次數 % 4」排（Upper A → Lower A → Upper B → Lower B），畫面上完全沒有換課的方法；想練腿那天輪到上半身就卡住。修法：健身房頁最上面加「上半身｜腿日」切換（1 次點擊，沒有進行中的課時都看得到）；選了寫 `state.v4.gym.pick`（選填欄位，沒選就沒有；完成一次課後刪掉）；自動順序改成「接在上一次完成的課後面換另一類，A／B 依該類完成次數輪流」，所以改練腿日後下一次自動回到上半身，照順序做時與舊規則相同。今日頁的「下一次」同步。CACHE v40 → v41。測試：單元 46、Playwright 444 全綠（新增 `tests/e2e/gym-type.spec.js` 2 條＋單元 1 條）。**規則（記起來）**：凡是 App 自動替使用者排的東西（課表、順序、項目），都要有 1 次點擊的手動切換；驗收要照「使用者想換」走一遍，不只驗預設順序。踩坑：① `parseV4` 是給引擎的清理副本，新欄位沒列進去就會被丟掉（畫面看起來按了沒反應）。② 健身房頁原本用 `.days button` 綁星期鈕，新按鈕共用 `.days` 樣式就被它的 onclick 蓋掉 → 選擇器改成 `.days button[data-d]`。④ 獨立驗收 PASS（`reports/qa-gym-type-1.md`）後補兩點：手動選的課只做一部分時保留選擇（完整練完才清）；切換不跳 toast（會蓋掉剛完成那一課的「復原」）。已知未修：匯入備份後要重開畫面才更新（本來就有，`js/ui/settings.js:42`）；選中鈕白字配橘底對比 2.9:1（沿用星期鈕樣式）；復原後再放棄，選擇會不見。③ `ensureV4` 不能替舊資料補新欄位（「舊資料欄位不變」的測試會擋），新欄位做成選填。

2026-11-20 記實際吃的＋照片估熱量（D30，分支 claude/jolly-darwin-gt2nhc，契約 runs/photo-kcal/contract.md）：Cross「營養部份要支援照片算熱量。我不一定照建議吃」。每餐三種記法：照建議打勾（照舊 1 次點擊）、拍照估算、手動輸入；另有「其他」。熱量環與今日入口卡改顯示實際攝取，並寫出還差多少 kcal、蛋白質還差幾 g。資料：`state.v4.nutrition.entries = { 遊戲日: [{ id, at, slot, name, kcal, proteinG, fatG, carbG, source }] }`，每天最多 20 筆；一餐有實際紀錄就忽略該餐打勾。照片在 App 內縮到長邊 1024 的 JPEG，送同網域 `/api/meal`，照片不存任何地方。離線、逾時、額度用完、不是餐點都退回手動輸入。CACHE v39 → v40。踩坑：① Vercel AI Gateway（Claude）要先綁信用卡才回應（403 customer_verification_required），所以改用 Cloudflare Workers AI 免費額度；備援函式留在 `tools/deploy/api/meal.js`，沒有上線。② Workers AI 的 llama-4-scout 會回壞掉的 JSON 與亂碼品名、gemma-4 要 45 秒；mistral-small-3.1 約 7–10 秒且穩定，設為第一順位，並強制 JSON schema。③ 相機 input 不要加 `capture`，否則 iPhone 不能從相簿選。④ 429／502 時瀏覽器自己會印一行 console error，e2e 要設 `guard.allowConsoleErrors`。

2026-11-19 營養外觀改版（分支 feat/nutrition-ui）：Cross「UI不夠美觀」。營養有專屬主色 `--nutri`（萊姆綠，文字用 #3F6212，白底 7.1:1）；今日入口卡改成與習慣列同款（圓形碗圖示＋外圈顯示今天已打勾比例，但不是 `.habit`，不算習慣）；營養頁頂部改成熱量環＋三大營養素熱量比例條（由目標克數換算 21%／24%／55%）；5 餐改成清單列、左圓圈打勾；體重加最近 28 天內的趨勢線（原生 SVG，從第一筆畫到今天，少於 2 筆不畫）與依建議著色的提示框；調整規則收進可展開的「每週怎麼調整」。邏輯、資料、ID 都沒變。CACHE v38 → v39。踩坑：淺灰底（--fill）上的 --ink-3 只有 4.28:1，小字要用 --ink-2。

2026-11-19 營養工具卡（PR #35，已 merge）：Cross「把這個營養指引做進去 daily ten介面」。今日頁新增營養入口卡（每天 3,400 kcal、蛋白質 175 g、脂肪 90 g、碳水 470 g、已打勾 kcal）→ 畫面 `s-nutrition`：5 餐逐餐打勾（1 次點擊、再點取消、以遊戲日為 key 所以 04:00 換日後自然重置）、早上體重 1 欄、7 天平均、每週調整建議。CACHE v37 → v38。踩坑：畫面開著跨過 04:00 時，不能用畫出來當下的日期寫入——體重用點記錄當下的遊戲日存，打勾若發現日期已換、第一次點擊只重畫（獨立把關者第 1 輪抓到，已有 2 條 e2e）。

| 決策／假設 | 內容 |
|---|---|
| 定位 | 營養是工具卡，不是第四個習慣：不改三環、XP、連續天數、成就（單元測試比對 summarize 結果完全相同）。分頁仍是五顆，營養從今日頁進入。 |
| 資料 | 數字只在 `data/nutrition.json`；計算在 `js/game/nutrition.js`（純函式）；紀錄在 `state.v4.nutrition = { meals: { 遊戲日: [餐 id] }, weights: [{ date, kg, at }] }`。舊資料沒有這欄 → `fillMissing` 補空值（只改記憶體，開 App 不寫入）；容器仍是 v3，備份／匯入原樣帶著走。 |
| 每週變化 | 最近 7 天平均 − 前 7 天平均（滾動區間，四捨五入到 0.01 kg 再比較）。 |
| ⚠️ +0.4 到 +0.5 kg | 原文沒寫，視為「不動」；剛好 +0.5 也不動（原文是「高於」）。 |
| ⚠️ 資料不足 | 第一筆到今天未滿 14 天，或任一個 7 天區間少於 4 筆 → 只顯示「再記幾天」，不給加減建議。 |
| ⚠️ 連續 2 週 | 需要 3 個 7 天區間（21 天）才判得出；只看得到 1 週偏低時顯示「先不動，再觀察 1 週」。 |
| ⚠️ 建議只顯示 | 不會自動把每日目標改成 3,550 或 3,250；要改就改 `data/nutrition.json`。 |
| 不放進 App | 醫療相關內容、訓練頻率與睡眠建議、90 kg 目標日期（契約「不做」；App 有公開網址）。 |
| 文案 | 範例餐照契約逐字用「牛乳」（台灣口語多說「牛奶」，未改）。Jev 未執行；`tools/jev/rules-fallback.json` 不存在，改用 `tests/nutrition.test.mjs` 的禁用字測試＋`check:glossary`。 |

踩坑：① 本機 Playwright 1.56.1 要 Chromium 1194，環境只有 1243 → 用 `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` 跑。② CLAUDE.md 的 D22「低輸入模式」是開發流程（QA PASS＋CI 綠燈即 merge），不是 App 內的模式；契約 STOP 5 的「低輸入模式下可用」以原則 3（每個打卡 1 次點擊、不用選）驗證。③ e2e 的 `page.addInitScript` 在 about:blank 讀 sessionStorage 會丟例外並被守門抓到；多個 fixture 輪流測要各開一個 context。④ 舊欄位 `body.weight`（v3 容器）與新的 `v4.nutrition.weights` 並存不合併，舊欄位目前沒有畫面。

2026-11-04 redo-v1（分支 redo/v1-habits）：依 Cross 2026-11-03 指示全面重做——三個習慣改為健身房 4 次／週、晨間伸展 15 分／天、每週 1 件新事物；UI 照主流習慣養成／健身 App 版型重寫（今日主行動卡＋三個習慣列＋本週三環＋週條；健身房 Hevy 式組數表＋休息計時；伸展引導倒數；探索任務卡；進度 KPI／熱力圖／PR／成就；設定）。示範影片改用 YouTube Shorts（22 支，搜尋頁觀看數最高且相關，/shorts/ 皆實測 200）；舊 AI 影格 media/exercises（76MB）與舊訓練／睡眠／Boss／AFT 畫面全部移除。資料：localStorage key 與 v3 容器不變，新資料在 state.v4；Phase 0／1 的健身房組數、伸展、探索自動搬入。快取 v35。測試：node 單元 16、Playwright 353 全綠（本機），check-repo／glossary 通過。踩坑：Node 測試要 TZ=Asia/Tokyo；Playwright 假時鐘下 setTimeout(0) 不會跑（toast 收起後的慶祝要 runFor）；慶祝卡要等復原 toast 收起（先 showToast 再 goTo）。

2026-10-27 v30開發：使用者需要隨時加練HRP、Plank與2英里跑。分支codex/extra-practice-entry基於已發布4852b2d/v29；新增訓練頁三個直接入口，沿用計時／求助／重載恢復。加練只追加成績PR，不標記今日課表完成、不發課表XP、不改週日輪替。實作與獨立QA19項通過、程式審查PASS；Jev判met／supported／ship_after_gates。PR27待完整CI及正式站驗證後合併；v29交付後live報告已納入本分支。

2026-10-27 已交付v29：PR26合併4852b2d，正式網址與daily-ten-v29驗證PASS。完整CI40359682971：1040通過／8略過；正式375px隔離Chrome41圖解碼、HRP求助與重載保留1:53、跑步草稿18:42保存、離線開新圖、頁面錯誤0。41套AI姿勢影格覆蓋71/71，真人影片0。新無帶拉日刪兩毛巾組與休息、舊checkpoint不變。Jev8原圖4usable／4repair，獨立再審接受但保留異議，五面向partial；不宣稱需求全部完成。交付後證據reports/live-v29-2026-10-27.{md,json}與本段尚未提交，下一輪保留；主程式均已上main，勿重做。剩iPhone系統回收／主畫面離線與背景音訊需真機，後續可依實際使用回饋調整課表與影格流暢度。


2026-10-22 最新交付：PR #25合併201032b，正式v28與14新圖、唯讀歷史、求助續練／重載實測PASS，頁面錯誤0。CI及本機皆1016通過8略過。33套63/73，10缺片、完整影片0，Jev五面向partial。交付後報告reports/live-v28-2026-10-22.{md,json}本機未提交，下一分支保留。繼續補HRP／跑步，毛巾下拉名稱與屈肘提示矛盾待整理；六個反覆生成失敗的提踵／死蟲／肩外旋已向使用者詢問授權連續影片連結，回答前不硬上架。


2026-10-22 v28 最終獨立QA PASS：25互動、33repo、7media與4feedback檢查通過；進階37另通過。Jev1.14直接檢視14原圖，12usable、pike與superman為repair（獨立再審保留明確限制），摘要五面向partial、ship_mvp機率.95。PR #25已建立，接下來完整CI綠燈才merge，正式站仍v27直到部署完成。見reports/jev-v28-2026-10-22.md。


2026-10-22 本批候選版本 v28：新增每組回報唯讀歷史，可從目標卡直達、篩選動作／近28天／全部並返回。保留零次、負向與未完成回報，不改資料或XP。新增14套16格AI影格，合計33套、63/73精確名稱，仍缺10個名稱、完整影片0。手機求助改為獨立捲動內文與占實際空間的關閉頁尾，避免遮住控制。待最終QA／Jev／完整CI／正式站驗證；不是全部媒體完成。


2026-10-20 整批完成迭代：從 main4cc696f／正式v27 接續，分支codex/training-review-and-guides。新增每組回報唯讀歷史、動作與日期篩選、訓練目標直達及返回，保留未完成／負向回報並明示與完成課表不同。並行製作高頻缺片；目前仍19套45/73，不能把候選當已交付。預定v28，待素材接受、獨立QA／完整CI／Jev／正式站驗證後一次合併。


PR #24 阻力標記：獨立 QA PASS，新增瀏覽器8項、相關19項及純規則／資料41項通過；資料層另295項相容性通過。Jev1.13公開摘要判ship_mvp0.96、五面向皆partial，不是直接操作或完整需求完成認證。完整CI與正式v27驗證待完成。見 reports/qa-resistance-feedback-2026-10-19.md、reports/jev-resistance-feedback-2026-10-19.md。


2026-10-19 阻力標記迭代：PR #23 已合併4e0fc42、完整CI994通過8略過，正式v26恢復／換側驗證通過。新分支 codex/band-resistance-feedback 為三類編號彈力帶工作組加入選填阻力標記，同標記才累積次數進階證據；不換算公斤、不自動認定阻力變大。今天的新標記不重算當堂目標，checkpoint固定序列。舊資料無欄位仍有效，新欄位預定可隨備份往返。快取v27；媒體維持19套45/73，28缺示範、完整影片0。


PR #23 獨立 QA 42/42 通過（新增 6 項），repo／用語表／媒體檢查通過。Jev 1.13.0 根據公開摘要判 ship_mvp 0.88、五面向皆 partial，未直接操作 App；完整 CI 與正式 v26 待驗。見 reports/qa-training-flow-2026-10-19.md、reports/jev-training-flow-2026-10-19.md。


2026-10-19 接續：PR #22 已合併 `086efed`，完整 CI 988 通過／8 略過，獨立 QA 36 通過。當前 `codex/training-side-cues` 修三項已重現問題：雙側計時伸展中點缺換側提示、恢復日 15 秒換組被前後各加 8 秒準備、下一步只顯示準備而非動作。預定快取 v26；媒體仍十九套、45/73，缺 28、完整影片 0。提踵素材仍為候選，未納入本輪。


PR #22 本輪獨立 QA PASS，36 項相關回歸通過（新增 6 項）；repository、用語表、媒體 7 項及進階 27 項通過。Jev 1.13.0 只讀公開摘要判 ship_mvp 0.93、五面向皆 partial，尚未直接檢查 App；完整 CI 與正式 v25 驗證待完成。見 reports/qa-upper-back-media-2026-10-19.md 與 reports/jev-upper-back-2026-10-19.md。


2026-10-19 本輪新增彈力帶開肩、踩腳側平舉、俯臥 Y 舉與 T 舉四套 AI 16 格影格，共十九套本機 PNG。普通循環 3 秒；慢速 T 舉採同素材、獨立 4 秒節奏。精確覆蓋 45/73，仍缺 28 個名稱；完整真人影片仍為 0。開肩只由雙手持帶，側平舉踩腳固定，不需居家外部固定點。Y／T 保持胸腹接地、小幅抬臂，有輕微逐格比例漂移，不能稱為真人影片。快取 v25。


## 2026-10-19 下肢與核心影格

PR #20 已合併，CI 977 通過／8 略過與 27 項純規則通過；正式 v23 四種新動作載入、個別目標及實際訓練序列確認，見 `reports/live-v23-2026-10-19.md`。新分支加左右分腿蹲各一套 16 格（3 秒下／上完整循環）與前臂平板支撐進入／維持／退出影格。平板中間影格延長停留、明示為靜態保持而非快速反覆；實際秒數依訓練計時器。動作庫分左右兩列，沒有把一般分腿蹲模糊映射到單側。十五套覆蓋 38/73、仍缺 35、完整影片 0，快取 v24。最新 Jev 公開摘要判 ship_mvp 0.91、五面向皆 partial，未直接操作 App，見 `reports/jev-lower-core-2026-10-19.md`。左分腿蹲原稿第 16 格空白已用 ImageGen 修復後才採用；死蟲式連兩次修正仍無清楚對側配對，未納入。

## 2026-10-19 PR #20 啟動回退修復

完整 CI 找出個別動作進階靜態依賴可選的 game/day.js，導致該模組 404 時核心訓練也無法啟動。日期驗證與日數算術改為進階模組內的純函式，保留嚴格 ISO 日期語義、不讀取目前時間，恢復遊戲層失敗時仍可用基準課表的契約。最終驗證以 `reports/qa-progression-bootfix-2026-10-19.md` 與最新 PR CI 為準；不能把前次局部 PASS 當作完整 CI 已通過。

## 2026-10-18 個別動作次數進階

PR #19 已合併，正式站確認 v22，CI 969 通過／8 略過。新分支 `codex/per-movement-rep-targets` 以近 28 日同變式主動回報推導本次工作組次數；兩個已完成日期具完整輕鬆達標組，每組 +1，最多本級基準 +2 且有動作上限。負向回報即使未完成課表也在次日回基準；今天紀錄不重算今天，D6 降量不加量。不同變式、左右側、器材不借用；規則見 `docs/TRAINING-PROGRESSION.md`，數值全在 game.json。目標卡顯示基準→本次及原因，估時與實際 reps 同步；active checkpoint 固定當堂序列。合法加一輪的重複組可算同日一次，不可用重複第 1 組或虛構組號代替第 2 組。新增純規則測試列入 CI。正式站另重現 PNG 下載 43.8 秒被舊 15 秒載入逾時中止，修成 15 秒提示、120 秒才失敗，保持同請求及返回功能。Jev 1.13 對公開個別動作進階摘要判 ship_mvp 0.97，五面向仍 partial；不含後續慢網路修復，見 `reports/jev-training-progression-2026-10-18.md`。僅使用現有 trainingFeedback，沒有新持久資料欄位；快取 v23。

## 2026-10-18 免固定點與雨天動作影格

PR #18 Boss 中斷恢復已合併，正式站確認 v21，完整 CI 961 通過／8 略過。本分支新增踩腳彈力帶肩上推、羅馬尼亞硬舉、原地快走及側步開合四套 AI 16 格影格；精確覆蓋 32/73，仍缺 41 個名稱，完整真人影片 0。兩個彈力帶循環約 3 秒；雨天左右循環約 2.4 秒，僅示意而不代算次數。示範依解碼後自然比例顯示，避免非 3:2 原圖拉伸。影像仍有局部比例抖動與收腳轉場，不能稱為平滑真人影片。四張本機資產加入 v22 預快取；本輪不變更課表處方、使用者資料或 XP 規則。來源與提示見 `docs/MOTION-PROMPTS-2026-10-18.md`。Jev 1.13 根據公開交付摘要判為 ship_mvp（0.97），五個面向仍 partial；未直接檢視圖片／操作 App，見 `reports/jev-motion-coverage-2026-10-18.md`。

## 2026-10-16 Boss 測驗中斷恢復（開發分支）

PR #17 載入重試修復已合併，完整 CI 950 通過／8 略過。當前 `codex/boss-session-recovery` 補上暖身後 HRP 剩餘時間、平板經過時間及未送出成績的本機檢查點。中斷後暫停恢復，離開畫面的時間不計入測驗；只在明確儲存結果時寫入 PR／訓練紀錄。曾中斷的測驗會明示分段計時，PR 保留原測驗日期、訓練紀錄／XP 計入提交日；儲存失敗可重試同一筆提交，固定 24 小時後草稿失效。快取 v21，示範覆蓋仍為 18/73。

## 2026-10-16 示範載入與重試（開發分支）

PR #16 已於 2026-10-16 合併並確認正式網址為 v19，八套影格覆蓋 18/73 個課表名稱，完整影片 0。影格現在先載入及解碼後才顯示，失敗或 15 秒逾時可原位重試同一本地網址；關閉會清除計時與回呼，減少動態效果設定仍保持暫停。快取 v20；覆蓋率不因載入修復增加。

## 下一輪連續影格與手機求助視窗（開發分支）

新增貓牛式、跪姿伏地挺身、90/90 髖旋轉與深蹲蹲坐四套 AI 16 格本地影格；課表精確名稱覆蓋從 11/73 提高到 18/73，完整真人影片仍 0。鴿式候選因左右換側不清楚而退件。動作說明的返回按鈕固定在手機視窗底部，避免長內容時必須先捲動才能回訓練。Service Worker 快取 v19。以下為上一版 MVP 的歷史狀態。

## 2026-10-13 連續影格試作與使用者決策

使用者決定由自己判斷動作示範，專業審核不再作為本輪發佈閘門。標準伏地挺身、控制深蹲、臀橋、腳底固定彈力帶划船已有本地 AI 生成的 16 格順序影格，可在原位播放、慢速、逐格及重播；與完整真人影片分開登錄。其他動作仍顯示缺片；正式影片維持 0。快取升至 v18 並預快取四張影格；iOS 真機恢復與完整影片覆蓋尚未驗證。以下較早紀錄中「專業審核為發佈門檻」已由本段決策取代。

## 2026-10-13 近七日訓練證據與原位安全略過（草稿 PR）

訓練分頁現在列出推、負重拉、蹲、髖伸近七日各有幾天達到至少兩組的自願回報；只計已完成的主課表、達標次數、姿勢穩定且無疼痛的工作組。手動強度升級除原本七日出席與 21 日 PR 外，也要求四組各有兩個達標日；舊紀錄沒有這些回報時不推算為達標。無帶的超人式划船／毛巾下拉不算負重拉，核心與伸展目前沒有可靠回報，不列入升級證據。訓練中的動作說明缺片時，可在同一視窗略過**當前動作**，計時保持暫停、略過後不記完成或 XP；準備與休息階段不顯示此捷徑。Service Worker 快取升至 v17。影片仍是 0 個已審核，不能作為安全教學版發佈。

## 2026-10-13 每組回報與影片清單（草稿 PR）

訓練中的次數動作可選擇回報實際次數、費力、姿勢與疼痛；疼痛或姿勢不穩立即停止，無完成紀錄與 XP。近期不佳回報會阻止手動升級；近七日四類工作組證據由上段規則計算。影片清單由所有課表與 Boss 測驗產生：73 個精確名稱、0 個審核片，CI 會擋住過期清單或失效對應。見 [媒體清單](./reports/exercise-media-coverage.md)與[本輪 QA](./reports/qa-training-2026-10-13.md)。本分支仍未達安全教學發佈門檻。

## 2026-10-13 課表項目調整（同一開發 PR，尚未發佈）

依居家無固定點、肌群刺激與可理解劑量的回饋，週課表改為週一／四推、週二下肢、週三拉、週五短版下肢＋拉力補強、週六恢復、週日 Boss；無帶模式明說只提供低阻力上背控制。肩日移除疲勞後的高難度收尾，下肢日移除自動跳蹲；雨天預設原地快走與側步，組間休息可加 20 秒並隨本機檢查點恢復。這些是開發版處方，沒有經專業審核，也沒有完整動作影片；不得合併為安全教學版。設計依據與剩餘門檻見 [路線圖](./docs/TRAINING-REBUILD-ROADMAP.md)。

## 2026-10-12 訓練重整開發分支（尚未發佈）

`codex/rework-training-mvp` 從 GitHub `main` @ `9cfe82f` 開始。依 Cross 五項訓練體驗回報，已修改訓練內求助暫停／返回、重載後的本機檢查點、七日重點區塊、明確時間加總與無固定點替代；詳見 [訓練重整路線圖](./docs/TRAINING-REBUILD-ROADMAP.md) 與 [獨立 QA](./reports/qa-training-2026-10-12.md)。線條動畫已從訓練與求助畫面移除；離線影片播放器已接入，但審核清單是空的。這個分支**未達發佈條件**：完整離線動作影片 0、未經真人專業審核，iOS 頁面回收後恢復與 Boss 測驗計時未經真機驗證。TypeSafe Jev 的實際判斷見 [報告](./reports/jev-training-2026-10-12.md)。下方歷史記錄描述舊主線，不能當作本分支的安全驗收。

更新：2026-10-05（Asia/Tokyo，V1 亮色＋三環＋早安打卡）。本檔描述 GitHub repo 的現況；開發原則、決策 D1–D26 與 Milestones 以 [CLAUDE.md](./CLAUDE.md)、[PLAN.md](./PLAN.md) 為準。Cross 記得的 Codex 版（有影片、對標其他 App）**沒有找回**；2026-09-28 Cross 決定把兩者當作**新功能重建**（內建示範動畫＋[COMPETITORS.md](./COMPETITORS.md)），不稱為恢復舊版。若日後找到舊版，只當參考比對，不覆蓋現有實作與資料遷移。部署狀態、個人訓練成果及真機表現若無證據，一律視為未驗證。

## 版本來源與待找回產物

| 來源 | 已確認內容 | 界線 |
|---|---|---|
| GitHub repo（2026-09-28） | 內建示範動畫（`demos.js`）、訓練畫面與 SETUP 動作庫、`COMPETITORS.md`。 | 新做的功能，不是舊 Codex 版的恢復。 |
| Cross 指出的先前 Codex 開發對話 | Cross 記得做過有影片、對標其他 App 的版本。 | 未找回（GitHub 五個 PR、Drive 搜尋皆無）。Cross 已決定重建，不再以找回為前提。 |

## Project goal

建立一個低摩擦、可安裝且可離線開啟的個人訓練 PWA：用星期自動選課、語音／提示音計時、最低劑量維持出席習慣，記錄 streak、XP、身體指標及測驗成績。訓練同時兼顧增肌與跑步，不盲目增加體重。

專案自選的數字終點線是美國陸軍 AFT **男性 17–21 歲**計分表中三項各 60 分：HRP 15 下、Plank **1:30**、2 英里跑 **19:57**。[官方計分表（2025-06-01 生效）](https://www.army.mil/e2/downloads/rv7/aft/AFT_Scoring_Scales_250601.pdf)。正式 AFT 有五項；本產品只追其中三項，L5 或三項達標都不代表正式測驗通過。App 未依年齡切換門檻。

## Verified facts

- **現行產物**：無框架、無 build 的 PWA。`index.html` 只剩 markup；樣式在 `css/tokens.css`＋`css/app.css`（V1 亮色；訓練計時與完成畫面維持暗色）；程式是原生 ES modules：`js/app.js`（開機）、`js/ui/*.js`（各畫面、三環、早安打卡、計時引擎、課表）、`js/game/*.js`＋`js/habits/*.js`（遊戲引擎，純函式）、`js/state/*.js`（資料層）；規則數值在 `data/game.json`。分頁：今日／訓練／統計，設定在今日右上齒輪。`demos.js` 是 App 與展示頁共用的示範動畫（classic script）；`mockup.html` 是靜態展示，不讀取使用者紀錄。`sw.js` 快取 v11（V2a），預快取全部 App 檔含 `data/game.json`（CI 檢查清單完整）。repo 有 Playwright 測試與 GitHub Actions CI（M1 起）。
- **動作示範**：53 個線條動畫，涵蓋所有課表步驟（L1–L5 × 有帶／無帶 × 三組伸展 × 三種區塊 × 加練／恢復／保底／雨天）。步驟名稱以 `DT_DEMOS.keyFor()` 的關鍵字表對應，順序敏感（例：「深蹲蹲坐」「靠牆深蹲」要排在「深蹲」前）。計次動作的動畫週期 = tempo 秒；休息／準備／換組播下一個動作。SETUP 保留 YouTube 搜尋連結當「真人」補充。
- **狀態**：`daily-ten-state` 存在裝置 localStorage；若環境提供 `window.storage`，程式也嘗試讀寫（D14，M3 評估移除）。M1 起為 **state v3**：保留 v2 全部欄位（level、XP、streak、sessions、六種 PR、七種 body、profile、設定），新增 `habits.sleep/explore`（預設探索項目 DJ）、`goals`（身分宣言）、`phase`（P1）、`game`、`meta.lastBackupAt` 與就寢／起床設定，數值留給 M2a。v1／v2 載入時遷移，冪等；`game` 物件存在即視為已遷移（D12）。M1 期間 legacy `xp`、`streak` 仍是真實來源，每次存檔**複製**到 `game`（不累加）。讀不出來或格式異常 → 原始字串另存 `daily-ten-state.bak-v{N}`、首頁錯誤卡可下載，不白屏。備份：「下載備份」存成 `.json`（iPhone 走分享選單），只在設定頁、不提醒（D27，Cross 放棄備份；原本的 7 天首頁提醒卡已移除）；匯入：驗證 → 差異預覽 → 兩次確認，壞檔不動現有資料，覆蓋前另存 `daily-ten-state.pre-import`。
- **遊戲規則（V1）**：XP 一律由紀錄推導（`sessions`＋`habits.sleep.log`，依 `data/game.json`），每次重算、不寫入 state。畫面顯示的 XP、等級、連續天數都是推導值；state 裡的 legacy `xp`／`streak` 仍照舊表累加，並複製到 `game`（D12，給舊版 App），**和畫面數字不同**（fixture 例：legacy 406、推導 1760），分析備份時要用推導值。遊戲日 04:00 換日，新的訓練紀錄也用遊戲日。早安打卡 04:00–12:00、一個遊戲日一筆；每筆存打卡當下的目標 `target`（之後改設定不重算）、改過起床時間另存 `wakeEdited`；加一輪記 `sessions[].plus: true`。`phase.startedAt` 缺少時載入補上（下次存檔才寫入）。這些都是選填欄位，state 仍是 v3。8 條規則的拍板與理由在 `data/game.json` 的 `_notes.decisions`。**V2a（d9–d15）**：Perfect Day＝當日已解鎖支柱全完成（P1＝動＋眠，保底版也算）→ +30 進 `xp.bonus`；Freeze 跟著 train 連續天數，實際做滿 7 天得 1 張、最多 2 張，只有整段缺口都補得起才自動使用，補上的天接起連續但不算天數，由紀錄推導、回溯套用（上線當天連續天數只會變多）；D6 降量依當天打卡：睡眠 <360 分或熄燈晚於（就寢目標＋windowMin）90 分以上 → 當天課表降一級（最低 L1），一鍵恢復寫 `game.deload.restoredOn`；D19 中斷後第一個有完成的日子拿回歸徽章，3 天內第一個 2 支柱日基礎 XP ×1.5（一次）；等級含 bonus。慶祝與升級卡「看過」記在 `game.seen`（開 App 只改記憶體，下次存檔才寫入）。90 天 sim：`node tools/sim/run.mjs`（三人設、10 條判準）。
- **一週節奏**：週一／四肩推，週二／五下肢，週三拉與加練，週六三組伸展恢復，週日十動作暖身後輪替 HRP／Plank／跑步測驗。A/B/C 伸展組依日輪替。預設有彈力帶；關閉後切回毛巾／徒手替代。
- **劑量**：L1–L5 改變組數、次數與時間；主課表時長由序列計算。L2 有彈力帶週四 22 分鐘、加一輪 33 分鐘；保底版目前各級約 3 分鐘。週日只預估十動作暖身，測驗時間另計，尤其戶外 2 英里跑。
- **紀錄與判讀**：同日重練可把 session 升級為較高 XP，不重複累積 streak；升級需最近 7 日都有 session，且近 21 日任一 AFT PR 達該級門檻。體重趨勢需前後各 7 日有紀錄；心率警示需近 3 日讀數及歷史至少 7 筆。睡眠、PR 停滯、跑步退步等規則目前只是畫面上的手動參考，沒有自動調整課表或熱量。熱量是體重 kg × (33–37) + 250 kcal 的起點估算，不是測得的 TDEE。

## General rules / decisions

1. `index.html` 的實際行為是產品事實；改演算法、時間或文案時，同步檢查 README、mockup、manifest 與 Service Worker 快取版本。
6. **新增或改名課表動作時**，要在 `demos.js` 的 `MAP` 對應一個示範（或新增 `def`），並在 `js/ui/content.js` 的 `VIDEOS`（訓練分頁 › 動作庫）加一列；否則訓練畫面會退回顯示下一個動作。
7. 示範動畫只是示意，不宣稱經專業審核；競品資料要標日期與來源，未在商店頁核對的欄位標「未確認」。
2. `mockup.html` 只展示空白狀態及獨立的中斷／測驗情境；不可把示意畫面當成真實個人紀錄。固定數字要標示對應 level、星期、器材，或明說只是示意。
3. 不把「三項訓練目標」寫成「正式 AFT 通過」，也不把男性 17–21 歲標準冒稱為使用者當前年齡的標準。若要改終點線，先決定目標年齡與用途，再查官方現行表。
4. 一次只記錄當天一個 session 的最高 XP；localStorage 沒有雲端同步。任何可能清除儲存資料的變更，先驗證舊資料遷移與匯入回復。
5. 不以「已通過測試」替代真機安裝、離線重開及實際使用驗證；證據要標明日期與環境。
8. App 檔新增或改名 → 同步 `sw.js` 的 `ASSETS` 並把 CACHE 版號 +1（CI `check-repo` 會擋漏列）。ES modules 必須經 http(s) 開啟，不能用 file://。
9. 資料結構變更必須走 `js/state/`（schema 版本＋遷移步驟＋舊資料 fixture＋單元測試），由 data-guardian 負責；UI 只透過 `store.js`／`backup.js` 的 API 存取 state。
10. V1 起，game-designer＋data-guardian 依契約拍板的遊戲規則寫在 `data/game.json` 的 `_notes.decisions`（d1–d8），Cross 可推翻；推翻就改資料檔並記錄在本檔。
11. 只新增**選填**欄位、舊資料不受影響時不升 schema 版本，但仍要驗證規則＋fixture＋單元測試（V1：`sessions[].plus`、睡眠紀錄的 `target`／`wakeEdited`）。
12. D27（Cross 2026-10-06）：放棄備份。今日頁不顯示備份提醒與匯入卡、舊網址搬家卡不含備份步驟；設定頁保留下載／匯入；D25 週報暫停（排程 `enabled=false`，Cross 說「恢復週報」才重開）。

## Completed work

| 時間 | 已合併的工作 | 證據 |
|---|---|---|
| 2026-07-11 | v0.1 App 加入 PWA manifest、Service Worker、圖示。 | commit `addc5be` |
| 2026-08-17 | 加入獨立展示頁。 | PR #1 |
| 2026-08-20 | 加入週輪替加強區塊、BODY 指標、營養估算、state v1→v2 遷移。 | PR #2 |
| 2026-08-20 | 預設彈力帶，加入無帶切換及拉／肩推／後鏈動作；展示頁改為空白資料。 | PR #3，合併後 `main` 為 `e7eda111` |
| 2026-09-28 | 核對 GitHub 當時的程式與文件，修正展示／時長／AFT 門檻文案，補資料充足條件與限定快取清理範圍；建立本檔與 handoff。 | PR #4、`789b1af`；只代表 GitHub 版 |
| 2026-09-28 | 追查 Codex 影片／競品版未果，標註來源缺口。 | PR #5、`37dd40e` |
| 2026-09-28 | 重建為新功能：`demos.js` 53 個離線示範動畫、訓練畫面同步播放、SETUP 示範視窗、展示頁動畫、`COMPETITORS.md`；SW 快取 v5。 | PR #6、`ec87e03` |
| 2026-10-02 | 專案指示檔（CLAUDE.md、PLAN.md、`.claude/`）進 repo；README／HANDOFF 改為 `cc4wang-ui` 網址（D10、D11）。 | PR #7、`8261c3f` |
| 2026-10-02 | **M1 地基**：拆 ES modules＋設計 token（行為零變更）、state v3＋遷移、載入失敗保護、備份下載＋7 天提醒、匯入驗證／預覽／二次確認、台灣用語表檢查、Playwright＋CI、SW v6。 | PR #8、`3feb97c`；驗證見下 |
| 2026-10-03 | **D23 自動更新**：開啟／回前景檢查新版、閒置才重新載入（訓練、匯入預覽、輸入中不打斷）、舊頁面由 SW 導向、SETUP 顯示 App 版本；D22 低輸入模式與 `docs/ITERATION.md`；`check-repo` 改為比對 main 的 CACHE；SW v7。 | PR #10；`reports/qa-d23-1.md` PASS |
| 2026-10-03 | **D24 搬到 Vercel**：正式網址 `daily-ten-app.vercel.app`（轉送 GitHub Pages）、舊網址搬家卡、新網址匯入卡、`check-repo` 的新網址與 `.vercelignore` 規則；D25 週報排程；SW v8。 | PR #11；`reports/qa-d24-1.md` PASS |
| 2026-10-05 | **V1 亮色＋三環＋早安打卡**（D26）：亮色外觀、分頁今日／訓練／統計＋右上設定、三環＋中央「Lv N」、「下一步」主按鈕、早安打卡（D17、D18 漸進、10 秒復原、可改熄燈／往前改起床）、AFT 自選目標差距卡；engine 第一刀（`data/game.json`、04:00 遊戲日、XP 由紀錄推導、等級、P1→P2 條件與探索閘門）；舊功能全部搬進新分頁；畫面層等價比對退役（保留訓練畫面家族與課表規則）；SW v9。 | PR #12；`reports/qa-v1-1.md`、`reports/qa-v1-2.md` |
| 2026-10-06 | **D27 放棄備份**（Cross：「把首頁備份檔的部分 我放棄備份」）：今日頁拿掉 7 天備份提醒卡與新網址匯入卡；舊網址搬家卡改 2 步（打開新網址、加入主畫面），不提備份；設定頁保留下載／匯入；週報排程暫停；SW v10。 | PR #13；`reports/qa-d27-1.md` PASS |
| 2026-10-07 | **V2a 遊戲核心**（D28）：Perfect Day＋慶祝卡、升級卡、Freeze、D6 降量卡（課表自動降一級、一鍵恢復）、D19 回歸任務（徽章、×1.5）、完成畫面加成說明；engine 規則 d9–d15；`game.seen`／`game.deload` 選填欄位＋寫入 API；90 天 sim（三人設、10 條判準）；SW v11。 | PR #14；`reports/qa-v2a-1.md` PASS |

## Lessons learned / pitfalls

| 坑 | 已採取的處理 |
|---|---|
| 初期 15 分鐘徒手方案的拉與可加載垂直推不足，增肌劑量偏低。 | PR #2 增加週區塊與 2–3 組；PR #3 引入彈力帶與替代開關。 |
| mockup 曾使用虛構 streak／PR，容易被誤認為真實進度。 | PR #3 清空假紀錄；保留中斷與測驗的獨立情境示意。 |
| 文件寫保底 2 分鐘、週日跑步只估 3 分鐘、Plank 表寫 1:25；與現行序列／官方門檻衝突。 | 保底改依序列顯示約 3 分鐘；週日只報暖身時間；Plank 統一 1:30。 |
| Setup 舊文案仍稱器材只有毛巾；manifest 仍稱徒手。 | 與預設彈力帶及無帶替代模式對齊。 |
| Service Worker 原本會刪除同源的所有其他 cache。 | 僅清除 `daily-ten-v*` 舊版本；本次快取版號 v4。 |
| 健康規則文字說「連續 14 天／連 3 天」，舊判讀對零星資料也可能給結論。 | 體重兩個 7 日區間各需 7 筆；心率近 3 日需 3 筆、歷史需至少 7 筆，文案說明是均值。 |
| 把 GitHub `main` 當成所有 Codex 工作的最後版本，漏掉 Cross 記得的影片／競品版本。 | 撤回「唯一最新版」的說法；找不回後由 Cross 決定重建為新功能，文件明寫不是恢復。 |
| 內嵌 YouTube 影片會破壞離線承諾，且本環境無法驗證特定影片存在。 | 改用自製線條動畫；YouTube 只留搜尋連結。 |
| SVG `vector-effect` 不會從 `<g>` 繼承，縮放後線條變粗。 | CSS 寫在 `.dm-fig *`。 |
| 舊匯入流程遇到格式錯誤的檔案，會把 `null` 寫進 localStorage（等於資料遺失）。 | M1 改為先驗證、預覽差異、兩次確認才覆蓋；壞檔只顯示錯誤，覆蓋前另存 pre-import。 |
| 舊版 SW 快取的 App 讀到 v3 會把 `version` 改回 2，再記一次訓練。 | 以 `game` 物件判斷已遷移；legacy→game 用複製不用累加（fixture `v3-reverted-to-v2`：XP 406，不是 802）。 |
| 拆成多個 module 後，預快取少列一個檔，離線冷啟動就會缺 module。 | CI `check-repo` 比對 `ASSETS` 與實際檔案；SW install 用 `cache:'reload'` 避免新 HTML 配到舊 module；開機包 try/catch，module 載入失敗顯示啟動失敗卡、不白屏。 |
| 匯入的「確認匯入」快速點兩下會一次套用，二次確認形同虛設（qa-checker 第 1 輪發現）。 | 第一次按後 1 秒內的點擊一律忽略，超過 1 秒、10 秒內再按才套用；外觀不變。 |
| PR #0（指示檔）尚未 merge 就開始 M1。 | M1 分支疊在 PR #0 分支上；Cross 授權後由 Claude merge PR #7，M1 PR 對 main 的 diff 只含 M1。 |
| 用 symlink 共用 `node_modules` 時，`.gitignore` 的 `node_modules/` 不會排除 symlink。 | 改成 `node_modules`（不加斜線）。 |
| M1 上線後 Cross 手機上仍是舊版：SW cache-first，第一次開啟先給快取的舊版；iPhone 從背景切回不算重開，所以一直停在舊版。M1 外觀刻意不變，也很難看出差別。 | D23：開啟／回前景時檢查新版，閒置才自動重新載入（訓練中不打斷）；不認得新協定的舊頁面由 SW 直接導向新版；SETUP 顯示 App 版本。 |
| `check-repo` 寫死期望的 CACHE 版號，每次改版都要手動同步。 | 改成比對 main：分支改了 App 檔，CACHE 就必須大於 main 的版號。 |
| 本環境的 git 權限不能刪除遠端分支（403）。 | 已合併的 6 個舊分支保留，不影響功能。 |
| Vercel 用 MCP 建專案連 GitHub 回 400「需要先安裝 GitHub integration」，但同帳號其他專案已連 GitHub。 | Vercel 的 GitHub App 是「只限選定 repo」，daily-ten 不在清單；要 Cross 在 GitHub 的 App 設定把 daily-ten 加進去（本環境無法代辦）。 |
| 換網址時 localStorage 不會跟著走；iPhone 主畫面 App 與 Safari 的儲存也分開。 | 搬家只靠備份檔：舊網址搬家卡下載備份 → 新網址主畫面 App 的匯入卡（沿用驗證、預覽、兩次確認）。用 Safari 開舊網址時資料是空的，搬家卡會提醒改從舊圖示打開。 |
| 搬家模組原本叫 `js/ui/move.js`，和之後「動 Move」支柱的 `js/habits/move.js` 撞名。 | 改名 `js/ui/relocate.js`。 |
| Vercel 帳號的 GitHub 連線綁在另一個 GitHub 帳號；daily-ten 在 cc4wang-ui，Vercel 看不到。`github-limited` 部署回 `git_info_fail`。短網址 `daily-ten.vercel.app` 已被別人使用；團隊預設保護會擋正式網址。 | 專案不連 GitHub，用轉送（external rewrite）指向 GitHub Pages，零手動部署；網址用 `daily-ten-app.vercel.app`；保護改為只擋預覽、不快取轉送內容。 |
| 三個 subagent 同時跑，兩次撞到帳號用量上限，進度停在未 commit 的 worktree。 | 用 SendMessage 讓原 agent 從 transcript 接續；長任務先 commit 一次 wip 再跑全套；每個 agent 只 commit 自己的檔案，Orchestrator 用 cherry-pick／fast-forward 整合。 |
| UI 先用替身（stub）開發，替身的回傳形狀比真的 engine 少（`buildCheckIn` 失敗時的 `ok:false`、AFT 門檻的欄位名）。 | 整合後安排第二輪接線，專門處理形狀差異；替身不得 commit。 |
| XP 改由紀錄推導後，匯入預覽仍顯示 legacy `xp`／`streak`，和畫面數字不一致（QA 第 1 輪 BUG-1）。 | 預覽只列儲存的事實（版本、課表強度、紀錄筆數、最後訓練日、最後備份）；XP、連續天數一律用 engine 推導值。 |
| 一個 agent 用 `pkill -f "playwright test"` 停自己的測試，順便停掉另一個 agent 的測試。 | 只停自己的 PID；多個 agent 同機跑測試時各用不同 port。 |
| Freeze 由紀錄推導，會回溯補上過去的缺口；上線當天 fixture 的連續天數從 12 變 19。 | 只會變多、不會變少，符合「不懲罰」；若要只從某天起算，`data/game.json` 加起算日即可。 |
| 開 App 時初始化「看過」欄位若直接存檔，會違反「第一次開 App 不寫入」，也可能在載入失敗時覆蓋唯一的原始資料。 | `ensureSeenInitialized` 只改記憶體（同 `ensurePhaseStarted`），下一次任何存檔才寫入；多傳 `perfectDayDone`，第一次開啟前已完成的 Perfect Day 不補播。 |
| 多個 agent 同機跑 Playwright，預設 port（4477、PORT+1）互撞，出現 EADDRINUSE 或假失敗。 | 每個 agent 指定 `PORT`、`BASE_PORT`、`QA_UPGRADE_PORT`；只停自己的 PID。 |
| `create_trigger` 建的排程帶不進連接器（Google Drive），排程 session 讀不到 Drive。 | 週報排程改綁有連接器的 session。 |
| Playwright 截圖比對的雜訊：fake clock 會讓兩個分頁的動畫相位不同、fullPage 截圖固定分頁列會飄、圓角有 ±1 像素差。 | 載入後先對齊時間、逐屏截圖再拼接、Chromium 加 `--disable-partial-raster`；同版本自比 0 px 後才拿來比對。 |

## Open failures / unverified

- **示範動畫品質**：依一般動作要領繪製，未經教練／物理治療師審核；90/90、鴿式、側平板、俯臥 Y/T/W 等為簡化視角。請 Cross 在真機逐一看過，標出看不懂或不對的動作。
- **競品資料**：來自 2026-09-28 搜尋摘要；App Store／YouTube 在本環境被擋，價格與功能未在商店頁逐項核對。
- **部署與真機**：D24 起正式網址為 Vercel `daily-ten-app.vercel.app`（轉送 GitHub Pages，2026-10-03 上線）；GitHub Pages 是內容來源，舊網址首頁顯示搬家卡。GitHub Pages 已啟用（Actions「pages build and deployment」在 `main` 部署成功，2026-10-02、2026-10-03 v7）；但本環境 proxy 擋 github.io，公開網址能否載入、iPhone Safari 加入主畫面、離線重開、TTS、分享選單「儲存到檔案」仍待 Cross 真機確認（見 M1 PR 真機清單）。
- **測試基礎**：M1 起有 Playwright（資料層單元測試＋e2e）與 GitHub Actions CI；CI 的「拆 module 前後等價比對」以 `ec87e03` 為基準，**M2a 起畫面會刻意改變，需移除或改基準**。自動測試不等於真機驗證與長期訓練成效。
- **產品範圍決策**：是否繼續使用 17–21 歲男性三項門檻作個人挑戰，或改依實際年齡顯示官方分數，需使用者決定。正式 AFT 的另兩項未實作。
- **已知功能缺口**：PR 畫面只顯示成績與固定門檻，沒有自動算差距；睡眠與跑步退步規則沒有自動執行；L5 是 App level，非三項全達標。
- **資料韌性**：M1 已補匯入驗證、差異預覽、兩次確認、備份下載、載入失敗保護與 fixture 測試；仍無雲端備份（原則 1：不做）。D27 起沒有備份提醒；紀錄只在這支手機的主畫面 App 裡，換手機、刪掉圖示或清除網站資料就會遺失。
- **減少動態效果**：示範動畫沒有依 `prefers-reduced-motion` 調整（既有行為，M1 未改），M3 處理。
- **既有用語**：用語表檢查列出 2 筆既有違規（SETUP「時長」、Boss 完成畫面「數據」），依 PLAN.md 屬外觀變更，M3 修正。
- **身體建議**：熱量／訓練文字是一般性的產品假設，不是個人醫療或營養評估；本次只核對內部一致性，沒有臨床驗證。

## 驗證紀錄 — 2026-09-28（本機 Chromium，非真機）

Playwright＋Chromium 1194、375×667 視窗、本機 HTTP：v1 舊資料遷移後 streak 保留；所有課表步驟都有示範（缺 0）；SETUP 每列都有示範；準備步驟顯示 NEXT；第一個動作動畫會動、暫停會停、結束後動畫迴圈清除；示範視窗開關正常、保留 YouTube 連結；SW v5 快取含 `demos.js`，離線重載後示範仍在；HRP 測驗畫面顯示 HRP 示範；無頁面錯誤。展示頁載入無錯誤。**未驗證**：iPhone Safari 安裝、真機離線、TTS 與動畫同時跑的耗電與流暢度、GitHub Pages 公開網址。

## 驗證紀錄 — 2026-10-02（M1；本機 Chromium＋GitHub Actions，非真機）

資料層單元測試 200 項（fixture：v1、v2 真實、v2 缺欄位、v2 型別錯、空陣列、v3、被改回 v2、壞 JSON、四種壞匯入檔）；拆 module 前後與 `ec87e03` 截圖比對（ui-engineer 自測 233＋237 張，除 SETUP 資料備份卡外 0 px）；用語表 self-test 108 項、新增違規 0；`check-repo`（失效網址、SW v6 預快取、前端掃描）通過。qa-checker 獨立驗收：第 1 輪 PASS（266 passed／0 failed，含 e2e 66 項：遷移、訓練全流程、匯入壞檔、備份與提醒邊界、載入失敗、離線、main SW v5→v6 升級路徑、與 `ec87e03` 像素比對 0 px；植入 15 個缺陷全部抓到），GitHub Actions 第 4 次執行同一套全綠；第 2 輪驗收連點保護，見 `reports/qa-m1-*.md`。**未驗證**：iPhone 真機全部項目。

## Last session — 2026-10-04

Cross 放棄搬舊資料（舊網址紀錄很少），直接在新網址從頭開始。Cross 問「為什麼上線版和 mockup 差這麼多」→ qa-checker 差異報告：mockup 之後的 5 個 PR 都是地基，M1 明文畫面零變更、CI 逐像素比對 9/28 版；mockup 55 項中現況有 5、部分 11、沒有 39；計畫缺口（mockup 未進 repo、成就與 5 分頁未排、BODY／PR／設定在 mockup 沒位置、Google Fonts 衝突、探索分鐘數不在 state）。ui-engineer 排程評估三方案；**Cross 選 B（D26）**：外觀、三環、早安打卡一起先上，Milestone 改為 V1–V5。mockup 原始檔與截圖放進 `docs/vnext-mockup/`。V1 開工：game-designer（engine 第一刀）、data-guardian（habits 寫入 API）、ui-engineer（亮色外殼、分頁、三環、打卡）平行。

## Session — 2026-10-03

Cross 回報「網址還是舊版」→ D23 自動更新＋版本顯示；定 D22 低輸入模式（QA PASS＋CI 綠燈即 merge）與每週迭代迴圈 `docs/ITERATION.md`。qa-checker D23 第 1 輪 PASS（312 passed ×2、植入 14 個缺陷全抓到，`reports/qa-d23-1.md`）。PR #10 merge，GitHub Pages 部署 v7。Cross 選 A：搬 Vercel＋Drive 週報。搬家 PR（D24，SW v8）：舊網址搬家卡、新網址匯入卡、Vercel 設定、check-repo 新增「`.vercelignore` 不得排除預快取檔」與「新網址只准出現在 relocate.js」。Vercel 連不到 cc4wang-ui 的 repo（Vercel 的 GitHub 連線在另一個 GitHub 帳號；GitHub App 授權、公開 repo 部署都失敗）→ Cross：「直接新建一個」：Vercel 專案 `daily-ten` 不連 GitHub，只部署轉送設定（`tools/deploy/vercel-proxy.json`）：正式網址 `daily-ten-app.vercel.app` 轉送 GitHub Pages，merge 後自動同步（`docs/DEPLOY.md`）。週報契約 Cross 確認（「全部授權ok」）；用工具建的排程帶不進連接器，改綁本 session。

**已點名的取捨（v6→v7 一次性）**：v7 上線後第一次冷啟動先看到快取的 v6；v6 不懂新協定，約 6–7 秒後由 SW 強制導向 v7。這幾秒內若已開始訓練，會被刷新一次（訓練剛開始、還沒記錄，其他資料不變；網路慢時這段會拉長）。選擇照現況上線（Cross 明確要求「不要讓我自己修」），真機清單第 1 條提醒先等畫面自己刷新再訓練；v7 起的頁面都會回 ACK，訓練中不再被打斷。另：v6 沒有「回前景檢查」，這一次仍要從多工畫面滑掉再開，之後才全自動。

## Session — 2026-10-02

M1 地基：PR #7（指示檔＋網址）由 Claude 依 Cross 授權 merge；`m1/foundation` 完成 module 拆分、state v3、備份／匯入、用語表檢查、CI。M1 已 merge（PR #8，Pages 部署成功、main CI 綠燈）；U2 已確認起床 07:00／就寢 23:00。接續：① Cross 跑真機清單；② M2a：engine、早安打卡、D6/D18/D19、P1→P2、每週／季度目標、`.ics`、sim。先讀 `HANDOFF.md` 再動工。
