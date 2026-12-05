/* Service Worker 預快取（node --test，用 vm 跑 sw.js）。
   防的 bug（2026-12-05，v44）：剛部署完 CDN 還回舊檔，舊檔被存進新版快取 → App 顯示新版號卻跑舊程式，而且不會自己好。
   做法：預快取的每個請求都要帶 ?v=<版號>（CDN 上是新的 key），存回不帶版號的網址；任何一個檔不是 200 就整個安裝失敗。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SRC = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const VER = /const CACHE = 'daily-ten-(v\d+)'/.exec(SRC)[1];

/* 假 CDN：沒帶 ?v= 的網址回「舊檔」，帶了才回「新檔」；fail 指定的路徑回 404 */
function runInstall({ fail = null } = {}) {
  const store = new Map(), fetched = [], handlers = {};
  let skipped = false;
  class Req { constructor(url, init = {}) { this.url = url; this.cache = init.cache || 'default'; } }
  const ctx = {
    Request: Req,
    fetch: async (req) => {
      fetched.push(req);
      const [path, q] = req.url.split('?');
      if (fail && path === fail) return { status: 404 };
      return { status: 200, body: q === `v=${VER}` ? `new:${path}` : `stale:${path}` };
    },
    caches: { open: async () => ({ put: async (req, res) => { store.set(req.url, res.body); } }), keys: async () => [], match: async () => undefined },
    self: { addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting: () => { skipped = true; }, clients: { claim: async () => {}, matchAll: async () => [] } },
    setTimeout, Promise, MessageChannel: class {}, console
  };
  vm.runInNewContext(SRC, ctx);
  let done;
  handlers.install({ waitUntil: (p) => { done = p; } });
  return { done, store, fetched, skipped: () => skipped, assets: Array.from(vm.runInNewContext(`${SRC}; ASSETS`, { ...ctx, self: { addEventListener() {} } })) };
}

test('預快取：每個請求都帶版號並繞過 HTTP 快取；CDN 回舊檔也不會被存進新版快取', async () => {
  const r = runInstall();
  await r.done;
  assert.ok(r.assets.length >= 50);
  assert.equal(r.fetched.length, r.assets.length);
  for (const req of r.fetched) { assert.ok(req.url.endsWith(`?v=${VER}`), req.url); assert.equal(req.cache, 'reload'); }
  assert.deepEqual([...r.store.keys()].sort(), r.assets.slice().sort(), '存回不帶版號的網址');
  for (const [url, body] of r.store) assert.equal(body, `new:${url}`, `${url} 不可以是舊檔`);
  assert.equal(r.skipped(), true);
});

test('預快取：任何一個檔不是 200 → 安裝失敗，不啟用新版', async () => {
  const r = runInstall({ fail: './js/ui/settings.js' });
  await assert.rejects(r.done, /precache .\/js\/ui\/settings\.js: 404/);
  assert.equal(r.skipped(), false);
});
