/* qa-checker：D34 真的從上一版（main，CACHE v48）升級到這一版（v49）——CLAUDE.md §10「要從上一版升級一次，並確認新功能的畫面元素存在」。
   需要上一版的檔案樹，所以預設跳過；要跑時先準備舊樹再指定 QA_OLD_TREE：
     git archive <上一版 commit> | tar -x -C /tmp/old-tree
     QA_OLD_TREE=/tmp/old-tree PW_CHROMIUM_PATH=... npx playwright test tests/e2e/qa-leg-split-squat-upgrade.spec.js --trace off
   第 1 輪（2026-12-11）用 origin/main 7046478 跑過：PASS（報告 reports/qa-leg-split-squat-1.md）。 */
import { test as base, expect } from '@playwright/test';
import { contextOptions, switchableServer, waitControlled, requestSwUpdate, dismissCelebrations, REPO_DIR, MAIN_KEY } from './helpers.js';

const OLD_TREE = process.env.QA_OLD_TREE;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const ready = (page) => page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 20_000 });

base.skip(!OLD_TREE, '沒有 QA_OLD_TREE（上一版的檔案樹），跳過升級驗收');

base('QA-UP v48→v49：舊版開一堂腿日（含小腿推）先離開 → 升級 → 進行中照常做完 +100 XP；之後的腿日課表是分腿蹲；設定頁 v49', async ({ browser }) => {
  const srv = await switchableServer(4590);
  srv.setRoot(OLD_TREE);
  const context = await browser.newContext(contextOptions({ serviceWorkers: 'allow' }));
  await context.route('https://i.ytimg.com/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  const page = await context.newPage();
  await page.goto(srv.url());
  await ready(page);
  await waitControlled(page, 'daily-ten-v48');
  await dismissCelebrations(page);
  await page.click('#tabs button[data-s="s-gym"]');
  await page.click('[data-gym-type="lower"]');
  await expect(page.locator('#gym-body .card-meta')).toHaveText('約 34 分');
  await expect(page.locator('#gym-body .list .row').nth(2)).toContainText('腿推機小腿推');
  await page.click('#gym-start');
  await expect(page.locator('#session .ex').nth(2).locator('.name')).toContainText('腿推機小腿推');
  // 先做第 1 組再離開
  const r0 = page.locator('#session tr[data-si]').first();
  await r0.locator('input[data-k=weight]').fill('60'); await r0.locator('input[data-k=reps]').fill('8'); await r0.locator('.ok').click();
  await page.click('#ss-exit');
  await expect(page.locator('#gym-body')).toContainText('進行中：Lower A');
  const before = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), MAIN_KEY));

  srv.setRoot(REPO_DIR);
  await page.evaluate(() => { window.__qaOldDoc = 1; });
  await requestSwUpdate(page);
  await waitControlled(page, 'daily-ten-v49');
  await expect.poll(async () => { try { return await page.evaluate(() => window.__qaOldDoc === 1); } catch { return null; } }, { message: '閒置時自動重新載入（D23）', timeout: 20_000 }).toBe(false);
  await ready(page);
  await dismissCelebrations(page);
  const after = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), MAIN_KEY));
  expect(after.v4.gym.draft, '升級不動進行中的課').toEqual(before.v4.gym.draft);
  await page.click('#tabs button[data-s="s-gym"]');
  await expect(page.locator('#gym-body')).toContainText('進行中：Lower A');
  await page.click('#gym-resume');
  const cards = page.locator('#session .ex');
  await expect(cards).toHaveCount(6);
  await expect(cards.nth(2).locator('.name')).toContainText('腿推機小腿推');
  await expect(cards.nth(2).locator('[data-swap]')).toHaveCount(0);
  const rows = page.locator('#session tr[data-si]');
  const n = await rows.count();
  for (let i = 1; i < n; i++) { const r = rows.nth(i); await r.locator('input[data-k=weight]').fill('60'); await r.locator('input[data-k=reps]').fill('8'); await r.locator('.ok').click(); }
  await page.click('#ss-finish');
  await expect(page.locator('#sheet')).toContainText(`${n} / ${n}`);
  await expect(page.locator('#sheet .big')).toContainText('+100 XP');
  await page.click('#gs-ok');
  await dismissCelebrations(page);
  await page.click('#tabs button[data-s="s-gym"]');
  await expect(page.locator('#gym-body')).toContainText('今天完成了：Lower A');
  await page.click('[data-gym-type="lower"]');
  await expect(page.locator('#gym-body .section-title').first()).toContainText('Lower B 課表');
  await expect(page.locator('#gym-body .list .row').nth(2)).toContainText('保加利亞分腿蹲');
  await expect(page.locator('#gym-body .list').first()).not.toContainText('小腿推');
  const v4 = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).v4, MAIN_KEY);
  expect(v4.gym.sessions.at(-1).exercises[2].id, '紀錄保留舊動作').toBe('leg-press-calf-press');
  await page.screenshot({ path: new URL('../../reports/qa-leg-split-squat-1-upgrade-v48-v49.png', import.meta.url).pathname });
  await page.click('#tabs button[data-s="s-home"]');
  await dismissCelebrations(page);
  await page.click('#h-settings');
  await expect(page.locator('#app-version')).toHaveText('App 版本 v49');
  await context.close();
  await srv.close();
});
