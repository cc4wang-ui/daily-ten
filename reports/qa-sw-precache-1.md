# QA 報告｜sw-precache（預快取加版號，CACHE v45）第 1 輪（只有這一輪）

- 日期：2026-12-05｜分支 `claude/keen-maxwell-8amjtu`｜HEAD `6c8f979`｜對照 `origin/main`（v44）｜範圍：`git diff origin/main...HEAD`（`sw.js`、`tests/sw.test.mjs`、`CLAUDE.md`、`HANDOFF.md`、`PROJECT_STATE.md`）
- 驗收員新增：`tests/e2e/qa-sw-precache.spec.js`（3 條：2 條通過、1 條標成已知問題的預期失敗）。
- 產品碼：未修改。未 commit、未 push。
- 重現用的暫存檔都在 `/tmp/claude-0/s/331892828707/scratchpad/qa3/`（`srv.mjs` 假 CDN、`run.mjs` 情境腳本、`out-*.log` 原始輸出、`v42`／`v44`／`v45` 三棵樹）。

## Verdict：PASS

三個 FAIL 條件都沒觸發：

| FAIL 條件 | 結果 | 一句話證據 |
|---|---|---|
| 跑不完 | 沒有 | 真的 Chromium 裡 v45 裝得起來、離線開得起來；v42→v45、v44→v45、卡住的 v44→v45 都升得上去 |
| 會壞資料 | 沒有 | 每個情境升級前後 `localStorage['daily-ten-state']` 字串完全相同，也沒有多出別的 key |
| 修法沒擋住重現的 bug | 擋住了 | 同一個假 CDN：舊做法得到「v44、沒有 `#set-vit`、重開也沒用」；新做法得到「v45、有 `#set-vit`」 |

但是有兩件事要先講清楚，不擋合併、會影響「Cross 的手機到底是不是這個原因」：

1. **根因沒有被證實，而且有另一個同樣符合症狀的解釋**（P1）：新版只要「還在安裝」或「安裝失敗」，設定頁就已經寫新版號，而跑的是舊程式。舊做法（v44）與新做法（v45）都一樣，這次的修法沒有處理它。
2. **修法有效的前提是 CDN 把 query 算進快取 key**。我做了一個「忽略 query」的假 CDN，v45 一樣拿到舊檔。GitHub Pages／Vercel 實際怎麼做，這裡連不到，列在 NOT-PROVEN。

---

## A. 重現（重點 2）：同一個假 CDN，舊做法 vs 新做法

假 CDN：`/js/ui/settings.js` 沒帶 query 時回 v42 的檔（`769ee87`），其他一律回新樹的檔。Playwright persistent context，先裝 v42 並打一筆伸展紀錄，再換樹、叫 `registration.update()`。`settingsHead` 是頁面 `fetch('./js/ui/settings.js')` 實際拿到的內容，`cachedSettings` 是 Cache Storage 裡的內容。

| 步驟 | （a）origin/main 的樹（v44，`addAll`） | （b）HEAD 的樹（v45，`?v=`） |
|---|---|---|
| SW 對 settings.js 發的請求 | `/js/ui/settings.js -> STALE` | `/js/ui/settings.js?v=v45 -> fresh` |
| 部署後（頁面有自動重新載入） | `App 版本 v44`、`#set-vit` 0 個、快取裡是舊檔 | `App 版本 v45`、`#set-vit` 1 個、快取裡是新檔 |
| 關掉瀏覽器重開 | 一樣卡住 | 正常 |
| CDN 恢復正常後重新整理、再關掉重開 | 一樣卡住（不會自己好） | 正常 |
| Cache Storage | 只剩 `daily-ten-v44` | 只剩 `daily-ten-v45` |
| localStorage 升級前後 | 完全相同 | 完全相同 |

（a）卡住之後換成 HEAD 的樹（CDN 仍對沒帶 query 的回舊檔）：`App 版本 v45`、`#set-vit` 1 個、只剩 `daily-ten-v45`、localStorage 完全相同；關掉重開也一樣。所以 v45 上線後，卡在 v44 的裝置會恢復。

`Cache-Control: no-store` 與 `max-age=600`（模擬 GitHub Pages）兩種標頭各跑一次，結果相同。

原始輸出節錄（`out-a.log`、`out-b.log`、`out-recover.log`）：

```
scenario: a cacheControl=no-store
1 裝好 v42: {"caches":["daily-ten-v42"],"version":"App 版本 v42","setVit":0,"settingsHead":"OLD(no set-vit)","cachedSettings":"OLD"}
  頁面自動重新載入（daily-ten-v44）: true
  SW 對 settings.js 的請求: ["/js/ui/settings.js -> STALE"]
2 部署 v44（CDN 對沒帶 query 的 settings.js 回舊檔）: {"caches":["daily-ten-v44"],"version":"App 版本 v44","setVit":0,"settingsHead":"OLD(no set-vit)","cachedSettings":"OLD"}
3 關掉瀏覽器重開: {"caches":["daily-ten-v44"],"version":"App 版本 v44","setVit":0,"settingsHead":"OLD(no set-vit)","cachedSettings":"OLD"}
4 CDN 恢復正常後重新整理: {"caches":["daily-ten-v44"],"version":"App 版本 v44","setVit":0,"settingsHead":"OLD(no set-vit)","cachedSettings":"OLD"}
5 CDN 恢復正常後關掉重開: {"caches":["daily-ten-v44"],"version":"App 版本 v44","setVit":0,"settingsHead":"OLD(no set-vit)","cachedSettings":"OLD"}
localStorage 升級前後完全相同: true

scenario: b cacheControl=no-store
  頁面自動重新載入（daily-ten-v45）: true
  SW 對 settings.js 的請求: ["/js/ui/settings.js?v=v45 -> fresh"]
2 部署 v45（CDN 對沒帶 query 的 settings.js 回舊檔）: {"caches":["daily-ten-v45"],"version":"App 版本 v45","setVit":1,"settingsHead":"new(set-vit)","cachedSettings":"new"}
3 關掉瀏覽器重開: {"caches":["daily-ten-v45"],"version":"App 版本 v45","setVit":1,"settingsHead":"new(set-vit)","cachedSettings":"new"}
localStorage 升級前後完全相同: true

scenario: recover
6 卡住的 v44 換成 v45（CDN 仍對沒帶 query 的回舊檔）: {"caches":["daily-ten-v45"],"version":"App 版本 v45","setVit":1,"settingsHead":"new(set-vit)","cachedSettings":"new"}
7 關掉重開: {"caches":["daily-ten-v45"],"version":"App 版本 v45","setVit":1,"settingsHead":"new(set-vit)","cachedSettings":"new"}
localStorage 升級前後完全相同: true
```

進測試套件的版本：`tests/e2e/qa-sw-precache.spec.js` QA-SW1（用目前的樹做兩份部署，不依賴 git 歷史）。這一條沒有拿舊的 `sw.js` 做對照（要改產品碼才做得到），舊做法會卡住的證據只在上面的 scratch 腳本。

## B. 跑不跑得完、會不會壞資料（重點 1）

| 項目 | 結果 | 證據 |
|---|---|---|
| v45 在真的瀏覽器裡安裝 | PASS | `out-offline.log`：`快取 key 數／ASSETS 數: [50,50]` |
| 存進去的 key 對得上 `caches.match(req)` | PASS | 同上：`快取 key 與 ASSETS 完全相同（不帶 query）: true`、帶 query 的 key `[]`、多的 `[]`、缺的 `[]`；非 200／redirected／非 basic 的項目 `[]`。QA-SW1 也驗同一件事 |
| 離線（瀏覽器離線＋伺服器真的關掉）開 `/index.html`、`/`、`/index.html?source=pwa`、`/no-such-page`、`/index.html#s-gym` | PASS | 五個網址都 `ready:true`、五個分頁都有內容、`App 版本 v45`、`#set-vit` 1 個。`./` 與 `./index.html` 直接命中；帶 query 與不存在的路徑走導覽 fallback（`caches.match('./index.html')`）|
| v42→v45 | PASS | `out-b.log`：只剩 `daily-ten-v45`、頁面自動重新載入、localStorage 完全相同 |
| v44（乾淨）→v45 | PASS | `out-from44.log`：只剩 `daily-ten-v45`、頁面自動重新載入、`#set-vit` 1 個、localStorage 完全相同 |
| v44（卡住）→v45 | PASS | A 節 |
| 有一個檔 404 | 安裝失敗、舊版照常、不混版、資料不變；修好後升級成功 | `out-fail.log`；QA-SW2。副作用見 P1、P2 |
| response 是 redirect | `cache.put` 不丟例外，照樣存 | `out-redir45.log`：`index.html` 被 301 到 `/?v=v45` 時 50 個都存進去，`indexEntry` 是 `{"status":200,"redirected":true}`。副作用見 P4（v44 行為相同） |
| response 是 opaque | 不會發生；發生也不會存 | 預快取全是同源請求。opaque 的 `status` 是 0，被 `res.status !== 200` 擋下 → 安裝失敗 |

## C. 既有測試（重點 3）

| 指令 | 結果 |
|---|---|
| `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm test -- --trace off`（加我的 spec 之前） | `679 passed (4.8m)`，exit 0。✘ 只有 QA-I4、QA-I5（既有預期失敗） |
| 同上（加我的 spec 之後，第 1 次） | `681 passed (5.4m)`、1 failed，exit 1。失敗的是 `tests/e2e/today.spec.js:29`（60 秒逾時，見 P5） |
| 同上（加我的 spec 之後，第 2 次） | `682 passed (4.7m)`，exit 0。✘ 只有 QA-I4、QA-I5、QA-SW3（都是預期失敗） |
| `npm run test:unit` | `# tests 79`、`# pass 79`、`# fail 0`（含 `tests/sw.test.mjs` 2 條） |
| `npm run lint` | 無輸出，exit 0 |
| `node .github/scripts/check-repo.mjs` | `check-repo：通過（App 檔 49 個、預快取 50 項、CACHE daily-ten-v45，main 為 v44）` |
| `node tools/jev/check-glossary.js --ci --no-report` | `[glossary] 掃描 44 檔、UI 字串 2237 筆：新增違規 0、既有違規 0（不擋）、baseline 未出現 2`，exit 0 |

**任務說的「既有的自動更新測試（D23）」不存在**：`makeDeployCopy`、`waitControlled`、`deploy` fixture、`switchableServer`、`recordSwMessages` 只定義在 `tests/e2e/helpers.js`，沒有任何 spec 用到（`grep -rln` 只回 `tests/e2e/helpers.js`）。這個 commit 之前，套件裡沒有任何一條「從舊版升級到新版」的 e2e。現在有 QA-SW1、QA-SW2。

離線測試（5 個 spec 用 `serviceWorkers: 'allow'`：`offline.spec.js`、`qa-gym-type.spec.js`、`qa-home-workout.spec.js`、`nutrition-entries.spec.js`、`qa-vitality.spec.js`）三次全套都通過。

`tests/sw.test.mjs` 的限制：它用 vm 與假的 `Request`／`fetch`／`caches`，驗的是「網址字串有加 `?v=`、存回原字串、非 200 就丟例外」，驗不到真的 Cache API 的 key 比對。這一段由 QA-SW1 補上。

## D. 根因有沒有別的解釋（重點 4）

做事方自己寫了「沒有 Cross 手機的直接證據」。我同意，而且認為 CDN 舊檔不是唯一、也未必是最可能的解釋。

| 解釋 | 符合「v44、沒有活力訓練卡」嗎 | 會自己好嗎 | 這次修法有用嗎 | 證據 |
|---|---|---|---|---|
| H1 CDN 回舊的 settings.js，被存進 v44 快取（做事方的推定） | 符合 | 不會，要等下一版 | 有（前提見 NOT-PROVEN 1） | A 節 |
| H2 v44 還在安裝，或安裝失敗 | 符合：`caches.open('daily-ten-v44')` 一開始就建立了空的快取，版本行讀的是「Cache Storage 裡最大的版號」（`js/ui/update.js` `renderAppVersion`） | 安裝成功後就好；一直失敗就一直這樣 | **沒用**，v45 一樣（P1） | `out-fail44.log`：`{"caches":{"daily-ten-v42":46,"daily-ten-v44":0}}`，設定頁 `App 版本 v44`、`setVit:0`。打開 App 後幾秒內進設定頁（50 個檔還在下載）也會看到同樣的畫面 |
| H3 新 SW 已啟用，但頁面還沒重新載入 | 符合：只剩 v44 快取、記憶體裡還是舊的 module | 閒置時 2 秒內自動重新載入；慶祝卡、toast、底部面板、訓練、引導、匯入預覽開著，或輸入框有焦點時不會（`js/app.js` `isIdle`）。把 App 滑掉重開就好 | 沒用（也不需要） | 讀碼；我的腳本第一次就是因為慶祝卡開著而沒換頁 |
| H4 `renderSettings` 丟例外 | 不符合 | — | — | `vitalityCardHtml()` 在 `settings-body` 的同一個 template 裡，沒有條件判斷。丟例外的話整個設定頁都是空的，不會只少一張卡。（a）情境的頁面也沒有任何 `pageerror` |

怎麼分辨：H1 的狀態是「只剩 `daily-ten-v44`、而且把 App 滑掉重開幾次都沒有卡」。H2 是「`daily-ten-v42` 與 `daily-ten-v44` 同時存在」。H3 是「滑掉重開就有卡」。如果 Cross 當時只看了一次、沒有滑掉重開，H2、H3 比 H1 更常見（每次升級都會經過這兩個狀態，H1 只在部署後約 10 分鐘內升級才會遇到）。這一點只有 Cross 的手機能回答，見真機清單第 1 條。

## E. 帶 query 的請求（重點 5）

| 主機 | 結果 | 證據 |
|---|---|---|
| `tools/serve.mjs`（`npm test` 用的本機伺服器） | 正常回檔：只看 `url.pathname`，query 不影響 | `tools/serve.mjs` L27–L28；5 個開 SW 的離線 spec 在 HEAD 全過（它們的預快取請求都帶 `?v=v45`） |
| 我的假 CDN、`switchableServer` | 正常回檔 | A、B 節；QA-SW1 |
| GitHub Pages、Vercel | NOT-PROVEN | 這個環境連不到：`curl` 兩個主機都回 `403 Forbidden (agent proxy: no rule or network setting allows this host)` |

---

## 問題清單（都不擋合併）

| # | 嚴重度 | 問題 | 最小重現 | 建議誰處理 |
|---|---|---|---|---|
| P1 | 中 | 新版還在安裝或安裝失敗時，設定頁已經顯示新版號，跑的是舊程式。這正是 Cross 回報的症狀；v44、v45 都有。修法沒有處理，PROJECT_STATE 的踩坑②只記了現象 | 裝舊版 → 換新樹並讓任一個預快取檔回 404 → `registration.update()` → 重新整理 → 設定頁版本行是新版號。QA-SW3（預期失敗） | ui-engineer（`js/ui/update.js` 的版本行） |
| P2 | 低 | 安裝失敗後，`daily-ten-v45` 會留下半滿的快取。舊做法（`addAll`）留下的是空的。不會混版：v42 的快取建立較早，`caches.match` 先命中它；下次安裝成功會整個蓋掉並刪掉舊快取 | 同 P1。`out-fail.log`：`{"caches":{"daily-ten-v42":46,"daily-ten-v45":49}}`；`out-fail44.log`：`{"daily-ten-v42":46,"daily-ten-v44":0}` | sw.js 的作者（做事方） |
| P3 | 低 | 修法只在「CDN 把 query 算進快取 key」時有效。忽略 query 的 CDN 下，v45 一樣存到舊檔、一樣顯示新版號 | `node run.mjs ignoreq` → `SW 對 settings.js 的請求: ["/js/ui/settings.js?v=v45 -> STALE"]`、`{"version":"App 版本 v45","setVit":0}` | Orchestrator（上線後照 CLAUDE.md §10 新增的那一條驗一次） |
| P4 | 低（既有） | 主機若把 `/index.html` 轉址到 `/`，存進去的 `./index.html` 是 redirected response，離線開 `/index.html`（manifest 的 `start_url`）會失敗。v44、v45 相同，不是這次造成的；`vercel.json` 沒開 `cleanUrls`，目前不會發生 | `node run.mjs redir no-store v45`（或 `v44`）→ `離線開 /: ok`、`離線開 /index.html: 失敗：net::ERR_FAILED` | 不用處理，記錄即可 |
| P5 | 低（既有、與本 commit 無關） | `tests/e2e/today.spec.js:29` 在三次全套裡逾時 1 次（`<nav id="tabs"> intercepts pointer events`，60 秒）。單獨重跑 `--repeat-each 30` 是 `30 passed`。這條測試封鎖 SW，檔案也不在這次的 diff 裡 | 全套重跑才偶爾出現 | Orchestrator（CI 若出現同一條，先重跑） |
| P6 | 低 | 同一個版號重新部署（改了檔但沒 +1）時，`?v=v45` 這個 key 在 CDN 上也可能是舊的。`check-repo` 會擋「改了 App 檔沒 +1」，所以只在繞過 CI 時發生 | 讀碼推論，沒有實跑 | 不用處理，記錄即可 |
| P7 | 文件 | PROJECT_STATE 寫「根因（本機重現相符；沒有 Cross 手機的直接證據）」是誠實的，但沒提 H2、H3。HANDOFF 留給 Cross 的確認「設定頁最下面是 v45，而且有活力訓練卡」分不出 H1 與 H2、H3 | — | Orchestrator |

## NOT-PROVEN

1. **GitHub Pages（Fastly）與 Vercel 轉送是否把 query 算進快取 key**。這是修法有效的前提，本機驗不到。
2. **正式站對 `?v=v45` 的 50 個請求是否都回 200**（含 `./?v=v45`、`./manifest.webmanifest?v=v45`）。任何一個不是 200，v45 永遠裝不起來，裝置會停在 v44。
3. **Cross 的手機當時是哪一個狀態（H1／H2／H3）**。沒有裝置上的證據。
4. **iOS Safari（WebKit）**：這裡只有 Chromium。`cache.put`、`cache:'reload'`、主畫面 App 的 SW 更新時機在 WebKit 上都沒有實跑。
5. **真的 CDN 新舊混合的時間長度**（「約 10 分鐘」來自 `max-age=600`，沒有量過）。
6. QA-SW1 沒有對舊的 `sw.js` 做突變對照（要改產品碼）。「舊做法會卡住」的證據在 scratch 腳本，不在套件裡。

## Cross iPhone 真機清單

- [ ] v45 上線 15 分鐘後：從主畫面打開 App，停在今日頁 10 秒，把 App 滑掉再開一次 → 設定頁最下面寫「App 版本 v45」，而且有「活力訓練」卡。
- [ ] 開飛航模式，把 App 滑掉再開 → 今日頁照常，之前的紀錄都在。

（第 1 條要「滑掉再開一次」才看，是為了排除 H2、H3 那兩個本來就會自己好的狀態。）

## 指令逐字結果

```
$ PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm test -- --trace off      # 加 QA spec 之前
  679 passed (4.8m)
exit=0

$ PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm test -- --trace off      # 加 QA spec 之後，第 1 次
  1) [chromium] › tests/e2e/today.spec.js:29:1 › 五個分頁都能開、都沒有橫向捲動、觸控目標 ≥ 44px；設定從齒輪進入
    Test timeout of 60000ms exceeded.
    Error: page.click: Test timeout of 60000ms exceeded.
      - waiting for locator('#tabs button[data-s="s-progress"]')
      - <nav id="tabs" aria-label="分頁">…</nav> intercepts pointer events
  681 passed (5.4m)
exit=1

$ npx playwright test tests/e2e/today.spec.js:29 --trace off --reporter=line --repeat-each 30
  30 passed (32.8s)

$ PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm test -- --trace off      # 加 QA spec 之後，第 2 次
  682 passed (4.7m)
exit=0

$ npx playwright test tests/e2e/qa-sw-precache.spec.js --trace off --reporter=list
  ✓  2 … QA-SW2 新版有一個檔 404：安裝失敗、舊版照常可用（含離線）、資料不變；修好後升級成功 (6.0s)
  ✓  1 … QA-SW1 CDN 對沒帶版號的 settings.js 回舊檔：升級後是新程式、只剩新快取、key 不帶 query、資料不變、離線可開 (6.8s)
  ✘  3 … QA-SW3 [已知問題] 新版安裝失敗時：設定頁的版本行不應顯示新版號（實際在跑的是舊程式） (2.2s)
  3 passed (9.5s)

$ npm run test:unit
# tests 79
# pass 79
# fail 0

$ npm run lint
> eslint js tests
（無輸出，exit 0）

$ node .github/scripts/check-repo.mjs
check-repo：通過（App 檔 49 個、預快取 50 項、CACHE daily-ten-v45，main 為 v44）

$ node tools/jev/check-glossary.js --ci --no-report
[glossary] 掃描 44 檔、UI 字串 2237 筆：新增違規 0、既有違規 0（不擋）、baseline 未出現 2

$ node run.mjs fail no-store v45          # scratch：v45 有一檔 404
2 v45 有一檔 404：安裝後: {"caches":{"daily-ten-v42":46,"daily-ten-v45":49},"installing":false,"waiting":false,"active":"activated"}
3 重新整理後設定頁: {"caches":["daily-ten-v42","daily-ten-v45"],"version":"App 版本 v45","setVit":0,"settingsHead":"OLD(no set-vit)","cachedSettings":"OLD"}
6 404 修好後: {"caches":["daily-ten-v45"],"version":"App 版本 v45","setVit":1,"settingsHead":"new(set-vit)","cachedSettings":"new"}
localStorage 完全相同: true

$ node run.mjs fail no-store v44          # scratch：同一件事，舊做法
2 v45 有一檔 404：安裝後: {"caches":{"daily-ten-v42":46,"daily-ten-v44":0},"installing":false,"waiting":false,"active":"activated"}
3 重新整理後設定頁: {"caches":["daily-ten-v42","daily-ten-v44"],"version":"App 版本 v44","setVit":0,"settingsHead":"OLD(no set-vit)","cachedSettings":"OLD"}
（第 2 行的標籤「v45」是腳本寫死的字，這次跑的是 v44 的樹）

$ node run.mjs ignoreq                    # scratch：CDN 忽略 query
  SW 對 settings.js 的請求: ["/js/ui/settings.js?v=v45 -> STALE"]
2 v45，但 CDN 忽略 query: {"caches":["daily-ten-v45"],"version":"App 版本 v45","setVit":0,"settingsHead":"OLD(no set-vit)","cachedSettings":"OLD"}

$ node run.mjs offline                    # scratch：v45 離線，伺服器也關掉
快取 key 數／ASSETS 數: [50,50]
快取 key 與 ASSETS 完全相同（不帶 query）: true
離線開 /index.html: {"ready":true,"tabs":[true,true,true,true,true],"version":"App 版本 v45","setVit":1}
離線開 /: {"ready":true,"tabs":[true,true,true,true,true],"version":"App 版本 v45","setVit":1}
離線開 /index.html?source=pwa: {"ready":true,"tabs":[true,true,true,true,true],"version":"App 版本 v45","setVit":1}
離線開 /no-such-page: {"ready":true,"tabs":[true,true,true,true,true],"version":"App 版本 v45","setVit":1}
離線開 /index.html#s-gym: {"ready":true,"tabs":[true,true,true,true,true],"version":"App 版本 v45","setVit":1}
```

測試上的一個坑（給之後寫 SW 測試的人）：Playwright 的 `context.setOffline(true)` 管不到 Service Worker 自己發的請求。要驗「離線且快取沒命中」的路徑，伺服器也要真的斷線；QA-SW1、QA-SW2 的假 CDN 用 `down` 開關切斷連線。
