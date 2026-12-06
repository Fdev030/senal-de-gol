# Límites gratis — hasta dónde aguanta Señal de Gol sin pagar

> Medido el 2026-12-06 (fase 0 del plan de ingresos, D-031). Límites tomados de guías de 2026 (no de las páginas
> oficiales): confirmarlos en el panel de cada servicio. Las cuentas son estimaciones con supuestos a la vista.

## Resumen
| Servicio | Límite gratis | Uso hoy | Aguanta hasta (estimado) | Qué pasa al pasarse |
|---|---|---|---|---|
| **Netlify** | 300 créditos/mes: deploy 15, 1 GB 20, 10.000 pedidos 2 | ~6 deploys/mes | **~1.000–1.500 jugadores activos** | **El sitio se pausa hasta el mes siguiente** |
| **EmailJS** | 200 mails/mes | 1 mail por cada mensaje del chat + recuperar clave | **Se acaba con el primer chat con movimiento** | No salen mails: **nadie puede recuperar la contraseña** |
| **Supabase** | 500 MB de base, 5 GB de salida/mes, 50.000 usuarios/mes | 16 MB, 11 usuarios | ~1.000 jugadores activos (salida); la base, más de un año | Avisos y luego restricciones; hay que pasar a Pro (USD 25/mes) |
| Cloudinary | 25 créditos/mes | Escudos chicos (WebP) guardados 30 días en el celular | Varios miles | Imágenes que no cargan |

**Conclusión:** con el código de hoy, el lanzamiento se cae primero por **EmailJS** (casi enseguida) y después por
**Netlify** (sitio pausado). Las dos cosas se arreglan sin pagar (abajo).

## Cómo se midió
- **Netlify:** una carga completa son 14 archivos y ~70 KB comprimidos. Como `_headers` pone `no-cache`, cada visita
  vuelve a preguntar por los 14 archivos (respuestas 304, chicas) y la página pide `index.html` cada 5 minutos para
  ver si hay versión nueva. Supuesto por jugador activo: 30 visitas/mes, 5 horas con la app abierta → ~500 pedidos
  y ~0,5 MB por mes. 1.000 jugadores ≈ 100 créditos de pedidos + 10 de transferencia + 90 de 6 deploys ≈ 200 de 300.
- **Supabase** (respuestas medidas con un usuario de prueba, sin comprimir, más ~0,7 KB de encabezados por pedido):
  cada 30 s se piden las lecturas del chat y el conteo de no leídos de cada chat; cada 60 s, mis pronósticos (~4,4 KB)
  y los randoms. Con la app abierta son ~0,8 MB por hora → ~4–5 MB por jugador por mes → 5 GB ≈ 1.000–1.200
  jugadores. Además `loadAllUsers` baja **todos** los usuarios (~125 B cada uno) cada vez que se cambia de torneo:
  con 5.000 usuarios serían ~600 KB por cambio.
- **Base:** un pronóstico ocupa ~390 B con índices. 1.000 jugadores × ~80 pronósticos/mes ≈ 31 MB/mes.
- **EmailJS:** `aviso-chat` manda un mail (y un WhatsApp por CallMeBot) por **cada** mensaje del chat; `cuentas` usa la
  misma cuenta para recuperar la contraseña.

## Arreglos propuestos (sin pagar)
1. **Chat sin mail ni WhatsApp por mensaje** (urgente): los avisos push ya existen. Dejar EmailJS solo para recuperar
   la contraseña (200/mes alcanzan para miles de usuarios). El VIP se puede enterar por push o por un resumen diario.
2. **Pausar las consultas cuando la app no está a la vista** (`document.hidden`) y bajar el chequeo de versión a
   "al volver a la app": ahorra la mayor parte de Supabase y de los pedidos a Netlify.
3. **No bajar todos los usuarios:** pedir solo los que se muestran (los de la tabla o del grupo).
4. **Menos pedidos a Netlify:** archivos con versión en el nombre y caché larga (el celular no vuelve a preguntar), o
   juntar los módulos en menos archivos.
5. **Alternativa:** pasar el alojamiento a **Cloudflare Pages** (gratis, sin límite de transferencia ni de pedidos para
   archivos estáticos). Conviene decidirlo junto con el dominio propio, porque los dos cambian la dirección y obligan a
   volver a entrar una sola vez.

## Dónde mirar el uso real
- Netlify: *Team → Usage & billing* (créditos usados en el mes).
- Supabase: *Project → Settings → Usage* (base, salida, usuarios activos).
- EmailJS: *Account → Usage*.
- Cloudinary: *Dashboard* (créditos del mes).
