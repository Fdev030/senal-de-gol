# Arquitectura — Señal de Gol

> Documentar solo lo que esté confirmado. Lo que no se sepa todavía se marca como *Por definir*.

## Objetivo del proyecto
Prode (pronósticos de partidos de fútbol) para un grupo de usuarios. Proyecto personal de Franco para su papá
(el **Admin VIP** de la página). No es un proyecto de la agencia Endianness.

## Stack tecnológico
| Capa | Tecnología | Versión | Estado |
|------|------------|---------|--------|
| Frontend | `index.html` + `css/estilos.css` + módulos ES en `js/`, sin build; React 18.2 UMD (sin JSX: `h()` = `React.createElement`) | 18.2.0 (cdnjs) | En uso |
| Base de datos | Supabase (PostgREST) con la clave `anon` | supabase-js 2.120.0 (`public/lib/`, D-060) | En uso |
| Correo | EmailJS: solo recuperar la contraseña (función `cuentas`) | API REST | En uso |
| WhatsApp | CallMeBot desde la Edge Function `aviso-chat` | — | Apagado desde el 2026-12-12 (D-051) |
| Hosting | Cloudflare Pages (`senal-de-gol.pages.dev`) con el dominio `señaldegol.com.ar`; Netlify solo redirige (D-056) | — | En uso |
| Datos de partidos | ESPN directo desde la página (`espn.js`, sin clave: argentinos, Libertadores y Sudamericana, D-069); football-data.org (ligas europeas grandes y Mundial) y API-Football (api-sports.io, sin clave cargada) por la Edge Function `partidos-api` (clave como secreto, caché de 10 min en `api_cache`, solo VIP) | — | En uso |

## Estructura de carpetas
```
public/index.html   esqueleto: librerías de CDN, APP_VERSION y <script type="module" src="js/main.js">
public/css/estilos.css  todos los estilos
public/js/config.js     ES_PRUEBAS, credenciales públicas, cliente `db`, `h` y hooks de React
public/js/equipos.js    TEAM_ASSETS (escudos), LEAGUE_MAP, ROUND_HINTS, EQUIPOS_ARG
public/js/utilidades.js funciones puras (calcPts, randomsSinPuntos, formatos)
public/js/componentes.js ShieldImg, TorneoIcon
public/js/api.js        apiFetch (ESPN o función partidos-api)
public/js/espn.js       partidos para cargar desde ESPN
public/js/envivo.js     pestaña En vivo: resultados desde el marcador público de ESPN (D-028)
public/js/numeros.js    panel 📊 Números del VIP y registrarVisita (D-032, sql/40)
public/js/sponsors.js   banda del sponsor (fecha cerrada, Estadísticas, tabla pública) y panel 🤝 Sponsors del VIP (D-036, sql/42)
public/js/fixture-imagen.js imagen del fixture de la fecha para el VIP (plantilla en public/img/)
public/js/grupos-pro.js grupos Pro: marca, panel del admin, plan del VIP y exportar (D-037, sql/43)
public/js/premium.js    premium, estadísticas avanzadas, temas, compra del Pro y panel de pagos (D-038, sql/44)
public/js/credenciales.js URL y clave pública de Supabase (sin dependencias; la usan config.js y empresas.html)
public/js/app.js        componente App (casi toda la lógica y las pantallas)
public/js/actualizacion.js aviso/recarga cuando cambia APP_VERSION
public/js/main.js       arranque; registra el service worker y guarda el aviso de instalación
public/js/tabla-publica.js página pública de un grupo (?tabla=<token>, sin sesión)
public/terminos.html    términos y condiciones (D-032); privacidad.html, política de privacidad
public/manifest.json    app instalable (nombre, colores, íconos)
public/sw.js            service worker: siempre red primero; copia guardada solo sin conexión; muestra los avisos push; renueva la suscripción si el navegador la cambia (D-049)
public/iconos/          íconos de la app (hechos con el logo circular de Señal de Gol)
public/_headers     Netlify: sin caché
netlify.toml        Netlify publica solo public/
supabase/functions/ Edge Functions (aviso-chat, avisos-push, cuentas, mp-aviso, pagos, partidos-api, tabla-publica)
sql/         scripts que se ejecutan a mano en Supabase → SQL Editor (00-esquema.sql = estructura completa)
scripts/     herramientas (sembrar-pruebas.mjs; copia-seguridad.sh, ver docs/copias-de-seguridad.md)
docs/        memoria del proyecto
```

## Logros (D-048)
`logros_catalogo` (codigo, nivel 1-3, umbral, textos) y `logros_usuario` (lo ganado; `notificado`). Los calcula la base:
`revisar_logros()` por cron cada 10 min (`sql/52`), solo si cambió la huella guardada en `logros_estado`. Los avisos los
manda `avisos-push` (`tipo:"logros"`), opcionales según `avisos_preferencias.logros`. La página los muestra en la
tarjeta de jugador.

## Login
La página inicia sesión con Supabase Auth. `usuarios.id` es el mismo UUID que el usuario de Auth, de modo que `auth.uid() = usuarios.id`. El email de Auth es interno (`<id>@cuentas.senaldegol.netlify.app`); el email de contacto permanece en `usuarios.email`. Las cuentas se crean y migran mediante la Edge Function `cuentas` con service role. La sesión se restaura con `auth.getSession()` y la fila propia de `usuarios`; el Admin VIP se identifica por `es_admin` en esa fila. La recuperación usa tokens aleatorios cuyo SHA-256 se guarda en `recuperaciones`, con vencimiento de una hora; EmailJS se invoca desde la función. Las políticas RLS abiertas existentes siguen sin cambios en esta etapa. `password_hash`, `reset_token` y `reset_expires` permanecen hasta la etapa 2.

## Chat
- Tabla `comentarios`. Chat general: `torneo_clave='general'` y `grupo_id` nulo. Chat de grupo: `grupo_id=<id>`
  y `torneo_clave` nulo. Los mensajes del VIP tienen `usuario_id` nulo.
- Contador de no leídos: tabla `chat_lecturas` (`usuario_id`, `chat_key`, `last_read_at`, `read_count`; único
  `(usuario_id, chat_key)`; FK a `usuarios` con borrado en cascada). `chat_key` = `'general'` o el id del grupo.
- Aviso al Admin VIP de mensajes nuevos: desde el 2026-12-12 (D-051) solo por los avisos al celular (`aviso_push_chat`).
  El webhook `aviso_chat` se borró (`sql/55`); queda el código de la **Edge Function `aviso-chat`** (`supabase/functions/aviso-chat/`), disparada
  por un Database Webhook en INSERT de `comentarios` (protegido con el header `x-webhook-secret`). Manda WhatsApp por
  CallMeBot y correo por la API REST de EmailJS (plantilla `template_1a7qpdd`). Claves y teléfono solo como secretos
  de Supabase. Ignora los mensajes del VIP. Sin el webhook ya no se llama.

## Cómo ejecutar y probar
- No hay build ni dependencias: `python -m http.server 8080 --directory public` y abrir http://localhost:8080.
  Abrir el archivo directo (`file://`) ya no funciona: los navegadores no cargan módulos ES desde `file://`.
- **Cada cambio en la página:** subir `APP_VERSION` en `index.html` (formato `AAAAMMDDNN`). Los celulares que tienen
  la página abierta comparan ese número cada 5 minutos y se recargan solos.
- En `localhost`, `127.0.0.1`, la red de casa (`192.168.x.x`, `10.x.x.x`) o abriendo el archivo directo, la página usa
  la **base de pruebas** (proyecto Supabase `ptdovhnxremcssitgchk`) y muestra la etiqueta naranja "BASE DE PRUEBAS".
  En Netlify usa producción (`fimnnijbommaskdgulbg`). La elección es la constante `ES_PRUEBAS` de `js/config.js`.
- Base de pruebas: estructura en `sql/00-esquema.sql`, datos con `scripts/sembrar-pruebas.mjs`. Usuarios `Prueba1`,
  `Prueba2`, `Prueba3` (contraseña `prueba123`) en el "Grupo de prueba" (código `PRUEBA`). No tiene el webhook del chat.
- Ojo: EmailJS es el real también en local. Las APIs de partidos pasan por la función `partidos-api` de cada base, pero
  la cuota es una sola si las dos usan la misma clave.
- Publicar: Netlify enlazado a GitHub (rama `main`), publica `public/` según `netlify.toml`. Hasta enlazarlo: arrastrar la carpeta `public/` en Deploys.
