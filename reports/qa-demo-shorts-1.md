# QA｜demo-shorts 第 1 輪（D33 返工：8 個動作的示範改成查證過的 Short）

- 驗收對象：`claude/modest-allen-dl73ag` 的 staged working tree（基準 origin/main `337f4dd`）。驗收進行中（10:26:08Z），有人（不是我）把它 commit 成 `45d70de` 並 push。`git diff --stat origin/main 45d70de` 與我驗的 staged diff 完全相同（同 19 個檔、+388／−86），所以結論適用 `45d70de`
- 契約：`runs/demo-shorts/contract.md`（只驗 STOP 1–8；「範圍二」77 個備用動作不在這次範圍）
- 驗收員：qa-checker（L1，只看契約與產出，沒有看 builder 的推理）
- 時間：2026-12-09

## VERDICT：FAIL（只有 STOP 6 的「CI 綠燈」；產品碼與資料不用改）

STOP 1–5、7、8 都 PASS，STOP 6 本機全綠。
**`45d70de` 的 CI（run 48281131691）e2e 失敗：3 failed／700 passed。** 3 個都是**我自己上一輪留下、還沒更新的** `tests/e2e/qa-shoulder-back.spec.js`：
- QA-SB1：找 `a.thumb-search`，逾時
- QA-SB2：預期 `/search_query=tibialis/`
- QA-SB9：寫死 `toBe('daily-ten-v46')`，實際是 v47

這次已經在 working tree 更新這個檔，**但 `45d70de` 沒有包含它**。用更新後的檔案跑全套 e2e，本機 709/709。
**確切修法**：commit 並 push working tree 的 `tests/e2e/qa-shoulder-back.spec.js`，不用改其他檔，CI 重跑。CI 綠燈之後，這份報告就算 PASS，不需要再驗一輪。

8 支 Short 我自己重新驗過：`/shorts/<id>` 都回 200（沒有轉向）、縮圖 200，4 張影格的動作都與口令一致（腳尖農夫走的器材例外，見 O1）。
另外看了 14 支其他候選的影格：報告寫到的落選 8 支、報告沒寫到的高觀看 4 支、腳尖農夫走的備選 2 支；報告寫的排除理由都成立。
有 3 條觀察（O1–O3）不影響判定，但列進真機清單。

## 逐條結果

| STOP | 項目 | 結果 | 證據 |
|---|---|---|---|
| 1 | `data/videos.json` 新增 8 筆、欄位照既有格式 | PASS | 最後 8 筆＝`reverse-fly, leg-press-calf-press, face-pull, db-rear-delt-fly, cable-rear-delt-fly, tiptoe-farmer-walk, tibialis-raise, pogo-hop`。欄位組合與前 30 筆完全相同（`id,zh,youtubeId,title,channel,views,viewsText,lengthText,queries,checkedAt,shortsStatus,thumbnailStatus,alternates`）。`views` 都是整數，`viewsText` 都等於 `views` 加千分位再加 " views"。`queries` 數量依序 4/4/3/3/3/3/3/3（都 ≥2）。`shortsStatus` 與 `thumbnailStatus` 都是 200，`alternates` 各 2 筆。`id` 與 `youtubeId` 都沒有重複，總共 38 筆。指令：`node -e` 讀 `data/videos.json` 並逐欄比對 |
| 2 | 選片方法：只收 `/shorts/` 回 200 的 Short、看影格、取符合口令中觀看數最高者、報告含落選原因 | PASS（附 O1–O3） | 8 支都用 `curl -w '%{http_code}' https://www.youtube.com/shorts/<id>` 驗過，全部 **200**、沒有 redirect。對照組 `dQw4w9WgXcQ` 回 303→/watch，證明這個檢查分得出一般影片。`i.ytimg.com/vi/<id>/hqdefault.jpg` 也都是 200。oEmbed 查到的標題、頻道與 videos.json 相同，比例 113×200（直式 Short）。`/shorts/<id>` 頁面的 viewCountEntityKey 解出來後，現在的觀看數都比紀錄高一點點（+11 到 +306），和 10:11 拍的快照一致。影格：每支 4 張（hqdefault、hq1–hq3），共 32 張，逐張看過，判讀見下方「影格判讀」。報告寫到的落選抽查 8 支；另外用 4 個 query 重搜，又找出 4 支報告沒寫的高觀看候選，判讀見「落選候選抽查」。報告：`runs/demo-shorts/reports/videos.md` |
| 3 | 8 個動作的三個入口（課表預覽縮圖＋連結、進行中課程卡縮圖、換動作清單每個備用）都開 `https://www.youtube.com/shorts/<id>`，0 個 `results?search_query=` | PASS | e2e `QA-DS1 reverse-fly＋3 個備用` 與 `QA-DS1 leg-press-calf-press＋3 個備用`：8 個 id 在**課表預覽**的縮圖 href、`<img src>`、`.video-link`，**進行中課程卡**的縮圖 href 與 `<img src>`，以及**換動作清單**（預覽與進行中兩處）的 3 個 `.swap-demo a`，都等於 `SHORT(id)`（從 videos.json 讀），而且有 `target=_blank`、`rel~=noopener`。每一步都斷言 `a[href*="search_query"]`、`a[href*="youtube.com/results"]`、`.thumb-search` 都是 0 個，DOM 也不含 `search_query`。`QA-DS2` 掃全 App：6 個分頁＋健身房 3 種課表 20 個換動作清單＋伸展 8 個換動作清單，共 28 個清單，看到 37 個不同的 Short 連結，全部是 videos.json 登錄的 `/shorts/<id>`，8 個 id 都出現。靜態掃描：`grep -rn "search_query\|youtube.com/results\|SEARCH_BASE\|searchThumbHtml\|searchLinkHtml\|thumb-search\|demoQuery" js css data index.html sw.js` → 0 筆。截圖：`reports/qa-demo-shorts-1-upper.png`、`reports/qa-demo-shorts-1-lower-calf-swap.png` |
| 4 | 換動作清單（健身房、伸展）：備用有 Short 就顯示，只加 videos.json 就出現，不改程式 | PASS | `js/ui/gym.js` `swapPanelHtml` 與 `js/ui/stretch.js` `stretchPanelHtml` 都呼叫 `swapDemoHtml(videoFor(videosData(), a.id), a.name)`。e2e `QA-DS4` 用 `page.route` **只改 `data/videos.json` 的回應**（加 `standing-cat-cow`→`QAinject001`、`goblet-squat`→`QAinject002`）：伸展清單的貓牛式面板出現 1 個 Short 連結、伸展**引導中**的面板也出現，換過去後引導縮圖就是那支 Short；健身房深蹲面板出現 2 個（腿推原本就有、高腳杯深蹲是注入的）。`QA-DS3`：現在的資料裡伸展 8 個面板都沒有備用 Short，所以 `.swap-demo` 是 0 個，也沒有退回搜尋 |
| 5 | `check-repo` 刪掉 `SEARCH_ONLY`，課表動作缺 Short 就失敗；🔒 demoQuery 關卡這次不加 | PASS | `grep -n "SEARCH_ONLY\|search_query\|demoQuery" .github/scripts/check-repo.mjs` → 0 筆。反向測試：把 repo 複製到 scratch、刪掉 `reverse-fly` 那筆再跑 check-repo → `[videos] 健身房動作缺示範：reverse-fly`，**exit 1**。原樹跑 → `check-repo：通過（App 檔 49 個、預快取 50 項、CACHE daily-ten-v47，main 為 v46）`，exit 0。沒有加 demoQuery 關卡（🔒 有遵守）；`data/` 裡的 `demoQuery` 也已經全部刪除 |
| 6 | 單元、全套 e2e、lint、用語表、check-repo 全綠；CI 綠燈 | **FAIL（CI 紅）**／本機 PASS | 本機：`npm run -s test:unit` → `# pass 86 # fail 0`。`npm run -s lint` exit 0。`npm run -s test:glossary` → 108/108。`npm run -s check:glossary` → 新增違規 0。`node .github/scripts/check-repo.mjs` exit 0。全套 e2e 709 passed（見最下方）。CI：`gh run view 48281131691` → job `check (repo checks + glossary + unit)` success；`e2e (Playwright)` failure，`3 failed / 700 passed`，3 個都在**舊版** `qa-shoulder-back.spec.js`（SB1 `a.thumb-search`、SB2 `search_query=tibialis`、SB9 `Expected: "daily-ten-v46" Received: "daily-ten-v47"`）。log：`/tmp/claude-0/s/037230994633/scratchpad/ci-failed.log`。CI 裡 QA-I4、QA-I5、QA-SW3 的 ✘ 是 `test.fail` 標記的已知問題，算通過 |
| 7 | `sw.js` CACHE v46→v47；CLAUDE.md D33 列、README、PROJECT_STATE、HANDOFF 拿掉「暫用 YouTube 搜尋」 | PASS（附 O4） | `sw.js:6 const CACHE = 'daily-ten-v47'`，`git show origin/main:sw.js` 是 v46。4 個文件裡 `grep "暫用"` 都是 0 筆。CLAUDE.md D33 列改成「…都是查證過的 Short…不用 YouTube 搜尋」；README 改寫；HANDOFF 新增返工段落；PROJECT_STATE 新增最上面一段，「已知未修」那條已劃掉 |
| 8 | 離線照舊：示範只是連結，沒網路時縮圖是色塊、口令照常 | PASS | 靜態檢查：js／index.html 沒有 `iframe`、`youtube.com/embed`、`youtube-nocookie`。js 裡只有 2 個 `fetch(`：`data/*.json` 與 D30 的 `/api/meal`。e2e `QA-DS5`：i.ytimg.com 一律 `abort('internetdisconnected')` 時，反向飛鳥與腿推機小腿推的入口仍是 Short 連結，`<img>` 的 naturalWidth 是 0，`.thumb` 背景 `rgb(241, 243, 245)`、56×56 色塊；換動作清單的口令照常；進行中卡片的口令（「前腳掌踩踏板下緣」）照常；`iframe` 0 個，youtube.com 請求 0 個。`QA-SB9`：SW 安裝後斷網重開，健身房課表卡、反向飛鳥的 Short 連結、腿日換動作面板（3 個 Short 連結＋口令）都在，開課做完 +100 XP，youtube.com 請求 0 個。`QA-DS2`：瀏覽全 App 時沒有任何 youtube.com 請求，ytimg 請求只有 `image` 類型 |

### 影格判讀（STOP 2；scratch：`/tmp/claude-0/s/037230994633/scratchpad/sheets/<id>.jpg`）

| id | 選中 | 口令重點 | 我看到的 | 判定 |
|---|---|---|---|---|
| reverse-fly | `7tgx6QHB0-A` | 胸口貼住椅墊、往兩側打開 | 坐在後三角飛鳥機上，側面可以看到胸口貼著椅墊，背面可以看到雙臂往兩側打開，後三角標綠 | 符合 |
| leg-press-calf-press | `qAQexys5Bv4` | 坐腿推機、前腳掌踩踏板、膝蓋伸直不鎖死 | 4 張都在 45° 腿推機上。「Correct」是腿伸直做小腿推，「Wrong」是膝蓋彎著 | 符合（見 O2） |
| face-pull | `IeOqdw9WI90` | 繩索拉到額頭高度、手肘抬高 | 繩索把手拉到臉部高度、手肘往外抬高；俯視圖是繩索兩端在頭的兩側 | 符合 |
| db-rear-delt-fly | `LsT-bR_zxLo` | 上身前傾、背打直、往兩側打開 | 俯身站姿，雙手各拿一個啞鈴往兩側打開，有弧形箭頭 | 符合 |
| cable-rear-delt-fly | `YHumWdGGm-I` | 左右滑輪交叉握、往兩側往後打開 | 雙滑輪交叉（纜線成 X），雙手同時往兩側打開，示範 45°／60° 兩種角度 | 符合 |
| tiptoe-farmer-walk | `mQ0_O_ONAHU` | 雙手各提**重啞鈴**、踮腳尖走 | 雙手各提一個**壺鈴**，踮腳走（hq2 看得到後腳跟離地） | 動作符合，器材是壺鈴（見 O1） |
| tibialis-raise | `pQcvW08rnAk` | 背靠牆、腳跟離牆、腳尖往上勾 | 背靠牆、雙腳在牆前一段距離、赤腳腳尖往上勾 | 符合 |
| pogo-hop | `L_khHgMz9uU` | 膝蓋微彎、只用腳踝原地彈跳 | 在草皮上原地站立；hq3 是踮腳、膝微彎、雙臂擺動的彈跳姿勢；hq1 是走位 | 符合，但 4 張裡只有 1 張明確看到彈跳（見 O3） |

### 落選候選抽查（STOP 2；scratch：`/tmp/claude-0/s/037230994633/scratchpad/rejsheets/`）

報告寫到的落選理由，抽查 8 支，**全部屬實**：
- `BnacvXdaxq8`（39.5M）：腿推的腳位變化，不是小腿推
- `baEXLy09Ncc`（Nippard 10.5M）：影格 1 是站姿提踵機、影格 2 是坐姿提踵機，只有影格 3 是腿推機
- `P5CXx_jgTDE`（12.3M）：單手滑輪
- `8qPSTlsbWHk`（8.4M）：兩年前後對比，不是動作示範
- `3nU7QqUwSJ0`（2.3M）：赤腳踮腳走一週的挑戰，沒有負重
- `mzDA644fMsc`（644K）：大部分是對鏡頭講話
- `m0w97wrIO14`（429K）：坐著用脛骨訓練器，不是靠牆
- `wdOkFomQNp8`（3.7M）：站在踏台上提踵

我另外用 `pogo hops`、`reverse pec deck`、`leg press calf raise`、`tibialis raise` 4 個 query 重搜（`scripts/parse_search.py`）。觀看數比選中那支高、但報告沒寫到的候選，判讀如下：
- `BwETAqYvFk8`（1.1M）、`x41IWlX4Rqo`（765K）：都是對鏡頭講話，不是腿推機小腿推
- `-RMpCDooZXw`（2.6M）：腳跟夾球的提踵，不是脛前肌抬起
- `iCuglFclkUM`（1.1M）：多種跳躍的合集，原地彈跳只佔一段，而且是單腳。D29 前例也把合集排除

結論：這 4 個動作都**沒有**漏掉「符合口令而且觀看數更高」的 Short。

## 觀察（不影響判定）

- **O1 腳尖農夫走：口令寫「重啞鈴」，影片用壺鈴。** 報告寫「雙手各提壺鈴…與口令一致」，這句說得有點過頭：動作一致，器材不一致。兩支備選（`lLBflnL63LM` 6,899 次、`-TjDLVfeX_M` 2,871 次）的影格是啞鈴，`/shorts/` 也都是 200，但解析度不夠，看不出腳跟有沒有離地。判斷交給 Cross（真機清單第 3 條）；如果不接受，建議由 research 節點重選。
- **O2 腿推機小腿推：口令是「膝蓋伸直但不鎖死」。** 影片「Correct」段的腿是伸直的，但 480×360 影格判斷不了有沒有鎖死。頁面最上面一則留言說「someone's gonna use this and snap their legs」。這和原則 6（健康）有關，列進真機清單第 2 條。
- **O3 原地彈跳：4 張影格裡只有 hq3 明確是彈跳姿勢。** 標題是「Pogo Jumps」，也沒有一張影格和口令衝突。影片全程是不是都在示範，只有看完影片才知道。
- **O4 PROJECT_STATE.md 第 5 行（D33 當時的紀錄）** 還寫著「沒有 Short 的動作…用 `demoQuery` 開 YouTube 搜尋（`demoQueryFor`、`searchThumbHtml`）」，用的是現在式。第 3 行的新段落已經寫明這些都刪了，所以不算違反 STOP 7。建議在那句後面加「（2026-12-09 返工已改）」，由 docs／builder 處理。
- **O5（契約範圍外、既有行為）** `fmtViews(16067)` 會顯示「2 萬次觀看」（`Math.round(n/1e4)`，1.6 萬被進位成 2 萬）。腳尖農夫走是 8 支裡唯一觀看數不到 10 萬的，所以這次第一次看得出來。
- **測試環境盲點（不是產品問題）**：Playwright 的 `context.setOffline(true)` 管不到 Service Worker 自己發的請求。實測離線重開後，反向飛鳥縮圖仍是 480×360 真圖，表示 SW 在「離線」時還是連到了真的 i.ytimg.com，e2e 的網路守門員也看不到 SW 發出的請求。所以縮圖退回色塊改在不開 SW 的情境（QA-DS5）驗。

## FLIP（如果錯了就會翻盤的那 1 個假設）

**「腳尖農夫走用壺鈴示範，等於符合口令『雙手各提一個重啞鈴』」。** 如果 Cross 把「啞鈴」當成器材要求，tiptoe-farmer-walk 這支就不符合 STOP 2（應該選符合口令中觀看數最高的啞鈴版）。那樣就算 CI 綠了，這份報告也不能轉成 PASS，要由 research 節點重選。

## NOT-PROVEN（沒辦法驗證的部分）

1. **commit 我的 spec 之後 CI 會不會綠**：本機用 Chromium 跑全套 709/709，QA spec 重複跑 2 次 46/46。CI 環境還沒用新版 spec 跑過。
2. **影片完整內容**：只看了 YouTube 自動產生的 4 張影格（約 0%／25%／50%／75% 處），沒有從頭看完。頁面裡沒有 storyboard，也沒有下載影片。
3. **「觀看數最高」是不是窮盡**：builder 的 26 個 query 我只重跑了 4 個。其他 query 有沒有漏掉更高觀看的符合候選，沒有證明。
4. **iPhone 行為**：`target=_blank` 的 Short 連結在主畫面 App 點下去，會不會直接跳 YouTube App。
5. **腿推機小腿推影片裡的膝蓋有沒有鎖死**（O2）。
6. **SW 自己發的網路請求**：Playwright 看不到，所以「SW 狀態下離線縮圖退回色塊」是用不開 SW 的情境代替驗證的。

## Cross iPhone 真機清單

- [ ] 健身房 › 上半身 › 第 5 個「反向飛鳥（後三角）」點縮圖：直接開 YouTube Short（後三角飛鳥機，胸口貼椅墊）
- [ ] 健身房 › 腿日 › 「腿推機小腿推」點縮圖：開的是腿推機上的小腿推；順便看「Correct」段膝蓋有沒有鎖死（口令是不鎖死）
- [ ] 腿日 › 腿推機小腿推按「換」› 「看『腳尖農夫走』示範 Short」：影片用壺鈴，不是啞鈴，這樣可以嗎？

## 我改了什麼（只動 tests/e2e 與 reports）

- `tests/e2e/qa-shoulder-back.spec.js`（未 stage）：
  - SB1、SB2 改成 Short 的預期（href 從 videos.json 讀，0 個 search_query）
  - SB9 的 CACHE 名稱改從 `sw.js` 讀（`swCacheOf`，並斷言 ≥ v47），不再寫死 `daily-ten-v46`
  - 新增 QA-DS1 ×2、DS2、DS3、DS4、DS5
  - 截圖改存 `reports/qa-demo-shorts-1-*.png`，不覆蓋已追蹤的 `qa-shoulder-back-2-*.png`
- 新檔（untracked）：`reports/qa-demo-shorts-1-{upper,lower-calf-swap,home}.png`、本報告
- `reports/qa-shoulder-back-2-lower-calf-swap.png` 在我開始前就已經是「未 stage 的修改」，不是我造成的。我沒有 commit、push、stash、reset、checkout。`45d70de` 的 commit 與 push 不是我做的：reflog `HEAD@{0}: commit`，10:26:08Z，當時我還在驗收中。

## e2e 總數

| 範圍 | 指令 | 結果 |
|---|---|---|
| 全套（本機，含更新後的 QA spec） | `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium PORT=4320 npx playwright test --trace off --reporter=line` | **709 passed**（4.6m，2 workers），exit 0；log：`/tmp/claude-0/s/037230994633/scratchpad/e2e-full-1.log` |
| QA spec（本機，重複 2 次） | 同上加 `tests/e2e/qa-shoulder-back.spec.js --repeat-each=2` | **46 passed**（23 個測試 × 2） |
| CI `45d70de`（不含更新後的 QA spec） | GitHub Actions run 48281131691 | check job success；e2e **3 failed／700 passed**（都在舊版 QA spec） |
| 單元 | `npm run -s test:unit` | 86/86 |
