# 示範影片研究報告｜demo-shorts（D33 返工）

查核時間：2026-12-09T10:11:53+00:00（8 筆；每筆 3–4 個 query）

方法：與 `runs/redo-v1/reports/videos.md` 相同。
1. 以桌面 Chrome UA 抓 `youtube.com/results` 的 `ytInitialData`，合併 Shorts 專區與一般結果。
2. 只收 `/shorts/<id>` 回 200（不轉向）的影片。共查 585 筆候選，其中 407 筆是 Short；轉向者排除。
3. 精確觀看數取自 `/shorts/<id>` 頁面。同一頁會帶好幾支影片的觀看數，所以要用 `viewCountEntityKey`（base64 內含影片 id）對到「N views」。
4. **相關性判斷**：前 2–5 名候選各看 4 張影格（`i.ytimg.com/vi/<id>/hqdefault`、`hq1`、`hq2`、`hq3`，約為影片 25%／50%／75% 處）。確認畫面做的就是卡片口令寫的動作與器材，再取其中觀看數最高者。影格沒有存進 repo。
5. 選中的 8 支都再查一次：`/shorts/<id>` 與 `hqdefault.jpg` 皆回 200。

| id | 繁中 | 選中 ID | 標題 | 頻道 | 觀看數 | /shorts | 為什麼選它 | 落選的高觀看候選與原因 |
|---|---|---|---|---|---:|---|---|---|
| reverse-fly | 反向飛鳥（後三角） | `7tgx6QHB0-A` | ❌ Rear Delt Machine Flyes Mistakes (FIX THESE!) | Andrew Kwong (DeltaBolic) | 7,939,275 | 200 | 影格是坐在後三角飛鳥機、胸口貼椅墊、往兩側打開，後三角標綠，與口令「胸口貼住椅墊」一致。器械版候選中觀看數最高。 | P5CXx_jgTDE（12.3M）是單手滑輪後三角；LsT-bR_zxLo（10.1M）是啞鈴俯身版。兩者各自成為對應備用動作的示範（啞鈴版）或備選（滑輪版）。 |
| leg-press-calf-press | 腿推機小腿推 | `qAQexys5Bv4` | Avoid Mistake Calf Press On The Leg Press Machine #shorts | QIM FITNESS | 594,729 | 200 | 4 張影格都在腿推機上，前腳掌踩踏板做小腿推，附對錯示範。全程在腿推機上的候選中觀看數最高。 | BnacvXdaxq8（39.5M）是腿推的腳位變化，不是小腿推；baEXLy09Ncc（10.5M，Nippard）前半段用站姿提踵機，Cross 的健身房沒有；wdOkFomQNp8（3.7M）是站在踏台上提踵；xhRnmZiZdxI（1.3M）只有講話沒有示範。 |
| face-pull | 滑輪面拉 | `IeOqdw9WI90` | 4 Facepull Mistakes You Need to FIX! | Andrew Kwong (DeltaBolic) | 24,230,788 | 200 | 繩索把手拉到額頭高度、手肘抬高往兩側，與口令一致。觀看數最高。 | 無更高觀看的相關候選。 |
| db-rear-delt-fly | 啞鈴俯身反向飛鳥 | `LsT-bR_zxLo` | The PERFECT Dumbbell Rear Delt Fly (DO THIS!) | Andrew Kwong (DeltaBolic) | 10,130,748 | 200 | 上身前傾、啞鈴往兩側打開，後三角標紅。觀看數最高。 | 無更高觀看的相關候選。 |
| cable-rear-delt-fly | 滑輪交叉反向飛鳥 | `YHumWdGGm-I` | Cable Reverse Flyes: Know The Difference ⚠️ #back | Hazzytrainer | 903,843 | 200 | 唯一雙手左右滑輪交叉握、往兩側打開的候選，與口令「左右滑輪交叉握」一致。 | P5CXx_jgTDE（12.3M）、FeERX9UwspY（3.3M）都是**單手**滑輪後三角，動作不同，只列備選。 |
| tiptoe-farmer-walk | 腳尖農夫走 | `mQ0_O_ONAHU` | Tip Toe Farmers Carry | Kaizen Health and Wellness | 16,067 | 200 | 雙手各提壺鈴、踮腳尖走，與口令一致。完全吻合的候選中觀看數最高；這個動作的 Short 普遍觀看數低。 | 3nU7QqUwSJ0（2.3M）是「赤腳踮腳走一週」的挑戰紀錄，沒有負重；mzDA644fMsc（644K）大多是講話；7SO6QzfBRaE（812K）是小腿伸展。 |
| tibialis-raise | 脛前肌抬起（小腿前側） | `pQcvW08rnAk` | Tibialis Anterior Raises | Physio Room Co | 688,434 | 200 | 背靠牆、腳跟離牆、腳尖往上勾，與口令「背靠牆」一致。靠牆版候選中觀看數最高。 | 8qPSTlsbWHk（8.4M）是兩年前後對比，不是動作示範；m0w97wrIO14（429K）用脛骨訓練器坐著做，不是靠牆。 |
| pogo-hop | 原地彈跳 | `L_khHgMz9uU` | Pogo Jumps | Ashby Smith | 602,995 | 200 | 膝蓋微彎、只用腳踝原地彈跳的完整示範。觀看數最高。 | 無更高觀看的相關候選。 |

## 備選（alternates，依觀看數）

- **reverse-fly**：`O2J8Qs7Wl3U` 5,988,241（How to do Reverse Flys for Rear Delts on Pec Deck Fly）；`H5UxZFl0lgk` 811,466（✅ The PERFECT Rear Delt Machine Fly）
- **leg-press-calf-press**：`4rfJPBk2yuM` 304,323（GET BIG CALVES WITH THE LEG PRESS MACHINE）；`1cvpm--Y-4I` 253,703（How To: Calf Raise on Seated Leg Press）
- **face-pull**：`_AyZw-7sSZY` 5,241,971（Cable Face Pulls Explained，3D 動畫）；`pB9qVPwWp1I` 3,847,227（How to do Facepulls）
- **db-rear-delt-fly**：`eRl0bqOUZjE` 7,066,987（Rear Delt Fly, How to optimize for more activation）；`l8zw-U7c4wk` 4,930,713（This murdered my rear delts）
- **cable-rear-delt-fly**：`P5CXx_jgTDE` 12,269,545（A Better Way To Train Rear Delts，單手）；`FeERX9UwspY` 3,330,393（The PERFECT Rear Delt Cable Fly，單手）
- **tiptoe-farmer-walk**：`lLBflnL63LM` 6,899（Farmer Walk On Toes）；`-TjDLVfeX_M` 2,871（Tip Toe Farmers Carry）
- **tibialis-raise**：`-rP_9ZVBf9M` 411,461（Tibialis Raise，靠牆）；`PotNJd0qZDM` 47,257（Tibialis Anterior Raises (leaning on wall)）
- **pogo-hop**：`SjHRwhGXBl8` 561,303（Pogo Jumps）；`ztjByc9Afj4` 303,877（3 tips to the perfect Pogo jump）

## 已知限制

- 相關性靠 4 張影格、標題與頻道判斷，**沒有逐支看完影片**。
- 觀看數是 2026-12-09 的快照，之後會變。
- 腳尖農夫走找不到高觀看又吻合的 Short；選中的只有 1.6 萬次觀看，但動作完全吻合。
