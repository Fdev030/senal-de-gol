# Función `avisos-push`

Manda los avisos al celular (Web Push):

| Aviso | Cuándo | Quién lo recibe | Lo dispara |
|-------|--------|-----------------|------------|
| ⏰ Cierre de fecha | falta menos de 1 hora | quien tiene pronósticos sin cargar en esa fecha | cron cada 10 min (`{tipo:"revisar"}`) |
| ⚽ Fecha nueva | cuando todos los partidos tienen día y horario (y 15 min después del último cargado) | todos | el mismo cron |
| 💬 Chat | mensaje nuevo, como mucho uno cada 5 min por chat | chat general: todos; grupo: sus miembros; nunca quien escribió | trigger en `comentarios` |
| 📣 Mención | `@nombre` en un mensaje (hasta 3 por mensaje) | el mencionado | el mismo trigger |
| ⏰ Recordatorio | el VIP lo manda desde "Estado de la fecha" (uno por hora) | a quienes les faltan pronósticos | la página |
| 📣 Aviso manual | lo manda el VIP desde el panel | todos | la página, con la sesión del VIP |

Solo reciben quienes tocaron "🔔 Activar avisos" en el menú (tabla `push_suscripciones`; en iPhone, con la app
instalada). Los avisos de cierre y de fecha nueva se anotan en `avisos_enviados` para no repetirse.

**Importantes y opcionales (D-034, `sql/41-avisos-importantes.sql`):** cierre, fecha nueva, recordatorio y aviso manual
son importantes: llegan siempre a quien dio permiso y además se guardan en la tabla `avisos` (la campanita de la app,
30 días; los recordatorios de un grupo solo los ven sus miembros). Chat y menciones son opcionales: no les llegan a
quienes los apagaron en `avisos_preferencias`.

## Despliegue (primero en pruebas, después en producción)

Las claves están en `~/Proyectos/senal-de-gol-claves-avisos.txt` (fuera del repositorio; no subirlas a git).

1. **Edge Functions → Deploy a new function → Via Editor:** creá `avisos-push` con `index.ts` y apagá **Verify JWT**
   (la llaman la base con un secreto propio y la página con la sesión del VIP; la función valida las dos cosas).
2. **Edge Functions → Secrets:** `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `AVISOS_SECRET`, del archivo de claves.
3. **SQL Editor:** los dos `vault.create_secret(...)` del paso 0 de `sql/28-avisos-push.sql` (con la dirección de esa
   base y el `AVISOS_SECRET`), y después el resto del archivo.

La clave pública VAPID también está en `public/js/config.js` (`VAPID_PUBLIC`). Si se cambia el par de claves, todos
tienen que volver a activar los avisos.
