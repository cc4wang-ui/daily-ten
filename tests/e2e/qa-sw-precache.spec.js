/* qa-checker：Service Worker 預快取（2026-12-05「顯示 v44 卻跑舊程式」的修法）在真的瀏覽器裡驗。
   假 CDN：沒帶 query 的 /js/ui/settings.js 回「舊檔」（沒有 #set-vit），帶了 query 才回新檔——模擬剛部署完 CDN 還沒換檔。
   舊版＝目前的樹，CACHE 換成 daily-ten-v9001，settings.js 的活力訓練卡 id 改掉；新版＝目前的樹，CACHE 換成 daily-ten-v9002。
   QA-SW1：升級後拿到新檔、Cache Storage 只剩新版、key 不帶 query、localStorage 不變、離線可開。
   QA-SW2：有一個檔 404 → 安裝失敗、舊版照常、資料不變；修好後升級成功。
   QA-SW3 [已知問題]：安裝失敗（或還在安裝）時，設定頁的版本行已經顯示新版號。 */
import { test as base, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { contextOptions, makeDeployCopy, upgradePort, waitControlled, cacheNames, requestSwUpdate, dismissCelebrations, hideToast, swAssets, MAIN_KEY } from './helpers.js';

const OLD = 'daily-ten-v9001', NEW = 'daily-ten-v9002';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

function fakeCdn(port) {
  const cfg = { root: null, stale: {}, notFound: null, down: false, log: [] };
  const server = createServer(async (req, res) => {
    /* down：直接切斷連線。context.setOffline 管不到 Service Worker 自己發的請求，離線要連伺服器一起斷才算數 */
    if (cfg.down) { req.socket.destroy(); return; }
    const url = new URL(req.url, 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    try {
      if (cfg.notFound && cfg.notFound === path) throw new Error('404');
      let file;
      if (cfg.stale[path] && !url.search) { file = cfg.stale[path]; cfg.log.push(`${path} STALE`); } else {
        cfg.log.push(`${path}${url.search}`);
        if (path.endsWith('/')) path += 'index.html';
        file = normalize(join(cfg.root, path));
        if (!file.startsWith(cfg.root + sep)) { res.writeHead(403).end(); return; }
      }
      if (!(await stat(file)).isFile()) throw new Error('not a file');
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(await readFile(file));
    } catch { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found'); }
  });
  return new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () => ok({ cfg, origin: `http://127.0.0.1:${port}`, close: () => new Promise((r) => { server.closeAllConnections(); server.close(() => r()); }) }));
  });
}

const test = base.extend({
  // eslint-disable-next-line no-empty-pattern -- Playwright fixture 函式第一參數必須是物件解構
  site: async ({}, use, testInfo) => {
    const oldCopy = makeDeployCopy(OLD), newCopy = makeDeployCopy(NEW);
    const f = join(oldCopy.dir, 'js/ui/settings.js');
    const src = readFileSync(f, 'utf8');
    if (!src.includes('id="set-vit"')) throw new Error('settings.js 找不到 id="set-vit"，測試前提不成立');
    writeFileSync(f, src.replace('id="set-vit"', 'id="set-vit-old"'));
    const cdn = await fakeCdn(upgradePort(testInfo) + 40);
    await use({ cdn, oldDir: oldCopy.dir, newDir: newCopy.dir, staleSettings: f });
    await cdn.close();
    oldCopy.remove(); newCopy.remove();
  },
  appContext: async ({ browser }, use) => {
    const context = await browser.newContext(contextOptions({ serviceWorkers: 'allow' }));
    await context.route('https://i.ytimg.com/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
    await use(context);
    await context.close();
  }
});

const ready = (page) => page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 20_000 });
async function settingsState(page) {
  await ready(page);
  await hideToast(page).catch(() => {});
  await dismissCelebrations(page);
  await page.click('#h-settings');
  await expect(page.locator('#app-version')).toBeVisible();
  return page.evaluate(() => ({ version: document.getElementById('app-version').textContent, card: document.querySelectorAll('#set-vit').length, oldCard: document.querySelectorAll('#set-vit-old').length }));
}
/* 裝好舊版並留一筆紀錄（伸展打卡） */
async function installOld(context, site) {
  site.cdn.cfg.root = site.oldDir;
  const page = await context.newPage();
  await page.goto(`${site.cdn.origin}/index.html`);
  await ready(page);
  await waitControlled(page, OLD);
  await page.click('#tabs button[data-s="s-stretch"]');
  await page.click('#st-mark-full');
  await hideToast(page);
  await dismissCelebrations(page);
  await page.reload();
  expect(await settingsState(page)).toEqual({ version: 'App 版本 v9001', card: 0, oldCard: 1 });
  await page.click('#settings-back');
  return page;
}
const stored = (page) => page.evaluate((k) => localStorage.getItem(k), MAIN_KEY);

test('QA-SW1 CDN 對沒帶版號的 settings.js 回舊檔：升級後是新程式、只剩新快取、key 不帶 query、資料不變、離線可開', async ({ appContext, site }) => {
  const page = await installOld(appContext, site);
  const before = await stored(page);
  expect(before).toBeTruthy();

  site.cdn.cfg.root = site.newDir;
  site.cdn.cfg.stale = { '/js/ui/settings.js': site.staleSettings };
  site.cdn.cfg.log.length = 0;
  await page.evaluate(() => { window.__qaOldDoc = 1; });
  await requestSwUpdate(page);
  await waitControlled(page, NEW);
  await expect.poll(async () => { try { return await page.evaluate(() => window.__qaOldDoc === 1); } catch { return null; } }, { message: '頁面應自動重新載入（D23）' }).toBe(false);

  /* 預快取的請求全部帶版號；沒帶版號的 settings.js（會拿到舊檔）一次都沒被要過 */
  const settingsReqs = site.cdn.cfg.log.filter((l) => l.startsWith('/js/ui/settings.js'));
  expect(settingsReqs).toEqual(['/js/ui/settings.js?v=v9002']);

  expect(await settingsState(page)).toEqual({ version: 'App 版本 v9002', card: 1, oldCard: 0 });
  expect(await stored(page)).toBe(before);

  /* 快取的 key＝ASSETS（不帶 query），每一項都是 200、不是 redirect */
  const { assets } = swAssets();
  const want = assets.map((a) => new URL(a, `${site.cdn.origin}/`).href).sort();
  const entries = await page.evaluate(async (name) => {
    const c = await caches.open(name);
    const out = [];
    for (const r of await c.keys()) { const x = await c.match(r); out.push([r.url, x.status, x.redirected, x.type]); }
    return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }, NEW);
  expect(entries.map((e) => e[0])).toEqual(want);
  expect(entries.filter((e) => e[1] !== 200 || e[2] || e[3] !== 'basic')).toEqual([]);

  /* 離線：/index.html、/、帶 query 的啟動網址、不存在的路徑（SPA fallback）都開得起來，而且是新程式 */
  await appContext.setOffline(true);
  site.cdn.cfg.down = true;
  for (const path of ['/index.html', '/', '/index.html?source=pwa', '/no-such-page']) {
    const p = await appContext.newPage();
    await p.goto(`${site.cdn.origin}${path}`);
    expect(await settingsState(p), `離線開 ${path}`).toEqual({ version: 'App 版本 v9002', card: 1, oldCard: 0 });
    expect(await stored(p)).toBe(before);
    await p.close();
  }
  await appContext.setOffline(false);
  site.cdn.cfg.down = false;
  expect(await cacheNames(page)).toEqual([NEW]);
});

test('QA-SW2 新版有一個檔 404：安裝失敗、舊版照常可用（含離線）、資料不變；修好後升級成功', async ({ appContext, site }) => {
  const page = await installOld(appContext, site);
  const before = await stored(page);

  site.cdn.cfg.root = site.newDir;
  site.cdn.cfg.notFound = '/js/ui/vitality.js';
  await requestSwUpdate(page);
  await expect.poll(() => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !r.installing && !r.waiting && r.active.state; })).toBe('activated');
  const sw = await page.evaluate(() => navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL);
  expect(sw).toContain('/sw.js');
  await page.reload();
  const s = await settingsState(page);
  expect({ card: s.card, oldCard: s.oldCard }).toEqual({ card: 0, oldCard: 1 }); // 還是舊程式，沒有新舊混用
  expect(await stored(page)).toBe(before);
  await appContext.setOffline(true);
  site.cdn.cfg.down = true;
  await page.reload();
  await ready(page);
  await expect(page.locator('#hero-go')).toBeVisible();
  await appContext.setOffline(false);
  site.cdn.cfg.down = false;

  site.cdn.cfg.notFound = null;
  await page.reload();
  await ready(page);
  await requestSwUpdate(page);
  await waitControlled(page, NEW);
  await expect.poll(async () => { try { return (await settingsState(page)).card; } catch { return -1; } }, { timeout: 20_000 }).toBe(1);
  expect(await stored(page)).toBe(before);
});

test('QA-SW3 [已知問題] 新版安裝失敗時：設定頁的版本行不應顯示新版號（實際在跑的是舊程式）', async ({ appContext, site }) => {
  test.fail(true, '版本行讀 Cache Storage 最大的名字；安裝失敗或還在安裝時，新名字的快取已經存在（addAll 的舊做法也一樣）');
  const page = await installOld(appContext, site);
  site.cdn.cfg.root = site.newDir;
  site.cdn.cfg.notFound = '/js/ui/vitality.js';
  await requestSwUpdate(page);
  await expect.poll(() => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !r.installing && !r.waiting; })).toBe(true);
  await page.reload();
  const s = await settingsState(page);
  expect(s.oldCard).toBe(1);
  expect(s.version).toBe('App 版本 v9001');
});
