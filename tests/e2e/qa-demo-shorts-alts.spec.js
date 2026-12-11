/* qa-checker：demo-shorts 範圍二（runs/demo-shorts/contract.md「範圍二」）獨立驗收——換動作清單 77 個備用動作（健身房 53、伸展 24）補上的 Short。
   只透過畫面操作，不改 localStorage、不攔網路。對每一個入口檢查「網址＝data/videos.json 登錄的那支 /shorts/<id>」：
   健身房三種課表（上半身、腿日、居家）每個動作的換動作清單（預覽與進行中兩處）、換過去以後預覽列與進行中課程卡的縮圖；
   伸展每個項目的換動作清單、換過去以後清單列的縮圖。全程 0 個 YouTube 搜尋連結。
   D34（2026-12-11，runs/leg-split-squat/contract.md）：腿推機小腿推換成保加利亞分腿蹲。分腿蹲從腿前伸展的備用變成課表動作，
   小腿推的 3 個備用移出備用表，新增 4 個備用（行走弓箭步、啞鈴後跨弓箭步、西斯深蹲、腳跟墊高高腳杯深蹲）。
   QA-ALT1 的數量改成 D34 後的等價預期：範圍二的 53 個健身房備用扣掉升為課表動作的分腿蹲＝52，加 D34 的 4 個＝56；欄位檢查照原強度。
   QA-ALT2／ALT3／ALT4 由 swaps.json 動態產生，不用改。 */
import { test, expect, openApp, gotoTab, readRepo } from './helpers.js';

const VIDEOS = JSON.parse(readRepo('data/videos.json'));
const SWAPS = JSON.parse(readRepo('data/swaps.json'));
const VID = new Map(VIDEOS.items.map((v) => [v.id, v.youtubeId]));
const SHORT = (id) => { const y = VID.get(id); if (!y) throw new Error(`videos.json 沒有 ${id}`); return `https://www.youtube.com/shorts/${y}`; };
const THUMB = (id) => `https://i.ytimg.com/vi/${VID.get(id)}/hqdefault.jpg`;
const MODES = ['upper', 'lower', 'home'];
async function enterMode(page, mode) {
  if (mode === 'home') await page.click('[data-gym-place="home"]');
  else { await page.click('[data-gym-place="gym"]'); await page.click(`[data-gym-type="${mode}"]`); }
}
async function noSearch(page, where) {
  await expect(page.locator('a[href*="search_query"]'), `${where} search_query`).toHaveCount(0);
  await expect(page.locator('a[href*="youtube.com/results"]'), `${where} results`).toHaveCount(0);
}
/* 一個換動作清單：備用順序＝swaps.json；每個備用下面一個連結＝它自己的 Short；新分頁開 */
async function expectPanel(panel, origId, kind, where) {
  const want = SWAPS[kind][origId].map((a) => a.id);
  const alts = await panel.locator('.swap-opt[data-alt]').evaluateAll((els) => els.map((e) => e.dataset.alt));
  expect(alts, `${where} 備用順序`).toEqual(want);
  const links = panel.locator('.swap-demo a');
  await expect(links, `${where} 每個備用都有 Short 連結`).toHaveCount(want.length);
  const got = await links.evaluateAll((els) => els.map((a) => [a.getAttribute('href'), a.getAttribute('target'), a.getAttribute('rel'), a.textContent]));
  for (const [i, id] of want.entries()) {
    expect(got[i][0], `${where} ${id} 網址`).toBe(SHORT(id));
    expect(got[i][1], `${where} ${id} target`).toBe('_blank');
    expect(got[i][2], `${where} ${id} rel`).toMatch(/noopener/);
    expect(got[i][3], `${where} ${id} 連結文字含名稱`).toContain(SWAPS[kind][origId][i].name);
  }
  return want;
}

test('QA-ALT1 資料：每個備用都有 Short（/shorts 格式、youtubeId 不重複、欄位齊全）；範圍二健身房 53（D34 後 52，分腿蹲升為課表動作）＋D34 新增 4＋伸展 24', () => {
  /* 範圍二之前（main e78c7f7）就有 Short 的備用：D29 的腿推、平板臥推＋第 1 輪 D33 的 6 個 */
  const BEFORE = new Set(['leg-press', 'bench-press', 'face-pull', 'db-rear-delt-fly', 'cable-rear-delt-fly', 'tiptoe-farmer-walk', 'tibialis-raise', 'pogo-hop']);
  const gymAlt = new Set(Object.values(SWAPS.gym).flat().map((a) => a.id));
  const stAlt = new Set(Object.values(SWAPS.stretch).flat().map((a) => a.id));
  const byId = new Map(VIDEOS.items.map((v) => [v.id, v]));
  for (const id of [...gymAlt, ...stAlt]) {
    const v = byId.get(id);
    expect(v, `${id} 在 videos.json`).toBeTruthy();
    expect(v.youtubeId, id).toMatch(/^[A-Za-z0-9_-]{11}$/);
    for (const f of ['title', 'channel', 'viewsText', 'checkedAt']) expect(typeof v[f], `${id}.${f}`).toBe('string');
    expect(Number.isInteger(v.views) && v.views > 0, `${id}.views 精確數`).toBe(true);
    expect(Array.isArray(v.queries) && v.queries.length >= 2, `${id}.queries ≥2`).toBe(true);
    expect([v.shortsStatus, v.thumbnailStatus], `${id} 狀態`).toEqual([200, 200]);
    expect(Array.isArray(v.alternates), `${id}.alternates`).toBe(true);
    expect('demoQuery' in v, `${id} 沒有 demoQuery`).toBe(false);
  }
  const ids = VIDEOS.items.map((v) => v.youtubeId);
  expect(new Set(ids).size, 'youtubeId 不重複').toBe(ids.length);
  // 範圍二新增的＝健身房 53、伸展 24，合計 77。D34：分腿蹲升為課表動作（不再是備用）→ 範圍二剩 52；D34 新增 4 個備用
  const D34_NEW = ['walking-lunge', 'db-reverse-lunge', 'sissy-squat', 'heel-elevated-goblet-squat'];
  expect(gymAlt.has('bulgarian-split-squat'), '分腿蹲 D34 起是課表動作，不是備用').toBe(false);
  for (const id of D34_NEW) expect(gymAlt.has(id), `${id} 是 D34 新備用`).toBe(true);
  for (const id of ['tiptoe-farmer-walk', 'tibialis-raise', 'pogo-hop']) expect(gymAlt.has(id), `${id} D34 已移出備用表`).toBe(false);
  const newGym = [...gymAlt].filter((id) => !BEFORE.has(id) && !D34_NEW.includes(id));
  const newSt = [...stAlt].filter((id) => !BEFORE.has(id));
  console.log(`[QA observed] 範圍二備用（D34 後）：健身房 ${newGym.length}、伸展 ${newSt.length}；D34 新增 ${D34_NEW.length}；健身房備用合計 ${gymAlt.size}`);
  expect([newGym.length, newSt.length]).toEqual([52, 24]);
  expect(gymAlt.size).toBe(52 + D34_NEW.length + [...BEFORE].filter((id) => gymAlt.has(id)).length);
});

for (const mode of MODES) {
  test(`QA-ALT2 健身房 ${mode}：課表預覽每個動作的換動作清單都顯示各備用的 Short；逐一換過去，預覽列縮圖＋連結開該備用的 Short`, async ({ page }) => {
    await openApp(page);
    await gotoTab(page, 's-gym');
    await enterMode(page, mode);
    const body = page.locator('#gym-body');
    const ids = await body.locator('[data-list-swap]').evaluateAll((els) => els.map((e) => e.dataset.listSwap));
    expect(ids.length).toBeGreaterThan(0);
    let checked = 0;
    for (const [rowIdx, orig] of ids.entries()) {
      const row = () => body.locator('.list').first().locator('.row').nth(rowIdx);
      await page.click(`#gym-body [data-list-swap="${orig}"]`);
      const alts = await expectPanel(body.locator('.swap-panel'), orig, 'gym', `${mode} ${orig} 預覽清單`);
      for (const alt of alts) {
        if (!(await body.locator('.swap-panel').count())) await page.click(`#gym-body [data-list-swap="${orig}"]`);
        await body.locator(`.swap-panel .swap-opt[data-alt="${alt}"]`).click();
        await expect(row()).toContainText('已替換');
        await expect(row().locator('a.thumb'), `${alt} 預覽縮圖`).toHaveAttribute('href', SHORT(alt));
        await expect(row().locator('a.thumb img')).toHaveAttribute('src', THUMB(alt));
        await expect(row().locator('a.video-link').first()).toHaveAttribute('href', SHORT(alt));
        checked++;
      }
      await page.click(`#gym-body [data-list-swap="${orig}"]`);
      await body.locator('.swap-panel .swap-opt[data-restore]').click();
      await expect(row().locator('a.thumb')).toHaveAttribute('href', SHORT(orig));
    }
    console.log(`[QA observed] ${mode}：${ids.length} 個動作、換過 ${checked} 個備用`);
    await noSearch(page, `${mode} 預覽`);
  });

  test(`QA-ALT3 健身房 ${mode}：進行中課程卡的換動作清單顯示各備用的 Short；換成第一個備用後課程卡縮圖開它`, async ({ page }) => {
    await openApp(page);
    await gotoTab(page, 's-gym');
    await enterMode(page, mode);
    const ids = await page.locator('#gym-body [data-list-swap]').evaluateAll((els) => els.map((e) => e.dataset.listSwap));
    await page.click('#gym-start');
    const cards = page.locator('#session .ex');
    await expect(cards).toHaveCount(ids.length);
    for (const [i, orig] of ids.entries()) {
      const card = () => cards.nth(i);
      await expect(card().locator('.ex-head a.thumb')).toHaveAttribute('href', SHORT(orig));
      await card().locator('[data-swap]').click();
      const alts = await expectPanel(page.locator('#session .swap-panel'), orig, 'gym', `${mode} ${orig} 進行中清單`);
      await page.locator(`#session .swap-panel .swap-opt[data-alt="${alts[0]}"]`).click();
      await expect(card().locator('.name')).toContainText('已替換');
      await expect(card().locator('.ex-head a.thumb'), `${alts[0]} 課程卡縮圖`).toHaveAttribute('href', SHORT(alts[0]));
      await expect(card().locator('.ex-head a.thumb img')).toHaveAttribute('src', THUMB(alts[0]));
    }
    await noSearch(page, `${mode} 進行中`);
  });
}

test('QA-ALT4 伸展：每個項目逐一換成 3 個備用，清單列的縮圖＋連結都開該備用的 Short；全部換回', async ({ page }) => {
  await openApp(page);
  await gotoTab(page, 's-stretch');
  const body = page.locator('#stretch-body');
  const ids = await body.locator('[data-st-swap]').evaluateAll((els) => els.map((e) => e.dataset.stSwap));
  expect(ids.length).toBe(8);
  let checked = 0;
  for (const orig of ids) {
    const row = () => body.locator('.row', { has: page.locator(`[data-st-swap="${orig}"]`) }).first();
    for (const alt of SWAPS.stretch[orig].map((a) => a.id)) {
      await page.click(`#stretch-body [data-st-swap="${orig}"]`);
      await expectPanel(body.locator('.swap-panel'), orig, 'stretch', `伸展 ${orig}`);
      await body.locator(`.swap-panel .swap-opt[data-alt="${alt}"]`).click();
      await expect(row()).toContainText('已替換');
      await expect(row().locator('a.thumb'), `${alt} 伸展縮圖`).toHaveAttribute('href', SHORT(alt));
      await expect(row().locator('a.thumb img')).toHaveAttribute('src', THUMB(alt));
      await expect(row().locator('a.video-link').first()).toHaveAttribute('href', SHORT(alt));
      checked++;
    }
    await page.click(`#stretch-body [data-st-swap="${orig}"]`);
    await body.locator('.swap-panel .swap-opt[data-restore]').click();
  }
  expect(checked).toBe(24);
  await noSearch(page, '伸展');
});
