/* qa-checker：骨盆底肌節奏遊戲（D35）黑箱驗收。契約：runs/pf-rhythm/contract.md STOP 1–10。
   只透過畫面操作；localStorage 只在開 App 前寫 fixture、事後讀出比對。時間用 page.clock（暫停中）推進。
   期望數字一律從 data/vitality.json 與 data/game.json 自己重算，不抄做事方的測試。 */
import { test, expect, openApp, waitReady, gotoTab, readFixture, readRepo, seedState, dismissCelebrations, storedState, confirmImportTwice, clickAndDownload } from './helpers.js';

const TODAY = '2026-12-05';
const NOW = `${TODAY}T08:30:00+09:00`;
const D = JSON.parse(readRepo('data/vitality.json'));
const RG = JSON.parse(readRepo('data/game.json')).habits.vitality.rhythm;
const LEAD = RG.leadSeconds * 1000;
const daysAgo = (n) => new Date(Date.UTC(2026, 11, 5) - n * 86400000).toISOString().slice(0, 10);
const rowOf = (w) => D.pf.plan.find((r) => w >= r.from && (r.to == null || w <= r.to));
/* 一輪總秒數＝預備拍＋Σ（收＋放）×慢收下限＋快收下限×每下秒數（自己重算） */
const totalSec = (w) => { const r = rowOf(w); return RG.leadSeconds + (r.slow.hold + r.slow.relax) * r.slow.reps.min + (r.fast ? r.fast.reps.min * D.pf.fastSecPerRep : 0); };
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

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
  await page.click('.vit-task-guide[data-id="pf"]');
  await expect(page.locator('#vg-rhythm')).toBeVisible();
}
const ff = (page, ms) => page.clock.fastForward(ms);
const down = (page, id = 1) => page.locator('#rg-pad').dispatchEvent('pointerdown', { pointerId: id, isPrimary: true });
const up = (page, id = 1) => page.locator('#rg-pad').dispatchEvent('pointerup', { pointerId: id, isPrimary: true });
const dayOf = async (page) => (await storedState(page)).v4.vitality.days[TODAY] ?? null;
const errorsOf = (page) => { const e = []; page.on('pageerror', (x) => e.push(String(x))); return e; };
/* 照譜面準時玩（第 week 週、預設次數） */
async function playPerfect(page, w) {
  const r = rowOf(w);
  await ff(page, LEAD);
  for (let i = 0; i < r.slow.reps.min; i++) { await down(page); await ff(page, r.slow.hold * 1000); await up(page); await ff(page, r.slow.relax * 1000); }
  for (let i = 0; i < r.fast.reps.min; i++) { await down(page); await ff(page, 120); await up(page); await ff(page, D.pf.fastSecPerRep * 1000 - 120); }
  await page.clock.runFor(300);
}

/* ---------- STOP 2：譜面秒數與次數＝pfSegments（data/vitality.json） ---------- */
for (const w of [1, 3, 5, 9]) {
  test(`QA-RG-S2 第 ${w} 週：音符數與總時間照資料`, async ({ page }) => {
    await openPf(page, vitState(w));
    const r = rowOf(w);
    await page.click('#vg-rhythm');
    await expect(page.locator('.rg-note.hold')).toHaveCount(r.slow.reps.min);
    await expect(page.locator('.rg-note.tap')).toHaveCount(r.fast.reps.min);
    await expect(page.locator('#vg-total')).toHaveText(`剩 ${clock(totalSec(w))}`);
    /* 長音符高度比例＝收秒數（每秒 px 固定）：第一條的高度／收秒數 一致 */
    const hs = await page.locator('.rg-note.hold').evaluateAll((els) => els.map((e) => parseFloat(e.style.height)));
    expect(new Set(hs).size).toBe(1);
    /* 預備拍結束後第一段是「收」，再過收秒數是「放」 */
    await ff(page, LEAD + 50);
    await page.clock.runFor(50);
    await expect(page.locator('#vg-phase')).toHaveText('收');
    await ff(page, r.slow.hold * 1000);
    await page.clock.runFor(50);
    await expect(page.locator('#vg-phase')).toHaveText('放');
  });
}

/* ---------- STOP 5／6：準時玩完 → 記 1 組，pfBest；組數與 XP 規則同安靜計時 ---------- */
test('QA-RG-S5 節奏遊戲與安靜計時記到同一欄、XP 相同', async ({ page, browser }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  await playPerfect(page, 1);
  await expect(page.locator('#rg-final')).toHaveText('100%');
  const r = rowOf(1);
  await expect(page.locator('#rg-stats')).toHaveText(`完美 ${r.slow.reps.min + r.fast.reps.min}・不錯 0・漏掉 0・最多連續 ${r.slow.reps.min + r.fast.reps.min} 下`);
  const savedRhythm = await page.locator('#rg-saved').textContent();
  expect(await dayOf(page)).toStrictEqual({ pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 100 });
  const xpR = savedRhythm.match(/\+(\d+) XP/);

  /* 對照組：同一份資料用安靜計時做 1 組 */
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, locale: 'zh-TW', timezoneId: 'Asia/Tokyo', serviceWorkers: 'block' });
  const p2 = await ctx.newPage();
  await openPf(p2, vitState(1));
  await p2.click('#vg-start');
  await p2.clock.fastForward((totalSec(1) - RG.leadSeconds) * 1000 + 500);
  await p2.clock.runFor(500);
  await expect(p2.locator('#toast-text')).toContainText('第 1 組');
  const toastQuiet = await p2.locator('#toast-text').textContent();
  const dq = (await storedState(p2)).v4.vitality.days[TODAY];
  expect(dq).toStrictEqual({ pf: 1, aerobicMin: 0, aerobicKind: null });
  const xpQ = toastQuiet.match(/\+(\d+) XP/);
  expect(xpR && xpR[1], '節奏遊戲 XP').toBe(xpQ && xpQ[1]);
  await ctx.close();
});

/* ---------- STOP 5：復原後逐欄回原狀（整份 v4 比對） ---------- */
test('QA-RG-S5b 復原：已有 2 組＋pfBest 40＋有氧 → 玩 100% → 結果頁復原 → 整份 v4 跟玩之前一樣', async ({ page }) => {
  const raw = vitState(1, { days: { [TODAY]: { pf: 2, aerobicMin: 20, aerobicKind: 'steady', pfBest: 40 } } });
  await openPf(page, raw);
  const before = (await storedState(page)).v4;
  await page.click('#vg-rhythm');
  await playPerfect(page, 1);
  expect(await dayOf(page)).toStrictEqual({ pf: 3, aerobicMin: 20, aerobicKind: 'steady', pfBest: 100 });
  await page.click('#rg-undo');
  await expect(page.locator('#rg-saved')).toContainText('已復原');
  const after = (await storedState(page)).v4;
  expect(after.vitality).toStrictEqual(before.vitality);
  expect(after).toStrictEqual(before);
  /* 再按完成：不會再出現可復原的 toast，也不會把組數再扣一次 */
  await page.click('#rg-done');
  expect(await dayOf(page)).toStrictEqual({ pf: 2, aerobicMin: 20, aerobicKind: 'steady', pfBest: 40 });
});
test('QA-RG-S5c 復原：當天原本沒有紀錄 → 完成後從 toast 復原 → 當天那一筆消失，v4 跟之前一樣', async ({ page }) => {
  await openPf(page, vitState(1));
  const before = (await storedState(page)).v4;
  await page.click('#vg-rhythm');
  await playPerfect(page, 1);
  await page.click('#rg-done');
  await expect(page.locator('#toast-action')).toBeVisible();
  await page.clock.runFor(5000);
  await page.click('#toast-action');
  await page.clock.runFor(300);
  expect(await dayOf(page)).toBe(null);
  expect((await storedState(page)).v4).toStrictEqual(before);
});

/* ---------- STOP 6：壞的 pfBest、舊資料、匯入 ---------- */
test('QA-RG-S6 壞的 pfBest 被丟掉、不白屏；好的留著', async ({ page }) => {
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
test('QA-RG-S6b 舊資料（days 沒有 pfBest）：照常開，玩完才多 pfBest', async ({ page }) => {
  const errs = errorsOf(page);
  await openPf(page, vitState(1, { days: { '2026-12-04': { pf: 3, aerobicMin: 0, aerobicKind: null } } }));
  await expect(page.locator('#rg-setup-best')).toHaveCount(0);
  const st = await storedState(page);
  expect(st.v4.vitality.days['2026-12-04']).toStrictEqual({ pf: 3, aerobicMin: 0, aerobicKind: null });
  expect(errs).toEqual([]);
});
test('QA-RG-S6c 備份下載含 pfBest；清除後匯入，pfBest 回來', async ({ page }) => {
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

/* ---------- STOP 7：暫停、離開、鎖螢幕 ---------- */
test('QA-RG-S7 暫停 60 秒：總時間往後延，玩完只記 1 組', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  await ff(page, LEAD + 3000);
  await page.click('#vg-pause');
  const t1 = await page.locator('#vg-total').textContent();
  await ff(page, 60000);
  await page.clock.runFor(300);
  await expect(page.locator('#vg-total')).toHaveText(t1);
  /* 暫停中按大按鈕：不記按壓 */
  await down(page); await up(page);
  await page.click('#vg-pause');
  await ff(page, (totalSec(1) - RG.leadSeconds - 3) * 1000 - 2000);
  await page.clock.runFor(300);
  expect(await dayOf(page)).toBe(null);
  await expect(page.locator('#rg-final')).toHaveCount(0);
  await ff(page, 3000);
  await page.clock.runFor(300);
  await expect(page.locator('#rg-final')).toBeVisible();
  expect((await dayOf(page)).pf).toBe(1);
  await page.clock.runFor(5000);
  expect((await dayOf(page)).pf).toBe(1);
});
test('QA-RG-S7b 玩到一半離開：不記錄、音符與按鍵監聽都清掉', async ({ page }) => {
  const errs = errorsOf(page);
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  await ff(page, LEAD + 2000);
  await down(page);
  await page.click('#vg-exit');
  await ff(page, totalSec(1) * 1000 + 5000);
  await page.clock.runFor(500);
  expect(await dayOf(page)).toBe(null);
  await expect(page.locator('#guide')).toBeHidden();
  await page.keyboard.down('Space'); await page.keyboard.up('Space');
  expect(errs).toEqual([]);
});
test('QA-RG-S7c 鎖螢幕跨過整輪再回來：只記 1 組，回前景兩次也一樣', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  await ff(page, LEAD + 1000);
  await down(page); // 鎖螢幕時手指還按著（pointerup 不會來）
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.clock.fastForward(totalSec(1) * 1000);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); document.dispatchEvent(new Event('visibilitychange')); });
  await page.clock.runFor(1000);
  await expect(page.locator('#rg-final')).toBeVisible();
  expect((await dayOf(page)).pf).toBe(1);
  await page.clock.runFor(3000);
  expect((await dayOf(page)).pf).toBe(1);
});

/* ---------- STOP 10：375px 不溢出、觸控 ≥44px ---------- */
test('QA-RG-S10 375px：開始前、進行中、結果頁都不橫向溢出；引導裡每個按鈕高寬 ≥44px', async ({ page }) => {
  await openPf(page, vitState(9));
  const check = async (label) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= 375 && document.getElementById('guide').scrollWidth <= 375), `${label} 溢出`).toBe(true);
    const small = await page.evaluate(() => [...document.querySelectorAll('#guide button')].filter((b) => !b.hidden && b.offsetParent !== null).map((b) => { const r = b.getBoundingClientRect(); return { id: b.id || b.className, w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w < 44 || x.h < 44));
    expect(small, `${label} 小於 44px 的按鈕`).toEqual([]);
  };
  await check('開始前');
  await page.click('#vg-rhythm');
  await ff(page, LEAD + 500);
  await page.clock.runFor(100);
  await check('進行中');
  await ff(page, totalSec(9) * 1000);
  await page.clock.runFor(500);
  await expect(page.locator('#rg-final')).toBeVisible();
  await check('結果頁');
  await page.locator('#rg-undo').evaluate((b) => { b.hidden = false; });
  await check('結果頁（含復原鈕）');
});

/* ---------- STOP 4：提示音開但 Web Audio 壞掉 ---------- */
test('QA-RG-S4 提示音開、AudioContext 建構就丟錯：不出錯，照樣玩完記錄', async ({ page }) => {
  const errs = errorsOf(page);
  await page.addInitScript(() => { window.AudioContext = function () { throw new Error('qa: no audio'); }; window.webkitAudioContext = undefined; });
  await openPf(page, vitState(1, { settings: { sound: true } }));
  await page.click('#vg-rhythm');
  await expect(page.locator('#rg-lane')).toHaveAttribute('data-audio', 'off');
  await playPerfect(page, 1);
  await expect(page.locator('#rg-final')).toHaveText('100%');
  expect((await dayOf(page)).pf).toBe(1);
  expect(errs).toEqual([]);
});
test('QA-RG-S4b 提示音開、resume() 被拒絕（iOS 靜音情境）：不出錯，照樣玩完', async ({ page }) => {
  const errs = errorsOf(page);
  await page.addInitScript(() => { const P = window.AudioContext.prototype; P.resume = function () { return Promise.reject(new Error('qa: not allowed')); }; });
  await openPf(page, vitState(1, { settings: { sound: true } }));
  await page.click('#vg-rhythm');
  await playPerfect(page, 1);
  await expect(page.locator('#rg-final')).toHaveText('100%');
  expect(errs).toEqual([]);
});

/* ---------- 自動更新不打斷：結果頁仍算「忙碌中」 ---------- */
test('QA-RG-UPD 進行中與結果頁 vitalityGuideOpen() 都是 true；按完成後是 false', async ({ page }) => {
  await openPf(page, vitState(1));
  const open = () => page.evaluate(async () => (await import(new URL('js/ui/vitality-guide.js', document.baseURI).href)).vitalityGuideOpen());
  await page.click('#vg-rhythm');
  await ff(page, LEAD);
  expect(await open()).toBe(true);
  await ff(page, totalSec(1) * 1000);
  await page.clock.runFor(500);
  await expect(page.locator('#rg-final')).toBeVisible();
  expect(await open()).toBe(true);
  await page.click('#rg-done');
  expect(await open()).toBe(false);
});

/* ---------- 亂按 ---------- */
test('QA-RG-ABUSE 連點開始、多指按、按住不放整輪：不出錯、只記 1 組、分數在 0–100', async ({ page }) => {
  const errs = errorsOf(page);
  await openPf(page, vitState(1));
  await page.locator('#vg-rhythm').dblclick();
  await expect(page.locator('#rg-pad')).toHaveCount(1);
  await ff(page, LEAD);
  await down(page, 1); await down(page, 2); await down(page, 3); // 多指：只算 1 次
  await page.keyboard.down('Space');
  await ff(page, totalSec(1) * 1000);
  await page.clock.runFor(500);
  await expect(page.locator('#rg-final')).toBeVisible();
  const acc = Number((await page.locator('#rg-final').textContent()).replace('%', ''));
  expect(acc).toBeGreaterThanOrEqual(0); expect(acc).toBeLessThanOrEqual(100);
  expect((await dayOf(page)).pf).toBe(1);
  expect(errs).toEqual([]);
  /* 記錄：按住不放整輪的分數（給報告用） */
  test.info().annotations.push({ type: 'hold-all', description: `${acc}% ${await page.locator('#rg-grade').textContent()}` });
});
test('QA-RG-SPAM 不看譜、整輪每 0.25 秒亂點一下（含放鬆時段）：分數不該拿到 A 以上', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  const total = totalSec(1) * 1000;
  for (let t = 37; t < total; t += 250) { await down(page); await ff(page, 125); await up(page); await ff(page, 125); }
  await page.clock.runFor(1500);
  await expect(page.locator('#rg-final')).toBeVisible();
  const acc = Number((await page.locator('#rg-final').textContent()).replace('%', ''));
  const grade = await page.locator('#rg-grade').textContent();
  const stats = await page.locator('#rg-stats').textContent();
  test.info().annotations.push({ type: 'spam', description: `${acc}% ${grade} ${stats}` });
  expect(['S', 'A'], `亂點拿到 ${acc}% ${grade}（${stats}）`).not.toContain(grade);
});
test('QA-RG-RELAX 收的時候照譜，放鬆時段也一直按著：分數不該是 100%', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  const r = rowOf(1);
  await ff(page, LEAD);
  for (let i = 0; i < r.slow.reps.min; i++) {
    await down(page); await ff(page, r.slow.hold * 1000); await up(page);
    await ff(page, 1000); await down(page); await ff(page, r.slow.relax * 1000 - 2000); await up(page); await ff(page, 1000);
  }
  for (let i = 0; i < r.fast.reps.min; i++) { await down(page); await ff(page, 120); await up(page); await ff(page, 880); }
  await page.clock.runFor(500);
  await expect(page.locator('#rg-final')).toBeVisible();
  const acc = await page.locator('#rg-final').textContent();
  test.info().annotations.push({ type: 'relax', description: `${acc} ${await page.locator('#rg-grade').textContent()}` });
  expect(acc, '放鬆時段按著也拿滿分').not.toBe('100%');
});

/* ====================== 第 2 輪：STOP 3b 與新計分的邊界 ====================== */
const accOf = async (page) => Number((await page.locator('#rg-final').textContent()).replace('%', ''));
test('QA2-SLIP 每條長音符中途手滑一次（放開 300ms 再按回）：不重罰，仍是 S', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  const r = rowOf(1), h = r.slow.hold * 1000;
  await ff(page, LEAD);
  for (let i = 0; i < r.slow.reps.min; i++) {
    await down(page); await ff(page, h / 2); await up(page); await ff(page, 300); await down(page); await ff(page, h / 2 - 300); await up(page);
    await ff(page, r.slow.relax * 1000);
  }
  for (let i = 0; i < r.fast.reps.min; i++) { await down(page); await ff(page, 120); await up(page); await ff(page, 880); }
  await page.clock.runFor(500);
  expect(await accOf(page)).toBeGreaterThanOrEqual(95);
  await expect(page.locator('#rg-grade')).toHaveText('S');
});
test('QA2-EARLY 每條長音符提早 500ms 按（下一下的準備）：不算沒放鬆，分數 ≥90', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  const r = rowOf(1), h = r.slow.hold * 1000;
  await ff(page, LEAD - 500);
  for (let i = 0; i < r.slow.reps.min; i++) { await down(page); await ff(page, h + 500); await up(page); await ff(page, r.slow.relax * 1000 - 500); }
  await ff(page, 500);
  for (let i = 0; i < r.fast.reps.min; i++) { await down(page); await ff(page, 120); await up(page); await ff(page, 880); }
  await page.clock.runFor(500);
  /* 自己算：長音符 0.3×0.6＋0.5×1＋0.2×1＝0.88；(6×0.88＋10)/16＝95.5 → 96（四捨五入） */
  expect(await accOf(page)).toBe(96);
});
test('QA2-MSG 放鬆時段按著：放鬆走完後判定寫「放鬆時不要按」，準確度往下改', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  const r = rowOf(1), h = r.slow.hold * 1000, rx = r.slow.relax * 1000;
  await ff(page, LEAD);
  await down(page); await ff(page, h); await up(page);
  await ff(page, 1000); await page.clock.runFor(100);
  await expect(page.locator('#rg-acc')).toHaveText('100%');
  await down(page); await ff(page, 2000); await up(page);
  await ff(page, rx - 3100 - RG.windowMs.slow.good + 50); await page.clock.runFor(100);
  await expect(page.locator('#rg-judge')).toHaveText('放鬆時不要按');
  const a = Number((await page.locator('#rg-acc').textContent()).replace('%', ''));
  /* 放鬆檢查範圍＝放鬆秒數 − 2×800ms＝3400ms；按了 2000ms → 剩 1−2000/3400≈0.41 */
  expect(a).toBe(Math.round((1 - 2000 / (rx - 2 * RG.windowMs.slow.good)) * 100));
});
test('QA2-PAUSE 長音符按著時暫停 30 秒、繼續後再按回去：只算手滑一次，那條不重罰', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  const r = rowOf(1), h = r.slow.hold * 1000;
  await ff(page, LEAD);
  await down(page); await ff(page, 2000);
  await page.click('#vg-pause');
  await ff(page, 30000);
  await page.click('#vg-pause');
  await down(page); await ff(page, h - 2000); await up(page);
  await ff(page, r.slow.relax * 1000);
  await page.clock.runFor(100);
  const a = Number((await page.locator('#rg-acc').textContent()).replace('%', ''));
  expect(a).toBeGreaterThanOrEqual(95);
  await expect(page.locator('#rg-judge')).not.toHaveText('放鬆時不要按');
});
test('QA2-END 最後一條長音符的放鬆時段按著、然後一次跳過整輪結束：結束時有結算放鬆', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  const r = rowOf(1), h = r.slow.hold * 1000, rx = r.slow.relax * 1000, G = RG.windowMs.slow.good;
  await ff(page, LEAD);
  for (let i = 0; i < r.slow.reps.min; i++) {
    await down(page); await ff(page, h); await up(page);
    if (i < r.slow.reps.min - 1) await ff(page, rx);
  }
  await ff(page, 900); await down(page); // 最後一條的放鬆時段：+900ms 起按著不放
  await page.clock.fastForward(totalSec(1) * 1000); // 一次跳過結束（中間沒有畫面更新）
  await page.clock.runFor(500);
  await expect(page.locator('#rg-final')).toBeVisible();
  /* 自己算：前 5 條＝1；最後一條 rest＝1−(rx−G−900)/(rx−2G)；快收 10 下都沒點＝0 */
  const last = 1 - (rx - G - 900) / (rx - 2 * G);
  expect(await accOf(page)).toBe(Math.round(((r.slow.reps.min - 1 + last) / (r.slow.reps.min + r.fast.reps.min)) * 100));
  expect((await dayOf(page)).pf).toBe(1);
});
test('QA2-TAPTAP 長音符用連點代替按住（每 0.25 秒點一下）、快收照拍：長音符全部判漏掉', async ({ page }) => {
  await openPf(page, vitState(1));
  await page.click('#vg-rhythm');
  const r = rowOf(1), h = r.slow.hold * 1000;
  await ff(page, LEAD);
  for (let i = 0; i < r.slow.reps.min; i++) {
    for (let t = 0; t < h; t += 250) { await down(page); await ff(page, 200); await up(page); await ff(page, 50); }
    await ff(page, r.slow.relax * 1000);
  }
  for (let i = 0; i < r.fast.reps.min; i++) { await down(page); await ff(page, 120); await up(page); await ff(page, 880); }
  await page.clock.runFor(500);
  await expect(page.locator('#rg-stats')).toContainText(`漏掉 ${r.slow.reps.min}`);
  test.info().annotations.push({ type: 'taptap', description: `${await accOf(page)}% ${await page.locator('#rg-grade').textContent()}` });
});
