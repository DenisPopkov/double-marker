// This worker controls the offline library only. Its asset list is generated
// from the finished public shell, after private resources have been removed.
const cacheName = 'dm-public-offline-' + '3963a01ec1fd3842';
const home = "/double-marker/school/offline/";
const assets = new Set(["/double-marker/_astro/Offline.D1msFJEo.js","/double-marker/_astro/Site.DKh6IoPr.css","/double-marker/_astro/Site.astro_astro_type_script_index_0_lang.DvKmrnor.js","/double-marker/_astro/Stand.astro_astro_type_script_index_0_lang.BLsQyqJv.js","/double-marker/_astro/api.K3Fe73in.js","/double-marker/_astro/client.47jEy_4S.js","/double-marker/_astro/clock.DzGIq8RC.js","/double-marker/_astro/continuation.J2N_hV6s.js","/double-marker/_astro/editions.Clpz4oHw.js","/double-marker/_astro/file-size.BSgT3T5Z.js","/double-marker/_astro/host.BfPU04tU.js","/double-marker/_astro/jsx-runtime.CSEL2ejO.js","/double-marker/_astro/lens-7e38f992.BrWUs8KO.css","/double-marker/_astro/local.BXUrFOYA.js","/double-marker/_astro/pdf.BzFwEtQZ.js","/double-marker/_astro/pdf.worker.min.B5Yc7dP4.mjs","/double-marker/_astro/pdf.worker.min.DMNqwXBJ.js","/double-marker/_astro/preload-helper.BLiXno_S.js","/double-marker/_astro/profile.GCDtq-pE.js","/double-marker/_astro/progress.Cg7mbUea.js","/double-marker/_astro/react-dom.CUVI8c7i.js","/double-marker/_astro/react.BtYpAJzN.js","/double-marker/_astro/recording.Cn-jT5rH.js","/double-marker/_astro/resume.Du3vaKKG.js","/double-marker/_astro/rolldown-runtime.BLXQ4ufn.js","/double-marker/_astro/stages.D9o2kL4A.js","/double-marker/_astro/text.CyF0YhmN.js","/double-marker/_astro/useLeft.HJCYrMeJ.js","/double-marker/app.webmanifest","/double-marker/assets/grain.webp","/double-marker/assets/paper.webp","/double-marker/fonts/alumni.woff2","/double-marker/fonts/caveat.woff2","/double-marker/fonts/golos.woff2","/double-marker/fonts/oswald.woff2","/double-marker/fonts/plex-mono.woff2","/double-marker/mark.svg","/double-marker/school-icon-180.png","/double-marker/school-icon-192.png","/double-marker/school-icon-512.png","/double-marker/school/offline/"]);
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
