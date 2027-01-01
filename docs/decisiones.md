# Registro de decisiones — Señal de Gol

> Una entrada por decisión. No editar decisiones pasadas: si cambian, agregar una nueva que las reemplace.

### D-001 — Repositorio local fuera de la agencia
- **Fecha:** 2026-11-18
- **Estado:** Aceptada
- **Contexto:** proyecto personal, no va al GitLab de Endianness.
- **Decisión:** vive en `~/Proyectos/senal-de-gol` (repo `Fdev030/senal-de-gol` en GitHub). Se trabaja con el
  mismo método de la agencia (Claude Code orquesta, Codex programa, `docs/` como memoria).

### D-002 — La versión publicada en Netlify es la fuente
- **Fecha:** 2026-11-18
- **Estado:** Aceptada
- **Contexto:** GitHub tenía un `index.html` viejo (2026-09-10); Netlify tenía ~90 líneas más nuevas.
- **Decisión:** se tomó el `index.html` de `senaldegol.netlify.app` (sin el comentario que inyecta Netlify) como base.

### D-003 — Políticas RLS para `chat_lecturas`
- **Fecha:** 2026-11-18
- **Estado:** Aceptada
- **Contexto:** la tabla tenía RLS activado sin políticas: la página no podía leer ni guardar lecturas y el
  contador volvía a contar todos los mensajes cada 30 s.
- **Decisión:** políticas `select`/`insert`/`update` para `anon, authenticated` (`sql/21-chat-lecturas-politicas.sql`),
  igual de abiertas que el resto de la app porque el login es propio.

### D-004 — Avisos del chat desde Supabase (WhatsApp + correo)
- **Fecha:** 2026-11-18
- **Estado:** Aceptada
- **Contexto:** el aviso por EmailJS salía del navegador de cada usuario y nunca llegaba (Email History vacío; un envío
  por API desde fuera del navegador sí salió). Franco quiere el aviso también en el WhatsApp personal de su papá.
- **Decisión:** Edge Function `aviso-chat` + Database Webhook; WhatsApp por CallMeBot (gratis, número personal) y correo
  por EmailJS REST con Private Key. Se quita el aviso de `index.html` para no duplicar.
- **Alternativas consideradas:** WhatsApp Cloud API de Meta (exige verificar un negocio); llamar a CallMeBot desde el
  navegador (expone la apikey y depende del navegador del usuario).

### D-005 — Netlify publica solo `public/`
- **Fecha:** 2026-11-18
- **Estado:** Aceptada
- **Contexto:** al enlazar Netlify con GitHub, publicar la raíz expondría `docs/`, `sql/`, `supabase/` y `AGENTS.md`.
- **Decisión:** la página vive en `public/` y `netlify.toml` fija `publish = "public"` sin comando de build.

### D-006 — Lanzamiento público en febrero de 2027
- **Fecha:** 2026-11-19
- **Estado:** Aceptada
- **Contexto:** hoy la usan 4 personas (el papá de Franco, su hermano y dos amigos del papá, que organizan su prode).
- **Decisión:** abrirla a todo público en febrero de 2027. Sigue siendo un proyecto personal, no un producto de Endianness.
- **Consecuencia:** la seguridad (login, lectura pública de `usuarios`, claves en el código) pasa a ser obligatoria antes
  del lanzamiento.

### D-007 — Base de pruebas elegida por el host
- **Fecha:** 2026-11-19
- **Estado:** Aceptada
- **Contexto:** probar en local escribía en la base de producción.
- **Decisión:** segundo proyecto de Supabase (gratis). `index.html` elige la base según `location.hostname`: local y red de
  casa → pruebas; cualquier otro (Netlify) → producción. Etiqueta visible "BASE DE PRUEBAS" para no confundirse.
- **Alternativas consideradas:** una variable de entorno de Netlify (exige un paso de build, que hoy no hay).

### D-008 — Migración del login a Supabase Auth por etapas
- **Fecha:** 2026-11-19
- **Estado:** Aceptada
- **Contexto:** la sesión propia era falsificable, el VIP tenía su clave en el frontend y la recuperación estaba rota.
- **Decisión:** migrar en la etapa 1 a Auth con el mismo UUID de `usuarios`, email interno derivado del UUID y Edge Function `cuentas` para migración transparente, registro y recuperación. La función conserva `password_hash` solo para migrar cuentas aún no migradas y lo anula al completar la migración. `es_admin` y `debe_cambiar_clave` se agregan para el VIP y el cambio obligatorio de su clave. `recuperaciones` guarda hash del token. No se modifican las políticas RLS en esta etapa. El despliegue y la migración de producción se dejan para después de validar; como RLS sigue abierto, migrar antes de cerrar políticas permitiría alterar privilegios.
- **Consecuencia:** la etapa 2 debe borrar `password_hash`, `reset_token` y `reset_expires`, proteger `es_admin` y `debe_cambiar_clave` y cerrar `pub_all`; correr SQL/función en pruebas antes de producción.

### D-009 — Relleno de randoms en el servidor
- **Fecha:** 2026-11-23
- **Estado:** Aceptada
- **Contexto:** el relleno con aleatorios lo hacía el navegador de cada usuario (`runAutoFill` al abrir la fecha y
  `catchUpMissedFechas` cada 60 s), solo mientras tenía la página abierta. Quien no entraba quedaba sin pronósticos
  y el contador de randoms en pantalla no se actualizaba (Lapavota veía 3 disponibles con 1 usado).
- **Decisión:** función `rellenar_randoms()` en Postgres, ejecutada por `pg_cron` cada 5 minutos
  (`sql/23-relleno-randoms-servidor.sql`). Rellena a todos los usuarios, admin incluido, en todos los torneos, aunque
  no los jueguen. Mantiene las reglas anteriores: 3 randoms por torneo, después en blanco; de la fecha más vieja a la
  más nueva; las fechas sin deadline no se rellenan. Una fecha ya contada que recibe un partido nuevo se rellena sin
  descontar otro random. La página la pide por RPC al entrar, al registrarse y cuando una fecha cierra con la página
  abierta, y refresca contador y pronósticos cada minuto.

### D-010 — Etapa 2: base cerrada y contraseñas viejas conservadas
- **Fecha:** 2026-11-23
- **Estado:** Aceptada
- **Contexto:** todas las tablas tenían `pub_all`: con la clave pública cualquiera leía, cambiaba o borraba todo,
  incluidas contraseñas y correos. Borrar las contraseñas viejas obligaba a quien no hubiera entrado a recuperar
  la clave por mail; Franco prefirió conservarlas.
- **Decisión:** `sql/24-etapa2-seguridad.sql`. Las contraseñas viejas pasan a `claves_viejas` (sin políticas, solo
  la lee `cuentas` con service role) y se borran de `usuarios` con `reset_token`/`reset_expires`; la migración
  progresiva sigue indefinidamente. Políticas por tabla: sin sesión solo se leen los torneos; la escritura de
  torneos, fechas, partidos, temporadas y reglamento es solo del VIP (`es_admin()`); los pronósticos ajenos se ven
  al cerrar la fecha y no se aceptan cargas después del cierre; el chat de un grupo lo ven sus miembros y el VIP;
  `chat_lecturas` es de cada uno. El email solo lo ve el VIP (`usuarios_admin()`); `es_admin` y
  `debe_cambiar_clave` no se editan desde la página (`clave_cambiada()`). Solo el VIP renueva randoms; los randoms por
  grupo quedan para después. Los usuarios comunes ya no crean fechas al navegar.

### D-011 — Códigos de grupo privados
- **Fecha:** 2026-11-23
- **Estado:** Aceptada
- **Contexto:** con sesión se podían listar todos los grupos con su código e id, y la política de `grupo_miembros`
  permitía sumarse a cualquier grupo sin código.
- **Decisión:** `sql/25-codigos-grupo.sql`. La columna `codigo` no se puede leer; la ven el admin del grupo y el VIP
  con `codigos_grupos()`. Para sumarse se usa `unirse_grupo(nombre, código, grupo?)`, que verifica en el servidor;
  si hay varios grupos con igual nombre y código devuelve los candidatos con su creador. Directo en la tabla solo se
  agrega el creador como admin de su grupo.

### D-012 — Campeones generales, sin grupos
- **Fecha:** 2026-11-24
- **Estado:** Aceptada
- **Contexto:** la tabla de campeones se podía filtrar por grupo y cada temporada se asignaba a un grupo o a la
  competición general. El papá de Franco quiere un único salón de campeones para todos los usuarios.
- **Decisión:** se quita el filtro por grupo, la etiqueta de grupo de cada tarjeta y el selector del formulario; las
  temporadas se guardan con `grupo_id = null`. La columna `temporadas.grupo_id` queda en la base (no se borra nada);
  las temporadas viejas que tenían grupo se muestran igual, mezcladas con las demás, y al editarlas pasan a generales.

### D-013 — Randoms por grupo
- **Fecha:** 2026-11-28
- **Estado:** Aceptada (en producción desde 2026-11-28)
- **Contexto:** había un solo contador de 3 randoms por usuario y torneo; al pasarlo, el relleno cargaba la fecha en
  blanco para todas las tablas. Desde la etapa 2 solo el VIP podía renovar. Franco quiere que el VIP renueve en la
  tabla general (a quien quiera, en el torneo que quiera) y que el admin de cada grupo maneje los randoms de su grupo,
  con estadística y comparativa propias.
- **Decisión:** `sql/26-randoms-por-grupo.sql`. El relleno carga siempre aleatorios y anota cada fecha en
  `autos_usados` (con `creado_en`; ya no se borra). Renovar agrega filas en `renovaciones_randoms` (`grupo_id` null =
  general, solo el VIP; con grupo, solo su admin y para miembros del grupo). La página calcula con
  `randomsSinPuntos()` qué fechas aleatorias no suman en cada tabla: por usuario y torneo, cada renovación de esa tabla
  empieza una cuenta nueva de 3. La pantalla de pronósticos (contador y "SIN PTS") sigue a la tabla general.
  Las fechas que ya estaban en blanco (`es_blanco`) siguen sin sumar en todas las tablas.

### D-014 — `index.html` partido en módulos ES
- **Fecha:** 2026-11-28
- **Estado:** Aceptada (en producción desde 2026-11-28)
- **Contexto:** toda la app estaba en un `index.html` de ~2.500 líneas.
- **Decisión:** estilos en `css/estilos.css` y el script en módulos ES de `js/` (ver arquitectura), sin build ni
  dependencias nuevas. El corte se hizo con un script, por líneas, sin cambiar código: cada declaración de nivel
  superior pasó a `export` y cada módulo importa lo de los anteriores. `App` sigue en un solo archivo (`app.js`):
  partirlo más exige sacar estado afuera y conviene hacerlo de a una pantalla. `APP_VERSION` pasa a
  `window.APP_VERSION` en `index.html` (sigue con el formato que buscan las versiones viejas, para que se
  actualicen solas) y se sube en cada cambio; antes se había quedado en `2026070922`.
- **Verificación:** ESLint (`no-undef`) sin errores en `js/`; Firefox sin ventana carga la portada en localhost.
  Las claves repetidas de `TEAM_ASSETS` (Flamengo, Independiente Del Valle, Blooming, Boston River) ya estaban y
  apuntan a la misma imagen.

### D-015 — Partidos de ligas europeas desde football-data.org
- **Fecha:** 2026-11-28
- **Estado:** Aceptada (en producción desde 2026-11-28)
- **Contexto:** API-Football dejó RapidAPI y la clave vieja no tenía suscripción. Su plan gratis no incluiría la
  temporada actual, y Franco no va a pagar. El papá carga a mano las fechas argentinas; las ligas europeas no las carga.
- **Decisión:** `partidos-api` suma football-data.org (gratis, temporada actual, sin en vivo) para Premier, La Liga,
  Serie A, Bundesliga, Ligue 1, Champions y Mundial (`LEAGUE_MAP` con `fd`). Lo argentino, la Libertadores y la
  Sudamericana quedan en API-Football (`id`) por si algún día hay plan, y mientras tanto a mano. Copas nacionales,
  Europa/Conference League, MLS, Concacaf y Mundial de Clubes siguen a mano. Los nombres de equipo son el `shortName`
  de football-data.org; los escudos se cargan a mano en `TEAM_ASSETS` con ese nombre.

### D-016 — App instalable (PWA)
- **Fecha:** 2026-11-28
- **Estado:** Aceptada (en producción; instalada y probada en un celular)
- **Decisión:** `manifest.json`, íconos sacados del logo circular que pasó Franco (transparente para "any"; al 80 %
  sobre `#0a3d1a` para "maskable" y para iPhone) y un `sw.js` mínimo: red primero para todo lo del sitio, con copia
  solo para cuando no hay conexión, para no servir nunca una versión vieja. No intercepta Supabase, CDNs ni APIs.
  En el menú aparece "📲 Instalar app": en Android/Chrome abre el aviso del navegador; en iPhone explica cómo
  agregarla a inicio desde Safari. Las notificaciones push quedan para después.
- **Prueba:** el service worker y la instalación necesitan HTTPS (o `localhost` en la misma compu): desde el celular
  por la red de casa (`http://192.168…`) no se ofrecen. Se prueba en producción.

### D-017 — Avisos push
- **Fecha:** 2026-11-28
- **Estado:** Aceptada (en producción desde 2026-11-29)
- **Contexto:** con la app instalable, Franco eligió cuatro avisos: cierre de fecha, mensajes del chat, fecha nueva y
  aviso manual del VIP.
- **Decisión:** Web Push con claves VAPID (pública en `js/config.js`, privada como secreto) y la función
  `avisos-push` (`npm:web-push`). Cada usuario los activa desde el menú (`push_suscripciones`, una fila por celular;
  al cerrar sesión se borra la del celular). La base llama a la función con `pg_net`; dirección y secreto en vault
  (`sql/28-avisos-push.sql`). Cron cada 10 minutos: cierre (deadline en menos de 1 hora, solo a quien le faltan
  pronósticos, todas las fechas que cierran en un aviso) y fecha nueva (cuando todos los partidos de la fecha tienen día y horario —el VIP carga
  el fixture sin horarios una semana antes y los completa a medida que se conocen— y 15 minutos después del último
  partido cargado; las fechas que ya tenían partidos se marcaron como avisadas). Chat por trigger en `comentarios`, sin avisar a quien escribió; el `tag` por chat hace que los avisos
  del mismo chat se reemplacen. Solo torneos visibles.

### D-018 — Panel "estado de la fecha"
- **Fecha:** 2026-11-30
- **Estado:** Aceptada (probada en la base de pruebas)
- **Decisión:** botón "📋 Estado de la fecha" debajo de los partidos de la pantalla de pronósticos, **solo para el VIP**
  (pedido de Franco el 2026-11-30, después de verlo en Prueba1). Muestra completos, parciales (con cuántos cargó) y sin
  pronosticar, de la Competición General o del grupo activo. Solo muestra cantidades, por la función `estado_fecha(fecha, grupo)` (security definer;
  `sql/29-estado-fecha.sql`), y los pronósticos ajenos siguen ocultos hasta el cierre. El VIP puede mandar "📣 Recordar
  a los que faltan": aviso push desde
  `avisos-push` (`tipo: "recordatorio"`) solo a quienes les falta algo, como mucho uno por hora por fecha y tabla
  (`avisos_enviados`, clave `recordatorio:<fecha>:<grupo|general>`), y nunca a quien lo manda.

### D-019 — Reacciones y menciones en el chat
- **Fecha:** 2026-11-30
- **Estado:** Aceptada (probada en la base de pruebas)
- **Decisión:** reacciones con 7 emojis fijos (👍 ❤️ 😂 😮 😢 🔥 ⚽) en `comentario_reacciones` (una fila por mensaje,
  usuario y emoji; se ven las de los mensajes que el usuario puede ver; `sql/30-reacciones-chat.sql`). Botón 🙂 en
  cada mensaje; tocar un emoji pone o saca la propia; al pasar el mouse se ve quién reaccionó. No mandan aviso.
  Menciones: al escribir `@` se sugieren los usuarios del chat abierto (todos en el general, los miembros en un
  grupo); Enter o tocar completa el nombre. Se resaltan los `@nombre` de usuarios reales (los nombres pueden tener
  espacios: se buscan los más largos primero; las propias, con fondo amarillo). `avisos-push` manda al mencionado
  "📣 Fulano te mencionó" en lugar del aviso común del chat, con su propio `tag` para que no lo reemplace otro mensaje.
  Si existen "Juan" y "Juan Pérez", "@Juan Pérez" avisa a los dos.

### D-020 — Protección del chat contra spam
- **Fecha:** 2026-11-30
- **Estado:** Aceptada (probada en la base de pruebas)
- **Contexto:** con el lanzamiento público puede entrar cualquiera; el chat no tenía límites, cada mensaje del general
  avisaba a todos y nadie podía borrar mensajes.
- **Decisión (`sql/31-antispam-chat.sql` y `avisos-push`):** la base rechaza más de 5 mensajes por minuto o 60 por
  hora por usuario (trigger `chat_control`; el VIP no tiene límite). El aviso común de cada chat sale como mucho cada
  5 minutos; las menciones avisan siempre, hasta 3 por mensaje. Cada usuario borra sus mensajes y el VIP cualquiera
  (🗑). El VIP silencia usuarios desde el mensaje (🔇) o desde Ver Usuarios (`usuarios.chat_silenciado`, solo se
  cambia con `silenciar_usuario`): el silenciado sigue jugando pero no escribe ni reacciona. Al borrar un mensaje se
  borran sus reacciones; las respuestas muestran "Mensaje original no disponible".

### D-021 — Página pública del grupo
- **Fecha:** 2026-11-30
- **Estado:** Aceptada (probada en la base de pruebas)
- **Decisión:** `senaldegol.netlify.app/?tabla=<token>` muestra, sin sesión, la tabla de posiciones de un grupo (por
  torneo y de todos juntos): puesto, apodo, puntos, aciertos y exactos. El token (64 caracteres hexadecimales al azar)
  vive en `grupos_publicos`; la tabla nace apagada y la activan, cambian (el link viejo deja de andar) o desactivan el
  admin del grupo y el VIP desde la ventana de miembros, con botón para compartir. La arma la función
  `tabla-publica` con service role, copiando `calcPts` y `randomsSinPuntos` de la página (hay que mantenerlas iguales).
  `main.js` elige entre `TablaPublica` (`js/tabla-publica.js`) y `App` según el parámetro `tabla`.

### D-022 — Salón de la fama
- **Fecha:** 2026-11-30
- **Estado:** Aceptada (probada en la base de pruebas)
- **Decisión:** arriba de la pestaña de campeones, ranking de jugadores por títulos, después segundos y terceros,
  calculado en la página con las temporadas ya cargadas (sin SQL nuevo) y respetando los filtros de torneo y año. Los
  tres primeros en tarjetas oro, plata y bronce (corona al primero); tocando un jugador se ve en qué temporadas ganó
  o hizo podio. Las tarjetas de temporada pasan a encabezado con degradé y el campeón resaltado.

### D-023 — Pozo o premios por grupo
- **Fecha:** 2026-11-30
- **Estado:** Aceptada (probada en la base de pruebas)
- **Decisión:** `grupo_premios` (`sql/33-premios-grupo.sql`): texto libre para los puestos 1° a 5° y una nota. Lo
  activa, edita y desactiva el admin del grupo (o el VIP) desde la ventana de miembros; arranca apagado. Lo ven los
  miembros en Estadísticas, con el grupo elegido, en una tarjeta arriba de la tabla. La app no cobra ni maneja dinero
  (lo dice en el formulario y en la tarjeta), por el riesgo de entrar en la regulación de juegos de azar.

### D-024 — Preparación para el lanzamiento público
- **Fecha:** 2026-11-30
- **Estado:** Aceptada (en producción desde 2026-11-30)
- **Contexto:** revisión antes de abrir a todo público. Los planes gratis pausan el sitio (Netlify, 300 créditos) o
  cortan el servicio (Supabase: 500 MB de base, 5 GB de egress por mes) si se pasan de cuota.
- **Decisiones:**
  - **Estadísticas en la base:** `tabla_posiciones(torneo, fecha, grupo)` (`sql/34-tabla-posiciones.sql`) devuelve una
    fila por jugador con las mismas reglas que `calcPts` y `randomsSinPuntos`; antes la página bajaba todos los
    pronósticos. En la base de pruebas la página también hace la cuenta vieja y avisa si difieren (borrar después).
  - **Avisos que se reparan solos:** al entrar, si el permiso está dado y el usuario no los apagó a propósito
    (`localStorage.sdg_avisos_off`), se vuelve a registrar la suscripción.
  - **Caché:** `_headers` con `no-cache` (revalidar: Netlify contesta 304 sin mandar el archivo) y una semana para
    `/iconos/`; el service worker ya no fuerza `no-store`. Íconos a PNG de 256 colores (1,3 MB → 240 KB).
  - **Privacidad (Ley 25.326):** `privacidad.html`, link en la portada, el registro y Mi Perfil. **Borrar mi cuenta**
    (función `cuentas`, acción `borrar_cuenta`, pide la contraseña): borra datos personales, mensajes, reacciones,
    suscripciones y el acceso; los pronósticos quedan anónimos (`eliminado-xxxxxxxx`) para no cambiar las tablas de
    los demás; en sus grupos, el miembro más antiguo pasa a ser admin, o el grupo se borra si queda vacío. El VIP no
    puede borrar su cuenta desde la página.
  - **Bienvenida:** 4 pantallas la primera vez de cada usuario en cada celular (`localStorage.sdg_bienvenida_<id>`).
  - Se sacaron 4 escudos repetidos de `TEAM_ASSETS` (eran iguales).
- **Pendiente de decidir:** que el relleno de randoms se haga solo en los torneos que cada usuario juega (cambia D-009);
  hoy llena a todos en los 26 torneos, y es lo que más hace crecer la base.

### D-025 — Perfil de jugador y portada nítida
- **Fecha:** 2026-11-30
- **Estado:** Aceptada (en producción desde 2026-11-30)
- **Contexto:** Franco pensó en perfiles con foto, bio y amigos. Se descartaron la foto (moderación, espacio y datos
  personales al abrir al público) y los amigos (los grupos ya cumplen ese papel).
- **Decisión:** tarjeta de jugador de solo lectura que se abre tocando un nombre (Estadísticas, Comparativa, chat y
  Salón de la fama): apodo, escudo del equipo, estado (hasta 60 caracteres, `usuarios.estado`, `sql/35-estado-jugador.sql`;
  el VIP lo puede borrar con `borrar_estado`), puesto y puntos en la general (`tabla_posiciones`), efectividad,
  palmarés, grupos en común y desde cuándo juega. El nombre real solo se muestra si comparten un grupo. Al borrar
  la cuenta también se borra el estado (función `cuentas`).
  Portada: la ilustración de la hinchada, ampliada 4x con Upscayl, se sirve desde Cloudinary con `f_auto,q_auto` a
  1080 px en el celular y 1920 en la compu (antes un PNG de 704 px y 1,3 MB, borroso en pantallas grandes).

### D-026 — Una anotación de random vale solo si hay pronósticos al azar
- **Fecha:** 2026-11-30
- **Estado:** Aceptada (en producción)
- **Contexto:** el VIP tenía anotadas como randoms dos fechas que había cargado a mano; le figuraba "límite alcanzado"
  con un solo random gastado.
- **Decisión:** `sql/36-randoms-fantasma.sql`: el relleno borra primero las anotaciones sin pronósticos `es_auto` del
  usuario en esa fecha. Cubre también fechas borradas y números de fecha reusados en una temporada nueva. No se
  cambió la cuenta de la página ni de `tabla_posiciones`: dejan de ver la anotación cuando la limpieza la borra.

### D-027 — Premios del grupo sin dinero
- **Fecha:** 2026-12-01
- **Estado:** Aceptada (falta probarla en la base de pruebas)
- **Contexto:** al papá de Franco le preocupa que los premios en plata se tomen como juego ilegal (Código Penal, art. 301
  bis: organizar juegos de azar sin autorización). Con el lanzamiento público, cualquier admin podría escribir montos y
  la app parecería una plataforma de apuestas.
- **Decisión:** los premios activos no aceptan cifras, símbolos de moneda ni palabras de dinero (pesos, dólares, lucas,
  palos, guita, plata, mil, millón, CBU…). La página avisa en el formulario y valida con `textoConDinero()`
  (`js/utilidades.js`); la base lo exige con un trigger (`sql/37-premios-sin-dinero.sql`). Desactivar siempre se permite.
- **Límite:** es un filtro de palabras: no impide que lo acuerden por fuera, y algún premio inocente puede rechazarse
  ("medalla de plata"). No reemplaza una consulta con un abogado antes del lanzamiento.

### D-028 — Resultados en vivo desde ESPN
- **Fecha:** 2026-12-01
- **Estado:** Aceptada (falta probarla en localhost y con un partido en juego)
- **Contexto:** Franco y su papá quieren ver en vivo los partidos cargados, como Promiedos. Cargarlo a mano no sirve
  (se juegan varios a la vez). football-data.org gratis no tiene en vivo ni la liga argentina; API-Football gratis no
  tiene la temporada actual; copiar datos de Promiedos va contra sus condiciones y se rompe.
- **Decisión:** el marcador público de ESPN (`site.api.espn.com/.../soccer/<liga>/scoreboard?dates=AAAAMMDD`): gratis,
  sin clave, permite pedirlo desde el navegador y tiene liga argentina, Primera Nacional, Copa Argentina, Copas
  Conmebol, ligas y copas europeas, MLS y selecciones. La página lo pide directo (sin servidor ni función): cada 30 s si
  hay partidos en juego, cada 2 min si no, y solo con la pestaña a la vista. `ESPN_LIGAS` en `js/envivo.js` relaciona
  cada torneo con su liga (Trofeo y Supercopa Internacional se buscan en las argentinas). Los partidos se emparejan
  solos por horario (±3 h) y parecido de nombres, con países traducidos al inglés y local/visitante invertidos.
- **Reglas:** el prode vale a los 90': con alargue se restan los goles después del minuto 90. Postergados y cancelados
  no suman. Solo muestra: el resultado oficial lo sigue guardando el VIP y, si ya está, se usa ese.
- **Riesgo:** no es una API oficial; si ESPN la cambia o la corta, la pestaña muestra "no disponible" y nada más se rompe.
- **Escudos (2026-12-02):** en En vivo, si el equipo no tiene escudo propio en `TEAM_ASSETS`, se usa el de ESPN del equipo
  emparejado (versión de 96 px, ~8 KB; `ShieldImg` acepta `respaldo`). En las demás pantallas siguen solo los propios.

### D-029 — Carga más rápida
- **Fecha:** 2026-12-01
- **Estado:** Aceptada (falta verla en producción)
- **Decisión:** los escudos se piden a 96 px (192 px si se muestran a más de 48) en WebP con formato fijo (con `f_auto` Cloudinary guarda una copia por navegador y cada celular nuevo esperaba), en
  vez de 512 px PNG: ~2 KB en lugar de ~34 KB cada uno (`shieldUrl(nombre, size)`). `scripts/precalentar-escudos.sh` los fabrica de antemano: correrlo al agregar escudos. `index.html` se conecta antes con
  los servidores externos (`preconnect`), baja todos los módulos de `js/` a la vez (`modulepreload`, antes se pedían
  en cadena, de a uno) y las librerías con `defer`. supabase-js queda fija en 2.120.0 (la misma que se usaba con `@2`):
  así el navegador la guarda un año en vez de preguntar cada semana.
- **Para actualizar supabase-js:** cambiar el número en `index.html` y probar el login en localhost.

### D-030 — Randoms solo en los torneos que cada uno juega
- **Fecha:** 2026-12-01
- **Estado:** Aceptada (falta correr `sql/38` en pruebas)
- **Contexto:** el relleno cargaba al azar a todos los usuarios en todas las fechas cerradas de los 26 torneos. El papá
  de Franco no quiere eso (ocupa espacio y suma en torneos que no se juegan).
- **Decisión:** `sql/38-randoms-solo-torneos-que-juega.sql`: el relleno solo va a los torneos donde el usuario cargó al
  menos un pronóstico propio (ni al azar ni en blanco). Los randoms viejos de torneos que no juega quedan; borrarlos
  está en el mismo archivo como paso opcional, porque hoy suman puntos y cambiaría las tablas.

### D-031 — Plan de ingresos
- **Fecha:** 2026-12-06
- **Estado:** Aceptada (plan; nada construido todavía)
- **Contexto:** Franco quiere abrirla a todo público en febrero de 2027 y generar ingresos. El 2026-11-26 se sancionó la
  ley de ludopatía, que prohíbe la publicidad y el patrocinio de apuestas online.
- **Decisión:** cuatro fuentes en este orden: Cafecito, sponsors (fecha, torneo, grupo), grupos Pro para empresas y
  premium de jugadores con Mercado Pago. La publicidad común espera a que haya mucho tráfico. Nada de apuestas, pagar
  nunca da ventaja en los puntos y los datos no se comparten con sponsors. Detalle en `docs/plan-ingresos.md`.

### D-032 — Números de uso y términos y condiciones (fase 0 de ingresos)
- **Fecha:** 2026-12-06
- **Estado:** Aceptada (probada en pruebas; falta producción)
- **Contexto:** para venderle a un sponsor hay que mostrar cuánta gente usa la app, y para cobrar hacen falta reglas
  de uso. Franco no quiere pagar servicios.
- **Decisión:** los números los calcula la base (`sql/40`), sin servicios de estadísticas ni cookies de terceros. Lo
  único nuevo que se guarda es el día en que cada usuario abre la app (`visitas_dia`, sin hora ni IP, se borra a los
  400 días); la cuenta del VIP no cuenta. Términos en `public/terminos.html`: no es apuestas, convivencia, sponsors
  (nunca apuestas, alcohol ni política) y pagos que nunca dan ventaja. Además, en premios se acepta "de plata"
  (medalla de plata), pedido de Franco (`sql/39`).

### D-033 — Consultas en pausa con la app oculta y usuarios a pedido
- **Fecha:** 2026-12-06
- **Estado:** Aceptada (probada en localhost; falta subir)
- **Contexto:** la medición de límites gratis (`docs/limites-gratis.md`) mostró que, con muchos usuarios, Supabase y
  Netlify se agotan por las consultas periódicas y por bajar la lista entera de usuarios.
- **Decisión:** las consultas periódicas solo corren con la app a la vista; el chequeo de versión, cada 15 minutos.
  Los usuarios se piden por id cuando se muestran. Sin grupo, la Comparativa muestra a los que tienen pronósticos en la
  fecha (antes, a todos los usuarios, aunque no jugaran ese torneo; coincide con D-030). Quedan para después: el mail y
  WhatsApp por mensaje del chat (Franco y su papá) y los pedidos a Netlify (con el dominio).

### D-034 — Avisos importantes que no se apagan, cartel para activarlos y campanita
- **Fecha:** 2026-12-06
- **Estado:** Aceptada (probada en localhost con la base de pruebas; falta la función en pruebas y subir)
- **Contexto:** Franco: hay avisos que tienen que llegar aunque la persona no haya tocado el botón. El botón era un solo
  interruptor que apagaba todo (también el cierre de fecha). El celular solo deja mandar avisos si la persona da permiso:
  eso no se puede saltear. Además, para sacar el mail y el WhatsApp del chat (D-033), los avisos tienen que llegar bien.
- **Decisión:** importantes (cierre de fecha, fecha nueva, aviso del VIP, recordatorio) y opcionales (chat y
  menciones). Desde la app solo se apagan los opcionales ("🔔 Avisos" en el menú, `avisos_preferencias`); para no recibir
  nada, se saca el permiso en el celular. Se quitó "Desactivar avisos": con permiso dado, la suscripción se repara sola
  siempre. Cartel fijo arriba mientras el celular no tenga avisos (pedir permiso, cómo desbloquearlo o, en iPhone,
  instalar la app). Campanita en el encabezado con los importantes de los últimos 30 días (tabla `avisos`, una fila por
  aviso y no por usuario; "visto" en el celular), para que los vea quien no dio permiso.
- **Consecuencias:** la campanita se consulta al entrar y al volver a la app (como mucho cada 10 minutos). El aviso de
  cierre en la campanita es general ("revisá que tengas todo cargado"); al celular sigue llegando solo a quien le faltan
  pronósticos. Cada aviso se puede borrar (✕ o "Borrar todos", pedido de Franco): se esconde solo en ese celular
  (`sdg_campana_borrados` en el navegador), porque la fila es compartida; igual se borran solos a los 30 días.

### D-035 — Cafecito: botón y mensaje al cerrar la fecha
- **Fecha:** 2026-12-06
- **Estado:** Aceptada (link cargado: https://cafecito.app/senaldegol; falta subir)
- **Contexto:** fase 1 del plan de ingresos (D-031). Franco todavía no creó la cuenta en cafecito.app.
- **Decisión:** `CAFECITO_URL` en `js/config.js`; vacío, no se muestra nada. Con link: "☕ Invitame un cafecito" en el
  menú, link en el perfil (al lado de Privacidad y Términos) y un mensaje en la pantalla de pronósticos de una fecha que
  cerró hace menos de 7 días y en la que el usuario jugó (no al VIP). La ✕ lo cierra para esa fecha en ese celular
  (`sdg_cafecito_cerrados`). Sin SQL. No aparece mientras la fecha está abierta: no molesta al pronosticar.

### D-036 — Sponsors (primera versión)
- **Fecha:** 2026-12-06
- **Estado:** Aceptada (probada en localhost con la base de pruebas; falta que Franco pruebe el panel como VIP y subir)
- **Contexto:** fase 2 del plan de ingresos (D-031). Lo técnico tiene que estar antes del lanzamiento; la venta, desde
  febrero.
- **Decisión:** tabla `sponsors` (`sql/42`): general, de torneo o de una fecha de un torneo (por número), con logo de
  Cloudinary, link `https://`, desde/hasta y activo. La carga solo el VIP (panel "🤝 Sponsors"). Se muestra uno por
  lugar, el más específico (fecha > torneo > general), con la etiqueta "Sponsor": en la fecha cerrada (nunca mientras
  se pronostica), en Estadísticas (tabla de posiciones) y en la tabla pública del grupo. Vistas (una por sesión y
  lugar) y clics por día y lugar en `sponsor_numeros`, solo totales, con `sponsor_contar()`; el VIP no cuenta. Botón
  "Informe para el sponsor" que copia los números.
- **Quedan para después:** sponsor de grupo pedido por su admin (con aprobación del VIP) y el sponsor en el aviso de
  cierre de fecha. Los conteos se pueden inflar llamando a la función a mano: son orientativos.

### D-037 — Grupos Pro para empresas, clubes y escuelas
- **Fecha:** 2026-12-07
- **Estado:** Aceptada (probada en la base de pruebas; falta producción)
- **Contexto:** fase 3 del plan de ingresos (D-031). Franco pidió hacerla ahora, antes de la venta (marzo–abril); la
  fase 4 (premium) espera a resolver el monotributo y Mercado Pago.
- **Decisión:** `sql/43-grupos-pro.sql`: columnas `plan`, `pro_hasta`, `logo_url`, `color`, `torneos`,
  `aprobar_entradas` y `mensaje_fijado` en `grupos`, que solo cambian por funciones: `vip_plan_grupo` (solo el VIP, a
  mano cuando la empresa paga) y `config_grupo_pro` (el admin del grupo, solo con el Pro vigente). Pedidos para entrar en
  `grupo_solicitudes` (los crea `unirse_grupo` si el grupo pide aprobación; `responder_solicitud` acepta o rechaza).
  `tabla_posiciones` y la función `tabla-publica` cuentan solo los torneos elegidos. Con el Pro vigente: logo y color en
  la barra del grupo, Estadísticas, chat y tabla pública; mensaje fijado; sin sponsors de terceros en Estadísticas y la
  tabla pública; el admin baja la tabla en planilla (CSV con `;` para Excel) y copia un resumen. Al vencer, nada de eso
  se muestra (los datos quedan) y el grupo sigue como uno gratis. Los grupos gratis no cambian. `public/empresas.html`
  explica el servicio con contacto por mail; el precio, por consulta.
- **Quedan para después:** aviso al admin cuando alguien pide entrar (hoy lo ve en Miembros) y cobro automático.

### D-038 — Cobros con Mercado Pago: premium de jugadores y grupos Pro pagos online
- **Fecha:** 2026-12-07
- **Estado:** Aceptada (programada y probada en la base de pruebas; **apagada** hasta el monotributo)
- **Contexto:** fase 4 del plan de ingresos (D-031). Franco quiso dejar todo listo para el día que tenga monotributo y
  credenciales de Mercado Pago. Eligió pago único por temporada; premium con estadísticas avanzadas, insignia, temas de
  colores y más grupos (los gratis pasan a tener tope); y el mismo sistema para cobrar los grupos Pro.
- **Decisión:** `sql/44-pagos-premium.sql`: `ajustes_cobro` (una fila: interruptor `cobros_activos`, precios y tope de
  grupos; la lee cualquiera y la cambia el VIP), `usuarios.premium_hasta`, `grupos.pro_tope`, tabla `pagos` (solo
  lectura: cada uno los suyos, el VIP todos) y `aplicar_pago()` (solo service role; idempotente; aprobado → hasta el
  31/12, o un año más si ya estaba cubierto; devuelto → vuelve al último pago aprobado). Triggers: tope de 3 grupos sin
  premium (solo con cobros prendidos; no saca a nadie) y tope de miembros del Pro comprado. Funciones `pagos` (crea la
  preferencia de Checkout Pro con el precio de la base) y `mp-aviso` (webhook sin JWT: verifica la firma si hay
  `MP_WEBHOOK_SECRET` y siempre consulta el pago a la API antes de aplicarlo). Página: `public/js/premium.js` (pantalla
  ⭐ Premium, estadísticas avanzadas con comparación, temas, insignia en Estadísticas/chat/tarjeta, compra del Pro en
  Miembros, panel 💳 Pagos del VIP); `credenciales.js` separado de `config.js` para que `empresas.html` muestre el pago
  online solo con los cobros prendidos. Precio inicial del premium: $4.990 (se cambia en el panel).
- **Pasos para prenderlo:** `docs/cobros-mercado-pago.md`.

### D-039 — Aviso de pedidos para entrar y sponsor propio de un grupo
- **Fecha:** 2026-12-07
- **Estado:** Aceptada (probada en la base de pruebas; falta producción)
- **Contexto:** lo que quedó para después en D-036 (sponsor de grupo pedido por su admin, con aprobación del VIP) y en
  D-037 (avisar al admin cuando alguien pide entrar).
- **Decisión:** `sql/45`: trigger en `grupo_solicitudes` → `avisos-push` `{tipo:"solicitud"}` → aviso al celular de los
  admins del grupo (como mucho uno por hora por persona y grupo); la tarjeta del grupo muestra "🙋 N". Sponsor de grupo:
  `sponsors` suma `alcance='grupo'`, `grupo_id`, `estado` (pedido/aprobado/rechazado) y los datos del pedido. El admin
  lo pide en Miembros (`pedir_sponsor_grupo`, uno pendiente por grupo, hasta 5 por día; `quitar_sponsor_grupo` para
  cancelar o sacarlo). Al VIP le llega un aviso y lo aprueba en 🤝 Sponsors (sube el logo a Cloudinary) o lo rechaza
  con un motivo; al admin le llega la respuesta. Aprobado, se muestra solo en ese grupo (Estadísticas y tabla pública,
  que lo recibe de su función) antes que cualquier otro, también en los grupos Pro. Sin sesión no se ven los datos del
  pedido (permisos por columna). Precio: $12.000 por temporada (`ajustes_cobro.precio_sponsor_grupo`, lanzamiento;
  lista $15.000), gratis en los grupos Pro. Por ahora se cobra a mano: el VIP lo aprueba sin "Activo" y lo activa
  cuando se acredita el pago (el admin ve "aprobado, falta el pago").

### D-040 — Sponsor en el aviso de cierre de fecha
- **Fecha:** 2026-12-07
- **Estado:** Aceptada (probada en la base de pruebas sin mandar avisos reales; falta producción)
- **Contexto:** lo último que quedaba de la fase 2 (D-036): el aviso de cierre es lo que más se ve de Señal de Gol.
- **Decisión:** el aviso "⏰ Cierra en menos de 1 hora" termina con "Te la trae <sponsor>": el mismo que se ve en esa
  fecha cerrada (de la fecha, si no del torneo, si no el general; nunca uno de grupo, porque el aviso es para todos). Si
  a alguien le cierran varias fechas, va el de la primera. Sin sponsor, el aviso no cambia. Cada aviso que lleva el
  nombre se cuenta en `sponsor_numeros` con el lugar `aviso` (`sponsor_sumar_avisos`, solo service role, `sql/46`) y
  sale en el informe para el sponsor ("llegó en N avisos"). La campanita no lleva sponsor.

### D-041 — Avisos del chat, chat por chat
- **Fecha:** 2026-12-09
- **Estado:** Hecha en el código; falta probar en la base de pruebas y pasar a producción
- **Contexto:** "💬 Mensajes del chat" era un solo interruptor para el general y todos los grupos. Franco pidió poder
  elegir chat por chat.
- **Decisión:** el interruptor general queda igual (`avisos_preferencias.chat`). Con él prendido, en 🔔 Avisos aparece
  debajo una fila por chat (Chat general y cada grupo del usuario) para apagarlos por separado. Se guarda en
  `avisos_preferencias.chats_apagados` (`'general'` o el id del grupo; `sql/47`). `avisos-push` no le manda el aviso
  común a quien silenció ese chat. Las menciones siguen con su propio interruptor y llegan aunque el chat esté apagado.

### D-042 — Nombres de usuario sin repetir por mayúsculas, tildes o espacios
- **Fecha:** 2026-12-09
- **Estado:** Hecha en el código; falta probar en la base de pruebas y pasar a producción
- **Contexto:** `usuarios_nombre_key` comparaba el nombre exacto: "Juanpe" y "JuanPe", o "Martín" y "Martin", podían
  convivir; se prestaba a hacerse pasar por otro y una mención `@juanpe` les avisaba a los dos.
- **Decisión:** `nombre_clave()` (minúsculas, sin tildes ni ñ, espacios juntados) con índice único
  `usuarios_nombre_clave_idx`, y `nombre_disponible()` para el registro (función `cuentas`) y el perfil (`sql/48`).
  Los nombres se guardan sin espacios de más. Se puede cambiar el propio nombre a otras mayúsculas. El login no cambia.

### D-043 — Listas cortas: equipo favorito y filtros
- **Fecha:** 2026-12-09
- **Estado:** Hecha en el código; falta probar en localhost
- **Contexto:** Franco pidió no mostrar de entrada los 200 equipos del perfil ni todos los torneos, fechas y grupos en
  los filtros.
- **Decisión:** en Mi Perfil se ven los 5 equipos más elegidos por los usuarios (si hay menos de 5 con votos, se
  completa con Boca, River, Racing, Independiente y San Lorenzo) y el tuyo; "▾ Ver todos los equipos" abre el buscador y
  la lista completa. Los filtros por torneo (Estadísticas y Campeones), fecha (Estadísticas) y grupo (Estadísticas y
  Comparativa) usan `FiltroCorto` (`js/componentes.js`): "Todos", 5 opciones y la elegida; el resto con "＋ N más".
  Torneos en el orden del admin; fechas: las últimas 5 cerradas del torneo; grupos: los primeros 5. También las
  pestañas de fecha de arriba (`FechaTabs`: las 5 alrededor de la elegida) y el selector del chat (general, 5 grupos,
  el elegido y los que tienen mensajes sin leer).

### D-044 — Link de invitación a cada grupo
- **Fecha:** 2026-12-09
- **Estado:** Hecha en el código; falta correr `sql/49` en pruebas y probar
- **Contexto:** para sumarse había que escribir nombre y código, y el código solo lo ve el admin. Franco pidió un link
  que cualquier miembro pueda copiar y mandar por donde quiera.
- **Decisión:** cada grupo tiene `link_token` (no es el código; no se puede leer de la tabla). En Grupos, "🔗 Invitar"
  (todos los miembros) muestra `…/?unirse=<token>` con Copiar y Compartir; el admin o el VIP pueden cambiarlo y el
  viejo deja de andar. Quien abre el link: si no tiene sesión, ve "Te invitaron a un grupo" en el ingreso (el token
  queda en el celular hasta después del registro o login); con sesión, un cartel con el grupo y "Sumarme". Se suma
  igual que con código: en un Pro que aprueba entradas queda como pedido. Funciones: `link_grupo`,
  `nuevo_link_grupo`, `grupo_de_link`, `unirse_por_link` (`sql/49`).

### D-045 — Ingreso con Google
- **Fecha:** 2026-12-09
- **Estado:** Hecha en el código pero **apagada** (`GOOGLE_LOGIN = false` en `js/config.js`, 2026-12-09). Para prenderla:
  configurar Google y Supabase (Franco), correr `sql/50`, poner `GOOGLE_LOGIN = true`, probar, y volver a agregar a
  `privacidad.html` (en "Qué datos guardamos"): "Si entrás con Google: Google nos pasa tu nombre, tu mail y tu foto
  de perfil. Guardamos el nombre y el mail (la foto no la usamos). No recibimos tu contraseña de Google ni podemos ver
  nada más de tu cuenta." y "Google (solo si elegís entrar con Google)" en "Dónde se guardan".
- **Contexto:** Franco pidió registrarse e iniciar sesión con Google "y demás opciones". Gratis: Google. Apple cobra
  USD 99/año (descartado: Franco no paga). Facebook es gratis pero Meta pide verificar la app/negocio para el público
  (queda para más adelante; el código sirve igual cambiando `provider`).
- **Decisión:**
  - Nuevos: "Continuar con Google" en el ingreso. Si no tiene perfil, pantalla "Último paso" (usuario y nombre real,
    prellenado con el de Google) → `crear_mi_perfil` crea la fila de `usuarios` con el id de la sesión y el mail de
    Google (`sql/50`). "Cancelar" borra el acceso suelto (`cuentas`, acción `descartar_oauth`).
  - Ya registrados: no se unen solos (su mail de Auth es el interno). Se conecta desde Mi perfil con "Conectar con
    Google" (`linkIdentity`, requiere "Manual linking" en Supabase). Si alguien entra con Google con el mail de una
    cuenta con contraseña, `crear_mi_perfil` no crea nada y le dice que entre con su usuario y conecte Google.
  - Cuentas solo con Google: sin "Contraseña" en el menú; login y recuperar contraseña con su mail les dicen que
    entren con Google; borrar la cuenta no pide contraseña (sí BORRAR). `cuentas` devuelve el mail real de Auth.
  - Política de privacidad actualizada (qué datos pasa Google).
- **Configuración (Franco, una vez):**
  1. Google Cloud Console (gratis) → proyecto "Señal de Gol" → Pantalla de consentimiento de OAuth: externa, nombre
     Señal de Gol, mail de soporte senaldegol@gmail.com, links a `/privacidad.html` y `/terminos.html`; publicarla
     ("En producción") para que entre cualquiera.
  2. Credenciales → ID de cliente OAuth → Aplicación web. URIs de redirección autorizados:
     `https://fimnnijbommaskdgulbg.supabase.co/auth/v1/callback` y `https://ptdovhnxremcssitgchk.supabase.co/auth/v1/callback`.
  3. En cada base de Supabase: Authentication → Sign In / Providers → Google: prender y pegar ID y secreto del cliente.
     Authentication → URL Configuration: Site URL `https://senaldegol.netlify.app` y en Redirect URLs
     `https://senaldegol.netlify.app/**` y `http://localhost:8080/**` (más el dominio propio cuando esté).
     Authentication → "Allow manual linking": prendido.

### D-046 — Un celular recibe los avisos de todas sus cuentas
- **Fecha:** 2026-12-09
- **Estado:** Hecha en el código; falta `sql/51` (pruebas → producción), la función `avisos-push` y la página
- **Contexto:** el 2026-12-09 el papá de Franco cargó fechas de la Premier como Admin VIP y a su cuenta de jugador
  (LaPavota) no le llegó "⚽ Ya podés pronosticar" ni lo vio en la campanita. Diagnóstico (consultas en producción):
  los avisos salieron sin errores, pero LaPavota no tenía suscripción a esa hora (se creó a las 21:46, al abrir la
  app). El navegador tiene una sola suscripción y la página se la pasaba a la cuenta que entraba (y la borraba al
  cerrar sesión). Además, lo visto y lo borrado de la campanita se guardaba por celular, no por cuenta.
- **Decisión (regla de Franco: los importantes llegan siempre; solo se cortan desde los ajustes del celular, y se
  manda cada aviso sin esperar a juntarlos):** `push_suscripciones` pasa a ser única por (endpoint, cuenta) (`sql/51`);
  la página registra la suscripción del celular para cada cuenta que entra sin sacársela a otra, y ni cerrar sesión ni
  borrar la cuenta dan de baja el celular. La función manda una sola vez por celular cuando el aviso es igual para sus
  cuentas y borra las vencidas por endpoint. La campanita guarda lo visto y lo borrado por cuenta.
- **Además:** cada aviso importante lleva un `tag` único (antes "nueva" y "cierre" se tapaban entre sí en el celular:
  de tres tandas quedaba visible solo la última) y los de fecha nueva, recordatorio y aviso del VIP esperan hasta 24 h
  a que el celular se conecte (antes 1 h; el de cierre sigue en 1 h porque después ya no sirve). El service worker
  muestra el aviso siempre, con la app abierta o cerrada.
- **Consecuencia:** quien entra a su cuenta en un celular prestado sigue recibiendo ahí sus avisos aunque cierre sesión,
  hasta que el dueño saque el permiso en los ajustes.

### D-047 — Tabla en vivo
- **Fecha:** 2026-12-09
- **Estado:** Hecha en el código; falta probar en localhost con un partido en juego
- **Contexto:** Franco pidió ver en vivo los puntos posibles y quién sube y quién baja.
- **Decisión:** en 🔴 En vivo, debajo de "Así va el día", "📊 Tabla en vivo" por torneo (con pestañas si hay varios):
  tabla oficial del torneo (`tabla_posiciones`, del grupo activo si hay) + los puntos de los partidos que tienen
  resultado de ESPN y todavía no oficial. Columnas: puesto si terminara ahora, ▲/▼ contra el puesto oficial, jugador,
  "+N" en vivo y total. Empatados comparten puesto. Top 10 + tu fila, y "Ver toda la tabla". Solo aparece si hay
  algún partido en vivo o terminado sin resultado oficial. La tabla oficial y los resultados oficiales se releen
  juntos cada 2 min (para no sumar dos veces un partido recién cargado). Sin cambios en la base.

### D-048 — Logros y XP (decisiones de diseño)
- **Fecha:** 2026-12-09
- **Estado:** Lista final aprobada por Franco el 2026-12-11 y programada (`sql/52-logros.sql`, función `avisos-push`, página). Falta probar.
- **Decisiones de Franco:**
  - Primero los **logros**; la **XP y los niveles** (Suplente, Titular, Capitán, Crack, Leyenda) van en una segunda etapa.
  - La XP premia **participar bien** (fecha completa a tiempo, sin aleatorios, logros), no los aciertos: los puntos
    siguen siendo el ranking. Aleatorios y fechas en blanco no dan nada.
  - Logros **gratis para todos** (no son del Premium); al Premium, a lo sumo, algo estético.
  - **Aviso opcional** al ganar un logro (se apaga en 🔔 Avisos, como el chat).
  - **Sin logros ocultos.** Los que faltan se ven en gris con cómo se ganan.
  - Se muestran **solo en el perfil**.
- **Técnico (propuesta):** se calculan en la base (vuelta automática después de cargar resultados), también hacia
  atrás para los que ya juegan; la página solo lee lo ganado. Las reglas van al reglamento.
- **Base para la lista final:** constancia (primera fecha, 10 fechas seguidas sin aleatorios, torneo completo),
  puntería (primer exacto, exacto de 4, 3 exactos en una fecha, fecha perfecta, 5 resultados seguidos), grupo (crear
  grupo, alguien se suma con tu link, ganar una fecha en tu grupo, podio de temporada). Categorías bronce/plata/oro.
- **Lista final (aprobada 2026-12-11):** 14 logros. Constancia: Debut, Sin faltazos (5/10/20 fechas completas seguidas de
  un torneo), Veterano (25/50/100), De punta a punta (oro). Puntería: Primer exacto, Golazo (exactos de 4 pts: 1/5/15),
  Tres de tres (plata), Fecha perfecta (puntos en todos los partidos, mínimo 5; oro), En racha (5/8/12 partidos seguidos
  con puntos, todos los torneos), Ganador de fecha en la general (plata, empate gana todos). Grupo: Fundador (grupo que
  llega a 3), Convocador (5/15/40 jugadores distintos en grupos que creó), Rey del grupo, Podio (3° bronce, 2° plata,
  campeón oro, también los niveles de abajo). Detalle en `docs/reglamento.md` (sección 11).
- **Reglas exactas:** fecha completa = cerrada y con todos sus partidos cargados por el jugador (sin `es_auto` ni
  `es_blanco`); el botón 🎲 Aleatorio cuenta como cargado (se guarda igual y no se puede distinguir). Puntería solo con
  pronósticos propios. Ganadores con las cuentas de `tabla_posiciones` y solo en fechas con todos los resultados. Logros de
  grupo solo con grupos de 3 o más (miembros + creador). Cambios respecto de la charla del 09/12: "alguien se suma con tu
  link" no se puede medir (el link es del grupo) → Convocador cuenta a los que se suman a grupos que creaste; "fecha
  perfecta" pasó de todo exacto (casi imposible) a sumar en todos.
- **Técnico:** catálogo en `logros_catalogo` (lo leen la página y la función); `calcular_logros()` calcula todo en una
  consulta; `revisar_logros()` corre por cron cada 10 min (minuto 5, 15, …) y solo recalcula si cambió la huella de los
  datos (`logros_estado`); guarda en `logros_usuario` y llama a `avisos-push` con `{tipo:"logros"}`, que manda un aviso
  por logro (sin juntar) a quien no lo apagó (`avisos_preferencias.logros`). Al instalar se calcula hacia atrás sin
  avisar. Los logros no se sacan aunque se corrija un resultado.

### D-049 — Suscripción de avisos renovada por el navegador
- **Fecha:** 2026-12-11
- **Estado:** Probada en pruebas el 2026-12-12; falta producción.
- **Contexto:** el navegador (sobre todo Chrome y Firefox en Android) a veces cambia la suscripción de avisos del
  celular; la vieja rebota y la nueva recién se registraba al abrir la app. Mientras tanto no llegaba ningún aviso
  importante (regla de Franco: tienen que llegar siempre).
- **Decisión:** el service worker guarda la última dirección (caché `sdg-suscripcion`, la actualiza al activarse, al
  recibir cada aviso y cuando la página registra la suscripción). En `pushsubscriptionchange` se vuelve a suscribir si
  hace falta y manda a `avisos-push` `{tipo:"renovar", viejo, nuevo}` sin sesión: la función pasa todas las cuentas de
  la dirección vieja a la nueva (la prueba de que es ese celular es conocer la dirección vieja). Si la vieja ya había
  rebotado, la función la guardó en `push_vencidas` (30 días) en vez de perderla.
- **Límite:** Safari en iPhone no dispara el evento; ahí se sigue arreglando al abrir la app.
- **Prueba:** en la base de pruebas, el mensaje `probar-renovacion` al service worker simula el cambio (da de baja la
  suscripción y hace lo mismo que el evento).


### D-050 — Registros prendidos con un control que solo deja pasar Google y la función cuentas
- **Fecha:** 2026-12-12
- **Estado:** En pruebas (hook y registros prendidos por Franco el 2026-12-12). En producción desde el 2026-12-12
  (`sql/54`, hook y registros; registro directo → 403 verificado).
- **Contexto:** desde D-010 "Allow new users to sign up" estaba apagado en las dos bases (las cuentas las crea la
  función `cuentas`). Entrar con Google por primera vez (D-045) necesita los registros prendidos: daba
  "Signups not allowed for this instance".
- **Decisión:** prender los registros y sumar el hook de Auth "Before User Created" (`sql/54`,
  `public.antes_de_crear_usuario`). Deja pasar al proveedor `google` y a las cuentas de `cuentas` (mail
  `<id del usuario>@cuentas.senaldegol.netlify.app`: el id no se puede elegir desde afuera). Rechaza con 403 el resto.
- **Orden en cada base:** `sql/54` → Authentication → Hooks → Before User Created (Postgres, `public.antes_de_crear_usuario`)
  → recién después prender "Allow new users to sign up".
- **Prueba (pruebas, 2026-12-12):** registro directo por `/auth/v1/signup` → 403 con el mensaje; registro común por
  `cuentas` → 200 (cuenta PruebaHook creada y borrada después).

### D-051 — Chat sin mail ni WhatsApp por mensaje
- **Fecha:** 2026-12-12
- **Estado:** En producción (`sql/55` corrido el 2026-12-12).
- **Contexto:** desde D-004 cada mensaje del chat le mandaba al papá de Franco un mail (EmailJS) y un WhatsApp
  (CallMeBot). EmailJS gratis manda 200 mails por mes, y es la misma cuenta que recupera contraseñas: con el lanzamiento
  se agotaría en días y nadie podría recuperar la clave (`docs/limites-gratis.md`).
- **Decisión:** el papá de Franco eligió quedarse solo con los avisos al celular (`aviso_push_chat`, D-017/D-041). Se
  borró el webhook `aviso_chat` de producción; EmailJS queda solo para recuperar la contraseña. La función `aviso-chat`
  sigue publicada pero ya no se llama.
- **Volver atrás:** recrear el webhook en Database → Webhooks (ver `sql/55`).

### D-052 — Renovar la temporada de un torneo
- **Fecha:** 2026-12-12
- **Estado:** `sql/56` y `tabla-publica` en las dos bases (2026-12-12; copia previa de producción `2026-12-12_2233`).
  Probada por Franco en localhost. Falta el push.
- **Contexto:** los torneos no tienen año: la tabla suma todas sus fechas. El Apertura 2026 se cerró a mano (podio
  cargado en el Salón y torneo oculto), pero para 2027 no se podía reusar (las fechas 1–14 ya existen y la tabla
  mezclaría años) y la página no tiene cómo crear torneos.
- **Decisión (Franco, 2026-12-12):**
  - Renueva solo el VIP, torneo por torneo (cada uno termina en su fecha), desde su panel ("🔄 Fin de temporada").
    Los grupos no renuevan por su cuenta: sus tablas vuelven a cero con el torneo.
  - `renovar_torneo` mueve fechas, partidos, pronósticos, `autos_usados` y `renovaciones_randoms` a un torneo
    archivado nuevo (`archivo_de` = el de siempre, `temporada` = nombre, oculto, clave `<clave>_<temporada>`). El de
    siempre queda vacío con la misma clave: grupos, sponsors y chats no cambian.
  - Podio: el general lo propone la página con la tabla final y lo confirma el VIP; el de cada grupo lo calcula la
    base (desempate: exactos, aciertos, nombre). Se guardan en `temporadas`; el Salón muestra solo los generales
    (`grupo_id` nulo); los de grupo cuentan para el logro Podio y salen en la tarjeta de jugador.
  - Temporadas viejas: selector "Temporada" en Estadísticas, para todos. "Todos" suma solo las actuales (también en
    la tabla pública). Grupos Pro: las temporadas viejas de sus torneos cuentan como elegidas.
  - Randoms: no se rellenan temporadas archivadas; quien jugó la temporada anterior sigue recibiendo randoms en la nueva.
- **Desempate del podio de grupo:** exactos y después aciertos. Confirmado por el papá de Franco el 2026-12-13.

### D-053 — Vale el alargue (sin penales) y textos de puntos con ejemplos
- **Fecha:** 2026-12-13
- **Estado:** Programada (APP_VERSION 2026121301, sin subir). Reglamento nuevo en `docs/reglamento.md`, para pegar.
- **Contexto:** pedido del papá de Franco. El cuadro de puntos de Comparativa decía "4 pts: exacto + 3 o más goles" y
  "2 pts: 2 goles o menos", distinto de la cuenta real (`calcPts` y `sql/34`: 4 con 4 goles o más, 2 con hasta 3).
- **Decisión:**
  - La cuenta de puntos no cambia. Se corrigen los textos de Comparativa, Estadísticas y la bienvenida: 2 puntos es el
    exacto con hasta 3 goles (ej. 2-1, 1-0, 0-0) y 4 con 4 goles o más (ej. 3-1, 2-2).
  - Vale el resultado con el alargue y sin los penales (antes: tiempo reglamentario). Los resultados los sigue cargando
    el Admin VIP; En vivo (`envivo.js`) ya no resta los goles del alargue y muestra "Con alargue" y los penales aparte.
    Sin SQL.
  - Reglamento: sección 2 con lista y ejemplos, y Comparativa explicada paso a paso (sección 4). `renderMd` no dibuja
    tablas ni listas anidadas: el reglamento usa solo listas simples.

### D-054 — Pelota de la portada sin marcas
- **Fecha:** 2026-12-13
- **Estado:** Programada (sin subir; va con D-053).
- **Contexto:** la portada mostraba la pelota oficial de la Liga (Argentum "Gambeta" 2026/27 de Adidas, presentada a
  mitad de 2026) con el escudo de la AFA, las tres tiras de Adidas, el sello FIFA Quality y el escudito "Balón de juego".
  Para una página pública que va a cobrar no conviene usar marcas ajenas. Franco pidió una lo más parecida posible.
- **Decisión:** la misma imagen con esas cuatro marcas tapadas con el color de alrededor (el resto del diseño, igual):
  `docs/difusion/pelota-sin-marcas.png` (1440 px) y `public/img/pelota.webp` (180 px, 6,5 KB; se muestra a 60 px).
  La portada ya no la pide a Cloudinary. Cuando salga una pelota nueva, repetir con esa.


### D-055 — Dominio propio con ñ en Cloudflare Pages
- **Fecha:** 2026-12-16
- **Estado:** Programada (sin subir).
- **Contexto:** se registró `señaldegol.com.ar` con ñ (la marca y los stickers impresos son así) y la página se sirve
  desde Cloudflare Pages (`senal-de-gol.pages.dev`, gratis y sin tope de tráfico), además de Netlify. El navegador da el
  dominio en punycode (`xn--sealdegol-m6a.com.ar`), así que `location.origin` armaría links que parecen truchos.
- **Decisión:**
  - `config.js` exporta `DOMINIO` y `SITIO`: en el dominio propio los links para compartir (invitación, tabla pública,
    texto de Grupos Pro, imagen del fixture) salen con ñ; en las otras direcciones, con la propia.
  - Funciones: `cuentas` acepta el dominio propio, Netlify y pages.dev para el link de recuperación (por defecto, el
    propio); `pagos` vuelve de Mercado Pago a cualquiera de esas; `avisos-push` usa el dominio propio de contacto.
  - Buscadores: descripción, `canonical` y Open Graph en `index.html` (canonical también en las otras páginas),
    `robots.txt` y `sitemap.xml`. Las copias de Netlify y pages.dev le dicen a Google que la principal es el dominio.
  - Sin tocar `cuentas.senaldegol.netlify.app` (mails internos de las cuentas).
  - Botón Compartir (invitación y tabla pública): el link va dentro de `text` y no en `url`, porque en `url` el
    navegador lo vuelve a pasar a punycode. Google Search Console verificado por DNS: Cloudflare creó el TXT con el
    nombre repetido (`señaldegol.com.ar.señaldegol.com.ar`, por la ñ) y se corrigió a `@` a mano.

### D-056 — Mudanza de Netlify al dominio propio
- **Fecha:** 2026-12-16
- **Estado:** En producción.
- **Contexto:** Netlify gratis va por créditos (un deploy ~15 y el tráfico también gasta; en 0 pausa la página).
  Cloudflare Pages, donde está `señaldegol.com.ar`, no tiene tope de tráfico. Franco pidió pasar a todos.
- **Decisión:**
  - `netlify.toml`: todo `senaldegol.netlify.app/*` redirige (301) a `https://xn--sealdegol-m6a.com.ar/:splat` con los
    mismos parámetros, salvo `/sw.js`.
  - `sw.js` en la dirección vieja: da de baja los avisos de ese celular (para que no lleguen dos veces cuando se
    activen en el dominio nuevo), borra la caché y se desinstala. En el dominio nuevo funciona igual que antes.
  - Después del deploy, Netlify con los builds frenados: los push solo publican en Cloudflare (gratis).
  - Cada usuario tiene que entrar al dominio nuevo, iniciar sesión, instalar la app y activar los avisos.
  - Íconos `icono-192` e `icono-512` (purpose any) con fondo verde, desde el maskable: con las esquinas transparentes
    el celular les ponía fondo blanco al instalar.

### D-057 — Despertador de Supabase
- **Fecha:** 2026-12-16
- **Estado:** En producción.
- **Contexto:** Supabase gratis pausa el proyecto tras 7 días sin uso (por ejemplo, en un parate sin fútbol). Los
  trabajos de pg_cron corren adentro de la base y no está claro que cuenten como uso.
- **Decisión:** GitHub Actions (`.github/workflows/vigilar.yml`, todos los días a las 9:17) consulta `torneos` con la
  clave anon; si no contesta 200, la ejecución falla y GitHub le manda un mail a Franco. Como el repositorio es público,
  GitHub frena los programados tras 60 días sin commits (avisa por mail antes): en un parate largo, hacer un commit o
  correrlo a mano desde Actions.

### D-058 — Vigilancia de las fuentes de partidos
- **Fecha:** 2026-12-16
- **Estado:** En producción.
- **Contexto:** los partidos vienen de football-data.org, API-Football (sin clave: sus torneos van a mano, D-015) y el
  marcador de ESPN (En vivo). Si una deja de andar, nadie se entera hasta que se usa.
- **Decisión:**
  - `partidos-api` acepta `{accion:"estado"}` sin sesión: prueba las tres fuentes sin gastar cuota (football-data con
    un pedido chico, `/status` de API-Football, el marcador de la Liga en ESPN con agente de navegador, porque al de Deno
    le contesta 403) y devuelve `{fuentes:[{nombre,ok,detalle}], ok}`. Queda 10 minutos en `api_cache` (clave `estado`).
  - Panel del VIP → Partidos de esta Fecha: bloque "🩺 Fuentes de partidos" con el botón Revisar.
  - `vigilar.yml` (D-057) también revisa que la página cargue en el dominio y que las fuentes anden: si algo falla,
    mail de GitHub a Franco.
  - La función de pruebas quedó sin el agente de navegador para ESPN (muestra 403 ahí): actualizarla la próxima vez.

### D-059 — Empujar el ingreso con Google
- **Fecha:** 2026-12-16
- **Estado:** En producción.
- **Contexto:** el mail de recuperar la contraseña depende de EmailJS (con tope por mes); quien entra con Google no lo
  necesita. El botón de Google estaba abajo de todo.
- **Decisión:** en Iniciar sesión y Registrarse, "Continuar con Google" va primero y más grande; debajo, "o con usuario y
  contraseña". A quien entra con contraseña y no conectó Google le aparece un cartel arriba (después del de los avisos,
  de a uno por vez) con "Conectar Google" y ✕; se muestra hasta que lo conecta o lo cierra (`sdg_cartel_google_<id>`).

### D-060 — Randoms justos y revisión completa antes del lanzamiento
- **Fecha:** 2026-12-17
- **Estado:** En producción (sql/57, sql/58, página y funciones).
- **Contexto:** Franco pidió que no haya fallos con los randoms ni en el resto de la página antes de invitar gente.
- **Decisión:**
  - Quien se suma con el torneo empezado arranca con 0 puntos y sus 3 randoms; las fechas que ya cerraron no cuentan
    (acordado con Franco). Sin horario de cierre, cada partido cierra al empezar o al tener resultado (sql/57).
  - La base decide el torneo, la hora y la marca de random de cada pronóstico, y acepta goles de 0 a 20 (sql/58).
  - 🎲 Aleatorio completa solo lo que falta; si ya está todo cargado, pregunta antes de cambiarlo.
  - El creador de un grupo no puede "Salir" (el grupo quedaba sin admin): lo elimina. (Cambiado por D-061.)
  - Eliminar una fecha del medio la deja vacía; solo la última achica el torneo.
  - React y supabase-js se sirven desde `public/lib/` (idénticos a los de npm): si fallaba el otro sitio, la página
    quedaba en blanco.
  - En la pantalla se dice "randoms" siempre (antes también "autos").

### D-061 — Partidos postergados, dejar el grupo a otro, avisos por torneo y randoms que no anulan lo propio
- **Fecha:** 2026-12-17
- **Estado:** En producción (sql/59, página y funciones).
- **Contexto:** pedidos de Franco antes del lanzamiento.
- **Decisión:**
  - **Postergar (VIP, 📅 en el panel):** el partido cierra aparte, en su horario nuevo; sin horario queda abierto. Lo
    cargado queda y se puede cambiar. Si era random, se saca y, si era el único de la fecha, se recupera. Al empezar sin
    cargarlo se completa con un random (gasta uno si no gastó en esa fecha). Los demás no ven los pronósticos de ese
    partido hasta que cierra. Se puede volver a postergar o quitar la postergación.
  - **Salir siendo admin:** hay que elegir a un participante, que pasa a ser admin y creador (`salir_de_grupo`).
  - **Avisos por torneo:** `torneos_apagados` en `avisos_preferencias` (excepción pedida por Franco a "los importantes
    llegan siempre", D-034). Afecta cierre, fecha nueva, recordatorios y campanita; los manuales del VIP llegan a todos.
    Un torneo nuevo arranca prendido.
  - **Más de 3 randoms:** antes anulaba la fecha entera, también lo cargado por el jugador. Ahora solo quedan sin puntos los
    partidos completados al azar, como dice el reglamento. Al cambiarlo, nadie tenía puntos propios anulados.

### D-062 — En las tablas aparecen todos
- **Fecha:** 2026-12-17
- **Estado:** En producción (sql/60, página y función `tabla-publica`, subida por Franco el 2026-12-18).
- **Contexto:** Franco pidió que en todas las tablas aparezcan todos los usuarios; solo aparecía quien tenía pronósticos.
- **Decisión:** `tabla_posiciones` devuelve a todos los del grupo, o a todos los registrados en la general, con 0 si no jugaron.
  Van al final y con "—" en lugar de puesto. Vale para Estadísticas, Comparativa, En vivo y la tabla pública. Excepciones:
  cuentas borradas sin pronósticos y temporadas archivadas (solo quienes la jugaron). Los podios siguen exigiendo haber
  jugado. La función `tabla-publica` ya no tiene su copia de la cuenta: usa `tabla_posiciones`.

### D-063 — Revisión general y de seguridad antes del lanzamiento
- **Fecha:** 2026-12-17
- **Estado:** En producción desde el 2026-12-18 (`sql/61`, página f9e164b, `sql/62`; copia previa `2026-12-18_1339`). Función `cuentas` subida por Franco el mismo día.
- **Contexto:** Franco pidió revisar toda la página y atacarla como un hacker. Los ataques se hicieron en la base de pruebas.
  Frenados de antes: hacerse admin o premium, ver mails, códigos o pronósticos ajenos antes del cierre, pronosticar una fecha
  cerrada o por otro, cambiar resultados, entrar a un grupo sin código, leer chats ajenos y escribir como otro.
- **Decisión:**
  - **Nombre real:** cualquier registrado podía leer el de todos, y la política de privacidad promete que solo lo ven los
    compañeros de grupo. Ahora sale solo por `nombres_reales`, y por `tabla_posiciones` y `estado_fecha` dentro de un grupo.
  - **Nombres de usuario:** 2 a 40 caracteres, sin letras de otros alfabetos ni invisibles, y no se puede usar "Admin",
    "VIP", "Señal de Gol", "Soporte", "Moderador" ni "eliminado-…".
  - **Códigos de grupo:** 10 intentos fallidos cada 15 minutos por cuenta. Nombre del grupo hasta 50, descripción hasta 200.
  - **Avisos al celular:** solo a los servicios de Google, Apple, Mozilla y Microsoft.
  - **`cuentas`:** en una cuenta de Google con contraseña, el mail de acceso se devuelve solo si la contraseña es correcta;
    3 mails de recuperación por hora por cuenta; largos y formato del mail.
  - **Página:** no se puede mostrar dentro de otra (`_headers`); el HTML del reglamento se neutraliza.
  - **Uso:** se abre la fecha que se está jugando (no siempre la 1); el botón Enviar del chat entra en el celular; se lee el
    porcentaje del zoom.
- **Queda sin resolver:** creación de cuentas en masa (hace falta un captcha) y que se pueda averiguar si un mail está registrado.

### D-064 — Nombre propio de las fechas y quitar el cierre
- **Fecha:** 2026-12-18
- **Estado:** En producción desde el 2026-12-18 (`sql/63`, página y `avisos-push`).
- **Contexto:** Franco quería llamar a una fecha "Playoffs", "Octavos" u otro nombre, y no podía dejar una fecha sin cierre
  (el editor obligaba a poner fecha y hora).
- **Decisión:** columna `fechas.nombre` (hasta 30 letras, vacía = "Fecha 17"). El Admin VIP la edita en su panel
  (🏷 Nombre de la fecha) y se ve en las pestañas de fechas, la tabla, la comparativa, En vivo, la imagen del fixture y los
  avisos. El editor del cierre tiene "Quitar cierre". El nombre viaja con la fecha cuando se renueva la temporada.
- **Orden para producción:** `sql/63` → página → `avisos-push` (la función nueva pide la columna).

### D-065 — Tabla de posiciones por año
- **Fecha:** 2026-12-18
- **Estado:** En producción desde el 2026-12-18 (`sql/64` y página).
- **Contexto:** Franco quería que cualquiera pueda ver cómo salió un torneo en un año. Por torneo ya estaba (selector de
  temporada, D-052); faltaba un año para todos los torneos juntos.
- **Decisión:** con "Todos" aparece "Año": suma los partidos de ese año (por horario; si no tiene, el cierre de la fecha) de
  todos los torneos, archivados incluidos, y muestra solo a quienes jugaron ese año. `tabla_posiciones` recibe `p_anio`
  (opcional: sin él da lo mismo que antes) y `anios_jugados()` da los años con resultados. Verificado en pruebas: 2026 =
  temporada actual + Clausura 2026 archivado.

### D-066 — Captcha en el registro (Cloudflare Turnstile)
- **Fecha:** 2026-12-18
- **Estado:** En producción desde el 2026-12-18.
- **Contexto:** un programa podía crear cuentas en masa, y desde D-062 aparecen todas en las tablas.
- **Decisión:** Turnstile (gratis, ya usamos Cloudflare; casi siempre se resuelve solo). Solo en el registro con mail: con
  Google no hace falta. La página manda el código en `captcha` y `cuentas` lo verifica con `TURNSTILE_SECRET`; sin ese
  secreto no se pide, así que el orden de publicación no rompe el registro. Clave pública en `credenciales.js`
  (`TURNSTILE_KEY`): en pruebas, la de prueba de Cloudflare (`1x00000000000000000000AA`; secreto de prueba
  `1x0000000000000000000000000000000AA`); en producción, `0x4AAAAAAG2uEkGgp5iQEtVE`.
- **Producción:** widget en Cloudflare (dominio con ñ en punycode + `senal-de-gol.pages.dev` + `localhost`) → clave
  pública en `credenciales.js` → secreto `TURNSTILE_SECRET` en la función `cuentas` de producción → subir `cuentas` →
  publicar la página.

### D-067 — Editar temporadas archivadas
- **Fecha:** 2026-12-18
- **Contexto:** después de renovar, el Admin VIP no podía cargar resultados que habían quedado pendientes (las archivadas no
  están en ningún menú).
- **Decisión:** en el panel del VIP, "🗄 Temporadas archivadas" con un botón por temporada que la abre en el mismo panel,
  con un cartel y "Volver a la temporada actual". Ahí no se muestran renovar ni visibilidad. El podio guardado no cambia.

### D-068 — Copa América como torneo
- **Fecha:** 2026-12-22
- **Contexto:** Franco quiere sumar la Copa América. La próxima es en Estados Unidos, del 9/6 al 9/7/2028, con 16 selecciones
  (10 de CONMEBOL y 6 de Concacaf que salen de la Copa Oro 2027).
- **Decisión:** torneo `copa_america` (`sql/65`): 6 fases (grupos 1-3, cuartos, semis, final), visible para todos como el
  Mundial, orden 12. Partidos por API-Football (liga 9, `LEAGUE_MAP` y `LIGAS_APISPORTS` de `partidos-api`), En vivo por
  ESPN (`conmebol.america`) y colores propios en la imagen del fixture. Ícono 🏆 hasta que haya logo en Cloudinary.

### D-069 — Partidos argentinos y de CONMEBOL desde ESPN
- **Fecha:** 2026-12-25
- **Estado:** Publicada el 2026-12-26; falta confirmar el botón con un Admin VIP real.
- **Contexto:** "Traer Partidos" en lo argentino, la Libertadores y la Sudamericana pedía `APISPORTS_KEY`, que no está cargada
  (D-015). ESPN, que ya usa En vivo (D-028), tiene esos torneos gratis y sin clave.
- **Decisión:** esos torneos (`espn` en `LEAGUE_MAP`) se piden a ESPN desde la página (`public/js/espn.js`), sin pasar por
  `partidos-api`. Solo reemplaza a D-015 en esos torneos; la Copa América sigue en API-Football.
  - **Nombres:** tabla por código de equipo (`EQUIPOS_ESPN`), no por parecido. Un equipo nuevo entra con el nombre de ESPN y
    avisa; si ese nombre ya es de otro equipo de la app, el partido no se carga y avisa.
  - **Número de fecha:** ESPN no lo da. Se deduce y vale solo si cada equipo juega una vez; si no cierra, pide los días
    (`24/01-27/01`). También acepta etapas (`octavos`, `octavos ida`, `fase 2`, `32avos`, …).
  - **Horarios:** solo los confirmados (`timeValid`). A un partido ya cargado sin horario se le pone; nunca se pisa uno
    cargado ni uno postergado. El cierre de la fecha se sigue poniendo a mano.
- **Riesgo:** no es una API oficial. Si falla, se carga a mano como antes.
- **Prueba:** `node scripts/probar-espn.mjs` (compara con los fixtures oficiales 2027).

### D-070 — "Instalar app" siempre visible y ojito en las contraseñas
- **Fecha:** 2026-12-30
- **Contexto:** al papá de Franco no le aparecía "📲 Instalar app" como usuario normal. No dependía del usuario: el botón salía solo
  si el navegador mandaba el aviso de instalación (`beforeinstallprompt`), y no lo manda siempre.
- **Decisión:** el botón se ve siempre, salvo dentro de la app instalada. Sin aviso del navegador, explica cómo instalarla a mano.
  Los campos de contraseña usan `CampoClave` (`componentes.js`), con un ojito para ver lo que se escribe.
- **No se hizo:** mostrar la contraseña guardada en "Contraseña". Está cifrada en un solo sentido (Supabase Auth): nadie la puede
  leer, y guardarla legible la expondría si alguien entra a la base o agarra el celular desbloqueado.
- **Tabla en vivo (D-047):** se deja. La ven todos los usuarios, solo mientras hay partidos con resultado todavía no oficial.

### D-071 — El link de invitación abre directo en Registrarse
- **Fecha:** 2027-01-01
- **Contexto:** quien abría un link de invitación veía la portada común, sin mención al grupo, y después "Iniciar sesión".
- **Decisión:** sin sesión iniciada, `?unirse=` abre en "Registrarse" con el aviso del grupo. Con sesión, todo sigue igual.
