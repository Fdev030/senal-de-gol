// Señal de Gol — Service worker. Lo mínimo para que la página se pueda instalar como app.
// Siempre va primero a la red (la página cambia seguido y tiene que estar al día); la copia guardada
// solo se usa si no hay conexión, para que al abrir la app sin internet se vea la página y no un error.
// No toca nada que no sea de este sitio (Supabase, fuentes, librerías y APIs van directo a la red).
const CACHE = 'sdg-v2';
const CACHE_SUB = 'sdg-suscripcion'; // D-049: la última dirección de avisos de este celular (no se borra al actualizar)

// Base que corresponde (misma regla que js/credenciales.js; acá no se pueden importar módulos).
const ES_PRUEBAS = /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/.test(self.location.hostname);
const AVISOS_URL = (ES_PRUEBAS ? 'https://ptdovhnxremcssitgchk.supabase.co' : 'https://fimnnijbommaskdgulbg.supabase.co') + '/functions/v1/avisos-push';
// Clave pública de los avisos (la misma que VAPID_PUBLIC de js/config.js).
const VAPID_PUBLIC = 'BKOyTYwRj6qd8735fgqM4YJK4ikno5ZCYMdfOqc3Aq8LS-imMmL54Mz4RPDLTpFyq4tspoAQpxlMekxWaqUq5qk';

// Mudanza (D-056): senaldegol.netlify.app redirige a señaldegol.com.ar, salvo este archivo. En la dirección vieja el
// service worker da de baja los avisos de ese celular (si no, al activarlos en el dominio nuevo llegarían dos veces),
// borra lo guardado y se desinstala. La próxima vez que se abra, Netlify manda al dominio nuevo.
const VIEJO = self.location.hostname === 'senaldegol.netlify.app';
if (VIEJO) {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', e => e.waitUntil((async () => {
    try { const s = await self.registration.pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (err) {}
    for (const k of await caches.keys()) await caches.delete(k);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })()));
}

if (!VIEJO) self.addEventListener('install', () => self.skipWaiting());
if (!VIEJO) self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k !== CACHE_SUB) await caches.delete(k);
    await self.clients.claim();
    await guardarSuscripcion();
  })());
});

if (!VIEJO) self.addEventListener('fetch', e => {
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
if (!VIEJO) self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { cuerpo: e.data && e.data.text() }; }
  e.waitUntil(Promise.all([guardarSuscripcion(), self.registration.showNotification(d.titulo || 'Señal de Gol', {
    body: d.cuerpo || '',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    icon: '/iconos/icono-192.png',
    badge: '/iconos/favicon-32.png',
    data: { url: d.url || '/' },
  })]));
});

// Al tocar el aviso: si la app ya está abierta la trae al frente; si no, la abre.
if (!VIEJO) self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of abiertas) if (new URL(c.url).origin === self.location.origin) return c.focus();
    return self.clients.openWindow(url);
  })());
});

// ── Suscripción renovada (D-049) ──
// El navegador a veces cambia la dirección de avisos del celular y la vieja deja de andar. Antes, la nueva recién se
// registraba al abrir la app: mientras tanto no llegaba ningún aviso. Ahora el service worker se suscribe de nuevo y
// le pide a la función que pase todas las cuentas de la dirección vieja a la nueva, sin que nadie abra nada.
// (Safari en iPhone no avisa de este cambio: ahí se sigue arreglando al abrir la app.)
async function guardarSuscripcion(endpoint) {
  try {
    if (!endpoint) { const s = await self.registration.pushManager.getSubscription(); endpoint = s && s.endpoint; }
    if (endpoint) await (await caches.open(CACHE_SUB)).put('/__suscripcion', new Response(endpoint));
  } catch (err) { /* sin caché no se puede renovar después, pero el aviso sigue */ }
}
async function suscripcionGuardada() {
  try { const r = await (await caches.open(CACHE_SUB)).match('/__suscripcion'); return r ? await r.text() : null; }
  catch (err) { return null; }
}
async function renovarSuscripcion(viejo, nueva) {
  viejo = viejo || await suscripcionGuardada();
  if (!nueva) {
    const clave = Uint8Array.from(atob(VAPID_PUBLIC.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    nueva = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave });
  }
  const k = nueva.toJSON().keys;
  let resultado = { renovadas: 0 };
  if (viejo && viejo !== nueva.endpoint) {
    const r = await fetch(AVISOS_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ tipo: 'renovar', viejo, nuevo: { endpoint: nueva.endpoint, p256dh: k.p256dh, auth: k.auth } }),
    });
    resultado = await r.json().catch(() => ({ error: 'respuesta inválida' }));
  }
  await guardarSuscripcion(nueva.endpoint);
  return resultado;
}
if (!VIEJO) self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil(renovarSuscripcion(e.oldSubscription && e.oldSubscription.endpoint, e.newSubscription)
    .catch(err => console.error('renovar suscripción', err)));
});

// La página avisa cada vez que registra la suscripción (así la dirección guardada siempre es la última).
// Solo en la base de pruebas: "probar-renovacion" simula el cambio (da de baja la suscripción y hace lo mismo que el
// evento del navegador), y contesta el resultado por el canal del mensaje.
if (!VIEJO) self.addEventListener('message', e => {
  const tipo = e.data && e.data.tipo;
  if (tipo === 'guardar-suscripcion') e.waitUntil(guardarSuscripcion());
  if (tipo === 'probar-renovacion' && ES_PRUEBAS) {
    e.waitUntil((async () => {
      let res;
      try {
        const vieja = await self.registration.pushManager.getSubscription();
        const viejo = vieja && vieja.endpoint;
        if (vieja) await vieja.unsubscribe();
        res = await renovarSuscripcion(viejo, null);
        res.viejo = viejo && viejo.slice(-12);
        const actual = await self.registration.pushManager.getSubscription();
        res.nuevo = actual && actual.endpoint.slice(-12);
      } catch (err) { res = { error: String(err) }; }
      if (e.ports && e.ports[0]) e.ports[0].postMessage(res);
    })());
  }
});

