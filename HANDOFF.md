# Daily Ten — 下一個對話接手

2026-12-11 腿日：小腿推換成保加利亞分腿蹲（D34），CACHE v49。先讀 PROJECT_STATE.md 第一段、runs/leg-split-squat/contract.md、runs/leg-split-squat/reports/evidence.md。

2026-12-09 返工：D33 的 8 個新動作示範改成查證過的 YouTube Short，CACHE v47。先讀 PROJECT_STATE.md 第一段、runs/demo-shorts/contract.md、runs/demo-shorts/reports/videos.md。開發環境要用「Daily Ten 開發（含 YouTube）」，連不到 YouTube 就自己申請開網路。留給 Cross 真機確認：反向飛鳥、腿推機小腿推的縮圖點下去開 YouTube App 的 Short。範圍二（77 個備用動作）同日補齊，CACHE v48，報告 runs/demo-shorts/reports/videos-alternates.md；研究標「沒那麼確定」的 11 支在報告裡，Cross 看了覺得不對再換。

2026-12-09 肩背加強＋小腿不用提踵機（D33）已做完，CACHE v46。先讀 PROJECT_STATE.md 第一段、runs/shoulder-back-calf/contract.md、reports/qa-shoulder-back-2.md（第 1 輪：reports/qa-shoulder-back-1.md）。留給 Cross 真機確認：健身房頁課表卡第二行有「約 43 分 · 肩 5 組 · 背 5 組」、反向飛鳥與腿推機小腿推的「在 YouTube 找示範」會開 YouTube App、實際練一堂的時間有沒有變長。下一輪可做（都要先問 Cross）：允許開發環境連 YouTube 後替 2 個新動作補驗證過的 Short；超級組（側平舉＋反向飛鳥）把手臂加回來而不加時間；每週肩背組數放進進度頁。

2026-12-05 v45：修「顯示 v44 卻跑舊程式」（見 PROJECT_STATE.md 第一段）。活力訓練那一段的 CACHE 以 v45 為準。留給 Cross 真機確認：設定頁最下面是 v45，而且有「活力訓練」卡。

2026-12-05 活力訓練（選用模組，D32）已做完，CACHE v44。先讀 PROJECT_STATE.md 第一段、runs/vitality-training/contract.md、reports/qa-vitality-1.md 與 qa-vitality-2.md。開啟方式：設定 → 活力訓練 → 開啟。留給 Cross 真機確認：骨盆底肌引導的圓圈與提示音、有氧引導跑 5 分鐘螢幕會不會自己暗掉、鎖螢幕再回來時間有沒有跟上。下一輪可做（都要先問 Cross）：有氧的每週 XP 上限、停－動進階加「至少 2 週」、安全檢查的「已取得醫師許可」、把活力訓練接進今日頁的「下一步」。

2026-11-30 居家全身（自重＋彈力帶）已做完（D31）。先讀 PROJECT_STATE.md 第一段、runs/home-workout/contract.md。留給 Cross 真機確認：動作難度與彈力帶阻力合不合適、7 個動作 18 組的時間長度。下一輪可做：居家課的次數 PR、分 A／B 兩套、計時型動作（平板撐體）。

2026-11-20 營養可記實際吃的＋照片估熱量（D30）。先讀 PROJECT_STATE.md 第一段、runs/photo-kcal/contract.md、docs/DEPLOY.md〈照片估熱量〉。留給 Cross 真機確認：iPhone 拍照與相簿選圖、直拍照片方向、估算等待時間。可選升級：Cross 在 Vercel 綁卡後，可改走 Claude 估算（`tools/deploy/api/meal.js`）。

2026-11-04 redo-v1 已交付（見 PROJECT_STATE.md 第一段、runs/redo-v1/contract.md）。接手先讀 README 與 CLAUDE.md D29。未在機器上驗證、留給 Cross 真機確認：iPhone 主畫面 App 自動換到 v35、YouTube Short 連結在 iOS 跳 YouTube App、提示音在 iOS 需先點過畫面、離線冷啟動。下一輪可做：伸展每項的語音口令（TTS）、探索任務池擴充、暗色模式、週日週回顧卡。以下為歷史。

2026-10-27 v30開發：使用者需要隨時加練HRP、Plank與2英里跑。分支codex/extra-practice-entry基於已發布4852b2d/v29；新增訓練頁三個直接入口，沿用計時／求助／重載恢復。加練只追加成績PR，不標記今日課表完成、不發課表XP、不改週日輪替。實作與獨立QA19項通過、程式審查PASS；Jev判met／supported／ship_after_gates。PR27待完整CI及正式站驗證後合併；v29交付後live報告已納入本分支。

2026-10-27 已交付v29：PR26合併4852b2d，正式網址與daily-ten-v29驗證PASS。完整CI40359682971：1040通過／8略過；正式375px隔離Chrome41圖解碼、HRP求助與重載保留1:53、跑步草稿18:42保存、離線開新圖、頁面錯誤0。41套AI姿勢影格覆蓋71/71，真人影片0。新無帶拉日刪兩毛巾組與休息、舊checkpoint不變。Jev8原圖4usable／4repair，獨立再審接受但保留異議，五面向partial；不宣稱需求全部完成。交付後證據reports/live-v29-2026-10-27.{md,json}與本段尚未提交，下一輪保留；主程式均已上main，勿重做。剩iPhone系統回收／主畫面離線與背景音訊需真機，後續可依實際使用回饋調整課表與影格流暢度。


2026-10-22 最新交付：PR #25合併201032b，正式v28與14新圖、唯讀歷史、求助續練／重載實測PASS，頁面錯誤0。CI及本機皆1016通過8略過。33套63/73，10缺片、完整影片0，Jev五面向partial。交付後報告reports/live-v28-2026-10-22.{md,json}本機未提交，下一分支保留。繼續補HRP／跑步，毛巾下拉名稱與屈肘提示矛盾待整理；六個反覆生成失敗的提踵／死蟲／肩外旋已向使用者詢問授權連續影片連結，回答前不硬上架。


2026-10-22 v28 最終獨立QA PASS：25互動、33repo、7media與4feedback檢查通過；進階37另通過。Jev1.14直接檢視14原圖，12usable、pike與superman為repair（獨立再審保留明確限制），摘要五面向partial、ship_mvp機率.95。PR #25已建立，接下來完整CI綠燈才merge，正式站仍v27直到部署完成。見reports/jev-v28-2026-10-22.md。


2026-10-22 本批候選版本 v28：新增每組回報唯讀歷史，可從目標卡直達、篩選動作／近28天／全部並返回。保留零次、負向與未完成回報，不改資料或XP。新增14套16格AI影格，合計33套、63/73精確名稱，仍缺10個名稱、完整影片0。手機求助改為獨立捲動內文與占實際空間的關閉頁尾，避免遮住控制。待最終QA／Jev／完整CI／正式站驗證；不是全部媒體完成。


2026-10-20 整批完成迭代：從 main4cc696f／正式v27 接續，分支codex/training-review-and-guides。新增每組回報唯讀歷史、動作與日期篩選、訓練目標直達及返回，保留未完成／負向回報並明示與完成課表不同。並行製作高頻缺片；目前仍19套45/73，不能把候選當已交付。預定v28，待素材接受、獨立QA／完整CI／Jev／正式站驗證後一次合併。


2026-10-20 最新已交付：PR #24 已合併4cc696f，正式站v27驗證PASS。CI最終4d0725b為1002通過8略過；獨立QA19瀏覽器／41純規則資料通過。正式隔離Chrome確認紅帶目標11→存藍帶後當堂仍11→重開下一組預填藍帶→之後推日基準10，無頁面錯誤，見本機reports/live-v27-2026-10-20.{md,json}。主程式已在main；本段與live/local補充報告為交付後尚未提交，下一輪保留。補跑本機全套1001通過1失敗8略過：唯一為未變更測試harness的favicon.ico404，CI全綠，詳見reports/local-v27-validation-2026-10-20.md，勿誤報本機全過。阻力標記只支援主要編號肩推／划船／RDL，自訂文字不是量測公斤。媒體仍19套45/73、28缺示範、完整影片0，Jev公開摘要ship_mvp0.96且五面向partial。下一輪可處理高頻活動度示範或每動作回報歷史入口，勿重做已合併的阻力紀錄。


PR #24 阻力標記：獨立 QA PASS，新增瀏覽器8項、相關19項及純規則／資料41項通過；資料層另295項相容性通過。Jev1.13公開摘要判ship_mvp0.96、五面向皆partial，不是直接操作或完整需求完成認證。完整CI與正式v27驗證待完成。見 reports/qa-resistance-feedback-2026-10-19.md、reports/jev-resistance-feedback-2026-10-19.md。


2026-10-19 阻力標記迭代：PR #23 已合併4e0fc42、完整CI994通過8略過，正式v26恢復／換側驗證通過。新分支 codex/band-resistance-feedback 為三類編號彈力帶工作組加入選填阻力標記，同標記才累積次數進階證據；不換算公斤、不自動認定阻力變大。今天的新標記不重算當堂目標，checkpoint固定序列。舊資料無欄位仍有效，新欄位預定可隨備份往返。快取v27；媒體維持19套45/73，28缺示範、完整影片0。


2026-10-19 最新已交付：PR #22 `086efed`（CI 988 通過／8 略過）與 PR #23 `4e0fc42`（CI 994 通過／8 略過）已合併。正式站 v26 隔離行動 Chrome 驗證通過：鴿式中點換第二側、語音一次、暫停重載保留第二側15秒、下一實際動作、恢復日兩個15秒換組，估算與實際570秒，無頁面錯誤。見本機 reports/live-v26-2026-10-19.{md,json}；此交付後的 live 報告及本段尚未提交，下一輪一起納入，勿丟棄。主程式已在 main。媒體十九套45/73、28缺示範、完整影片0。提踵三種各2次修正仍跳格，未納入；生成紀錄 /private/tmp/daily-ten-calf-motion-generation-report.json。Jev最新公開摘要 ship_mvp0.88、五面向partial，不是完整產品完成認證。下一輪依缺片與課表阻力記錄繼續，勿重做已合併流程。


PR #23 獨立 QA 42/42 通過（新增 6 項），repo／用語表／媒體檢查通過。Jev 1.13.0 根據公開摘要判 ship_mvp 0.88、五面向皆 partial，未直接操作 App；完整 CI 與正式 v26 待驗。見 reports/qa-training-flow-2026-10-19.md、reports/jev-training-flow-2026-10-19.md。


正式 v25 已完成隔離行動 Chrome 驗證：四套新圖皆顯示與逐格可用，T 舉 3000／4000ms，實際伏地 11／肩推 10，無頁面錯誤；見 reports/live-v25-2026-10-19.md。接下來先完成 training-side-cues 獨立 QA／完整 CI／合併與 v26 正式驗證。


2026-10-19 接續：PR #22 已合併 `086efed`，完整 CI 988 通過／8 略過，獨立 QA 36 通過。當前 `codex/training-side-cues` 修三項已重現問題：雙側計時伸展中點缺換側提示、恢復日 15 秒換組被前後各加 8 秒準備、下一步只顯示準備而非動作。預定快取 v26；媒體仍十九套、45/73，缺 28、完整影片 0。提踵素材仍為候選，未納入本輪。


PR #22 本輪獨立 QA PASS，36 項相關回歸通過（新增 6 項）；repository、用語表、媒體 7 項及進階 27 項通過。Jev 1.13.0 只讀公開摘要判 ship_mvp 0.93、五面向皆 partial，尚未直接檢查 App；完整 CI 與正式 v25 驗證待完成。見 reports/qa-upper-back-media-2026-10-19.md 與 reports/jev-upper-back-2026-10-19.md。


2026-10-19 本輪新增彈力帶開肩、踩腳側平舉、俯臥 Y 舉與 T 舉四套 AI 16 格影格，共十九套本機 PNG。普通循環 3 秒；慢速 T 舉採同素材、獨立 4 秒節奏。精確覆蓋 45/73，仍缺 28 個名稱；完整真人影片仍為 0。開肩只由雙手持帶，側平舉踩腳固定，不需居家外部固定點。Y／T 保持胸腹接地、小幅抬臂，有輕微逐格比例漂移，不能稱為真人影片。快取 v25。


> 2026-10-19 下一輪：PR #21 已合併 `3a5443c`，完整 CI 982 通過／8 略過，正式 v24 三套新影格及伏地11／肩推10實際序列驗證通過，見 `reports/live-v24-2026-10-19.md`。當前 `codex/upper-back-motion-guides` 補彈力帶開肩、側平舉及俯臥 Y／T 舉影格；普通 T 與慢速 T 必須保留各自3／4秒節奏。以實際接受候選與覆蓋報告為準，不預先把生成張數算為已交付。以下為歷史狀態。

> 2026-10-19 最新：PR #20 已合併 `1030b19`，完整 CI 977 通過／8 略過，27 項純規則通過；正式 v23 隔離 Chrome 已確認四新示範可播放、目標卡與實際序列伏地 11／肩推 10，無頁面錯誤，見 `reports/live-v23-2026-10-19.md`。當前 `codex/lower-core-motion-guides` 新增左右分腿蹲與前臂平板三套影格，15 套覆蓋 38/73，仍有 35 個無示範、完整影片 0，預定 v24。死蟲式初稿及兩次修正仍有對側手腳不清楚，退件未登錄。接著完成本分支 QA／CI／發佈及正式資產驗證，再繼續缺片清單。

> 2026-10-19 接續：PR #20 另修可選 game/day.js 404 會阻擋核心訓練啟動的 CI regression，改成進階模組自含純日期計算。最終 QA 見 `reports/qa-progression-bootfix-2026-10-19.md`。接手先查 PR #20 是否已合併與正式站是否 v23，勿依下方歷史開發狀態重做。媒體仍 32/73，個別動作進階與慢網路修復均在此 PR。

> 2026-10-18 第二批：PR #19 已合併，完整 CI 969 通過／8 略過，正式站 v22。當前 `codex/per-movement-rep-targets` 補個別動作次數進階與本次目標卡，規則在 game.json，基於既有回報純計算、不升 state schema。24 項純規則與 13 項 Chrome 回歸通過，預定 v23。另修正式圖片慢下載被 15 秒中止：改成 15 秒提示、120 秒才判逾時，23 項針對性與獨立 15 項回歸通過；正式站需等部署後重驗。合併前完整 CI／獨立 QA，合併後查正式版本及實際目標卡。媒體仍 32/73，41 個缺示範、完整影片 0。下一輪補分腿蹲／平板／死蟲式媒體，或進階對個別器材阻力的記錄；不要把本輪次數調整說成已量測負荷。

> 2026-10-18 接續：PR #18 Boss 恢復已合併並確認正式 v21，完整 CI 961 通過／8 略過。當前 `codex/anchor-free-motion-guides` 新增踩腳肩上推、踩腳硬舉、原地快走、側步開合四套 16 格影格，合計十二套覆蓋 32/73 個名稱；仍有 41 個無示範，完整真人影片 0。播放器依原圖比例顯示，快取 v22。下一步先完成本分支 QA／CI／merge／正式站驗證，再按覆蓋清單補分腿蹲、平板及死蟲式；不要重做已合併的 Boss 恢復。以下為歷史記錄。

> 2026-10-16 接續：PR #17 載入失敗／重試修復已合併（完整 CI 950 通過／8 略過）。當前 `codex/boss-session-recovery` 補上 Boss 暖身後測驗計時及未送出成績恢復，重開暫停、背景時間不累計，儲存結果前不發 XP，預定 v21。以下為歷史記錄。

> 2026-10-16：PR #16 已合併，完整 CI 946 通過／8 略過，獨立 QA PASS；正式網站 v19 已確認。八套影格覆蓋 18/73 個課表名稱，仍有 55 個缺少示範、完整影片 0。當前分支 `codex/demo-load-recovery` 處理影格載入失敗、重試與關閉後回呼清理，預定 v20。以下為歷史記錄。

> 下一輪開發：在已上線的 PR #15 基礎上，新增貓牛式、跪姿伏地挺身、90/90 髖旋轉、深蹲蹲坐四套 16 格影格，讓課表精確名稱覆蓋成為 18/73；鴿式候選因換側不清楚退件。手機動作說明的返回鍵固定在視窗底部，快取升 v19。本段尚在開發分支，以下為上一版 MVP 的歷史記錄。

> 2026-10-13 最新補充：使用者決定自行判斷動作示範，專業審核不再阻擋本輪交付。開發分支加入四套 AI 生成的 16 格本地連續影格：標準伏地挺身、控制深蹲、臀橋、腳底固定彈力帶划船；可播放、慢速、逐格及重播，快取 v18。正式完整影片仍 0，其他動作依然缺片。以下舊段落的專業審核閘門說法已由本段取代。

> 2026-10-13 最新：開發分支 `codex/rework-training-mvp` 尚未發佈；課表已改為推／下肢／拉／推／短版下肢＋拉、恢復、Boss，移除自動跳蹲與高難度肩推收尾，雨天改低衝擊，組間休息可延長。每組次數動作可選擇回報完成量、費力、姿勢與疼痛；疼痛或姿勢不穩會停止且不計 XP。訓練分頁新增近七日推／負重拉／蹲／髖伸工作組證據，四類各兩個達標日才可通過新的升級閘門；無帶上背不算負重拉。缺片求助可在同視窗安全略過當前動作，略過後無完成紀錄或 XP。[候選影片](./reports/media-candidates-2026-10-13.md)僅供審核。影片清單共有 73 個精確名稱、0 個已審核影片。看 [路線圖](./docs/TRAINING-REBUILD-ROADMAP.md)、[最新 QA](./reports/qa-training-2026-10-13.md)、[先前 Jev 判斷](./reports/jev-training-2026-10-12.md)。完整離線影片與專業審核缺席，iOS 真機恢復未驗證；不得把 UI／課表修正說成安全訓練 MVP。原先 V2b 優先序讓位於訓練安全。以下是 2026-10-05 歷史快照。

> 截至 2026-10-05（Asia/Tokyo）。直接把本檔貼到新對話。先對照 repo 最新 `main`，不要用舊 PR 描述或這份快照覆蓋更新後的實作。開發流程一律走 `.claude/skills/daily-ten-dev/SKILL.md`。

## 🎯 服務目標

Daily Ten 是 Cross 的個人成長遊戲 PWA：動（訓練）、眠（睡眠）、探（探索）三支柱，睡眠先行、分階段解鎖（P1 睡飽 → P2 探索 → P3 學習專案），即時正向回饋、每週與季度目標；無帳號、離線可用、低摩擦、不懲罰。AFT 三項是男性 17–21 歲自選目標，不宣稱正式 AFT 通過。完整原則與決策見 [CLAUDE.md](./CLAUDE.md)（D1–D26）、[PLAN.md](./PLAN.md)。

## 📍 當前階段

- Repo：[cc4wang-ui/daily-ten](https://github.com/cc4wang-ui/daily-ten)；App 正式網址 `https://daily-ten-app.vercel.app/`（D24，Vercel）；舊網址 `https://cc4wang-ui.github.io/daily-ten/` 只剩搬家卡。
- PR #7（指示檔＋網址）、PR #8（**M1 地基**）、PR #9（U2 紀錄）、PR #10（**D23 自動更新**，SW v7）、PR #11（**D24 搬到 Vercel**，SW v8）、PR #12（**V1 亮色＋三環＋早安打卡**，SW v9）、PR #13（**D27 放棄備份**：今日頁不再有備份提醒與匯入卡，SW v10）、PR #14（**V2a 遊戲核心**：Perfect Day、升級卡、Freeze、D6 降量、D19 回歸任務、90 天 sim，SW v11）已 merge。Cross 放棄搬舊資料，新網址從頭開始。V1 內容：亮色外觀、分頁今日／訓練／統計＋右上設定、三環＋中央「Lv N」、「下一步」、早安打卡（D17、D18、10 秒復原）、engine 第一刀（`data/game.json`、04:00 遊戲日、XP 由紀錄推導、P1→P2 條件與探索閘門）。
- 未驗證：iPhone 真機（V1 亮色與狀態列、早安打卡與復原、iOS 時間選擇器、飛航模式冷啟動、TTS＋示範、自動更新）。PR #12 描述有逐條清單。
- 流程：低輸入模式（D22）——Cross 說「繼續」即可；QA PASS＋CI 綠燈由 Orchestrator 直接 merge。每週迴圈見 `docs/ITERATION.md`。

## ⏭ 下一步（依優先序）

0. 2026-11-23 已修重大 bug「上半身／腿日不能切換」（健身房頁最上面的切換鈕，`state.v4.gym.pick`，CACHE v41）；細節與規則見 `PROJECT_STATE.md` 最上面一段。待 Cross 真機確認切換鈕。

1. **V2b 目標分頁（D28）**：先修 V2a 留下的 3 件小事（`reports/qa-v2a-1.md`）：① 慶祝卡「領取」連點兩下會把緊接著的升級卡一起關掉（`js/ui/celebrate.js`，ui-engineer）；② D6 降量只到當天第一次訓練為止，之後再練回到原強度（d11 的規則，game-designer 決定要不要整天有效）；③ D19 階段是 none 時仍顯示 V1 的「上次訓練是 N 天前」提示（合約寫回歸卡取代它，ui-engineer＋game-designer 對齊）。之後做：週回顧、選下週目標（`data/goals.json`）、季度目標、階段卡、`.ics` 就寢提醒；週目標 +50 會讓「普通」人設 90 天超過 Lv 15 → sim 要重跑校準。開工前先給 Cross checkpoint。
   - V4 前要 Cross 決定：P1→P2 條件（近 14 天 10 天起床在時段內）讓「普通」人設約第 77 天才解鎖；9/14 約第 34 天、8/14 約第 23 天（sim 數字）。
2. V3 統計＋成就 → V4 探索 → V5 收尾（暗色、教練一句、訓練畫面新風格）。
3. 週報（D25）：**D27 起暫停**（Cross 2026-10-06 放棄備份，週報沒有資料可讀）。排程 `daily-ten-weekly` 仍在、`enabled=false`，綁在原 session；Cross 說「恢復週報」才用 `update_trigger` 重開。今日頁已沒有備份提醒與匯入卡，設定頁仍可手動下載／匯入。

## 必須保留的 project knowledge

- **架構**：`index.html` 只有 markup；`js/app.js` 在 `boot()` 內動態 import 各 module，失敗顯示啟動失敗卡、不白屏。state 只能經 `js/state/store.js`（`loadState/getState/setState/saveState`）與 `backup.js` 存取；每次用 `getState()` 重新取，不要快取物件。
- **state v3**：V1 起畫面上的 XP、等級、連續天數都由 engine 從紀錄推導（`js/game/engine.js` 的 `todaySummary`），不寫入 state；legacy `xp`、`streak` 仍照舊表累加並**複製**到 `game`（D12，給舊版 App），和畫面數字不同。睡眠紀錄存打卡當下的 `target`；加一輪記 `sessions[].plus`；新的訓練紀錄用 04:00 遊戲日。`body.sleep` 與 `habits.sleep.log` 並存不合併（D13）。
- **SW**：新增或改名 App 檔 → 更新 `sw.js` 的 `ASSETS`＋CACHE 版號 +1；CI `check-repo` 會擋漏列。
- **CI**：`npm test` 在 push 時跑；等價比對以 `ec87e03` 為基準，V1 起只比訓練畫面家族（計時、暫停、Boss 測驗、示範視窗）與課表規則；V5 改訓練畫面時再退役。用語表 baseline（`tools/jev/glossary-baseline.json`）只能在新增違規為 0 時重產，不得拿來吸收新違規。
- **課表／影片**：新增或改名動作 → 更新動作庫 `js/ui/content.js`，執行 `npm run report:media` 並檢查精確名稱覆蓋；`demos.js` 的舊線條動畫已停用，不能充當教學。只有逐片授權與專業審核的本機完整影片可登錄 `EXERCISE_MEDIA`。
- **Jev**：只在 build time（M3）；前端零 AI 呼叫、零 API key。
- 官方計分表：[AFT 2025 表](https://www.army.mil/e2/downloads/rv7/aft/AFT_Scoring_Scales_250601.pdf)。17–21 歲男性 Plank 60 分是 1:30；不能重新引入 1:25。

新對話請先回覆「服務目標／當前階段／接下來要做」的三塊接手確認，再依最新 repo 與 Cross 的新指示行動。
