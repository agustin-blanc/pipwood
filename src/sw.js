// Guarda todo para jugar sin internet. VERSION y FILES los completa build.mjs
const VERSION = '{{v}}', FILES = {{files}};
const FONT = 'https://fonts.googleapis.com/css2?family=Alfa+Slab+One&display=swap';

async function saveFont(cache) {                      // la letra viene de Google Fonts; si falla, se usa otra
  try {
    const res = await fetch(FONT, { mode: 'cors' });
    if (!res.ok) return;
    const css = await res.clone().text();
    await cache.put(FONT, res);
    await cache.addAll([...new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)'"]+/g) || [])]);
  } catch (e) {}
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(VERSION);
  await cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  await saveFont(cache);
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
  if (url.origin === location.origin || url.href === FONT || url.hostname === 'fonts.gstatic.com')
    e.respondWith(caches.match(request).then(hit => hit || fetch(request)));
});
