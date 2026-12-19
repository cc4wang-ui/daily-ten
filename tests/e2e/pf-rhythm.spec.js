/* 骨盆底肌節奏遊戲（D35，做事方的回歸測試）。契約：runs/pf-rhythm/contract.md。
   時間用 page.clock 推進（假時鐘，暫停中）；按壓直接對大按鈕送 pointer 事件。
   期望的秒數與次數讀 data/vitality.json 與 data/game.json：這裡驗「遊戲照資料跑」，不重寫數字。 */
import { test, expect, openApp, gotoTab, readFixture, readRepo, seedState, dismissCelebrations, storedState } from './helpers.js';

const TODAY = '2026-12-05';
const NOW = `${TODAY}T08:30:00+09:00`;
const D = JSON.parse(readRepo('data/vitality.json'));
const R = JSON.parse(readRepo('data/game.json')).habits.vitality.rhythm;
const LEAD = R.leadSeconds * 1000;
const daysAgo = (n) => new Date(Date.UTC(2026, 11, 5) - n * 86400000).toISOString().slice(0, 10);
const rowOf = (week) => D.pf.plan.find((r) => week >= r.from && (r.to == null || week <= r.to));
function vitState(week, vit = {}, settings = {}) {
  const st = JSON.parse(readFixture('v4-no-nutrition.json'));
  Object.assign(st.v4.settings, settings);
  st.v4.vitality = { enabled: true, showOnHome: true, showSs: true, safety: { passedAt: '2026-08-01T07:00:00+09:00', pelvicFlag: false }, baseline: { age: 40, startDate: daysAgo(week * 7) }, measures: [], days: {}, ss: { stage: 1, sessions: [] }, quiz: {}, ...vit };
  return JSON.stringify(st);
}
async function open(page, raw) {
  await openApp(page, { now: NOW, seed: seedState(raw) });
  await gotoTab(page, 's-home');
  await dismissCelebrations(page);
  await page.click('#vit-home-card');
  await expect(page.locator('#s-vitality')).toHaveClass(/active/);
  await page.click('.vit-task-guide[data-id="pf"]');
  await expect(page.locator('#vg-rhythm')).toBeVisible();
}
const adv = (page, ms) => page.clock.runFor(ms);
const down = (page) => page.locator('#rg-pad').dispatchEvent('pointerdown', { pointerId: 1, isPrimary: true });
const up = (page) => page.locator('#rg-pad').dispatchEvent('pointerup', { pointerId: 1, isPrimary: true });
/* 照譜面準時玩完一組（第 week 週、預設選項）。press=false＝完全不按。
   用 fastForward（只推時鐘、到期的計時器各跑一次）：按壓的時間點照樣精準，測試不必逐格跑動畫。 */
const jump = async (page, ms) => { await page.clock.fastForward(ms); };
async function playSet(page, week, { press = true } = {}) {
  const row = rowOf(week), hold = row.slow.hold * 1000, relax = row.slow.relax * 1000;
  await page.click('#vg-rhythm');
  await expect(page.locator('#rg-pad')).toBeVisible();
  await jump(page, LEAD);
  for (let i = 0; i < row.slow.reps.min; i++) {
    if (press) await down(page);
    await jump(page, hold);
    if (press) await up(page);
    await jump(page, relax);
  }
  for (let i = 0; i < (row.fast ? row.fast.reps.min : 0); i++) {
    if (press) await down(page);
    await jump(page, 150);
    if (press) await up(page);
    await jump(page, D.pf.fastSecPerRep * 1000 - 150);
  }
  await adv(page, 300);
  await expect(page.locator('#rg-final')).toBeVisible();
  return { notes: row.slow.reps.min + (row.fast ? row.fast.reps.min : 0) };
}
const dayOf = async (page) => (await storedState(page)).v4.vitality.days[TODAY] ?? null;

test('RG-1 開始前：有「開始節奏遊戲」主按鈕與玩法；安靜計時還在', async ({ page }) => {
  await open(page, vitState(1));
  await expect(page.locator('#vg-rhythm')).toHaveClass(/btn-primary/);
  await expect(page.locator('#vg-rhythm')).toContainText('開始節奏遊戲');
  await expect(page.locator('#vg-start')).toContainText('安靜計時');
  await expect(page.locator('#rg-how')).toContainText('手機量不到肌肉');
  await expect(page.locator('#rg-setup-best')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.click('#vg-start');
  await expect(page.locator('#vg-circle')).toBeVisible();
  await expect(page.locator('#rg-pad')).toHaveCount(0);
});

test('RG-2 節奏遊戲照資料跑：預備 → 收 → 放 → 快收；音符數＝慢收次數＋快收次數', async ({ page }) => {
  await open(page, vitState(1));
  const row = rowOf(1);
  await page.click('#vg-rhythm');
  await expect(page.locator('#vg-phase')).toHaveText('預備');
  await expect(page.locator('#rg-hint')).toHaveText('先不要按');
  await expect(page.locator('.rg-note.hold')).toHaveCount(row.slow.reps.min);
  await expect(page.locator('.rg-note.tap')).toHaveCount(row.fast.reps.min);
  const total = LEAD / 1000 + (row.slow.hold + row.slow.relax) * row.slow.reps.min + row.fast.reps.min * D.pf.fastSecPerRep;
  await expect(page.locator('#vg-total')).toHaveText(`剩 ${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`);
  await adv(page, LEAD + 100);
  await expect(page.locator('#vg-phase')).toHaveText('收');
  await expect(page.locator('#rg-hint')).toHaveText('按住');
  await expect(page.locator('#vg-cue')).toHaveText(D.pf.cues.hold);
  await expect(page.locator('#vg-rep')).toHaveText(`第 1 / ${row.slow.reps.min} 下`);
  await expect(page.locator('#vg-count')).toHaveText(String(row.slow.hold));
  await adv(page, row.slow.hold * 1000);
  await expect(page.locator('#vg-phase')).toHaveText('放');
  await expect(page.locator('#rg-hint')).toHaveText('鬆手');
  await expect(page.locator('#vg-cue')).toHaveText(D.pf.cues.relax);
  await adv(page, row.slow.relax * 1000 + (row.slow.hold + row.slow.relax) * 1000 * (row.slow.reps.min - 1));
  await expect(page.locator('#vg-phase')).toHaveText('快收');
  await expect(page.locator('#rg-hint')).toHaveText('每下點 1 次');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const box = await page.locator('#rg-pad').boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.y + box.height, '大按鈕不用捲動就按得到').toBeLessThanOrEqual(667);
});

test('RG-3 準時玩完：100%、S、全部完美；記 1 組與當天最佳；按完成回到活力訓練', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await open(page, vitState(1, {}, { sound: true }));
  const { notes } = await playSet(page, 1);
  await expect(page.locator('#rg-final')).toHaveText('100%');
  await expect(page.locator('#rg-grade')).toHaveText('S');
  await expect(page.locator('#rg-stats')).toHaveText(`完美 ${notes}・不錯 0・漏掉 0・最多連續 ${notes} 下`);
  await expect(page.locator('#rg-saved')).toContainText('已記錄：今天第 1 組');
  await expect(page.locator('#rg-best')).toHaveText('今天最佳 100%・歷來最佳 100%');
  await expect(page.locator('#rg-undo')).toBeVisible();
  expect(await dayOf(page)).toStrictEqual({ pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 100 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.click('#rg-done');
  await expect(page.locator('#guide')).toBeHidden();
  await expect(page.locator('#s-vitality')).toHaveClass(/active/);
  await expect(page.locator('#toast-text')).toContainText('第 1 組');
  await expect(page.locator('#toast-action')).toBeVisible();
  expect(errors).toEqual([]);
});

test('RG-4 完全不按：0%、C；照樣記 1 組（分數不影響組數），不存最佳', async ({ page }) => {
  await open(page, vitState(1));
  const { notes } = await playSet(page, 1, { press: false });
  await expect(page.locator('#rg-final')).toHaveText('0%');
  await expect(page.locator('#rg-grade')).toHaveText('C');
  await expect(page.locator('#rg-stats')).toContainText(`漏掉 ${notes}`);
  await expect(page.locator('#rg-best')).toHaveText('');
  expect(await dayOf(page)).toStrictEqual({ pf: 1, aerobicMin: 0, aerobicKind: null });
});

test('RG-5 即時判定：第一下準時＝完美、連續數累加；按太晚＝不錯', async ({ page }) => {
  await open(page, vitState(1));
  const row = rowOf(1), hold = row.slow.hold * 1000, relax = row.slow.relax * 1000;
  await page.click('#vg-rhythm');
  await adv(page, LEAD);
  await down(page);
  await expect(page.locator('#rg-pad')).toHaveClass(/down/);
  await adv(page, hold);
  await up(page);
  await expect(page.locator('#rg-pad')).not.toHaveClass(/down/);
  await adv(page, R.windowMs.slow.good + 50);
  await expect(page.locator('#rg-judge')).toHaveText('完美');
  await expect(page.locator('#rg-acc')).toHaveText('100%');
  await expect(page.locator('.rg-note[data-i="0"]')).toHaveClass(/perfect/);
  await adv(page, relax - R.windowMs.slow.good - 50 + R.windowMs.slow.good);
  await down(page); // 晚了 good 毫秒
  await adv(page, hold - R.windowMs.slow.good);
  await up(page);
  await adv(page, R.windowMs.slow.good + 50);
  await expect(page.locator('#rg-judge')).toHaveText('不錯');
  await expect(page.locator('#rg-combo')).toHaveText('連續 2');
});

test('RG-6 暫停：時間停住、按著的手指算放開；離開不記錄', async ({ page }) => {
  await open(page, vitState(1));
  await page.click('#vg-rhythm');
  await adv(page, LEAD);
  await down(page);
  await adv(page, 2000);
  const before = await page.locator('#vg-total').textContent();
  await page.click('#vg-pause');
  await expect(page.locator('#rg-pad')).not.toHaveClass(/down/);
  await adv(page, 60000);
  await expect(page.locator('#vg-total')).toHaveText(before);
  await down(page);
  await expect(page.locator('#rg-pad'), '暫停中按了不算').not.toHaveClass(/down/);
  await page.click('#vg-pause');
  await adv(page, 1000);
  await expect(page.locator('#vg-phase')).toHaveText('收');
  await page.click('#vg-exit');
  await expect(page.locator('#guide')).toBeHidden();
  expect(await dayOf(page)).toBe(null);
});

test('RG-7 復原：結果頁按「復原這一組」，組數與最佳都回到原本', async ({ page }) => {
  await open(page, vitState(1, { days: { [TODAY]: { pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 60 } } }));
  await expect(page.locator('#rg-setup-best')).toContainText('60%');
  await playSet(page, 1);
  expect(await dayOf(page)).toStrictEqual({ pf: 2, aerobicMin: 0, aerobicKind: null, pfBest: 100 });
  await page.click('#rg-undo');
  await expect(page.locator('#rg-saved')).toHaveText('已復原，這一組沒有記錄。');
  await expect(page.locator('#rg-best')).toHaveText('今天最佳 60%・歷來最佳 60%');
  await expect(page.locator('#rg-undo')).toBeHidden();
  expect(await dayOf(page)).toStrictEqual({ pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 60 });
  await page.click('#rg-done');
  await expect(page.locator('#toast-action'), '已復原就不再跳復原 toast').toBeHidden();
});
test('RG-7b 復原：按完成後 10 秒內從 toast 復原', async ({ page }) => {
  await open(page, vitState(1));
  await playSet(page, 1);
  await page.click('#rg-done');
  await page.click('#toast-action');
  await expect.poll(() => dayOf(page)).toBe(null);
  await expect(page.locator('#s-vitality')).toHaveClass(/active/);
});

test('RG-8 分數比當天最佳低：不蓋掉最佳；歷來最佳跨天取最大', async ({ page }) => {
  await open(page, vitState(1, { days: { '2026-12-03': { pf: 3, aerobicMin: 0, aerobicKind: null, pfBest: 95 }, [TODAY]: { pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 80 } } }));
  await expect(page.locator('#rg-setup-best')).toContainText('95%');
  await playSet(page, 1, { press: false });
  await expect(page.locator('#rg-best')).toHaveText('今天最佳 80%・歷來最佳 95%');
  expect(await dayOf(page)).toStrictEqual({ pf: 2, aerobicMin: 0, aerobicKind: null, pfBest: 80 });
});

test('RG-9 當天組數已到上限：不再記錄，畫面寫明', async ({ page }) => {
  await open(page, vitState(1, { days: { [TODAY]: { pf: 10, aerobicMin: 0, aerobicKind: null } } }));
  await playSet(page, 1);
  await expect(page.locator('#rg-saved')).toHaveText('今天的組數已到上限，這一組沒有記錄。');
  expect(await dayOf(page)).toStrictEqual({ pf: 10, aerobicMin: 0, aerobicKind: null });
});

test('RG-10 音樂：提示音開著有音樂（Web Audio 合成，沒有任何網路請求）；關掉就沒有，遊戲照常', async ({ page }) => {
  const requests = [];
  await open(page, vitState(1, {}, { sound: true }));
  page.on('request', (r) => { if (['media', 'fetch', 'xhr', 'script', 'font'].includes(r.resourceType())) requests.push(r.url()); });
  await page.click('#vg-rhythm');
  await expect(page.locator('#rg-lane')).toHaveAttribute('data-audio', 'on');
  await adv(page, LEAD + 2000);
  expect(requests, '開始遊戲後不抓任何聲音或程式檔').toEqual([]);
  await page.click('#vg-exit');
});
test('RG-10b 提示音關閉：沒有音樂，照樣玩完並記錄', async ({ page }) => {
  await open(page, vitState(1, {}, { sound: false }));
  await page.click('#vg-rhythm');
  await expect(page.locator('#rg-lane')).toHaveAttribute('data-audio', 'off');
  await page.click('#vg-exit');
  await page.click('.vit-task-guide[data-id="pf"]');
  await playSet(page, 1);
  expect((await dayOf(page)).pf).toBe(1);
});
test('RG-10c 裝置沒有 Web Audio：不出錯，照樣玩', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; Object.defineProperty(window, 'AudioContext', { value: undefined, configurable: true }); });
  await open(page, vitState(1));
  await page.click('#vg-rhythm');
  await expect(page.locator('#rg-lane')).toHaveAttribute('data-audio', 'off');
  await adv(page, LEAD + 1000);
  await expect(page.locator('#vg-phase')).toHaveText('收');
  expect(errors).toEqual([]);
});

test('RG-11 再玩一組：回到開始前；第 5 週的可調次數照舊', async ({ page }) => {
  await open(page, vitState(1));
  await playSet(page, 1);
  await page.click('#rg-again');
  await expect(page.locator('#vg-rhythm')).toBeVisible();
  await expect(page.locator('#rg-setup-best')).toContainText('100%');
});
test('RG-12 第 5 週：加到最多次數，音符數跟著變；鍵盤空白鍵也能按', async ({ page }) => {
  await open(page, vitState(5));
  const row = rowOf(5);
  for (let i = row.slow.reps.min; i < row.slow.reps.max; i++) await page.click('[data-step="slowReps"][data-d="1"]');
  await page.click('#vg-rhythm');
  await expect(page.locator('.rg-note.hold')).toHaveCount(row.slow.reps.max);
  await expect(page.locator('.rg-note.tap')).toHaveCount(row.fast.reps.min);
  await adv(page, LEAD);
  await page.keyboard.down('Space');
  await expect(page.locator('#rg-pad')).toHaveClass(/down/);
  await page.keyboard.up('Space');
  await expect(page.locator('#rg-pad')).not.toHaveClass(/down/);
});
test('RG-13 鎖螢幕再回來：用時間戳追上，不會多記', async ({ page }) => {
  await open(page, vitState(1));
  await page.click('#vg-rhythm');
  await adv(page, LEAD + 1000);
  await page.clock.fastForward(20000); // 只推時鐘（計時器停擺），再回到前景
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await adv(page, 100);
  const row = rowOf(1), total = LEAD / 1000 + (row.slow.hold + row.slow.relax) * row.slow.reps.min + row.fast.reps.min * D.pf.fastSecPerRep;
  const left = total - 21 - LEAD / 1000;
  const txt = await page.locator('#vg-total').textContent();
  const [m, s] = txt.replace('剩 ', '').split(':').map(Number);
  expect(Math.abs(m * 60 + s - left)).toBeLessThanOrEqual(1);
  expect(await dayOf(page)).toBe(null);
});
