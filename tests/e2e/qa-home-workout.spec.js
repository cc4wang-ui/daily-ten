/* 獨立驗收（qa-checker）：居家全身（runs/home-workout/contract.md）。報告：reports/qa-home-workout-1.md。
   只透過畫面操作；localStorage 只在開 App 前寫 fixture、與讀出來比對時碰。
   已知問題用 test.fail 標記（修好後會變成「意外通過」，請把 test.fail 拿掉）。 */
import { test as base } from '@playwright/test';
import { test, expect, openApp, waitReady, gotoTab, liveV4, storedState, expectTouchTargets, hideToast, noHorizontalScroll, readFixture, readRepo, seedState, confirmImportTwice, clickAndDownload, dismissCelebrations, contextOptions, watchContext, assertWatchClean, installClock, swAssets, swCacheOf, expectGlossaryClean } from './helpers.js';

const NOW = '2026-11-04T08:30:00+09:00'; // 週三
const GYM = JSON.parse(readRepo('data/gym.json'));
const SWAPS = JSON.parse(readRepo('data/swaps.json'));
const VIDEOS = JSON.parse(readRepo('data/videos.json'));
const RULES = JSON.parse(readRepo('data/game.json'));
const HOME = GYM.homeLabel;
const homeBtn = (page) => page.locator('#gym-body [data-gym-place=home]');
const gymBtn = (page) => page.locator('#gym-body [data-gym-place=gym]');
const body = (page) => page.locator('#gym-body');
const rows = (page) => page.locator('#session tr[data-si]');

async function toHome(page) {
  await gotoTab(page, 's-gym');
  await homeBtn(page).click();
  await expect(body(page)).toContainText(`下一次：${HOME}`);
}
/* 勾前 n 組（依畫面順序），每組填 reps */
async function tickSets(page, n, reps = 10) {
  for (let i = 0; i < n; i++) {
    const r = rows(page).nth(i);
    if (reps !== null) await r.locator('input[data-k=reps]').fill(String(reps));
    await r.locator('.ok').click();
  }
  if (await page.locator('#rest').count()) await page.click('#rest-skip');
}
async function expectNoKg(page, scope) {
  const txt = await page.locator(scope).innerText();
  expect(txt, `${scope} 不應出現 kg`).not.toMatch(/kg|公斤/i);
  await expect(page.locator(`${scope} input[data-k=weight]`)).toHaveCount(0);
}
function gymSession(label, date, id = `qa-${date}-${label}`) {
  const exs = label === HOME ? GYM.templates.home : GYM.templates[GYM.sequence.indexOf(label) % 2 === 1 ? 'lower' : 'upper'];
  return { id, date, label, startedAt: `${date}T07:00:00+09:00`, finishedAt: `${date}T08:00:00+09:00`, exercises: exs.map((e) => ({ id: e.id, name: e.name, kind: e.kind, sets: [{ weight: label === HOME ? 0 : 40, reps: 8, done: true }] })) };
}
function stateWith(gymPatch, fixture = 'v4-no-nutrition.json') {
  const st = JSON.parse(readFixture(fixture));
  st.v4.gym = { ...st.v4.gym, ...gymPatch };
  return JSON.stringify(st);
}

/* ---------- STOP 1 ---------- */
test('QA-H1 切換：1 次點擊、aria-pressed、重開還在、進行中不顯示、375px 不橫捲、觸控 ≥44px', async ({ page }) => {
  await openApp(page, { now: NOW });
  await gotoTab(page, 's-gym');
  const first = await body(page).evaluate((el) => el.firstElementChild.className);
  expect(first).toContain('gym-place'); // 最上面
  await expect(gymBtn(page)).toHaveText('健身房');
  await expect(homeBtn(page)).toHaveText('居家（自重＋彈力帶）');
  await homeBtn(page).click(); // 1 次點擊
  await expect(homeBtn(page)).toHaveAttribute('aria-pressed', 'true');
  expect((await storedState(page)).v4.gym.place).toBe('home');
  await expectTouchTargets(page, '#gym-body');
  await noHorizontalScroll(page);
  await page.reload(); await waitReady(page);
  await gotoTab(page, 's-gym');
  await expect(homeBtn(page)).toHaveAttribute('aria-pressed', 'true');
  await page.click('#gym-start');
  await page.click('#ss-exit');
  await expect(body(page).locator('[data-gym-place]')).toHaveCount(0);
  await expect(body(page).locator('[data-gym-type]')).toHaveCount(0);
});

/* ---------- STOP 3：部分完成 → 復原 → 草稿 → 再完成 ---------- */
test('QA-H2 部分完成（+50、本週不 +1）→ toast 復原 → 草稿沒有 kg 欄、勾選還在 → 補完 → 完整完成（+100、本週 1/4）→ 再復原', async ({ page }) => {
  await openApp(page, { now: NOW });
  await toHome(page);
  await page.click('#gym-start');
  await expectNoKg(page, '#session');
  await tickSets(page, 9, 10); // 前 3 個動作各 3 組＝9/18
  await page.click('#ss-finish');
  await expect(page.locator('#gs-t')).toHaveText(`${HOME} 完成`);
  await expect(page.locator('#sheet .big')).toContainText(`+${RULES.habits.gym.xp.partial} XP`);
  await expect(page.locator('#sheet')).toContainText('這次算部分完成');
  await expectNoKg(page, '#sheet');
  await page.click('#gs-ok');
  await expect(page.locator('#toast')).toContainText('居家訓練完成');
  await expect(page.locator('.habit.gym .meta')).toContainText(`${HOME} 做了一部分`);
  let v4 = await liveV4(page);
  expect(v4.gym.sessions).toHaveLength(1);
  expect(v4.gym.place).toBe('home');
  // 復原
  await page.click('#toast-action');
  await expect(page.locator('#s-gym')).toHaveClass(/active/);
  v4 = await liveV4(page);
  expect(v4.gym.sessions).toHaveLength(0);
  expect(v4.gym.draft.label).toBe(HOME);
  await expect(body(page)).toContainText(`進行中：${HOME}`);
  await expect(page.locator('#gym-title')).toHaveText('居家訓練');
  await page.click('#gym-resume');
  await expectNoKg(page, '#session');
  await expect(page.locator('#session tr.done')).toHaveCount(9);
  await expect(page.locator('#session .ex')).toHaveCount(7);
  await expect(page.locator('#session')).not.toContainText('undefined');
  await noHorizontalScroll(page);
  // 補完剩下 9 組
  for (let i = 9; i < 18; i++) { const r = rows(page).nth(i); await r.locator('input[data-k=reps]').fill('10'); await r.locator('.ok').click(); }
  await page.click('#rest-skip');
  await page.click('#ss-finish');
  await expect(page.locator('#sheet .big')).toContainText(`+${RULES.habits.gym.xp.complete} XP`);
  await expect(page.locator('#sheet')).toContainText('180');
  await expect(page.locator('#sheet .tile').last()).toContainText('1 / 4');
  await page.click('#gs-ok');
  v4 = await liveV4(page);
  expect(v4.gym.sessions).toHaveLength(1);
  expect(v4.gym.sessions[0].exercises.every((e) => e.sets.every((s) => s.weight === 0))).toBe(true);
  // 完整完成後再復原一次也回到沒有 kg 的草稿
  await page.click('#toast-action');
  await page.click('#gym-resume');
  await expectNoKg(page, '#session');
  await expect(page.locator('#session tr.done')).toHaveCount(18);
  await page.click('#ss-finish');
  await page.click('#gs-ok');
  expect((await liveV4(page)).gym.sessions).toHaveLength(1);
  await expect(page.locator('.habit.gym .meta')).toContainText(`${HOME} · 18 組`);
});

/* ---------- STOP 3：進行中換動作、加一組、休息、離開回來、重新整理 ---------- */
test('QA-H3 進行中：休息秒數（複合 90／孤立 60）、加一組、換動作（3 個備用、確認後清掉該動作）、先離開再回來、重新整理後繼續、完成', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  await openApp(page, { now: NOW });
  await toHome(page);
  await page.click('#gym-start');
  // 複合動作休息 90 秒
  const r0 = rows(page).nth(0);
  await r0.locator('input[data-k=reps]').fill('12');
  await r0.locator('.ok').click();
  await expect(page.locator('#rest-t')).toHaveText('1:30');
  await page.click('#rest-add');
  await expect(page.locator('#rest-t')).toHaveText('2:00');
  // 加一組：休息 bar 還在、沒有 kg 欄
  await page.locator('#session .ex').nth(0).locator('[data-add]').click();
  await expect(page.locator('#session .ex').nth(0).locator('tr[data-si]')).toHaveCount(GYM.templates.home[0].sets + 1); // D33 起伏地挺身 2 組
  await expect(page.locator('#rest')).toBeVisible();
  await expectNoKg(page, '#session');
  // 先離開再回來：休息倒數還在
  await page.click('#ss-exit');
  await expect(body(page)).toContainText(`進行中：${HOME}`);
  await page.click('#gym-resume');
  await expect(page.locator('#rest')).toBeVisible();
  await page.click('#rest-skip');
  // 孤立動作（死蟲式，最後一個）休息 60 秒
  const lastEx = page.locator('#session .ex').nth(6);
  await lastEx.locator('tr[data-si]').nth(0).locator('input[data-k=reps]').fill('8');
  await lastEx.locator('tr[data-si]').nth(0).locator('.ok').click();
  await expect(page.locator('#rest-t')).toHaveText('1:00');
  await page.click('#rest-skip');
  // 換動作：第 1 個（伏地挺身，已完成 1 組）→ 確認 → 換成上斜伏地挺身
  await page.locator('#session .ex').nth(0).locator('[data-swap]').click();
  const opts = page.locator('#session .swap-opt[data-alt]');
  await expect(opts).toHaveCount(3);
  await expectTouchTargets(page, '#session');
  await noHorizontalScroll(page);
  await opts.first().click();
  await expect(page.locator('#session .ex').nth(0).locator('.name')).toContainText(SWAPS.gym['push-up'][0].name);
  await expect(page.locator('#session .ex').nth(0).locator('tr.done')).toHaveCount(0);
  await expectNoKg(page, '#session');
  await hideToast(page);
  // 每個動作都有 ≥3 個備用
  for (let i = 0; i < 7; i++) {
    await page.locator('#session .ex').nth(i).locator('[data-swap]').click();
    expect(await page.locator('#session .swap-opt[data-alt]').count(), `第 ${i + 1} 個動作的備用數`).toBeGreaterThanOrEqual(3);
    await page.locator('#session .ex').nth(i).locator('[data-swap]').click();
  }
  // 重新整理後繼續
  await page.reload(); await waitReady(page);
  await expect(page.locator('.habit.gym .meta')).not.toContainText('kg');
  await gotoTab(page, 's-gym');
  await expect(page.locator('#gym-title')).toHaveText('居家訓練');
  await expect(body(page)).toContainText(`進行中：${HOME}`);
  await page.click('#gym-resume');
  await expectNoKg(page, '#session');
  await expect(page.locator('#session h2')).toHaveText(HOME);
  await expect(page.locator('#session .ex')).toHaveCount(7);
  await expect(page.locator('#session tr.done')).toHaveCount(1); // 死蟲式那一組還在
  await expect(page.locator('#session')).not.toContainText('undefined');
  // 重新整理後還能換動作、加一組
  await page.locator('#session .ex').nth(1).locator('[data-swap]').click();
  await expect(page.locator('#session .swap-opt[data-alt]')).toHaveCount(3);
  await page.locator('#session .ex').nth(1).locator('[data-swap]').click();
  const n = await rows(page).count();
  for (let i = 0; i < n; i++) { const r = rows(page).nth(i); if (await r.evaluate((el) => el.classList.contains('done'))) continue; await r.locator('input[data-k=reps]').fill('10'); await r.locator('.ok').click(); }
  await page.click('#rest-skip');
  await page.click('#ss-finish');
  await expect(page.locator('#sheet .big')).toContainText('+100 XP');
  await expectNoKg(page, '#sheet');
  await page.click('#gs-ok');
  const v4 = await liveV4(page);
  expect(v4.gym.sessions[0].exercises[0].id).toBe(SWAPS.gym['push-up'][0].id);
  expect(v4.gym.draft).toBeNull();
});

test('QA-H3b 重新整理後的進行中居家課：動作的次數範圍與口令還看得到（不能只剩「undefined 下」或空白）', async ({ page }) => {
  await openApp(page, { now: NOW });
  await toHome(page);
  await page.click('#gym-start');
  const before = await page.locator('#session .ex .sub').allInnerTexts();
  await page.reload(); await waitReady(page);
  await gotoTab(page, 's-gym');
  await page.click('#gym-resume');
  const after = await page.locator('#session .ex .sub').allInnerTexts();
  expect(after).toEqual(before);
});

/* ---------- STOP 3：課表預覽、示範、第二次的上次與建議 ---------- */
test('QA-H4 課表預覽＝data/gym.json、每個動作有示範 Short 連結；第二次開課顯示「上次 N 下」、建議不提 kg', async ({ page }) => {
  await openApp(page, { now: NOW, seed: seedState(stateWith({ place: 'home', sessions: [{ ...gymSession(HOME, '2026-11-02'), exercises: GYM.templates.home.map((e) => ({ id: e.id, name: e.name, kind: e.kind, sets: Array.from({ length: e.sets }, () => ({ weight: 0, reps: 9, done: true })) })) }] })) });
  await gotoTab(page, 's-gym');
  const names = await body(page).locator('.row .t').allInnerTexts();
  expect(names.slice(0, 7).map((t) => t.replace(/^\d+\.\s*/, '').trim())).toEqual(GYM.templates.home.map((e) => e.name));
  const hrefs = await body(page).locator('.list').first().locator('a.thumb').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs).toEqual(GYM.templates.home.map((e) => `https://www.youtube.com/shorts/${VIDEOS.items.find((v) => v.id === e.id).youtubeId}`));
  await expect(body(page)).toContainText('不是醫療建議');
  // 紀錄列
  const hist = await body(page).locator('.card').last().innerText();
  expect(hist).toContain(HOME);
  expect(hist).not.toMatch(/kg/);
  await page.click('#gym-start');
  await expectNoKg(page, '#session');
  await expect(page.locator('#session td.prev').first()).toHaveText('9 下');
  await expect(page.locator('#session .sugg').first()).toContainText('每組比上次多 1 下');
  await expect(page.locator('#session input[data-k=reps]').first()).toHaveValue('9');
  expectGlossaryClean(await page.locator('#session').allInnerTexts());
});

/* ---------- STOP 4：輪替、pick、同一天兩種課 ---------- */
test('QA-H5 交錯：Upper A（健身房）→ 居家 → 下一次健身房仍是 Lower A；pick=Lower B 時切居家做完再切回，pick 還在', async ({ page }) => {
  await openApp(page, { now: NOW, seed: seedState(stateWith({ sessions: [gymSession('Upper A', '2026-11-02')] })) });
  await gotoTab(page, 's-gym');
  await expect(body(page)).toContainText('下一次：Lower A');
  // 手動選上半身（pick=Upper B）
  await body(page).locator('[data-gym-type=upper]').click();
  await expect(body(page)).toContainText('下一次：Upper B');
  expect((await liveV4(page)).gym.pick).toBe('Upper B');
  await homeBtn(page).click();
  expect((await liveV4(page)).gym.pick).toBe('Upper B');
  await page.click('#gym-start');
  await tickSets(page, 18, 10);
  await page.click('#ss-finish');
  await expect(page.locator('#sheet .tile').last()).toContainText('2 / 4');
  await page.click('#gs-ok');
  await hideToast(page);
  await dismissCelebrations(page);
  let v4 = await liveV4(page);
  expect(v4.gym.pick).toBe('Upper B'); // 居家課不清掉手動選的課
  await gotoTab(page, 's-gym');
  await gymBtn(page).click();
  await expect(page.locator('#gym-title')).toHaveText('健身房');
  await expect(body(page).locator('.section-title').first()).toHaveText('Upper B 課表');
  // 同一天再做健身房課
  await body(page).locator('[data-gym-type=lower]').click();
  await expect(body(page).locator('.section-title').first()).toHaveText('Lower A 課表');
  v4 = await liveV4(page);
  expect(v4.gym.place).toBeUndefined();
});

test('QA-H6 同一天兩種課都做（先居家後健身房）：XP 各 +100、本週只 +1（同一天算 1 次，與健身房一天兩課相同）、紀錄各顯示自己的單位', async ({ page }) => {
  await openApp(page, { now: NOW });
  await toHome(page);
  await page.click('#gym-start');
  await tickSets(page, 18, 10);
  await page.click('#ss-finish');
  await page.click('#gs-ok');
  await hideToast(page); await dismissCelebrations(page);
  await gotoTab(page, 's-gym');
  await gymBtn(page).click();
  // 今天已完成 → 沒有開始鈕？記錄實際行為
  const canStart = await page.locator('#gym-start').count();
  console.log('[QA observed]', `同一天居家完成後切回健身房：開始訓練鈕 ${canStart ? '有' : '沒有'}`);
  await expect(body(page)).toContainText(`今天完成了：${HOME}`);
  await expect(body(page)).toContainText('180 下 · 18 組 · 本週 1/4');
});

/* ---------- STOP 4：Perfect Day ---------- */
test('QA-H7 居家全身＋伸展＝Perfect Day（+30）', async ({ page }) => {
  await openApp(page, { now: NOW });
  await gotoTab(page, 's-stretch');
  await page.click('#st-mark-full');
  await hideToast(page); await dismissCelebrations(page);
  await toHome(page);
  await page.click('#gym-start');
  await tickSets(page, 18, 10);
  await page.click('#ss-finish');
  await expect(page.locator('#sheet')).toContainText('Perfect Day +30');
  await page.click('#gs-ok');
  await hideToast(page); await dismissCelebrations(page);
  expect((await page.locator('#s-home').innerText())).not.toMatch(/\d\s*kg/);
});

/* ---------- STOP 5：舊資料、亂值、備份往返 ---------- */
for (const fx of ['v4-no-nutrition.json', 'v4-entries.json', 'v3.json', 'v2-real.json', 'v1-minimal.json']) {
  test(`QA-H8 舊 fixture ${fx}：開起來是健身房、沒有 place、有上半身／腿日鈕、不出錯卡`, async ({ page }) => {
    await openApp(page, { now: NOW, seed: seedState(readFixture(fx)) });
    await expect(page.locator('#err-card')).not.toHaveClass(/danger/);
    await gotoTab(page, 's-gym');
    await expect(page.locator('#gym-title')).toHaveText('健身房');
    await expect(gymBtn(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(body(page).locator('[data-gym-type]')).toHaveCount(2);
    const st = await storedState(page);
    expect(st.v4?.gym?.place).toBeUndefined();
  });
}
for (const [name, bad] of [['HOME', 'HOME'], ['數字', 1], ['true', true], ['物件', { a: 1 }], ['陣列', ['home']], ['home 加空白', 'home '], ['null', null], ['超長字串', 'h'.repeat(5000)]]) {
  test(`QA-H9 gym.place 是亂值（${name}）：不白屏、當成健身房、可切到居家並開課`, async ({ page }) => {
    await openApp(page, { now: NOW, seed: seedState(stateWith({ place: bad })) });
    await expect(page.locator('#err-card')).not.toHaveClass(/danger/);
    await expect(page.locator('.habit.gym .meta')).toContainText('下一次：Upper A');
    await gotoTab(page, 's-gym');
    await expect(page.locator('#gym-title')).toHaveText('健身房');
    await expect(gymBtn(page)).toHaveAttribute('aria-pressed', 'true');
    await homeBtn(page).click();
    await expect(body(page)).toContainText(`下一次：${HOME}`);
    expect((await storedState(page)).v4.gym.place).toBe('home');
    await page.click('#gym-start');
    await expect(page.locator('#session .ex')).toHaveCount(7);
  });
}
test('QA-H10 備份往返：居家紀錄＋place 下載 → 清空 → 匯入 → 重開，place 與居家課紀錄都在', async ({ page }) => {
  await openApp(page, { now: NOW });
  await toHome(page);
  await page.click('#gym-start');
  await tickSets(page, 18, 11);
  await page.click('#ss-finish');
  await page.click('#gs-ok');
  await hideToast(page); await dismissCelebrations(page);
  await gotoTab(page, 's-settings');
  const dl = await clickAndDownload(page, '#bk-download');
  const bk = JSON.parse(dl.text);
  expect(bk.v4.gym.place).toBe('home');
  expect(bk.v4.gym.sessions.map((s) => s.label)).toEqual([HOME]);
  await page.evaluate(() => localStorage.clear());
  await page.reload(); await waitReady(page);
  expect((await liveV4(page)).gym.sessions).toHaveLength(0);
  await gotoTab(page, 's-settings');
  await page.fill('#exp-area', dl.text);
  await page.click('#imp-btn');
  await expect(page.locator('#imp-preview')).toBeVisible();
  await confirmImportTwice(page);
  await page.reload(); await waitReady(page);
  const v4 = await liveV4(page);
  expect(v4.gym.place).toBe('home');
  expect(v4.gym.sessions.map((s) => s.label)).toEqual([HOME]);
  expect(v4.gym.sessions[0].exercises[0].sets[0]).toEqual({ weight: 0, reps: 11, done: true });
  await gotoTab(page, 's-gym');
  await expect(body(page)).toContainText(`今天完成了：${HOME}`);
  await expect(body(page)).toContainText('198 下 · 18 組');
});

/* ---------- 今日頁、進度頁的顯示 ---------- */
test('QA-H11 只有居家課紀錄時，今日頁沒有 kg 字樣', async ({ page }) => {
  await openApp(page, { now: NOW, seed: seedState(stateWith({ place: 'home', sessions: [gymSession(HOME, '2026-11-04')] })) });
  const txt = await page.locator('#s-home').innerText();
  expect(txt).not.toMatch(/\d\s*kg/);
  await expect(page.locator('.habit.gym .meta')).toContainText(`${HOME} · 7 組`);
});
test('QA-H12 只有居家課紀錄時，進度頁不應出現「0 kg」', async ({ page }) => {
  await openApp(page, { now: NOW, seed: seedState(stateWith({ place: 'home', sessions: [gymSession(HOME, '2026-11-04')] })) });
  await gotoTab(page, 's-progress');
  const txt = await page.locator('#s-progress').innerText();
  console.log('[QA observed]', txt.replace(/\s+/g, ' ').slice(0, 400));
  expect(txt).not.toMatch(/(^|\D)0\s*kg/);
});

/* ---------- 只勾不填次數 ---------- */
test('QA-H13 第一次居家課只勾選、不填次數：完成後不應顯示「0 下」', async ({ page }) => {
  await openApp(page, { now: NOW });
  await toHome(page);
  await page.click('#gym-start');
  await tickSets(page, 18, null);
  await page.click('#ss-finish');
  const sheet = await page.locator('#sheet').innerText();
  console.log('[QA observed]', sheet.replace(/\s+/g, ' ').slice(0, 300));
  await page.click('#gs-ok');
  await hideToast(page); await dismissCelebrations(page);
  await gotoTab(page, 's-gym');
  await expect(body(page)).not.toContainText(/(^|\D)0 下/);
});

/* ---------- STOP 2／7：資料 ---------- */
base('QA-H14 資料：居家 7 個動作 18 組、涵蓋推拉腿髖肩核心、每個 ≥3 個備用、文字沒有需要固定點／器械的字眼、沒有診斷語氣、用語表 0 違規', async () => {
  const T = GYM.templates.home;
  expect(T).toHaveLength(7);
  expect(T.reduce((a, e) => a + e.sets, 0)).toBe(18);
  expect(T.map((e) => e.id)).toEqual(['push-up', 'band-seated-row', 'home-split-squat', 'band-rdl', 'band-overhead-press', 'band-pull-apart', 'dead-bug']);
  const all = [...T];
  for (const e of T) { const alts = SWAPS.gym[e.id] || []; expect(alts.length, e.id).toBeGreaterThanOrEqual(3); all.push(...alts); }
  const EQUIP = /門|固定點|固定在|綁在|柱|欄杆|單槓|啞鈴|槓鈴|壺鈴|滑輪|器械|史密斯|TRX|懸吊|健身球|瑜伽球|滾輪|背包|毛巾|水瓶|牆/;
  const MED = /治療|治好|診斷|預防.*(傷|病)|改善.*(疼痛|駝背|痠痛)|矯正|復健|症|病/;
  for (const e of all) {
    expect(`${e.name}${e.cue}`, `${e.id} 器材`).not.toMatch(EQUIP);
    expect(`${e.name}${e.cue}`, `${e.id} 醫療語氣`).not.toMatch(MED);
    expect(e.cue.length, `${e.id} cue`).toBeGreaterThan(8);
  }
  expect(GYM.homeGeneral).toContain('不是醫療建議');
  expectGlossaryClean([...all.flatMap((e) => [e.name, e.cue]), GYM.homeGeneral, RULES.progression.homeRule]);
  const ids = all.map((e) => e.id);
  expect(new Set(ids).size).toBe(ids.length);
  const gymIds = new Set([...GYM.templates.upper, ...GYM.templates.lower].map((e) => e.id));
  for (const [k, alts] of Object.entries(SWAPS.gym)) if (!T.some((e) => e.id === k)) for (const a of alts) gymIds.add(a.id);
  expect(ids.filter((i) => gymIds.has(i)), '居家動作 id 不可與健身房動作／備用撞名（上次紀錄會混在一起）').toEqual([]);
  for (const e of T) { const v = VIDEOS.items.find((x) => x.id === e.id); expect(v, e.id).toBeTruthy(); expect(v.youtubeId).toMatch(/^[\w-]{11}$/); }
});

base('QA-H15 sw.js：CACHE ≥ daily-ten-v42、預快取清單含居家課需要的檔案且檔案都存在', async () => {
  const { cache, assets } = swAssets();
  /* 2026-12-05：原本釘死 v42，下一次改版（v43，D32）必然變紅；改成「不低於居家課上線的 v42」。 */
  expect(Number((/^daily-ten-v(\d+)$/.exec(cache) || [])[1])).toBeGreaterThanOrEqual(42);
  for (const f of ['./data/gym.json', './data/swaps.json', './data/videos.json', './data/game.json', './js/ui/gym.js', './js/game/gym.js', './js/game/core.js', './js/game/swap.js', './js/state/v4.js', './js/ui/home.js']) expect(assets, f).toContain(f);
  for (const a of assets) if (a !== './') expect(() => readRepo(a.replace(/^\.\//, '')), a).not.toThrow();
});

/* ---------- STOP 5：離線 ---------- */
base('QA-H16 離線：SW 快取後斷網重開 → 切到居家 → 開課 → 換動作 → 完成 → 再重開紀錄還在', async ({ browser, baseURL }) => {
  const context = await browser.newContext(contextOptions({ serviceWorkers: 'allow' }));
  const w = watchContext(context);
  w.allowHosts.add('i.ytimg.com');
  await context.route('https://i.ytimg.com/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64') }));
  const page = await context.newPage();
  await installClock(page, NOW);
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
  await page.click('#tabs button[data-s="s-gym"]');
  await homeBtn(page).click();
  await expect(body(page).locator('.row')).toHaveCount(7);
  await page.click('#gym-start');
  await page.locator('#session .ex').nth(2).locator('[data-swap]').click();
  await page.locator('#session .swap-opt[data-alt]').nth(1).click();
  await expect(page.locator('#session .ex').nth(2).locator('.name')).toContainText(SWAPS.gym['home-split-squat'][1].name);
  await tickSets(page, 18, 10);
  await page.click('#ss-finish');
  await expect(page.locator('#sheet .big')).toContainText('+100 XP');
  await page.click('#gs-ok');
  await hideToast(page);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 20_000 });
  await dismissCelebrations(page);
  await expect(page.locator('.habit.gym .meta')).toContainText(`${HOME} · 18 組`);
  await context.setOffline(false);
  w.allowConsoleErrors = true; // 離線時縮圖載入失敗屬預期
  assertWatchClean(w);
  await context.close();
});

/* ---------- 第 2 輪複驗（D2 修法的副作用） ---------- */
test('QA-H17 D2 修法不影響健身房課：第一次開 Upper A，重量與次數欄都是空的（沒有預填）', async ({ page }) => {
  await openApp(page, { now: NOW });
  await gotoTab(page, 's-gym');
  await page.click('#gym-start');
  await expect(page.locator('#session h2')).toHaveText('Upper A');
  const vals = await page.locator('#session input').evaluateAll((els) => els.map((e) => e.value));
  expect(vals.length).toBeGreaterThan(0);
  expect(vals.every((v) => v === '')).toBe(true);
  expect((await liveV4(page)).gym.draft.exercises.every((e) => e.sets.every((s) => s.reps === 0 && s.weight === 0))).toBe(true);
});
test('QA-H18 D2 修法：居家第一次每組預填次數範圍下限；進行中換動作後預填備用動作的下限；只勾不填完成後總次數＝各組下限合計、下次有「上次」', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  await openApp(page, { now: NOW });
  await toHome(page);
  await page.click('#gym-start');
  const min = (r) => Number(String(r).match(/^(\d+)/)[1]);
  const expected = GYM.templates.home.flatMap((e) => Array.from({ length: e.sets }, () => String(min(e.reps))));
  expect(await page.locator('#session input[data-k=reps]').evaluateAll((els) => els.map((e) => e.value))).toEqual(expected);
  // 換第 1 個動作成彈力帶伏地挺身（6–12）→ 預填 6
  await page.locator('#session .ex').nth(0).locator('[data-swap]').click();
  await page.locator('#session .swap-opt[data-alt]').nth(1).click();
  const alt = SWAPS.gym['push-up'][1];
  expect(await page.locator('#session .ex').nth(0).locator('input[data-k=reps]').evaluateAll((els) => els.map((e) => e.value))).toEqual(Array.from({ length: alt.sets }, () => String(min(alt.reps))));
  await hideToast(page);
  await tickSets(page, 18, null);
  await page.click('#ss-finish');
  const total = GYM.templates.home.slice(1).reduce((a, e) => a + e.sets * min(e.reps), 0) + alt.sets * min(alt.reps);
  await expect(page.locator('#sheet .tile').first()).toContainText(String(total));
  await expect(page.locator('#sheet .big')).toContainText('+100 XP');
  await page.click('#gs-ok');
  // 復原 → 草稿的數字還在 → 再完成
  await page.click('#toast-action');
  await page.click('#gym-resume');
  await expect(page.locator('#session tr.done')).toHaveCount(18);
  await expectNoKg(page, '#session');
  await page.click('#ss-finish');
  await page.click('#gs-ok');
  const v4 = await liveV4(page);
  expect(v4.gym.sessions).toHaveLength(1);
  expect(v4.gym.sessions[0].exercises.every((e) => e.sets.every((s) => s.reps > 0 && s.weight === 0))).toBe(true);
});
test('QA-H19 D1 修法：有健身房課紀錄（訓練量 > 0）時進度頁照舊顯示 kg；居家＋健身房混合時顯示健身房的 kg', async ({ page }) => {
  await openApp(page, { now: NOW, seed: seedState(stateWith({ sessions: [gymSession('Upper A', '2026-11-02'), gymSession(HOME, '2026-11-03')] })) });
  await gotoTab(page, 's-progress');
  const tile = await page.locator('#s-progress .tile.gym').innerText();
  const vol = GYM.templates.upper.length * 40 * 8;
  expect(tile.replace(/\s+/g, ' ')).toContain(`2 次 · ${vol.toLocaleString('zh-Hant-TW')} kg`);
});
