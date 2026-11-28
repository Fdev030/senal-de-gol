// Señal de Gol — Service worker. Lo mínimo para que la página se pueda instalar como app.
// Siempre va primero a la red (la página cambia seguido y tiene que estar al día); la copia guardada
// solo se usa si no hay conexión, para que al abrir la app sin internet se vea la página y no un error.
// No toca nada que no sea de este sitio (Supabase, fuentes, librerías y APIs van directo a la red).
const CACHE = 'sdg-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req, { cache: 'no-store' });
      if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
      return res;
    } catch (err) {
      const copia = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
      if (copia) return copia;
      throw err;
    }
  })());
});
