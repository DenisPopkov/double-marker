// This worker controls the offline library only. Its asset list is generated
// from the finished public shell, after private resources have been removed.
const cacheName = 'dm-public-offline-' + '__REVISION__';
const home = '/school/offline/';
const assets = new Set(/*PUBLIC_SHELL*/ []);
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      const urls = Array.from(
        assets,
        (url) => new Request(url, { credentials: 'omit', cache: 'reload', redirect: 'error' }),
      );
      await cache.addAll(urls);
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((v) => v.startsWith('dm-public-offline-') && v !== cacheName).map((v) => caches.delete(v)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !assets.has(url.pathname)) return;
  // A book link opens the very same public shell. Never cache a personalized
  // URL, API response, book, audio file or private download.
  if (url.search && !(req.mode === 'navigate' && url.pathname === home && /^\?book=p(?:\d{2}|100)$/.test(url.search)))
    return;
  if (req.mode === 'navigate' && url.pathname !== home) return;
  event.respondWith(
    (async () => {
      const cached = await (await caches.open(cacheName)).match(url.pathname);
      return cached || fetch(req);
    })(),
  );
});
