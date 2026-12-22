/* qa-checker：D33 肩背加強＋小腿不用提踵機（runs/shoulder-back-calf/contract.md）與返工 demo-shorts（runs/demo-shorts/contract.md）獨立驗收。
   demo-shorts 第 1 輪（2026-12-09）：D33 的 8 個動作改開查證過的 YouTube Short，畫面上不再有 YouTube 搜尋連結。
   只透過畫面操作；localStorage 只在開 App 前寫 fixture；只有 QA-DS4 用 page.route 改 data/videos.json 的回應（驗「改資料畫面就跟著變」）。
   範圍二（2026-12-09，77 個備用動作補 Short）起：QA-DS3／DS4 改成「每個備用都有自己的 Short」的預期。
   涵蓋：8 個動作在課表預覽（縮圖＋連結）、進行中課程卡（縮圖）、換動作清單（課表預覽與進行中兩處）的 Short 網址＝data/videos.json；
   全 App 0 個 search_query 連結、YouTube 連結只指向 videos.json 登錄的 Short；伸展頁換動作清單（清單＋引導）每個備用都顯示自己的 Short；
   375px 截圖、不橫捲、入口觸控尺寸；舊資料（進行中的舊腿日含提踵／坐姿提踵、舊上半身含平板臥推、舊換動作對應）；
   徒手小腿備用不建議加 kg；v1／v2／v3／被改回 v2 的 fixture；離線（CACHE 名稱讀 sw.js；縮圖連不到時顯示色塊、口令照常、不連 youtube.com）。
   D34（2026-12-11，runs/leg-split-squat/contract.md）：Cross 把腿日的腿推機小腿推換成保加利亞分腿蹲，小腿推與 3 個小腿備用移出課表與備用表。
   驗那個對象的斷言改成對 D34 新狀態的等價驗收：小腿推＋3 個小腿備用 → 分腿蹲＋3 個弓箭步備用（QA-SB2、QA-DS1、QA-DS2、QA-SB9、QA-DS5）；
   QA-SB10（徒手小腿備用不建議加 kg）驗的動作已不在備用表、畫面上點不到 → 刪除（規則本身由 tests/core.test.mjs 的單元測試守住）。
   上半身（反向飛鳥＋3 個後三角備用）、居家、舊資料（D32 的提踵、平板臥推）、fixture、離線的其他部分照原強度。 */
import { test as pwTest } from '@playwright/test';
import { test, expect, openApp, gotoTab, liveV4, readFixture, seedState, NOW_ISO, noHorizontalScroll, readRepo, swCacheOf, cacheNumber, contextOptions, watchContext, assertWatchClean, dismissCelebrations, installClock } from './helpers.js';

const SHOT = (name) => new URL(`../../reports/qa-demo-shorts-1-${name}.png`, import.meta.url).pathname;
const VIDEOS = JSON.parse(readRepo('data/videos.json'));
const VID = new Map(VIDEOS.items.map((v) => [v.id, v.youtubeId]));
const SHORT = (id) => { const y = VID.get(id); if (!y) throw new Error(`videos.json 沒有 ${id}`); return `https://www.youtube.com/shorts/${y}`; };
const THUMB = (id) => `https://i.ytimg.com/vi/${VID.get(id)}/hqdefault.jpg`;
/* 契約 STOP 1 的 8 個動作：課表 2 個主動作＋各 3 個備用。D34 起腿日第 3 格（row 2）是保加利亞分腿蹲＋3 個弓箭步備用（取代腿推機小腿推＋3 個小腿備用） */
const D33 = { 'reverse-fly': { type: 'upper', row: 4, alts: ['face-pull', 'db-rear-delt-fly', 'cable-rear-delt-fly'] }, 'bulgarian-split-squat': { type: 'lower', row: 2, alts: ['forward-lunge', 'walking-lunge', 'db-reverse-lunge'] } };
/* D34 移出課表與備用表的 4 個動作（影片登錄保留，只給舊課程卡用） */
const D34_REMOVED = ['leg-press-calf-press', 'tiptoe-farmer-walk', 'tibialis-raise', 'pogo-hop'];
/* 整頁沒有任何 YouTube 搜尋入口（連結、舊的 thumb-search 樣式、DOM 文字） */
async function expectNoSearch(page, where = '') {
  await expect(page.locator('a[href*="search_query"]'), `${where} search_query 連結`).toHaveCount(0);
  await expect(page.locator('a[href*="youtube.com/results"]'), `${where} youtube.com/results 連結`).toHaveCount(0);
  await expect(page.locator('.thumb-search'), `${where} 舊的搜尋縮圖`).toHaveCount(0);
  expect(await page.content(), `${where} DOM 不含 search_query`).not.toContain('search_query');
}
/* 一個 Short 入口：網址＝videos.json、新分頁開、noopener */
async function expectShortLink(loc, id) {
  await expect(loc).toHaveAttribute('href', SHORT(id));
  await expect(loc).toHaveAttribute('target', '_blank');
  await expect(loc).toHaveAttribute('rel', /noopener/);
}
const DATE = NOW_ISO.slice(0, 10);
const gymXp = (page) => page.evaluate(async () => (await import(new URL('js/ui/model.js', document.baseURI).href)).summary().xp.by.gym);
const boxOf = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });
const oldEx = (id, name, kind, n = 2, extra = {}) => ({ id, name, kind, reps: kind === 'compound' ? '6–10' : '10–15', cue: '', alt: null, swappedFrom: null, suggestion: '', last: null, sets: Array.from({ length: n }, () => ({ weight: 0, reps: 0, done: false })), ...extra });
const OLD_LOWER = () => [oldEx('squat', '深蹲或腿推', 'compound', 2, { alt: 'leg-press' }), oldEx('rdl', '羅馬尼亞硬舉（髖鉸鏈）', 'compound'), oldEx('calf-raise', '提踵', 'isolation'), oldEx('adductor-machine', '內收肌器械', 'isolation'), oldEx('leg-curl', '腿後彎舉', 'isolation'), oldEx('leg-extension', '腿前伸展', 'isolation')];
const OLD_UPPER = () => [oldEx('incline-db-press', '上斜臥推', 'compound'), oldEx('bench-press', '平板臥推', 'compound'), oldEx('lateral-raise', '側平舉', 'isolation'), oldEx('lat-pulldown', '滑輪下拉', 'compound'), oldEx('upper-back-row', '上背划船（手肘外展）', 'compound'), oldEx('bicep-curl', '二頭彎舉', 'isolation'), oldEx('tricep-extension', '三頭伸展', 'isolation')];
function seedWith(gym) {
  const st = JSON.parse(readFixture('v4-no-nutrition.json'));
  st.v4.gym = { ...st.v4.gym, ...gym };
  return seedState(JSON.stringify(st));
}
/* 375px：「+100 XP」標籤留在標題右邊（第 1 輪 O3：副標題太長時被擠到下一行） */
async function expectTagBesideTitle(page) {
  const head = page.locator('#gym-body .card-head').first();
  const tag = await head.locator('> .tag.gym').boundingBox();
  const title = await head.locator('.card-title').boundingBox();
  expect(tag.y, '標籤和標題同一行').toBeLessThan(title.y + title.height);
  expect(tag.x, '標籤在標題右邊').toBeGreaterThan(title.x + title.width);
}
async function doAllSets(page) {
  const rows = page.locator('#session tr[data-si]');
  const n = await rows.count();
  for (let i = 0; i < n; i++) {
    const r = rows.nth(i);
    const w = r.locator('input[data-k=weight]');
    if (await w.count()) await w.fill('20');
    await r.locator('input[data-k=reps]').fill('10');
    await r.locator('.ok').click();
  }
  return n;
}

test('QA-SB1 375px：上半身課表卡（約 43 分、肩 5 組、背 5 組、改版說明）；反向飛鳥的縮圖與連結開 Short；截圖＋不橫捲＋入口尺寸', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  const body = page.locator('#gym-body');
  await expect(body.locator('.card-sub').first()).toHaveText('上半身 · 7 個動作 · 本週 0/4');
  await expect(body.locator('.card-meta')).toHaveText('約 43 分 · 肩 5 組 · 背 5 組');
  await expectTagBesideTitle(page);
  const sets = await body.locator('.list').first().locator('.row .s').filter({ hasText: '組 ×' }).allInnerTexts();
  expect(sets.map((t) => Number(t.split(' 組')[0]))).toEqual([2, 3, 3, 2, 2, 1, 1]);
  await expect(body.locator('.change-note')).toContainText('肩 2→5 組');
  await expect(body.locator('.change-note')).toContainText('背 4→5 組');
  await noHorizontalScroll(page);
  const row = body.locator('.list .row').nth(4);
  await expect(row).toContainText('反向飛鳥（後三角）');
  const thumb = row.locator('a.thumb');
  const link = row.locator('a.video-link');
  await expectShortLink(thumb, 'reverse-fly');
  await expectShortLink(link, 'reverse-fly');
  await expect(thumb.locator('img')).toHaveAttribute('src', THUMB('reverse-fly'));
  // 課表 7 個動作的縮圖全部是 Short（沒有色塊、沒有搜尋）
  await expect(body.locator('.list').first().locator('a.thumb[href^="https://www.youtube.com/shorts/"]')).toHaveCount(7);
  const t = await boxOf(thumb), l = await boxOf(link);
  console.log(`[QA observed] 反向飛鳥 Short 縮圖 ${t.w}×${t.h}、Short 連結 ${l.w}×${l.h}`);
  expect(t.w >= 44 && t.h >= 44, 'Short 縮圖 ≥44×44').toBe(true);
  expect(l.w >= 44 || l.h >= 44, 'Short 連結至少一邊 ≥44（專案 expectTouchTargets 的規則）').toBe(true);
  await expectNoSearch(page, '上半身課表卡');
  await body.screenshot({ path: SHOT('upper') });
});

test('QA-SB2 375px：腿日分腿蹲換動作面板（D34：3 個弓箭步＋各自 Short 連結）截圖＋不橫捲＋入口尺寸與間距', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  const body = page.locator('#gym-body');
  await expect(body.locator('.card-sub').first()).toHaveText('腿日 · 6 個動作 · 本週 0/4');
  await expect(body.locator('.card-meta')).toHaveText('約 37 分'); // D34：2040→2190 秒
  await expect(body.locator('.list').first()).not.toContainText('小腿推');
  await expect(body.locator('[data-list-swap="leg-press-calf-press"]')).toHaveCount(0);
  await page.click('[data-list-swap="bulgarian-split-squat"]');
  const panel = body.locator('.swap-panel');
  await expect(panel.locator('.swap-opt[data-alt]')).toHaveCount(3);
  await noHorizontalScroll(page);
  const demos = panel.locator('.swap-demo a');
  await expect(demos).toHaveCount(3);
  for (const [i, id] of D33['bulgarian-split-squat'].alts.entries()) await expectShortLink(demos.nth(i), id);
  const sizes = [];
  for (const a of await demos.all()) sizes.push(await boxOf(a));
  const gap = await panel.evaluate((p) => {
    const a = p.querySelector('.swap-demo a').getBoundingClientRect();
    const btn = p.querySelector('.swap-opt[data-alt]').getBoundingClientRect();
    const next = p.querySelectorAll('.swap-opt[data-alt]')[1].getBoundingClientRect();
    return { above: Math.round(a.top - btn.bottom), below: Math.round(next.top - a.bottom) };
  });
  console.log(`[QA observed] swap-demo 連結尺寸 ${sizes.map((s) => `${s.w}×${s.h}`).join('、')}；與上方選項間距 ${gap.above}px、與下一個選項 ${gap.below}px`);
  for (const s of sizes) expect(s.w >= 44 || s.h >= 44).toBe(true);
  await expectNoSearch(page, '腿日換動作面板');
  await panel.scrollIntoViewIfNeeded();
  await page.locator('#gym-body section.card').filter({ has: page.locator('.list') }).screenshot({ path: new URL('../../reports/qa-leg-split-squat-1-sb2-lower-bss-swap.png', import.meta.url).pathname });
  // 換成啞鈴後跨弓箭步後，課表卡那一列的縮圖與連結也變成它的 Short；同是複合動作，時間不變
  await panel.locator('.swap-opt[data-alt="db-reverse-lunge"]').click();
  const r3 = body.locator('.list .row').nth(2);
  await expectShortLink(r3.locator('a.thumb'), 'db-reverse-lunge');
  await expectShortLink(r3.locator('a.video-link'), 'db-reverse-lunge');
  await expect(body.locator('.card-meta')).toHaveText('約 37 分');
  // 進行中：換過的第 3 格縮圖一樣是 Short、不橫捲
  await page.click('#gym-start');
  await expect(page.locator('#session .ex').nth(2).locator('.name')).toContainText('啞鈴後跨弓箭步');
  await expectShortLink(page.locator('#session .ex').nth(2).locator('.ex-head a.thumb'), 'db-reverse-lunge');
  await noHorizontalScroll(page);
  await expectNoSearch(page, '進行中腿日');
});

/* 契約 STOP 3：8 個動作 × 三個入口（課表預覽縮圖＋連結、進行中課程卡縮圖、換動作清單——課表預覽與進行中兩處）全部開 Short */
for (const [main, cfg] of Object.entries(D33)) {
  test(`QA-DS1 ${main}＋3 個備用：課表預覽（縮圖＋連結）、進行中課程卡縮圖、預覽與進行中的換動作清單都開 videos.json 的 Short`, async ({ page }) => {
    await openApp(page);
    await gotoTab(page, 's-gym');
    if (cfg.type === 'lower') await page.click('[data-gym-type="lower"]');
    const body = page.locator('#gym-body');
    const row = () => body.locator('.list').first().locator('.row').nth(cfg.row);
    // 1) 課表預覽：主動作
    await expectShortLink(row().locator('a.thumb'), main);
    await expect(row().locator('a.thumb img')).toHaveAttribute('src', THUMB(main));
    await expectShortLink(row().locator('a.video-link').first(), main);
    // 2) 預覽的換動作清單：3 個備用各一個 Short 連結，順序與 swaps.json 相同
    await page.click(`[data-list-swap="${main}"]`);
    let demos = body.locator('.swap-panel .swap-demo a');
    await expect(demos).toHaveCount(3);
    for (const [i, id] of cfg.alts.entries()) await expectShortLink(demos.nth(i), id);
    await expectNoSearch(page, `${main} 預覽換動作清單`);
    // 3) 逐一換成每個備用：預覽那一列的縮圖、圖片、連結跟著換成備用的 Short
    for (const alt of cfg.alts) {
      if (!(await body.locator('.swap-panel').count())) await page.click(`[data-list-swap="${main}"]`);
      await body.locator(`.swap-panel .swap-opt[data-alt="${alt}"]`).click();
      await expect(row()).toContainText('已替換');
      await expectShortLink(row().locator('a.thumb'), alt);
      await expect(row().locator('a.thumb img')).toHaveAttribute('src', THUMB(alt));
      await expectShortLink(row().locator('a.video-link').first(), alt);
      await expectNoSearch(page, `${alt} 預覽`);
      // 換過之後再打開清單：3 個備用的示範連結都還在（目前的那個也有）
      await page.click(`[data-list-swap="${main}"]`);
      demos = body.locator('.swap-panel .swap-demo a');
      await expect(demos).toHaveCount(3);
      for (const [i, id] of cfg.alts.entries()) await expectShortLink(demos.nth(i), id);
      await page.click(`[data-list-swap="${main}"]`);
    }
    // 換回原動作
    await page.click(`[data-list-swap="${main}"]`);
    await body.locator('.swap-panel .swap-opt[data-restore]').click();
    await expectShortLink(row().locator('a.thumb'), main);
    // 4) 進行中課程卡：主動作縮圖
    await page.click('#gym-start');
    const card = () => page.locator('#session .ex').nth(cfg.row);
    await expectShortLink(card().locator('.ex-head a.thumb'), main);
    await expect(card().locator('.ex-head a.thumb img')).toHaveAttribute('src', THUMB(main));
    // 5) 進行中的換動作清單：3 個 Short 連結；逐一換過去，課程卡縮圖跟著換
    for (const alt of cfg.alts) {
      await card().locator('[data-swap]').click();
      const sp = page.locator('#session .swap-panel');
      await expect(sp.locator('.swap-demo a')).toHaveCount(3);
      for (const [i, id] of cfg.alts.entries()) await expectShortLink(sp.locator('.swap-demo a').nth(i), id);
      await expectNoSearch(page, `${main} 進行中換動作清單`);
      await sp.locator(`.swap-opt[data-alt="${alt}"]`).click();
      await expect(card().locator('.name')).toContainText('已替換');
      await expectShortLink(card().locator('.ex-head a.thumb'), alt);
      await expect(card().locator('.ex-head a.thumb img')).toHaveAttribute('src', THUMB(alt));
    }
    await expectNoSearch(page, `${main} 進行中`);
  });
}

/* 契約 STOP 3 的「三個入口都不能出現 results?search_query=」擴大到整個 App：每個分頁、健身房三種課表的每個換動作清單、伸展的每個換動作清單。
   畫面上所有 YouTube 連結都只能是 videos.json 登錄的 /shorts/<id>；所有 i.ytimg 縮圖也只能是登錄的 id。瀏覽期間不連 youtube.com（縮圖 <img> 除外）。 */
test('QA-DS2 全 App 掃描：0 個搜尋連結；所有 YouTube 連結都是 videos.json 的 Short；不連 youtube.com', async ({ page, guard }) => {
  const types = [];
  page.on('request', (r) => { if (/ytimg\.com|youtube\.com/.test(r.url())) types.push(`${r.resourceType()} ${r.url()}`); });
  await openApp(page);
  const ytIds = new Set(VIDEOS.items.map((v) => v.youtubeId));
  const seenHrefs = new Set();
  async function scan(where) {
    await expectNoSearch(page, where);
    const { hrefs, imgs } = await page.evaluate(() => ({
      hrefs: [...document.querySelectorAll('a[href*="youtube"], a[href*="youtu.be"]')].map((a) => a.getAttribute('href')),
      imgs: [...document.querySelectorAll('img[src*="ytimg"]')].map((i) => i.getAttribute('src'))
    }));
    for (const h of hrefs) {
      const m = h.match(/^https:\/\/www\.youtube\.com\/shorts\/([A-Za-z0-9_-]{11})$/);
      expect(m, `${where}：${h} 不是 Short 網址`).not.toBeNull();
      expect(ytIds.has(m[1]), `${where}：${h} 不在 videos.json`).toBe(true);
      seenHrefs.add(h);
    }
    for (const s of imgs) {
      const m = s.match(/^https:\/\/i\.ytimg\.com\/vi\/([A-Za-z0-9_-]{11})\/hqdefault\.jpg$/);
      expect(m, `${where}：縮圖 ${s}`).not.toBeNull();
      expect(ytIds.has(m[1]), `${where}：縮圖 ${s} 不在 videos.json`).toBe(true);
    }
  }
  for (const tab of ['s-home', 's-gym', 's-stretch', 's-explore', 's-progress', 's-settings']) { await gotoTab(page, tab); await scan(tab); }
  // 健身房三種課表的每一個換動作清單
  await gotoTab(page, 's-gym');
  let panels = 0;
  for (const mode of ['upper', 'lower', 'home']) {
    if (mode === 'home') await page.click('[data-gym-place="home"]'); else await page.click(`[data-gym-type="${mode}"]`);
    const ids = await page.locator('#gym-body [data-list-swap]').evaluateAll((els) => els.map((e) => e.dataset.listSwap));
    for (const id of ids) {
      await page.click(`#gym-body [data-list-swap="${id}"]`);
      await expect(page.locator('#gym-body .swap-panel')).toBeVisible();
      await scan(`健身房 ${mode} ${id} 換動作清單`);
      await page.click(`#gym-body [data-list-swap="${id}"]`);
      panels++;
    }
  }
  await page.click('[data-gym-place="gym"]');
  // 伸展每一個換動作清單
  await gotoTab(page, 's-stretch');
  const sids = await page.locator('#stretch-body [data-st-swap]').evaluateAll((els) => els.map((e) => e.dataset.stSwap));
  for (const id of sids) {
    await page.click(`#stretch-body [data-st-swap="${id}"]`);
    await expect(page.locator('#stretch-body .swap-panel')).toBeVisible();
    await scan(`伸展 ${id} 換動作清單`);
    await page.click(`#stretch-body [data-st-swap="${id}"]`);
    panels++;
  }
  console.log(`[QA observed] 掃過 ${panels} 個換動作清單、${seenHrefs.size} 個不同的 Short 連結`);
  expect(panels).toBe(20 + sids.length);
  for (const id of ['reverse-fly', 'face-pull', 'db-rear-delt-fly', 'cable-rear-delt-fly', 'bulgarian-split-squat', 'forward-lunge', 'walking-lunge', 'db-reverse-lunge', 'sissy-squat', 'heel-elevated-goblet-squat']) expect(seenHrefs.has(SHORT(id)), `${id} 的 Short 有出現在畫面上`).toBe(true);
  // D34：小腿推與 3 個小腿備用已移出課表與備用表 → 新使用者的畫面上不會出現它們
  for (const id of D34_REMOVED) expect(seenHrefs.has(SHORT(id)), `${id}（D34 已移除）不應出現在畫面上`).toBe(false);
  // 只有 <img> 縮圖會連 i.ytimg.com；沒有任何請求到 youtube.com（沒有 iframe、沒有 fetch）
  expect(guard.requests.filter((u) => /(^|\.)youtube\.com\//.test(new URL(u).hostname + '/')), 'youtube.com 請求').toEqual([]);
  expect(types.filter((x) => !x.startsWith('image ')), '非圖片的 YouTube 相關請求').toEqual([]);
});

/* 契約 STOP 4＋範圍二：換動作清單（健身房、伸展兩頁）——備用動作在 videos.json 有 Short 就顯示，加／改／刪資料畫面就跟著變，不用改程式。
   範圍二（2026-12-09）起每個備用動作都有 Short：清單裡每個備用都要有自己那支 Short 的連結。
   沒有 Short 的備用（QA-DS4 用 page.route 從 data/videos.json 的回應拿掉一筆來模擬）：不顯示示範連結，也不退回搜尋。App 程式不動。 */
const SWAPS = JSON.parse(readRepo('data/swaps.json'));
async function panelPairs(panel) {
  const alts = await panel.locator('.swap-opt[data-alt]').evaluateAll((els) => els.map((e) => e.dataset.alt));
  const hrefs = await panel.locator('.swap-demo a').evaluateAll((els) => els.map((a) => a.getAttribute('href')));
  return { alts, hrefs };
}
test('QA-DS3 伸展換動作清單（清單＋引導）：每個備用都顯示 videos.json 登錄的那支 Short，沒有搜尋連結', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-stretch');
  const sids = await page.locator('#stretch-body [data-st-swap]').evaluateAll((els) => els.map((e) => e.dataset.stSwap));
  expect(sids.length).toBe(8);
  let links = 0;
  for (const id of sids) {
    await page.click(`#stretch-body [data-st-swap="${id}"]`);
    const panel = page.locator('#stretch-body .swap-panel');
    const want = SWAPS.stretch[id].map((a) => a.id);
    await expect(panel.locator('.swap-opt[data-alt]')).toHaveCount(want.length);
    await expect(panel.locator('.swap-demo a'), `${id} 每個備用都有示範連結`).toHaveCount(want.length);
    const { alts, hrefs } = await panelPairs(panel);
    expect(alts, `${id} 備用順序＝swaps.json`).toEqual(want);
    expect(hrefs, `${id} 連結＝各自的 Short`).toEqual(want.map(SHORT));
    for (const [i, a] of SWAPS.stretch[id].entries()) {
      const link = panel.locator('.swap-demo a').nth(i);
      await expectShortLink(link, a.id);
      await expect(link).toContainText(a.name);
    }
    links += hrefs.length;
    await page.click(`#stretch-body [data-st-swap="${id}"]`);
  }
  expect(links).toBe(24);
  await expectNoSearch(page, '伸展清單');
  // 伸展引導中的換動作清單：一樣每個備用都有 Short
  await page.click('#st-start-full');
  await expect(page.locator('#guide')).toBeVisible();
  await page.click('#g-swap');
  const gp = page.locator('#guide .swap-panel');
  const { alts, hrefs } = await panelPairs(gp);
  expect(alts.length).toBe(3);
  expect(hrefs).toEqual(alts.map(SHORT));
  await expectNoSearch(page, '伸展引導');
  await page.click('#g-exit');
});

test('QA-DS4 只改 videos.json：拿掉一筆 → 那個備用的連結消失（不退回搜尋）；換掉 youtubeId → 連結跟著換', async ({ page }) => {
  const DROP = ['standing-cat-cow', 'goblet-squat'];
  const CHANGE = { 'seated-cat-cow': 'QAinject001', 'smith-squat': 'QAinject002' };
  const items = VIDEOS.items.filter((v) => !DROP.includes(v.id)).map((v) => (CHANGE[v.id] ? { ...v, youtubeId: CHANGE[v.id] } : v));
  expect(items.length).toBe(VIDEOS.items.length - DROP.length);
  await page.route('**/data/videos.json', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...VIDEOS, items }) }));
  await openApp(page);
  // 伸展清單：貓牛式的 3 個備用 → 坐姿＝新 id、站姿＝沒有、四足波浪＝原本的 Short
  await gotoTab(page, 's-stretch');
  await page.click('#stretch-body [data-st-swap="cat-cow"]');
  let panel = page.locator('#stretch-body .swap-panel');
  await expect(panel.locator('.swap-opt[data-alt]')).toHaveCount(3);
  await expect(panel.locator('.swap-demo a')).toHaveCount(2);
  expect((await panelPairs(panel)).hrefs).toEqual(['https://www.youtube.com/shorts/QAinject001', SHORT('quadruped-spinal-wave')]);
  await expect(panel.locator('.swap-demo a').first()).toContainText('坐姿貓牛式');
  await expect(panel.locator('.swap-demo', { hasText: '站姿貓牛式' })).toHaveCount(0);
  await expectNoSearch(page, '伸展清單（拿掉站姿貓牛式）');
  await page.click('#stretch-body [data-st-swap="cat-cow"]');
  // 伸展引導中的換動作清單：一樣
  await page.click('#st-start-full');
  await expect(page.locator('#guide')).toBeVisible();
  await page.click('#g-swap');
  panel = page.locator('#guide .swap-panel');
  await expect(panel.locator('.swap-demo a')).toHaveCount(2);
  expect((await panelPairs(panel)).hrefs).toEqual(['https://www.youtube.com/shorts/QAinject001', SHORT('quadruped-spinal-wave')]);
  // 換成坐姿貓牛式：引導畫面的縮圖開新的 id
  await panel.locator('.swap-opt[data-alt="seated-cat-cow"]').click();
  await expect(page.locator('#guide h2')).toHaveText('坐姿貓牛式');
  await expect(page.locator('#guide a.thumb')).toHaveAttribute('href', 'https://www.youtube.com/shorts/QAinject001');
  await expectNoSearch(page, '伸展引導');
  await page.click('#g-exit');
  // 健身房：深蹲的備用（腿推＝原本的 Short、高腳杯深蹲＝拿掉、史密斯深蹲＝新 id）
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  await page.click('#gym-body [data-list-swap="squat"]');
  const gp = page.locator('#gym-body .swap-panel');
  await expect(gp.locator('.swap-opt[data-alt]')).toHaveCount(3);
  await expect(gp.locator('.swap-demo a')).toHaveCount(2);
  const hrefs = await gp.locator('.swap-demo a').evaluateAll((els) => els.map((a) => a.getAttribute('href')));
  expect(hrefs.sort()).toEqual([SHORT('leg-press'), 'https://www.youtube.com/shorts/QAinject002'].sort());
  await expectNoSearch(page, '健身房深蹲換動作清單');
});

test('QA-SB3 375px：居家課表卡（約 44 分、肩 5 組、背 4 組）截圖＋不橫捲', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-place="home"]');
  const body = page.locator('#gym-body');
  await expect(body.locator('.card-sub').first()).toHaveText('自重＋彈力帶 · 7 個動作 · 本週 0/4');
  await expect(body.locator('.card-meta')).toHaveText('約 44 分 · 肩 5 組 · 背 4 組');
  await expectTagBesideTitle(page);
  const sets = await body.locator('.list').first().locator('.row .s').filter({ hasText: '組 ×' }).allInnerTexts();
  expect(sets.map((t) => Number(t.split(' 組')[0]))).toEqual([2, 4, 3, 3, 2, 3, 1]);
  await expect(body.locator('.change-note')).toContainText('伏地挺身 3→2 組');
  await expect(body.locator('.change-note')).toContainText('背 3→4 組');
  await noHorizontalScroll(page);
  await body.screenshot({ path: SHOT('home') });
});

test('QA-SB4 舊資料：進行中的舊腿日（含提踵）開得起來、全部做完算完整 +100 XP、紀錄保留 calf-raise', async ({ page }) => {
  await openApp(page, { seed: seedWith({ draft: { id: 'old-lower', date: DATE, label: 'Lower A', type: 'lower', startedAt: `${DATE}T07:00:00+09:00`, finishedAt: null, exercises: OLD_LOWER() } }) });
  await gotoTab(page, 's-gym');
  await expect(page.locator('#gym-body')).toContainText('進行中：Lower A');
  await page.click('#gym-resume');
  await expect(page.locator('#session .ex')).toHaveCount(6);
  await expect(page.locator('#session .ex').nth(2).locator('.name')).toContainText('提踵');
  // 第 1 輪 O2：舊提踵已不在課表 → 不顯示「換動作」（第 1 輪是空面板）；還在課表的動作照常可換
  await expect(page.locator('#session .ex').nth(2).locator('[data-swap]')).toHaveCount(0);
  await expect(page.locator('#session .ex').nth(0).locator('[data-swap]')).toHaveCount(1);
  const before = await gymXp(page);
  const n = await doAllSets(page);
  expect(n).toBe(12);
  await page.click('#ss-finish');
  await expect(page.locator('#sheet')).toBeVisible();
  await expect(page.locator('#sheet')).toContainText('12 / 12');
  await expect(page.locator('#sheet')).not.toContainText('部分完成');
  await page.click('#gs-ok');
  expect(await gymXp(page) - before).toBe(100);
  const v4 = await liveV4(page);
  expect(v4.gym.draft).toBeNull();
  expect(v4.gym.sessions.at(-1).exercises[2].id).toBe('calf-raise');
});

test('QA-SB5 舊資料：進行中的舊腿日小腿已換成坐姿提踵（舊對應）→ 沒有失效的換動作鈕、做完照算 +100 XP', async ({ page }) => {
  const exs = OLD_LOWER();
  exs[2] = oldEx('seated-calf-raise', '坐姿提踵', 'isolation', 2, { swappedFrom: 'calf-raise' });
  await openApp(page, { seed: seedWith({ swaps: { 'calf-raise': 'seated-calf-raise' }, draft: { id: 'old-lower-sw', date: DATE, label: 'Lower A', type: 'lower', startedAt: `${DATE}T07:00:00+09:00`, finishedAt: null, exercises: exs } }) });
  await gotoTab(page, 's-gym');
  await page.click('#gym-resume');
  const card = page.locator('#session .ex').nth(2);
  await expect(card.locator('.name')).toContainText('坐姿提踵');
  // 第 1 輪 O2：「換回原動作：坐姿提踵」按了沒反應 → 現在不顯示換動作鈕
  await expect(card.locator('[data-swap]')).toHaveCount(0);
  await expect(page.locator('#gym-reset-swaps')).toHaveCount(0);
  const before = await gymXp(page);
  await doAllSets(page);
  await page.click('#ss-finish');
  await expect(page.locator('#sheet')).toBeVisible();
  await page.click('#gs-ok');
  expect(await gymXp(page) - before).toBe(100);
});

test('QA-SB6 舊資料：進行中的舊上半身（含平板臥推、14 組）全部做完 → 完整 +100 XP；之後的課是新課表', async ({ page }) => {
  await openApp(page, { seed: seedWith({ draft: { id: 'old-upper', date: DATE, label: 'Upper A', type: 'upper', startedAt: `${DATE}T07:00:00+09:00`, finishedAt: null, exercises: OLD_UPPER() } }) });
  await gotoTab(page, 's-gym');
  await page.click('#gym-resume');
  await expect(page.locator('#session .ex').nth(1).locator('.name')).toContainText('平板臥推');
  await expect(page.locator('#session .ex').nth(1).locator('a.thumb')).toHaveAttribute('href', /youtube\.com\/shorts\//);
  const before = await gymXp(page);
  expect(await doAllSets(page)).toBe(14);
  await page.click('#ss-finish');
  await expect(page.locator('#sheet')).toContainText('14 / 14');
  await expect(page.locator('#sheet')).toContainText('2,800'); // 14 組 × 20 kg × 10 下
  await page.click('#gs-ok');
  expect(await gymXp(page) - before).toBe(100);
  await gotoTab(page, 's-gym');
  // 今天已完成 → 上方是「今天完成了」卡；下方課表清單已是新課表（沒有平板臥推、有反向飛鳥）
  await expect(page.locator('#gym-body')).toContainText('今天完成了：Upper A');
  await page.click('[data-gym-type="upper"]');
  await expect(page.locator('#gym-body .section-title').first()).toContainText('Upper B 課表');
  await expect(page.locator('#gym-body .list').first().locator('.row')).toHaveCount(7);
  await expect(page.locator('#gym-body .list').first()).toContainText('反向飛鳥');
  await expect(page.locator('#gym-body .list').first()).not.toContainText('平板臥推');
});

test('QA-SB7 舊資料：舊的換動作對應（平板臥推→啞鈴臥推、提踵→坐姿提踵）不算「已換」、資料不刪；平板臥推歷史：換成平板臥推會預填舊重量', async ({ page }) => {
  const hist = { id: 'h-old', date: '2026-09-28', label: 'Upper A', startedAt: '2026-09-28T18:00:00+09:00', finishedAt: '2026-09-28T19:00:00+09:00', exercises: OLD_UPPER().map((e) => ({ id: e.id, name: e.name, kind: e.kind, sets: e.sets.map(() => ({ weight: e.id === 'bench-press' ? 62.5 : 20, reps: 8, done: true })) })) };
  await openApp(page, { seed: seedWith({ sessions: [hist], swaps: { 'bench-press': 'dumbbell-bench-press', 'calf-raise': 'seated-calf-raise' } }) });
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="upper"]');
  await expect(page.locator('#gym-body .card-meta')).toHaveText('約 43 分 · 肩 5 組 · 背 5 組');
  await expect(page.locator('#gym-body .list .tag', { hasText: '已替換' })).toHaveCount(0);
  // 第 1 輪 O1：只剩舊對應時不出現「全部換回原動作（2 項已換）」；伸展頁也一樣；資料原樣保留（不偷刪）
  await expect(page.locator('#gym-reset-swaps')).toHaveCount(0);
  await gotoTab(page, 's-stretch');
  await expect(page.locator('#st-reset-swaps')).toHaveCount(0);
  expect((await liveV4(page)).gym.swaps).toEqual({ 'bench-press': 'dumbbell-bench-press', 'calf-raise': 'seated-calf-raise' });
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="upper"]');
  await page.click('[data-list-swap="incline-db-press"]');
  await page.locator('#gym-body .swap-opt[data-alt="bench-press"]').click();
  await expect(page.locator('#gym-body .list .row').first()).toContainText('平板臥推');
  await page.click('#gym-start');
  await expect(page.locator('#session .ex').first().locator('.name')).toContainText('平板臥推');
  await expect(page.locator('#session .ex').first().locator('tr[data-si]').first().locator('input[data-k=weight]')).toHaveValue('62.5');
  await page.click('#ss-exit');
  await gotoTab(page, 's-progress');
  await expect(page.locator('#s-progress')).toContainText('平板臥推');
});

test('QA-SB7b 舊對應＋1 個有效對應：「全部換回」只算有效的 1 項、確認框寫健身房 1 項，按下後全部清空', async ({ page }) => {
  await openApp(page, { seed: seedWith({ swaps: { 'bench-press': 'dumbbell-bench-press', 'calf-raise': 'seated-calf-raise', 'lat-pulldown': 'machine-pulldown' } }) });
  await gotoTab(page, 's-gym');
  await expect(page.locator('#gym-reset-swaps')).toHaveText('全部換回原動作（1 項已換）');
  // 換成器械下拉（3 組）後，背的組數照樣算 5
  await expect(page.locator('#gym-body .card-meta')).toHaveText('約 43 分 · 肩 5 組 · 背 5 組');
  await gotoTab(page, 's-stretch');
  await expect(page.locator('#st-reset-swaps')).toHaveText('全部換回原動作（1 項已換）');
  await gotoTab(page, 's-gym');
  let msg = '';
  page.once('dialog', (d) => { msg = d.message(); d.accept(); });
  await page.click('#gym-reset-swaps');
  await expect(page.locator('#gym-reset-swaps')).toHaveCount(0);
  expect(msg).toContain('健身房 1 項、伸展 0 項');
  expect((await liveV4(page)).gym.swaps).toEqual({});
});

/* QA-SB10（徒手小腿備用 pogo-hop／tibialis-raise 不建議加 kg）：D34 起這兩個動作已不在備用表，畫面上換不到 → 刪除。
   bodyweight 規則仍在程式裡，由 tests/core.test.mjs「D33 只用體重的健身房動作」單元測試守住；D34 後備用表沒有 bodyweight: true 的健身房動作。 */
test('QA-SB10 D34：備用表沒有只用體重的健身房動作，也沒有任何小腿動作的換動作清單', () => {
  expect(Object.values(SWAPS.gym).flat().filter((a) => a.bodyweight === true).map((a) => a.id)).toEqual([]);
  expect(Object.keys(SWAPS.gym)).not.toContain('leg-press-calf-press');
  for (const id of D34_REMOVED) expect(Object.values(SWAPS.gym).flat().map((a) => a.id)).not.toContain(id);
});

for (const fx of ['v1-minimal.json', 'v2-real.json', 'v3.json', 'v3-reverted-to-v2.json', 'v3-v2a-reverted-to-v2.json', 'v4-no-nutrition.json']) {
  test(`QA-SB8 fixture ${fx}：健身房頁顯示新課表卡（約 N 分）、開兩次結果相同`, async ({ page }) => {
    await openApp(page, { seed: seedState(readFixture(fx)) });
    await expect(page.locator('#boot-error')).toHaveCount(0);
    await gotoTab(page, 's-gym');
    await expect(page.locator('#gym-body .card-meta')).toHaveText(/^約 \d+ 分/);
    const first = await page.locator('#gym-body').innerText();
    const v4a = await liveV4(page);
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    await gotoTab(page, 's-gym');
    expect(await page.locator('#gym-body').innerText()).toBe(first);
    expect(await liveV4(page)).toEqual(v4a);
  });
}

pwTest('QA-SB9 離線：SW 安裝後斷網重開，健身房頁新課表卡、腿日換動作面板（含 Short 連結）、開課做完都可用；口令照常；不連 youtube.com', async ({ browser, baseURL }) => {
  const context = await browser.newContext(contextOptions({ serviceWorkers: 'allow' }));
  const w = watchContext(context);
  w.allowHosts.add('i.ytimg.com');
  await context.route('https://i.ytimg.com/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64') }));
  const page = await context.newPage();
  await installClock(page, '2026-12-09T18:30:00+09:00');
  await page.goto(`${baseURL}/index.html`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
  const cacheName = swCacheOf(readRepo('sw.js')); // 從 sw.js 讀，不寫死版號
  expect(cacheName).toMatch(/^daily-ten-v\d+$/);
  expect(cacheNumber(cacheName), '契約 STOP 7：CACHE ≥ v47').toBeGreaterThanOrEqual(47);
  /* 等 SW 裝好並接管。waitForFunction 不等 async 函式的回傳值（Promise 一律當成 true），所以用 expect.poll。 */
  await expect.poll(() => page.evaluate(async (name) => {
    const keys = await caches.keys();
    if (!keys.includes(name)) return false;
    const c = await caches.open(name);
    return (await c.keys()).length > 30 && !!navigator.serviceWorker.controller;
  }, cacheName), { timeout: 20_000 }).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 20_000 });
  await dismissCelebrations(page);
  await page.click('#tabs button[data-s="s-gym"]');
  await expect(page.locator('#gym-body .card-meta')).toHaveText('約 43 分 · 肩 5 組 · 背 5 組');
  await expect(page.locator('#gym-body .change-note')).toBeVisible();
  // 反向飛鳥：示範只是連結，離線時網址照樣在（點了才由 iOS 開 YouTube）
  await expect(page.locator('#gym-body .list .row').nth(4).locator('a.thumb')).toHaveAttribute('href', SHORT('reverse-fly'));
  await page.click('[data-gym-type="lower"]');
  // D34：腿日是新課表（約 37 分、第 3 格分腿蹲）；分腿蹲換動作面板離線照常
  await expect(page.locator('#gym-body .card-meta')).toHaveText('約 37 分');
  await expect(page.locator('#gym-body .list .row').nth(2)).toContainText('保加利亞分腿蹲');
  await page.click('[data-list-swap="bulgarian-split-squat"]');
  await expect(page.locator('#gym-body .swap-panel .swap-opt[data-alt]')).toHaveCount(3);
  await expect(page.locator('#gym-body .swap-panel .swap-cue').nth(1)).toContainText('一步一步往前走');
  await expect(page.locator('#gym-body .swap-panel .swap-demo a')).toHaveCount(3);
  for (const [i, id] of D33['bulgarian-split-squat'].alts.entries()) await expect(page.locator('#gym-body .swap-panel .swap-demo a').nth(i)).toHaveAttribute('href', SHORT(id));
  await page.click('[data-list-swap="bulgarian-split-squat"]');
  await page.click('#gym-start');
  await expect(page.locator('#session .ex')).toHaveCount(6);
  // 進行中：保加利亞分腿蹲的口令文字照常
  await expect(page.locator('#session .ex').nth(2).locator('.sub')).toContainText('後腳腳背放在長椅上');
  const rows = page.locator('#session tr[data-si]');
  const n = await rows.count();
  for (let i = 0; i < n; i++) { await rows.nth(i).locator('input[data-k=weight]').fill('30'); await rows.nth(i).locator('input[data-k=reps]').fill('10'); await rows.nth(i).locator('.ok').click(); }
  await page.click('#ss-finish');
  await expect(page.locator('#sheet .big')).toContainText('+100 XP');
  await context.setOffline(false);
  expect(w.requests.filter((u) => /youtube\.com/.test(u)), '沒有任何 youtube.com 請求（示範只是連結，沒有 iframe、沒有 fetch）').toEqual([]);
  w.allowConsoleErrors = true; // 離線時縮圖 <img> 載入失敗會印 console error，屬預期（與 offline.spec 相同）
  assertWatchClean(w);
  await context.close();
});

/* 契約 STOP 8：示範只是連結；縮圖連不到（沒網路）時是色塊，口令文字照常。
   Playwright 的 setOffline 管不到 Service Worker 自己發的請求（SB9 實測：離線重開後縮圖仍載入 480×360），
   所以這裡不開 SW，直接讓 i.ytimg.com 一律連線失敗，看畫面退回色塊。 */
test('QA-DS5 縮圖連不到：反向飛鳥、保加利亞分腿蹲（D34）的入口仍是 Short 連結、縮圖是色塊（背景不透明、圖 0 寬）、口令文字照常；沒有 iframe', async ({ page, guard }) => {
  await page.route('https://i.ytimg.com/**', (route) => route.abort('internetdisconnected'));
  guard.allowConsoleErrors = true; // 縮圖載入失敗會印 console error，屬預期
  await openApp(page);
  await gotoTab(page, 's-gym');
  const fallback = async (thumb, id, where) => {
    await expectShortLink(thumb, id);
    await thumb.scrollIntoViewIfNeeded();
    await expect.poll(() => thumb.locator('img').evaluate((i) => i.complete && i.naturalWidth === 0), { message: `${where} 縮圖載入失敗` }).toBe(true);
    const box = await boxOf(thumb);
    const bg = await thumb.evaluate((a) => getComputedStyle(a).backgroundColor);
    expect(bg, `${where} 色塊背景`).not.toMatch(/^(transparent|rgba\(0, 0, 0, 0\))$/);
    expect(box.w >= 44 && box.h >= 44, `${where} 色塊大小`).toBe(true);
    return bg;
  };
  for (const [main, cfg] of Object.entries(D33)) {
    if (cfg.type === 'lower') await page.click('[data-gym-type="lower"]'); else await page.click('[data-gym-type="upper"]');
    const row = page.locator('#gym-body .list').first().locator('.row').nth(cfg.row);
    const bg = await fallback(row.locator('a.thumb'), main, `${main} 預覽`);
    console.log(`[QA observed] ${main} 縮圖失敗時色塊背景 ${bg}`);
    // 換動作清單：備用的口令文字照常
    await page.click(`[data-list-swap="${main}"]`);
    const cues = await page.locator('#gym-body .swap-panel .swap-cue').allInnerTexts();
    expect(cues.length).toBe(3);
    for (const c of cues) expect(c.length, `${main} 備用口令`).toBeGreaterThan(10);
    await page.click(`[data-list-swap="${main}"]`);
  }
  // 進行中課程卡（腿日）：保加利亞分腿蹲的縮圖色塊＋口令（D34 取代腿推機小腿推）
  await page.click('#gym-start');
  const card = page.locator('#session .ex').nth(2);
  await fallback(card.locator('.ex-head a.thumb'), 'bulgarian-split-squat', '進行中 保加利亞分腿蹲');
  await expect(card.locator('.sub')).toContainText('後腳腳背放在長椅上');
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(guard.requests.filter((u) => /youtube\.com/.test(u)), 'youtube.com 請求').toEqual([]);
});
