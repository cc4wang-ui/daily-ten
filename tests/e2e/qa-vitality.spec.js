/* 獨立驗收（qa-checker）：活力訓練（runs/vitality-training/contract.md）。報告：reports/qa-vitality-1.md。
   只透過畫面操作；localStorage 只在開 App 前寫 fixture、與事後讀出來比對時碰。時間一律用 page.clock 注入。
   期望值（秒數、次數、分鐘、心率、週次表、小測驗正解）是驗收員從手冊 content.py（v3）的 plan／aero／pf12／resist／stage／inten 表
   親手抄的，寫死在這個檔；不從 data/vitality.json 讀期望值。 */
import { test as base } from '@playwright/test';
import { test, expect, openApp, waitReady, gotoTab, storedState, expectTouchTargets, hideToast, noHorizontalScroll, readFixture, readRepo, seedState, confirmImportTwice, clickAndDownload, dismissCelebrations, contextOptions, watchContext, assertWatchClean, installClock, swAssets, swCacheOf, tick } from './helpers.js';

const TODAY = '2026-12-05'; // 週六
const NOW = `${TODAY}T08:30:00+09:00`;
const HANDBOOK = 'https://claude.ai/artifact/M6iLW8jmZ1PZygCB6X7EQP';
const GYM = JSON.parse(readRepo('data/gym.json'));

/* 今天往前 n 天（純曆法） */
function daysAgo(n) {
  const d = new Date(Date.UTC(2026, 11, 5) - n * 86400000);
  return d.toISOString().slice(0, 10);
}
const startForWeek = (w) => daysAgo(w * 7);
const SAFE = { passedAt: '2026-08-01T07:00:00+09:00', pelvicFlag: false };
function vitState(vit = {}, { base: fixture = 'v4-no-nutrition.json', mutate = null } = {}) {
  const st = JSON.parse(readFixture(fixture));
  st.v4.vitality = { enabled: true, showOnHome: true, showSs: true, safety: SAFE, baseline: { age: 40, startDate: startForWeek(1) }, measures: [], days: {}, ss: { stage: 1, sessions: [] }, quiz: {}, ...vit };
  if (mutate) mutate(st);
  return JSON.stringify(st);
}
const weekState = (w, vit = {}) => vitState({ baseline: { age: 40, startDate: startForWeek(w) }, ...vit });

async function openModule(page) {
  await gotoTab(page, 's-home');
  await dismissCelebrations(page);
  await page.click('#vit-home-card');
  await expect(page.locator('#s-vitality')).toHaveClass(/active/);
}
async function openSeeded(page, raw, now = NOW) {
  await openApp(page, { now, seed: seedState(raw) });
  await openModule(page);
}
async function enableFromSettings(page) {
  await gotoTab(page, 's-settings');
  await page.click('#set-vit-enable'); // 1 次點擊
  await expect(page.locator('#set-vit-enable')).toHaveAttribute('aria-pressed', 'true');
}
const vitOf = async (page) => (await storedState(page)).v4.vitality;
const taskText = async (page, id) => (await page.locator(`.vit-task[data-id="${id}"]`).innerText()).replace(/\s+/g, ' ');
const taskIds = (page) => page.locator('#vit-tasks .vit-task').evaluateAll((els) => els.map((e) => e.dataset.id));
const toastText = (page) => page.locator('#toast-text').innerText();
async function expectToast(page, re) {
  await expect(page.locator('#toast')).toBeVisible();
  await expect(page.locator('#toast-text')).toHaveText(re);
}
const homeXp = async (page) => {
  const t = await page.locator('#home-body .tag.xp').innerText();
  const m = /Lv\s*(\d+)\s*·\s*([\d,]+)\s*XP/.exec(t);
  return { lv: Number(m[1]), xp: Number(m[2].replace(/,/g, '')) };
};

/* 引導畫面目前的字（#guide 收起時回 null） */
const snap = (page) => page.evaluate(() => {
  const g = document.getElementById('guide');
  if (!g || g.hidden) return null;
  const t = (id) => (document.getElementById(id)?.textContent ?? '');
  return { phase: t('vg-phase'), count: t('vg-count'), rep: t('vg-rep'), hr: t('vg-hr'), talk: t('vg-talk'), total: t('vg-total'), step: t('vg-step'), cue: t('vg-cue'), stops: t('vg-stops') };
});
/* 每 1 秒取樣一次，直到引導自己收起；回傳每秒的畫面 */
async function sampleRun(page, maxSeconds) {
  const out = [];
  for (let s = 0; s <= maxSeconds; s++) {
    const x = await snap(page);
    if (!x) return out;
    out.push(x);
    await page.clock.fastForward(1000);
  }
  throw new Error(`sampleRun：${maxSeconds} 秒後引導還沒結束`);
}
/* 連續相同 key 的取樣合併成一段：[{key, secs, first}] */
function runs(samples, keyOf) {
  const out = [];
  for (const s of samples) {
    const k = keyOf(s);
    const last = out[out.length - 1];
    if (last && last.key === k) last.secs += 1; else out.push({ key: k, secs: 1, first: s });
  }
  return out;
}
/* 驗收員手抄：一組骨盆底肌＝（收 hold 秒＋放 hold 秒）× slow 下，接著快收 fast 下、每秒 1 下 */
function expectedPf(hold, slow, fast) {
  const out = [];
  for (let i = 1; i <= slow; i++) { out.push(`收|第 ${i} / ${slow} 下|${hold}`); out.push(`放|第 ${i} / ${slow} 下|${hold}`); }
  for (let i = 1; i <= fast; i++) out.push(`快收|第 ${i} / ${fast} 下|1`);
  return out;
}
async function runPfSet(page, { hold, slow, fast }) {
  await page.click('#vg-start');
  const first = await snap(page);
  expect(first.phase).toBe('收');
  expect(first.count, '第一段倒數從收緊秒數開始').toBe(String(hold));
  const samples = await sampleRun(page, 400);
  const got = runs(samples, (s) => `${s.phase}|${s.rep}`).map((r) => `${r.key}|${r.secs}`);
  expect(got).toEqual(expectedPf(hold, slow, fast));
  expect(samples.length, '一組總秒數').toBe(hold * 2 * slow + fast);
  await expect(page.locator('#guide')).toBeHidden();
  await expect(page.locator('#s-vitality')).toHaveClass(/active/);
  return samples;
}

/* ====================== STOP 1：入口與隱私 ====================== */
const MODULE_WORDS = /活力訓練|骨盆底|停－動|EHS|射精|有氧|vit-home-card/;
test('QA-V1a 預設關閉：全新 state 的今日頁沒有入口卡，也沒有任何模組字樣', async ({ page }) => {
  await openApp(page, { now: NOW });
  await expect(page.locator('#s-home')).toHaveClass(/active/);
  await expect(page.locator('#vit-home-card')).toHaveCount(0);
  const html = await page.locator('#s-home').innerHTML();
  expect(html).not.toMatch(MODULE_WORDS);
  const st = await storedState(page);
  if (st && st.v4 && st.v4.vitality) expect(st.v4.vitality.enabled).toBe(false);
});
for (const f of ['v4-no-nutrition.json', 'v4-entries.json', 'v4-entries-bad.json', 'v4-entries-wrong-type.json', 'v4-vitality-bad.json']) {
  test(`QA-V1b 預設關閉：${f} 開 App，今日頁沒有模組字樣`, async ({ page }) => {
    await openApp(page, { now: NOW, seed: seedState(readFixture(f)) });
    await dismissCelebrations(page);
    await expect(page.locator('#vit-home-card')).toHaveCount(0);
    expect(await page.locator('#s-home').innerHTML()).not.toMatch(MODULE_WORDS);
    await expect(page.locator('#hero-t')).toBeVisible();
  });
}
test('QA-V1c 設定 1 次點擊開啟 → 今日頁有入口卡；showOnHome 關掉 → 卡片消失但設定頁可進', async ({ page }) => {
  await openApp(page, { now: NOW });
  await gotoTab(page, 's-settings');
  await expect(page.locator('#set-vit-enable')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#set-vit-home')).toHaveCount(0);
  await expect(page.locator('#set-vit-open')).toHaveCount(0);
  await page.click('#set-vit-enable');
  await expect(page.locator('#set-vit-enable')).toHaveAttribute('aria-pressed', 'true');
  expect((await vitOf(page)).enabled).toBe(true);
  await expectTouchTargets(page, '#set-vit');
  await gotoTab(page, 's-home');
  await expect(page.locator('#vit-home-card')).toBeVisible();
  await expect(page.locator('#vit-home-card')).toContainText('活力訓練');
  await expectTouchTargets(page, '#home-body');
  await noHorizontalScroll(page);
  await gotoTab(page, 's-settings');
  await page.click('#set-vit-home');
  await expect(page.locator('#set-vit-home')).toHaveAttribute('aria-pressed', 'false');
  expect((await vitOf(page)).showOnHome).toBe(false);
  await gotoTab(page, 's-home');
  await expect(page.locator('#vit-home-card')).toHaveCount(0);
  expect(await page.locator('#s-home').innerHTML()).not.toMatch(MODULE_WORDS);
  await gotoTab(page, 's-settings');
  await page.click('#set-vit-open');
  await expect(page.locator('#s-vitality')).toHaveClass(/active/);
  await expect(page.locator('#vit-safety')).toBeVisible(); // 第一次進模組先過安全檢查
});
test('QA-V1d showSs 關掉 → 今日清單沒有停－動；關閉模組 → 入口卡消失、紀錄仍在 localStorage；再開啟紀錄回來', async ({ page }) => {
  const days = { [TODAY]: { pf: 2, aerobicMin: 30, aerobicKind: 'steady' } };
  const sessions = [{ id: 'ss-qa-0', date: daysAgo(1), stage: 1, stops: 3, seconds: 300, at: `${daysAgo(1)}T22:00:00+09:00` }];
  const measures = [{ date: daysAgo(2), ehs: 3, ejSec: 200, waistCm: 88, weightKg: 77, at: `${daysAgo(2)}T07:00:00+09:00` }];
  await openSeeded(page, weekState(1, { days, measures, ss: { stage: 1, sessions }, quiz: { pf: { correct: 3, total: 3, at: `${daysAgo(1)}T12:00:00+09:00` } } }));
  expect(await taskIds(page)).toEqual(['pf', 'aerobic', 'ss', 'measure']);
  await gotoTab(page, 's-settings');
  await page.click('#set-vit-ss');
  await expect(page.locator('#set-vit-ss')).toHaveAttribute('aria-pressed', 'false');
  await openModule(page);
  expect(await taskIds(page)).toEqual(['pf', 'aerobic', 'measure']);
  await expect(page.locator('#vit-tasks')).not.toContainText('停－動');
  const before = await vitOf(page);
  const xpOn = await (async () => { await gotoTab(page, 's-home'); await dismissCelebrations(page); return homeXp(page); })();
  await gotoTab(page, 's-settings');
  await page.click('#set-vit-enable');
  await expect(page.locator('#set-vit-enable')).toHaveAttribute('aria-pressed', 'false');
  const after = await vitOf(page);
  expect(after.enabled).toBe(false);
  expect({ ...after, enabled: true }).toEqual(before); // 紀錄逐欄保留
  await gotoTab(page, 's-home');
  await expect(page.locator('#vit-home-card')).toHaveCount(0);
  expect(await page.locator('#s-home').innerHTML()).not.toMatch(MODULE_WORDS);
  const xpOff = await homeXp(page);
  /* 手算：有氧 30＋量測 10＋停－動 20＋小測驗 10＝70（骨盆底肌 2 組未達 3 組，不給） */
  expect(xpOn.xp - xpOff.xp).toBe(70);
  await gotoTab(page, 's-settings');
  await page.click('#set-vit-enable');
  expect(await vitOf(page)).toEqual(before);
});

/* ====================== STOP 2：安全檢查 ====================== */
test('QA-V2 安全檢查：就醫類 3 項各自不解鎖；只勾骨盆類 → 解鎖但骨盆底肌與停－動鎖住；都沒有 → 全解鎖；可重做', async ({ page }) => {
  await openApp(page, { now: NOW });
  await enableFromSettings(page);
  await page.click('#set-vit-open');
  await expect(page.locator('#vit-safety')).toBeVisible();
  const ids = await page.locator('.vit-safety-item').evaluateAll((els) => els.map((e) => e.dataset.id));
  expect(ids).toEqual(['history', 'chest', 'nitrate', 'pelvicPain', 'urine', 'tight']);
  const text = await page.locator('#vit-safety').innerText();
  for (const w of ['胸', '心血管', '硝酸鹽', '骨盆疼痛', '排尿困難']) expect(text).toContain(w);
  await expectTouchTargets(page, '#vitality-body');
  await noHorizontalScroll(page);
  /* 就醫類：逐項 */
  for (const id of ['history', 'chest', 'nitrate']) {
    await page.click(`.vit-safety-item[data-id="${id}"]`);
    await expect(page.locator('#vit-safety-pass')).toBeDisabled();
    await page.click('#vit-safety-submit');
    await expect(page.locator('#vit-safety-result')).toContainText('先就醫');
    expect((await vitOf(page)).safety, `${id} → 不解鎖`).toBeNull();
    await expect(page.locator('#vit-tasks')).toHaveCount(0);
    await expect(page.locator('#vit-base-age')).toHaveCount(0);
    await page.click(`.vit-safety-item[data-id="${id}"]`); // 取消勾選
  }
  /* 就醫類＋骨盆類同時勾 → 仍是先就醫 */
  await page.click('.vit-safety-item[data-id="chest"]');
  await page.click('.vit-safety-item[data-id="urine"]');
  await page.click('#vit-safety-submit');
  await expect(page.locator('#vit-safety-result')).toContainText('先就醫');
  expect((await vitOf(page)).safety).toBeNull();
  await page.click('.vit-safety-item[data-id="chest"]');
  /* 只剩骨盆類（urine）→ 解鎖但鎖兩項 */
  await page.click('#vit-safety-submit');
  await expect(page.locator('#vit-base-age')).toBeVisible();
  await expect(page.locator('#vit-pelvic')).toContainText('先找骨盆底物理治療師');
  expect((await vitOf(page)).safety.pelvicFlag).toBe(true);
  await page.fill('#vit-base-age', '40');
  await page.fill('#vit-base-start', startForWeek(1));
  await page.click('#vit-base-save');
  await expect(page.locator('#vit-tasks')).toBeVisible();
  for (const id of ['pf', 'ss']) {
    await expect(page.locator(`.vit-task[data-id="${id}"]`)).toHaveClass(/locked/);
    await expect(page.locator(`.vit-task-check[data-id="${id}"]`)).toHaveCount(0);
    await expect(page.locator(`.vit-task-guide[data-id="${id}"]`)).toHaveCount(0);
    expect(await taskText(page, id)).toContain('先找骨盆底物理治療師');
  }
  await expect(page.locator('.vit-task-guide[data-id="aerobic"]')).toBeVisible();
  await expect(page.locator('.vit-task-check[data-id="aerobic"]')).toBeVisible();
  /* 其他兩個骨盆類項目也各自只鎖兩項 */
  for (const id of ['pelvicPain', 'tight']) {
    await hideToast(page);
    await page.click('#vit-redo-safety');
    await expect(page.locator('#vit-safety')).toBeVisible();
    await page.click(`.vit-safety-item[data-id="${id}"]`);
    await page.click('#vit-safety-submit');
    await expect(page.locator('#vit-tasks')).toBeVisible();
    expect((await vitOf(page)).safety.pelvicFlag, id).toBe(true);
    await expect(page.locator('.vit-task[data-id="pf"]')).toHaveClass(/locked/);
  }
  /* 重做：都沒有 → 全解鎖 */
  await hideToast(page);
  await page.click('#vit-redo-safety');
  await page.click('#vit-safety-pass');
  await expect(page.locator('#vit-tasks')).toBeVisible();
  expect((await vitOf(page)).safety.pelvicFlag).toBe(false);
  await expect(page.locator('#vit-pelvic')).toHaveCount(0);
  for (const id of ['pf', 'ss', 'aerobic']) {
    await expect(page.locator(`.vit-task-check[data-id="${id}"]`)).toBeVisible();
    await expect(page.locator(`.vit-task-guide[data-id="${id}"]`)).toBeVisible();
  }
  /* 重做後勾到就醫 → 重新鎖住整個模組 */
  await hideToast(page);
  await page.click('#vit-redo-safety');
  await page.click('.vit-safety-item[data-id="nitrate"]');
  await page.click('#vit-safety-submit');
  expect((await vitOf(page)).safety).toBeNull();
  await expect(page.locator('#vit-tasks')).toHaveCount(0);
});

/* ====================== STOP 3：基線與量測 ====================== */
test('QA-V3 基線：40 歲 → 180、99、126、142；33 歲 → 187、103、131、148；非法年齡不存；量測可記；沒有 IIEF-5', async ({ page }) => {
  await openApp(page, { now: NOW });
  await enableFromSettings(page);
  await page.click('#set-vit-open');
  await page.click('#vit-safety-pass');
  await expect(page.locator('#vit-base-age')).toBeVisible();
  const hrNums = async () => (await page.locator('#vit-hr .vit-hr-grid b').allInnerTexts()).map(Number);
  await page.fill('#vit-base-age', '40');
  expect(await hrNums()).toEqual([180, 99, 126, 142]);
  expect(await page.locator('#vit-hr .vit-hr-grid .k').allInnerTexts()).toEqual(['最大心率', '55%', '70%', '79%']);
  /* 手算：220−33＝187；×0.55＝102.85→103；×0.70＝130.9→131；×0.79＝147.73→148 */
  await page.fill('#vit-base-age', '33');
  expect(await hrNums()).toEqual([187, 103, 131, 148]);
  await expect(page.locator('#vit-baseline')).toContainText('220 減年齡');
  for (const bad of ['17', '100', '40.5', '', '-3']) {
    await page.fill('#vit-base-age', bad);
    await page.click('#vit-base-save');
    await expect(page.locator('#vit-base-msg'), `年齡 ${bad}`).not.toHaveText('');
    expect((await vitOf(page)).baseline, `年齡 ${bad} 不存`).toBeNull();
  }
  await page.fill('#vit-base-age', '40');
  await page.fill('#vit-base-start', '');
  await page.click('#vit-base-save');
  expect((await vitOf(page)).baseline).toBeNull();
  await page.fill('#vit-base-start', TODAY);
  await page.click('#vit-base-save');
  expect((await vitOf(page)).baseline).toEqual({ age: 40, startDate: TODAY });
  await expect(page.locator('#vit-week')).toContainText('第 0 週');
  /* 第 0 週只量現況 */
  expect(await taskIds(page)).toEqual(['measure']);
  await expect(page.locator('#vit-week')).toContainText('只量現況');
  /* 量測：EHS 1–4 有自己的話描述；記 EHS 3、2 分 5 秒、腰圍 88.5、體重 79 */
  await expect(page.locator('.vit-ehs')).toHaveCount(4);
  expect(await page.locator('.vit-ehs').evaluateAll((els) => els.map((e) => e.dataset.v))).toEqual(['1', '2', '3', '4']);
  for (const t of await page.locator('.vit-ehs span').allInnerTexts()) expect(t.trim().length).toBeGreaterThan(3);
  await hideToast(page);
  await page.click('.vit-task-check[data-id="measure"]'); // 1 次點擊帶到表單
  await page.click('.vit-ehs[data-v="3"]');
  await page.fill('#vit-ej-min', '2');
  await page.fill('#vit-ej-sec', '5');
  await page.fill('#vit-waist', '88.5');
  await page.fill('#vit-weight', '79');
  await page.click('#vit-measure-save');
  await expectToast(page, /量測 \+10 XP/);
  const m = (await vitOf(page)).measures;
  expect(m).toHaveLength(1);
  expect(m[0]).toMatchObject({ date: TODAY, ehs: 3, ejSec: 125, waistCm: 88.5, weightKg: 79 });
  await expect(page.locator('.vit-task[data-id="measure"]')).toHaveClass(/done/);
  /* 壞值不存 */
  await hideToast(page);
  await page.fill('#vit-waist', '500');
  await page.click('#vit-measure-save');
  await expect(page.locator('#vit-measure-msg')).not.toHaveText('');
  expect((await vitOf(page)).measures[0].waistCm).toBe(88.5);
  /* 復原 */
  await page.fill('#vit-waist', '87');
  await page.click('#vit-measure-save');
  await expect(page.locator('#toast')).toBeVisible();
  expect((await vitOf(page)).measures[0].waistCm).toBe(87);
  await page.click('#toast-action');
  await expect.poll(async () => (await vitOf(page)).measures[0].waistCm).toBe(88.5);
  expect(await page.locator('#s-vitality').innerText()).not.toMatch(/IIEF/i);
  await expectTouchTargets(page, '#vitality-body');
  await noHorizontalScroll(page);
});

/* ====================== STOP 4、8：週次表（驗收員從 content.py 的 plan／aero／pf12／resist 手抄） ====================== */
const W1 = { tasks: ['pf', 'aerobic', 'ss', 'measure'], label: '第 1–2 週', pf: ['每天至少 3 組', '收 5 秒、放 5 秒，每組 6 下', '收 3 秒、放 3 秒'], aerobic: ['有氧 30 分鐘', '每週 3 次', '30 分鐘快走', '0/3'], func: '小便後收緊，擠出殘尿' };
const W3 = { tasks: ['pf', 'aerobic', 'ss', 'measure'], label: '第 3–4 週', pf: ['每天 3 組', '收 5 秒、放 5 秒，每組 10 下'], pfNot: ['至少'], aerobic: ['有氧 30 分鐘', '每週 4 次', '0/4'], func: '走路時輕收約 50%' };
const W5 = { tasks: ['pf', 'aerobic', 'ss', 'measure', 'resist'], label: '第 5–8 週', pf: ['每天 3 組', '收 8 秒、放 8 秒，每組 8–12 下'], pfNot: ['至少'], aerobic: ['有氧 35–40 分鐘', '每週 4 次', '0/4'], resist: ['每週 2 天', '1–2 組', '12–15 下', '健身房 4 次／週'], resistCard: ['第 5–8 週', 'Borg 13 以下', '6–8 個動作'], func: '勃起時收縮' };
const W9 = { tasks: ['pf', 'aerobic', 'ss', 'measure', 'resist'], label: '第 9–12 週', pf: ['每天 3 組', '收 10 秒、放 10 秒，每組 10 下'], pfNot: ['至少'], aerobic: ['有氧 40 分鐘', '每週 4 次', '1 次改間歇', '0/4'], resist: ['每週 2 天', '2 組', '10–12 下', '健身房 4 次／週'], resistCard: ['第 9–12 週', '中等'], func: '想延後射精時收縮' };
const W13 = { tasks: ['pf', 'aerobic', 'ss', 'measure', 'resist'], label: '第 13–24 週', pf: ['每天至少 1 組', '維持第 9–12 週的量'], aerobic: ['有氧 40 分鐘', '每週 4 次', '1–2 次間歇', '0/4'], resist: ['每週 2 天', '2–3 組', '8–12 下', '健身房 4 次／週'], resistCard: ['第 13–24 週', '中等'], func: '想延後射精時收縮' };
const WEEK_TABLE = { 1: W1, 2: W1, 3: W3, 4: W3, 5: W5, 8: W5, 9: W9, 12: W9, 13: W13, 24: W13 };
test('QA-V4a 第 0 週：只有「量現況」，沒有骨盆底肌／有氧／停－動／阻力任務', async ({ page }) => {
  await openSeeded(page, weekState(0));
  await expect(page.locator('#vit-week')).toContainText('第 0 週');
  expect(await taskIds(page)).toEqual(['measure']);
  const head = await page.locator('#vit-week').innerText();
  for (const w of ['只量現況', '鏡子前找骨盆底肌', '碼錶']) expect(head).toContain(w);
  await expect(page.locator('.vit-task-guide')).toHaveCount(0);
  await expect(page.locator('#vit-resist')).toContainText('第 5 週開始，每週 2 天');
});
for (const [wk, E] of Object.entries(WEEK_TABLE)) {
  test(`QA-V4b 第 ${wk} 週的今日任務與 content.py 的表一致`, async ({ page }) => {
    await openSeeded(page, weekState(Number(wk)));
    await expect(page.locator('#vit-week .card-title')).toHaveText(`第 ${wk} 週`);
    await expect(page.locator('#vit-week')).toContainText(E.label);
    expect(await taskIds(page)).toEqual(E.tasks);
    const pf = await taskText(page, 'pf');
    for (const s of E.pf) expect(pf, `pf 應含「${s}」`).toContain(s);
    for (const s of E.pfNot || []) expect(pf, `pf 不應含「${s}」`).not.toContain(s);
    const ae = await taskText(page, 'aerobic');
    for (const s of E.aerobic) expect(ae, `aerobic 應含「${s}」`).toContain(s);
    const ss = await taskText(page, 'ss');
    for (const s of ['階段 1', '自己練', '2–3 次']) expect(ss).toContain(s);
    await expect(page.locator('#vit-week')).toContainText(E.func);
    if (E.resist) {
      const r = await taskText(page, 'resist');
      for (const s of E.resist) expect(r, `resist 應含「${s}」`).toContain(s);
      await expect(page.locator('.vit-task-check[data-id="resist"]')).toHaveCount(0); // 不另做、不可勾
      await expect(page.locator('.vit-task-guide[data-id="resist"]')).toHaveCount(0);
      const card = await page.locator('#vit-resist').innerText();
      for (const s of E.resistCard) expect(card, `阻力卡應含「${s}」`).toContain(s);
      expect(card).toContain('健身房 4 次／週');
    } else {
      await expect(page.locator('.vit-task[data-id="resist"]')).toHaveCount(0);
      await expect(page.locator('#vit-resist')).toContainText('第 5 週開始，每週 2 天');
    }
    await noHorizontalScroll(page);
    await expectTouchTargets(page, '#vitality-body');
  });
}
test('QA-V4c 第 25 週（表外）：沿用最後一列、不出錯', async ({ page }) => {
  await openSeeded(page, weekState(25));
  await expect(page.locator('#vit-week .card-title')).toHaveText('第 25 週');
  expect(await taskIds(page)).toEqual(W13.tasks);
  for (const s of W13.pf) expect(await taskText(page, 'pf')).toContain(s);
  for (const s of W13.aerobic) expect(await taskText(page, 'aerobic')).toContain(s);
});
test('QA-V4d 每項 1 次點擊可勾、給 XP、進既有等級；復原有效', async ({ page }) => {
  await openApp(page, { now: NOW, seed: seedState(weekState(1)) });
  await dismissCelebrations(page);
  const before = await homeXp(page);
  await page.click('#vit-home-card');
  /* 骨盆底肌：一次點擊＋1 組；第 3 組達標才給 20 */
  await page.click('.vit-task-check[data-id="pf"]');
  await expectToast(page, /骨盆底肌 第 1 組，已記錄/);
  await page.click('.vit-task-check[data-id="pf"]');
  await expectToast(page, /骨盆底肌 第 2 組，已記錄/);
  await page.click('.vit-task-check[data-id="pf"]');
  await expectToast(page, /骨盆底肌 第 3 組 \+20 XP/);
  expect((await vitOf(page)).days[TODAY].pf).toBe(3);
  await expect(page.locator('.vit-task[data-id="pf"]')).toHaveClass(/done/);
  /* 復原：回到 2 組 */
  await page.click('#toast-action');
  await expect.poll(async () => (await vitOf(page)).days[TODAY].pf).toBe(2);
  await expect(page.locator('.vit-task[data-id="pf"]')).not.toHaveClass(/done/);
  await page.click('.vit-task-check[data-id="pf"]');
  await expectToast(page, /\+20 XP/);
  await page.click('.vit-task-check[data-id="aerobic"]');
  await expectToast(page, /有氧 30 分鐘 \+30 XP/);
  expect((await vitOf(page)).days[TODAY]).toMatchObject({ aerobicMin: 30, aerobicKind: 'steady' });
  await page.click('.vit-task-check[data-id="ss"]');
  await expectToast(page, /停－動練習 \+20 XP/);
  const s = (await vitOf(page)).ss.sessions;
  expect(s).toHaveLength(1);
  expect(s[0]).toMatchObject({ date: TODAY, stage: 1, stops: 0, seconds: 0 });
  await hideToast(page);
  await gotoTab(page, 's-home');
  await dismissCelebrations(page);
  const after = await homeXp(page);
  expect(after.xp - before.xp).toBe(70); // 20＋30＋20
  await expect(page.locator('#vit-home-sum')).toHaveText('第 1 週 · 3/4 完成');
});

/* ====================== STOP 5：骨盆底肌引導（每個週次列實跑一組） ====================== */
const PF_ROWS = [
  { name: '第 1–2 週（預設 5 秒）', wk: 1, hold: 5, slow: 6, fast: 10 },
  { name: '第 1–2 週（改 3 秒）', wk: 2, hold: 3, slow: 6, fast: 10, pickHold: 3 },
  { name: '第 3–4 週', wk: 3, hold: 5, slow: 10, fast: 10 },
  { name: '第 5–8 週（下限 8 下／10 下）', wk: 5, hold: 8, slow: 8, fast: 10 },
  { name: '第 5–8 週（上限 12 下／20 下）', wk: 8, hold: 8, slow: 12, fast: 20, slowUp: 4, fastUp: 10 },
  { name: '第 9–12 週', wk: 9, hold: 10, slow: 10, fast: 10 },
  { name: '第 9–12 週（快收上限 20 下）', wk: 12, hold: 10, slow: 10, fast: 20, fastUp: 10 },
  { name: '第 13 週起', wk: 13, hold: 10, slow: 10, fast: 10 }
];
for (const R of PF_ROWS) {
  test(`QA-V5a 骨盆底肌引導 ${R.name}：收 ${R.hold} 秒／放 ${R.hold} 秒 × ${R.slow} 下，快收 ${R.fast} 下`, async ({ page }) => {
    test.setTimeout(120_000);
    await openSeeded(page, weekState(R.wk));
    await page.click('.vit-task-guide[data-id="pf"]');
    await expect(page.locator('#guide')).toBeVisible();
    const setup = await page.locator('#guide').innerText();
    for (const w of ['姿勢', '吐氣', '臀部、腹部、大腿都放鬆', '不要憋氣']) expect(setup).toContain(w);
    await expectTouchTargets(page, '#guide');
    if (R.pickHold) await page.click(`#guide [data-hold="${R.pickHold}"]`);
    for (let i = 0; i < (R.slowUp || 0); i++) await page.click('#guide [data-step="slowReps"][data-d="1"]');
    for (let i = 0; i < (R.fastUp || 0); i++) await page.click('#guide [data-step="fastReps"][data-d="1"]');
    if (R.slowUp) await expect(page.locator('#guide [data-step="slowReps"][data-d="1"]')).toBeDisabled(); // 不能超過來源上限
    if (R.fastUp) await expect(page.locator('#guide [data-step="fastReps"][data-d="1"]')).toBeDisabled();
    await expect(page.locator('#vg-plan')).toContainText(`收 ${R.hold} 秒、放 ${R.hold} 秒 × ${R.slow} 下`);
    await expect(page.locator('#vg-plan')).toContainText(`快收：${R.fast} 下`);
    const samples = await runPfSet(page, R);
    expect(samples[0].cue).toContain('吐氣');
    expect((await vitOf(page)).days[TODAY].pf).toBe(1);
    await expectToast(page, /骨盆底肌 第 1 組/);
  });
}
test('QA-V5b 骨盆底肌引導：暫停時倒數凍結；離開不記錄；做完 +1 組、達標 XP toast、復原有效', async ({ page }) => {
  test.setTimeout(120_000);
  await openSeeded(page, weekState(1, { days: { [TODAY]: { pf: 2, aerobicMin: 0, aerobicKind: null } } }));
  await page.click('.vit-task-guide[data-id="pf"]');
  await page.click('#vg-start');
  await tick(page, 2);
  const a = await snap(page);
  expect([a.phase, a.count]).toEqual(['收', '3']);
  await page.click('#vg-pause');
  await expect(page.locator('#vg-pause')).toHaveAttribute('aria-pressed', 'true');
  await tick(page, 45);
  await page.clock.fastForward(10 * 60 * 1000);
  const b = await snap(page);
  expect([b.phase, b.count, b.total, b.rep]).toEqual([a.phase, a.count, a.total, a.rep]); // 凍結
  await page.click('#vg-pause');
  await tick(page, 1);
  expect((await snap(page)).count).toBe('2');
  /* 離開：不記錄 */
  await page.click('#vg-exit');
  await expect(page.locator('#guide')).toBeHidden();
  expect((await vitOf(page)).days[TODAY].pf).toBe(2);
  /* 再跑一整組：暫停過也是 70 秒有效時間 */
  await page.click('.vit-task-guide[data-id="pf"]');
  await page.click('#vg-start');
  await tick(page, 7);
  await page.click('#vg-pause');
  await tick(page, 20);
  await page.click('#vg-pause');
  let left = 0;
  while (await snap(page)) { await page.clock.fastForward(1000); left += 1; if (left > 200) throw new Error('沒有結束'); }
  expect(left, '暫停不吃掉有效秒數：7＋63＝70').toBe(63);
  await expectToast(page, /骨盆底肌 第 3 組 \+20 XP/);
  expect((await vitOf(page)).days[TODAY].pf).toBe(3);
  await page.click('#toast-action');
  await expect.poll(async () => (await vitOf(page)).days[TODAY].pf).toBe(2);
});

/* ====================== STOP 6：有氧引導 ====================== */
/* 手抄：一般課分鐘數（aero 表）；心率 40 歲：55%＝99、64%＝115.2→115、70%＝126、79%＝142.2→142 */
const AERO_ROWS = [
  { wk: 1, min: 30, hr: '99–115', interval: false },
  { wk: 3, min: 30, hr: '99–115', interval: false },
  { wk: 5, min: 35, hr: '99–126', interval: false },
  { wk: 9, min: 40, hr: '99–126', interval: true },
  { wk: 13, min: 40, hr: '99–126', interval: true }
];
for (const R of AERO_ROWS) {
  test(`QA-V6a 有氧一般課 第 ${R.wk} 週：${R.min} 分鐘、目標心率 ${R.hr}、做完記 ${R.min} 分`, async ({ page }) => {
    await openSeeded(page, weekState(R.wk));
    await page.click('.vit-task-guide[data-id="aerobic"]');
    const setup = (await page.locator('#guide').innerText()).replace(/\s+/g, ' ');
    expect(setup).toContain(`主課 ${R.min} 分鐘`);
    expect(setup).toContain(`${R.hr} 下／分鐘`);
    expect(setup).toContain('能說話，但不能唱歌');
    expect(setup).toContain('先熱身 5–10 分鐘');
    expect(setup).toContain('緩和 5–10 分鐘');
    await expect(page.locator('#guide [data-kind="interval"]')).toHaveCount(R.interval ? 1 : 0);
    await expectTouchTargets(page, '#guide');
    await noHorizontalScroll(page);
    await page.click('#vg-start');
    const s0 = await snap(page);
    expect(s0.count).toBe(`${R.min}:00`);
    expect(s0.hr).toBe(`目標心率：${R.hr} 下／分鐘`);
    expect(s0.talk).toBe('能說話，但不能唱歌。');
    /* 倒數由時間戳換算：一次跳 10 分鐘，剛好少 10:00 */
    await page.clock.fastForward(10 * 60 * 1000);
    expect((await snap(page)).count).toBe(`${R.min - 10}:00`);
    await page.clock.fastForward((R.min - 10) * 60 * 1000 - 1000);
    expect((await snap(page)).count).toBe('0:01');
    await page.clock.fastForward(1000);
    await expect(page.locator('#guide')).toBeHidden();
    await expectToast(page, new RegExp(`有氧 ${R.min} 分鐘 \\+30 XP`));
    expect((await vitOf(page)).days[TODAY]).toMatchObject({ aerobicMin: R.min, aerobicKind: 'steady' });
  });
}
test('QA-V6b 第 5–8 週的 −／＋：只能在 35–40 分鐘之間；調到 40 實跑 40 分鐘', async ({ page }) => {
  await openSeeded(page, weekState(6));
  await page.click('.vit-task-guide[data-id="aerobic"]');
  const minus = page.locator('#guide [data-step="minutes"][data-d="-1"]');
  const plus = page.locator('#guide [data-step="minutes"][data-d="1"]');
  await expect(page.locator('#vg-minutes')).toHaveText('35');
  await expect(minus).toBeDisabled();
  for (let i = 0; i < 5; i++) await plus.click();
  await expect(page.locator('#vg-minutes')).toHaveText('40');
  await expect(plus).toBeDisabled();
  await minus.click();
  await expect(page.locator('#vg-minutes')).toHaveText('39');
  await plus.click();
  await expect(page.locator('#guide')).toContainText('主課 40 分鐘');
  await page.click('#vg-start');
  expect((await snap(page)).count).toBe('40:00');
  await page.clock.fastForward(40 * 60 * 1000 - 1000);
  expect((await snap(page)).count).toBe('0:01');
  await page.clock.fastForward(1000);
  await expect(page.locator('#guide')).toBeHidden();
  expect((await vitOf(page)).days[TODAY]).toMatchObject({ aerobicMin: 40, aerobicKind: 'steady' });
});
test('QA-V6c 間歇課實跑到底：熱身 5 分＋（較費力 4 分＋輕鬆 2 分）× 5＋緩和 5 分＝40 分；較費力段上限 142（40 歲）', async ({ page }) => {
  test.setTimeout(300_000);
  await openSeeded(page, weekState(9));
  await page.click('.vit-task-guide[data-id="aerobic"]');
  await page.click('#guide [data-kind="interval"]');
  const setup = (await page.locator('#guide').innerText()).replace(/\s+/g, ' ');
  expect(setup).toContain('熱身 5 分 →（較費力 4 分＋輕鬆 2 分）× 5 → 緩和 5 分');
  expect(setup).toContain('不超過 142 下／分鐘');
  expect(setup).toContain('說幾個字就要換氣');
  await page.click('#vg-start');
  const samples = await sampleRun(page, 2500);
  expect(samples.length, '總長 40 分鐘').toBe(2400);
  const segs = runs(samples, (s) => `${s.step}|${s.phase}`);
  const got = segs.map((r) => `${r.first.phase}:${r.secs}`);
  const want = ['熱身:300'];
  for (let i = 0; i < 5; i++) want.push('較費力:240', '輕鬆:120');
  want.push('緩和:300');
  expect(got).toEqual(want);
  const work = segs.filter((r) => r.first.phase === '較費力');
  expect(work.map((r) => r.first.rep)).toEqual([1, 2, 3, 4, 5].map((i) => `第 ${i} / 5 回`));
  for (const r of work) {
    expect(r.first.hr).toBe('目標心率：不超過 142 下／分鐘');
    expect(r.first.talk).toBe('說幾個字就要換氣。');
  }
  /* 每段都有談話測試提示；其他段的心率文字記進報告（來源沒有給熱身／輕鬆／緩和的心率） */
  for (const r of segs) expect(r.first.talk, `${r.first.phase} 的提示`).not.toBe('');
  test.info().annotations.push({ type: 'qa-observed', description: `間歇課各段心率文字：${segs.map((r) => `${r.first.phase}=「${r.first.hr}」`).join('；')}` });
  console.log(`[QA observed] 間歇課各段：${segs.map((r) => `${r.first.phase} ${r.secs}s hr=「${r.first.hr}」 talk=「${r.first.talk}」`).join(' | ')}`);
  /* 畫面上任何一段都沒有來源以外的心率數字（40 歲只可能出現 99、115、126、142） */
  for (const s of samples) for (const n of s.hr.match(/\d+/g) || []) expect(['99', '115', '126', '142']).toContain(n);
  await expect(page.locator('#guide')).toBeHidden();
  await expectToast(page, /有氧 40 分鐘 \+30 XP/);
  expect((await vitOf(page)).days[TODAY]).toMatchObject({ aerobicMin: 40, aerobicKind: 'interval' });
});
test('QA-V6d 有氧：暫停凍結；提早結束記整數分鐘；不到 1 分鐘不記', async ({ page }) => {
  await openSeeded(page, weekState(1));
  await page.click('.vit-task-guide[data-id="aerobic"]');
  await page.click('#vg-start');
  await tick(page, 20);
  await page.click('#vg-finish');
  await expect(page.locator('#guide')).toBeHidden();
  await expectToast(page, /不到 1 分鐘/);
  expect((await vitOf(page)).days[TODAY]).toBeUndefined();
  await page.click('.vit-task-guide[data-id="aerobic"]');
  await page.click('#vg-start');
  await tick(page, 100);
  await page.click('#vg-pause');
  const a = await snap(page);
  expect(a.count).toBe('28:20');
  await page.clock.fastForward(30 * 60 * 1000);
  expect((await snap(page)).count).toBe('28:20');
  await page.click('#vg-pause');
  await tick(page, 55); // 有效 155 秒 → 2 分鐘
  expect((await snap(page)).count).toBe('27:25');
  await page.click('#vg-finish');
  await expect(page.locator('#guide')).toBeHidden();
  await expectToast(page, /有氧 2 分鐘 \+30 XP/);
  expect((await vitOf(page)).days[TODAY]).toMatchObject({ aerobicMin: 2, aerobicKind: 'steady' });
  await page.click('#toast-action');
  await expect.poll(async () => (await vitOf(page)).days[TODAY]).toBeUndefined();
});

/* ====================== STOP 7：停－動引導 ====================== */
const ssSession = (id, date, stage, seconds, stops = 3) => ({ id, date, stage, stops, seconds, at: `${date}T22:00:00+09:00` });
test('QA-V7a 停－動：停 → 30 秒倒數 → 計次 → 記錄；跑到 600 秒後提示可進下一階段並標「單一研究，證據低」；沒有興奮度分數', async ({ page }) => {
  await openSeeded(page, weekState(1));
  await page.click('.vit-task-guide[data-id="ss"]');
  await expect(page.locator('#guide [data-stage]')).toHaveCount(5);
  const setup = await page.locator('#guide').innerText();
  expect(setup).not.toMatch(/興奮度|[1１]\s*[–\-~到至]\s*10\s*分/);
  expect(setup).toContain('停約 30 秒');
  expect(setup).toContain('重複 3 次，第 4 次才射精');
  await expect(page.locator('#vg-advance')).toHaveCount(0);
  await expectTouchTargets(page, '#guide');
  await noHorizontalScroll(page);
  await page.click('#vg-start');
  expect((await snap(page)).total).toBe('0:00');
  await tick(page, 5);
  await page.click('#vg-stop');
  let s = await snap(page);
  expect([s.stops, s.phase, s.count]).toEqual(['1', '停', '30']);
  await tick(page, 10);
  expect((await snap(page)).count).toBe('20');
  /* 暫停：總時間與停的倒數都凍結 */
  await page.click('#vg-pause');
  await page.clock.fastForward(5 * 60 * 1000);
  s = await snap(page);
  expect([s.total, s.count]).toEqual(['0:15', '20']);
  await page.click('#vg-pause');
  await tick(page, 20);
  s = await snap(page);
  expect([s.phase, s.count, s.total]).toEqual(['可以繼續', '0', '0:35']);
  await expect(page.locator('#vg-stop')).toHaveText('繼續');
  await page.click('#vg-stop');
  expect((await snap(page)).phase).toBe('進行中');
  await tick(page, 5);
  await page.click('#vg-stop');
  expect((await snap(page)).stops).toBe('2');
  await tick(page, 3);
  await page.click('#vg-stop'); // 提早繼續
  expect((await snap(page)).phase).toBe('進行中');
  expect(await page.locator('#guide').innerText()).not.toMatch(/興奮度/);
  await page.clock.fastForward((600 - 43) * 1000 - 1000);
  await tick(page, 1);
  expect((await snap(page)).total).toBe('10:00');
  await page.click('#vg-finish');
  await expect(page.locator('#guide')).toBeHidden();
  await expectToast(page, /停－動練習 10:00 \+20 XP/);
  const list = (await vitOf(page)).ss.sessions;
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({ date: TODAY, stage: 1, stops: 2, seconds: 600 });
  /* 再開：有提示 */
  await hideToast(page);
  await page.click('.vit-task-guide[data-id="ss"]');
  await expect(page.locator('#vg-advance')).toBeVisible();
  await expect(page.locator('#vg-advance')).toContainText('單一研究，證據低');
  await expect(page.locator('#vg-advance')).toContainText('10 分鐘');
  /* 選階段 2：存下來，提示消失（階段 2 還沒有紀錄） */
  await page.click('#guide [data-stage="2"]');
  await expect(page.locator('#guide [data-stage="2"]')).toHaveAttribute('aria-pressed', 'true');
  expect((await vitOf(page)).ss.stage).toBe(2);
  await expect(page.locator('#vg-advance')).toHaveCount(0);
  await page.click('#vg-exit');
  /* 復原：記錄可刪 */
});
for (const C of [
  { name: '599 秒 → 沒有提示', stage: 1, sessions: [ssSession('a', daysAgo(1), 1, 599)], advance: false },
  { name: '600 秒 → 有提示', stage: 1, sessions: [ssSession('a', daysAgo(1), 1, 600)], advance: true },
  { name: '最近一次才算：600 之後又一次 300 → 沒有提示', stage: 1, sessions: [ssSession('a', daysAgo(3), 1, 600), ssSession('b', daysAgo(1), 1, 300)], advance: false },
  { name: '階段 4 的 600 秒 → 有提示', stage: 4, sessions: [ssSession('a', daysAgo(1), 4, 700)], advance: true },
  { name: '階段 5 不再提示', stage: 5, sessions: [ssSession('a', daysAgo(1), 5, 900)], advance: false },
  { name: '別的階段的紀錄不算', stage: 2, sessions: [ssSession('a', daysAgo(1), 1, 900)], advance: false }
]) {
  test(`QA-V7b 停－動進階提示邊界：${C.name}`, async ({ page }) => {
    await openSeeded(page, weekState(3, { ss: { stage: C.stage, sessions: C.sessions } }));
    await page.click('.vit-task-guide[data-id="ss"]');
    await expect(page.locator(`#guide [data-stage="${C.stage}"]`)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#vg-advance')).toHaveCount(C.advance ? 1 : 0);
    if (C.advance) await expect(page.locator('#vg-advance')).toContainText('單一研究，證據低');
    expect(await page.locator('#guide').innerText()).not.toMatch(/興奮度/);
  });
}
test('QA-V7c 一次點擊勾選（0 秒紀錄）不會讓進階提示消失', async ({ page }) => {
  await openSeeded(page, weekState(3, { ss: { stage: 1, sessions: [ssSession('a', daysAgo(1), 1, 640)] } }));
  await page.click('.vit-task-check[data-id="ss"]');
  await expect(page.locator('#toast')).toBeVisible();
  const list = (await vitOf(page)).ss.sessions;
  expect(list).toHaveLength(2);
  expect(list[1]).toMatchObject({ date: TODAY, seconds: 0, stops: 0 });
  await hideToast(page);
  await page.click('.vit-task-guide[data-id="ss"]');
  await expect(page.locator('#vg-advance')).toBeVisible();
  await expect(page.locator('#vg-advance')).toContainText('單一研究，證據低');
});

/* ====================== STOP 9：小測驗（正解由驗收員對 content.py 逐題核對後手抄） ====================== */
const QUIZ = [
  { id: 'measure', answers: [1, 2, 1], texts: ['不改習慣，只量現況', '能自己決定何時射精', '每 4 週'], levels: ['合併建議', '合併建議', '合併建議'] },
  { id: 'aerobic', answers: [1, 1, 1], texts: ['能說話，但不能唱歌', '立刻停下，就醫', '只加一項'], levels: ['指引，中', '指引，中', '合併建議'] },
  { id: 'resist', answers: [1, 1, 1], texts: ['輔助項目', '降低重量', '每週 0.5–1 公斤'], levels: ['合併建議', '合併建議', '指引'] },
  { id: 'pf', answers: [1, 0, 1], texts: ['吐氣', '臀部、腹部、大腿', '先找骨盆底物理治療師'], levels: ['指引，中', '指引，中', '指引，中'] },
  { id: 'ss', answers: [1, 1, 0], texts: ['約 30 秒，等感覺退去', '練滿 2 週，且能連續撐 10 分鐘以上', '勃起穩定'], levels: ['低', '低', '中（指引）'] },
  { id: 'doctor', answers: [0, 0, 0], texts: ['3 個月以上', '先看心臟科', '骨盆底物理治療師'], levels: ['中', '中', '指引，中'] }
];
test('QA-V9 小測驗：6 章 × 3 題；都選了才能送出；答錯顯示正解與證據等級；每章第一次全對 +10 XP、重考不再給', async ({ page }) => {
  await openApp(page, { now: NOW, seed: seedState(weekState(1)) });
  await dismissCelebrations(page);
  const before = await homeXp(page);
  await page.click('#vit-home-card');
  expect(await page.locator('.vit-quiz-ch').evaluateAll((els) => els.map((e) => e.dataset.id))).toEqual(QUIZ.map((c) => c.id));
  for (const [ci, C] of QUIZ.entries()) {
    await hideToast(page);
    await page.click(`.vit-quiz-ch[data-id="${C.id}"]`);
    await expect(page.locator('.vit-quiz-q')).toHaveCount(3);
    await expect(page.locator('#vit-quiz-submit')).toBeDisabled();
    if (ci === 0) {
      /* 先全部答錯一次：顯示正解與證據等級，沒有 XP */
      for (let q = 0; q < 3; q++) {
        const n = await page.locator(`.vit-quiz-opt[data-q="${q}"]`).count();
        await page.click(`.vit-quiz-opt[data-q="${q}"][data-i="${(C.answers[q] + 1) % n}"]`);
      }
      await page.click('#vit-quiz-submit');
      await expect(page.locator('#vit-quiz-result')).toContainText('答對 0/3');
      await expectToast(page, /答對 0\/3/);
      const wrong = await page.locator('#vit-quiz-result .vit-quiz-item').allInnerTexts();
      wrong.forEach((t, q) => { expect(t).toContain('答錯'); expect(t).toContain(`正解：${C.texts[q]}`); expect(t).toContain(`證據等級：${C.levels[q]}`); });
      expect((await vitOf(page)).quiz[C.id]).toMatchObject({ correct: 0, total: 3 });
      await page.click('#vit-quiz-again');
      await expectTouchTargets(page, '#vit-quiz');
    }
    for (let q = 0; q < 3; q++) {
      await page.click(`.vit-quiz-opt[data-q="${q}"][data-i="${C.answers[q]}"]`);
      await expect(page.locator(`.vit-quiz-opt[data-q="${q}"][data-i="${C.answers[q]}"]`)).toHaveText(C.texts[q]);
    }
    await expect(page.locator('#vit-quiz-submit')).toBeEnabled();
    await page.click('#vit-quiz-submit');
    await expect(page.locator('#vit-quiz-result')).toContainText('答對 3/3');
    await expectToast(page, /小測驗全對 \+10 XP/);
    const items = await page.locator('#vit-quiz-result .vit-quiz-item').allInnerTexts();
    expect(items).toHaveLength(3);
    items.forEach((t, q) => { expect(t).toContain(`正解：${C.texts[q]}`); expect(t).toContain(`證據等級：${C.levels[q]}`); });
    await expect(page.locator('#vit-quiz-result a.vit-why')).toHaveCount(3);
    expect((await vitOf(page)).quiz[C.id]).toMatchObject({ correct: 3, total: 3 });
    await noHorizontalScroll(page);
  }
  /* 重考全對：不再給 XP */
  await hideToast(page);
  await page.click('#vit-quiz-again');
  for (let q = 0; q < 3; q++) await page.click(`.vit-quiz-opt[data-q="${q}"][data-i="${QUIZ[5].answers[q]}"]`);
  await page.click('#vit-quiz-submit');
  await expectToast(page, /答對 3\/3/);
  expect(await toastText(page)).not.toMatch(/XP/);
  await hideToast(page);
  await gotoTab(page, 's-home');
  await dismissCelebrations(page);
  expect((await homeXp(page)).xp - before.xp).toBe(60); // 6 章 × 10
});

/* ====================== STOP 10：進度圖 ====================== */
test('QA-V10 進度圖：有資料 4 張純 SVG、沒資料顯示「還沒有紀錄」；只在模組內，進度分頁沒有', async ({ page }) => {
  const start = startForWeek(2);
  const d = (n) => daysAgo(14 - n); // 開始日後第 n 天
  const measures = [
    { date: d(0), ehs: 2, ejSec: 90, waistCm: 92, weightKg: 80, at: `${d(0)}T07:00:00+09:00` },
    { date: d(8), ehs: 3, ejSec: 150, waistCm: 91, weightKg: 79, at: `${d(8)}T07:00:00+09:00` },
    { date: d(14), ehs: 3, ejSec: 185, waistCm: 90.5, weightKg: 79, at: `${d(14)}T07:00:00+09:00` }
  ];
  /* 第 1 週：骨盆底肌達標（3 組）2 天、有氧 1 次；當週有氧目標 3 次 →（2＋1）÷（7＋3）＝30% */
  const days = { [d(7)]: { pf: 3, aerobicMin: 30, aerobicKind: 'steady' }, [d(8)]: { pf: 3, aerobicMin: 0, aerobicKind: null }, [d(9)]: { pf: 2, aerobicMin: 0, aerobicKind: null } };
  await openSeeded(page, vitState({ baseline: { age: 40, startDate: start }, measures, days }));
  const charts = page.locator('#vit-charts');
  await expect(charts.locator('.vit-chart')).toHaveCount(4);
  await expect(charts.locator('svg')).toHaveCount(4);
  await expect(charts.locator('canvas, img, iframe')).toHaveCount(0);
  expect(await charts.locator('.vit-chart-head .k').allInnerTexts()).toEqual(['每週 EHS', '射精時間', '腰圍 cm', '完成率']);
  const labels = await charts.locator('svg').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  expect(labels[0]).toBe('每週 EHS：第 0 週 2、第 1 週 3、第 2 週 3');
  expect(labels[1]).toBe('射精時間：第 0 週 1:30、第 1 週 2:30、第 2 週 3:05');
  expect(labels[2]).toBe('腰圍 cm：第 0 週 92、第 1 週 91、第 2 週 90.5');
  expect(labels[3]).toBe('完成率：第 1 週 30%、第 2 週 0%');
  expect(await charts.locator('svg polyline').count()).toBe(3);
  expect(await charts.locator('svg rect.bar').count()).toBe(2);
  await noHorizontalScroll(page);
  await gotoTab(page, 's-progress');
  expect(await page.locator('#s-progress').innerHTML()).not.toMatch(/活力訓練|EHS|射精|腰圍|骨盆底|vit-chart/);
});
test('QA-V10b 進度圖沒資料：第 0 週 4 張都是「還沒有紀錄」，沒有 SVG 也不出錯', async ({ page }) => {
  await openSeeded(page, weekState(0));
  await expect(page.locator('#vit-charts .vit-chart')).toHaveCount(4);
  await expect(page.locator('#vit-charts .vit-chart-empty')).toHaveCount(4);
  await expect(page.locator('#vit-charts svg')).toHaveCount(0);
});

/* ====================== STOP 11、12：手冊連結、降敏感、產品字眼 ====================== */
const CHAPTERS = ['怎麼用這本手冊', '先看你在哪裡：正常比你想的短', '一套水壓系統，三個開關', '硬度：練心臟，就是練勃起', '有氧：每週 4 次，照表做 24 週', '阻力訓練與減重：輔助，但要做', '骨盆底肌：先找對肌肉，再練 12 週', '延長時間：分 5 個階段練控制', '降低敏感度：產品怎麼用', '其他生活因子與補充品', '什麼時候該看醫生', '總計畫：第 0–24 週'];
const PRODUCT_WORDS = /Promescent|Fortacin|賦久勁|lidocaine|prilocaine|benzocaine|苯佐卡因|噴劑|藥膏|保險套|dapoxetine|Priligy|KY Duration|麻醉|威而鋼|犀利士|PDE5|SSRI|精胺酸|人蔘/i;
async function linkAudit(page, scope) {
  const links = await page.locator(`${scope} a`).evaluateAll((els) => els.map((a) => ({ href: a.getAttribute('href'), target: a.target, rel: a.rel, text: a.textContent.trim() })));
  for (const l of links) {
    expect(l.href, l.text).toBe(HANDBOOK);
    expect(l.target).toBe('_blank');
    expect(l.rel).toContain('noopener');
    const m = /看手冊：〈(.+)〉/.exec(l.text);
    expect(m, `連結要寫章名：${l.text}`).not.toBeNull();
    expect(CHAPTERS.some((c) => c === m[1] || c.startsWith(`${m[1]}：`)), `章名對得上手冊：${m[1]}`).toBe(true);
  }
  return links;
}
test('QA-V11 每個區塊有「看手冊」連結（網址正確＋章名）；降敏感卡只有泌尿科路徑；畫面沒有市售產品字眼、沒有 IIEF', async ({ page }) => {
  await openSeeded(page, weekState(9));
  const main = await linkAudit(page, '#vitality-body');
  for (const sel of ['.vit-task[data-id="pf"]', '.vit-task[data-id="aerobic"]', '.vit-task[data-id="ss"]', '.vit-task[data-id="measure"]', '.vit-task[data-id="resist"]', '#vit-measure-form', '#vit-resist', '#vit-referral']) {
    expect(await page.locator(`${sel} a.vit-why`).count(), `${sel} 要有手冊連結`).toBeGreaterThanOrEqual(1);
  }
  const exact = main.map((l) => /〈(.+)〉/.exec(l.text)[1]).filter((n) => !CHAPTERS.includes(n));
  test.info().annotations.push({ type: 'qa-observed', description: `章名不是完整標題的連結：${JSON.stringify([...new Set(exact)])}` });
  console.log(`[QA observed] 章名不是完整 h2 標題的連結：${JSON.stringify([...new Set(exact)])}`);
  const ref = await page.locator('#vit-referral').innerText();
  expect(ref).toContain('泌尿科');
  expect(ref).not.toMatch(PRODUCT_WORDS);
  expect(await page.locator('#s-vitality').innerText()).not.toMatch(PRODUCT_WORDS);
  expect(await page.locator('#s-vitality').innerText()).not.toMatch(/IIEF/i);
  await expect(page.locator('#vit-disclaimer')).toContainText('不是醫療建議');
  for (const id of ['pf', 'aerobic', 'ss']) {
    await page.click(`.vit-task-guide[data-id="${id}"]`);
    await expect(page.locator('#guide')).toBeVisible();
    const links = await linkAudit(page, '#guide');
    expect(links.length, `${id} 引導要有手冊連結`).toBeGreaterThanOrEqual(1);
    expect(await page.locator('#guide').innerText()).not.toMatch(PRODUCT_WORDS);
    await page.click('#vg-exit');
  }
  /* 安全檢查畫面也有 */
  await page.click('#vit-redo-safety');
  expect((await linkAudit(page, '#vit-safety')).length).toBe(1);
});
test('QA-V12 檔案掃描：資料檔與 UI 檔沒有市售產品名稱／用法、沒有 IIEF 題目、沒有 AI 端點或金鑰；手冊網址只有一個', async () => {
  const files = ['data/vitality.json', 'js/ui/vitality.js', 'js/ui/vitality-guide.js', 'js/game/vitality.js'];
  for (const f of files) {
    const text = readRepo(f);
    expect(text.match(PRODUCT_WORDS), `${f} 產品字眼`).toBeNull();
    expect(text.match(/api\.anthropic|openai|generativelanguage|workers\.ai|sk-[A-Za-z0-9]{8,}|api[_-]?key|Authorization|fetch\(|XMLHttpRequest|WebSocket|sendBeacon/i), `${f} 連線／金鑰`).toBeNull();
    const urls = [...text.matchAll(/https?:\/\/[^\s"'`)<>]+/g)].map((m) => m[0]).filter((u) => !u.startsWith('http://www.w3.org/'));
    expect(urls.filter((u) => u !== HANDBOOK), `${f} 其他網址`).toEqual([]);
  }
  const data = JSON.parse(readRepo('data/vitality.json'));
  expect(data.handbookUrl).toBe(HANDBOOK);
  const strings = [];
  (function walk(v, k) { if (typeof v === 'string') { if (k !== 'src' && !/Src$/.test(k || '') && k !== '_notes') strings.push(v); } else if (v && typeof v === 'object') for (const [kk, vv] of Object.entries(v)) walk(vv, kk); })(data, '');
  expect(strings.filter((s) => /IIEF/i.test(s)), '使用者看得到的字串沒有 IIEF').toEqual([]);
  /* 手冊 TERMS：不用的詞 */
  const BAD_TERMS = ['堅挺度', '持久時間', '靈敏度', '恥骨尾骨肌', '陽痿', '不舉', '勃起功能障礙', '快槍俠', '早發性射精', '停動法', '停止開始法', '最高心率'];
  for (const f of files) for (const w of BAD_TERMS) expect(readRepo(f).includes(w), `${f} 用了手冊 TERMS 不用的詞「${w}」`).toBe(false);
  /* 診斷語氣 */
  expect(strings.filter((s) => /確診|你有.{0,6}(病|症)|診斷為|罹患|你是早洩|你得了/.test(s))).toEqual([]);
  /* sw.js 預快取 */
  const { assets, cache } = swAssets();
  for (const a of ['./data/vitality.json', './js/game/vitality.js', './js/ui/vitality.js', './js/ui/vitality-guide.js']) expect(assets).toContain(a);
  expect(Number(/v(\d+)$/.exec(cache)[1])).toBeGreaterThanOrEqual(43);
});

/* ====================== STOP 13：資料 ====================== */
const STATE_FIXTURES = ['v1-minimal.json', 'v2-real.json', 'v2-missing-fields.json', 'v2-wrong-types.json', 'empty-arrays.json', 'v3.json', 'v3-reverted-to-v2.json', 'v3-checkin.json', 'v3-checkin-reverted-to-v2.json', 'v3-bad-sleep.json', 'v3-phase1.json', 'v3-v2a.json', 'v3-v2a-reverted-to-v2.json', 'v3-v2a-bad-fields.json', 'v4-no-nutrition.json', 'v4-entries.json', 'v4-entries-bad.json', 'v4-entries-wrong-type.json', 'v4-vitality.json', 'v4-vitality-bad.json', 'corrupt-state.txt'];
for (const f of STATE_FIXTURES) {
  test(`QA-V13a fixture ${f}：開啟不白屏、沒有未捕捉錯誤；開啟模組後畫面可用`, async ({ page, guard }) => {
    guard.allowConsoleErrors = true; // 壞資料的修復訊息會印 console；pageerror 仍然擋
    await openApp(page, { now: '2026-12-16T08:30:00+09:00', seed: seedState(readFixture(f)) });
    await dismissCelebrations(page);
    await expect(page.locator('#s-home')).toHaveClass(/active/);
    expect((await page.locator('#home-body').innerText()).trim().length).toBeGreaterThan(20);
    const expectCard = f === 'v4-vitality.json';
    await expect(page.locator('#vit-home-card')).toHaveCount(expectCard ? 1 : 0);
    await gotoTab(page, 's-settings');
    if (!expectCard) await page.click('#set-vit-enable');
    await expect(page.locator('#set-vit-enable')).toHaveAttribute('aria-pressed', 'true');
    await page.click('#set-vit-open');
    await expect(page.locator('#s-vitality')).toHaveClass(/active/);
    expect((await page.locator('#vitality-body').innerText()).trim().length).toBeGreaterThan(10);
    if (expectCard) { await expect(page.locator('#vit-tasks')).toBeVisible(); await expect(page.locator('#vit-charts svg')).toHaveCount(4); expect(await taskIds(page)).not.toContain('ss'); } // fixture 的 showSs 是 false
    else await expect(page.locator('#vit-safety')).toBeVisible();
    /* 探索分頁不在這裡走：它每次隨機抽題，抽到「神宮外苑溜冰」時 375px 會橫向溢出、分頁列點不到（既有問題，與本次無關，見報告） */
    for (const tab of ['s-progress', 's-gym', 's-stretch', 's-home']) await gotoTab(page, tab);
  });
}
test('QA-V13b v4-vitality-bad.json：壞資料不白屏；重做安全檢查與基線後主畫面、進度圖、引導都能用', async ({ page, guard }) => {
  guard.allowConsoleErrors = true;
  const raw = readFixture('v4-vitality-bad.json');
  await openApp(page, { now: '2026-12-16T08:30:00+09:00', seed: seedState(raw) });
  expect(await page.evaluate(() => localStorage.getItem('daily-ten-state'))).toBe(raw); // 開 App 不寫入（關掉升級卡才會寫 seen，那是既有行為）
  await dismissCelebrations(page);
  await expect(page.locator('#vit-home-card')).toHaveCount(0); // enabled: "yes" 不算開
  await gotoTab(page, 's-settings');
  await page.click('#set-vit-enable');
  await page.click('#set-vit-open');
  await expect(page.locator('#vit-safety')).toBeVisible(); // passedAt: "yesterday" → 重做
  await page.click('#vit-safety-pass');
  await expect(page.locator('#vit-base-age')).toBeVisible(); // age 17 → 重填
  await expect(page.locator('#vit-base-age')).toHaveValue('');
  await page.fill('#vit-base-age', '40');
  await page.fill('#vit-base-start', '2026-12-01');
  await page.click('#vit-base-save');
  await expect(page.locator('#vit-tasks')).toBeVisible();
  await expect(page.locator('#vit-charts .vit-chart')).toHaveCount(4);
  const text = await page.locator('#s-vitality').innerText();
  expect(text).not.toMatch(/NaN|undefined|null|Infinity/);
  for (const id of ['pf', 'aerobic']) {
    await page.click(`.vit-task-guide[data-id="${id}"]`);
    await expect(page.locator('#vg-start')).toBeVisible();
    expect(await page.locator('#guide').innerText()).not.toMatch(/NaN|undefined|null|Infinity/);
    await page.click('#vg-exit');
  }
  await gotoTab(page, 's-home');
  await dismissCelebrations(page);
  await expect(page.locator('#vit-home-card')).toBeVisible();
  expect(await page.locator('#home-body').innerText()).not.toMatch(/NaN|undefined/);
});
test('QA-V13c 備份下載 → 清空 → 匯入 → 重開：vitality 逐欄一致', async ({ page }) => {
  const raw = readFixture('v4-vitality.json');
  const want = JSON.parse(raw).v4.vitality;
  await openApp(page, { now: '2026-12-16T08:30:00+09:00', seed: seedState(raw) });
  await dismissCelebrations(page);
  await gotoTab(page, 's-settings');
  const dl = await clickAndDownload(page, '#bk-download');
  expect(JSON.parse(dl.text).v4.vitality).toEqual(want);
  await page.click('#cfg-wipe');
  await page.clock.runFor(1500);
  await page.click('#cfg-wipe');
  await page.reload(); await waitReady(page);
  const wiped = await storedState(page);
  expect(wiped === null || !wiped.v4 || !wiped.v4.vitality || wiped.v4.vitality.enabled !== true).toBe(true);
  await expect(page.locator('#vit-home-card')).toHaveCount(0);
  await gotoTab(page, 's-settings');
  await page.fill('#exp-area', dl.text);
  await page.click('#imp-btn');
  await expect(page.locator('#imp-preview')).toBeVisible();
  await confirmImportTwice(page);
  await page.reload(); await waitReady(page);
  await dismissCelebrations(page);
  expect((await storedState(page)).v4.vitality).toEqual(want);
  await expect(page.locator('#vit-home-card')).toBeVisible();
  await page.click('#vit-home-card');
  await expect(page.locator('#vit-week .card-title')).toHaveText('第 2 週'); // 開始日 12-01，今天 12-16
  expect(await taskIds(page)).toEqual(['pf', 'aerobic', 'measure']);
});

/* ====================== STOP 14：既有行為不變 ====================== */
function gymSession(label, date) {
  const exs = GYM.templates[GYM.sequence.indexOf(label) % 2 === 1 ? 'lower' : 'upper'];
  return { id: `qa-${date}`, date, label, startedAt: `${date}T07:00:00+09:00`, finishedAt: `${date}T08:00:00+09:00`, exercises: exs.map((e) => ({ id: e.id, name: e.name, kind: e.kind, sets: [{ weight: 40, reps: 8, done: true }] })) };
}
/* 有健身房＋伸展＋探索紀錄的 state（今天健身房＋伸展都完成＝Perfect Day）；不含 vitality */
function richState() {
  const st = JSON.parse(readFixture('v4-no-nutrition.json'));
  const days = ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
  st.v4.stretch.log = [...st.v4.stretch.log, ...days.map((d) => ({ date: d, variant: 'full', at: `${d}T07:30:00+09:00`, seconds: 900 }))];
  st.v4.gym.sessions = ['2026-12-01', '2026-12-03', '2026-12-05'].map((d, i) => gymSession(GYM.sequence[i], d));
  st.v4.explore.log = [{ date: '2026-12-02', taskId: 'dj-two-track-mix', title: '用手機接兩首歌', category: '音樂', interest: 4, note: '', at: '2026-12-02T20:00:00+09:00' }];
  return st;
}
/* 手算 vitality XP：開始日 11-21；11-28 起第 1 週（每天 3 組）。8 天 ×（骨盆底肌 20＋有氧 30）＝400；停－動 1 天 20；量測 2 個訓練週 20；小測驗 1 章全對 10 → 450 */
function richVitality(enabled) {
  const days = {};
  for (const d of ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']) days[d] = { pf: 3, aerobicMin: 30, aerobicKind: 'steady' };
  return { enabled, showOnHome: true, showSs: true, safety: { passedAt: '2026-11-20T07:00:00+09:00', pelvicFlag: false }, baseline: { age: 40, startDate: '2026-11-21' },
    measures: [{ date: '2026-11-21', ehs: 3, ejSec: 120, waistCm: 90, weightKg: 80, at: '2026-11-21T07:15:00+09:00' }, { date: '2026-11-29', ehs: 3, ejSec: 150, waistCm: 89, weightKg: null, at: '2026-11-29T07:15:00+09:00' }],
    days, ss: { stage: 1, sessions: [{ id: 'ss-a-0', date: '2026-12-04', stage: 1, stops: 3, seconds: 480, at: '2026-12-04T22:00:00+09:00' }] }, quiz: { pf: { correct: 3, total: 3, at: '2026-12-01T12:00:00+09:00' } } };
}
async function readExisting(browser, raw) {
  const context = await browser.newContext(contextOptions());
  const w = watchContext(context);
  const page = await context.newPage();
  await openApp(page, { now: NOW, seed: seedState(raw) });
  for (let i = 0; i < 8; i++) { await hideToast(page); await dismissCelebrations(page); }
  const out = await page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const all = (s) => [...document.querySelectorAll(s)];
    return {
      streak: q('#h-streak').textContent,
      streakTitle: q('#h-streak-btn').title,
      hero: q('#hero-t').textContent,
      habits: all('#home-body .habit').map((h) => `${h.className}|${h.querySelector('.name').textContent}|${h.querySelector('.meta').textContent}`),
      legend: all('#home-body .legend .val').map((v) => v.textContent),
      rings: all('#home-body .rings svg circle.bar').map((c) => `${c.getAttribute('class')}:${c.getAttribute('stroke-dashoffset')}`),
      week: q('#home-body .week').innerHTML
    };
  });
  out.xp = await homeXp(page);
  await gotoTab(page, 's-progress');
  Object.assign(out, await page.evaluate(() => {
    const all = (s) => [...document.querySelectorAll(s)];
    return {
      badges: all('#progress-body .badge').map((b) => `${b.classList.contains('locked') ? 'locked' : 'unlocked'}|${b.querySelector('.n').textContent}|${b.querySelector('.d').textContent}|${b.querySelector('.p i') ? b.querySelector('.p i').getAttribute('style') : ''}`),
      badgeHead: all('#progress-body .card-title').map((t) => t.textContent).find((t) => t.startsWith('成就'))
    };
  }));
  assertWatchClean(w, 'STOP 14');
  await context.close();
  return out;
}
base('QA-V14a 同一份 state，有無 vitality 資料：連續天數、三環、Perfect Day、每週條、成就清單逐項相同；只有 XP／等級多出 vitality 的份', async ({ browser }) => {
  base.setTimeout(120_000);
  const A = richState();
  const B = richState(); B.v4.vitality = richVitality(true);
  const C = richState(); C.v4.vitality = richVitality(false);
  const a = await readExisting(browser, JSON.stringify(A));
  const b = await readExisting(browser, JSON.stringify(B));
  const c = await readExisting(browser, JSON.stringify(C));
  /* 基準本身要有內容（避免空對空的假相同） */
  expect(Number(a.streak)).toBe(8);
  expect(a.hero).toContain('Perfect Day');
  expect(a.legend).toEqual(['3/4', '6/7', '1/1']);
  expect(a.badges.filter((x) => x.startsWith('unlocked')).length).toBeGreaterThan(3);
  const { xp: ax, ...aRest } = a; const { xp: bx, ...bRest } = b; const { xp: cx, ...cRest } = c;
  expect(bRest, '開啟＋有 vitality 紀錄').toEqual(aRest);
  expect(cRest, '關閉但有 vitality 紀錄').toEqual(aRest);
  expect(cx, '關閉時 XP 與等級完全相同').toEqual(ax);
  expect(bx.xp - ax.xp, 'XP 只多出 vitality 的 450').toBe(450);
  console.log(`[QA observed] STOP14 A=${JSON.stringify(ax)} B=${JSON.stringify(bx)} C=${JSON.stringify(cx)} streak=${a.streak} legend=${a.legend} unlocked=${a.badges.filter((x) => x.startsWith('unlocked')).map((x) => x.split('|')[1]).join('、')}`);
  /* 等級成就不看 vitality：B 的等級比 A 高，但成就清單相同（上面已比）；這裡確認測試真的跨過「等級 5」 */
  expect(ax.lv).toBeLessThan(5);
  expect(bx.lv).toBeGreaterThanOrEqual(5);
  expect(a.badges.find((x) => x.includes('|等級 5|'))).toMatch(/^locked/);
  expect(b.badges.find((x) => x.includes('|等級 5|'))).toMatch(/^locked/);
});
base('QA-V14b 離線：SW 快取後斷網重開，模組畫面與三個引導可開', async ({ browser, baseURL }) => {
  base.setTimeout(120_000);
  const context = await browser.newContext(contextOptions({ serviceWorkers: 'allow' }));
  const w = watchContext(context);
  const page = await context.newPage();
  await installClock(page, NOW);
  await page.addInitScript(([k, v]) => { try { if (sessionStorage.getItem('__qa_seeded') !== '1') { localStorage.setItem(k, v); sessionStorage.setItem('__qa_seeded', '1'); } } catch { /* 沒有 storage */ } }, ['daily-ten-state', weekState(9)]);
  await page.goto(`${baseURL}/index.html`);
  await waitReady(page);
  const cacheName = swCacheOf(readRepo('sw.js'));
  /* 等 SW 裝好並接管。waitForFunction 不等 async 函式的回傳值（Promise 一律當成 true），所以用 expect.poll。 */
  await expect.poll(() => page.evaluate(async (name) => {
    const keys = await caches.keys();
    if (!keys.includes(name)) return false;
    const c = await caches.open(name);
    return (await c.keys()).length > 30 && !!navigator.serviceWorker.controller;
  }, cacheName), { timeout: 20_000 }).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 20_000 });
  await dismissCelebrations(page);
  await page.click('#vit-home-card');
  await expect(page.locator('#vit-tasks')).toBeVisible();
  expect(await taskIds(page)).toEqual(['pf', 'aerobic', 'ss', 'measure', 'resist']);
  await expect(page.locator('#vit-quiz .vit-quiz-ch')).toHaveCount(6);
  for (const id of ['pf', 'aerobic', 'ss']) {
    await page.click(`.vit-task-guide[data-id="${id}"]`);
    await expect(page.locator('#vg-start')).toBeVisible();
    await page.click('#vg-start');
    await tick(page, 3);
    expect(await snap(page)).not.toBeNull();
    await page.click('#vg-exit');
    await expect(page.locator('#guide')).toBeHidden();
  }
  /* 離線記錄也能存 */
  await page.click('.vit-task-check[data-id="aerobic"]');
  await expect(page.locator('#toast')).toBeVisible();
  expect((await storedState(page)).v4.vitality.days[TODAY].aerobicMin).toBe(40);
  await context.setOffline(false);
  w.allowConsoleErrors = true;
  assertWatchClean(w, '離線');
  await context.close();
});

/* ====================== 減少動態、動畫屬性、375px、觸控 ====================== */
const animatedProps = (page) => page.evaluate(() => {
  const skip = new Set(['offset', 'easing', 'composite', 'computedOffset']);
  const props = new Set();
  for (const a of document.getAnimations()) for (const k of (a.effect && a.effect.getKeyframes ? a.effect.getKeyframes() : [])) for (const p of Object.keys(k)) if (!skip.has(p)) props.add(p);
  return [...props].sort();
});
const circleStyle = (page) => page.evaluate(() => { const c = document.getElementById('vg-circle'); const s = getComputedStyle(c); return { transform: s.transform, animationName: s.animationName, transitionProperty: s.transitionProperty, transitionDuration: s.transitionDuration }; });
test('QA-V15a 一般動態：引導的動畫只動 transform／opacity', async ({ page }) => {
  await openSeeded(page, weekState(1));
  await page.click('.vit-task-guide[data-id="pf"]');
  await page.click('#vg-start');
  const seen = new Set();
  for (let i = 0; i < 70; i++) {
    for (const p of await animatedProps(page)) seen.add(p);
    if (i === 1) { const s = await circleStyle(page); expect(s.transitionProperty).toBe('transform'); expect(s.transitionDuration).toBe('5s'); }
    if (i === 62) { const s = await circleStyle(page); expect(s.animationName).toBe('vg-pulse'); }
    if (!(await snap(page))) break;
    await page.clock.fastForward(1000);
  }
  console.log(`[QA observed] 骨盆底肌引導動到的屬性：${[...seen].join(', ')}`);
  for (const p of seen) expect(['transform', 'opacity']).toContain(p);
});
test('QA-V15b prefers-reduced-motion：三個引導可用、沒有 transform 動畫；骨盆底肌仍可做完一組', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSeeded(page, weekState(1));
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  await page.click('.vit-task-guide[data-id="pf"]');
  await page.click('#vg-start');
  const seen = new Set();
  let n = 0;
  while (await snap(page)) {
    for (const p of await animatedProps(page)) seen.add(p);
    const s = await circleStyle(page);
    expect(s.transform, `第 ${n} 秒圓圈不位移／縮放`).toBe('none');
    expect(s.animationName).toBe('none');
    await page.clock.fastForward(1000);
    n += 1;
    if (n > 200) throw new Error('沒有結束');
  }
  expect(n).toBe(70);
  expect([...seen].filter((p) => p !== 'opacity'), '減少動態下不可有 opacity 以外的動畫').toEqual([]);
  expect((await vitOf(page)).days[TODAY].pf).toBe(1);
  await hideToast(page);
  /* 有氧 */
  await page.click('.vit-task-guide[data-id="aerobic"]');
  await page.click('#vg-start');
  await tick(page, 65);
  expect((await snap(page)).count).toBe('28:55');
  expect((await animatedProps(page)).filter((p) => p !== 'opacity')).toEqual([]);
  await page.click('#vg-finish');
  await expectToast(page, /有氧 1 分鐘/);
  await hideToast(page);
  /* 停－動 */
  await page.click('.vit-task-guide[data-id="ss"]');
  await page.click('#vg-start');
  await tick(page, 4);
  await page.click('#vg-stop');
  expect((await snap(page)).count).toBe('30');
  expect((await animatedProps(page)).filter((p) => p !== 'opacity')).toEqual([]);
  await tick(page, 30);
  expect((await snap(page)).phase).toBe('可以繼續');
  await page.click('#vg-finish');
  await expect(page.locator('#guide')).toBeHidden();
  expect((await vitOf(page)).ss.sessions[0]).toMatchObject({ stops: 1, seconds: 34 });
});
test('QA-V15c 375px：模組各畫面與三個引導（設定頁、進行中）不橫向捲動、可點元素 ≥44px', async ({ page }) => {
  await openSeeded(page, weekState(9, { measures: [{ date: daysAgo(3), ehs: 3, ejSec: 100, waistCm: 90, weightKg: 80, at: `${daysAgo(3)}T07:00:00+09:00` }] }));
  await noHorizontalScroll(page);
  await expectTouchTargets(page, '#s-vitality');
  await page.click('.vit-quiz-ch[data-id="ss"]');
  await expectTouchTargets(page, '#vit-quiz');
  await noHorizontalScroll(page);
  const guideNoOverflow = async (label) => {
    const w = await page.evaluate(() => { const g = document.getElementById('guide'); return [g.scrollWidth, g.clientWidth]; });
    expect(w[0], `${label} 引導不可橫向捲動`).toBeLessThanOrEqual(w[1]);
    await noHorizontalScroll(page);
    await expectTouchTargets(page, '#guide');
  };
  for (const id of ['pf', 'aerobic', 'ss']) {
    await page.click(`.vit-task-guide[data-id="${id}"]`);
    await guideNoOverflow(`${id} 開始前`);
    if (id === 'aerobic') { await page.click('#guide [data-kind="interval"]'); await guideNoOverflow('間歇 開始前'); }
    await page.click('#vg-start');
    await tick(page, 2);
    if (id === 'ss') { await page.click('#vg-stop'); await tick(page, 1); }
    await guideNoOverflow(`${id} 進行中`);
    await page.click('#vg-exit');
  }
});

/* ====================== 做事方沒實跑的其他畫面 ====================== */
test('QA-V16a notStarted：開始日在未來 → 顯示「還沒到開始日」、沒有任務；今日卡文字正確', async ({ page }) => {
  await openApp(page, { now: NOW, seed: seedState(vitState({ baseline: { age: 40, startDate: '2026-12-08' } })) });
  await dismissCelebrations(page);
  await expect(page.locator('#vit-home-sum')).toHaveText('還沒到開始日');
  await page.click('#vit-home-card');
  await expect(page.locator('#vit-wait')).toContainText('還有 3 天');
  await expect(page.locator('#vit-wait')).toContainText('2026-12-08');
  await expect(page.locator('#vit-tasks')).toHaveCount(0);
  await expect(page.locator('#vit-redo-safety')).toBeVisible();
  await expectTouchTargets(page, '#vitality-body');
});
const meas = (date, ehs, ejSec) => ({ date, ehs, ejSec, waistCm: null, weightKg: null, at: `${date}T07:00:00+09:00` });
for (const C of [
  { name: '第 12 週 EHS 平均 2.5（<3）→ 有 EHS 提示', wk: 12, measures: [meas(daysAgo(1), 2, null), meas(daysAgo(0), 3, null)], want: ['EHS 平均仍低於 3'], not: ['1 分鐘內'] },
  { name: '第 12 週 EHS 平均剛好 3 → 沒有提示', wk: 12, measures: [meas(daysAgo(1), 3, null), meas(daysAgo(0), 3, null)], want: null },
  { name: '第 12 週每筆都 ≤60 秒 → 有射精時間提示', wk: 12, measures: [meas(daysAgo(1), 4, 60), meas(daysAgo(0), 4, 45)], want: ['1 分鐘內射精'], not: ['EHS 平均'] },
  { name: '第 12 週有一筆 61 秒 → 沒有提示', wk: 12, measures: [meas(daysAgo(1), 4, 61), meas(daysAgo(0), 4, 45)], want: null },
  { name: '第 11 週 EHS 1 → 還沒到第 12 週，沒有提示', wk: 11, measures: [meas(daysAgo(0), 1, 20)], want: null },
  { name: '第 14 週、只有第 13 週的低分 → 仍提示（取最近一個有紀錄的週）', wk: 14, measures: [meas(daysAgo(9), 2, null)], want: ['EHS 平均仍低於 3'] }
]) {
  test(`QA-V16b 第 12 週後提示卡：${C.name}`, async ({ page }) => {
    /* 今天＝該訓練週的第 4 天（開始日再往前 3 天），所以「昨天、今天」兩筆在同一個訓練週 */
    await openSeeded(page, vitState({ baseline: { age: 40, startDate: daysAgo(C.wk * 7 + 3) }, measures: C.measures }));
    await expect(page.locator('#vit-week .card-title')).toHaveText(`第 ${C.wk} 週`);
    if (!C.want) { await expect(page.locator('#vit-advice')).toHaveCount(0); return; }
    const t = await page.locator('#vit-advice').innerText();
    for (const w of C.want) expect(t).toContain(w);
    for (const w of C.not || []) expect(t).not.toContain(w);
    expect(t).toContain('泌尿科');
    expect(t).not.toMatch(/確診|診斷|你有.{0,6}(病|症)|早洩|勃起功能障礙/);
    expect(t).not.toMatch(PRODUCT_WORDS);
  });
}
test('QA-V16c 遊戲日邊界：03:59 的紀錄算前一天、04:01 算當天', async ({ page }) => {
  await openApp(page, { now: '2026-12-06T03:59:00+09:00', seed: seedState(weekState(1)) });
  await dismissCelebrations(page);
  await page.click('#vit-home-card');
  await page.click('.vit-task-check[data-id="aerobic"]');
  await expect(page.locator('#toast')).toBeVisible();
  expect(Object.keys((await vitOf(page)).days)).toEqual(['2026-12-05']);
  await page.clock.fastForward(2 * 60 * 1000); // 04:01
  await hideToast(page);
  await gotoTab(page, 's-home');
  await dismissCelebrations(page);
  await page.click('#vit-home-card');
  await expect(page.locator('.vit-task[data-id="aerobic"]')).not.toHaveClass(/done/);
  await page.click('.vit-task-check[data-id="aerobic"]');
  await expect(page.locator('#toast')).toBeVisible();
  expect(Object.keys((await vitOf(page)).days).sort()).toEqual(['2026-12-05', '2026-12-06']);
});
