// Guarda la app entera al instalarse y responde siempre con lo guardado; la red queda para lo que falte.
// Para usarlo en otro juego alcanza con cambiar CACHE y FILES: acá los completa build.mjs
const CACHE = '{{cache}}', FILES = {{files}};
// Todo o nada: si falla un archivo, no se instala. La versión nueva espera a que se cierre la app o a que la página avise que puede entrar
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
})()));
self.addEventListener('message', e => { if (e.data === 'entrar') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
})()));
self.addEventListener('fetch', e => {
  const { request } = e, { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), hit = await cache.match(pathname, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(request); } catch (err) {
      const home = request.mode === 'navigate' && await cache.match('/');   // dirección desconocida y sin red: la portada
      if (home) return home;
      throw err;
    }
  })());
});
