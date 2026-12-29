const SHARE_CACHE = 'smart-hisab-share-v1';
const SHARED_IMAGE_KEY = '/shared-screenshot-img';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Intercept Android Share Target POST request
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
});
