/* qa-checker：骨盆底肌節奏遊戲（太鼓式，D36）黑箱驗收。契約：runs/pf-taiko/contract.md STOP 1–12。
   只透過畫面操作；localStorage 只在開 App 前寫 fixture、事後讀出比對。時間用 page.clock（暫停中）推進。
   期望的譜面由這個檔從 data/vitality.json 與 data/game.json 自己重算，不 import 產品的譜面或計分程式。 */
import { test, expect, openApp, waitReady, gotoTab, readFixture, readRepo, seedState, dismissCelebrations, storedState, confirmImportTwice, clickAndDownload, contextOptions, swCacheOf, watchContext, assertWatchClean } from './helpers.js';

const TODAY = '2026-12-05';
const NOW = `${TODAY}T08:30:00+09:00`;
const D = JSON.parse(readRepo('data/vitality.json'));
const RG = JSON.parse(readRepo('data/game.json')).habits.vitality.rhythm;
const LEAD = RG.leadSeconds * 1000, BEAT = 1000 / RG.beatsPerSecond, OUTRO = RG.outroBeats * BEAT;
const daysAgo = (n) => new Date(Date.UTC(2026, 11, 5) - n * 86400000).toISOString().slice(0, 10);
const rowOf = (w) => D.pf.plan.find((r) => w >= r.from && (r.to == null || w <= r.to));
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/* 自己重算的譜面：預備 →（收 → 放）× 慢收下限 → 快收下限。hold＝換成另一個慢收秒數（第 1–2 週可選收 3 放 3） */
function chartOf(w, hold = 0) {
  const r = rowOf(w), H = (hold || r.slow.hold) * 1000, X = hold && hold !== r.slow.hold ? H : r.slow.relax * 1000, B = RG.breath;
  const notes = [], holds = [], relaxes = [];
  let t = LEAD;
  for (let i = 0; i < r.slow.reps.min; i++) {
    notes.push({ type: 'head', kind: 'don', t, end: t + H });
    holds.push([t, t + H]);
    t += H;
    notes.push({ type: 'release', kind: 'ka', t });
    let n = 0;
    for (let b = B.firstBeat; b * BEAT <= X - B.endGapBeats * BEAT; b += B.stepBeats) {
      n += 1;
      if (n % B.pickupEvery === 0) notes.push({ type: 'breath', kind: 'ka', t: t + (b - B.pickupBeats) * BEAT });
      notes.push({ type: 'breath', kind: 'ka', t: t + b * BEAT });
    }
    relaxes.push([t, t + X]);
    t += X;
  }
  const fastFrom = t;
  for (let i = 0; i < r.fast.reps.min; i++) {
    notes.push({ type: 'don', kind: 'don', t }, { type: 'ka', kind: 'ka', t: t + RG.fast.kaAt * D.pf.fastSecPerRep * 1000 });
    t += D.pf.fastSecPerRep * 1000;
  }
  const ticks = holds.reduce((a, [x, y]) => a + (y - x) / BEAT - 1, 0);
  return { notes, holds, relaxes, fastFrom, total: t, ticks };
}
function vitState(week, { days = {}, settings = {} } = {}) {
  const st = JSON.parse(readFixture('v4-no-nutrition.json'));
  Object.assign(st.v4.settings, settings);
  st.v4.vitality = { enabled: true, showOnHome: true, showSs: true, safety: { passedAt: '2026-08-01T07:00:00+09:00', pelvicFlag: false }, baseline: { age: 40, startDate: daysAgo(week * 7) }, measures: [], days, ss: { stage: 1, sessions: [] }, quiz: {} };
  return JSON.stringify(st);
}
async function openPf(page, raw) {
  await openApp(page, { now: NOW, seed: seedState(raw) });
  await gotoTab(page, 's-home');
  await dismissCelebrations(page);
  await page.click('#vit-home-card');
  await expect(page.locator('#s-vitality')).toHaveClass(/active/);
  await openGuide(page);
}
async function openGuide(page) {
  await page.click('.vit-task-guide[data-id="pf"]');
  await expect(page.locator('#vg-rhythm')).toBeVisible();
}
const ff = (page, ms) => page.clock.fastForward(ms);
const PAD = { don: 'rg-don', ka: 'rg-ka-r', kaL: 'rg-ka-l' };
/* 在同一刻依序送出 pointer 事件：[[鼓面, 'down'|'up'|'cancel', pointerId], …] */
const fire = (page, list) => page.evaluate((l) => { for (const [id, type, pid] of l) document.getElementById(id)?.dispatchEvent(new PointerEvent(`pointer${type}`, { pointerId: pid, bubbles: true, cancelable: true })); }, list.map(([k, type, pid]) => [PAD[k], type, pid ?? (k === 'don' ? 1 : 2)]));
const down = (page, k, pid) => fire(page, [[k, 'down', pid]]);
const tap = (page, k, pid) => fire(page, [[k, 'down', pid], [k, 'up', pid]]);
const dayOf = async (page) => (await storedState(page)).v4.vitality.days[TODAY] ?? null;
const errorsOf = (page) => { const e = []; page.on('pageerror', (x) => e.push(String(x))); return e; };

/* 照時間表玩到結果頁。ev＝[[毫秒, 鼓面, 'down'|'up'], …]，毫秒從按「開始」起算 */
async function run(page, chart, ev) {
  await page.click('#vg-rhythm');
  await expect(page.locator('#rg-don')).toBeVisible();
  let now = 0;
  const by = new Map();
  for (const [t, k, type] of ev) { const x = Math.max(0, Math.round(t)); if (x >= chart.total) continue; if (!by.has(x)) by.set(x, []); by.get(x).push([k, type]); }
  for (const t of [...by.keys()].sort((a, b) => a - b)) { if (t > now) { await ff(page, t - now); now = t; } await fire(page, by.get(t)); }
  await ff(page, chart.total + OUTRO - now + 50);
  await page.clock.runFor(200);
  await expect(page.locator('#rg-final')).toBeVisible();
  return resultOf(page);
}
async function resultOf(page) {
  const text = (id) => page.locator(id).textContent();
  const [, hit, total] = (await text('#rg-stats2')).match(/按住的拍 (\d+) \/ (\d+)/).map(Number);
  const r = { acc: Number((await text('#rg-final')).replace('%', '')), grade: await text('#rg-grade'), clear: (await page.locator('#rg-result').getAttribute('data-clear')) === '1', ticks: hit, tickTotal: total, stats: await text('#rg-stats') };
  test.info().annotations.push({ type: 'result', description: JSON.stringify(r) });
  return r;
}
/* 照譜：off(i)＝第 i 顆偏差幾毫秒 */
function byChart(chart, off = () => 0) {
  const ev = [];
  chart.notes.forEach((n, i) => {
    const t = n.t + off(i);
    if (n.type === 'head') ev.push([t, 'don', 'down'], [n.end - 70, 'don', 'up']);
    else ev.push([t, n.kind, 'down'], [t + 5, n.kind, 'up']);
  });
  return ev;
}
/* 亂點：每 gap 毫秒一下，照 kinds 輪流；ok(t) 決定那一刻點不點 */
function mash(from, to, gap, kinds, ok = () => true) {
  const ev = [];
  for (let t = from, i = 0; t < to; t += gap, i++) if (ok(t)) ev.push([t, kinds[i % kinds.length], 'down'], [t + gap * 0.5, kinds[i % kinds.length], 'up']);
  return ev;
}
const playPerfect = async (page, w) => { const c = chartOf(w); return run(page, c, byChart(c)); };
const BAD_GRADES = RG.grades.filter((g) => g.min >= 85).map((g) => g.label); // S、A

/* ---------- STOP 1、2：畫面上流過的音符＝自己重算的譜面；最長空檔 ≤ 2 秒 ---------- */
for (const w of [1, 3, 5, 9]) {
  test(`QA-TK-2 第 ${w} 週：總秒數、每一種音符的數量、順序都照資料；音符之間 ≤ 2 秒`, async ({ page }) => {
    await openPf(page, vitState(w));
    const c = chartOf(w), r = rowOf(w);
    expect(c.total / 1000).toBe(RG.leadSeconds + (r.slow.hold + r.slow.relax) * r.slow.reps.min + r.fast.reps.min * D.pf.fastSecPerRep);
    await page.click('#vg-rhythm');
    await expect(page.locator('#vg-bar')).toHaveText(`剩 ${clock(c.total / 1000)}`);
    const seen = new Map();
    for (let t = 0; t < c.total; t += 1000) {
      for (const [i, cls, width] of await page.locator('#rg-notes > *').evaluateAll((els) => els.map((e) => [Number(e.dataset.i), e.className, e.style.width]))) if (!seen.has(i)) seen.set(i, { cls, width });
      await ff(page, 1000);
    }
    expect(seen.size).toBe(c.notes.length);
    const typeOf = (x) => (/rg-bar/.test(x) ? 'head' : /big/.test(x) ? 'release' : /breath/.test(x) ? 'breath' : /don/.test(x) ? 'don' : 'ka');
    expect([...seen.keys()].sort((a, b) => a - b).map((i) => typeOf(seen.get(i).cls))).toEqual(c.notes.map((n) => n.type));
    const count = (t) => c.notes.filter((n) => n.type === t).length;
    expect([count('head'), count('release'), count('don'), count('ka')]).toEqual([r.slow.reps.min, r.slow.reps.min, r.fast.reps.min, r.fast.reps.min]);
    /* 長條的長度照收的秒數 */
    const bars = [...seen.values()].filter((x) => /rg-bar/.test(x.cls)).map((x) => parseFloat(x.width));
    expect(new Set(bars).size).toBe(1);
    expect(Math.abs(bars[0] - r.slow.hold * RG.scrollPxPerSec)).toBeLessThan(60);
    /* 空檔：長條進行中除外 */
    const ts = [LEAD, ...c.notes.map((n) => n.t), c.total];
    let gap = 0;
    for (let i = 1; i < ts.length; i++) if (!c.holds.some(([a, b]) => ts[i - 1] >= a && ts[i] <= b)) gap = Math.max(gap, ts[i] - ts[i - 1]);
    expect(gap).toBeLessThanOrEqual(2000);
  });
}
test('QA-TK-1 音符由右往左進判定圈；到圈的那一刻中心對齊', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  const x = (sel) => page.locator(sel).first().evaluate((e) => { const m = new DOMMatrixReadOnly(getComputedStyle(e).transform); return e.id === 'rg-ring' ? e.offsetLeft + e.offsetWidth / 2 : m.m41; });
  await page.clock.runFor(LEAD - 1000);
  const a = await x('.rg-bar');
  await page.clock.runFor(500);
  const b = await x('.rg-bar');
  expect(a - b).toBeCloseTo(RG.scrollPxPerSec / 2, -1);
  await page.clock.runFor(500);
  expect(Math.abs(await x('.rg-bar') - await x('#rg-ring'))).toBeLessThan(5);
});

/* ---------- STOP 3：按下的同一刻就出聲、就判定 ---------- */
test('QA-TK-3 打擊音在按下的同步呼叫裡就排在「現在」；咚與咔的聲音不同', async ({ page }) => {
  await page.addInitScript(() => {
    window.__osc = []; window.__hz = [];
    const start = OscillatorNode.prototype.start, set = AudioParam.prototype.setValueAtTime;
    OscillatorNode.prototype.start = function (w = 0) { window.__osc.push(w - this.context.currentTime); return start.call(this, w); };
    AudioParam.prototype.setValueAtTime = function (v, w) { if (v > 20) window.__hz.push(v); return set.call(this, v, w); };
  });
  await openPf(page, vitState(1, { settings: { sound: true } }));
  await page.click('#vg-rhythm');
  await expect.poll(async () => { await page.clock.runFor(100); return page.locator('#rg-sound').getAttribute('data-s'); }).toBe('on');
  const hit = (id) => page.evaluate((id) => { window.__osc = []; window.__hz = []; const e = document.getElementById(id); e.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, bubbles: true, cancelable: true })); const r = { at: window.__osc.slice(), hz: window.__hz.slice() }; e.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, bubbles: true })); return r; }, id);
  const don = await hit('rg-don'), ka = await hit('rg-ka-l');
  expect(don.at.length).toBeGreaterThan(0);
  expect(ka.at.length).toBeGreaterThan(0);
  for (const dt of [...don.at, ...ka.at]) expect(Math.abs(dt)).toBeLessThan(0.02);
  expect(Math.min(...ka.hz), '咔比咚高').toBeGreaterThan(Math.max(...don.hz));
});

/* ---------- STOP 7：照譜 → 過關；記 1 組；XP 與安靜計時相同 ---------- */
test('QA-TK-7 照譜 100% 過關；節奏遊戲與安靜計時記到同一欄、XP 相同', async ({ page, browser }) => {
  await openPf(page, vitState(1));
  const c = chartOf(1), r = await playPerfect(page, 1);
  expect(r).toMatchObject({ acc: 100, grade: RG.grades[0].label, clear: true, ticks: c.ticks, tickTotal: c.ticks });
  expect(r.stats).toContain(`良 ${c.notes.length}`);
  expect(await dayOf(page)).toStrictEqual({ pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 100 });
  const xpA = (await page.locator('#rg-saved').textContent()).match(/\+(\d+) XP/)?.[1] ?? '0';
  const ctx = await browser.newContext(contextOptions());
  const q = await ctx.newPage();
  await openPf(q, vitState(1));
  await q.click('#vg-start');
  await ff(q, c.total - LEAD + 100);
  await q.clock.runFor(500);
  await expect(q.locator('#toast-text')).toContainText('第 1 組');
  expect(await dayOf(q)).toStrictEqual({ pf: 1, aerobicMin: 0, aerobicKind: null });
  expect((await q.locator('#toast-text').textContent()).match(/\+(\d+) XP/)?.[1] ?? '0').toBe(xpA);
  await ctx.close();
});
test('QA-TK-7a 真人誤差（每顆 ±60ms）：過關、A 以上', async ({ page }) => {
  await openPf(page, vitState(1));
  const c = chartOf(1), r = await run(page, c, byChart(c, (i) => ((i * 47) % 121) - 60));
  expect(r.clear).toBe(true);
  expect(BAD_GRADES).toContain(r.grade);
});
test('QA-TK-7b 復原：已有 2 組＋pfBest 40＋有氧 → 玩 100% → 結果頁復原 → 整份 v4 跟玩之前一樣', async ({ page }) => {
  await openPf(page, vitState(1, { days: { [TODAY]: { pf: 2, aerobicMin: 20, aerobicKind: 'steady', pfBest: 40 } } }));
  const before = (await storedState(page)).v4;
  await playPerfect(page, 1);
  expect(await dayOf(page)).toStrictEqual({ pf: 3, aerobicMin: 20, aerobicKind: 'steady', pfBest: 100 });
  await page.click('#rg-undo');
  await expect(page.locator('#rg-saved')).toContainText('已復原');
  expect((await storedState(page)).v4).toStrictEqual(before);
  await page.click('#rg-done');
  await expect(page.locator('#guide')).not.toHaveClass(/rg-live/);
  expect((await storedState(page)).v4).toStrictEqual(before);
});
test('QA-TK-7c 復原：當天原本沒有紀錄 → 完成後第 5 秒從 toast 復原 → v4 跟之前一樣', async ({ page }) => {
  await openPf(page, vitState(1));
  const before = (await storedState(page)).v4;
  await playPerfect(page, 1);
  await page.click('#rg-done');
  await page.clock.runFor(5000);
  await page.click('#toast-action');
  await page.clock.runFor(300);
  expect((await storedState(page)).v4).toStrictEqual(before);
});

/* ---------- STOP 7：壞的 pfBest、舊資料、匯入 ---------- */
test('QA-TK-7d 壞的 pfBest 被丟掉、不白屏；好的留著', async ({ page }) => {
  const errs = errorsOf(page);
  const days = {
    '2026-12-01': { pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 'abc' },
    '2026-12-02': { pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 101 },
    '2026-12-03': { pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 55.5 },
    '2026-12-04': { pf: 0, aerobicMin: 10, aerobicKind: 'steady', pfBest: 80 },
    '2026-11-30': { pf: 2, aerobicMin: 0, aerobicKind: null, pfBest: 0 },
    '2026-11-29': { pf: 2, aerobicMin: 0, aerobicKind: null, pfBest: -5 },
    '2026-11-28': { pf: 3, aerobicMin: 0, aerobicKind: null, pfBest: 77 },
    '2026-11-27': { pf: 1, pfBest: 1e308 },
    '2026-11-26': 'garbage'
  };
  await openPf(page, vitState(1, { days }));
  /* 開始前頁的歷來最佳只認合法的 77 */
  await expect(page.locator('#rg-setup-best')).toContainText('77%');
  const v = await page.evaluate(async () => {
    const m = await import(new URL('js/ui/vitality-guide.js', document.baseURI).href);
    return m.vit().days;
  });
  for (const [d, row] of Object.entries(v)) if (d !== '2026-11-28') expect(row.pfBest, d).toBeUndefined();
  expect(v['2026-11-28'].pfBest).toBe(77);
  expect(errs).toEqual([]);
});
test('QA-TK-7e 舊資料（days 沒有 pfBest）：照常開，玩完才多 pfBest', async ({ page }) => {
  const errs = errorsOf(page);
  await openPf(page, vitState(1, { days: { '2026-12-04': { pf: 3, aerobicMin: 0, aerobicKind: null } } }));
  await expect(page.locator('#rg-setup-best')).toHaveCount(0);
  const st = await storedState(page);
  expect(st.v4.vitality.days['2026-12-04']).toStrictEqual({ pf: 3, aerobicMin: 0, aerobicKind: null });
  expect(errs).toEqual([]);
});
test('QA-TK-7f 備份下載含 pfBest；清除後匯入，pfBest 回來', async ({ page }) => {
  await openPf(page, vitState(1, { days: { '2026-12-04': { pf: 2, aerobicMin: 0, aerobicKind: null, pfBest: 88 } } }));
  await page.click('#vg-exit');
  await gotoTab(page, 's-settings');
  const dl = await clickAndDownload(page, '#bk-download');
  expect(JSON.parse(dl.text).v4.vitality.days['2026-12-04'].pfBest).toBe(88);
  /* 匯入一份 pfBest 被改壞的備份：不白屏、壞值丟掉、其他照常 */
  const bad = JSON.parse(dl.text);
  bad.v4.vitality.days['2026-12-04'].pfBest = 'x';
  bad.v4.vitality.days['2026-12-03'] = { pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 66 };
  await page.fill('#exp-area', JSON.stringify(bad));
  await page.click('#imp-btn');
  await expect(page.locator('#imp-preview')).toBeVisible();
  await confirmImportTwice(page);
  await page.reload(); await waitReady(page);
  await dismissCelebrations(page);
  /* 儲存層保留匯入原文（同其他 vitality 欄位：讀取時才清）；App 讀到的值要乾淨 */
  const days = await page.evaluate(async () => (await import(new URL('js/ui/vitality-guide.js', document.baseURI).href)).vit().days);
  expect(days['2026-12-04'].pf).toBe(2);
  expect(days['2026-12-04'].pfBest).toBeUndefined();
  expect(days['2026-12-03'].pfBest).toBe(66);
  /* 再下載一次備份：壞值仍在原文裡？（記錄給報告） */
  const raw2 = (await storedState(page)).v4.vitality.days['2026-12-04'].pfBest;
  test.info().annotations.push({ type: 'raw-after-import', description: JSON.stringify(raw2) });
  await expect(page.locator('#vit-home-card')).toBeVisible();
});

/* ---------- STOP 8：亂按 ---------- */
for (const rate of [4, 7, 12]) {
  test(`QA-TK-8 兩面鼓輪流亂點，每秒 ${rate} 下：過不了關、拿不到 A 以上`, async ({ page }) => {
    await openPf(page, vitState(1));
    const c = chartOf(1), r = await run(page, c, mash(40, c.total, 1000 / rate, ['don', 'ka']));
    expect(r.clear).toBe(false);
    expect(BAD_GRADES).not.toContain(r.grade);
  });
}
const lazy = {
  '只點咚（每秒 5 下）': (c) => mash(40, c.total, 200, ['don']),
  '只點咔（每秒 8 下）': (c) => mash(40, c.total, 125, ['ka']),
  '全程按住咚': () => [[LEAD, 'don', 'down']],
  '全程按住咚＋狂點咔': (c) => [[LEAD, 'don', 'down'], ...mash(40, c.total, 125, ['ka'])],
  '照譜，但放鬆時也按著咚': (c) => [...byChart(c), ...c.relaxes.flatMap(([a, b]) => [[a + 1200, 'don', 'down'], [b - 700, 'don', 'up']])]
};
for (const [name, plan] of Object.entries(lazy)) {
  test(`QA-TK-8b ${name}：過不了關、拿不到 A 以上`, async ({ page }) => {
    await openPf(page, vitState(1));
    const c = chartOf(1), r = await run(page, c, plan(c));
    expect(r.clear).toBe(false);
    expect(BAD_GRADES).not.toContain(r.grade);
  });
}
/* 第 1–2 週可以選「收 5 放 5」或「收 3 放 3」：兩種都要驗 */
for (const hold of [5, 3]) {
  test(`QA-TK-8c 收 ${hold} 秒：長條改用連點（每秒 4 下）、其他照譜 → 拍分拿不到、過不了關、拿不到 A 以上`, async ({ page }) => {
    await openPf(page, vitState(1));
    await page.click(`[data-hold="${hold}"]`);
    const c = chartOf(1, hold);
    const ev = byChart(c).filter(([t, k]) => !(k === 'don' && t < c.fastFrom - 1));
    for (const [a, b] of c.holds) ev.push(...mash(a, b - 100, 250, ['don']));
    const r = await run(page, c, ev);
    expect(r.tickTotal).toBe(c.ticks);
    expect(r.ticks, '每條長條最多容許 1 次手滑').toBeLessThanOrEqual(c.holds.length * (1 + RG.slipsAllowed));
    expect(BAD_GRADES).not.toContain(r.grade);
    expect(r.clear, `整組都沒有按住，結果頁卻寫「過關！」（${r.acc}% ${r.grade}，按住的拍 ${r.ticks}/${r.tickTotal}）`).toBe(false);
    /* 沒過關的原因要寫出來；多一行字之後（375×667）按鈕仍不用捲動就按得到 */
    await expect(page.locator('#rg-stats2')).toContainText('按住不放');
    await expect(page.locator('#rg-undo')).toBeVisible();
    for (const id of ['#rg-done', '#rg-again', '#rg-undo']) await expect(page.locator(id), id).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.getElementById('guide').scrollWidth <= innerWidth)).toBe(true);
  });
}

/* ---------- STOP 9：暫停、離開、鎖螢幕、自動更新 ---------- */
const setVisible = (page, v) => page.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
test('QA-TK-9 暫停 60 秒：剩餘時間不動、暫停中按了不算；繼續後只記 1 組', async ({ page }) => {
  await openPf(page, vitState(1));
  const c = chartOf(1);
  await page.click('#vg-rhythm');
  await ff(page, LEAD);
  await down(page, 'don');
  await ff(page, 3000);
  await page.click('#vg-pause');
  const left = await page.locator('#vg-bar').textContent(), score = await page.locator('#rg-score').textContent();
  await ff(page, 60000);
  await page.clock.runFor(300);
  await tap(page, 'don', 5);
  await tap(page, 'ka', 6);
  await expect(page.locator('#vg-bar')).toHaveText(left);
  await expect(page.locator('#rg-score')).toHaveText(score);
  await page.click('#vg-pause');
  await ff(page, c.total + OUTRO - LEAD - 3000 - 1000);
  await expect(page.locator('#rg-final')).toHaveCount(0);
  expect(await dayOf(page)).toBe(null);
  await ff(page, 1500);
  await page.clock.runFor(300);
  await expect(page.locator('#rg-final')).toBeVisible();
  await page.clock.runFor(5000);
  expect((await dayOf(page)).pf).toBe(1);
});
test('QA-TK-9e 暫停時音樂與靜音 <audio> 都停；繼續後都接回來、音樂繼續排；離開後釋放乾淨', async ({ page }) => {
  await page.addInitScript(() => {
    window.__ac = []; window.__au = []; window.__starts = 0;
    const AC = window.AudioContext, A = window.Audio, start = OscillatorNode.prototype.start;
    window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__ac.push(this); } };
    window.Audio = function () { const a = new A(); window.__au.push(a); return a; };
    OscillatorNode.prototype.start = function (...a) { window.__starts += 1; return start.apply(this, a); };
  });
  await openPf(page, vitState(1, { settings: { sound: true } }));
  await page.click('#vg-rhythm');
  const audio = () => page.evaluate(() => ({ ac: window.__ac.map((a) => a.state), paused: window.__au.map((a) => a.paused) }));
  const on = { ac: ['running'], paused: [false] }, off = { ac: ['suspended'], paused: [true] };
  await expect.poll(audio).toEqual(on);
  for (let i = 0; i < 3; i++) {
    await page.click('#vg-pause');
    await expect.poll(audio, `第 ${i + 1} 次暫停`).toEqual(off);
    await page.clock.runFor(5000);
    expect(await audio()).toEqual(off);
    await page.click('#vg-pause');
    await expect.poll(audio, `第 ${i + 1} 次繼續`).toEqual(on);
    const n = await page.evaluate(() => window.__starts);
    await page.clock.runFor(1500);
    expect(await page.evaluate(() => window.__starts), '繼續後音樂有接著排').toBeGreaterThan(n);
    await expect(page.locator('#rg-sound')).toHaveAttribute('data-s', 'on');
  }
  /* 切走：同樣停住；暫停中直接離開也要釋放 */
  await setVisible(page, 'hidden');
  await expect.poll(audio).toEqual(off);
  await setVisible(page, 'visible');
  await page.click('#vg-exit');
  await page.clock.runFor(1500);
  await expect.poll(audio).toEqual({ ac: ['closed'], paused: [true] });
  expect(await page.evaluate(() => window.__au.map((a) => a.hasAttribute('src')))).toEqual([false]);
});
test('QA-TK-9b 玩到一半離開：不記錄、深色舞台收掉、鍵盤不再有反應', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  await ff(page, LEAD + 2000);
  await down(page, 'don');
  await page.click('#vg-exit');
  await ff(page, chartOf(1).total);
  await page.keyboard.press('Space');
  expect(await dayOf(page)).toBe(null);
  await expect(page.locator('#guide')).toBeHidden();
  await expect(page.locator('#guide')).not.toHaveClass(/rg-live/);
  await expect(page.locator('.rg-bg')).toHaveCount(0);
});
test('QA-TK-9c 按著的時候鎖螢幕、過很久才回來：自動暫停；繼續後只記 1 組', async ({ page }) => {
  await openPf(page, vitState(1));
  const c = chartOf(1);
  await page.click('#vg-rhythm');
  await ff(page, LEAD + 1000);
  await down(page, 'don');
  await setVisible(page, 'hidden');
  await ff(page, c.total * 3);
  await setVisible(page, 'visible');
  await setVisible(page, 'visible');
  await page.clock.runFor(300);
  await expect(page.locator('#rg-stage')).toHaveClass(/paused/);
  await expect(page.locator('#rg-don')).not.toHaveClass(/down/);
  expect(await dayOf(page)).toBe(null);
  await page.click('#vg-pause');
  await ff(page, c.total);
  await page.clock.runFor(300);
  await expect(page.locator('#rg-final')).toBeVisible();
  await setVisible(page, 'hidden');
  await setVisible(page, 'visible');
  await page.clock.runFor(3000);
  expect((await dayOf(page)).pf).toBe(1);
});
test('QA-TK-9d 進行中與結果頁都算忙碌（自動更新不打斷）；按完成後不是', async ({ page }) => {
  await openPf(page, vitState(1));
  const busy = () => page.evaluate(async () => (await import(new URL('js/ui/vitality-guide.js', document.baseURI).href)).vitalityGuideOpen());
  await page.click('#vg-rhythm');
  await ff(page, LEAD);
  expect(await busy()).toBe(true);
  await ff(page, chartOf(1).total);
  await page.clock.runFor(300);
  await expect(page.locator('#rg-final')).toBeVisible();
  expect(await busy()).toBe(true);
  await page.click('#rg-done');
  expect(await busy()).toBe(false);
});

/* ---------- STOP 11：尺寸、觸控區、深色舞台不殘留、減少動態 ---------- */
for (const [width, height] of [[375, 667], [390, 844], [320, 568]]) {
  test(`QA-TK-11 ${width}×${height}：三個畫面不橫向溢出、按鈕 ≥44px、鼓面不用捲動就按得到`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openPf(page, vitState(9));
    const check = async (label) => {
      expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.getElementById('guide').scrollWidth) <= innerWidth), `${label} 溢出`).toBe(true);
      const small = await page.evaluate(() => [...document.querySelectorAll('#guide button')].filter((b) => !b.hidden && b.offsetParent !== null).map((b) => [b.id || b.className, b.offsetWidth, b.offsetHeight]).filter((x) => x[1] < 44 || x[2] < 44));
      expect(small, `${label} 小於 44px`).toEqual([]);
    };
    await check('開始前');
    await page.click('#vg-rhythm');
    await ff(page, LEAD + 500);
    await page.clock.runFor(100);
    await check('進行中');
    const drum = await page.locator('#rg-drum').boundingBox(), don = await page.locator('#rg-don').boundingBox();
    expect(drum.y + drum.height, '鼓面底部').toBeLessThanOrEqual(height);
    expect(don.x - drum.x, '左邊咔露出來的寬度').toBeGreaterThanOrEqual(44);
    expect(drum.x + drum.width - don.x - don.width, '右邊咔露出來的寬度').toBeGreaterThanOrEqual(44);
    /* 三面鼓的位置真的點得到（沒有被別的元素蓋住） */
    const hit = (x, y) => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.rg-pad')?.id, [x, y]);
    const my = drum.y + drum.height / 2;
    expect([await hit(drum.x + 22, my), await hit(drum.x + drum.width / 2, my), await hit(drum.x + drum.width - 22, my)]).toEqual(['rg-ka-l', 'rg-don', 'rg-ka-r']);
    await ff(page, chartOf(9).total);
    await page.clock.runFor(300);
    await expect(page.locator('#rg-undo')).toBeVisible();
    await check('結果頁');
  });
}
test('QA-TK-11b 深色舞台只在遊戲與結果頁：再玩一組、完成、安靜計時、有氧、停－動都是亮色', async ({ page }) => {
  await openPf(page, vitState(1));
  const look = () => page.locator('#guide').evaluate((g) => { const c = getComputedStyle(g); return [c.backgroundColor, c.backgroundImage, c.color, document.querySelectorAll('.rg-bg').length]; });
  const light = await look();
  await page.click('#vg-rhythm');
  await page.clock.runFor(200);
  const dark = await look();
  expect(dark).not.toEqual(light);
  await ff(page, chartOf(1).total + OUTRO);
  await page.clock.runFor(200);
  await expect(page.locator('#rg-final')).toBeVisible();
  await page.click('#rg-again');
  await expect(page.locator('#vg-rhythm')).toBeVisible();
  expect(await look()).toEqual(light);
  await page.click('#vg-rhythm');
  await ff(page, chartOf(1).total + OUTRO);
  await page.clock.runFor(200);
  await page.click('#rg-done');
  for (const id of ['pf', 'aerobic', 'ss']) {
    await page.click(`.vit-task-guide[data-id="${id}"]`);
    expect(await look(), `${id} 開始前`).toEqual(light);
    await page.click('#vg-start');
    await page.clock.runFor(300);
    expect(await look(), `${id} 進行中`).toEqual(light);
    await page.click('#vg-exit');
  }
});
test('QA-TK-11c 減少動態：舞台不動、不放煙火；音符軌照走', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  const snap = () => page.evaluate(() => ({ still: [...document.querySelectorAll('.rg-lamp,.rg-ray,.rg-eq i,.rg-buddy,#rg-ring')].map((e) => { const c = getComputedStyle(e); return `${c.transform} ${c.opacity}`; }).join('|'), x: new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.rg-bar')).transform).m41 }));
  await page.clock.runFor(LEAD - 1000);
  const a = await snap();
  await page.clock.runFor(330);
  const b = await snap();
  expect(b.still).toBe(a.still);
  expect(a.x - b.x).toBeGreaterThan(30);
  await page.clock.runFor(670);
  await down(page, 'don');
  for (let i = 0; i < 20; i++) { await page.clock.runFor(240); expect(await page.locator('.rg-fw.go, .rg-burst.go, .rg-fly.go, .rg-lane.bump').count()).toBe(0); }
  await expect(page.locator('#rg-combo')).toContainText('連擊 1');
});

/* ---------- 觸控：真的多點觸控（CDP），手指滑出鼓面、系統取消 ---------- */
test('QA-TK-T 多指與滑出：滑出鼓面仍算按著、放開才算放開；touchcancel 算放開；不捲動', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  await ff(page, LEAD);
  const cdp = await page.context().newCDPSession(page);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  const mid = async (id) => { const b = await page.locator(id).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const [dx, dy] = await mid('#rg-don'), drum = await page.locator('#rg-drum').boundingBox();
  const ka = [drum.x + 22, drum.y + drum.height / 2, 2];
  await send('touchStart', [[dx, dy, 1]]);
  await expect(page.locator('#rg-don')).toHaveClass(/down/);
  await send('touchStart', [[dx, dy, 1], ka]);
  await expect(page.locator('#rg-ka-l')).toHaveClass(/down/);
  await send('touchMove', [[dx, 60, 1], ka]); // 第 1 指滑到鼓面外
  await ff(page, 2 * BEAT + 20);
  await page.clock.runFor(40);
  await expect(page.locator('#rg-don'), '滑出鼓面仍算按著').toHaveClass(/down/);
  await expect(page.locator('#rg-ring')).toHaveClass(/on/);
  await send('touchEnd', [ka]); // 放開第 2 指（CDP：touchEnd 列的是放開的那一指）
  await expect(page.locator('#rg-ka-l')).not.toHaveClass(/down/);
  await expect(page.locator('#rg-don')).toHaveClass(/down/);
  await send('touchEnd', []);
  await expect(page.locator('#rg-don'), '在鼓面外放開也算放開').not.toHaveClass(/down/);
  await send('touchStart', [[dx, dy, 3]]);
  await expect(page.locator('#rg-don')).toHaveClass(/down/);
  await send('touchCancel', []);
  await expect(page.locator('#rg-don')).not.toHaveClass(/down/);
  expect(await page.evaluate(() => [document.getElementById('guide').scrollTop, scrollY])).toEqual([0, 0]);
});
test('QA-TK-T2 連點兩下開始、三指同時按、按住不放整輪：不出錯、只有一個舞台、只記 1 組', async ({ page }) => {
  const errs = errorsOf(page);
  await openPf(page, vitState(1));
  await page.locator('#vg-rhythm').dblclick();
  await expect(page.locator('#rg-stage')).toHaveCount(1);
  await ff(page, LEAD);
  await fire(page, [['don', 'down', 1], ['don', 'down', 2], ['ka', 'down', 3], ['kaL', 'down', 4], ['don', 'cancel', 2]]);
  await page.keyboard.down('Space');
  await ff(page, chartOf(1).total);
  await page.clock.runFor(500);
  const r = await resultOf(page);
  expect(r.acc).toBeGreaterThanOrEqual(0);
  expect(r.acc).toBeLessThanOrEqual(100);
  expect((await dayOf(page)).pf).toBe(1);
  expect(errs).toEqual([]);
});

/* ---------- STOP 4、5：聲音壞掉照樣玩；整輪沒有對外請求；離線可玩 ---------- */
const broken = {
  'AudioContext 建構就丟錯': [() => { window.AudioContext = function () { throw new Error('qa'); }; window.webkitAudioContext = undefined; }, '這台裝置沒有音樂'],
  'resume() 被拒絕、一直 suspended': [() => { const P = window.AudioContext.prototype; P.resume = () => Promise.reject(new Error('qa')); Object.defineProperty(P, 'state', { configurable: true, get: () => 'suspended' }); }, '點一下開聲音'],
  '靜音的 <audio> 不能播': [() => { HTMLMediaElement.prototype.play = () => Promise.reject(new Error('qa')); }, null]
};
for (const [name, [init, label]] of Object.entries(broken)) {
  test(`QA-TK-5 ${name}：不出錯，照樣玩完記錄`, async ({ page }) => {
    const errs = errorsOf(page);
    await page.addInitScript(init);
    await openPf(page, vitState(1, { settings: { sound: true } }));
    if (label) {
      await page.click('#vg-rhythm');
      await page.clock.runFor(600);
      await expect(page.locator('#rg-sound')).toHaveText(label);
      await page.click('#vg-exit');
      await openGuide(page);
    }
    expect((await playPerfect(page, 1)).acc).toBe(100);
    expect((await dayOf(page)).pf).toBe(1);
    expect(errs).toEqual([]);
  });
}
test('QA-TK-4 離線重開 App：有音樂的一整輪玩得完，遊戲中沒有任何 http 請求', async ({ browser, baseURL }) => {
  const context = await browser.newContext(contextOptions({ serviceWorkers: 'allow' }));
  const w = watchContext(context);
  const page = await context.newPage();
  await openApp(page, { now: NOW, seed: seedState(vitState(1, { settings: { sound: true } })), url: `${baseURL}/index.html` });
  await expect.poll(() => page.evaluate(async (name) => (await caches.keys()).includes(name) && (await (await caches.open(name)).keys()).length > 30 && !!navigator.serviceWorker.controller, swCacheOf(readRepo('sw.js'))), { timeout: 20_000 }).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await waitReady(page);
  await dismissCelebrations(page);
  await page.click('#vit-home-card');
  await openGuide(page);
  await page.click('[data-song="denon"]');
  const from = w.requests.length;
  expect((await playPerfect(page, 1)).clear).toBe(true);
  /* 瀏覽器自己會拿 App 圖示（已預快取）當媒體封面，不算 */
  expect(w.requests.slice(from).filter((u) => /^https?:/.test(u) && !u.endsWith('/icon-192.png'))).toEqual([]);
  assertWatchClean(w);
  await context.setOffline(false);
  await context.close();
});
