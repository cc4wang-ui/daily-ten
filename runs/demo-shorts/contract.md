# 目標契約｜demo-shorts（返工：D33 新動作的示範改成查證過的 Short）

Cross 原話：「youtube沒有開 完全不可以原諒」

Cross 的猜測：⚠️ 這次沒有（返工，開工前不問）

前因：D33（PR #42）因為開發環境連不到 YouTube，反向飛鳥、腿推機小腿推，以及 6 個小腿／後三角備用動作，暫時用 YouTube **搜尋**連結當示範（`demoQuery`）。代理沒有自己去申請開 YouTube，而是把它當成選項留給 Cross 決定。Cross 判定這不能接受。2026-12-09 代理已建立含 YouTube 的開發環境（www.youtube.com、youtube.com、i.ytimg.com），本 session 已切過去。

目標：D33 的 8 個動作，點示範就開一支查證過的 YouTube Short。這支 Short 要符合卡片上的口令，而且是符合口令的候選裡觀看數最高的。畫面上不再出現「在 YouTube 找示範」搜尋連結。

成功指標（白話）：在健身房頁點反向飛鳥、腿推機小腿推和它們的備用動作，iPhone 直接開 YouTube Short，影片做的就是卡片寫的動作。

STOP 條件：
1. `data/videos.json` 新增 8 筆：`reverse-fly`、`leg-press-calf-press`、`face-pull`、`db-rear-delt-fly`、`cable-rear-delt-fly`、`tiptoe-farmer-walk`、`tibialis-raise`、`pogo-hop`。欄位照既有格式：`youtubeId`、`title`、`channel`、`views`（精確數）、`viewsText`、`queries`（≥2 個）、`checkedAt`、`shortsStatus` 200、`thumbnailStatus` 200、`alternates`。
2. 選片方法照 `runs/redo-v1/reports/videos.md`。只收 `/shorts/<id>` 回 200（不轉向）的 Short。相關性要看影片畫格判斷，不能只看標題。選符合口令的候選裡觀看數最高的那支。研究報告寫在 `runs/demo-shorts/reports/videos.md`，含落選的高觀看候選與原因。
3. 健身房頁這 8 個動作的三個示範入口都開 `https://www.youtube.com/shorts/<id>`：課表預覽的縮圖與連結、進行中課程卡的縮圖、換動作清單裡每個備用的示範連結。三個入口都不能出現 `results?search_query=`。
4. 換動作清單（健身房、伸展兩頁）：備用動作有查證過的 Short，就顯示 Short 連結。之後只要在 `videos.json` 加資料，畫面就會自動顯示，不用改程式。
5. `check-repo`：刪掉 `SEARCH_ONLY` 例外，回到 D29 原本的規則：課表動作缺 Short 就失敗。🔒「資料出現 `demoQuery` 也失敗」是新增關卡，等 Cross 同意才加；這次不加。程式已不讀 `demoQuery`，留在資料裡也不會出現搜尋連結。
6. 單元測試、全套 e2e、lint、用語表、check-repo 全綠；CI 綠燈。
7. `sw.js` CACHE v46 → v47。CLAUDE.md D33 列、README、PROJECT_STATE、HANDOFF 拿掉「暫用 YouTube 搜尋」的說法。
8. 離線照舊：示範只是連結，沒網路時縮圖顯示色塊、口令文字照常。

失敗定義：無（S／M 級）

等級：M（返工；交付後 Cross 已指出錯誤）

預算：預估 ~150k，上限 ~225k

保留事項：新增規則或關卡（🔒，只提案不做）：① check-repo 加「資料出現 demoQuery 就失敗」；② CLAUDE.md §10 加「開發環境連不到 YouTube 時，代理自己申請開網路，不退回搜尋連結」。開 YouTube 網路權限已由 Cross 在核准畫面同意。

Cross 2026-12-09 回覆：「代理自己開網路沒問題」「不擋下」→ ② 寫進 CLAUDE.md §10；① 撤回，check-repo 不加這道關卡。

授權範圍：daily-ten repo（資料、畫面、測試、檢查腳本、文件）、開發環境連 YouTube 查資料。

前例：`runs/redo-v1/reports/videos.md`（D29 選片方法與 22 支 Short）、`runs/shoulder-back-calf/contract.md`（D33）。

路由：派工鏈｜領域：產品開發｜skill：daily-ten-dev、checker

⚠️ 假設：
- 反向飛鳥的口令第一句是「胸口貼住椅墊」，所以示範選器械版（後三角機）。滑輪版、啞鈴版各有自己的備用動作與 Short。預設值：器械版。
- 滑輪交叉反向飛鳥的口令是「左右滑輪交叉握」，所以選雙手交叉版。單手版觀看數較高，但動作不同，只列備選。預設值：雙手交叉版。
- 腿推機小腿推不選 Jeff Nippard 的小腿片（10.5M）。那支前半段用站姿提踵機，Cross 說他的健身房沒有提踵機。預設值：全程在腿推機上的那支。

## 範圍二（同一次返工，另一條工作線）
課表以外，換動作清單裡另有 77 個備用動作（健身房 53、伸展 24），從來沒有任何示範。這是更早的換動作功能（D29 之後）沒有把示範放進範圍，不是這次 YouTube 沒開造成的。⚠️ 代理的假設：Cross 不滿的是「該有 YouTube 示範卻沒有」，所以這 77 個也一起補。用同一套方法研究，找不到符合口令的 Short 就標「無」，不硬塞。這條線只改 `data/videos.json`（加上測試與文件），畫面靠 STOP 4 自動顯示。另開 PR，把關另外驗。
