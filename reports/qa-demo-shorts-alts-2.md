# QA｜demo-shorts 範圍二（77 個備用動作的示範 Short）第 2 輪

- 契約：`runs/demo-shorts/contract.md`「範圍二」（套用主契約 STOP 1–3、6–8）
- 受驗：分支 `claude/modest-allen-dl73ag` @ `826ff87`（PR #44）。和第 1 輪（`50d7f1b`）相比，只改了 `data/videos.json` 的 `child-pose` 一筆，以及研究報告新增的「把關第 1 輪後的修正」一段
- 驗收時間：2026-12-09；本容器可連 www.youtube.com、i.ytimg.com。`/watch` 頁回 `LOGIN_REQUIRED`，拿不到 storyboard，所以影格還是只有 i.ytimg 的 4 張（hqdefault／maxres、hq1、hq2、hq3）

## VERDICT：FAIL（換了另一筆：`pike-hold-press` 與 `step-up` 的判斷標準互相矛盾）

| 檢查 | 結果 |
|---|---|
| 1. child-pose 第 1 輪的 FAIL 已解決 | **已解決** |
| 2a. barbell-rdl 維持原選的理由 | **成立**，不違反 STOP 2 |
| 2b. step-up 維持原選的理由（口令指定椅子、居家沒有跳箱） | **單看這筆成立**。但同一條理由套到 `pike-hold-press`，那筆就違反 STOP 2，見下方 |
| 3. 我的 spec 沒有退步 | **沒有退步**：完整 e2e 721/721 通過（含 QA-DS1–5、QA-SB*、QA-ALT1–4） |
| 4. CI（826ff87） | **綠燈**：run 48289002439，e2e、check、required 都是 success |

**FAIL 原因：**
- `pike-hold-press`（椅子屈體推）是居家動作，口令「雙腳放椅子上、屁股抬高，頭往雙手之間降下去再推起」。選中的 `gOK3XC8Iins`（108,021）是在健身房把腳放在**跳箱**上。
- 照研究這輪為 step-up 寫的理由「口令指定椅子（居家沒有跳箱）」，跳箱版不符合口令。
- 而這筆自己的 `alternates` 裡就有一支符合的：`MCBTDomXANM`（37,246），腳放在家裡一張有靠背的布面椅子上。
- 反過來，如果認定跳箱等同椅子，那 `step-up` 就該選踩箱子的 `S9uzCELLo_0`（500,909 > 159,968）。

**不論採哪一種標準，都剛好有 1 筆不是「符合口令中觀看數最高」，所以判 FAIL，和選哪條規則無關。**

## 1. child-pose 修正（已解決）

| 項目 | 結果 | 證據 |
|---|---|---|
| `/shorts/VbeOZ8yH_4E` | 200，沒有轉址 | `curl -w '%{http_code}|%{redirect_url}'` → `200|` |
| 縮圖 | 200 | `i.ytimg.com/vi/VbeOZ8yH_4E/hqdefault.jpg` → 200 |
| 觀看數 | 448,474 | `/shorts` 頁面「448,474 views」，和 `views` 欄一致 |
| youtubeId 不重複 | 是 | 115 筆、115 個不同 youtubeId；`VbeOZ8yH_4E` 只出現 1 次 |
| 影格符合口令 | 是 | 第 1 格（縮圖）是錯誤示範＋紅 X「Most of you do Child's pose wrong」；第 2 格「Sit in Vajrasana」跪坐；第 3 格「Bend forward, place your arms on the mat」；第 4 格屁股往腳跟、雙手往前延伸的兒童式。符合「跪坐，屁股坐回腳跟、手往前延伸休息」 |
| 只動這一筆 | 是 | `50d7f1b..826ff87` 的 `data/videos.json` 只有 `child-pose` 改變；`CHk_NNL5cQU` 移到 `alternates`（順序 `YAmAET3Uomk`、`CHk_NNL5cQU`、`NRndzXZHPl8`） |

## 2. 研究維持原選的兩筆

### 2a. barbell-rdl（理由成立）

- 落選的 `g5u75sgpn04`（4,785,707，標題「Barbell RDL- Romanian Deadlift」）：
  - 4 格中 3 格槓片放在地上。
  - 第 3 格臀部降低、膝蓋往前彎很多，像傳統硬舉的起始姿勢。
  - 第 1、4 格膝蓋彎得中等。
- 選中的 `d-hn_0sEpRQ`（2,381,726）：
  - 第 1–2 格槓片也碰地，但臀部高、腿幾乎打直，畫面還疊了髖角度線，是明顯的髖鉸鏈。
  - 第 3–4 格站著講呼吸和核心收緊。
- 結論：兩支放在一起比，選中那支的髖鉸鏈比較接近口令「屁股往後推、背打直」。研究說落選那支「比較像傳統硬舉」，有畫面支持（至少第 3 格），**不違反 STOP 2**。
- 限制：只有 4 格，`/watch` 拿不到 storyboard，看不到完整動作。

### 2b. step-up 與 pike-hold-press（互相矛盾 → FAIL）

| 動作（都是居家備用） | 口令 | 選中 | 道具 | 更高或同口令的候選 |
|---|---|---|---|---|
| step-up（椅子登階） | 「單腳踩上穩固的**椅子**…」 | `qHkyUJSQqc8` 159,968 | 椅子（3D 動畫） | `S9uzCELLo_0` 500,909：徒手踩**箱子**，4 格都是完整示範 |
| pike-hold-press（椅子屈體推） | 「雙腳放**椅子**上、屁股抬高…」 | `gOK3XC8Iins` 108,021 | **跳箱**（健身房） | `MCBTDomXANM` 37,246（本筆 alternates 第 2 個）：腳放在家裡有靠背的布面**椅子**上，字卡「Elevated Pike Pushups」「Walk your hands towards your feet until your torso is about vertical」「press up (not back, but up)」；另有 `2-yCx001XdA` 5,601「Chair- pike push ups」，木椅、4 格同一畫面 |

- 研究這輪寫的理由：「口令指定椅子（居家沒有跳箱）」→ 箱子不採用。
- 同一條理由套到 pike-hold-press：選中的跳箱版不符合口令，而符合口令的 `MCBTDomXANM` 就在這筆的 alternates 裡 → **pike-hold-press 違反 STOP 2**。
- 如果改成「跳箱等同椅子」，pike-hold-press 就沒問題，但 step-up 要改成 `S9uzCELLo_0`。
- 其他居家備用我逐一看過道具：只有 pike-hold-press 的示範依賴居家沒有的器材。`prone-y-raise` 的額頭靠了滾筒，但不影響動作本身。

查證：
- 上面 5 支都 `/shorts` 200、沒有轉址；`MCBTDomXANM` 縮圖 200。
- 觀看數取自 `/shorts` 頁面：`MCBTDomXANM` 37,246、`2-yCx001XdA` 5,601、`S9uzCELLo_0` 500,909、`qHkyUJSQqc8` 159,968。
- 另外用 6 組關鍵字搜尋「腳放椅子的屈體伏地挺身」。找到的其他椅子版（`cRqDv3O763I`）不是 Short（303）。腳墊高的其他 Short：`3d-xLoUAP0o` 是戶外水泥台、`WFchAr8BUgc` 是跳箱、`-Zzu7UHogZk` 是健身椅、`8URA3YSur2M` 不是 Short（303）。

## FAIL 最小重現步驟

1. `data/swaps.json`：`gym.band-overhead-press` 的備用 `pike-hold-press` 口令是「雙腳放椅子上…」；`gym.home-split-squat` 的備用 `step-up` 口令是「單腳踩上穩固的椅子…」。
2. `runs/demo-shorts/reports/videos-alternates.md`「把關第 1 輪後的修正」：step-up 以「口令指定椅子（居家沒有跳箱）」為由，不採用踩箱子的 `S9uzCELLo_0`。
3. `data/videos.json` 的 `pike-hold-press` 是 `gOK3XC8Iins`，標題「HSPU Progression - Box Pike Push Up on Feet」，影格是健身房跳箱。
4. 同一筆的 `alternates` 有 `MCBTDomXANM`：`curl` `/shorts` → `200|`；`https://i.ytimg.com/vi/MCBTDomXANM/maxresdefault.jpg` → 腳放在家裡的布面椅子上做屈體推。

建議由誰修：選片研究節點與 Orchestrator 整合。先定「跳箱是否等同椅子」，再依那條規則改 `pike-hold-press` 或 `step-up` 其中一筆，並寫進研究報告。

## 3. e2e（我的 spec 有沒有退步）

| 範圍 | 結果 |
|---|---|
| 完整 `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium PORT=4345 npx playwright test --trace off --reporter=line` @ `826ff87` | **721 passed**（4.9m），0 failed，0 flaky |
| 其中我的 spec | `qa-demo-shorts-alts.spec.js`（QA-ALT1–4，8 個）、`qa-shoulder-back.spec.js`（QA-DS1–5、QA-SB*）全部通過。這兩支 spec 的網址都從 `data/videos.json` 讀，沒有寫死 child-pose 的 id，所以換片後不用改 |
| 單元 `npm run -s test:unit` | 86/86 |
| `npm run lint` | exit 0 |
| `check-repo` | `通過（App 檔 49 個、預快取 50 項、CACHE daily-ten-v48，main 為 v47）` |
| 用語表 | 新增違規 0 |

這輪沒有改任何 spec。

## 4. CI

`gh run view 48289002439`：`headSha 826ff879418fc6549ad3da434292d9eb2c59a876`、`status completed`、`conclusion success`；jobs：`e2e (Playwright)` success、`check (repo checks + glossary + unit)` success、`required` success。

## FLIP（什麼事實會改變結論）

- **翻成 PASS（擇一）：**
  - 照研究這輪的椅子規則，把 `pike-hold-press` 改成 `MCBTDomXANM`（或其他符合口令、觀看數更高的椅子版）。
  - 或者定「跳箱等同椅子」，把 `step-up` 改成 `S9uzCELLo_0`，pike-hold-press 維持不動。
- **會變成更多 FAIL**：有人找到觀看數更高、腳放椅子的屈體推 Short，而它不是 `MCBTDomXANM`。這只會改換掉的 id，不改結論。

## 沒有證明的事（白話）

- 每支影片還是只看 4 張靜態畫面；`/watch` 頁要求登入，拿不到更多畫面。
- barbell-rdl：「落選那支比較像傳統硬舉」是看 4 格的判斷，影片中間可能有標準 RDL，我看不到。
- `MCBTDomXANM` 是不是「符合口令中觀看數最高」的椅子版：我只搜尋了 6 組關鍵字，可能還有觀看數更高的。
- 第 1 輪已檢查的另外 76 支，這輪資料沒有變動，沒有重看影格；HTTP 狀態只重驗了 child-pose 和這輪新提到的候選。
- iPhone 上點連結會不會直接開 YouTube App 的 Short，只有真機能驗。

## Cross iPhone 真機清單

- [ ] 伸展 › 下犬＋兒童式 › 換動作 › 點「看「兒童式」示範 Short」→ 開 YouTube App 的 Short（第 2 輪換的那支）。
- [ ] 健身房 › 上半身 › 側平舉 › 換動作 › 點器械側平舉的示範 → 開 Short，不是搜尋頁。
- [ ] 健身房 › 居家 › 彈力帶坐姿划船 › 換動作 → 點任一個備用的示範 → 開 Short。

## 第 2 輪 FLIP 確認（@ `f92f614`）

**最終 VERDICT：PASS**

只檢查 FLIP 條件和有沒有新的阻擋問題，不是完整重驗。

| 檢查 | 結果 | 證據 |
|---|---|---|
| `/shorts/MCBTDomXANM` | 200，沒有轉址 | `curl -w '%{http_code}|%{redirect_url}'` → `200|` |
| 縮圖 | 200 | `i.ytimg.com/vi/MCBTDomXANM/hqdefault.jpg` → 200 |
| youtubeId 不重複 | 是 | 115 筆、115 個不同 youtubeId；`MCBTDomXANM` 只出現 1 次 |
| 影格符合口令 | 是 | 4 格都是腳放在家裡有靠背的布面椅子上、屁股抬高、頭往雙手之間降下；字卡「Elevated Pike Pushups」「Walk your hands towards your feet until your torso is about vertical」「press up (not back, but up)」。符合「雙腳放椅子上、屁股抬高，頭往雙手之間降下去再推起」 |
| `826ff87` 之後 `data/videos.json` 只動 `pike-hold-press` | 是 | 逐筆比對：只有 `pike-hold-press` 改變；115 筆、順序、頂層欄位（version、method）都沒變；這筆的欄位和其他筆相同；`gOK3XC8Iins` 移到 `alternates`，`2-yCx001XdA` 也加進去 |
| 椅子規則和其他筆一致 | 是 | 居家動作口令提到椅子的，示範都用椅子或家裡有的東西：`step-up` 椅子、`pike-hold-press` 椅子、`incline-push-up` 桌緣、`standing-figure-four` 扶桌。`bulgarian-split-squat` 是健身房的備用，不在這條規則內 |
| 新的阻擋問題（跑不起來或資料壞掉） | 沒有 | `check-repo：通過（…CACHE daily-ten-v48，main 為 v47）`；單元 86 pass／0 fail；`qa-demo-shorts-alts`＋`alt-demos`＋`qa-shoulder-back` 35 passed；CI run 48290472147 @ `f92f614` success |

上面「沒有證明的事」照舊成立：只看了 4 張影格；也沒有證明 `MCBTDomXANM` 是所有椅子版裡觀看數最高的，我只搜尋了 6 組關鍵字。
