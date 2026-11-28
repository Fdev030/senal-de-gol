# Pendientes — Señal de Gol

> Marcar con [x] al completar y mover a progreso.md con su verificación.

## Por hacer

Ideas elegidas por Franco el 2026-11-19, de cara al **lanzamiento público en febrero de 2027** (hoy la usan 4 personas).
El orden es el sugerido: primero lo técnico, porque lo demás se apoya en eso.

### 1. Técnico y seguridad
- [x] **Etapa 2 de seguridad y login** (2026-11-23, en producción; ver progreso).
- [x] **Randoms por grupo** (2026-11-28, en producción; D-013).
- [x] **Códigos de grupo privados** (2026-11-23, en producción; D-011).
- [x] **Etapa 1 de login** (pruebas 2026-11-20; producción 2026-11-23 junto con la etapa 2).
- [x] **Limpieza de la base de pruebas** (2026-11-28; ver progreso).
- [ ] **Proxy de RapidAPI:** Edge Function que guarde la clave como secreto y cachee respuestas para ahorrar cuota.
      Código listo el 2026-11-28 (`supabase/functions/partidos-api/`, `sql/27-cache-api.sql`); falta desplegar en
      pruebas, probar y desplegar en producción. API-Football dejó RapidAPI: se usa api-sports.io directo con el
      secreto `APISPORTS_KEY`. La clave vieja de RapidAPI no tenía suscripción ("You are not subscribed", 403):
      por eso la carga desde la API no traía partidos.
- [ ] **Partir `index.html`:** separar estilos y componentes en archivos (módulos ES, sin build).
      Probado en la base de pruebas el 2026-11-28 (D-014); falta publicarlo.
- [ ] **Dominio propio `senaldegol.com.ar`:** al 2026-11-28 estaba libre (también .com, .ar y la versión con ñ).
      Comprarlo en nic.ar (ARS 8.500/año; requiere CUIT/CUIL con Clave Fiscal nivel 2). Opcional: `senaldegol.com`
      en Cloudflare (~USD 11/año) redirigiendo al .com.ar. Después: conectarlo en Netlify (gratis, con HTTPS) y
      agregar el dominio nuevo a las URLs de redirección del login en Supabase. Hacerlo antes del lanzamiento.

### 2. Funcionalidades
- [ ] **PWA instalable:** `manifest.json`, íconos y service worker. Hecho el 2026-11-28 (D-016); falta probar la
      instalación en el celular después del deploy (requiere HTTPS). Después, notificaciones push (claves VAPID +
      Edge Function); en iPhone solo funcionan con la app instalada (iOS 16.4 o posterior).
- [ ] **Reacciones en el chat:** tabla nueva (`comentario_id`, `usuario_id`, `emoji`, único por los tres).
- [ ] **Menciones en el chat:** autocompletar `@usuario` al escribir, resaltar la mención y avisar al mencionado.
- [ ] **Panel "estado de la fecha":** quién pronosticó y quién no, por fecha y por grupo, con botón de recordatorio.
- [ ] **Página pública del grupo:** tabla de posiciones de solo lectura con un link difícil de adivinar. La activa
      el admin del grupo (apagada por defecto) y muestra apodos, no nombres reales.
- [ ] **Salón de la fama:** la pestaña de campeones (`temporadas`) ya existe; falta el palmarés por jugador
      (títulos y podios) y una vista más vistosa.
- [ ] **Pozo o premios por grupo (opcional):** el admin del grupo decide si lo activa. Texto libre por puesto
      ("1° se lleva el asado"). La app solo lo muestra: no cobra ni maneja dinero.

## Riesgos y dudas abiertas
- Pozo con dinero real: si la app cobrara entradas o pagara premios podría entrar en la regulación de juegos de azar.
  Por eso solo se registra lo que el grupo acordó por fuera.
- El cambio de login es el más riesgoso: puede dejar a usuarios sin poder entrar. Conviene probarlo en la base de
  pruebas y avisar antes de pasarlo a producción.
- Lanzamiento público: con más usuarios hay que revisar los límites gratis de EmailJS, RapidAPI y Supabase.
