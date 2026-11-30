// Señal de Gol — Service worker. Lo mínimo para que la página se pueda instalar como app.
// Siempre va primero a la red (la página cambia seguido y tiene que estar al día); la copia guardada
// solo se usa si no hay conexión, para que al abrir la app sin internet se vea la página y no un error.
// No toca nada que no sea de este sitio (Supabase, fuentes, librerías y APIs van directo a la red).
const CACHE = 'sdg-v2';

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
      // Caché del navegador con revalidación (_headers: no-cache): si el archivo no cambió, Netlify contesta 304.
      const res = await fetch(req);
      if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
      return res;
    } catch (err) {
      const copia = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
      if (copia) return copia;
      throw err;
    }
  })());
});

// ── Avisos push ── (los manda la función avisos-push: {titulo, cuerpo, tag, url})
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { cuerpo: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Señal de Gol', {
    body: d.cuerpo || '',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    icon: '/iconos/icono-192.png',
    badge: '/iconos/favicon-32.png',
    data: { url: d.url || '/' },
  }));
});

// Al tocar el aviso: si la app ya está abierta la trae al frente; si no, la abre.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of abiertas) if (new URL(c.url).origin === self.location.origin) return c.focus();
    return self.clients.openWindow(url);
  })());
});
