/* qa-checker：D34 腿日換分腿蹲（runs/leg-split-squat/contract.md）獨立驗收，第 1 輪（2026-12-11）。
   只透過畫面操作；localStorage 只在開 App 前寫 fixture／舊資料；不攔 App 自己的請求（縮圖 i.ytimg 由 helpers 的 guard 回 1×1 PNG）。
   涵蓋：375px 健身房頁 → 腿日 → 課表卡（第 3 格＝保加利亞分腿蹲、約 37 分、改版說明、Short）→ 分腿蹲換動作面板（3 個弓箭步，各自 Short）
   → 腿前伸展換動作面板（沒有分腿蹲／弓箭步）→ 開課做完（+100 XP）；進行中換成啞鈴後跨弓箭步做完；
   舊資料：D33 進行中的腿日（含小腿推、小腿已換成腳尖農夫走、腿前伸展已換成分腿蹲）、舊換動作對應、以前做過的分腿蹲紀錄預填；
   v1／v2／v3／被改回 v2 的 fixture 腿日顯示新課表、開兩次相同。
   預估時間由本檔自己用 data/gym.json＋data/game.json 重算（每組 40 秒＋該組休息＋每個動作 60 秒；組數取範圍下限），不讀 App 的 estimateSeconds。 */
import { test, expect, openApp, gotoTab, liveV4, readFixture, seedState, NOW_ISO, noHorizontalScroll, readRepo } from './helpers.js';

const SHOT = (name) => new URL(`../../reports/qa-leg-split-squat-1-${name}.png`, import.meta.url).pathname;
const GYM = JSON.parse(readRepo('data/gym.json'));
const GAME = JSON.parse(readRepo('data/game.json'));
const SWAPS = JSON.parse(readRepo('data/swaps.json'));
const VIDEOS = JSON.parse(readRepo('data/videos.json'));
const VID = new Map(VIDEOS.items.map((v) => [v.id, v.youtubeId]));
const SHORT = (id) => { const y = VID.get(id); if (!y) throw new Error(`videos.json 沒有 ${id}`); return `https://www.youtube.com/shorts/${y}`; };
const THUMB = (id) => `https://i.ytimg.com/vi/${VID.get(id)}/hqdefault.jpg`;
const DATE = NOW_ISO.slice(0, 10);
const gymXp = (page) => page.evaluate(async () => (await import(new URL('js/ui/model.js', document.baseURI).href)).summary().xp.by.gym);
const boxOf = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });

/* 獨立重算：組數 "2–3" 取下限 2；複合休息 compoundSec、孤立 isolationSec */
function myEstimateSec(exs, home = false) {
  const low = (s) => (Number.isInteger(s) ? s : Number(String(s).split(/[–-]/)[0]));
  const rest = (k) => (home ? (k === 'compound' ? GAME.rest.homeCompoundSec : GAME.rest.homeIsolationSec) : (k === 'compound' ? GAME.rest.compoundSec : GAME.rest.isolationSec));
  return exs.reduce((t, e) => t + low(e.sets) * (40 + rest(e.kind)) + 60, 0);
}
const LOWER_NAMES = ['深蹲或腿推', '羅馬尼亞硬舉（髖鉸鏈）', '保加利亞分腿蹲', '內收肌器械', '腿後彎舉', '腿前伸展'];
const BSS_ALTS = ['forward-lunge', 'walking-lunge', 'db-reverse-lunge'];
const LE_ALTS = ['single-leg-extension', 'sissy-squat', 'heel-elevated-goblet-squat'];
const LUNGE = /分腿蹲|弓箭步/;

/* D33 腿日（origin/main 712355b^ 的 data/gym.json templates.lower，逐字）＝舊版 App 開課時寫進 draft 的樣子 */
const D33_LOWER = [
  ['squat', '深蹲或腿推', 'compound', '6–10', '膝蓋順著腳尖方向，蹲到大腿與地面平行或更低。', 'leg-press'],
  ['rdl', '羅馬尼亞硬舉（髖鉸鏈）', 'compound', '6–10', '屁股往後推、背打直，槓貼著腿下到小腿中段。', null],
  ['leg-press-calf-press', '腿推機小腿推', 'isolation', '10–15', '不用提踵機：坐上腿推機，前腳掌踩踏板下緣、腳跟懸空，膝蓋伸直但不鎖死。腳跟往下沉到最深停 2 秒，再用腳尖推到最高。安全卡榫一直鎖著，腳踩不穩就減重。', null],
  ['adductor-machine', '內收肌器械', 'isolation', '10–15', '慢慢打開到有拉伸感，再夾緊回來。', null],
  ['leg-curl', '腿後彎舉', 'isolation', '10–15', '腳跟往屁股勾，頂端停一下，慢慢放。', null],
  ['leg-extension', '腿前伸展', 'isolation', '10–15', '伸直時夾緊大腿前側，放下時不要甩。', null]
];
const draftEx = ([id, name, kind, reps, cue, alt], extra = {}) => ({ id, name, kind, reps, cue, alt, swappedFrom: null, suggestion: '第一次：選一個能做到次數範圍下限、還留 1–2 下餘力的重量。', last: null, sets: [{ weight: 0, reps: 0, done: false }, { weight: 0, reps: 0, done: false }], ...extra });
function seedWith(gym) {
  const st = JSON.parse(readFixture('v4-no-nutrition.json'));
  st.v4.gym = { ...st.v4.gym, ...gym };
  return seedState(JSON.stringify(st));
}
async function doAllSets(page, weight = '20', reps = '10') {
  const rows = page.locator('#session tr[data-si]');
  const n = await rows.count();
  for (let i = 0; i < n; i++) {
    const r = rows.nth(i);
    const w = r.locator('input[data-k=weight]');
    if (await w.count()) await w.fill(weight);
    await r.locator('input[data-k=reps]').fill(reps);
    await r.locator('.ok').click();
  }
  return n;
}
async function expectShortLink(loc, id) {
  await expect(loc).toHaveAttribute('href', SHORT(id));
  await expect(loc).toHaveAttribute('target', '_blank');
  await expect(loc).toHaveAttribute('rel', /noopener/);
}
async function expectNoSearch(page, where) {
  await expect(page.locator('a[href*="search_query"]'), `${where} search_query`).toHaveCount(0);
  await expect(page.locator('a[href*="youtube.com/results"]'), `${where} results`).toHaveCount(0);
}

test('QA-LS0 資料重算：腿日 6 格、第 3 格是分腿蹲（compound／legs／2–3／8–12）、沒有小腿；預估 2190 秒；上半身 2555、居家 2640 不變', () => {
  const lower = GYM.templates.lower;
  expect(lower.map((e) => e.name)).toEqual(LOWER_NAMES);
  const b = lower[2];
  expect([b.id, b.kind, b.muscle, b.sets, b.reps]).toEqual(['bulgarian-split-squat', 'compound', 'legs', '2–3', '8–12']);
  expect(b.cue).toContain('每一邊');
  expect(lower.filter((e) => e.muscle === 'calves')).toEqual([]);
  expect(JSON.stringify(lower)).not.toMatch(/小腿推|提踵|calf/);
  const sec = myEstimateSec(lower);
  console.log(`[QA observed] 腿日預估 ${sec} 秒＝${(sec / 60).toFixed(2)} 分（四捨五入 ${Math.round(sec / 60)}）`);
  expect(sec).toBe(2190);
  expect(myEstimateSec(GYM.templates.upper)).toBe(2555);
  expect(myEstimateSec(GYM.templates.home, true), '居家用居家休息秒數').toBe(2640);
  // 換成任一弓箭步備用（都是複合）時間不變；換成腿前伸展的備用不影響分腿蹲
  for (const alt of SWAPS.gym['bulgarian-split-squat']) expect(myEstimateSec(lower.map((e) => (e.id === b.id ? alt : e))), alt.id).toBe(2190);
  // 腿日不再有小腿推的備用表；分腿蹲的備用都是同一動作模式＋健身房器材
  expect(SWAPS.gym['leg-press-calf-press']).toBeUndefined();
  expect(SWAPS.gym['bulgarian-split-squat'].map((a) => a.id)).toEqual(BSS_ALTS);
  for (const a of SWAPS.gym['bulgarian-split-squat']) {
    expect(a.name, a.id).toMatch(LUNGE);
    expect(a.cue, `${a.id} 器材只用啞鈴（或空手）`).toMatch(/啞鈴/);
    expect(a.cue, a.id).not.toMatch(/彈力帶|壺鈴|TRX|跳箱/);
  }
  expect(SWAPS.gym['leg-extension'].map((a) => a.id)).toEqual(LE_ALTS);
  for (const a of SWAPS.gym['leg-extension']) expect(a.name, a.id).not.toMatch(LUNGE);
});

test('QA-LS1 375px：健身房 → 腿日課表卡（第 3 格保加利亞分腿蹲、約 37 分、改版說明寫換了什麼和為什麼、縮圖開 Short）→ 分腿蹲換動作面板 → 腿前伸展換動作面板；截圖、不橫捲', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  const body = page.locator('#gym-body');
  await expect(body.locator('.card-title').first()).toHaveText('下一次：Lower A');
  await expect(body.locator('.card-sub').first()).toHaveText('腿日 · 6 個動作 · 本週 0/4');
  await expect(body.locator('.card-meta')).toHaveText(`約 ${Math.round(myEstimateSec(GYM.templates.lower) / 60)} 分`);
  await expect(body.locator('.card-meta')).toHaveText('約 37 分');
  const list = body.locator('.list').first();
  const names = await list.locator('.row .t').allInnerTexts();
  expect(names.map((t) => t.replace(/^\d+\.\s*/, '').trim())).toEqual(LOWER_NAMES);
  await expect(list).not.toContainText('小腿');
  await expect(list).not.toContainText('提踵');
  const row = list.locator('.row').nth(2);
  await expect(row.locator('.s').first()).toHaveText('2–3 組 × 8–12 下 · 複合');
  await expectShortLink(row.locator('a.thumb'), 'bulgarian-split-squat');
  await expect(row.locator('a.thumb img')).toHaveAttribute('src', THUMB('bulgarian-split-squat'));
  await expectShortLink(row.locator('a.video-link').first(), 'bulgarian-split-squat');
  await expect(list.locator('a.thumb[href^="https://www.youtube.com/shorts/"]')).toHaveCount(6);
  const note = body.locator('.change-note');
  await expect(note).toContainText('小腿推換成保加利亞分腿蹲'); // 換了什麼
  await expect(note).toContainText('理由'); // 為什麼
  await expect(note).toContainText('單腳');
  await expect(note).toContainText('34→37 分'); // 新時間
  await expect(note).toContainText('前弓箭步、行走弓箭步、啞鈴後跨弓箭步');
  const t = await boxOf(row.locator('a.thumb')), sb = await boxOf(row.locator('[data-list-swap]'));
  console.log(`[QA observed] 分腿蹲縮圖 ${t.w}×${t.h}、換鈕 ${sb.w}×${sb.h}`);
  expect(t.w >= 44 && t.h >= 44).toBe(true);
  expect(sb.w >= 44 || sb.h >= 44).toBe(true);
  await noHorizontalScroll(page);
  await expectNoSearch(page, '腿日課表卡');
  await page.locator('#gym-body section.card').filter({ has: page.locator('.card-meta') }).screenshot({ path: SHOT('lower-card') });
  await page.locator('#gym-body section.card').filter({ has: page.locator('.list') }).first().screenshot({ path: SHOT('lower-list') });

  // 分腿蹲換動作面板
  await page.click('[data-list-swap="bulgarian-split-squat"]');
  const panel = body.locator('.swap-panel');
  await expect(panel.locator('.swap-opt[data-alt]')).toHaveCount(3);
  expect(await panel.locator('.swap-opt[data-alt]').evaluateAll((els) => els.map((e) => e.dataset.alt))).toEqual(BSS_ALTS);
  const metas = await panel.locator('.swap-opt[data-alt] .swap-meta').allInnerTexts();
  expect(metas.map((s) => s.trim())).toEqual(['2–3 組 × 8–12 下 · 複合', '2–3 組 × 8–12 下 · 複合', '2–3 組 × 8–12 下 · 複合']);
  for (const c of await panel.locator('.swap-opt[data-alt] .swap-cue').allInnerTexts()) expect(c).toContain('每一邊');
  const demos = panel.locator('.swap-demo a');
  await expect(demos).toHaveCount(3);
  for (const [i, id] of BSS_ALTS.entries()) await expectShortLink(demos.nth(i), id);
  for (const a of await demos.all()) { const s = await boxOf(a); expect(s.w >= 44 || s.h >= 44, `示範連結 ${s.w}×${s.h}`).toBe(true); }
  await noHorizontalScroll(page);
  await expectNoSearch(page, '分腿蹲換動作面板');
  await panel.scrollIntoViewIfNeeded();
  await page.locator('#gym-body section.card').filter({ has: page.locator('.list') }).first().screenshot({ path: SHOT('bss-swap-panel') });
  await page.click('[data-list-swap="bulgarian-split-squat"]');

  // 腿前伸展換動作面板：沒有分腿蹲或弓箭步
  await page.click('[data-list-swap="leg-extension"]');
  const lp = body.locator('.swap-panel');
  expect(await lp.locator('.swap-opt[data-alt]').evaluateAll((els) => els.map((e) => e.dataset.alt))).toEqual(LE_ALTS);
  for (const n of await lp.locator('.swap-opt[data-alt] .swap-name').allInnerTexts()) expect(n).not.toMatch(LUNGE);
  for (const [i, id] of LE_ALTS.entries()) await expectShortLink(lp.locator('.swap-demo a').nth(i), id);
  await noHorizontalScroll(page);
  await expectNoSearch(page, '腿前伸展換動作面板');
  await lp.scrollIntoViewIfNeeded();
  await page.locator('#gym-body section.card').filter({ has: page.locator('.list') }).first().screenshot({ path: SHOT('leg-ext-swap-panel') });
});

test('QA-LS2 375px：開腿日課做完（不換動作）→ 分腿蹲課程卡（口令、Short）→ 12 組全勾 → 完整 +100 XP；紀錄的第 3 個動作是 bulgarian-split-squat', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  await page.click('#gym-start');
  const cards = page.locator('#session .ex');
  await expect(cards).toHaveCount(6);
  const card = cards.nth(2);
  await expect(card.locator('.name')).toHaveText('保加利亞分腿蹲');
  await expect(card.locator('.sub')).toContainText('8–12 下');
  await expect(card.locator('.sub')).toContainText('後腳腳背放在長椅上');
  await expect(card.locator('.sub')).toContainText('兩個啞鈴加起來');
  await expectShortLink(card.locator('.ex-head a.thumb'), 'bulgarian-split-squat');
  await expect(card.locator('[data-swap]')).toHaveCount(1);
  await expect(page.locator('#session')).not.toContainText('小腿推');
  await noHorizontalScroll(page);
  await card.screenshot({ path: SHOT('session-bss-card') });
  const before = await gymXp(page);
  expect(await doAllSets(page)).toBe(12);
  await page.click('#ss-finish');
  await expect(page.locator('#sheet')).toBeVisible();
  await expect(page.locator('#sheet')).toContainText('12 / 12');
  await expect(page.locator('#sheet')).not.toContainText('部分完成');
  await expect(page.locator('#sheet .big')).toContainText('+100 XP');
  await page.click('#gs-ok');
  expect(await gymXp(page) - before).toBe(100);
  const v4 = await liveV4(page);
  expect(v4.gym.draft).toBeNull();
  const s = v4.gym.sessions.at(-1);
  expect(s.exercises.map((e) => e.id)).toEqual(GYM.templates.lower.map((e) => e.id));
  expect(s.exercises[2].sets.every((x) => x.done && x.weight === 20 && x.reps === 10)).toBe(true);
});

test('QA-LS3 進行中把分腿蹲換成啞鈴後跨弓箭步 → 課程卡（已替換、Short）→ 做完 +100 XP；換動作對應記住，下次課表預覽也是它、時間不變', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  await page.click('#gym-start');
  const card = () => page.locator('#session .ex').nth(2);
  await card().locator('[data-swap]').click();
  const sp = page.locator('#session .swap-panel');
  expect(await sp.locator('.swap-opt[data-alt]').evaluateAll((els) => els.map((e) => e.dataset.alt))).toEqual(BSS_ALTS);
  for (const [i, id] of BSS_ALTS.entries()) await expectShortLink(sp.locator('.swap-demo a').nth(i), id);
  await noHorizontalScroll(page);
  await sp.locator('.swap-opt[data-alt="db-reverse-lunge"]').click();
  await expect(card().locator('.name')).toContainText('啞鈴後跨弓箭步');
  await expect(card().locator('.name')).toContainText('已替換');
  await expectShortLink(card().locator('.ex-head a.thumb'), 'db-reverse-lunge');
  await expect(card().locator('.ex-head a.thumb img')).toHaveAttribute('src', THUMB('db-reverse-lunge'));
  await expect(card().locator('.sub')).toContainText('往後退一大步');
  const before = await gymXp(page);
  expect(await doAllSets(page)).toBe(12);
  await page.click('#ss-finish');
  await expect(page.locator('#sheet')).toContainText('12 / 12');
  await page.click('#gs-ok');
  expect(await gymXp(page) - before).toBe(100);
  const v4 = await liveV4(page);
  // 完成的紀錄只留 id／name／kind／sets（swappedFrom 不寫進紀錄是既有行為，D34 前就這樣）
  expect(v4.gym.sessions.at(-1).exercises[2].id).toBe('db-reverse-lunge');
  expect(v4.gym.swaps).toEqual({ 'bulgarian-split-squat': 'db-reverse-lunge' });
  // 下一堂腿日（Lower B）的預覽：第 3 格仍是啞鈴後跨弓箭步、約 37 分
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  await expect(page.locator('#gym-body .section-title').first()).toContainText('Lower B 課表');
  const row = page.locator('#gym-body .list').first().locator('.row').nth(2);
  await expect(row).toContainText('啞鈴後跨弓箭步');
  await expect(row).toContainText('已替換');
  await expect(page.locator('#gym-reset-swaps')).toHaveText('全部換回原動作（1 項已換）');
});

test('QA-LS4 舊資料：D33 進行中的腿日（小腿推已換成腳尖農夫走、腿前伸展已換成分腿蹲）→ 不白屏、可繼續；失效的小腿格沒有換鈕；分腿蹲格可換回腿前伸展；做完 +100 XP', async ({ page }) => {
  const exs = D33_LOWER.map((r) => draftEx(r));
  exs[2] = draftEx(['tiptoe-farmer-walk', '腳尖農夫走', 'isolation', '10–15', '不是提踵：雙手各提一個重啞鈴，踮著腳尖走，腳跟全程不落地。次數＝每隻腳的步數（左右合計 20–30 步）。', null], { swappedFrom: 'leg-press-calf-press' });
  exs[5] = draftEx(['bulgarian-split-squat', '保加利亞分腿蹲', 'compound', '6–10', '後腳放椅子上，前腳蹲到大腿與地面平行。', null], { swappedFrom: 'leg-extension' });
  const swaps = { 'leg-press-calf-press': 'tiptoe-farmer-walk', 'leg-extension': 'bulgarian-split-squat' };
  await openApp(page, { seed: seedWith({ swaps, draft: { id: 'old-d33-lower', date: DATE, label: 'Lower A', type: 'lower', startedAt: `${DATE}T07:00:00+09:00`, finishedAt: null, exercises: exs } }) });
  await expect(page.locator('#boot-error')).toHaveCount(0);
  await gotoTab(page, 's-gym');
  await expect(page.locator('#gym-body')).toContainText('進行中：Lower A');
  // 兩個舊對應都已失效：不算「已換」
  await expect(page.locator('#gym-reset-swaps')).toHaveCount(0);
  await page.click('#gym-resume');
  const cards = page.locator('#session .ex');
  await expect(cards).toHaveCount(6);
  await expect(cards.nth(2).locator('.name')).toContainText('腳尖農夫走');
  await expect(cards.nth(2).locator('[data-swap]'), '原動作（小腿推）已不在課表 → 沒有換鈕').toHaveCount(0);
  await expectShortLink(cards.nth(2).locator('.ex-head a.thumb'), 'tiptoe-farmer-walk'); // 影片登錄保留
  await expect(cards.nth(5).locator('.name')).toContainText('保加利亞分腿蹲');
  await expect(cards.nth(5).locator('.name')).toContainText('已替換');
  await expectShortLink(cards.nth(5).locator('.ex-head a.thumb'), 'bulgarian-split-squat');
  await noHorizontalScroll(page);
  await page.screenshot({ path: SHOT('old-d33-draft'), fullPage: false });
  // 分腿蹲格（原動作腿前伸展還在課表）→ 面板有「換回原動作：腿前伸展」＋ 3 個新備用 → 換回
  await cards.nth(5).locator('[data-swap]').click();
  const sp = page.locator('#session .swap-panel');
  await expect(sp.locator('.swap-opt[data-restore]')).toContainText('換回原動作：腿前伸展');
  expect(await sp.locator('.swap-opt[data-alt]').evaluateAll((els) => els.map((e) => e.dataset.alt))).toEqual(LE_ALTS);
  await sp.locator('.swap-opt[data-restore]').click();
  await expect(cards.nth(5).locator('.name')).toHaveText('腿前伸展');
  const before = await gymXp(page);
  const n = await doAllSets(page);
  expect(n).toBe(12);
  await page.click('#ss-finish');
  await expect(page.locator('#sheet')).toContainText(`${n} / ${n}`);
  await expect(page.locator('#sheet')).not.toContainText('部分完成');
  await page.click('#gs-ok');
  expect(await gymXp(page) - before).toBe(100);
  const v4 = await liveV4(page);
  expect(v4.gym.draft).toBeNull();
  expect(v4.gym.sessions.at(-1).exercises.map((e) => e.id)).toEqual(['squat', 'rdl', 'tiptoe-farmer-walk', 'adductor-machine', 'leg-curl', 'leg-extension']);
  // 換回腿前伸展後只剩失效的小腿推對應：資料不偷刪、也不算「已換」
  expect(v4.gym.swaps).toEqual({ 'leg-press-calf-press': 'tiptoe-farmer-walk' });
  await gotoTab(page, 's-gym');
  await expect(page.locator('#gym-reset-swaps')).toHaveCount(0);
  // 進度頁照常（舊動作名稱留在紀錄裡）
  await gotoTab(page, 's-progress');
  await expect(page.locator('#s-progress')).toContainText('腳尖農夫走');
});

test('QA-LS5 舊資料：D33 進行中的腿日（腿推機小腿推原樣）＋舊對應（小腿推→原地彈跳、腿前伸展→前弓箭步）→ 小腿推口令與示範照常、做完 +100 XP；之後的腿日是新課表、舊對應不生效也不刪', async ({ page }) => {
  const swaps = { 'leg-press-calf-press': 'pogo-hop', 'leg-extension': 'forward-lunge' };
  await openApp(page, { seed: seedWith({ swaps, draft: { id: 'old-d33-plain', date: DATE, label: 'Lower A', type: 'lower', startedAt: `${DATE}T07:00:00+09:00`, finishedAt: null, exercises: D33_LOWER.map((r) => draftEx(r)) } }) });
  await expect(page.locator('#boot-error')).toHaveCount(0);
  await gotoTab(page, 's-gym');
  await page.click('#gym-resume');
  const card = page.locator('#session .ex').nth(2);
  await expect(card.locator('.name')).toHaveText('腿推機小腿推');
  await expect(card.locator('.sub')).toContainText('前腳掌踩踏板下緣');
  await expectShortLink(card.locator('.ex-head a.thumb'), 'leg-press-calf-press');
  await expect(card.locator('[data-swap]')).toHaveCount(0);
  const before = await gymXp(page);
  await doAllSets(page, '100', '12');
  await page.click('#ss-finish');
  await expect(page.locator('#sheet')).toContainText('12 / 12');
  await page.click('#gs-ok');
  expect(await gymXp(page) - before).toBe(100);
  const v4 = await liveV4(page);
  expect(v4.gym.sessions.at(-1).exercises[2].id).toBe('leg-press-calf-press');
  expect(v4.gym.swaps).toEqual(swaps);
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  const list = page.locator('#gym-body .list').first();
  const names = await list.locator('.row .t').allInnerTexts();
  expect(names.map((t) => t.replace(/^\d+\.\s*/, '').trim())).toEqual(LOWER_NAMES);
  await expect(list.locator('.tag', { hasText: '已替換' })).toHaveCount(0);
  await expect(page.locator('#gym-reset-swaps')).toHaveCount(0);
  await expect(page.locator('#gym-body')).toContainText('今天完成了：Lower A');
});

test('QA-LS6 舊資料：以前把腿前伸展換成分腿蹲做過（24 kg × 12、12）→ 新課表的分腿蹲預填 24 kg／12 下、「上次」顯示、建議照腿日 +5 kg', async ({ page }) => {
  const hist = { id: 'h-bss', date: '2026-09-28', label: 'Lower B', type: 'lower', startedAt: '2026-09-28T18:00:00+09:00', finishedAt: '2026-09-28T19:00:00+09:00',
    exercises: [
      { id: 'squat', name: '深蹲或腿推', kind: 'compound', sets: [{ weight: 60, reps: 8, done: true }, { weight: 60, reps: 8, done: true }] },
      { id: 'leg-press-calf-press', name: '腿推機小腿推', kind: 'isolation', sets: [{ weight: 100, reps: 12, done: true }, { weight: 100, reps: 12, done: true }] },
      { id: 'bulgarian-split-squat', name: '保加利亞分腿蹲', kind: 'compound', swappedFrom: 'leg-extension', sets: [{ weight: 24, reps: 12, done: true }, { weight: 24, reps: 12, done: true }] }
    ] };
  await openApp(page, { seed: seedWith({ sessions: [hist], swaps: { 'leg-extension': 'bulgarian-split-squat' } }) });
  await gotoTab(page, 's-gym');
  await page.click('[data-gym-type="lower"]');
  await page.click('#gym-start');
  const cards = page.locator('#session .ex');
  await expect(cards).toHaveCount(6);
  expect((await cards.locator('.name').allInnerTexts()).map((t) => t.trim())).toEqual(LOWER_NAMES);
  const card = cards.nth(2);
  const rows = card.locator('tr[data-si]');
  await expect(rows).toHaveCount(2);
  for (let i = 0; i < 2; i++) {
    await expect(rows.nth(i).locator('input[data-k=weight]')).toHaveValue('24');
    await expect(rows.nth(i).locator('input[data-k=reps]')).toHaveValue('12');
    await expect(rows.nth(i).locator('.prev')).toHaveText('24×12');
  }
  await expect(card.locator('.sugg')).toContainText('加 5 kg（29 kg）');
  // 舊的「腿前伸展→分腿蹲」對應已失效：第 6 格是腿前伸展，沒有預填分腿蹲的重量
  await expect(cards.nth(5).locator('.name')).toHaveText('腿前伸展');
  await expect(cards.nth(5).locator('tr[data-si]').first().locator('.prev')).toHaveText('—');
  await expect(page.locator('#session .ex', { hasText: '保加利亞分腿蹲' })).toHaveCount(1);
});

for (const fx of ['v1-minimal.json', 'v2-real.json', 'v3.json', 'v3-reverted-to-v2.json', 'v3-v2a-reverted-to-v2.json', 'v4-no-nutrition.json']) {
  test(`QA-LS7 fixture ${fx}：腿日課表卡是新課表（分腿蹲、約 37 分）、開兩次結果相同`, async ({ page }) => {
    await openApp(page, { seed: seedState(readFixture(fx)) });
    await expect(page.locator('#boot-error')).toHaveCount(0);
    await gotoTab(page, 's-gym');
    await page.click('[data-gym-type="lower"]');
    await expect(page.locator('#gym-body .card-meta')).toHaveText('約 37 分');
    const row = page.locator('#gym-body .list').first().locator('.row').nth(2);
    await expect(row).toContainText('保加利亞分腿蹲');
    const first = await page.locator('#gym-body').innerText();
    const v4a = await liveV4(page);
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    await gotoTab(page, 's-gym');
    expect(await page.locator('#gym-body').innerText()).toBe(first);
    expect(await liveV4(page)).toEqual(v4a);
  });
}
