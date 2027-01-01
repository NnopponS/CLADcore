// Lets the site open without internet. Vault files stay encrypted in the cache.
const CACHE = 'cladcore'; // same name as in src/vault.ts
const FIXED = /\/assets\/|\/vault\/[0-9a-f]{18}\.bin$/; // a changed file gets a new name

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request);
    if (hit && FIXED.test(request.url)) return hit;
    try {
      const res = await fetch(request);
      // A PDF is 9 MB and a full disk must not break the page, so a failed write is ignored.
      if (res.ok && Number(res.headers.get('content-length')) < 3e6) e.waitUntil(cache.put(request, res.clone()).catch(() => {}));
      return res.ok || !hit ? res : hit;
    } catch (err) {
      if (hit) return hit;
      throw err;
    }
  })());
});
