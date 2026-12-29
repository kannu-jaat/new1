const APP_CACHE = 'smart-hisab-app-v2';
const SHARE_CACHE = 'smart-hisab-share-v1';
const SHARED_IMAGE_KEY = '/shared-screenshot-img';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP_CACHE).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map((url) =>
          cache.add(url).catch((err) => console.warn('Cache skip:', url, err))
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== APP_CACHE && k !== SHARE_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Intercept Android Share Target POST request
  if (event.request.method === 'POST' && url.pathname.endsWith('/share-target')) {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const file = formData.get('screenshot');

          if (file) {
            const cache = await caches.open(SHARE_CACHE);
            await cache.put(
              SHARED_IMAGE_KEY,
              new Response(file, {
                headers: { 'Content-Type': file.type || 'image/png' }
              })
            );
          }
        } catch (err) {
          console.error('Share target error:', err);
        }
        return Response.redirect('./?shared=1', 303);
      })()
    );
    return;
  }

  // 2. Skip non-GET and live API calls (Gemini & Telegram)
  if (event.request.method !== 'GET') return;
  if (
    url.hostname.includes('generativelanguage.googleapis.com') ||
    url.hostname.includes('api.telegram.org')
  ) {
    return;
  }

  // 3. Network-First with Offline Cache Fallback (ensures updates + 100% offline support)
  event.respondWith(
    (async () => {
      const cache = await caches.open(APP_CACHE);
      try {
        const networkRes = await fetch(event.request);
        if (networkRes && (networkRes.status === 200 || networkRes.type === 'opaque')) {
          cache.put(event.request, networkRes.clone()).catch(() => {});
        }
        return networkRes;
      } catch (err) {
        const cached = await cache.match(event.request, { ignoreSearch: true });
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          const fallback = await cache.match('./index.html');
          if (fallback) return fallback;
        }
        throw err;
      }
    })()
  );
});
