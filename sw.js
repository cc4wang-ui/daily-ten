/* Daily Ten — Service Worker (cache-first, offline-capable)
   改版時把 CACHE 版本號 +1；新增檔案要加進 ASSETS（CI 的 check-repo 會檢查）。舊 cache 會在 activate 時自動清掉。
   自動更新（D23）：新版啟用後通知每個開著的頁面。新版頁面回覆 DT_UPDATE_ACK，等閒置（不在訓練中）時自己重新載入；
   舊版頁面不認得通知，3 秒後由這裡直接重新導向同一網址，讓舊程式也能換成新版（瀏覽器不支援時就等下次開啟）。 */
'use strict';
const CACHE = 'daily-ten-v51';
const ACK_TIMEOUT_MS = 3000;
const ASSETS = [
  './',
  './icon-192.png',
  './icon-512.png',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './css/tokens.css',
  './data/achievements.json',
  './data/coach.json',
  './data/explore.json',
  './data/game.json',
  './data/gym.json',
  './data/nutrition.json',
  './data/stretch.json',
  './data/swaps.json',
  './data/videos.json',
  './data/vitality.json',
  './js/app.js',
  './js/game/core.js',
  './js/game/explore.js',
  './js/game/gym.js',
  './js/game/nutrition.js',
  './js/game/rhythm.js',
  './js/game/swap.js',
  './js/game/vitality.js',
  './js/state/backup.js',
  './js/state/migrate.js',
  './js/state/schema.js',
  './js/state/store.js',
  './js/state/time.js',
  './js/state/v4.js',
  './js/ui/backup.js',
  './js/ui/celebrate.js',
  './js/ui/dom.js',
  './js/ui/explore.js',
  './js/ui/gym.js',
  './js/ui/home.js',
  './js/ui/icons.js',
  './js/ui/model.js',
  './js/ui/nav.js',
  './js/ui/nutrition.js',
  './js/ui/meal-photo.js',
  './js/ui/progress.js',
  './js/ui/relocate.js',
  './js/ui/rhythm-audio.js',
  './js/ui/rhythm-view.js',
  './js/ui/settings.js',
  './js/ui/stretch.js',
  './js/ui/toast.js',
  './js/ui/update.js',
  './js/ui/videos.js',
  './js/ui/vitality.js',
  './js/ui/vitality-guide.js',
];

/* 預快取：每個檔的網址加上 ?v=<版號> 再抓，存回原本的網址。
   為什麼：cache:'reload' 只繞過瀏覽器的 HTTP 快取，繞不過 CDN。剛部署完的幾分鐘內，CDN 可能還回舊檔；
   舊檔一旦被存進新版的快取，App 會顯示新版號卻跑舊程式，而且不會自己好（2026-12-05 v44 實際發生）。
   加了版號的網址在 CDN 上是新的 key，一定回源站拿最新的。任何一個檔不是 200 就整個安裝失敗，下次再試。 */
const BUST = `v=${CACHE.replace('daily-ten-', '')}`;
async function precache() {
  const c = await caches.open(CACHE);
  await Promise.all(ASSETS.map(async (u) => {
    const res = await fetch(new Request(`${u}${u.includes('?') ? '&' : '?'}${BUST}`, { cache: 'reload' }));
    if (!res || res.status !== 200) throw new Error(`precache ${u}: ${res && res.status}`);
    await c.put(new Request(u), res);
  }));
}
self.addEventListener('install', (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

/* 通知一個頁面「新版已就緒」：新版頁面回 ACK 自己處理；舊版頁面沒回應就直接重新導向 */
function announce(client) {
  return new Promise((resolve) => {
    let acked = false;
    try {
      const ch = new MessageChannel();
      ch.port1.onmessage = (ev) => {
        if (ev.data && ev.data.type === 'DT_UPDATE_ACK') { acked = true; resolve(); }
      };
      client.postMessage({ type: 'DT_UPDATE_READY', version: CACHE }, [ch.port2]);
    } catch (err) { /* 不支援 MessageChannel：當作舊版頁面處理 */ }
    setTimeout(() => {
      if (acked) return;
      // 不 await：導覽請求要等 activate 結束才會送出，等待會互相卡住
      try { if (typeof client.navigate === 'function') client.navigate(client.url).catch(() => {}); } catch (err) {}
      resolve();
    }, ACK_TIMEOUT_MS);
  });
}

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter((k) => k.startsWith('daily-ten-v') && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    if (!old.length) return; // 第一次安裝：頁面本來就是最新版，不用重新載入
    const clients = await self.clients.matchAll({ type: 'window' });
    await Promise.all(clients.map(announce));
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req)
        .then((res) => {
          // 順手把新抓到的同源資源存起來，之後也能離線
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => {
          // 離線且沒 cache：導覽請求一律回 index.html（SPA fallback）
          if (req.mode === 'navigate') return caches.match('./index.html');
        });
    })
  );
});
