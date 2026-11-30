/* 居家全身（2026-11-30）：Cross「我在台灣時沒辦法去健身房，要新增全身的自重訓練，我有中等重量的彈力帶」。
   驗：健身房頁最上面有「健身房｜居家」切換；切到居家 → 7 個動作、沒有上半身／腿日鈕、重開還在、今日頁同步；
   開課的組數表沒有 kg 欄、只填次數；完成後算健身房 1 次（+100 XP、本週 1/4）；切回健身房照原本順序。 */
import { test, expect, openApp, waitReady, gotoTab, liveV4, storedState, expectTouchTargets, hideToast, noHorizontalScroll } from './helpers.js';

const NOW = '2026-11-04T08:30:00+09:00';
const homeBtn = (page) => page.locator('#gym-body [data-gym-place=home]');
const gymBtn = (page) => page.locator('#gym-body [data-gym-place=gym]');

test('居家全身：切換 → 課表 7 個動作 → 重開還在 → 今日頁同步 → 切回健身房', async ({ page }) => {
  await openApp(page, { now: NOW });
  await gotoTab(page, 's-gym');
  await expect(gymBtn(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(homeBtn(page)).toHaveAttribute('aria-pressed', 'false');
  await expectTouchTargets(page, '#gym-body .gym-place');
  expect((await storedState(page)).v4.gym.place).toBeUndefined();

  await homeBtn(page).click();
  await expect(page.locator('#gym-title')).toHaveText('居家訓練');
  await expect(page.locator('#gym-body')).toContainText('下一次：居家全身');
  await expect(page.locator('#gym-body')).toContainText('自重＋彈力帶 · 7 個動作');
  await expect(page.locator('#gym-body .row')).toHaveCount(7);
  await expect(page.locator('#gym-body [data-gym-type]')).toHaveCount(0);
  await expect(page.locator('#gym-body .row a.thumb')).toHaveCount(7); // 每個動作都有示範 Short
  await expect(homeBtn(page)).toHaveAttribute('aria-pressed', 'true');
  await noHorizontalScroll(page);
  expect((await storedState(page)).v4.gym.place).toBe('home');

  // 換動作在居家課表也能用
  await page.click('[data-list-swap="push-up"]');
  await expect(page.locator('#gym-body .swap-opt[data-alt]')).toHaveCount(3);
  await page.click('[data-list-swap="push-up"]');

  await page.reload();
  await waitReady(page);
  await expect(page.locator('.habit.gym .meta')).toContainText('下一次：居家全身');
  await gotoTab(page, 's-gym');
  await expect(page.locator('#gym-body .row')).toHaveCount(7);

  await hideToast(page);
  await gymBtn(page).click();
  await expect(page.locator('#gym-title')).toHaveText('健身房');
  await expect(page.locator('#gym-body')).toContainText('下一次：Upper A');
  await expect(page.locator('#gym-body [data-gym-type]')).toHaveCount(2);
  expect((await storedState(page)).v4.gym.place).toBeUndefined();
});

test('居家全身：開課沒有 kg 欄 → 只填次數 → 完成算健身房 1 次 → 下一次仍是居家、健身房順序不變', async ({ page }) => {
  await openApp(page, { now: NOW });
  await gotoTab(page, 's-gym');
  await homeBtn(page).click();
  await page.click('#gym-start');
  await expect(page.locator('#session h2')).toHaveText('居家全身');
  await expect(page.locator('#session .ex')).toHaveCount(7);
  await expect(page.locator('#session input[data-k=weight]')).toHaveCount(0);
  await expect(page.locator('#session thead').first()).not.toContainText('kg');
  await noHorizontalScroll(page);
  const rows = page.locator('#session tr[data-si]');
  const n = await rows.count();
  expect(n).toBe(18);
  for (let i = 0; i < n; i++) {
    const r = rows.nth(i);
    await r.locator('input[data-k=reps]').fill('10');
    await r.locator('.ok').click();
  }
  await expect(page.locator('#rest')).toBeVisible(); // 休息計時照常
  await page.click('#rest-skip');
  // 先離開再回來：進行中的課還在，切換鈕收起來
  await page.click('#ss-exit');
  await gotoTab(page, 's-gym');
  await expect(page.locator('#gym-body')).toContainText('進行中：居家全身');
  await expect(page.locator('#gym-body [data-gym-place]')).toHaveCount(0);
  await page.click('#gym-resume');
  await page.click('#ss-finish');
  await expect(page.locator('#gs-t')).toHaveText('居家全身 完成');
  await expect(page.locator('#sheet')).toContainText('總次數');
  await expect(page.locator('#sheet')).toContainText('180');
  await expect(page.locator('#sheet .big')).toContainText('+100 XP');
  await page.click('#gs-ok');
  const v4 = await liveV4(page);
  expect(v4.gym.place).toBe('home');
  expect(v4.gym.sessions.map((s) => s.label)).toEqual(['居家全身']);
  await expect(page.locator('.habit.gym .meta')).toContainText('居家全身 · 18 組');
  await gotoTab(page, 's-gym');
  await expect(page.locator('#gym-body')).toContainText('今天完成了：居家全身');
  await expect(page.locator('#gym-body')).toContainText('180 下 · 18 組 · 本週 1/4');
  // 第二次開課：預填上次的次數，建議不提 kg
  await hideToast(page);
  await gymBtn(page).click();
  await expect(page.locator('#gym-body')).toContainText('Upper A 課表'); // 居家課不推進上半身／腿日順序
});
