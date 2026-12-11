importScripts('./preload-assets.js');

const cachePrefix = 'yubao-preload-';
const cacheName = cachePrefix + GAME_PRELOAD.version;
const assetPaths = new Set(Object.keys(GAME_PRELOAD.assets).map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter(key => key.startsWith(cachePrefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || ['reload', 'no-cache'].includes(request.cache) || request.headers.has('range') || !assetPaths.has(request.url)) return;
  event.respondWith((async () => {
    try {
      const response = await caches.match(request, { cacheName });
      if (response) return response;
    } catch {
      // Use the network when the browser restricts cache access.
    }
    return fetch(request);
  })());
});
