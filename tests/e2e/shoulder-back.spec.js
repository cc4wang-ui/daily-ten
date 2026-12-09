/* D33 肩背加強＋小腿不用提踵機（2026-12-09，runs/shoulder-back-calf/contract.md）。
   只透過畫面操作：課表卡的「約 N 分 · 肩 N 組 · 背 N 組」（肩、背分開算，兩個都要增加）、改版說明、新動作與小腿／後三角備用的示範都開查證過的 Short（2026-12-09 返工，runs/demo-shorts）、
   小腿的 3 個備用都不是提踵、舊資料（平板臥推、提踵、舊的換動作對應、進行中的舊課表）開得起來也完成得了。 */
import { test, expect, openApp, gotoTab, liveV4, readFixture, readRepo, seedState, NOW_ISO } from './helpers.js';

const GYM = JSON.parse(readRepo('data/gym.json'));
const VIDEOS = JSON.parse(readRepo('data/videos.json'));
const SHORT = (id) => `https://www.youtube.com/shorts/${VIDEOS.items.find((v) => v.id === id).youtubeId}`;

test('上半身課表卡：約 43 分、肩 5 組、背 5 組、改版說明；7 個動作（含反向飛鳥）都開 Short，沒有 YouTube 搜尋', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  const body = page.locator('#gym-body');
  await expect(body).toContainText('下一次：Upper A');
  await expect(body.locator('.card-sub').first()).toHaveText('上半身 · 7 個動作 · 本週 0/4');
  await expect(body.locator('.card-meta')).toHaveText('約 43 分 · 肩 5 組 · 背 5 組');
  // 375px：副標題分兩行後，「+100 XP」標籤留在標題右邊（沒有被擠到下一行）
  const tag = await body.locator('.card-head > .tag.gym').first().boundingBox();
  const title = await body.locator('.card-head .card-title').first().boundingBox();
  expect(tag.y).toBeLessThan(title.y + title.height);
  expect(tag.x).toBeGreaterThan(title.x + title.width);
  await expect(body.locator('.change-note')).toContainText('背 4→5 組');
  await expect(body.locator('.change-note')).toContainText('胸 4→2 組');
  await expect(body.locator('.change-note')).toContainText('手臂 4→2 組');
  const rows = body.locator('.list').first().locator('.row');
  await expect(rows).toHaveCount(7);
  await expect(rows.nth(1)).toContainText('3 組 × 6–10 下');
  await expect(rows.nth(2)).toContainText('3 組 × 10–15 下');
  await expect(rows.nth(5)).toContainText('1 組 × 10–15 下');
  await expect(rows.nth(4)).toContainText('反向飛鳥（後三角）');
  await expect(rows.nth(4).locator('a.thumb')).toHaveAttribute('href', SHORT('reverse-fly'));
  await expect(rows.nth(4).locator('a.thumb img')).toHaveAttribute('src', /i\.ytimg\.com\/vi\/7tgx6QHB0-A\//);
  await expect(rows.nth(4).locator('.video-link')).toHaveAttribute('href', SHORT('reverse-fly'));
  await expect(body.locator('.list').first().locator('a.thumb[href^="https://www.youtube.com/shorts/"]')).toHaveCount(7);
  await expect(page.locator('a[href*="search_query"]')).toHaveCount(0);
  await expect(body.locator('.list').first()).not.toContainText('平板臥推');
  // 進行中的課：反向飛鳥的縮圖一樣開 Short
  await page.click('#gym-start');
  await expect(page.locator('#session .ex')).toHaveCount(7);
  await expect(page.locator('#session tr[data-si]')).toHaveCount(14);
  await expect(page.locator('#session .ex').nth(4).locator('.ex-head a.thumb')).toHaveAttribute('href', SHORT('reverse-fly'));
  // 換動作清單：反向飛鳥的 3 個備用（面拉、啞鈴、滑輪）各有 Short 連結
  await page.locator('#session .ex').nth(4).locator('[data-swap]').click();
  const sp = page.locator('#session .swap-panel');
  await expect(sp.locator('.swap-demo a')).toHaveCount(3);
  for (const [i, id] of ['face-pull', 'db-rear-delt-fly', 'cable-rear-delt-fly'].entries()) await expect(sp.locator('.swap-demo a').nth(i)).toHaveAttribute('href', SHORT(id));
  await expect(page.locator('a[href*="search_query"]')).toHaveCount(0);
});

test('腿日：小腿是腿推機小腿推；按「換」的 3 個備用都不是提踵、各有示範 Short；時間與改版前相同', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  const body = page.locator('#gym-body');
  await expect(body).toContainText('下一次：Lower A');
  await expect(body.locator('.card-sub').first()).toHaveText('腿日 · 6 個動作 · 本週 0/4');
  await expect(body.locator('.card-meta')).toHaveText('約 34 分');
  await expect(body.locator('.change-note')).toContainText('腳尖農夫走');
  const calf = body.locator('.list').first().locator('.row').nth(2);
  await expect(calf).toContainText('腿推機小腿推');
  await expect(calf.locator('a.thumb')).toHaveAttribute('href', SHORT('leg-press-calf-press'));
  await page.click('[data-list-swap="leg-press-calf-press"]');
  const panel = body.locator('.swap-panel');
  await expect(panel.locator('.swap-opt[data-alt]')).toHaveCount(3);
  const names = await panel.locator('.swap-opt[data-alt] .swap-name').allInnerTexts();
  expect(names.map((t) => t.trim())).toEqual(['腳尖農夫走', '脛前肌抬起（小腿前側）', '原地彈跳']);
  for (const n of names) expect(n).not.toContain('提踵');
  await expect(panel.locator('.swap-demo a')).toHaveCount(3);
  for (const [i, id] of ['tiptoe-farmer-walk', 'tibialis-raise', 'pogo-hop'].entries()) {
    await expect(panel.locator('.swap-demo a').nth(i)).toHaveAttribute('href', SHORT(id));
    await expect(panel.locator('.swap-demo a').nth(i)).toHaveAttribute('target', '_blank');
  }
  await expect(page.locator('a[href*="search_query"]')).toHaveCount(0);
  // 換成脛前肌抬起：課表卡跟著換、預估時間不變
  await panel.locator('.swap-opt[data-alt="tibialis-raise"]').click();
  await expect(calf).toContainText('脛前肌抬起');
  await expect(calf).toContainText('已替換');
  await expect(calf.locator('a.thumb')).toHaveAttribute('href', SHORT('tibialis-raise'));
  await expect(body.locator('.card-meta')).toHaveText('約 34 分');
  expect((await liveV4(page)).gym.swaps).toEqual({ 'leg-press-calf-press': 'tibialis-raise' });
});

test('居家全身：約 44 分、肩 5 組、背 4 組；伏地挺身 2 組、划船 4 組、開肩 3 組、死蟲式 1 組', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-place="home"]');
  const body = page.locator('#gym-body');
  await expect(body.locator('.card-sub').first()).toHaveText('自重＋彈力帶 · 7 個動作 · 本週 0/4');
  await expect(body.locator('.card-meta')).toHaveText('約 44 分 · 肩 5 組 · 背 4 組');
  const rows = body.locator('.list').first().locator('.row');
  await expect(rows.nth(0)).toContainText('2 組 × 8–15 下');
  await expect(rows.nth(1)).toContainText('4 組 × 12–20 下');
  await expect(rows.nth(5)).toContainText('3 組 × 15–20 下');
  await expect(rows.nth(6)).toContainText('1 組 × 8–12 下');
  await expect(body.locator('.change-note')).toContainText('背 3→4 組');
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
  // 只有舊的對應（課表已經沒有平板臥推、提踵）：不算「已換」，不出現「全部換回」
  await expect(page.locator('#gym-reset-swaps')).toHaveCount(0);
  await page.click('#gym-resume');
  await expect(page.locator('#session .ex')).toHaveCount(7);
  await expect(page.locator('#session .ex').nth(1).locator('.name')).toContainText('平板臥推');
  // 舊課表的平板臥推已不在課表：沒有「換動作」鈕（沒有選項、也換不回去）；還在課表的動作照常可換
  await expect(page.locator('#session .ex').nth(1).locator('[data-swap]')).toHaveCount(0);
  await expect(page.locator('#session .ex').nth(0).locator('[data-swap]')).toHaveCount(1);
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
  await expect(page.locator('#gym-body .card-meta')).toHaveText('約 43 分 · 肩 5 組 · 背 5 組');
  await expect(page.locator('#gym-reset-swaps')).toHaveCount(0);
  await expect(page.locator('#gym-body .list').first().locator('.tag', { hasText: '已替換' })).toHaveCount(0);
  expect(GYM.templates.upper.map((e) => e.id)).not.toContain('bench-press');
});
