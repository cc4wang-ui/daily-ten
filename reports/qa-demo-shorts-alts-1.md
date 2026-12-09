# QA｜demo-shorts 範圍二（77 個備用動作的示範 Short）第 1 輪

- 契約：`runs/demo-shorts/contract.md`「範圍二」（套用主契約 STOP 1–3、6–8）
- 受驗：分支 `claude/modest-allen-dl73ag` @ `9030141`（PR #44，base main `e78c7f7`）
- 驗收時間：2026-12-09；本容器可連 www.youtube.com、i.ytimg.com
- 只看了每支影片的 4 張影格（hqdefault、hq1、hq2、hq3），**沒有看完整影片**

## VERDICT：FAIL（只差 1 筆資料）

- **相關性（這次的重點）：77 支全部看過影格，0 支動作做錯、0 支器材不符。**
- **FAIL 原因（STOP 2「符合口令的候選中選觀看數最高」）：`child-pose`（兒童式）。** 選中的 `CHk_NNL5cQU` 有 292,198 次觀看。落選的 `VbeOZ8yH_4E` 有 448,474 次觀看，`/shorts` 回 200、沒有轉址，4 格中 3 格是正確的兒童式步驟：跪坐、往前趴、雙手往前放在墊上。落選理由是「以『你做錯了』對錯比較開場」，但這條理由前後不一致，原因有兩個：
  1. D29 選片方法（STOP 2 指定）本身就選過對錯片，例如 `bicep-curl` 的 `803JIAWBj_c`「Don't Do Biceps Curls Like This ❌」。
  2. 同一份報告的 77 支裡，至少 6 支本身就是對錯片。最明顯的是 `barbell-curl` 的 `JMT4HmbJadQ`：4 格中 3 格是錯誤示範，畫面打紅 X。另外 5 支是 `sumo-squat`、`reverse-crunch`、`dumbbell-rdl`、`incline-push-up`、`plank-shoulder-tap`。
- 這個偏差出在整合那一步：研究選中的 `YAmAET3Uomk` 和主動作「下犬＋兒童式」是同一支影片，換片時直接拿研究列的第一個備選，沒有回頭和落選欄裡觀看數更高的候選比。
- 其他 76 支：HTTP、欄位、畫面入口、離線、測試全部通過。

## 逐條結果（範圍二套用 STOP 1–3、6–8）

| STOP | 項目 | 結果 | 證據 |
|---|---|---|---|
| 1 | `data/videos.json` 新增 77 筆，欄位照既有格式 | PASS | JSON 比對 main：新增 77（健身房 53、伸展 24），既有 38 筆 0 刪 0 改；77 筆欄位和既有完全相同（`id,zh,youtubeId,title,channel,views,viewsText,lengthText,queries,checkedAt,shortsStatus,thumbnailStatus,alternates`）。`views` 是正整數、和 `viewsText` 一致；`queries` ≥2；`checkedAt` 可解析；`shortsStatus`／`thumbnailStatus` 都是 200；沒有 `demoQuery`；115 筆的 youtubeId 0 重複。swaps.json 只改 `_notes`。自動化：`QA-ALT1` |
| 2a | 只收 `/shorts/<id>` 回 200（不轉向） | PASS | 77/77 `https://www.youtube.com/shorts/<id>` 回 `200`、`redirect_url` 空；77/77 `i.ytimg.com/vi/<id>/hqdefault.jpg` 回 200。對照組：一般影片 `dQw4w9WgXcQ` 的 `/shorts` 回 `303 → /watch`，表示這個檢查分得出來。逐筆結果：`/tmp/claude-0/s/037230994633/scratchpad/qa-alts/http.txt` |
| 2b | 相關性看影格判斷 | PASS | 77 支全部看了 4 格（不只抽 10 支），逐筆見下表：0 支不符 |
| 2c | 選符合口令的候選裡觀看數最高的 | **FAIL（1 筆）** | `child-pose`：`VbeOZ8yH_4E` 448,474 > `CHk_NNL5cQU` 292,198，見上方 VERDICT 與下方「落選候選抽查」 |
| 2d | 研究報告含落選的高觀看候選與原因 | PASS | `runs/demo-shorts/reports/videos-alternates.md` 每筆都有「落選的高觀看候選與原因」欄，也列出「沒那麼確定」11 支和整合時換掉的 4 支 |
| 3 | 每個換動作清單顯示備用的 Short；換過去後縮圖也開它；0 個搜尋連結 | PASS | 新 spec `tests/e2e/qa-demo-shorts-alts.spec.js`：`QA-ALT2`（上半身、腿日、居家三種課表的預覽清單：61 個備用位置逐一換上，預覽列縮圖、`img src`、連結都等於該備用的 Short；換完再換回）；`QA-ALT3`（三種課表的進行中課程卡：每張卡的換動作清單 = 各備用的 Short，換成第一個備用後課程卡縮圖開它）；`QA-ALT4`（伸展 8 項 × 3 個備用 = 24 個，清單列縮圖＋連結）；`QA-DS3`（伸展清單＋引導中的清單）。全部 0 個 `search_query`、0 個 `youtube.com/results` |
| 6 | 單元、e2e、lint、用語表、check-repo 全綠 | PASS（本機）／CI 未證 | 單元 `# tests 86 # pass 86 # fail 0`；`npm run lint` exit 0；`check-repo：通過（App 檔 49 個、預快取 50 項、CACHE daily-ten-v48，main 為 v47）`；用語表「新增違規 0」。e2e 見下方合計。上一輪 CI（run 48284988110）的 2 個失敗出在我的 `qa-shoulder-back.spec.js` QA-DS3／DS4，因為還是第 1 輪的資料預期，已依 Orchestrator 要求改好（見下方「本輪改的 QA 測試」）。這次 push 的 CI 結果寫報告時還沒出來 |
| 7 | `sw.js` CACHE +1；文件 | PASS | `daily-ten-v47` → `daily-ten-v48`；README 第 17 行、PROJECT_STATE 第一段、HANDOFF 第 3 行都寫了 77 個備用動作補 Short，並指向 `videos-alternates.md` |
| 8 | 離線照舊 | PASS | 範圍二只改資料。完整 e2e 內 `QA-SB9`（裝好 SW 後斷網重開：換動作面板含 Short 連結、口令照常、不連 youtube.com）與 `QA-DS5`（縮圖連不到 → 色塊、口令照常、沒有 iframe）通過 |

## 逐支影格檢查（77／77）

符合 = 同一個動作、同一種器材、同一種姿勢（站／坐／躺）。「附註」表示符合，但有一點可以挑。影格圖（暫存，不進 repo）：`/tmp/claude-0/s/037230994633/scratchpad/qa-alts/frames/`（`s01`–`s04` 不確定＋換片，`s11`–`s23` 其餘，`z_*` 放大圖）。

### a) 研究標「沒那麼確定」的 11 支

| id | 選中 | 結果 | 影格看到 |
|---|---|---|---|
| side-lying-adduction | `ic6z5evyrGE` | 符合 | 側躺，上腳跨到前面踩地，下面那隻腳伸直；字卡「Inner Thigh Leg Lifts · little lift of straight leg · do not move torso」。4 格幾乎是同一畫面（橫式影片），看不到抬腿的最高點 |
| prone-y-raise | `_uvCj0C1NA0` | 符合 | 趴在地上、額頭靠滾筒，雙手往斜前上方成 Y 字；字卡「Prone Y」 |
| hammer-curl | `VuEclXR7sZY` | 符合 | 站姿、啞鈴掌心相對彎舉；第 4 格是「幅度太小」的錯誤示範 |
| lying-lateral-raise | `KsoFrzJrd2E` | 符合（附註） | 側躺在上斜椅上，單手啞鈴往側上方舉。口令沒有指定要在地板上；但起點在身體前下方，不是口令寫的「大腿旁」。地板版備選 `b46W_na8odI` 是 Muscle & Motion 動畫，4 格只有 1 格有真人 |
| machine-row-wide | `Kh2WA2Y1M0k` | 符合 | 胸靠墊器械划船、橫握把，拉到底時手肘往外 |
| seated-hip-internal-rotation | `9F_dIXZPsP8` | 符合 | 坐在床邊、膝蓋彎 90 度，小腿往外、往內擺 |
| standing-figure-four | `6wUB2mWuSpI` | 符合 | 扶桌子（口令是椅子，都是扶著的東西），一腳踝放另一腿膝上、屁股往後坐 |
| standing-twist | `CKJhSlc1L6o` | 符合（附註） | 站姿，雙手收在胸前（不是交叉抱胸），左右轉；看不出骨盆是否固定 |
| overhead-reach | `2nUb2k0j8UM` | 符合（弱） | 2 格雙手伸直上舉，沒有交握；另 2 格在講話。觀看數更高的 `iPQ2rPyAbl0`（96,802）雙手交握上舉，但標題是「Side Stretch」（側彎），落選理由成立 |
| low-lunge | `a58UBQAmbxo` | 符合（附註） | 瑜伽低弓箭步：後膝著地、後腿往後延伸、骨盆往下沉、雙手上舉。如果口令「後腿伸直」是指後膝離地，就不符（研究已註記） |
| band-bent-over-row | `hqFwwv6dFGY` | 符合 | 雙腳踩帶、俯身背打平；字卡「Flat back / Elbows toward hips」 |

### b) 整合時為了不重複而換掉的 4 支

| id | 改用 | 結果 | 影格看到 |
|---|---|---|---|
| seated-leg-curl | `_lgE0gPvbik` | 符合 | 坐姿腿彎舉機（Andrew Kwong），往下勾腳跟。3,798,107 次，是不重複候選裡最高的 |
| bulgarian-split-squat | `uODWo4YqbT8` | 符合 | 後腳放板凳、雙手拿啞鈴、前腳下蹲 |
| barbell-rdl | `d-hn_0sEpRQ` | 符合 | 2 格槓鈴髖鉸鏈，槓片著地，大約在小腿中段；2 格站著講呼吸和核心收緊。觀看數排序有疑點，見「沒有證明的事」 |
| child-pose | `CHk_NNL5cQU` | 動作符合；**觀看數不是最高（FAIL）** | 跪坐、屁股往腳跟、雙手往前伸，物理治療師在旁邊指導。觀看數更高、也符合口令的是 `VbeOZ8yH_4E`（448,474） |

### c) 其餘 62 支（全部看過，沒有用抽樣）

| id | 選中 | 結果 | 影格看到 |
|---|---|---|---|
| cable-adduction | `epD1DX_-ues` | 符合 | 腳踝扣環、站在滑輪旁把腿往中線收，紅色標示大腿內側（放大確認）；1 格是內收機、1 格是扣腳環 |
| sumo-squat | `j6iEp5B5pX8` | 符合 | 3D 動畫，寬站距、腳尖外開、拿壺鈴，RIGHT/WRONG 對照 |
| band-single-arm-press | `Y4P24ldmCi0` | 符合 | 踩帶、單手推過頭 |
| band-lateral-raise | `__0jIbOwnfI` | 符合 | 雙腳踩帶、側平舉到肩高 |
| pike-hold-press | `gOK3XC8Iins` | 符合（附註） | 腳放在跳箱上（不是椅子）做屈體推 |
| band-reverse-fly | `37ANDr8FJHY` | 符合 | 踩交叉的帶子、俯身、手臂往兩側打開 |
| band-external-rotation | `I9Elw6ukVdE` | 符合 | 手肘貼身彎 90 度，雙手握帶往外轉 |
| home-single-leg-rdl | `iRKxRm0zLgA` | 符合 | 徒手、雙手叉腰單腳硬舉；1 格在講話 |
| band-good-morning | `rQmkPvfcaSU` | 符合 | 踩帶、帶子掛在頸後、髖鉸鏈 |
| single-leg-glute-bridge | `qB_bC7-CQjI` | 符合 | 仰躺、一腳伸直離地做臀橋 |
| band-single-arm-row | `0_RaFyFTBjM` | 符合 | 前後腳站、帶子踩在前腳下、俯身單手拉 |
| band-face-pull-seated | `aPiYMB9YFLI` | 符合 | 坐地、帶子繞腳掌，手肘抬高往臉拉 |
| barbell-curl | `JMT4HmbJadQ` | 符合 | 槓鈴彎舉；3 格是手肘往前的錯誤示範（紅 X），1 格正確（綠勾） |
| cable-curl | `CrbTqNOlFgE` | 符合 | 滑輪彎舉、上臂鎖住；2 格是背面的肩膀下沉標示 |
| bird-dog | `L91QMACdA6Q` | 符合 | 四足跪姿，對側手腳伸直 |
| reverse-crunch | `eX9vjAsdWvY` | 符合 | 上下分割「Do this / Instead of this」，上半部是反向捲腹 |
| plank-shoulder-tap | `eyeuugrpLYA` | 符合 | 高平板、對錯字卡；4 格沒拍到點肩的瞬間 |
| reverse-lunge | `w7pyyqLorJ4` | 符合 | 徒手叉腰弓箭步、側拍；靜態格看不出往前還是往後跨，標題是 Reverse Lunges |
| band-squat | `6rE0IYlMPZA` | 符合 | 踩帶、帶子拉到肩膀、下蹲，教練在旁邊 |
| step-up | `qHkyUJSQqc8` | 符合 | 3D 動畫，單腳踩上椅子；2 格是股四頭肌解剖圖 |
| incline-barbell-press | `98HWfiRonkE` | 符合 | 上斜椅槓鈴臥推、握距特寫 |
| incline-machine-press | `hkU6fSHcslw` | 符合 | Hammer Strength 上斜推胸機 |
| incline-db-fly | `kIpagzRxFPo` | 符合 | 上斜椅啞鈴飛鳥，教練在旁邊 |
| assisted-pull-up | `b3L_d3zACC0` | 符合 | 腳踩在輔助機的踏板上做引體向上 |
| machine-pulldown | `3q1Zsi3vkjo` | 符合 | 器械式下拉機 |
| straight-arm-pulldown | `hAMcfubonDc` | 符合 | 滑輪直臂下拉 |
| machine-lateral-raise | `Zi9nYtLsuz0` | 符合 | 坐姿側平舉機 |
| cable-lateral-raise | `f_OGBg2KxgY` | 符合 | 單手滑輪側平舉，線從身體前面交叉過來 |
| lying-leg-curl | `FMCq0hT3KRU` | 符合 | 俯臥腿彎舉機；第 4 格是紅色片尾 |
| single-leg-seated-leg-curl | `HsNynjAarZA` | 符合 | 坐姿腿彎舉機，一腳放上面、單腳往下勾 |
| single-leg-extension | `WwTJM8VxpvE` | 符合 | 腿伸展機單腳；字卡「Single leg extension」 |
| forward-lunge | `QY39Yt_-wnY` | 符合 | 正面、叉腰弓箭步、對錯對照，標題是 Forward Lunge |
| incline-push-up | `Ws9__60c-LA` | 符合 | 手撐桌緣做上斜伏地挺身、對錯對照 |
| band-push-up | `sspvzK7cWQk` | 符合 | 帶子繞過上背、兩端壓在手掌下 |
| pike-push-up | `eG20L9cl81w` | 符合 | 地上屈體伏地挺身、分步驟 |
| dumbbell-rdl | `oQwnGfZFfzw` | 符合 | 啞鈴 RDL 對錯分割畫面 |
| single-leg-rdl | `R_fJ6H3FlVw` | 符合 | 單手啞鈴單腳 RDL；3 格在講解 |
| goblet-squat | `lRYBbchqxtI` | 符合 | 啞鈴抱胸深蹲，正面＋側面 |
| smith-squat | `iKCJCydYYrE` | 符合 | 史密斯機深蹲 |
| rope-pushdown | `u36jNfqh8_U` | 符合 | 繩索把手下壓、三頭肌標示（放大確認是繩索） |
| lying-tricep-extension | `K3mFeNz4e3w` | 符合 | 平躺、EZ 槓降到額頭 |
| machine-tricep-press | `VjtZbR05yWs` | 符合 | 坐姿三頭下壓機（seated dip machine） |
| seated-cable-row-wide | `Ut6WMPqBcU8` | 符合 | 坐姿滑輪划船，字卡「pull with more elbow flare」；1 格是自拍臉 |
| barbell-row-wide | `phVtqawIgbk` | 符合（附註） | 俯身槓鈴划船，握距在肩線外，後三角和上背綠色標示；4 格看不到手肘外張的瞬間 |
| seated-cat-cow | `rZqA5XjcnPQ` | 符合 | 坐椅子、手放膝上，挺胸／拱背 |
| standing-cat-cow | `QCH5MsO6llA` | 符合 | 站姿俯身，手放在大腿靠近膝蓋處（放大確認） |
| quadruped-spinal-wave | `DByuIK2ihlQ` | 符合 | 四足跪姿；字卡「segmentally… neck first, upper back」 |
| standing-forward-fold | `2aMc8AjasuY` | 符合 | 站姿前彎、分步驟做深 |
| seated-forward-fold | `wVdOp3h1nog` | 符合 | 坐姿、雙腿伸直、手往腳尖延伸 |
| butterfly | `fUGoCRCn_6A` | 符合 | 腳掌相對、最後往前趴 |
| frog-pose | `-SJ1pnldEGU` | 符合 | 四足、膝往兩側開，往後坐到前臂撐地（側拍） |
| supine-figure-four | `ckHZyA99Das` | 符合 | 仰臥翹腳、抱腿 |
| seated-figure-four | `VqzGnOiK-Xo` | 符合 | 坐椅子翹腳、往前壓 |
| seated-twist | `CEGaNMsb8IA` | 符合 | 第 1 格是 Instagram 片頭；坐地跨腿轉體 |
| supine-knee-drop | `lyhWPzuGUHc` | 符合 | 雙膝併攏倒向一側、雙手張開 |
| seated-thoracic-rotation | `QOnR-NCHL0w` | 符合 | 雙手交叉抱胸、膝蓋夾滾筒轉體；第 1 格是片頭 |
| open-book | `SKapoHxQxuk` | 符合 | 側躺，上面那隻手往後打開 |
| quadruped-thoracic-rotation | `l3Ze_9iXL-M` | 符合 | 四足、手放頭後轉向天花板；1 格是教練跪著講話 |
| doorway-chest-stretch | `O8rJw_TmC1Y` | 符合 | 前臂貼門框、往前跨 |
| cobra | `smeWGMciNAw` | 符合 | 俯臥、手撐地把胸口抬起 |
| half-kneeling-hip-flexor | `ktgtEWGhFd8` | 符合 | 單膝跪、骨盆往前推 |
| lunge-twist | `peb887Bc0-Q` | 符合 | 徒手弓箭步、雙手合在胸前往前腿那側轉 |

**不符：0 支。**

## 落選候選抽查（報告「落選的高觀看候選與原因」，抽 14 個）

觀看數是 2026-12-09 從 `/shorts/<id>` 頁面讀的精確數，標題來自 YouTube oEmbed；全部 `/shorts` 回 200。

| 項目 | 落選 id | 觀看數 | 報告理由 | 影格／標題實際 | 理由成立？ |
|---|---|---:|---|---|---|
| prone-y-raise | `cYLucJwoiFI` | 11,861,391 | 有旋轉箭頭，像 Y 舉接掃手的組合 | 雙手上舉＋往上箭頭 → 彎曲旋轉箭頭 → 手臂側平成 T；標題「Bulletproof Your Shoulders With This Exercise!」 | 成立 |
| hammer-curl | `lmIo_gVE8T4` | 10,345,355 | 可能是改版做法 | 標題「How to make dumbbell hammer curls BETTER」；2 格一般錘式彎舉、2 格講話 | 成立（從影格證明不了，標題表明是改版做法） |
| hammer-curl | `8H5oWMNWWeQ` | 7,283,683 | 比較片 | 「Hammer Curls: Know The Difference」 | 成立 |
| single-leg-rdl | `s32cCgmRV3I` | 1,163,925 | 用壺鈴，口令是啞鈴 | 4 格都是壺鈴 | 成立 |
| seated-figure-four | `JdfamfltlMY` | 4,455,099 | 講話、網球錯誤示範、按讚追蹤 | 4 格就是這樣，沒有坐姿鴿式 | 成立 |
| standing-twist | `cpFYiCtrauc` | 224,099 | 手舉高、入門有氧 | 手舉成門框狀；標題帶 #cardio | 成立 |
| overhead-reach | `iPQ2rPyAbl0` | 96,802 | 主要是側彎 | 標題「Side Stretch」 | 成立 |
| barbell-rdl（備選） | `QQyJ2CCWgK0` | 3,852,505 | （備選） | 「SLDL vs RDL」對比片 | 不選它成立 |
| barbell-row-wide | `Nqh7q3zDCoQ` | 7,439,375 | 一般肩寬握，看不出手肘外展 | Jeremy Ethier 5 步驟、側拍、上背紅色標示、握距約肩寬 | 大致成立（選中的那支也看不到手肘，見「沒有證明的事」） |
| machine-row-wide | `d8gIy2XsFBE` | 3,258,520 | 旋轉把手，看不出手肘外張 | 「Chest supported swivel machine row」 | 成立 |
| child-pose（備選） | `NRndzXZHPl8` | 316,468 | 骨骼肌肉動畫 | Muscle & Motion 動畫，雙手放在身體兩側往後，不是往前伸 | 成立（但真正的原因是不符「手往前延伸」） |
| **child-pose** | **`VbeOZ8yH_4E`** | **448,474** | 以「你做錯了」對錯比較開場 | 第 1 格（縮圖）是錯誤示範＋紅 X；第 2–4 格「Sit in Vajrasana」→「Bend forward, place your arms on the mat」→ 雙手往前的兒童式 | **不成立**：D29 方法和本報告其他至少 6 支選中的片都接受對錯片 |
| barbell-rdl | `g5u75sgpn04` | 4,785,692 | 槓片每下都放回地面，比較像傳統硬舉 | 標題「Barbell RDL- Romanian Deadlift」；3 格槓片著地、臀高、膝微彎、背平 | 沒有證明：選中的 `d-hn_0sEpRQ` 有槓鈴的 2 格也是槓片著地 |
| step-up | `S9uzCELLo_0` | 500,909 | 踩箱子，不是椅子 | 4 格都是乾淨的徒手踩箱 | 照字面成立（口令寫椅子）；但同一份報告的 pike-hold-press 接受用跳箱代替椅子，前後不一致 |

## FAIL 最小重現步驟

1. `curl -s -o /dev/null -w '%{http_code}|%{redirect_url}' https://www.youtube.com/shorts/VbeOZ8yH_4E` → `200|`；縮圖 `https://i.ytimg.com/vi/VbeOZ8yH_4E/hqdefault.jpg` → 200；頁面觀看數 448,474。
2. 下載 `https://i.ytimg.com/vi/VbeOZ8yH_4E/hq1.jpg`、`hq2.jpg`、`hq3.jpg`：跪坐 → 往前趴、手放墊上 → 雙手往前的兒童式，符合口令「跪坐，屁股坐回腳跟、手往前延伸休息」。
3. `data/videos.json` 的 `child-pose` 是 `CHk_NNL5cQU`，`views` 292,198 → 不是符合口令裡觀看數最高的。
4. 對照：`runs/demo-shorts/reports/videos-alternates.md` 第 70 行用「對錯比較開場」淘汰它，但第 27 行選中的 `JMT4HmbJadQ`（4 格中 3 格是錯誤示範）等至少 6 支本身就是對錯片。

建議由誰修：選片研究節點與 Orchestrator 整合（只動 `data/videos.json` 的 `child-pose` 一筆和報告「整合時的調整」一段）。

## FLIP（什麼事實會改變結論）

- **翻成 PASS**：`child-pose` 改成符合口令的最高觀看候選（至少是 `VbeOZ8yH_4E`），而且 `/shorts` 200、縮圖 200、youtubeId 不重複。
- **或者 Cross／Orchestrator 定一條新規則**：「縮圖或開頭是錯誤示範的 Short 不算符合口令」。這樣 `child-pose` 就沒問題，但同一條規則會讓本範圍的 `barbell-curl JMT4HmbJadQ`、`sumo-squat j6iEp5B5pX8`、`reverse-crunch eX9vjAsdWvY`、`dumbbell-rdl oQwnGfZFfzw`、`incline-push-up Ws9__60c-LA`、`plank-shoulder-tap eyeuugrpLYA`，以及 D29 的 `bicep-curl 803JIAWBj_c` 不合格。
- **會變成更多 FAIL**：如果認定 `g5u75sgpn04`（標題就是 Barbell RDL）是 RDL，`barbell-rdl` 就是第 2 筆觀看數偏差（4,785,692 > 2,381,687）。如果認定跳箱等同椅子（pike-hold-press 已經這樣認定），`step-up` 是第 3 筆（500,909 > 159,968）。

## 沒有證明的事（白話）

- 每支影片我只看了 4 張靜態畫面，沒有看完整影片。如果影片中間有一段做錯或在講別的，我看不到。
- 「觀看數最高」我只回頭查了報告列出的落選候選，沒有自己重新搜尋 YouTube。報告沒列到、觀看數更高的符合影片，我抓不到。
- `barbell-rdl`：選中的和落選的 `g5u75sgpn04` 都看得到槓片落地，4 格看不出哪一支每下都碰地、哪一支是傳統硬舉，我判斷不了。
- `barbell-row-wide`：選中的和落選的 7.4M 那支，4 格都看不到手肘外張的瞬間；選中的那支握距較寬、標了後三角，比較接近口令，但不是靠畫面證明的。
- `step-up`：口令寫「椅子」。用字面看，選中的 3D 動畫（有椅子）對；用 pike-hold-press 的標準看，踩箱子那支（觀看數高 3 倍）也算符合。要由 Cross／Orchestrator 定。
- 觀看數每天在變；我核對的 20 支和報告的數字只差在自然成長。
- iPhone 上點連結會不會直接開 YouTube App 的 Short，只有真機能驗。
- 這次 push 之後 CI 綠不綠，寫報告時還不知道。

## e2e 合計（本機，`PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`）

| 範圍 | 結果 |
|---|---|
| 完整 `npx playwright test --trace off --reporter=line`（含改好的 QA-DS3／DS4） | **713 passed**（4.6m），0 failed，0 flaky |
| 新 spec `tests/e2e/qa-demo-shorts-alts.spec.js` | **8 passed**（觀察：上半身 7 個動作換過 22 個備用、腿日 6 個／18 個、居家 7 個／21 個；伸展 24 個） |
| 合計 | **721 passed／0 failed** |
| 單元 `npm run -s test:unit` | 86/86 |

## 本輪改的 QA 測試（Orchestrator 要求）

- `tests/e2e/qa-shoulder-back.spec.js`
  - `QA-DS3`：原本預期「伸展換動作清單沒有示範」，這是第 1 輪的資料狀態。改成伸展 8 項 × 3 個備用，每個都顯示 videos.json 登錄的那支 Short，順序等於 swaps.json，新分頁開；引導中的清單也一樣；0 個搜尋連結。
  - `QA-DS4`：仍然只改資料（`page.route` 只改 `data/videos.json` 的回應）。拿掉 `standing-cat-cow`、`goblet-squat` → 這兩個的連結消失，也不退回搜尋；把 `seated-cat-cow`、`smith-squat` 的 youtubeId 換掉 → 清單、引導、換過去後的縮圖都跟著換。
- 新增 `tests/e2e/qa-demo-shorts-alts.spec.js`（QA-ALT1–4，見上方 STOP 1、3）。

## Cross iPhone 真機清單

- [ ] 健身房 › 上半身 › 側平舉 › 換動作 › 點「看「器械側平舉」示範 Short」→ 直接開 YouTube App 的 Short，不是搜尋頁。
- [ ] 伸展 › 貓牛式 › 換動作 › 點坐姿貓牛式的示範 → 開 Short；換成坐姿貓牛式後，清單上的縮圖點下去也是同一支。
- [ ] 健身房 › 居家 › 彈力帶坐姿划船 › 換動作 → 點任一個備用的示範 → 開 Short。
