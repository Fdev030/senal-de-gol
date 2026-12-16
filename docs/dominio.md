# Dominio propio — `senaldegol.com.ar`

> Investigado el 2026-12-06. **Actualización 2026-12-16:** se registró `señaldegol.com.ar` con ñ y se usó Cloudflare
> Pages en vez de Netlify DNS (ver D-055 y pendientes). Los pasos de Netlify de abajo quedaron como referencia.

## Precio
- **ARS 8.500 por año** en NIC Argentina, igual para el alta que para la renovación (valor de noviembre de 2026 según
  guías que citan el cuadro oficial; nic.ar no se pudo abrir para confirmarlo).
- Conectarlo en Netlify, el HTTPS y el DNS son gratis: es el único gasto.
- `senaldegol.ar` cuesta ARS 25.500 por año: no hace falta.
- `senaldegol.com` en Cloudflare (~USD 11 por año): opcional, solo para que no lo use otro.

## Dónde
Directamente en **nic.ar**, que es el registro oficial. Los revendedores cobran el mismo dominio a ARS 15.000 o más.

## Requisitos
- **CUIT o CUIL con Clave Fiscal nivel 2 o superior** (ARCA, ex AFIP). Algunos instructivos piden nivel 3, pero son
  para casos especiales.
- Se entra por **Trámites a Distancia (TAD)** con la Clave Fiscal; la primera vez hay que validar los datos.
- **Titular:** el dueño del dominio es quien lo registra. Conviene que sea Franco; pasarlo de una persona a otra es un
  trámite aparte.

## Pasos
1. Buscar `senaldegol.com.ar` en nic.ar y comprobar que siga libre (al 2026-11-28 lo estaba; se lo queda el primero que lo pide).
2. Entrar a TAD con la Clave Fiscal, registrarlo y pagar.
3. Netlify → *Domain management* → *Add domain* → `senaldegol.com.ar` → **Netlify DNS**. Netlify da 4 nameservers.
4. nic.ar → **delegar** el dominio a esos 4 nameservers. nic.ar no maneja registros DNS, solo apunta a quien los maneja.
   Tarda de minutos a 48 horas.
5. Netlify activa el HTTPS solo (Let's Encrypt) cuando el DNS ya apunta bien.
6. Poner `senaldegol.com.ar` como dominio principal: `senaldegol.netlify.app` redirige sola al nuevo.
7. Cambios en la app y en Supabase (abajo), en un solo push.

## Cambios en la app y en Supabase
- **Supabase → Authentication → URL Configuration:** agregar el dominio nuevo a *Site URL* y *Redirect URLs*
  (recuperar contraseña).
- **Función `cuentas`** (`supabase/functions/cuentas/index.ts`, `urlBase`): solo acepta enlaces de recuperación hacia
  `https://senaldegol.netlify.app`. Sumar el dominio nuevo y usarlo como valor por defecto.
- **Función `avisos-push`** (`setVapidDetails`, ~línea 281): cambiar la dirección de contacto (no rompe nada si queda la vieja).
- Textos y comentarios con la dirección vieja: `public/js/tabla-publica.js`, `sql/32`, README de `tabla-publica`, `docs/`.
- ⚠️ **NO TOCAR** `cuentas.senaldegol.netlify.app`: es el dominio de los mails internos de las cuentas
  (`cuentas/index.ts` `EMAIL_DOMAIN` y `public/js/app.js` en el inicio de sesión). No es el sitio: si se cambia,
  **nadie puede volver a entrar**.

## Peligros y precauciones
- **Todos tienen que volver a entrar.** La sesión, la app instalada y el permiso de notificaciones van atados a la
  dirección: con la nueva hay que iniciar sesión, **reinstalar la app** y **volver a activar las notificaciones**.
  Hacerlo antes del lanzamiento de febrero de 2027, mientras son pocos y se los puede avisar uno por uno.
- **Mails truchos de renovación:** el WHOIS de nic.ar muestra el titular y el vencimiento. Renovar solo desde nic.ar
  con la Clave Fiscal, nunca desde un link de un mail.
- **No dejarlo vencer:** dura un año; hay un período de gracia de ~45 días y después cualquiera lo puede registrar.
  Agendar el vencimiento.
- **Los datos del titular son públicos** en el WHOIS.
- **La Clave Fiscal no se comparte:** con ella se puede transferir el dominio.

## Fuentes
- https://www.tiendanube.com/blog/como-registrar-dominio-com-ar-en-nic/
- https://mejordigital.com.ar/como-registrar-dominios-ar/
- https://hubert.com.ar/guias/como-registrar-un-dominio-com-ar
- https://NIC.ar/sites/default/files/2021-06/Registro_de_Dominios_de_Internet-Aspectos_basicos.pdf
- https://NIC.ar/sites/default/files/2017-08/NIC-Argentina-Lanzamiento-de-whois.pdf
- https://erikwebsite.com/blog/como-delegar-dns-renovar-dominio-nic-argentina/
- https://docs.netlify.com/manage/domains/set-up-netlify-dns/
- https://docs.netlify.com/manage/domains/secure-domains-with-https/https-ssl.md
