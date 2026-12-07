# Cobros con Mercado Pago — cómo prenderlos (D-038)

Todo está programado y **apagado**. Con los cobros apagados nadie ve nada para comprar, no se puede pagar y no rige
el tope de grupos. Se prende y se apaga desde **👑 Admin → 💳 Pagos**.

## Qué se cobra

| Qué | Precio inicial | Cuánto dura | Qué da |
|-----|----------------|-------------|--------|
| ⭐ Premium (jugador) | $4.990 (lanzamiento recomendado: $3.990) | hasta el 31/12 | estadísticas avanzadas, insignia ⭐, temas de colores, grupos sin tope |
| Grupo Pro Chico | $48.000 | hasta el 31/12 | lo de D-037, hasta 30 jugadores |
| Grupo Pro Mediano | $120.000 | hasta el 31/12 | lo de D-037, hasta 100 jugadores |

- Pago único: no se renueva solo. En diciembre ya se vende la temporada siguiente (hasta el 31/12 del año que viene).
  Si alguien paga teniendo ya cubierta esa temporada, se le suma un año: pagar dos veces nunca se pierde.
- El grupo Grande (más de 100) sigue por WhatsApp o mail y lo activa el VIP a mano en **Ver Grupos**, como hoy.
- Los precios se cambian en **💳 Pagos** sin tocar código. Si cambiás los del Pro, cambialos también en `empresas.html`.
- Sin premium, con los cobros prendidos, se puede estar en hasta **3 grupos** (se cambia en el mismo panel). A los que
  ya están en más no se los saca de ninguno: solo no pueden sumarse a otro.
- El premium nunca da ventaja en los puntos. El VIP no lo necesita: ya tiene todo.

## Cómo funciona por dentro

1. El jugador toca **Pagar** → la función `pagos` crea una fila en `pagos` (pendiente) y un pago en Mercado Pago
   (Checkout Pro) con el precio de la base, y lo manda a la página de Mercado Pago.
2. Mercado Pago avisa a la función `mp-aviso`. La función no le cree al aviso: le pregunta a Mercado Pago el estado,
   la moneda y el monto, y recién ahí activa el premium o el Pro (`aplicar_pago`). Si el pago se devuelve, lo saca.
3. Al volver a Señal de Gol, la página espera unos segundos el aviso y muestra "¡Listo! Ya sos premium".

## Paso 1 — Probar con credenciales de prueba (sin monotributo, con tu cuenta de hoy)

1. Correr `sql/44-pagos-premium.sql` en **producción** (en pruebas ya está). No cambia nada visible: los cobros quedan apagados.
2. En [mercadopago.com.ar/developers](https://www.mercadopago.com.ar/developers) → **Tus integraciones** → **Crear
   aplicación** (nombre: Señal de Gol; tipo: pagos online, Checkout Pro). Adentro, **Credenciales de prueba** → copiar
   el **Access Token** (empieza con `TEST-` o `APP_USR-` en la cuenta de prueba).
3. En la misma aplicación, **Cuentas de prueba** → crear un **vendedor** y un **comprador** de prueba. Para pagar en
   la prueba hay que entrar a Mercado Pago con el comprador de prueba (en una ventana privada) y usar las
   [tarjetas de prueba](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro/additional-content/your-integrations/test/cards)
   (titular `APRO` = aprobado, `OTHE` = rechazado).
4. En Supabase **de pruebas** → Edge Functions → Secrets: `MP_ACCESS_TOKEN` = el token de prueba.
5. Publicar las funciones `pagos` y `mp-aviso` en la base de pruebas. **`mp-aviso` va con "Verify JWT" apagado**
   (Mercado Pago no manda sesión). `pagos` va con "Verify JWT" prendido, como las demás.
6. En la aplicación de Mercado Pago → **Webhooks** → URL de prueba:
   `https://ptdovhnxremcssitgchk.supabase.co/functions/v1/mp-aviso`, evento **Pagos**. Copiar la **clave secreta** y
   cargarla como secreto `MP_WEBHOOK_SECRET` en Supabase de pruebas.
7. En localhost, como VIP → **💳 Pagos** → **Prender cobros**. Entrar como un jugador → **⭐ Premium** → Pagar.
8. Revisar en **💳 Pagos** que el pago quede ✅ Aprobado y que el jugador tenga la ⭐. Después, apagar los cobros.

## Paso 2 — Cobrar de verdad (con monotributo)

1. Monotributo hecho y la cuenta de Mercado Pago a tu nombre (la misma que hoy sirve: ver `docs/plan-ingresos.md`).
2. En la aplicación de Mercado Pago → **Credenciales de producción** → copiar el Access Token real.
3. En Supabase **de producción** → Secrets: `MP_ACCESS_TOKEN` (el real) y `MP_WEBHOOK_SECRET` (el de la URL de
   producción del webhook: `https://fimnnijbommaskdgulbg.supabase.co/functions/v1/mp-aviso`, evento **Pagos**).
4. Publicar `pagos` y `mp-aviso` en producción (`mp-aviso` sin "Verify JWT").
5. En senaldegol.netlify.app, como VIP → **💳 Pagos** → **Prender cobros**. Conviene hacer una compra real chica
   (bajá un rato el precio del premium a $100) y devolverla desde Mercado Pago para ver que saca el premium.

Para apagar todo en cualquier momento: **Apagar cobros**. Los que ya pagaron siguen con lo suyo hasta el 31/12.

## Si algo falla

- **"Los pagos todavía no están habilitados":** los cobros están apagados.
- **"Falta cargar el secreto MP_ACCESS_TOKEN":** falta el secreto en esa base.
- **El pago quedó ⏳ Pendiente:** Mercado Pago no avisó o el aviso falló. Mirar los logs de `mp-aviso` en Supabase
  (Edge Functions → mp-aviso → Logs). "Firma inválida" = el `MP_WEBHOOK_SECRET` no es el de esa URL.
- **Devoluciones:** se hacen desde Mercado Pago; el aviso llega solo y saca el premium o el Pro.
