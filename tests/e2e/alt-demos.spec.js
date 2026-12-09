/* 範圍二（2026-12-09，runs/demo-shorts/contract.md）：換動作清單裡的備用動作（健身房 53＋伸展 24）補上查證過的 Short。
   只透過畫面操作：打開換動作清單 → 每個備用下面有「看「名稱」示範 Short」→ 連到 data/videos.json 登錄的那支；換過去以後課表列的縮圖也開它。
   全程不能出現 YouTube 搜尋連結。 */
import { test, expect, openApp, gotoTab, readRepo } from './helpers.js';

const VIDEOS = JSON.parse(readRepo('data/videos.json'));
const SWAPS = JSON.parse(readRepo('data/swaps.json'));
const SHORT = (id) => {
  const v = VIDEOS.items.find((x) => x.id === id);
  return v ? `https://www.youtube.com/shorts/${v.youtubeId}` : `缺 Short：${id}`;
};

test('資料：健身房與伸展的每個備用動作都在 videos.json 有 Short（youtubeId 不重複）', () => {
  const all = [...Object.values(SWAPS.gym).flat(), ...Object.values(SWAPS.stretch).flat()];
  expect(all.length).toBeGreaterThan(80);
  for (const a of all) expect(SHORT(a.id), a.id).toMatch(/^https:\/\/www\.youtube\.com\/shorts\/[A-Za-z0-9_-]{11}$/);
  const ids = VIDEOS.items.map((v) => v.youtubeId);
  expect(new Set(ids).size).toBe(ids.length);
});

test('健身房：側平舉的換動作清單 3 個備用各有 Short；換成器械側平舉後，課表列的縮圖開器械版的 Short', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  const body = page.locator('#gym-body');
  await page.click('[data-list-swap="lateral-raise"]');
  const panel = body.locator('.swap-panel');
  const alts = SWAPS.gym['lateral-raise'];
  await expect(panel.locator('.swap-demo a')).toHaveCount(alts.length);
  for (const [i, a] of alts.entries()) {
    const link = panel.locator('.swap-demo a').nth(i);
    await expect(link).toHaveAttribute('href', SHORT(a.id));
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toContainText(a.name);
  }
  await panel.locator('.swap-opt[data-alt="machine-lateral-raise"]').click();
  const row = body.locator('.list').first().locator('.row').nth(2);
  await expect(row).toContainText('已替換');
  await expect(row.locator('a.thumb')).toHaveAttribute('href', SHORT('machine-lateral-raise'));
  await expect(page.locator('a[href*="search_query"]')).toHaveCount(0);
});

test('居家：彈力帶坐姿划船的換動作清單 3 個備用各有 Short', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-place="home"]');
  await page.click('[data-list-swap="band-seated-row"]');
  const panel = page.locator('#gym-body .swap-panel');
  const alts = SWAPS.gym['band-seated-row'];
  await expect(panel.locator('.swap-demo a')).toHaveCount(alts.length);
  for (const [i, a] of alts.entries()) await expect(panel.locator('.swap-demo a').nth(i)).toHaveAttribute('href', SHORT(a.id));
  await expect(page.locator('a[href*="search_query"]')).toHaveCount(0);
});

test('伸展：每個項目的換動作清單，備用都有 Short；換成坐姿貓牛式後縮圖開坐姿版', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-stretch');
  const body = page.locator('#stretch-body');
  const origIds = await body.locator('[data-st-swap]').evaluateAll((els) => els.map((e) => e.dataset.stSwap));
  expect(origIds.length).toBeGreaterThan(0);
  for (const id of origIds) {
    await body.locator(`[data-st-swap="${id}"]`).click();
    const panel = body.locator('.swap-panel');
    const alts = SWAPS.stretch[id] || [];
    await expect(panel.locator('.swap-demo a'), id).toHaveCount(alts.length);
    for (const [i, a] of alts.entries()) await expect(panel.locator('.swap-demo a').nth(i)).toHaveAttribute('href', SHORT(a.id));
    await body.locator(`[data-st-swap="${id}"]`).click(); // 收起
  }
  await body.locator('[data-st-swap="cat-cow"]').click();
  await body.locator('.swap-panel .swap-opt[data-alt="seated-cat-cow"]').click();
  await expect(body.locator('a.thumb[href="' + SHORT('seated-cat-cow') + '"]')).toHaveCount(1);
  await expect(page.locator('a[href*="search_query"]')).toHaveCount(0);
});
