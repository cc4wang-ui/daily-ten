# 目標契約｜daily-ten#S18 leg-split-squat（凍結 2026-12-11）

Cross 原話：
> Daily ten repo
> 我要把小腿推換掉 其他更有效且普遍的腿部訓練

Cross 的猜測：⚠️ 這次沒有（開工前問了，Cross 選「跳過」）。

目標：腿日（Lower A＝B）不再練小腿；小腿那一格換成一個研究支持、健身房常見的腿部動作，打開 App 就看得到。

成功指標（白話）：腿日沒有小腿推了；換上的動作比小腿推更有效、健身房都做得到；舊紀錄不壞。

STOP 條件（逐條可檢查）：
1. 腿日第 3 格（原 `leg-press-calf-press`）換成 **保加利亞分腿蹲**（`bulgarian-split-squat`，`kind: compound`，`muscle: legs`，`sets: "2–3"`，`reps: "8–12"`，次數是每一邊）。腿日沒有任何 `muscle: calves` 的動作。
2. 選它的依據寫在改版說明與 `runs/leg-split-squat/reports/evidence.md`，每條依據附原始文獻連結（同行審查論文）。
3. 分腿蹲的換動作 ≥3 個，全是分腿蹲／弓箭步同一動作模式，只用健身房器材（啞鈴、長椅、史密斯）。每個都有查證過的 Short（`/shorts/<id>` 200、縮圖 200、看過 4 張影格、記錄觀看數），不用 YouTube 搜尋連結。
4. 腿前伸展的換動作不再含分腿蹲或弓箭步（不然換了會一堂做兩次同一個動作）；仍 ≥3 個、都是練大腿前側、各有查證過的 Short。`validateSwaps` 0 問題。
5. 畫面看得到：腿日課表卡列出保加利亞分腿蹲、示範縮圖連到 Short；「這次改了什麼」寫出換了什麼、為什麼；「約 N 分」是新時間。
6. 舊資料不壞：state 有腿推機小腿推的紀錄、舊的換動作對應（`leg-press-calf-press`→任一小腿備用、`leg-extension`→`bulgarian-split-squat`／`forward-lunge`）、進行中的舊腿日課表（含小腿推）→ 開 App 不白屏；進行中的課可繼續並完成、XP 照算；以前換成分腿蹲做的紀錄，會預填到新的分腿蹲。
7. `npm run test:unit`、`npm test`、`npm run lint`、`npm run check:glossary`、`npm run check:repo` 全過；`sw.js` CACHE +1（v48→v49）。
8. 文件：`CLAUDE.md` §3 加 D34、`PROJECT_STATE.md`、`README.md`、`HANDOFF.md` 更新。

失敗定義：無（M 級）。
等級：M（改 Cross 每週要照做的課表；含 4 支新 Short 研究，預估超過 1 小時）。
預算：預估 ~200k token，上限 ~300k。
保留事項：無。merge 到 main 依 D22 已事先授權。開網路依 CLAUDE.md §10 由代理自己申請（這次 YouTube 已連得到）。
授權範圍：repo `cc4wang-ui/daily-ten` 分支 `claude/leg-training-swap-5eid7i`、開 PR、依 D22 merge；`cc4wang-ui/cross-vault` 寫對話紀錄、成績單、定案。
前例：vault `Notes/2026-12-09 Decision daily-ten 肩背各自加組數不加時間.md`（D33：每堂預估時間不比改版前長）；`Notes/2026-12-09 Session Daily Ten 示範改成查證過的 Short.md`（示範一律查證過的 Short，看 4 張影格）；`Notes/2026-12-09 Decision daily-ten 代理自己申請開網路.md`。
路由：派工鏈｜領域：個人 App 開發（訓練課表）｜skill：daily-ten-dev、checker（qa-checker 子代理）。

⚠️ 假設（Cross 可推翻）：
- a. **時間**：分腿蹲是複合動作，休息 150 秒（小腿推是 75 秒）。腿日預估 2040→2190 秒（約 34→37 分，+2.5 分）。D33 的「每堂不比改版前長」是肩背那次的前提；這次 Cross 要的是「更有效」，所以先選有效。要維持 34 分，回「時間不變」，就把內收肌器械拿掉（分腿蹲本身也練到內收大肌）。
- b. **選分腿蹲、不選臀推**：課表已有深蹲；研究顯示深蹲對臀部的增肌不輸臀推，大腿還長得更多（Plotkin 2023、Barbalho 2020）。課表缺的是單腳、臀部拉長位置的動作，分腿蹲補這一塊。
- c. **小腿整個拿掉**：小腿肌本來就難長（Kinoshita 2023）；弓箭步也會中度練到小腿（Escamilla 2025）。
- d. **重量填兩個啞鈴的合計**：腿日的加重單位是 5 kg，等於每手 +2.5 kg。
- e. 腿前伸展的分腿蹲、前弓箭步兩個備用，搬到分腿蹲底下；腿前伸展補兩個練大腿前側的備用（西斯深蹲、腳跟墊高高腳杯深蹲）。以前把腿前伸展換成這兩個的人，會回到腿前伸展（分腿蹲已經是正式課表）。
