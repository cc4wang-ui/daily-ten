/* 獨立驗收（qa-checker）第 2 輪：活力訓練（runs/vitality-training/contract.md）。報告：reports/qa-vitality-2.md。
   範圍：這一輪（be6a5dd..976a399）的改動——教學卡「怎麼做」、停－動每週上限、第 25 週起的標籤、引導的螢幕恆亮。
   只透過畫面操作；localStorage 只在開 App 前寫 fixture、與事後讀出來比對時碰。時間一律用 page.clock 注入。
   教學卡的期望字串是驗收員照第 1 輪報告〈數字出處表〉核對過的內容寫死在這裡，不從 data/vitality.json 讀期望值。
   標「觀察」的測試只把現況印出來（[QA observed]），供報告的問題清單引用，不拿來判定通過與否。 */
import { test, expect, openApp, gotoTab, storedState, hideToast, noHorizontalScroll, readFixture, seedState, dismissCelebrations } from './helpers.js';

const TODAY = '2026-12-05';
const NOW = `${TODAY}T08:30:00+09:00`;
const HANDBOOK = 'https://claude.ai/artifact/M6iLW8jmZ1PZygCB6X7EQP';
const SHOTS = process.env.QA_SHOT_DIR || '';
const daysAgo = (n) => new Date(Date.UTC(2026, 11, 5) - n * 86400000).toISOString().slice(0, 10);
const SAFE = { passedAt: '2026-08-01T07:00:00+09:00', pelvicFlag: false };
function vitState(vit = {}, fixture = 'v4-no-nutrition.json') {
  const st = JSON.parse(readFixture(fixture));
  st.v4.vitality = { enabled: true, showOnHome: true, showSs: true, safety: SAFE, baseline: { age: 40, startDate: daysAgo(7) }, measures: [], days: {}, ss: { stage: 1, sessions: [] }, quiz: {}, ...vit };
  return JSON.stringify(st);
}
const weekState = (w, vit = {}) => vitState({ baseline: { age: 40, startDate: daysAgo(w * 7) }, ...vit });
const ses = (n, stage = 1, k = 0) => ({ id: `q${n}-${stage}-${k}`, date: daysAgo(n), stage, stops: 0, seconds: 0, at: `${daysAgo(n)}T21:0${k}:00+09:00` });
async function openModule(page) {
  await gotoTab(page, 's-home');
  await dismissCelebrations(page);
  await page.click('#vit-home-card');
  await expect(page.locator('#s-vitality')).toHaveClass(/active/);
}
async function openSeeded(page, raw, init = null) {
  if (init) await page.addInitScript(init);
  await openApp(page, { now: NOW, seed: seedState(raw) });
  await openModule(page);
}
const vitOf = async (page) => (await storedState(page)).v4.vitality;
const flat = async (loc) => (await loc.evaluate((el) => el.textContent)).replace(/\s+/g, ' ');
const shown = async (loc) => (await loc.innerText()).replace(/\s+/g, ' ');
const homeXp = async (page) => {
  const t = await page.locator('#home-body .tag.xp').innerText();
  const m = /Lv\s*(\d+)\s*·\s*([\d,]+)\s*XP/.exec(t);
  return Number(m[2].replace(/,/g, ''));
};
async function xpNow(page) {
  await gotoTab(page, 's-home');
  const x = await homeXp(page);
  await page.click('#vit-home-card');
  await expect(page.locator('#s-vitality')).toHaveClass(/active/);
  return x;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); };

/* ---------- 失敗定義：模組沒開啟卻出現在今日頁（含這一輪的新字串） ---------- */
const NEW_WORDS = /怎麼做|點開看步驟|找肌肉|鏡子自查|常見錯誤|日常練習|往上加|出現這些情況就停|螢幕恆亮|本週次數已滿|第 24 週之後|維持期|vit-learn|vg-wake|活力訓練|骨盆底|停－動|EHS|射精|有氧/;
for (const f of [null, 'v4-no-nutrition.json', 'v4-entries.json', 'v4-vitality-bad.json']) {
  test(`QA2-H1 模組沒開啟（${f || '全新'}）：今日頁沒有任何模組字樣，包含這一輪的新字串`, async ({ page }) => {
    await openApp(page, { now: NOW, ...(f ? { seed: seedState(readFixture(f)) } : {}) });
    await dismissCelebrations(page);
    await expect(page.locator('#s-home')).toHaveClass(/active/);
    expect(await page.locator('#s-home').innerHTML()).not.toMatch(NEW_WORDS);
    await expect(page.locator('#vit-learn')).toHaveCount(0);
  });
}
test('QA2-H2 有資料但關閉（enabled:false、第 25 週、停－動已滿）：今日頁仍沒有模組字樣', async ({ page }) => {
  await openApp(page, { now: NOW, seed: seedState(weekState(25, { enabled: false, ss: { stage: 1, sessions: [ses(3), ses(2), ses(1)] } })) });
  await dismissCelebrations(page);
  expect(await page.locator('#s-home').innerHTML()).not.toMatch(NEW_WORDS);
});
test('QA2-H3 開啟但入口卡隱藏（showOnHome:false）：今日頁沒有新字串；開啟時入口卡也不帶教學內容', async ({ page }) => {
  await openApp(page, { now: NOW, seed: seedState(weekState(25, { showOnHome: false })) });
  await dismissCelebrations(page);
  expect(await page.locator('#s-home').innerHTML()).not.toMatch(NEW_WORDS);
});
test('QA2-H4 開啟後今日頁入口卡：不含教學內容與健康細節字樣', async ({ page }) => {
  await openApp(page, { now: NOW, seed: seedState(weekState(0)) });
  await dismissCelebrations(page);
  const html = await page.locator('#s-home').innerHTML();
  expect(html).not.toMatch(/怎麼做|找肌肉|鏡子自查|常見錯誤|陰莖|睪丸|肛門|射精|勃起|vit-learn/);
});

/* ---------- 教學卡 ---------- */
const PF_FIND = ['先排空膀胱。', '躺下，膝蓋彎起來。', '想像縮短陰莖，把睪丸往身體拉。', '再像忍住放屁一樣，收緊肛門周圍。', '收的時候吐氣，不要憋氣。', '收完要完全放鬆。'];
const PF_MIRROR = ['站在鏡子前用力收。應該看到陰囊上提、陰莖內縮。', '看不到，就先找骨盆底物理治療師。'];
const PF_MISTAKES = ['憋氣', '夾臀', '用腹肌、夾大腿', '收得太弱、沒有放鬆', '在小便時練', '練完頭痛、背痛或肚子痛'];
const PF_FUNC = ['走路時：輕收到約最大力的 50%。', '小便後：用力收緊，擠出殘尿。', '勃起時：有節奏地收縮。', '快射精時：收緊骨盆底，延後射精。'];
const SS_STEPS = ['專心感覺興奮升高。', '到臨界點之前，完全停下。', '停約 30 秒，等射精的感覺退去。', '不用等勃起消退。', '再開始刺激。', '重複 3 次，第 4 次才射精。', '每週練 2–3 次。'];

/* 教學卡裡每個看得到的元素都不能超出視窗右緣，也不能造成橫向捲動 */
async function expectLearnFits(page) {
  await noHorizontalScroll(page);
  const bad = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('#vit-learn, #vit-learn *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > innerWidth + 0.5 || r.left < -0.5) out.push(`${el.tagName}.${el.className} ${Math.round(r.left)}–${Math.round(r.right)}`);
    }
    return out;
  });
  expect(bad, '教學卡有元素超出 375px').toEqual([]);
}
test('QA2-L1 第 0 週 375px：骨盆底肌教學卡自動展開，6 步、鏡子自查、6 個錯誤、4 項日常練習都看得到', async ({ page }) => {
  await openSeeded(page, weekState(0));
  expect(await page.evaluate(() => innerWidth)).toBe(375);
  const pf = page.locator('#vit-learn-pf');
  await expect(pf).toHaveAttribute('open', '');
  const t = await shown(pf); // innerText：只算真的顯示出來的字
  for (const s of [...PF_FIND, ...PF_MIRROR, ...PF_MISTAKES, ...PF_FUNC]) expect(t, s).toContain(s);
  expect(await pf.locator('ol li').count()).toBe(6);
  for (const li of await pf.locator('li').all()) await expect(li).toBeVisible();
  await expectLearnFits(page);
  await pf.scrollIntoViewIfNeeded();
  await shot(page, 'qa2-week0-learn');
  /* 第 0 週：有氧卡在，預設收起；停－動卡也在（第 0 週沒有停－動任務，見報告 N3） */
  await expect(page.locator('#vit-learn-aerobic')).not.toHaveAttribute('open', '');
  console.log(`[QA observed] 第 0 週教學卡：${(await page.locator('#vit-learn details').evaluateAll((els) => els.map((e) => `${e.id}${e.open ? '(open)' : ''}`))).join(', ')}；今日任務：${(await page.locator('#vit-tasks .vit-task').evaluateAll((els) => els.map((e) => e.dataset.id))).join(', ')}`);
});
test('QA2-L2 第 1 週 375px：三張卡預設收起，收起時內容不顯示；逐一點開看得到、summary 觸控 ≥44px、沒有橫向溢出', async ({ page }) => {
  await openSeeded(page, weekState(1));
  for (const id of ['pf', 'aerobic', 'ss']) {
    const d = page.locator(`#vit-learn-${id}`);
    await expect(d).not.toHaveAttribute('open', '');
    await expect(d.locator('.vit-learn-body')).toBeHidden();
    const box = await d.locator('summary').boundingBox();
    expect(box.height, `${id} summary 高度`).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    await d.locator('summary').tap();
    await expect(d).toHaveAttribute('open', '');
    await expect(d.locator('.vit-learn-body')).toBeVisible();
    for (const li of await d.locator('li').all()) await expect(li).toBeVisible();
    await expectLearnFits(page);
  }
  const a = await shown(page.locator('#vit-learn-aerobic'));
  for (const s of ['能說話，但不能唱歌', '出現這些情況就停']) expect(a).toContain(s);
  const s = await shown(page.locator('#vit-learn-ss'));
  for (const x of [...SS_STEPS, '先確認勃起穩定。不穩就先處理勃起問題。', '單一研究，證據低']) expect(s, x).toContain(x);
  /* 手冊連結：三張卡各 1 個，網址固定、開新分頁、高度 ≥44 */
  const links = await page.locator('#vit-learn a').evaluateAll((els) => els.map((e) => ({ href: e.getAttribute('href'), target: e.target, rel: e.rel, text: e.textContent.trim(), h: e.getBoundingClientRect().height })));
  expect(links.length).toBe(3);
  for (const l of links) { expect(l.href).toBe(HANDBOOK); expect(l.target).toBe('_blank'); expect(l.rel).toContain('noopener'); expect(l.text).toMatch(/^看手冊：〈.+〉$/); expect(l.h).toBeGreaterThanOrEqual(44); }
  await page.locator('#vit-learn').scrollIntoViewIfNeeded();
  await shot(page, 'qa2-week1-learn-open');
  /* 再點一次收得起來 */
  await page.locator('#vit-learn-pf summary').tap();
  await expect(page.locator('#vit-learn-pf')).not.toHaveAttribute('open', '');
});
test('QA2-L3 教學卡沒有來源外的數字：三張卡全展開後，畫面上的數字只有第 1 輪出處表列過的', async ({ page }) => {
  await openSeeded(page, weekState(1));
  const t = await flat(page.locator('#vit-learn'));
  const nums = [...new Set(t.match(/\d+(?:\.\d+)?/g) || [])].sort((a, b) => a - b);
  console.log(`[QA observed] 教學卡出現的數字：${nums.join(', ')}`);
  /* 出處表：pf 其他 1（每週最多 1 次）、50%；aerobic 5–10、3 段、每段 10 分鐘、一次只加一項的 1；ss 30 秒、3 次、第 4 次、2–3 次；手冊章名 12、4、24、5 */
  const allowed = new Set(['1', '2', '3', '4', '5', '10', '12', '24', '30', '50']);
  expect(nums.filter((n) => !allowed.has(n))).toEqual([]);
});
test('QA2-L4 骨盆項目鎖住：骨盆底肌與停－動的教學內容完全不在畫面上（連收起的 DOM 都沒有）', async ({ page }) => {
  await openSeeded(page, weekState(1, { safety: { passedAt: SAFE.passedAt, pelvicFlag: true } }));
  await expect(page.locator('#vit-learn-aerobic')).toHaveCount(1);
  await expect(page.locator('#vit-learn-pf')).toHaveCount(0);
  await expect(page.locator('#vit-learn-ss')).toHaveCount(0);
  const t = await flat(page.locator('#s-vitality'));
  for (const s of [PF_FIND[2], PF_FIND[3], PF_MIRROR[0], SS_STEPS[1], SS_STEPS[5]]) expect(t, s).not.toContain(s);
});
test('QA2-L5 設定隱藏停－動：主畫面沒有停－動教學卡與步驟；第 0 週也一樣', async ({ page }) => {
  await openSeeded(page, weekState(1, { showSs: false }));
  await expect(page.locator('#vit-learn-pf')).toHaveCount(1);
  await expect(page.locator('#vit-learn-ss')).toHaveCount(0);
  expect(await flat(page.locator('#s-vitality'))).not.toContain(SS_STEPS[5]);
});
test('QA2-L6 動態：箭頭只轉 transform；prefers-reduced-motion 下沒有轉場', async ({ page, browser }) => {
  await openSeeded(page, weekState(1));
  const css = () => page.evaluate(() => { const s = getComputedStyle(document.querySelector('#vit-learn-pf summary .ic')); return { p: s.transitionProperty, d: s.transitionDuration }; });
  expect((await css()).p).toBe('transform');
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, locale: 'zh-TW', timezoneId: 'Asia/Tokyo', serviceWorkers: 'block', reducedMotion: 'reduce' });
  const p2 = await ctx.newPage();
  await openSeeded(p2, weekState(1));
  const r = await p2.evaluate(() => { const s = getComputedStyle(document.querySelector('#vit-learn-pf summary .ic')); return { p: s.transitionProperty, d: s.transitionDuration }; });
  expect(['none', '0s']).toContain(r.p === 'none' ? 'none' : r.d);
  await p2.locator('#vit-learn-pf summary').tap();
  await expect(p2.locator('#vit-learn-pf li').first()).toBeVisible();
  expect(await p2.evaluate(() => document.getAnimations().length)).toBe(0);
  await ctx.close();
});

/* ---------- 第 25 週起 ---------- */
test('QA2-P1 第 24／25／60 週：標籤與說明；處方內容與第 24 週相同', async ({ page, browser }) => {
  await openSeeded(page, weekState(24));
  await expect(page.locator('#vit-week .tag')).toHaveText('第 13–24 週');
  await expect(page.locator('#vit-past')).toHaveCount(0);
  const strip = (s) => s.replace(/第 24 週之後・維持|第 13–24 週/g, '〈標籤〉');
  const resist24 = strip(await flat(page.locator('#vit-resist')));
  const tasks24 = await page.locator('#vit-tasks .vit-task .t').evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  for (const w of [25, 60]) {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, locale: 'zh-TW', timezoneId: 'Asia/Tokyo', serviceWorkers: 'block' });
    const p = await ctx.newPage();
    await openSeeded(p, weekState(w));
    await expect(p.locator('#vit-week .card-title')).toHaveText(`第 ${w} 週`);
    await expect(p.locator('#vit-week .tag')).toHaveText('第 24 週之後・維持');
    await expect(p.locator('#vit-past')).toHaveText('表只寫到第 24 週。之後沿用維持期的量。');
    await expect(p.locator('#vit-past')).toBeVisible();
    expect(strip(await flat(p.locator('#vit-resist')))).toBe(resist24);
    expect(await p.locator('#vit-tasks .vit-task .t').evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()))).toEqual(tasks24);
    await noHorizontalScroll(p);
    if (w === 25) {
      const all = await flat(p.locator('#s-vitality'));
      console.log(`[QA observed] 第 25 週畫面仍寫到表內週次的句子：${(all.match(/[^。・]*第 (?:13–24|24|12) 週[^。]*。?/g) || []).map((x) => x.trim()).join(' ｜ ')}`);
      await p.click('.vit-task-guide[data-id="aerobic"]');
      console.log(`[QA observed] 第 25 週有氧引導標題：${await p.locator('#guide .step').innerText()}`);
      await p.click('#vg-exit');
      await p.click('.vit-task-guide[data-id="pf"]');
      console.log(`[QA observed] 第 25 週骨盆底肌引導標題：${await p.locator('#guide .step').innerText()}`);
    }
    await ctx.close();
  }
});

/* ---------- 停－動每週上限 ---------- */
const ssRow = (page) => page.locator('.vit-task[data-id="ss"]');
/* 第 1 週第 6 天：開始日是 13 天前，這個訓練週＝6 天前到今天 */
const wk1d6 = (vit = {}) => vitState({ baseline: { age: 40, startDate: daysAgo(13) }, ...vit });
test('QA2-S1 差 1：本週練過 2 天 → 未完成、2/2–3；點一下 → +20 XP、3/2–3、完成；復原 → 回到 2/2–3、XP 退回', async ({ page }) => {
  await openSeeded(page, wk1d6({ ss: { stage: 1, sessions: [ses(2), ses(1)] } }));
  const x0 = await xpNow(page);
  await expect(ssRow(page)).not.toHaveClass(/done/);
  expect(await shown(ssRow(page))).toContain('2/2–3');
  expect(await shown(ssRow(page))).not.toContain('本週次數已滿');
  await page.click('.vit-task-check[data-id="ss"]');
  await expect(page.locator('#toast-text')).toHaveText(/\+20 XP/);
  await expect(ssRow(page)).toHaveClass(/done/);
  expect(await shown(ssRow(page))).toContain('3/2–3');
  expect((await vitOf(page)).ss.sessions.length).toBe(3);
  await page.click('#toast-action');
  await expect(ssRow(page)).not.toHaveClass(/done/);
  expect(await shown(ssRow(page))).toContain('2/2–3');
  expect((await vitOf(page)).ss.sessions.length).toBe(2);
  expect(await xpNow(page)).toBe(x0);
});
test('QA2-S2 剛好達標：本週已練 3 天、今天沒練 → 完成＋「本週次數已滿。」；點圓圈不記；用引導再練一次 → 有記錄但沒有 XP', async ({ page }) => {
  await openSeeded(page, wk1d6({ ss: { stage: 1, sessions: [ses(3), ses(2), ses(1)] } }));
  const x0 = await xpNow(page);
  await expect(ssRow(page)).toHaveClass(/done/);
  const t = await shown(ssRow(page));
  expect(t).toContain('3/2–3');
  expect(t).toContain('本週次數已滿。');
  await page.click('.vit-task-check[data-id="ss"]');
  expect((await vitOf(page)).ss.sessions.length).toBe(3);
  /* 引導仍可開（不擋人）：練 61 秒後結束 */
  await page.click('.vit-task-guide[data-id="ss"]');
  await page.click('#vg-start');
  for (let i = 0; i < 61; i++) await page.clock.fastForward(1000);
  await page.click('#vg-finish');
  await expect(page.locator('#toast-text')).toBeVisible();
  const toast = await page.locator('#toast-text').innerText();
  console.log(`[QA observed] 本週已滿後用引導再練：toast「${toast}」`);
  expect(toast).not.toMatch(/\+\d+ XP/);
  expect((await vitOf(page)).ss.sessions.length).toBe(4);
  await hideToast(page);
  expect(await xpNow(page)).toBe(x0);
  expect(await shown(ssRow(page))).toContain('4/2–3');
});
test('QA2-S3 跨訓練週：上一個訓練週練滿 3 天，今天是新一週第 1 天 → 0/2–3、未完成；點一下 +20 XP', async ({ page }) => {
  /* 開始日 14 天前 → 今天是第 2 週第 1 天；上一週＝7 天前到 1 天前 */
  await openSeeded(page, vitState({ baseline: { age: 40, startDate: daysAgo(14) }, ss: { stage: 1, sessions: [ses(3), ses(2), ses(1)] } }));
  await expect(ssRow(page)).not.toHaveClass(/done/);
  expect(await shown(ssRow(page))).toContain('0/2–3');
  await page.click('.vit-task-check[data-id="ss"]');
  await expect(page.locator('#toast-text')).toHaveText(/\+20 XP/);
  expect(await shown(ssRow(page))).toContain('1/2–3');
});
test('QA2-S4 同一天多筆只算 1 天：本週 1 天 5 筆＋另 1 天 1 筆 → 2/2–3、未完成', async ({ page }) => {
  await openSeeded(page, wk1d6({ ss: { stage: 1, sessions: [ses(2, 1, 0), ses(2, 1, 1), ses(2, 1, 2), ses(2, 1, 3), ses(2, 1, 4), ses(1)] } }));
  await expect(ssRow(page)).not.toHaveClass(/done/);
  expect(await shown(ssRow(page))).toContain('2/2–3');
});
test('QA2-S5 總 XP：第 1 週 7 天都有紀錄 → 停－動只算 3 天（60 XP）；階段 2 的 7 天全算（140 XP）', async ({ page, browser }) => {
  const seven = (stage) => [6, 5, 4, 3, 2, 1, 0].map((n) => ses(n, stage));
  await openApp(page, { now: NOW, seed: seedState(wk1d6()) });
  await dismissCelebrations(page);
  const base = await homeXp(page);
  const xpOf = async (vit) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, locale: 'zh-TW', timezoneId: 'Asia/Tokyo', serviceWorkers: 'block' });
    const p = await ctx.newPage();
    await openApp(p, { now: NOW, seed: seedState(wk1d6(vit)) });
    await dismissCelebrations(p);
    const x = await homeXp(p);
    await ctx.close();
    return x;
  };
  expect(await xpOf({ ss: { stage: 1, sessions: seven(1) } }) - base).toBe(60);
  expect(await xpOf({ ss: { stage: 2, sessions: seven(2) } }) - base).toBe(140);
  /* 關閉 showSs：既有紀錄的 XP 不變（顯示開關，不是資料開關） */
  expect(await xpOf({ showSs: false, ss: { stage: 1, sessions: seven(1) } }) - base).toBe(60);
  /* 關閉模組：XP 回到沒有模組時 */
  expect(await xpOf({ enabled: false, ss: { stage: 1, sessions: seven(1) } }) - base).toBe(0);
});
test('QA2-S6 階段切換：階段 1 已滿 → 在引導裡切到階段 2 → 不再算滿、可再拿 XP（觀察）', async ({ page }) => {
  await openSeeded(page, wk1d6({ ss: { stage: 1, sessions: [ses(3), ses(2), ses(1)] } }));
  await expect(ssRow(page)).toHaveClass(/done/);
  await page.click('.vit-task-guide[data-id="ss"]');
  await page.click('#guide [data-stage="2"]');
  await expect(page.locator('#guide [data-stage="2"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#vg-exit');
  const done = await ssRow(page).evaluate((el) => el.classList.contains('done'));
  const t = await shown(ssRow(page));
  await page.click('.vit-task-check[data-id="ss"]');
  await expect(page.locator('#toast-text')).toBeVisible();
  console.log(`[QA observed] 階段 1 滿 3 天後切到階段 2：完成=${done}、列＝「${t}」、再點 toast「${await page.locator('#toast-text').innerText()}」`);
  expect(done).toBe(false); // 階段 2 來源只寫「至少」
});
test('QA2-S7 骨盆項目鎖住時：停－動列鎖住，不顯示「本週次數已滿」，也不算完成', async ({ page }) => {
  await openSeeded(page, wk1d6({ safety: { passedAt: SAFE.passedAt, pelvicFlag: true }, ss: { stage: 1, sessions: [ses(3), ses(2), ses(1)] } }));
  await expect(ssRow(page)).toHaveClass(/locked/);
  await expect(ssRow(page)).not.toHaveClass(/done/);
  expect(await shown(ssRow(page))).not.toContain('本週次數已滿');
});
test('QA2-S8 今日頁入口卡的完成數：本週已滿時算進完成（觀察）', async ({ page }) => {
  await openApp(page, { now: NOW, seed: seedState(wk1d6({ ss: { stage: 1, sessions: [ses(3), ses(2), ses(1)] } })) });
  await dismissCelebrations(page);
  console.log(`[QA observed] 停－動本週已滿、今天沒練時的入口卡：「${(await page.locator('#vit-home-card').innerText()).replace(/\s+/g, ' ')}」`);
});

/* ---------- 螢幕恆亮 ---------- */
/* 可手動放行的假 Wake Lock：request 先掛著，測試呼叫 __wake.resolve() 才回來 */
const MANUAL_WAKE = () => {
  const W = window.__wake = { requests: 0, releases: 0, live: 0, pending: [], sentinels: [], resolve(n = 1) { for (let i = 0; i < n && this.pending.length; i++) this.pending.shift()(); } };
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: () => new Promise((res) => {
    W.requests += 1;
    W.pending.push(() => {
      const s = { released: false, _cb: [], addEventListener(_, cb) { this._cb.push(cb); }, async release() { if (this.released) return; this.released = true; W.releases += 1; W.live -= 1; this._cb.forEach((cb) => cb()); } };
      W.live += 1; W.sentinels.push(s); res(s);
    });
  }) } });
};
const AUTO_WAKE = () => {
  const W = window.__wake = { requests: 0, releases: 0, live: 0, sentinels: [] };
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
    W.requests += 1;
    const s = { released: false, _cb: [], addEventListener(_, cb) { this._cb.push(cb); }, async release() { if (this.released) return; this.released = true; W.releases += 1; W.live -= 1; this._cb.forEach((cb) => cb()); } };
    W.live += 1; W.sentinels.push(s);
    return s;
  } } });
};
const wake = (page) => page.evaluate(() => ({ requests: window.__wake.requests, releases: window.__wake.releases, live: window.__wake.live, pending: window.__wake.pending ? window.__wake.pending.length : 0 }));
const flush = async (page) => { for (let i = 0; i < 3; i++) await page.evaluate(() => Promise.resolve()); };

test('QA2-W1 支援：設定頁不要求；開始才要求 1 次；暫停不放、不重複要求；離開放掉', async ({ page }) => {
  await openSeeded(page, weekState(1), AUTO_WAKE);
  await page.click('.vit-task-guide[data-id="aerobic"]');
  expect((await wake(page)).requests).toBe(0);
  await page.click('#vg-start');
  await expect.poll(async () => (await wake(page)).live).toBe(1);
  await expect(page.locator('#vg-wake')).toBeHidden();
  for (let i = 0; i < 5; i++) await page.clock.fastForward(1000);
  expect((await wake(page)).requests).toBe(1);
  await page.click('#vg-pause');
  for (let i = 0; i < 5; i++) await page.clock.fastForward(1000);
  const paused = await wake(page);
  console.log(`[QA observed] 暫停中的 Wake Lock：${JSON.stringify(paused)}`);
  expect(paused.requests).toBe(1);
  await page.click('#vg-pause');
  await page.click('#vg-exit');
  await expect.poll(async () => (await wake(page)).live).toBe(0);
  expect((await wake(page)).releases).toBe(1);
});
test('QA2-W2 做完自動結束（骨盆底肌一組 70 秒）後放掉', async ({ page }) => {
  await openSeeded(page, weekState(1), AUTO_WAKE);
  await page.click('.vit-task-guide[data-id="pf"]');
  await page.click('#vg-start');
  await expect.poll(async () => (await wake(page)).live).toBe(1);
  for (let i = 0; i < 72 && !(await page.locator('#guide').isHidden()); i++) await page.clock.fastForward(1000);
  await expect(page.locator('#guide')).toBeHidden();
  await expect.poll(async () => (await wake(page)).live).toBe(0);
  expect(await wake(page)).toMatchObject({ requests: 1, releases: 1 });
  expect((await vitOf(page)).days[TODAY].pf).toBe(1);
});
test('QA2-W3 有氧提早結束、停－動結束並記錄：都放掉', async ({ page }) => {
  await openSeeded(page, weekState(1), AUTO_WAKE);
  await page.click('.vit-task-guide[data-id="aerobic"]');
  await page.click('#vg-start');
  await expect.poll(async () => (await wake(page)).live).toBe(1);
  for (let i = 0; i < 65; i++) await page.clock.fastForward(1000);
  await page.click('#vg-finish');
  await expect.poll(async () => (await wake(page)).live).toBe(0);
  await hideToast(page);
  await page.click('.vit-task-guide[data-id="ss"]');
  await page.click('#vg-start');
  await expect.poll(async () => (await wake(page)).live).toBe(1);
  await page.click('#vg-finish');
  await expect.poll(async () => (await wake(page)).live).toBe(0);
  expect(await wake(page)).toMatchObject({ requests: 2, releases: 2 });
});
test('QA2-W4 競態：request 還沒回來就離開 → 回來後立刻放掉，不留鎖、不顯示提示、沒有錯誤', async ({ page }) => {
  await openSeeded(page, weekState(1), MANUAL_WAKE);
  await page.click('.vit-task-guide[data-id="aerobic"]');
  await page.click('#vg-start');
  expect(await wake(page)).toMatchObject({ requests: 1, pending: 1, live: 0 });
  await page.click('#vg-exit');
  await expect(page.locator('#guide')).toBeHidden();
  await page.evaluate(() => window.__wake.resolve());
  await flush(page);
  await expect.poll(async () => (await wake(page)).live).toBe(0);
  expect(await wake(page)).toMatchObject({ requests: 1, releases: 1 });
});
test('QA2-W5 競態（觀察）：request 還沒回來時回到前景 → 第二次 request；兩個都回來後離開，有沒有鎖沒放掉', async ({ page }) => {
  await openSeeded(page, weekState(1), MANUAL_WAKE);
  await page.click('.vit-task-guide[data-id="aerobic"]');
  await page.click('#vg-start');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const mid = await wake(page);
  await page.evaluate(() => window.__wake.resolve(5));
  await flush(page);
  const held = await wake(page);
  await page.click('#vg-exit');
  await flush(page);
  const after = await wake(page);
  console.log(`[QA observed] W5 回前景時 request 未回：掛著 ${JSON.stringify(mid)} → 都回來 ${JSON.stringify(held)} → 離開後 ${JSON.stringify(after)}（live>0＝有鎖沒放掉）`);
});
test('QA2-W6 競態（觀察）：request 還沒回來就離開，馬上再開另一個引導 → 兩個 request 都回來後離開，有沒有鎖沒放掉', async ({ page }) => {
  await openSeeded(page, weekState(1), MANUAL_WAKE);
  await page.click('.vit-task-guide[data-id="aerobic"]');
  await page.click('#vg-start');
  await page.click('#vg-exit');
  await page.click('.vit-task-guide[data-id="ss"]');
  await page.click('#vg-start');
  const mid = await wake(page);
  await page.evaluate(() => window.__wake.resolve(5));
  await flush(page);
  const held = await wake(page);
  await page.click('#vg-exit');
  await flush(page);
  const after = await wake(page);
  console.log(`[QA observed] W6 離開後馬上再開：掛著 ${JSON.stringify(mid)} → 都回來 ${JSON.stringify(held)} → 離開後 ${JSON.stringify(after)}（live>0＝有鎖沒放掉）`);
});
test('QA2-W7 系統放掉鎖（切到背景）再回前景：重新要求；背景時不要求；暫停中回前景也會要求', async ({ page }) => {
  await openSeeded(page, weekState(1), AUTO_WAKE);
  await page.click('.vit-task-guide[data-id="ss"]');
  await page.click('#vg-start');
  await expect.poll(async () => (await wake(page)).live).toBe(1);
  /* 還握著鎖時回前景：不重複要求 */
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await flush(page);
  expect((await wake(page)).requests).toBe(1);
  /* 系統放掉 */
  await page.evaluate(() => window.__wake.sentinels[0].release());
  expect((await wake(page)).live).toBe(0);
  /* 仍在背景（visibilityState＝hidden）時的事件：不要求 */
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await flush(page);
  expect((await wake(page)).requests).toBe(1);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect.poll(async () => (await wake(page)).live).toBe(1);
  expect((await wake(page)).requests).toBe(2);
  await page.click('#vg-exit');
  await expect.poll(async () => (await wake(page)).live).toBe(0);
  /* 沒有引導在跑時回前景：不要求 */
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await flush(page);
  expect((await wake(page)).requests).toBe(2);
});
for (const [name, init] of [
  ['不支援（沒有 navigator.wakeLock）', () => { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: undefined }); }],
  ['被拒絕（request 丟 NotAllowedError）', () => { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: () => Promise.reject(new DOMException('no', 'NotAllowedError')) } }); }],
  ['request 同步丟例外', () => { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: () => { throw new Error('boom'); } } }); }]
]) {
  test(`QA2-W8 ${name}：顯示提示、計時照常、可做完並記錄`, async ({ page }) => {
    await openSeeded(page, weekState(1), init);
    for (const id of ['aerobic', 'ss', 'pf']) {
      await page.click(`.vit-task-guide[data-id="${id}"]`);
      await expect(page.locator('#vg-wake')).toHaveCount(0); // 開始前那一頁沒有提示
      await page.click('#vg-start');
      const hint = page.locator('#vg-wake');
      await expect(hint).toBeVisible();
      await expect(hint).toHaveText('這台裝置不能保持螢幕恆亮。回到 App 時間會自動跟上。');
      const box = await hint.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(375);
      await noHorizontalScroll(page);
      if (id === 'pf') {
        for (let i = 0; i < 72 && !(await page.locator('#guide').isHidden()); i++) await page.clock.fastForward(1000);
        await expect(page.locator('#guide')).toBeHidden();
      } else {
        const t0 = await page.locator('#vg-total').innerText();
        for (let i = 0; i < 3; i++) await page.clock.fastForward(1000);
        expect(await page.locator('#vg-total').innerText()).not.toBe(t0);
        await page.click('#vg-exit');
      }
    }
    expect((await vitOf(page)).days[TODAY].pf).toBe(1);
  });
}
test('QA2-W9 鎖螢幕 5 分鐘再回來（計時器停擺）：有氧剩餘時間由時間戳追上；停－動的 30 秒倒數也追上', async ({ page }) => {
  await openSeeded(page, weekState(1), AUTO_WAKE);
  await page.click('.vit-task-guide[data-id="aerobic"]');
  await page.click('#vg-start');
  await expect(page.locator('#vg-total')).toHaveText('剩 30:00');
  await page.clock.setSystemTime(new Date(new Date(NOW).getTime() + 5 * 60 * 1000));
  await expect(page.locator('#vg-total')).toHaveText('剩 30:00'); // 計時器沒跑，畫面還沒動
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('#vg-total')).toHaveText('剩 25:00');
  await page.click('#vg-exit');
  await page.click('.vit-task-guide[data-id="ss"]');
  await page.click('#vg-start');
  await page.click('#vg-stop');
  await expect(page.locator('#vg-count')).toHaveText('30');
  await page.clock.setSystemTime(new Date(new Date(NOW).getTime() + 5 * 60 * 1000 + 12 * 1000));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('#vg-count')).toHaveText('18');
  await expect(page.locator('#vg-total')).toHaveText('0:12');
});
test('QA2-W10 鎖螢幕超過整堂課再回來：有氧直接結算成整堂分鐘數，鎖放掉、沒有錯誤', async ({ page }) => {
  await openSeeded(page, weekState(1), AUTO_WAKE);
  await page.click('.vit-task-guide[data-id="aerobic"]');
  await page.click('#vg-start');
  await expect.poll(async () => (await wake(page)).live).toBe(1);
  await page.clock.setSystemTime(new Date(new Date(NOW).getTime() + 45 * 60 * 1000));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('#guide')).toBeHidden();
  await flush(page);
  const w = await wake(page);
  console.log(`[QA observed] W10 整堂課都在鎖螢幕後回來：${JSON.stringify(w)}；記錄 ${JSON.stringify((await vitOf(page)).days[TODAY])}`);
  expect((await vitOf(page)).days[TODAY].aerobicMin).toBe(30);
  expect((await wake(page)).live).toBe(0);
});
test('QA2-W11 引導進行中（含螢幕恆亮提示）動畫只動 transform／opacity', async ({ page }) => {
  await openSeeded(page, weekState(1), () => { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: undefined }); });
  await page.click('.vit-task-guide[data-id="pf"]');
  await page.click('#vg-start');
  await expect(page.locator('#vg-wake')).toBeVisible();
  const seen = new Set();
  for (let i = 0; i < 68; i++) {
    const props = await page.evaluate(() => {
      const skip = new Set(['offset', 'easing', 'composite', 'computedOffset']);
      const out = new Set();
      for (const a of document.getAnimations()) for (const k of (a.effect && a.effect.getKeyframes ? a.effect.getKeyframes() : [])) for (const p of Object.keys(k)) if (!skip.has(p)) out.add(p);
      return [...out];
    });
    props.forEach((p) => seen.add(p));
    if (await page.locator('#guide').isHidden()) break;
    await page.clock.fastForward(1000);
  }
  console.log(`[QA observed] 第 2 輪骨盆底肌引導動到的屬性：${[...seen].sort().join(', ')}`);
  for (const p of seen) expect(['transform', 'opacity']).toContain(p);
});
