/* D33 肩背加強＋小腿不用提踵機（2026-12-09，runs/shoulder-back-calf/contract.md）。
   只透過畫面操作：課表卡的「約 N 分 · 肩背 N 組」、改版說明、沒有 Short 的動作開 YouTube 搜尋、
   小腿的 3 個備用都不是提踵、舊資料（平板臥推、提踵、舊的換動作對應、進行中的舊課表）開得起來也完成得了。 */
import { test, expect, openApp, gotoTab, liveV4, readFixture, readRepo, seedState, NOW_ISO } from './helpers.js';

const GYM = JSON.parse(readRepo('data/gym.json'));
const SEARCH = /^https:\/\/www\.youtube\.com\/results\?search_query=/;

test('上半身課表卡：約 43 分、肩背 9 組、改版說明；反向飛鳥開 YouTube 搜尋，其他 6 個還是 Short', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  const body = page.locator('#gym-body');
  await expect(body).toContainText('下一次：Upper A');
  await expect(body).toContainText('上半身 · 7 個動作 · 約 43 分 · 肩背 9 組 · 本週');
  await expect(body.locator('.change-note')).toContainText('胸 4→2 組');
  const rows = body.locator('.list').first().locator('.row');
  await expect(rows).toHaveCount(7);
  await expect(rows.nth(2)).toContainText('3 組 × 10–15 下');
  await expect(rows.nth(4)).toContainText('反向飛鳥（後三角）');
  await expect(rows.nth(4).locator('a.thumb.thumb-search')).toHaveAttribute('href', /search_query=reverse%20pec%20deck/);
  await expect(rows.nth(4).locator('.video-link')).toHaveAttribute('href', SEARCH);
  await expect(body.locator('.list').first().locator('a.thumb')).toHaveCount(7);
  await expect(body.locator('.list').first().locator('a.thumb-search')).toHaveCount(1);
  await expect(body.locator('.list').first()).not.toContainText('平板臥推');
  // 進行中的課：反向飛鳥一樣有搜尋入口
  await page.click('#gym-start');
  await expect(page.locator('#session .ex')).toHaveCount(7);
  await expect(page.locator('#session tr[data-si]')).toHaveCount(15);
  await expect(page.locator('#session .ex').nth(4).locator('.ex-head a.thumb-search')).toHaveAttribute('href', SEARCH);
});

test('腿日：小腿是腿推機小腿推；按「換」的 3 個備用都不是提踵、各有示範搜尋；時間與改版前相同', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  const body = page.locator('#gym-body');
  await expect(body).toContainText('下一次：Lower A');
  await expect(body).toContainText('腿日 · 6 個動作 · 約 34 分 · 本週');
  await expect(body).not.toContainText('肩背 0 組');
  await expect(body.locator('.change-note')).toContainText('腳尖農夫走');
  const calf = body.locator('.list').first().locator('.row').nth(2);
  await expect(calf).toContainText('腿推機小腿推');
  await expect(calf.locator('a.thumb-search')).toHaveAttribute('href', /search_query=leg%20press%20calf/);
  await page.click('[data-list-swap="leg-press-calf-press"]');
  const panel = body.locator('.swap-panel');
  await expect(panel.locator('.swap-opt[data-alt]')).toHaveCount(3);
  const names = await panel.locator('.swap-opt[data-alt] .swap-name').allInnerTexts();
  expect(names.map((t) => t.trim())).toEqual(['腳尖農夫走', '脛前肌抬起（小腿前側）', '原地彈跳']);
  for (const n of names) expect(n).not.toContain('提踵');
  await expect(panel.locator('.swap-demo a')).toHaveCount(3);
  for (const a of await panel.locator('.swap-demo a').all()) await expect(a).toHaveAttribute('href', SEARCH);
  // 換成脛前肌抬起：課表卡跟著換、預估時間不變
  await panel.locator('.swap-opt[data-alt="tibialis-raise"]').click();
  await expect(calf).toContainText('脛前肌抬起');
  await expect(calf).toContainText('已替換');
  await expect(body).toContainText('約 34 分');
  expect((await liveV4(page)).gym.swaps).toEqual({ 'leg-press-calf-press': 'tibialis-raise' });
});

test('居家全身：肩背 8 組、約 44 分；伏地挺身 2 組、彈力帶開肩 3 組', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-place="home"]');
  const body = page.locator('#gym-body');
  await expect(body).toContainText('自重＋彈力帶 · 7 個動作 · 約 44 分 · 肩背 8 組');
  const rows = body.locator('.list').first().locator('.row');
  await expect(rows.nth(0)).toContainText('2 組 × 8–15 下');
  await expect(rows.nth(5)).toContainText('3 組 × 15–20 下');
  await expect(body.locator('.change-note')).toContainText('伏地挺身 3→2 組');
});

test('舊資料：舊的換動作對應＋進行中的舊課表（平板臥推、提踵）開得起來、做得完、紀錄保留舊動作', async ({ page }) => {
  const st = JSON.parse(readFixture('v4-no-nutrition.json'));
  const date = NOW_ISO.slice(0, 10);
  const OLD_UPPER = [['incline-db-press', '上斜臥推', 'compound'], ['bench-press', '平板臥推', 'compound'], ['lateral-raise', '側平舉', 'isolation'], ['lat-pulldown', '滑輪下拉', 'compound'], ['upper-back-row', '上背划船（手肘外展）', 'compound'], ['bicep-curl', '二頭彎舉', 'isolation'], ['tricep-extension', '三頭伸展', 'isolation']];
  st.v4.gym = {
    ...st.v4.gym,
    swaps: { 'bench-press': 'dumbbell-bench-press', 'calf-raise': 'seated-calf-raise' },
    draft: { id: 'old-draft', date, label: 'Upper A', type: 'upper', startedAt: `${date}T07:00:00+09:00`, finishedAt: null,
      exercises: OLD_UPPER.map(([id, name, kind]) => ({ id, name, kind, reps: '6–10', cue: '', alt: null, swappedFrom: null, suggestion: '', last: null, sets: [{ weight: 0, reps: 0, done: false }, { weight: 0, reps: 0, done: false }] })) },
  };
  await openApp(page, { seed: seedState(JSON.stringify(st)) });
  await gotoTab(page, 's-gym');
  await expect(page.locator('#gym-body')).toContainText('進行中：Upper A');
  await page.click('#gym-resume');
  await expect(page.locator('#session .ex')).toHaveCount(7);
  await expect(page.locator('#session .ex').nth(1).locator('.name')).toContainText('平板臥推');
  const rows = page.locator('#session tr[data-si]');
  for (let i = 0; i < 7; i++) { // 舊課表 14 組的一半
    await rows.nth(i).locator('input[data-k=weight]').fill('20');
    await rows.nth(i).locator('input[data-k=reps]').fill('8');
    await rows.nth(i).locator('.ok').click();
  }
  await page.click('#ss-finish');
  await expect(page.locator('#sheet')).toBeVisible();
  await page.click('#gs-ok');
  const v4 = await liveV4(page);
  expect(v4.gym.draft).toBeNull();
  const done = v4.gym.sessions[v4.gym.sessions.length - 1];
  expect(done.exercises[1].id).toBe('bench-press');
  // 下一次用新課表；舊的對應不影響畫面
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="upper"]');
  await expect(page.locator('#gym-body')).toContainText('肩背 9 組');
  await expect(page.locator('#gym-body .list').first().locator('.tag', { hasText: '已替換' })).toHaveCount(0);
  expect(GYM.templates.upper.map((e) => e.id)).not.toContain('bench-press');
});
