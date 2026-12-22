/* 骨盆底肌節奏遊戲（太鼓式，D36；做事方的回歸測試）。契約：runs/pf-taiko/contract.md。
   時間用 page.clock 推進（假時鐘，暫停中）；按壓直接對鼓面送 pointer 事件。
   期望的秒數、次數、判定範圍讀 data/vitality.json 與 data/game.json，譜面用 js/game/rhythm.js 算：這裡驗「遊戲照資料跑」，不重寫數字。
   整輪播放用 clock.fastForward（只推時鐘、到期的計時器各跑一次）：按壓的時間點照樣精準，測試不必逐格跑動畫。 */
import { test, expect, openApp, gotoTab, readFixture, readRepo, seedState, dismissCelebrations, storedState } from './helpers.js';
import { rhythmConfig, rhythmChart } from '../../js/game/rhythm.js';
import { pfSegments } from '../../js/game/vitality.js';

const TODAY = '2026-12-05';
const NOW = `${TODAY}T08:30:00+09:00`;
const D = JSON.parse(readRepo('data/vitality.json'));
const RULES = JSON.parse(readRepo('data/game.json'));
const cfg = rhythmConfig(RULES);
const LEAD = cfg.leadSeconds * 1000, BEAT = 1000 / cfg.beatsPerSecond, OUTRO = cfg.outroBeats * BEAT;
const TOP = cfg.grades[0].label, BOTTOM = cfg.grades[cfg.grades.length - 1].label;
const daysAgo = (n) => new Date(Date.UTC(2026, 11, 5) - n * 86400000).toISOString().slice(0, 10);
const chartOf = (week, opts) => rhythmChart(pfSegments(week, D, opts), cfg);
const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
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
async function start(page) {
  await page.click('#vg-rhythm');
  await expect(page.locator('#rg-don')).toBeVisible();
}
const adv = (page, ms) => page.clock.runFor(ms);
const jump = (page, ms) => page.clock.fastForward(ms);
const PAD = { don: 'rg-don', ka: 'rg-ka-r' };
const fire = (page, id, types, pid = 1) => page.evaluate(([id, types, pid]) => { for (const type of types) document.getElementById(id).dispatchEvent(new PointerEvent(type, { pointerId: pid, bubbles: true, cancelable: true, isPrimary: true })); }, [id, types, pid]);
const down = (page, kind, pid = 1) => fire(page, PAD[kind] || kind, ['pointerdown'], pid);
const up = (page, kind, pid = 1) => fire(page, PAD[kind] || kind, ['pointerup'], pid);
const tap = (page, kind, pid = 2) => fire(page, PAD[kind] || kind, ['pointerdown', 'pointerup'], pid);
/* 照譜面玩完一組。shift＝每一下晚幾毫秒；press=false＝完全不按。回譜面。 */
async function playSet(page, week, { press = true, shift = 0, opts } = {}) {
  const chart = chartOf(week, opts);
  await start(page);
  let now = 0;
  const to = async (t) => { if (t > now) { await jump(page, t - now); now = t; } };
  if (press) {
    const ev = [];
    for (const n of chart.notes) {
      if (n.type === 'head') ev.push({ t: n.t + shift, f: () => down(page, 'don') }, { t: n.t1 - 20, f: () => up(page, 'don') });
      else ev.push({ t: n.t + shift, f: () => tap(page, n.color) });
    }
    ev.sort((a, b) => a.t - b.t);
    for (const e of ev) { await to(e.t); await e.f(); }
  } else for (let t = 5000; t < chart.total; t += 5000) await to(t);
  await to(chart.total + OUTRO);
  await adv(page, 100);
  await expect(page.locator('#rg-final')).toBeVisible();
  return chart;
}
const dayOf = async (page) => (await storedState(page)).v4.vitality.days[TODAY] ?? null;
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const xOf = (page, sel) => page.locator(sel).first().evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41);

test('TG-1 開始前：主按鈕、圖例、兩首曲子、聲音狀態；安靜計時行為不變', async ({ page }) => {
  await open(page, vitState(1));
  await expect(page.locator('#vg-rhythm')).toHaveClass(/btn-primary/);
  await expect(page.locator('#vg-rhythm')).toContainText('開始節奏遊戲');
  await expect(page.locator('#vg-rhythm'), '不用捲動就看得到開始按鈕').toBeInViewport();
  await expect(page.locator('#vg-start')).toContainText('安靜計時（不用按）');
  await expect(page.locator('#rg-how')).toContainText('紅色＝收');
  await expect(page.locator('#rg-how')).toContainText('藍色＝放');
  await expect(page.locator('#rg-how')).toContainText('手機量不到肌肉');
  await expect(page.locator('[data-song]')).toHaveText(cfg.songs.map((s) => s.label));
  expect(cfg.songs.map((s) => s.label)).toEqual(expect.arrayContaining(['祭典', '電音']));
  await expect(page.locator(`[data-song="${cfg.songs[0].id}"]`)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#rg-soundrow'), 'fixture 的提示音是關的').toHaveAttribute('data-sound', 'off');
  await expect(page.locator('#rg-sound-state')).toContainText('音樂關閉中');
  await expect(page.locator('#rg-sound-on')).toBeVisible();
  await expect(page.locator('#rg-setup-best')).toHaveCount(0);
  expect(await noOverflow(page)).toBe(true);
  for (const sel of ['#vg-rhythm', '#vg-start', '#rg-sound-on', '[data-song]']) expect((await page.locator(sel).first().boundingBox()).height, sel).toBeGreaterThanOrEqual(44);
  await page.click('#vg-start');
  await expect(page.locator('#vg-circle')).toBeVisible();
  await expect(page.locator('#rg-drum')).toHaveCount(0);
  const row = D.pf.plan.find((r) => r.from === 1);
  await adv(page, 100);
  await expect(page.locator('#vg-phase')).toHaveText('收');
  await expect(page.locator('#vg-count')).toHaveText(String(row.slow.hold));
});

test('TG-2 畫面：橫向音符軌、左邊的判定圈、一面鼓（中間咚、左右咔）；音符由右往左；只建立畫面內的音符', async ({ page }) => {
  await open(page, vitState(1));
  const chart = chartOf(1);
  await start(page);
  const lane = await page.locator('#rg-lane').boundingBox(), ring = await page.locator('#rg-ring').boundingBox();
  const don = await page.locator('#rg-don').boundingBox(), kl = await page.locator('#rg-ka-l').boundingBox(), kr = await page.locator('#rg-ka-r').boundingBox();
  expect(lane.width).toBeGreaterThan(lane.height * 2);
  const ringX = ring.x + ring.width / 2 - lane.x;
  expect(Math.abs(ringX / lane.width - cfg.hitLinePct / 100), '判定圈在左邊').toBeLessThan(0.03);
  expect(lane.y + lane.height, '音符軌在鼓的上面').toBeLessThanOrEqual(don.y);
  expect(kl.x).toBeLessThan(don.x);
  expect(kr.x + kr.width).toBeGreaterThan(don.x + don.width);
  expect((don.x - kl.x), '左邊鼓邊露出來的寬度').toBeGreaterThanOrEqual(44);
  expect((kr.x + kr.width) - (don.x + don.width), '右邊鼓邊露出來的寬度').toBeGreaterThanOrEqual(44);
  for (const b of [don, kl, kr]) expect(b.height).toBeGreaterThanOrEqual(44);
  expect(don.y + don.height, '鼓不用捲動就按得到').toBeLessThanOrEqual(667);
  await expect(page.locator('#vg-pause')).toBeInViewport();
  expect(await noOverflow(page)).toBe(true);
  for (const id of ['#rg-don', '#rg-ka-l', '#rg-ka-r']) expect(await page.locator(id).evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');
  await expect(page.locator('#rg-don')).toContainText('咚');
  await expect(page.locator('#rg-ka-l')).toContainText('咔');
  await expect(page.locator('#rg-gauge')).toHaveAttribute('aria-valuenow', '0');
  await expect(page.locator('#vg-phase')).toHaveText('預備');
  await expect(page.locator('#vg-bar')).toHaveText(`剩 ${clock(chart.total)}`);
  /* 音符由右往左 */
  await adv(page, LEAD - 1200);
  const x1 = await xOf(page, '.rg-bar');
  await adv(page, 400);
  const x2 = await xOf(page, '.rg-bar');
  expect(x1 - x2, '0.4 秒往左走的距離').toBeCloseTo((cfg.scrollPxPerSec * 400) / 1000, 0);
  expect(x1).toBeGreaterThan(ringX);
  expect(await page.locator('#rg-notes > *').count(), '只建立畫面內的音符').toBeLessThan(12);
  expect(chart.notes.length).toBeGreaterThan(40);
  /* 階段：收 → 放 → 快收，口令來自資料 */
  await adv(page, 900);
  await expect(page.locator('#vg-phase')).toHaveText('收');
  await expect(page.locator('#rg-stage')).toHaveAttribute('data-phase', 'hold');
  await expect(page.locator('#vg-cue')).toHaveText(D.pf.cues.hold);
  await expect(page.locator('#vg-rep')).toHaveText(`第 1 / ${chart.holds.length} 下`);
  await jump(page, chart.holds[0].t1 - chart.holds[0].t0);
  await adv(page, 50);
  await expect(page.locator('#vg-phase')).toHaveText('放');
  await expect(page.locator('#rg-stage')).toHaveAttribute('data-phase', 'relax');
  await expect(page.locator('#vg-cue')).toHaveText(D.pf.cues.relax);
  expect(await page.locator('.rg-n.ka').count(), '放鬆時有藍色音符').toBeGreaterThan(0);
  const firstFast = chart.spans.find((s) => s.kind === 'fast');
  await jump(page, firstFast.t0 - chart.holds[0].t1);
  await adv(page, 50);
  await expect(page.locator('#vg-phase')).toHaveText('快收');
  await expect(page.locator('#vg-cue')).toHaveText(D.pf.cues.fast);
  expect(await page.locator('.rg-n.don').count()).toBeGreaterThan(0);
  expect(await page.locator('#rg-notes > *').count()).toBeLessThan(12);
  expect(await noOverflow(page)).toBe(true);
});

test('TG-3 照譜全良：100%、最高等級、過關；記 1 組與當天最佳；按完成回到活力訓練', async ({ page }) => {
  await open(page, vitState(1, {}, { sound: true }));
  const chart = await playSet(page, 1);
  const ticks = chart.holds.reduce((a, h) => a + h.ticks.length, 0);
  await expect(page.locator('#rg-final')).toHaveText('100%');
  await expect(page.locator('#rg-grade')).toHaveText(TOP);
  await expect(page.locator('#rg-result')).toHaveText('過關！');
  await expect(page.locator('#rg-stats')).toHaveText(`良 ${chart.notes.length}可 0不可 0`);
  await expect(page.locator('#rg-max-combo')).toHaveText(String(chart.notes.length + ticks));
  await expect(page.locator('#rg-stats2')).toContainText(`按住的拍 ${ticks} / ${ticks}`);
  expect(Number(await page.locator('#rg-final-score').textContent())).toBeGreaterThan(chart.possible);
  await expect(page.locator('#rg-saved')).toContainText('已記錄：今天第 1 組');
  await expect(page.locator('#rg-best')).toHaveText('今天最佳 100%・歷來最佳 100%');
  await expect(page.locator('#rg-undo')).toBeVisible();
  expect(await dayOf(page)).toStrictEqual({ pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 100 });
  expect(await noOverflow(page)).toBe(true);
  await page.click('#rg-done');
  await expect(page.locator('#guide')).toBeHidden();
  await expect(page.locator('#s-vitality')).toHaveClass(/active/);
  await expect(page.locator('#toast-text')).toContainText('第 1 組');
  await expect(page.locator('#toast-action')).toBeVisible();
});

test('TG-4 完全不按：0%、最低等級、沒過關；照樣記 1 組（分數不影響組數），不存最佳', async ({ page }) => {
  await open(page, vitState(1));
  const chart = await playSet(page, 1, { press: false });
  await expect(page.locator('#rg-final')).toHaveText('0%');
  await expect(page.locator('#rg-final-score')).toHaveText('0');
  await expect(page.locator('#rg-grade')).toHaveText(BOTTOM);
  await expect(page.locator('#rg-result')).toHaveAttribute('data-clear', '0');
  await expect(page.locator('#rg-result')).toContainText('再挑戰');
  await expect(page.locator('#rg-stats')).toContainText(`不可 ${chart.notes.length}`);
  await expect(page.locator('#rg-best')).toHaveText('');
  expect(await dayOf(page)).toStrictEqual({ pf: 1, aerobicMin: 0, aerobicKind: null });
});

test('TG-5 手感：按下的瞬間就判定與變色；長條按著每一拍連擊 +1；結尾放開打咔；放鬆時按咚會被提醒', async ({ page }) => {
  await open(page, vitState(1));
  const chart = chartOf(1), h = chart.holds[0];
  await start(page);
  await jump(page, h.t0);
  await down(page, 'don');
  await expect(page.locator('#rg-don')).toHaveClass(/down/);
  await expect(page.locator('#rg-judge'), '不用等下一格').toHaveText('良');
  await expect(page.locator('#rg-judge')).toHaveClass(/show/);
  await expect(page.locator('.rg-bar[data-i="0"]')).toHaveClass(/hit/);
  await adv(page, 2 * BEAT + 40);
  await expect(page.locator('#rg-combo')).toHaveText('連擊 3');
  await expect(page.locator('#rg-ring')).toHaveClass(/on/);
  await expect(page.locator('#rg-hold-left')).toHaveText(String(Math.ceil((h.t1 - h.t0 - 2 * BEAT - 40) / 1000)));
  const gaugeMid = Number(await page.locator('#rg-gauge').getAttribute('aria-valuenow'));
  expect(gaugeMid).toBeGreaterThan(0);
  await jump(page, h.t1 - h.t0 - 2 * BEAT - 40 - 20);
  await up(page, 'don');
  await expect(page.locator('#rg-don')).not.toHaveClass(/down/);
  await jump(page, 20);
  await down(page, 'rg-ka-l', 2);
  await expect(page.locator('#rg-ka-l')).toHaveClass(/down/);
  await expect(page.locator('#rg-judge')).toHaveText('良');
  await up(page, 'rg-ka-l', 2);
  await expect(page.locator('#rg-ka-l')).not.toHaveClass(/down/);
  await adv(page, 30);
  await expect(page.locator('#rg-combo')).toHaveText(`連擊 ${h.ticks.length + 2}`);
  await expect(page.locator('#rg-ring')).not.toHaveClass(/on/);
  const score = Number(await page.locator('#rg-score').textContent());
  expect(score).toBeGreaterThan(0);
  /* 第一顆呼吸拍晚一點＝可 */
  const b0 = chart.notes.find((n) => n.type === 'breath');
  await jump(page, b0.t + cfg.windowMs.tap.good + 20 - h.t1 - 30);
  await tap(page, 'ka');
  await expect(page.locator('#rg-judge')).toHaveText('可');
  /* 放鬆時按「咚」 */
  const gaugeBefore = Number(await page.locator('#rg-gauge').getAttribute('aria-valuenow'));
  await jump(page, 300);
  await tap(page, 'don', 3);
  await expect(page.locator('#rg-banner')).toContainText('放鬆時不要碰');
  await expect(page.locator('#rg-judge')).toHaveText('放鬆');
  await expect(page.locator('#rg-combo')).toHaveText('');
  expect(Number(await page.locator('#rg-gauge').getAttribute('aria-valuenow'))).toBeLessThan(gaugeBefore);
  expect(Number(await page.locator('#rg-score').textContent()), '沒放鬆不加分').toBeLessThanOrEqual(score + cfg.points.ok * 2);
  /* 沒打到的音符：過期後顯示不可 */
  const b1 = chart.notes.filter((n) => n.type === 'breath')[1];
  await jump(page, b1.t + cfg.windowMs.tap.ok + 30 - (b0.t + cfg.windowMs.tap.good + 20 + 300));
  await adv(page, 20);
  await expect(page.locator('#rg-judge')).toHaveText('不可');
});

test('TG-6 暫停：時間停住、按著的手指算放開、暫停中按了不算；離開不記錄', async ({ page }) => {
  await open(page, vitState(1));
  await start(page);
  await jump(page, LEAD);
  await down(page, 'don');
  await adv(page, 2000);
  const before = await page.locator('#vg-bar').textContent();
  await page.click('#vg-pause');
  await expect(page.locator('#rg-don')).not.toHaveClass(/down/);
  await expect(page.locator('#rg-stage')).toHaveClass(/paused/);
  await expect(page.locator('#vg-pause')).toHaveAttribute('aria-pressed', 'true');
  const score = await page.locator('#rg-score').textContent();
  await adv(page, 60000);
  await expect(page.locator('#vg-bar')).toHaveText(before);
  await down(page, 'don');
  await expect(page.locator('#rg-don'), '暫停中按了不算').not.toHaveClass(/down/);
  await expect(page.locator('#rg-score')).toHaveText(score);
  await page.click('#vg-pause');
  await expect(page.locator('#rg-stage')).not.toHaveClass(/paused/);
  await adv(page, 1000);
  await expect(page.locator('#vg-phase')).toHaveText('收');
  await page.click('#vg-exit');
  await expect(page.locator('#guide')).toBeHidden();
  expect(await dayOf(page)).toBe(null);
});

test('TG-6b 切走或鎖螢幕：自動暫停；回來按繼續，時間接著走', async ({ page }) => {
  await open(page, vitState(1));
  await start(page);
  await adv(page, LEAD + 1000);
  const before = await page.locator('#vg-bar').textContent();
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(page.locator('#rg-stage')).toHaveClass(/paused/);
  await jump(page, 30000);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await adv(page, 200);
  await expect(page.locator('#vg-bar')).toHaveText(before);
  await expect(page.locator('#rg-stage')).toHaveClass(/paused/);
  await page.click('#vg-pause');
  await adv(page, 1000);
  await expect(page.locator('#vg-bar')).not.toHaveText(before);
  expect(await dayOf(page)).toBe(null);
});

test('TG-7 復原：結果頁按「復原這一組」，組數與最佳都回到原本', async ({ page }) => {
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
test('TG-7b 復原：按完成後 10 秒內從 toast 復原', async ({ page }) => {
  await open(page, vitState(1));
  await playSet(page, 1);
  await page.click('#rg-done');
  await page.click('#toast-action');
  await expect.poll(() => dayOf(page)).toBe(null);
  await expect(page.locator('#s-vitality')).toHaveClass(/active/);
});

test('TG-8 分數比當天最佳低：不蓋掉最佳；歷來最佳跨天取最大；全部晚一點＝可，分數打折但過關', async ({ page }) => {
  await open(page, vitState(1, { days: { '2026-12-03': { pf: 3, aerobicMin: 0, aerobicKind: null, pfBest: 95 }, [TODAY]: { pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 90 } } }));
  await expect(page.locator('#rg-setup-best')).toContainText('95%');
  await playSet(page, 1, { shift: cfg.windowMs.tap.good + 30 });
  const acc = Number((await page.locator('#rg-final').textContent()).replace('%', ''));
  expect(acc).toBeGreaterThan(50);
  expect(acc).toBeLessThan(90);
  await expect(page.locator('#rg-result')).toHaveText('過關！');
  await expect(page.locator('#rg-best')).toHaveText('今天最佳 90%・歷來最佳 95%');
  expect(await dayOf(page)).toStrictEqual({ pf: 2, aerobicMin: 0, aerobicKind: null, pfBest: 90 });
});

test('TG-9 當天組數已到上限：不再記錄，畫面寫明', async ({ page }) => {
  await open(page, vitState(1, { days: { [TODAY]: { pf: 10, aerobicMin: 0, aerobicKind: null } } }));
  await playSet(page, 1, { press: false });
  await expect(page.locator('#rg-saved')).toHaveText('今天的組數已到上限，這一組沒有記錄。');
  expect(await dayOf(page)).toStrictEqual({ pf: 10, aerobicMin: 0, aerobicKind: null });
});

/* 記下 AudioContext、<audio> 與 audioSession 的使用情況（不改行為） */
async function spyAudio(page) {
  await page.addInitScript(() => {
    window.__spy = { ctx: 0, play: 0, src: [], loop: [], session: [], closed: 0 };
    const Real = window.AudioContext;
    if (Real) window.AudioContext = class extends Real { constructor(...a) { super(...a); window.__spy.ctx += 1; } close() { window.__spy.closed += 1; return super.close(); } };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__spy.play += 1; window.__spy.src.push(String(this.src).slice(0, 5)); window.__spy.loop.push(this.loop); return play.call(this); };
    let type = 'auto';
    Object.defineProperty(navigator, 'audioSession', { configurable: true, value: { get type() { return type; }, set type(v) { type = v; window.__spy.session.push(v); } } });
  });
}
test('TG-10 音樂：提示音開著＝Web Audio 合成（沒有任何網路請求）；開始的那一下切到媒體通道（靜音鍵開著也有聲音），離開就釋放', async ({ page }) => {
  const requests = [];
  await spyAudio(page);
  await open(page, vitState(1, {}, { sound: true }));
  await expect(page.locator('#rg-soundrow')).toHaveAttribute('data-sound', 'on');
  await expect(page.locator('#rg-sound-on')).toHaveCount(0);
  page.on('request', (r) => { if (['media', 'fetch', 'xhr', 'script', 'font'].includes(r.resourceType()) && !/^(blob|data):/.test(r.url())) requests.push(r.url()); });
  await start(page);
  await expect(page.locator('#rg-stage')).toHaveAttribute('data-audio', 'on');
  let spy = await page.evaluate(() => window.__spy);
  expect(spy.ctx, '建立 1 個 AudioContext').toBe(1);
  expect(spy.play, '靜音的 <audio> 在同一次點擊裡播放').toBe(1);
  expect(spy.src[0], '來源是程式產生的 Blob，不是檔案').toBe('blob:');
  expect(spy.loop[0]).toBe(true);
  expect(spy.session).toEqual(['playback']);
  await adv(page, LEAD + 2000);
  await expect(page.locator('#rg-sound')).toHaveText(`♪ ${cfg.songs[0].label}`);
  await tap(page, 'don');
  await tap(page, 'ka');
  expect(requests, '開始遊戲後不抓任何聲音或程式檔').toEqual([]);
  await page.click('#vg-exit');
  await adv(page, 1000);
  spy = await page.evaluate(() => window.__spy);
  expect(spy.session, '離開後還原').toEqual(['playback', 'auto']);
  expect(spy.closed).toBe(1);
});
test('TG-10b 提示音關閉：完全不建立音訊，畫面寫明；開始前頁可以就地打開', async ({ page }) => {
  await spyAudio(page);
  await open(page, vitState(1, {}, { sound: false }));
  await start(page);
  await expect(page.locator('#rg-stage')).toHaveAttribute('data-audio', 'off');
  await adv(page, 300);
  await expect(page.locator('#rg-sound')).toHaveText('音樂關閉中');
  await tap(page, 'don');
  expect(await page.evaluate(() => window.__spy)).toMatchObject({ ctx: 0, play: 0, session: [] });
  await page.click('#vg-exit');
  await page.click('.vit-task-guide[data-id="pf"]');
  await page.click('#rg-sound-on');
  await expect(page.locator('#rg-soundrow')).toHaveAttribute('data-sound', 'on');
  await expect(page.locator('#rg-sound-state')).toContainText('音樂：開');
  await expect(page.locator('#rg-sound-on')).toHaveCount(0);
  expect((await storedState(page)).v4.settings.sound).toBe(true);
  await start(page);
  await expect(page.locator('#rg-stage')).toHaveAttribute('data-audio', 'on');
  expect((await page.evaluate(() => window.__spy)).ctx).toBe(1);
});
test('TG-10c 裝置沒有 Web Audio：不出錯，照樣玩完並記錄', async ({ page }) => {
  await page.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; Object.defineProperty(window, 'AudioContext', { value: undefined, configurable: true }); Object.defineProperty(window, 'webkitAudioContext', { value: undefined, configurable: true }); });
  await open(page, vitState(1, {}, { sound: true }));
  await playSet(page, 1);
  await expect(page.locator('#rg-final')).toHaveText('100%');
  expect((await dayOf(page)).pf).toBe(1);
  await page.click('#rg-again');
  await start(page);
  await expect(page.locator('#rg-stage')).toHaveAttribute('data-audio', 'none');
  await adv(page, 300);
  await expect(page.locator('#rg-sound')).toHaveText('這台裝置沒有音樂');
});
test('TG-10d AudioContext 沒在跑：遊戲畫面顯示「點一下開聲音」，點了就恢復', async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.AudioContext;
    window.__resume = { calls: 0, allow: false };
    window.AudioContext = class extends Real {
      get state() { return this.__on ? super.state : 'suspended'; }
      resume() { window.__resume.calls += 1; if (window.__resume.allow) this.__on = true; return super.resume(); }
    };
  });
  await open(page, vitState(1, {}, { sound: true }));
  await start(page);
  await adv(page, 400);
  await expect(page.locator('#rg-sound')).toHaveText('點一下開聲音');
  await expect(page.locator('#rg-sound')).toBeEnabled();
  expect((await page.locator('#rg-sound').boundingBox()).height).toBeGreaterThanOrEqual(44);
  await page.evaluate(() => { window.__resume.allow = true; });
  await page.click('#rg-sound');
  await adv(page, 400);
  await expect(page.locator('#rg-sound')).toHaveText(`♪ ${cfg.songs[0].label}`);
  await expect(page.locator('#rg-sound')).toBeDisabled();
});

test('TG-11 曲子：選了電音就用電音；再玩一組回到開始前，選擇還在', async ({ page }) => {
  await open(page, vitState(1, {}, { sound: true }));
  const other = cfg.songs[1];
  await page.click(`[data-song="${other.id}"]`);
  await expect(page.locator(`[data-song="${other.id}"]`)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(`[data-song="${cfg.songs[0].id}"]`)).toHaveAttribute('aria-pressed', 'false');
  await playSet(page, 1);
  await page.click('#rg-again');
  await expect(page.locator('#vg-rhythm')).toBeVisible();
  await expect(page.locator('#rg-setup-best')).toContainText('100%');
  await expect(page.locator(`[data-song="${other.id}"]`)).toHaveAttribute('aria-pressed', 'true');
  await start(page);
  await adv(page, 400);
  await expect(page.locator('#rg-sound')).toHaveText(`♪ ${other.label}`);
});

test('TG-12 第 5 週加到最多次數：譜面跟著變；鍵盤可玩（F／J／空白＝咚，D／K＝咔）', async ({ page }) => {
  await open(page, vitState(5));
  const row = D.pf.plan.find((r) => r.from === 5);
  for (let i = row.slow.reps.min; i < row.slow.reps.max; i++) await page.click('[data-step="slowReps"][data-d="1"]');
  const chart = chartOf(5, { slowReps: row.slow.reps.max });
  await start(page);
  await expect(page.locator('#vg-bar')).toHaveText(`剩 ${clock(chart.total)}`);
  /* 預備拍先試每一個鍵（這時候按什麼都不罰） */
  await adv(page, 500);
  for (const key of ['KeyF', 'KeyJ', 'Space']) {
    await page.keyboard.down(key);
    await expect(page.locator('#rg-don'), key).toHaveClass(/down/);
    await page.keyboard.up(key);
    await expect(page.locator('#rg-don')).not.toHaveClass(/down/);
  }
  await page.keyboard.down('KeyD');
  await expect(page.locator('#rg-ka-l')).toHaveClass(/down/);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyK');
  await expect(page.locator('#rg-ka-r')).toHaveClass(/down/);
  await page.keyboard.up('KeyK');
  await expect(page.locator('#rg-ka-r')).not.toHaveClass(/down/);
  /* 用鍵盤按住長條：開頭判定與拍分照算 */
  await jump(page, LEAD - 500);
  await page.keyboard.down('KeyJ');
  await expect(page.locator('#rg-judge')).toHaveText('良');
  await adv(page, 2 * BEAT + 30);
  await expect(page.locator('#vg-rep')).toHaveText(`第 1 / ${row.slow.reps.max} 下`);
  await expect(page.locator('#rg-ring')).toHaveClass(/on/);
  await expect(page.locator('#rg-combo')).toHaveText('連擊 3');
  await page.keyboard.up('KeyJ');
  await expect(page.locator('#rg-don')).not.toHaveClass(/down/);
  /* 焦點在暫停鈕上時，空白鍵是按暫停，不是打鼓 */
  await page.locator('#vg-pause').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#rg-stage')).toHaveClass(/paused/);
});

test('TG-13 時間跳走（鎖螢幕沒有通知到）：用時間戳追上，只記 1 組，不多記', async ({ page }) => {
  await open(page, vitState(1));
  const chart = chartOf(1);
  await start(page);
  await adv(page, LEAD + 1000);
  await jump(page, 20000);
  await adv(page, 100);
  const txt = await page.locator('#vg-bar').textContent();
  const [m, s] = txt.replace('剩 ', '').split(':').map(Number);
  expect(Math.abs(m * 60 + s - (chart.total - LEAD - 21100) / 1000)).toBeLessThanOrEqual(1);
  expect(await page.locator('#rg-notes > *').count()).toBeLessThan(12);
  expect(await dayOf(page)).toBe(null);
  await jump(page, chart.total * 3);
  await adv(page, 500);
  await expect(page.locator('#rg-final')).toBeVisible();
  await adv(page, 5000);
  expect((await dayOf(page)).pf).toBe(1);
});

test('TG-14 兩指：一指按著咚、另一指同時打咔，兩邊都算；放開一指另一指還在', async ({ page }) => {
  await open(page, vitState(1));
  const chart = chartOf(1), h = chart.holds[0];
  await start(page);
  await jump(page, h.t0);
  await down(page, 'don', 1);
  await jump(page, BEAT + 10);
  await down(page, 'rg-ka-l', 2);
  await down(page, 'rg-ka-r', 3);
  await expect(page.locator('#rg-don')).toHaveClass(/down/);
  await expect(page.locator('#rg-ka-l')).toHaveClass(/down/);
  await expect(page.locator('#rg-ka-r')).toHaveClass(/down/);
  await up(page, 'rg-ka-l', 2);
  await expect(page.locator('#rg-ka-l')).not.toHaveClass(/down/);
  await expect(page.locator('#rg-don'), '放開咔不影響按著的咚').toHaveClass(/down/);
  await up(page, 'rg-ka-r', 3);
  await adv(page, 2 * BEAT);
  await expect(page.locator('#rg-ring')).toHaveClass(/on/);
  await expect(page.locator('#rg-combo')).toHaveText('連擊 4');
  await page.evaluate(() => document.getElementById('rg-don').dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true })));
  await expect(page.locator('#rg-don'), '系統取消觸控＝放開').not.toHaveClass(/down/);
});

test('TG-15 減少動態：判定圈不脈動、打中不爆開；音符軌照走', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, vitState(1));
  await start(page);
  await adv(page, LEAD - 1000);
  const x1 = await xOf(page, '.rg-bar');
  await adv(page, 500);
  expect(x1 - await xOf(page, '.rg-bar')).toBeGreaterThan(40);
  expect(await page.locator('#rg-ring').evaluate((el) => el.style.transform)).toBe('');
  await adv(page, 500);
  await down(page, 'don');
  await expect(page.locator('#rg-judge')).toHaveText('良');
  await expect(page.locator('.rg-burst.go')).toHaveCount(0);
  await expect(page.locator('#rg-ripple')).not.toHaveClass(/go/);
});
test('TG-15b 一般動態：判定圈跟著拍子脈動、打中有爆開；樣式的動畫只動 transform／opacity', async ({ page }) => {
  await open(page, vitState(1));
  await start(page);
  await adv(page, LEAD + 20);
  expect(await page.locator('#rg-ring').evaluate((el) => el.style.transform)).toMatch(/^scale\(1\.\d+\)$/);
  await down(page, 'don');
  await expect(page.locator('.rg-burst.go')).toHaveCount(1);
  await expect(page.locator('#rg-ripple')).toHaveClass(/go/);
  const css = readRepo('css/app.css');
  const block = css.slice(css.indexOf('骨盆底肌節奏遊戲（太鼓式'));
  for (const m of block.matchAll(/@keyframes [\w-]+\{((?:[^{}]*\{[^{}]*\})+)\}/g)) for (const prop of m[1].matchAll(/([\w-]+):/g)) expect(['opacity', 'transform'], m[0]).toContain(prop[1]);
  for (const m of block.matchAll(/transition:([^;}]+)/g)) for (const part of m[1].split(',')) expect(part.trim(), m[0]).toMatch(/^(opacity|transform|none)\b/);
});
