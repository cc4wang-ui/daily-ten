/* D34 腿日換分腿蹲（2026-12-11，runs/leg-split-squat/contract.md）。
   只透過畫面操作：腿日課表卡（約 37 分、改版說明、保加利亞分腿蹲與它的 Short）、分腿蹲與腿前伸展的換動作面板（各自的 Short、不重複弓箭步）、
   舊資料（小腿推的舊對應、把腿前伸展換成分腿蹲的舊對應、進行中含小腿推的舊腿日）開得起來、做得完、XP 照算。 */
import { test, expect, openApp, gotoTab, liveV4, readFixture, readRepo, seedState, NOW_ISO } from './helpers.js';

const VIDEOS = JSON.parse(readRepo('data/videos.json'));
const SHORT = (id) => `https://www.youtube.com/shorts/${VIDEOS.items.find((v) => v.id === id).youtubeId}`;

test('腿日課表卡：小腿推換成保加利亞分腿蹲（開 Short）、約 37 分、改版說明；按「換」有 3 個弓箭步備用各有 Short', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  const body = page.locator('#gym-body');
  await expect(body).toContainText('下一次：Lower A');
  await expect(body.locator('.card-sub').first()).toHaveText('腿日 · 6 個動作 · 本週 0/4');
  await expect(body.locator('.card-meta')).toHaveText('約 37 分');
  await expect(body.locator('.change-note')).toContainText('小腿推換成保加利亞分腿蹲');
  await expect(body.locator('.change-note')).toContainText('34→37 分');
  const list = body.locator('.list').first();
  await expect(list).not.toContainText('小腿推');
  await expect(list).not.toContainText('提踵');
  const row = list.locator('.row').nth(2);
  await expect(row).toContainText('保加利亞分腿蹲');
  await expect(row).toContainText('8–12 下');
  await expect(row.locator('a.thumb')).toHaveAttribute('href', SHORT('bulgarian-split-squat'));
  await expect(list.locator('a.thumb[href^="https://www.youtube.com/shorts/"]')).toHaveCount(6);
  await page.click('[data-list-swap="bulgarian-split-squat"]');
  const panel = body.locator('.swap-panel');
  await expect(panel.locator('.swap-opt[data-alt]')).toHaveCount(3);
  const names = await panel.locator('.swap-opt[data-alt] .swap-name').allInnerTexts();
  expect(names.map((t) => t.trim())).toEqual(['前弓箭步', '行走弓箭步', '啞鈴後跨弓箭步']);
  await expect(panel.locator('.swap-demo a')).toHaveCount(3);
  for (const [i, id] of ['forward-lunge', 'walking-lunge', 'db-reverse-lunge'].entries()) {
    await expect(panel.locator('.swap-demo a').nth(i)).toHaveAttribute('href', SHORT(id));
    await expect(panel.locator('.swap-demo a').nth(i)).toHaveAttribute('target', '_blank');
  }
  await expect(page.locator('a[href*="search_query"]')).toHaveCount(0);
  // 換成行走弓箭步：課表卡跟著換、時間不變（同是複合動作）
  await panel.locator('.swap-opt[data-alt="walking-lunge"]').click();
  await expect(row).toContainText('行走弓箭步');
  await expect(row).toContainText('已替換');
  await expect(row.locator('a.thumb')).toHaveAttribute('href', SHORT('walking-lunge'));
  await expect(body.locator('.card-meta')).toHaveText('約 37 分');
  expect((await liveV4(page)).gym.swaps).toEqual({ 'bulgarian-split-squat': 'walking-lunge' });
});

test('腿前伸展的換動作：單腿腿前伸展、西斯深蹲、腳跟墊高高腳杯深蹲（各有 Short），沒有分腿蹲或弓箭步', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  const body = page.locator('#gym-body');
  await page.click('[data-list-swap="leg-extension"]');
  const panel = body.locator('.swap-panel');
  const names = (await panel.locator('.swap-opt[data-alt] .swap-name').allInnerTexts()).map((t) => t.trim());
  expect(names).toEqual(['單腿腿前伸展', '西斯深蹲（扶架子）', '腳跟墊高高腳杯深蹲']);
  for (const n of names) expect(n).not.toMatch(/分腿蹲|弓箭步/);
  for (const [i, id] of ['single-leg-extension', 'sissy-squat', 'heel-elevated-goblet-squat'].entries()) await expect(panel.locator('.swap-demo a').nth(i)).toHaveAttribute('href', SHORT(id));
  await expect(page.locator('a[href*="search_query"]')).toHaveCount(0);
});

test('舊資料：小腿推的舊對應、腿前伸展→分腿蹲的舊對應、進行中含小腿推的舊腿日 → 開得起來、做得完（算完整課、XP 增加）、紀錄保留舊動作', async ({ page }) => {
  const st = JSON.parse(readFixture('v4-no-nutrition.json'));
  const date = NOW_ISO.slice(0, 10);
  const OLD_LOWER = [['squat', '深蹲或腿推', 'compound'], ['rdl', '羅馬尼亞硬舉（髖鉸鏈）', 'compound'], ['leg-press-calf-press', '腿推機小腿推', 'isolation'], ['adductor-machine', '內收肌器械', 'isolation'], ['leg-curl', '腿後彎舉', 'isolation'], ['leg-extension', '腿前伸展', 'isolation']];
  st.v4.gym = {
    ...st.v4.gym,
    swaps: { 'leg-press-calf-press': 'tibialis-raise', 'leg-extension': 'bulgarian-split-squat' },
    draft: { id: 'old-lower', date, label: 'Lower A', type: 'lower', startedAt: `${date}T07:00:00+09:00`, finishedAt: null,
      exercises: OLD_LOWER.map(([id, name, kind]) => ({ id, name, kind, reps: '10–15', cue: '', alt: null, swappedFrom: null, suggestion: '', last: null, sets: [{ weight: 0, reps: 0, done: false }, { weight: 0, reps: 0, done: false }] })) },
  };
  await openApp(page, { seed: seedState(JSON.stringify(st)) });
  await gotoTab(page, 's-gym');
  await expect(page.locator('#gym-body')).toContainText('進行中：Lower A');
  // 兩個舊對應都已失效：不算「已換」
  await expect(page.locator('#gym-reset-swaps')).toHaveCount(0);
  await page.click('#gym-resume');
  await expect(page.locator('#session .ex')).toHaveCount(6);
  await expect(page.locator('#session .ex').nth(2).locator('.name')).toContainText('腿推機小腿推');
  await expect(page.locator('#session .ex').nth(2).locator('[data-swap]')).toHaveCount(0);
  const rows = page.locator('#session tr[data-si]');
  await expect(rows).toHaveCount(12);
  for (let i = 0; i < 12; i++) { // 全部 12 組（6 個動作 × 2 組）都勾 → 完整課
    await rows.nth(i).locator('input[data-k=weight]').fill('20');
    await rows.nth(i).locator('input[data-k=reps]').fill('10');
    await rows.nth(i).locator('.ok').click();
  }
  await page.click('#ss-finish');
  await expect(page.locator('#sheet')).toBeVisible();
  await expect(page.locator('#sheet')).toContainText('完成組數12 / 12');
  await expect(page.locator('#sheet')).not.toContainText('部分完成');
  await expect(page.locator('#sheet .big.num')).toHaveText(/^\+[1-9]\d* XP$/);
  await page.click('#gs-ok');
  const v4 = await liveV4(page);
  expect(v4.gym.draft).toBeNull();
  const done = v4.gym.sessions[v4.gym.sessions.length - 1];
  expect(done.exercises[2].id).toBe('leg-press-calf-press');
  // 下一次腿日用新課表：分腿蹲、腿前伸展沒有被舊對應換掉、同一堂沒有重複動作
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  const list = page.locator('#gym-body .list').first();
  await expect(list.locator('.row').nth(2)).toContainText('保加利亞分腿蹲');
  await expect(list.locator('.row').nth(5)).toContainText('腿前伸展');
  await expect(list.locator('.tag', { hasText: '已替換' })).toHaveCount(0);
  await expect(list.locator('.row', { hasText: '保加利亞分腿蹲' })).toHaveCount(1);
});
