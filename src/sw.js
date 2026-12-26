// Guarda todo para jugar sin internet. VERSION y FILES los completa build.mjs
const VERSION = '{{v}}', FILES = {{files}};
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(VERSION);
  await cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate' && url.origin === location.origin) {
    // la página: primero la red, por si hay versión nueva; si tarda o no hay, la guardada
    e.respondWith((async () => {
      const saved = await caches.match(url.pathname) || await caches.match('/');
      const net = fetch(request);
      if (!saved) return net;
      const wait = new Promise(r => setTimeout(r, 2500, null));
      return await Promise.race([net.catch(() => null), wait]) || saved;
    })());
    return;
  }
  if (url.origin === location.origin)
    e.respondWith(caches.match(request).then(hit => hit || fetch(request)));
});
