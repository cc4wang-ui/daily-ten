/* 活力訓練第 2 輪（做事方的回歸測試）：教學卡「怎麼做」、表外週次標籤、停－動每週上限、引導的螢幕恆亮與 fallback。
   教學卡的期望值讀 data/vitality.json：這裡驗的是「資料檔既有內容有顯示在畫面上」，不是數字對不對（那在 qa-vitality.spec.js）。 */
import { test, expect, openApp, gotoTab, readFixture, readRepo, seedState, dismissCelebrations, storedState } from './helpers.js';

const TODAY = '2026-12-05';
const NOW = `${TODAY}T08:30:00+09:00`;
const D = JSON.parse(readRepo('data/vitality.json'));
const daysAgo = (n) => new Date(Date.UTC(2026, 11, 5) - n * 86400000).toISOString().slice(0, 10);
function vitState(week, vit = {}) {
  const st = JSON.parse(readFixture('v4-no-nutrition.json'));
  st.v4.vitality = { enabled: true, showOnHome: true, showSs: true, safety: { passedAt: '2026-08-01T07:00:00+09:00', pelvicFlag: false }, baseline: { age: 40, startDate: daysAgo(week * 7) }, measures: [], days: {}, ss: { stage: 1, sessions: [] }, quiz: {}, ...vit };
  return JSON.stringify(st);
}
async function open(page, raw, initWake = null) {
  if (initWake) await page.addInitScript(initWake);
  await openApp(page, { now: NOW, seed: seedState(raw) });
  await gotoTab(page, 's-home');
  await dismissCelebrations(page);
  await page.click('#vit-home-card');
  await expect(page.locator('#s-vitality')).toHaveClass(/active/);
}
const text = async (loc) => (await loc.evaluate((el) => el.textContent)).replace(/\s+/g, ' ');

test('VIT-L1 第 0 週：怎麼做卡片自動展開「找肌肉」，步驟、鏡子自查、常見錯誤、日常練習都在', async ({ page }) => {
  await open(page, vitState(0));
  await expect(page.locator('#vit-learn-pf')).toHaveAttribute('open', '');
  const t = await text(page.locator('#vit-learn-pf'));
  for (const s of [...D.pf.find, D.pf.mirror, D.pf.mirrorFail, ...D.pf.functional.items]) expect(t).toContain(s);
  for (const m of D.pf.mistakes) { expect(t).toContain(m.mistake); expect(t).toContain(m.fix); }
  await expect(page.locator('#vit-learn-pf li').first()).toBeVisible();
});

test('VIT-L2 第 1 週：三張教學卡預設收起，點開看得到有氧規則與停－動步驟', async ({ page }) => {
  await open(page, vitState(1));
  for (const id of ['pf', 'aerobic', 'ss']) await expect(page.locator(`#vit-learn-${id}`)).not.toHaveAttribute('open', '');
  await page.click('#vit-learn-aerobic summary');
  const a = await text(page.locator('#vit-learn-aerobic'));
  for (const s of [D.aerobic.warmup.text, D.aerobic.cooldown.text, ...D.aerobic.rules, ...D.aerobic.stop.signs, D.aerobic.stop.action]) expect(a).toContain(s);
  await expect(page.locator('#vit-learn-aerobic li').first()).toBeVisible();
  await page.click('#vit-learn-ss summary');
  const s = await text(page.locator('#vit-learn-ss'));
  for (const x of [D.ss.precheck, ...D.ss.steps]) expect(s).toContain(x);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('VIT-L3 骨盆項目鎖住或隱藏停－動時，對應的教學卡不出現', async ({ page }) => {
  await open(page, vitState(1, { safety: { passedAt: '2026-08-01T07:00:00+09:00', pelvicFlag: true } }));
  await expect(page.locator('#vit-learn-aerobic')).toHaveCount(1);
  await expect(page.locator('#vit-learn-pf')).toHaveCount(0);
  await expect(page.locator('#vit-learn-ss')).toHaveCount(0);
});
test('VIT-L3b 設定隱藏停－動：教學卡也不出現', async ({ page }) => {
  await open(page, vitState(1, { showSs: false }));
  await expect(page.locator('#vit-learn-pf')).toHaveCount(1);
  await expect(page.locator('#vit-learn-ss')).toHaveCount(0);
});

test('VIT-P1 第 25 週：標籤不再寫第 13–24 週', async ({ page }) => {
  await open(page, vitState(25));
  await expect(page.locator('#vit-week .card-title')).toHaveText('第 25 週');
  await expect(page.locator('#vit-week .tag')).toHaveText(D.weeks.pastLabel);
  await expect(page.locator('#vit-past')).toHaveText(D.weeks.pastNote);
  expect(await text(page.locator('#vit-resist'))).not.toContain('第 13–24 週');
});
test('VIT-P1b 第 24 週：標籤照表', async ({ page }) => {
  await open(page, vitState(24));
  await expect(page.locator('#vit-week .tag')).toHaveText('第 13–24 週');
  await expect(page.locator('#vit-past')).toHaveCount(0);
});

test('VIT-S1 停－動本週已練滿 3 天：今天算完成、顯示 3/2–3、再點不會多記', async ({ page }) => {
  const ses = (n) => ({ id: `s${n}`, date: daysAgo(n), stage: 1, stops: 0, seconds: 0, at: `${daysAgo(n)}T21:00:00+09:00` });
  /* 第 1 週第 6 天（開始日是 13 天前）：這個訓練週是 6 天前到今天 */
  await open(page, vitState(1, { baseline: { age: 40, startDate: daysAgo(13) }, ss: { stage: 1, sessions: [ses(3), ses(2), ses(1)] } }));
  const row = page.locator('.vit-task[data-id="ss"]');
  await expect(row).toHaveClass(/done/);
  const t = await text(row);
  expect(t).toContain('3/2–3');
  expect(t).toContain(D.ss.weekFullText);
  await page.click('.vit-task-check[data-id="ss"]');
  expect((await storedState(page)).v4.vitality.ss.sessions.length).toBe(3);
});

const FAKE_WAKE = () => {
  window.__wake = { requests: 0, releases: 0 };
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
    window.__wake.requests += 1;
    const s = { released: false, _cb: [], addEventListener(_, cb) { this._cb.push(cb); }, async release() { if (this.released) return; this.released = true; window.__wake.releases += 1; this._cb.forEach((cb) => cb()); } };
    return s;
  } } });
};
const NO_WAKE = () => { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: undefined }); };
const REJECT_WAKE = () => { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { throw new Error('NotAllowedError'); } } }); };

for (const id of ['pf', 'aerobic', 'ss']) {
  test(`VIT-W1 ${id} 引導：開始才要求螢幕恆亮，離開就放掉`, async ({ page }) => {
    await open(page, vitState(1), FAKE_WAKE);
    await page.click(`.vit-task-guide[data-id="${id}"]`);
    expect((await page.evaluate(() => window.__wake)).requests).toBe(0);
    await page.click('#vg-start');
    await expect.poll(() => page.evaluate(() => window.__wake.requests)).toBe(1);
    await expect(page.locator('#vg-wake')).toBeHidden();
    await page.click('#vg-exit');
    await expect.poll(() => page.evaluate(() => window.__wake.releases)).toBe(1);
  });
  test(`VIT-W2 ${id} 引導：不支援螢幕恆亮時顯示提示，計時照常`, async ({ page }) => {
    await open(page, vitState(1), NO_WAKE);
    await page.click(`.vit-task-guide[data-id="${id}"]`);
    await page.click('#vg-start');
    await expect(page.locator('#vg-wake')).toBeVisible();
    await expect(page.locator('#vg-wake')).toContainText('時間會自動跟上');
    await expect(page.locator('#vg-total')).not.toHaveText('');
  });
}
test('VIT-W3 螢幕恆亮被拒絕：顯示提示，不出錯', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await open(page, vitState(1), REJECT_WAKE);
  await page.click('.vit-task-guide[data-id="aerobic"]');
  await page.click('#vg-start');
  await expect(page.locator('#vg-wake')).toBeVisible();
  expect(errors).toEqual([]);
});
test('VIT-W4 回到前景：重新要求螢幕恆亮，倒數用時間戳追上', async ({ page }) => {
  await open(page, vitState(1), FAKE_WAKE);
  await page.click('.vit-task-guide[data-id="aerobic"]');
  await page.click('#vg-start');
  await expect.poll(() => page.evaluate(() => window.__wake.requests)).toBe(1);
  await expect(page.locator('#vg-total')).toHaveText('剩 30:00');
  /* 模擬鎖螢幕：系統放掉 wake lock、計時器停擺 5 分鐘（只推時鐘、不跑計時器），再回到前景 */
  await page.evaluate(() => { window.__wake.releases = 0; });
  await page.clock.setSystemTime(new Date(new Date(NOW).getTime() + 5 * 60 * 1000));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('#vg-total')).toHaveText(/剩 (25:00|24:5\d)/);
});
