/* qa-checker：D33 肩背加強＋小腿不用提踵機（runs/shoulder-back-calf/contract.md）獨立驗收。
   只透過畫面操作；localStorage 只在開 App 前寫 fixture。
   涵蓋：375px 截圖（上半身課表卡、腿日小腿換動作面板、居家課表卡）、不橫捲、新入口的觸控尺寸、
   舊資料（進行中的舊腿日含提踵／已換成坐姿提踵、進行中的舊上半身含平板臥推全部做完、舊的換動作對應）、
   v1／v2／v3／被改回 v2 的 fixture 開健身房頁、同一份資料開兩次結果相同。 */
import { test as pwTest } from '@playwright/test';
import { test, expect, openApp, gotoTab, liveV4, readFixture, seedState, NOW_ISO, noHorizontalScroll, readRepo, swCacheOf, contextOptions, watchContext, assertWatchClean, dismissCelebrations, installClock } from './helpers.js';

const SHOT = (name) => new URL(`../../reports/qa-shoulder-back-1-${name}.png`, import.meta.url).pathname;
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

test('QA-SB1 375px：上半身課表卡（約 43 分、肩背 9 組、改版說明、反向飛鳥搜尋入口）截圖＋不橫捲＋入口尺寸', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  const body = page.locator('#gym-body');
  await expect(body.locator('.card-sub').first()).toHaveText(/上半身 · 7 個動作 · 約 43 分 · 肩背 9 組 · 本週/);
  await expect(body.locator('.change-note')).toBeVisible();
  await noHorizontalScroll(page);
  const thumb = body.locator('.list .row').nth(4).locator('a.thumb-search');
  const link = body.locator('.list .row').nth(4).locator('a.video-link');
  const t = await boxOf(thumb), l = await boxOf(link);
  console.log(`[QA observed] 反向飛鳥搜尋縮圖 ${t.w}×${t.h}、搜尋連結 ${l.w}×${l.h}`);
  expect(t.w >= 44 && t.h >= 44, '搜尋縮圖 ≥44×44').toBe(true);
  expect(l.w >= 44 || l.h >= 44, '搜尋連結至少一邊 ≥44（專案 expectTouchTargets 的規則）').toBe(true);
  await expect(thumb).toHaveAttribute('target', '_blank');
  await expect(thumb).toHaveAttribute('rel', /noopener/);
  await body.screenshot({ path: SHOT('upper') });
});

test('QA-SB2 375px：腿日小腿換動作面板（3 個非提踵＋各自搜尋連結）截圖＋不橫捲＋入口尺寸與間距', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  const body = page.locator('#gym-body');
  await expect(body.locator('.card-sub').first()).toHaveText(/腿日 · 6 個動作 · 約 34 分 · 本週/);
  await page.click('[data-list-swap="leg-press-calf-press"]');
  const panel = body.locator('.swap-panel');
  await expect(panel.locator('.swap-opt[data-alt]')).toHaveCount(3);
  await noHorizontalScroll(page);
  const demos = panel.locator('.swap-demo a');
  await expect(demos).toHaveCount(3);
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
  await panel.scrollIntoViewIfNeeded();
  await page.locator('#gym-body section.card').filter({ has: page.locator('.list') }).screenshot({ path: SHOT('lower-calf-swap') });
  // 換成脛前肌抬起後，課表卡那一列的縮圖也變成搜尋入口
  await panel.locator('.swap-opt[data-alt="tibialis-raise"]').click();
  await expect(body.locator('.list .row').nth(2).locator('a.thumb-search')).toHaveAttribute('href', /search_query=tibialis/);
  await expect(body.locator('.card-sub').first()).toHaveText(/約 34 分/);
  // 進行中：換過的小腿一樣有搜尋入口、不橫捲
  await page.click('#gym-start');
  await expect(page.locator('#session .ex').nth(2).locator('.name')).toContainText('脛前肌抬起');
  await expect(page.locator('#session .ex').nth(2).locator('a.thumb-search')).toHaveAttribute('href', /search_query=tibialis/);
  await noHorizontalScroll(page);
});

test('QA-SB3 375px：居家課表卡（約 44 分、肩背 8 組）截圖＋不橫捲', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-place="home"]');
  const body = page.locator('#gym-body');
  await expect(body.locator('.card-sub').first()).toHaveText(/自重＋彈力帶 · 7 個動作 · 約 44 分 · 肩背 8 組 · 本週/);
  await expect(body.locator('.change-note')).toContainText('伏地挺身 3→2 組');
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
  // 舊提踵的「換動作」：備用表已移除 → 記錄面板長什麼樣（不能白屏）
  await page.locator('#session .ex').nth(2).locator('[data-swap]').click();
  const panelText = await page.locator('#session .swap-panel').innerText();
  console.log(`[QA observed] 進行中舊提踵的換動作面板：「${panelText.replace(/\s+/g, ' ')}」；選項數 ${await page.locator('#session .swap-panel .swap-opt').count()}`);
  await page.locator('#session .ex').nth(2).locator('[data-swap]').click(); // 收起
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

test('QA-SB5 舊資料：進行中的舊腿日小腿已換成坐姿提踵（舊對應）→ 換回鈕的行為、做完照算 +100 XP', async ({ page }) => {
  const exs = OLD_LOWER();
  exs[2] = oldEx('seated-calf-raise', '坐姿提踵', 'isolation', 2, { swappedFrom: 'calf-raise' });
  await openApp(page, { seed: seedWith({ swaps: { 'calf-raise': 'seated-calf-raise' }, draft: { id: 'old-lower-sw', date: DATE, label: 'Lower A', type: 'lower', startedAt: `${DATE}T07:00:00+09:00`, finishedAt: null, exercises: exs } }) });
  await gotoTab(page, 's-gym');
  await page.click('#gym-resume');
  const card = page.locator('#session .ex').nth(2);
  await expect(card.locator('.name')).toContainText('坐姿提踵');
  await card.locator('[data-swap]').click();
  const restore = page.locator('#session .swap-panel .swap-opt[data-restore]');
  const restoreText = (await restore.count()) ? await restore.innerText() : '(沒有換回鈕)';
  if (await restore.count()) await restore.click();
  const nameAfter = await page.locator('#session .ex').nth(2).locator('.name').innerText();
  console.log(`[QA observed] 換回鈕文字「${restoreText.trim()}」；按下後動作名稱「${nameAfter.trim()}」；swaps=${JSON.stringify((await liveV4(page)).gym.swaps)}`);
  if (await page.locator('#session .swap-panel').count()) await page.locator('#session .ex').nth(2).locator('[data-swap]').click();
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

test('QA-SB7 舊資料：舊的換動作對應（平板臥推→啞鈴臥推、提踵→坐姿提踵）＋平板臥推歷史：畫面不壞、換成平板臥推會預填舊重量', async ({ page }) => {
  const hist = { id: 'h-old', date: '2026-09-28', label: 'Upper A', startedAt: '2026-09-28T18:00:00+09:00', finishedAt: '2026-09-28T19:00:00+09:00', exercises: OLD_UPPER().map((e) => ({ id: e.id, name: e.name, kind: e.kind, sets: e.sets.map(() => ({ weight: e.id === 'bench-press' ? 62.5 : 20, reps: 8, done: true })) })) };
  await openApp(page, { seed: seedWith({ sessions: [hist], swaps: { 'bench-press': 'dumbbell-bench-press', 'calf-raise': 'seated-calf-raise' } }) });
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="upper"]');
  await expect(page.locator('#gym-body .card-sub').first()).toHaveText(/約 43 分 · 肩背 9 組/);
  await expect(page.locator('#gym-body .list .tag', { hasText: '已替換' })).toHaveCount(0);
  const reset = page.locator('#gym-reset-swaps');
  console.log(`[QA observed] 舊對應殘留時的全部換回鈕：${(await reset.count()) ? `「${(await reset.innerText()).trim()}」` : '沒有顯示'}`);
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

for (const fx of ['v1-minimal.json', 'v2-real.json', 'v3.json', 'v3-reverted-to-v2.json', 'v3-v2a-reverted-to-v2.json', 'v4-no-nutrition.json']) {
  test(`QA-SB8 fixture ${fx}：健身房頁顯示新課表卡（約 N 分）、開兩次結果相同`, async ({ page }) => {
    await openApp(page, { seed: seedState(readFixture(fx)) });
    await expect(page.locator('#boot-error')).toHaveCount(0);
    await gotoTab(page, 's-gym');
    const sub = page.locator('#gym-body .card-sub').first();
    await expect(sub).toHaveText(/約 \d+ 分/);
    const first = await page.locator('#gym-body').innerText();
    const v4a = await liveV4(page);
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    await gotoTab(page, 's-gym');
    expect(await page.locator('#gym-body').innerText()).toBe(first);
    expect(await liveV4(page)).toEqual(v4a);
  });
}

pwTest('QA-SB9 離線：SW 安裝後斷網重開，健身房頁新課表卡、腿日換動作面板、開課做完都可用（搜尋連結不會自己連線）', async ({ browser, baseURL }) => {
  const context = await browser.newContext(contextOptions({ serviceWorkers: 'allow' }));
  const w = watchContext(context);
  w.allowHosts.add('i.ytimg.com');
  await context.route('https://i.ytimg.com/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64') }));
  const page = await context.newPage();
  await installClock(page, '2026-12-09T18:30:00+09:00');
  await page.goto(`${baseURL}/index.html`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
  const cacheName = swCacheOf(readRepo('sw.js'));
  expect(cacheName).toBe('daily-ten-v46');
  await page.waitForFunction(async (name) => {
    const keys = await caches.keys();
    if (!keys.includes(name)) return false;
    const c = await caches.open(name);
    return (await c.keys()).length > 30 && !!navigator.serviceWorker.controller;
  }, cacheName, { timeout: 20_000 });
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 20_000 });
  await dismissCelebrations(page);
  await page.click('#tabs button[data-s="s-gym"]');
  await expect(page.locator('#gym-body .card-sub').first()).toHaveText(/約 43 分 · 肩背 9 組/);
  await expect(page.locator('#gym-body .change-note')).toBeVisible();
  await page.click('[data-gym-type="lower"]');
  await page.click('[data-list-swap="leg-press-calf-press"]');
  await expect(page.locator('#gym-body .swap-panel .swap-opt[data-alt]')).toHaveCount(3);
  await page.click('[data-list-swap="leg-press-calf-press"]');
  await page.click('#gym-start');
  await expect(page.locator('#session .ex')).toHaveCount(6);
  const rows = page.locator('#session tr[data-si]');
  const n = await rows.count();
  for (let i = 0; i < n; i++) { await rows.nth(i).locator('input[data-k=weight]').fill('30'); await rows.nth(i).locator('input[data-k=reps]').fill('10'); await rows.nth(i).locator('.ok').click(); }
  await page.click('#ss-finish');
  await expect(page.locator('#sheet .big')).toContainText('+100 XP');
  await context.setOffline(false);
  expect(w.requests.filter((u) => /youtube\.com\/results/.test(u)), '搜尋網址不會自己連線').toEqual([]);
  w.allowConsoleErrors = true; // 離線時縮圖 <img> 載入失敗會印 console error，屬預期（與 offline.spec 相同）
  assertWatchClean(w);
  await context.close();
});
