# Progreso — Señal de Gol

> Registro cronológico (lo más reciente arriba).

## Historial

### 2027-01-02 — Comparativa sin la fila de abajo
- **Responsable:** Claude Code
- **Hecho:** se sacó la última fila ("TOTAL POR FECHA"): mostraba los resultados corridos un casillero (le faltaba la celda de la columna
  Total) y repetía los que ya están bajo los escudos. APP_VERSION 2027010201.
- **Archivos:** `public/js/app.js`, `public/css/estilos.css`, `public/index.html`

### 2027-01-02 — Leyenda en los flyers
- **Responsable:** Claude Code
- **Hecho:** los dos flyers A4 llevan al pie "No arrojar en la vía pública".
- **Archivos:** `docs/difusion/flyers/`
- **Prueba:** los dos PDF quedan en una hoja A4 y el QR del de color se lee.

### 2027-01-01 — El link de invitación abre en Registrarse (D-071) y `www` en Cloudflare
- **Responsable:** Claude Code
- **Hecho:** sin sesión, `?unirse=` abre en "Registrarse" con el aviso del grupo. `www.` redirige (301) al dominio sin `www`. APP_VERSION 2027010101.
- **Archivos:** `public/js/app.js`, `public/index.html`
- **Prueba:** Chrome en tamaño celular con la base de pruebas: invitado sin sesión, con sesión (`Prueba1`) y entrada sin link. Falta
  confirmar con una cuenta nueva real que quede sumada al grupo.

### 2026-12-30 — Instalar app, ojito en contraseñas y placas de fechas (D-070)
- **Responsable:** Claude Code
- **Hecho:** botón "Instalar app" siempre visible, ojito en los 11 campos de contraseña, placas de la Premier (F18 y F19), La Liga (F18),
  Serie A (F17) y Ligue 1 (F15). APP_VERSION 2026123001.
- **Prueba:** Chrome en la base de pruebas con `Prueba1` (usuario normal): ingreso, registro, cambiar contraseña y botón sin errores.

### 2026-12-25 — "Traer Partidos" desde ESPN (D-069)
- **Responsable:** Claude Code
- **Hecho:** Liga Profesional, Primera Nacional, Copa Argentina, Libertadores y Sudamericana se traen de ESPN, sin clave.
- **Archivos:** `public/js/espn.js` (nuevo), `api.js`, `app.js`, `equipos.js`, `index.html` (APP_VERSION 2026122501), `scripts/probar-espn.mjs`
- **Verificación:** Apertura (15), Clausura (15) y Primera Nacional (36 fechas) 2027 iguales al fixture oficial; guardado probado
  con una base simulada; la página abre sin errores. Falta apretar el botón con el Admin VIP en la base de pruebas.

### 2026-12-17 — Revisión completa antes del lanzamiento (D-060)
- **Responsable:** Claude Code
- **Hecho:** sql/57 en producción. Arreglos en la página (versión 2026121701): los partidos se ven apenas se entra (antes
  decía "El Admin VIP debe cargar los partidos" hasta tocar otra fecha), Comparativa y En vivo con más de 1000
  pronósticos, "Actualizar" del chat, dos jugadores con el mismo nombre real en un grupo, cortes de red al entrar,
  respuestas viejas al cambiar rápido de fecha, resultados a medias del VIP, partidos repetidos al traerlos dos veces,
  avisos que se borraban antes de tiempo, grupo que ya no existe, mails largos al entrar. Bienvenida y reglamento nuevos.
- **Verificado:** sql/58 en pruebas (8 controles). Recorrido en Chrome sin ventana contra la base de pruebas: jugador,
  VIP, celular de 390 px, registro, grupos, contraseña, borrar cuenta y corte de red. Con 120 jugadores la versión
  anterior mostraba 65 en la Comparativa; la nueva, los 120.
- **Sin probar:** celular real, ingreso con Google, mail de recuperar contraseña, pagos, y las funciones `avisos-push` y
  `cuentas` nuevas (solo sintaxis).

### 2026-12-16 — Voces de mujeres completas y difusión con el dominio nuevo
- **Responsable:** Claude Code
- **Hecho:** las 27 muestras de mujeres que faltaban (31 en total, más 13 de hombres). `animar.html` y `plan.html` con
  `señaldegol.com.ar` en lugar del link de Netlify. `pendientes.md` al día (dominio, D-053, D-054, redes, stickers).
- **Verificación:** las 31 muestras duran entre 5,6 y 8 s y tienen sonido (medido, sin escucharlas una por una);
  sintaxis de `animar.html` correcta.
  Placa final de los reels y biografía de TikTok: "Gratis y entre amigos" en lugar de "sin apuestas".
- **Falta:** que Franco avise la mudanza a los usuarios.

### 2026-12-13 — Voces naturales con Chatterbox, placas y dominio iniciado
- **Responsable:** Claude Code
- **Hecho:** Chatterbox multilenguaje en CPU (torch 2.6 CPU, Python 3.11 con uv; arreglos: `torch.load` con
  `map_location` cpu y `setuptools<81` para la marca de agua). `servidor-voces.py` sirve voces `cb:<referencia>`
  (~45 s por frase, en caché), `/audio/...` y `POST /grabar`. `voces/armar_muestras.py` arma referencias de ~12 s y la
  frase de prueba de cada persona del banco. Placas de la primera semana (`placas.html`). Categoría de Instagram
  corregida en el plan. Dominio: registro iniciado en nic.ar (pago el 14/12).
- **Verificación:** frase de prueba generada; 13 muestras de hombres (6–7 s cada una, tonos de 95 a 153 Hz); la página de
  muestras carga las tarjetas en Chrome sin ventana; `/audio` responde 200 y 404.
- **Falta:** muestras de mujeres, que Franco elija las voces y probar grabar la voz propia y un reel con Chatterbox.

### 2026-12-13 — Pelota sin marcas en la portada (D-054)
- **Responsable:** Claude Code
- **Hecho:** pelota de la portada sin escudo de la AFA, tiras de Adidas, sello FIFA ni "Balón de juego", en
  `public/img/pelota.webp`. Franco cambió el cafecito a $1.000 y pegó el reglamento nuevo.
- **Verificación:** vista en grande y de cerca en cada zona retocada; portada en localhost (Chrome sin ventana, 420 px).
- **Falta:** el push, junto con D-053, cuando haya otro cambio.

### 2026-12-13 — Alargue, textos de puntos, lanzamiento al 1/1 y logo retocado
- **Responsable:** Claude Code
- **Hecho:** D-053 (textos de puntos con ejemplos, En vivo con el alargue, reglamento secciones 2 y 4); APP_VERSION
  2026121301. Plan de difusión con el lanzamiento el viernes 1/1/2027 (post nuevo ese día; el del 24/1 pasa a "Arrancó
  el Apertura"; textos de diciembre anuncian la fecha; post de puntos con las reglas nuevas). Logo: al jugador se le
  recortó apenas la melena (atrás y arriba) sobre el original de 1024 px (`~/Descargas/WhatsApp Image 2026-11-28 at
  7.16.48 PM.jpeg`); salen `docs/difusion/logo-retocado.png`, `foto-perfil.png` (1080) y los 5 íconos de `public/iconos`
  con las mismas medidas que antes.
- **Verificación:** `node --check` de `app.js` y `envivo.js`; el plan muestra 45 publicaciones y el lanzamiento el
  VIE 1 ENE; los íconos y la foto vistos en grande, en chico y con el recorte redondo de Instagram.
- **Falta:** push (Franco decide cuándo) y pegar el reglamento; cafecito a $1.000 (Franco, en cafecito.app).

### 2026-12-13 — Difusión: animación probada, QR de los stickers y revisión del logo
- **Responsable:** Claude Code
- **Hecho:** `animar.html` probada de punta a punta. La voz `es_MX-ald-medium` hacía caer a Piper (5 fonemas de dos
  letras en `phoneme_id_map`, como "aɪ"): se sacaron del `.onnx.json` en `~/Proyectos/senal-de-gol-voces/modelos`
  (el original quedó como `.onnx.json.original`). `scripts/qr-stickers.sh` genera `docs/difusion/qr/qr-dominio` y
  `qr-netlify` (.svg y .png, corrección H) y `stickers.html` (hoja A4, 12 stickers redondos de 6 cm, se elige el link).
  `.gitignore` con `__pycache__/`.
- **Logo:** el jugador (camiseta 10, pelo largo con rulos, pateando de zurda) recuerda a Maradona. Sin cara ni nombre el
  riesgo es bajo, pero si la marca crece conviene cambiar el número o el pelo; la foto de perfil de las redes ya no lo usa.
  Decide Franco.
- **Verificación:** Chrome sin ventana: escena (diálogos, gestos, celular con la tabla) y chat, sin errores en la
  consola; las 4 voces generan audio. `zbarimg` lee los dos QR y los 12 del PDF impreso de la hoja.
- **Falta:** probar ⏺ Grabar video a mano (Chrome pide elegir la pestaña); imprimir con el dominio cuando funcione.






### 2026-12-12 — Difusión: cuentas y calendario
- **Responsable:** Claude Code
- **Hecho:** `docs/difusion/plan.html` (usuario, nombre, biografías de Instagram y TikTok, destacadas, fijadas, reglas
  y 44 publicaciones del 14/12 al 28/02 con idea y texto) y `docs/difusion/foto-perfil.png` (y `.svg`). Fechas reales:
  final del Clausura 12/12 (River), Trofeo de Campeones 19/12 (a confirmar), sorteo del fixture 22/12, Apertura 2027
  desde el 24/1 (30 equipos, 15 fechas y cuadro de 16).
- **Verificación:** biografías dentro del límite (137/150 y 59/80); Chrome sin ventana: 44 publicaciones, días de la
  semana correctos, se ve bien en compu y celular.
- **Falta:** la página para animar a los personajes; que Franco cree las cuentas.

### 2026-12-12 — Push a producción (11 commits, un solo deploy)
- **Responsable:** Claude Code
- **Hecho:** push `fe1df68..290dbca`: Logros (D-048), suscripción renovada (D-049), ingreso con Google (D-045, D-050),
  chat sin mail ni WhatsApp (D-051), renovar temporada (D-052) y link del fixture como texto. APP_VERSION 2026121203.
- **Verificación:** Netlify sirve 2026121203; `app.js`, `config.js` (GOOGLE_LOGIN = true), `fixture-imagen.js`, `sw.js` y
  `privacidad.html` (sin CallMeBot) responden 200. Créditos de Netlify antes del push: 149,5 de 300 (vencen el 29/12).
- **Falta:** pegar el reglamento nuevo; el dominio, cuando Franco esté con su papá.

### 2026-12-12 — Imagen del fixture: el link va como texto al compartir
- **Responsable:** Claude Code
- **Hecho:** en una imagen el link no se puede tocar. "📤 Compartir" ahora manda también el texto "⚽ No te olvides de
  hacer tus pronósticos en: https://…" (en WhatsApp queda debajo de la foto y se toca) y hay un botón "📋 Copiar texto
  con el link" para pegarlo a mano. APP_VERSION 2026121203.
- **Verificación:** `node --check`. Falta que Franco lo pruebe compartiendo desde el celular.

### 2026-12-12 — Renovar temporada (D-052), en pruebas
- **Responsable:** Claude Code
- **Hecho:** `sql/56` (columnas `torneos.archivo_de` y `temporada`, `renovar_torneo`, `tabla_posiciones` y
  `rellenar_randoms` ajustadas), sección "🔄 Fin de temporada" y ventana en el panel VIP, selector "Temporada" en
  Estadísticas, Salón solo con podios generales, `tabla-publica` sin temporadas viejas en "Todos". APP_VERSION 2026121202.
- **Verificación:** en pruebas, dentro de una transacción deshecha, como VIP: renovar el Clausura movió 17 fechas y 1676
  pronósticos; la tabla del Clausura quedó vacía; la de "clausura_2026" igual a la de antes (general y grupo Pro, 0
  diferencias); "Todos" bajó de 608 a 257 (sin la temporada vieja); podio general + 2 de grupo; repetir el nombre y un
  no VIP dan error; `rellenar_randoms` corre. `node --check` de app.js y de tabla-publica; Chrome sin sesión carga la portada.
- **Después:** Franco lo probó en localhost (renovó el Clausura de pruebas: 17 fechas archivadas, podio general y 2 de
  grupo) y publicó `tabla-publica` en las dos bases. `sql/56` en producción (copia `2026-12-12_2233`); como VIP, la
  tabla responde igual (Todos: 8 jugadores, 892 pts). Falta el push.

### 2026-12-12 — Ingreso con Google probado en pruebas (D-045, D-050) y suscripción renovada en producción (D-049)
- **Responsable:** Claude Code (SQL con psql, código y verificación por la API); Franco (Google Cloud, panel de Supabase,
  funciones `avisos-push` y `cuentas`, pruebas en localhost)
- **Hecho:** copia de producción `2026-12-12_1412`; `sql/53` en producción; `sql/50` y `sql/54` en las dos bases;
  `GOOGLE_LOGIN = true`, texto de Google en `privacidad.html`; al volver de Google sin perfil va directo a "Último
  paso"; pantalla "Cargando..." en vez de la portada mientras se lee la sesión; Google siempre pide elegir la cuenta
  (`prompt: select_account`). APP_VERSION 2026121201.
- **Verificación:** Google prendido en las dos bases (`/auth/v1/settings`); `cuentas` y `avisos-push` nuevas responden
  (renovación con dirección inventada → `renovadas: 0`). Hook en pruebas: registro directo → 403, registro común → 200
  (cuenta borrada). Franco en localhost: cuenta nueva, cancelar, mail ya registrado, conectar desde Mi perfil y borrar;
  después, sin accesos sueltos en Auth. Chrome sin ventana: sin sesión sigue mostrando la portada.
- **Producción:** hook y registros prendidos por Franco; registro directo → 403 verificado.
- **Falta:** el push (junto con Logros y el reglamento nuevo).

### 2026-12-12 — Suscripción renovada (D-049) probada en pruebas
- **Responsable:** Franco (sql/53 y función `avisos-push` en pruebas, prueba en Firefox), Claude Code (guía)
- **Verificado:** `probar-renovacion` desde la consola de localhost: `{renovadas: 3}` (Prueba1, Prueba2 y señaldegol en
  ese Firefox) y endpoint nuevo distinto del viejo. Aviso manual del VIP después: llegó a la dirección nueva.

### 2026-12-11 — Suscripción renovada (D-049) programada
- **Responsable:** Claude Code
- **Hecho:** `sw.js` (guarda la dirección, `pushsubscriptionchange`, prueba `probar-renovacion` solo en pruebas),
  `avisos-push` (tipo `renovar`; las vencidas se guardan 30 días en `push_vencidas`), `sql/53`, aviso al service worker
  desde `registrarSuscripcion` y `APP_VERSION` 2026121102.
- **Verificado:** sintaxis de `sw.js` y `app.js` con `node --check`. Falta la prueba en la base de pruebas.

### 2026-12-11 — Logros (D-048) probados en pruebas
- **Responsable:** Franco (sql/52 en pruebas), Claude Code (prueba en localhost con Prueba1)
- **Verificado:** sql/52 corrió sin errores. En la tarjeta de Prueba1 (Mi Perfil → 🏅 Mis logros): "Logros (9 de 14)",
  chips con medalla, lista por categoría con los que faltan en gris y el siguiente nivel.
- **Después (Franco):** función `avisos-push` nueva en pruebas; interruptor de 🔔 Avisos y aviso al ganar un logro
  probados: andan.

### 2026-12-11 — Logros (D-048) programados
- **Responsable:** Claude Code
- **Hecho:** `sql/52-logros.sql` (catálogo, logros ganados, cálculo, revisión cada 10 min y cálculo hacia atrás sin
  avisar), aviso opcional `{tipo:"logros"}` en `avisos-push`, sección 🏅 Logros en la tarjeta de jugador (ganados como
  chips; "Ver todos y cómo se ganan" con los que faltan en gris), botón 🏅 Mis logros en Mi Perfil, interruptor en
  🔔 Avisos, estilos, reglamento (sección 11) y `APP_VERSION` 2026121101.
- **Verificado:** sintaxis de `app.js` con `node --check`. El SQL y la función no se pudieron probar acá (no hay Postgres
  ni Deno locales): falta correrlos en la base de pruebas.

### 2026-12-10 — D-041 a D-047 en producción
- **Responsable:** Franco (sql/47, sql/48, sql/49, funciones `cuentas` y `avisos-push`, sql/51, en ese orden),
  Claude Code (commit y push de la página, `APP_VERSION` 2026121001)
- **Hecho:** un solo push con avisos chat por chat, nombres sin repetir, listas cortas, link de invitación, avisos con
  varias cuentas por celular, tabla en vivo y los arreglos de hoy. El ingreso con Google viaja apagado (`GOOGLE_LOGIN`).

### 2026-12-10 — D-047 probado en localhost
- **Responsable:** Franco (prueba), Claude Code (guía)
- **Verificado:** la 📊 Tabla en vivo aparece con partidos con resultado de ESPN y sin resultado oficial, con +N,
  ▲/▼ y total. `APP_VERSION` 2026121001 para el push.

### 2026-12-10 — D-043 probado en localhost
- **Responsable:** Franco (prueba), Claude Code (guía)
- **Verificado:** equipo favorito con 5 + "Ver todos"; filtros de Estadísticas, Comparativa y Campeones con "＋ N más" y
  "Ver menos"; pestañas de fecha; selector del chat. Todo anda.

### 2026-12-10 — D-044 probado en pruebas; tarjetas de grupo ordenadas
- **Responsable:** Franco (sql/49 en pruebas y pruebas en localhost), Claude Code (arreglos)
- **Verificado:** Prueba1 copió el link de un grupo; sin sesión el link muestra "Te invitaron a un grupo" y Prueba2 se
  sumó al entrar. Prueba1 (admin) cambió el link.
- **Arreglos:** "Cambiar el link" pasó de texto chico a botón 🔄. Tarjeta de grupo rearmada (estaba amontonada con
  el botón Invitar): nombre arriba; rol, PRO y pedidos en una fila de etiquetas; código abajo; botones del mismo
  tamaño en su propia fila. Revisado en una maqueta en Chrome y por Franco en localhost ("se ven re bien").

### 2026-12-10 — D-042 probado en pruebas
- **Responsable:** Franco (sql/48 y función `cuentas` en pruebas, pruebas en localhost), Claude Code (guía)
- **Verificado:** paso 1 de sql/48 en producción: ningún nombre choca. En pruebas: registro con `prueba1` rechazado;
  Prueba2 cambiando a `PRUEBA1` rechazado (no se guarda nada; el campo conserva lo escrito para corregirlo);
  Prueba2 con espacios de más guarda `Prueba2`.
- **Arreglo:** al abrir Mi perfil se cargan los datos guardados (antes quedaba lo escrito sin guardar, por ejemplo un
  nombre rechazado, al cerrar y volver a abrir). `app.js`; Franco lo verificó en localhost (vuelve a aparecer `Prueba2`).

### 2026-12-10 — D-041 probado en pruebas
- **Responsable:** Franco (sql/47 en pruebas y prueba en Firefox), Claude Code (guía, diagnóstico y arreglo)
- **Verificado:** Prueba2 con el general y un grupo apagados (`chats_apagados` guardado bien). Mensaje de Prueba1 en un
  grupo prendido: aviso al segundo. Con el chat de señaldegol también apagado y más de 5 min desde el último aviso del
  general, mensaje de Prueba1 en el general: no llegó ninguna notificación. Un primer intento no sirvió porque el
  límite de 5 minutos por chat frenó el aviso (se vio en `avisos_enviados`).
- **Arreglo:** al abrir 🔔 Avisos no se guarda nada hasta que cargan las preferencias de la cuenta (antes, al cambiar
  de cuenta, se podían grabar las de la anterior). `app.js`; sintaxis verificada.

### 2026-12-10 — D-046 probado en pruebas
- **Responsable:** Franco (sql/51 y función `avisos-push` en pruebas, prueba en Firefox), Claude Code (guía y docs)
- **Verificado:** en el mismo Firefox, Prueba1 y después Prueba2 activaron avisos: quedaron las dos filas en
  `push_suscripciones` con el mismo endpoint (antes la de Prueba1 desaparecía). Aviso manual del VIP con tres cuentas
  en ese navegador (Prueba1, Prueba2, señaldegol): llegó **una sola** notificación y quedó en la campanita de Prueba1
  y de Prueba2.
- **Falta:** producción (función, sql/51 y página juntas, en el próximo push).

### 2026-12-09 — Tabla en vivo (D-047)
- **Responsable:** Claude Code
- **Hecho:** `js/envivo.js` (tabla oficial + puntos en vivo, sube/baja) y estilos `.ev-f5`, `.ev-mov`, `.ev-suma`.
- **Verificado:** sintaxis. Falta: probarlo con partidos en juego (o con resultados de ESPN de ayer sin cargar).

### 2026-12-09 — Avisos que no le llegaron a LaPavota (D-046)
- **Responsable:** Claude Code; Franco corrió las consultas de diagnóstico en producción.
- **Hecho:** `sql/51`, `registrarSuscripcion` sin pasar la suscripción entre cuentas, `logout` y borrar cuenta sin dar
  de baja el celular, campanita por cuenta, `mandar()` sin duplicados por celular.
- **Verificado:** sintaxis de la página y la función. Falta probar con dos cuentas en el mismo navegador.

### 2026-12-09 — Ingreso con Google (D-045)
- **Responsable:** Claude Code
- **Hecho:** `sql/50-ingreso-con-google.sql`, `cuentas` (`descartar_oauth`, mail real de Auth, avisos para cuentas de
  Google, borrar sin contraseña), página (botón, pantalla "Último paso", Conectar con Google en Mi perfil), estilos,
  `privacidad.html`.
- **Verificado:** sintaxis. Falta: configuración de Google y Supabase (D-045), sql/50 en pruebas y probar los casos.

### 2026-12-09 — Link de invitación a grupos (D-044) y listas cortas en fechas y chat
- **Responsable:** Claude Code
- **Hecho:** `sql/49-link-invitacion-grupo.sql`, botón 🔗 Invitar, modales de compartir y de aceptar, aviso en el
  ingreso; `FiltroCorto` con clases propias para `FechaTabs` y el selector del chat.
- **Verificado:** sintaxis. Falta: sql/49 en pruebas y probar el link con otro usuario (Prueba2).

### 2026-12-09 — Listas cortas: equipo favorito y filtros (D-043)
- **Responsable:** Claude Code
- **Hecho:** `FiltroCorto` en `componentes.js` y `.ftab-mas`; perfil con los 5 más elegidos y la lista desplegable;
  filtros de Estadísticas, Comparativa y Campeones.
- **Verificado:** sintaxis; hooks antes de los returns del componente. No se pudo abrir en Chrome (extensión sin
  conexión): falta probarlo en localhost.

### 2026-12-09 — Nombres de usuario sin repetir (D-042)
- **Responsable:** Claude Code
- **Hecho:** `sql/48-nombres-sin-repetir.sql` (paso 1: lista de choques; paso 2: índice y `nombre_disponible`),
  función `cuentas` (registro) y perfil en `app.js` (también exige 2 caracteres, como el registro).
- **Verificado:** sintaxis de `app.js` y de `cuentas`. Falta: correr sql/48 en pruebas y probar registro y perfil.

### 2026-12-09 — Avisos del chat, chat por chat (D-041)
- **Responsable:** Claude Code
- **Hecho:** `sql/47-avisos-chat-por-chat.sql`, función `avisos-push` (filtra a quien silenció ese chat), menú 🔔 Avisos
  con una fila por chat y estilo `.avisos-sub`. `APP_VERSION` 2026120901.
- **Verificado:** sintaxis de `app.js` y de la función. Falta: sql/47 y la función en pruebas, y probar en localhost.

### 2026-12-07 — Sponsor en el aviso de cierre de fecha (D-040)
- **Responsable:** Claude Code; Franco probó el panel 🤝 Sponsors como VIP (anda).
- **Hecho:** `sql/46-sponsor-aviso-cierre.sql`, función `avisos-push` (elige el sponsor de la fecha y cuenta los
  avisos), informe del sponsor con "llegó en N avisos" y texto del panel; reglamento (sección 9).
- **Verificado:** sql/46 en pruebas; `sponsor_sumar_avisos` suma (3 + 2 = 5) y un jugador no puede llamarla; la
  elección probada en node con los casos fecha, torneo, general y sin sponsor; sintaxis de la función.
- **Producción (Franco, 2026-12-07):** `sql/46` y `avisos-push` publicada. Verificado: `sponsor_sumar_avisos` existe en
  producción y no la puede llamar nadie sin service role; en pruebas, la revisión cada 10 minutos sigue respondiendo
  bien con la función nueva (sin errores).
- **Prueba real en pruebas (22:20 UTC):** fecha 99 de la Premier cerrando en 50 min con un sponsor de esa fecha: la
  revisión mandó 2 avisos de cierre sin errores y contó 2 en `sponsor_numeros` (lugar aviso). Datos de prueba borrados.

### 2026-12-07 — Precio del sponsor de grupo
- **Responsable:** Claude Code
- **Hecho:** $12.000 por temporada (lanzamiento; lista $15.000), gratis en grupos Pro: `ajustes_cobro.precio_sponsor_grupo`
  (sql/45), campo en 💳 Pagos, precio en el pedido del admin y en `empresas.html`; aprobado sin pago, el admin ve
  "aprobado, falta el pago" y el aviso lo dice. Investigación en `docs/plan-ingresos.md`.
- **Verificado:** sql/45 corrido otra vez en pruebas (sin perder datos); en Firefox, Miembros muestra el aprobado sin
  pagar. El pedido de "Parrilla Don José" quedó otra vez pendiente.

### 2026-12-07 — Aviso de pedidos para entrar y sponsor de grupo (D-039)
- **Responsable:** Claude Code
- **Hecho:** `sql/45-avisos-solicitudes-sponsor-grupo.sql`, función `avisos-push` (tipos solicitud, pedido_sponsor y
  sponsor_respuesta), función `tabla-publica` (devuelve el sponsor del grupo), `sponsors.js` (pedidos en el panel del
  VIP y `SponsorGrupo` en Miembros), "🙋 N" en la tarjeta del grupo. Arreglo: si el ícono de un torneo no carga, se ve
  ⚽ y no el link.
- **Verificado en la base de pruebas:** el admin pide y su pedido nuevo reemplaza al pendiente; link sin https no pasa;
  un no admin no puede pedir, ni ver el pedido, ni aprobarlo; aprobado lo ven todos y sin sesión solo las columnas
  públicas; quitar anda; los triggers mandan las llamadas a avisos-push (3 en cola). En Firefox: "🙋 1" en la tarjeta,
  pedido enviado desde Miembros, y el sponsor aprobado en Estadísticas del grupo Pro. Quedan en pruebas el pedido de
  "Parrilla Don José" y el de FrancoPrueba para entrar, para probar aprobar y aceptar.
- **Producción (Franco, 2026-12-07):** `sql/45` y las funciones `avisos-push` y `tabla-publica` en las dos bases.
  Verificado: en producción existen las columnas nuevas y `precio_sponsor_grupo` = 12000, y `pedir_sponsor_grupo`
  rechaza a quien no tiene sesión; en pruebas, un pedido para entrar disparó `avisos-push` → 2 avisos enviados a
  Prueba1 (sin errores), y `tabla-publica` devuelve el sponsor aprobado del grupo.
- **No probado:** el panel 🤝 Sponsors en pantalla (lo prueba Franco como VIP).

### 2026-12-07 — Términos y reglamento con el premium; precio investigado
- **Responsable:** Claude Code; Franco corrió `sql/44` en producción.
- **Hecho:** `terminos.html` sección 7 (premium y grupos Pro: precio, pago único, duración, tope de 3 grupos,
  arrepentimiento de 10 días con link sin sesión y respuesta en 24 h). Link "Botón de arrepentimiento" en la portada,
  la pantalla Premium, la compra del Pro y `empresas.html`, solo con los cobros prendidos. `docs/reglamento.md`: grupos
  Pro y tope en Grupos, sección 10 ⭐ Premium (el VIP pasa a 11). Precio recomendado en `docs/plan-ingresos.md`.
- **Verificado:** portada en Firefox con cobros prendidos muestra el botón y apagados no; ancla `#arrepentimiento`.

### 2026-12-07 — Cobros con Mercado Pago listos y apagados (fase 4, D-038)
- **Responsable:** Claude Code
- **Hecho:** `sql/44-pagos-premium.sql`, funciones `pagos` y `mp-aviso`, `public/js/premium.js`,
  `public/js/credenciales.js`, pago online en `empresas.html` y `docs/cobros-mercado-pago.md`. APP_VERSION 2026120703.
- **Verificado en la base de pruebas:** con cobros apagados nadie tiene tope y no aparece nada nuevo; prendidos, el
  4.º grupo da TOPE_GRUPOS (también al crear), el premium entra igual, crear el primer grupo propio anda, y el Pro
  Chico corta en su tope. `aplicar_pago`: aprobado da premium o Pro hasta el 31/12/2027 (estamos en diciembre), un
  aviso repetido no cambia nada, un segundo pago suma un año, rechazado no da nada, devuelto lo saca; un jugador no
  puede llamarla, ni cambiar el interruptor ni su `premium_hasta`, ni ver pagos ajenos. Firma de `mp-aviso` probada
  con una hecha en node (válida sí; otra clave, otro pago o sin firma, no). Capturas en Firefox: pantalla Premium sin y
  con premium, tema azul aplicado, ⭐ en Estadísticas, compra del Pro en Miembros; `empresas.html` muestra el pago
  online solo prendido. La base de pruebas quedó con los cobros apagados.
- **No probado:** el pago real contra Mercado Pago (faltan credenciales de prueba) y el panel 💳 Pagos en pantalla.

### 2026-12-07 — En producción: grupos Pro, precios y cafecito
- **Responsable:** Claude Code (precios investigados, empresas.html y push); Franco (`sql/43` y función `tabla-publica`
  en producción, prueba en localhost)
- **Hecho:** empresas.html con precios por temporada y 20% de lanzamiento (ver `docs/plan-ingresos.md`) y botón de
  WhatsApp. Un push con grupos Pro y cafecito a la vista, APP_VERSION 2026120702.

### 2026-12-07 — Grupos Pro (D-037)
- **Responsable:** Claude Code (SQL en pruebas, página y función); Franco (pruebas en localhost, SQL y función en producción)
- **Hecho:** `sql/43-grupos-pro.sql` (corrido en pruebas con psql), `js/grupos-pro.js`, `empresas.html`, cambios en
  `js/app.js`, `js/tabla-publica.js`, la función `tabla-publica` y `css/estilos.css`. El "Grupo de prueba" quedó Pro hasta
  el 30/06/2027 con logo, color violeta, Clausura y Premier, aprobación y mensaje fijado; Prueba5 tiene un pedido.
- **Verificación:** permisos con psql en una transacción deshecha (Prueba1 no puede hacerse Pro ni cambiar columnas a
  mano, un miembro no configura, el logo rechaza lo que no es https, el pedido queda pendiente y el admin lo acepta, la
  tabla cuenta solo los torneos elegidos y al vencer vuelve a todos). Firefox sin ventana con Prueba1: Grupos, Miembros
  (panel Pro y pedido), Estadísticas y chat con la marca; resumen y planilla con datos de ejemplo.
- **Falta:** prueba de Franco; en producción, primero `sql/43` y la función `tabla-publica`, después el push (la página
  pide las columnas nuevas: sin el SQL, los grupos no cargan).

### 2026-12-07 — Cafecito más a la vista, sin subir
- **Responsable:** Claude Code; Franco (pedido: "quedó medio oculto")
- **Hecho:** botón naranja "☕ Cafecito" en el encabezado, al lado de la campanita (en el celular, solo la taza); en el
  menú lateral sube debajo de las secciones, destacado; en la barra de arriba del celular, después de las secciones.
  Se mantienen el link del perfil y el mensaje en la fecha cerrada. En pantallas de hasta 420 px el encabezado se
  achica y, hasta 380 px, el usuario muestra solo su escudo, para que entre todo.
- **Verificación:** captura de Firefox sin ventana del encabezado a 320, 360, 400 y 1000 px; Franco lo vio en localhost y anda.

### 2026-12-07 — Escudos de Europa y Mundial de Clubes
- **Responsable:** Claude Code (escudos y función); Franco (Cloudinary, función en pruebas, prueba en localhost)
- **Hecho:** `TEAM_ASSETS` suma Mundial de Clubes, Champions, Premier, La Liga, Serie A, Bundesliga y Ligue 1, con
  el nombre de Franco y los de football-data.org (344 nombres). `partidos-api` cambia "Liverpool" de football-data por
  "Liverpool FC": "Liverpool" a secas es el de Uruguay. Función publicada en pruebas y producción (Franco).
- **Verificación:** precalentado 338 escudos, 0 errores. En localhost aparecen todos; Liverpool FC y el de Uruguay
  salen con su escudo.
- **Subido:** un push junto con la imagen del fixture, APP_VERSION 2026120701.

### 2026-12-07 — Imagen del fixture para el VIP
- **Responsable:** Claude Code; Franco (plantilla de Canva y letras)
- **Hecho:** `js/fixture-imagen.js` y botón "🖼️ Imagen del fixture" en Partidos de esta Fecha. Dibuja en el navegador la
  imagen que Franco hacía en Canva: plantilla (`img/plantilla-fixture.jpg`) de fondo, recuadro con torneo, ronda, día
  y hora (hora de Argentina) y equipos con escudos; Bebas Neue, Anton (link) y Roboto Condensed (frase). Hasta 8
  partidos por imagen (15 → 8 + 7). Colores del recuadro e ícono según el torneo; los torneos sin color propio usan el
  verde de Señal de Gol. Torneo, ronda y nombres se pueden corregir (los nombres quedan guardados en el navegador).
  Descargar o compartir (WhatsApp desde el celular).
- **Verificación:** Firefox sin ventana con datos inventados: Clausura con 8 y con 15 partidos (dos imágenes) y Premier
  con 7. Falta la prueba de Franco en localhost con partidos reales.
- **Pendiente:** hecho: plantilla de Canva (PNG 768×1376, guardada como JPEG de calidad 92).

### 2026-12-06 — En producción: Cafecito y Sponsors
- **Responsable:** Claude Code (copia, SQL con psql y push); Franco (prueba del panel como VIP en localhost)
- **Hecho:** copia `2026-12-06_2322`; `sql/42` en producción; un push con APP_VERSION 2026120603.
- **Verificación:** SQL 42: tablas con RLS, 3 políticas y `sponsor_contar`. Netlify publicó 2026120603; `sponsors.js`
  responde 200 y `config.js` tiene el link de Cafecito.

### 2026-12-06 — Sponsors (D-036) y link de Cafecito, sin subir
- **Responsable:** Claude Code
- **Hecho:** `sql/42` (tablas `sponsors` y `sponsor_numeros`, función `sponsor_contar`), `js/sponsors.js` (banda y panel
  del VIP), banda en la fecha cerrada, Estadísticas y tabla pública; "🤝 Sponsors" en el menú del VIP.
  `CAFECITO_URL` = https://cafecito.app/senaldegol.
- **Verificación:** `sql/42` corrido en pruebas (primero falló por un nombre de columna ambiguo en la función; se
  corrigió). Permisos con psql en una transacción deshecha: sin sesión y usuarios comunes ven solo activos y vigentes,
  no editan ni leen números; el VIP ve todos y no suma; la base rechaza logos que no son de Cloudinary y un sponsor de
  fecha sin torneo. Firefox sin ventana con Prueba1 y un sponsor de prueba: no aparece en la fecha 1 (sin horario),
  aparece en la fecha 16 cerrada, en Estadísticas y en la tabla pública (que tarda un poco más con sesión iniciada);
  `sponsor_numeros` sumó una vista en cada lugar. Panel (copia de la página abierta como Prueba1): lista, aviso de logo
  inválido y la base no deja guardar a quien no es VIP. Datos de prueba borrados.
- **Pendiente:** Franco: probar el panel como VIP en localhost (crear, editar, informe). Después: `sql/42` en
  producción y un push.

### 2026-12-06 — Cafecito (D-035, sin subir)
- **Responsable:** Claude Code
- **Hecho:** `CAFECITO_URL` en `config.js` (vacío por ahora), botón en el menú, link en el perfil y mensaje en una fecha
  cerrada hace menos de 7 días en la que jugó, que se cierra con la ✕.
- **Verificación:** Firefox sin ventana con Prueba1 sobre una copia de la página con un link de prueba y sin el límite
  de 7 días: botón en el menú, mensaje en la fecha 16 cerrada (compu y celular) y la ✕ lo cierra. `node --check`.
- **Pendiente:** Franco: crear la cuenta y pasar el link; después, un push.

### 2026-12-06 — En producción: Fase 0 de ingresos, menos consumo y avisos importantes con campanita
- **Responsable:** Claude Code (copia, SQL con psql y push); Franco (función `avisos-push` en producción)
- **Hecho:** copia de producción `2026-12-06_2153`; `sql/39`, `sql/40` y `sql/41` corridos en producción; un solo push
  de 7 commits (D-032, D-033, D-034) con APP_VERSION 2026120602.
- **Verificación:** SQL 39: función guardada (el `ROLLBACK` del final es la verificación del archivo). SQL 40:
  `visitas_dia` con RLS y las dos funciones creadas. SQL 41: las dos tablas con RLS y sus 4 políticas. Netlify publicó
  2026120602; `app.js` (con el cartel y la campanita), `numeros.js`, `terminos.html` y `estilos.css` responden 200.
- **Falta:** avisarles a los usuarios del cambio de avisos y que el papá de Franco tenga los avisos en su celular.

### 2026-12-06 — Avisos importantes, cartel para activarlos y campanita (D-034, sin subir)
- **Responsable:** Claude Code
- **Hecho:** `sql/41` (tablas `avisos` y `avisos_preferencias`); función `avisos-push`: los importantes (cierre, fecha
  nueva, aviso del VIP, recordatorio) se guardan en la campanita y el chat y las menciones respetan las preferencias.
  Página: cartel arriba mientras el celular no tenga avisos, campanita con número de no leídos, "🔔 Avisos" en el menú
  con los opcionales (se quitó "Desactivar avisos"). Privacidad: menciona las preferencias.
- **Verificación:** `sql/41` corrido en pruebas; RLS probada con psql dentro de una transacción deshecha (un miembro ve
  el aviso de su grupo, alguien de afuera no; nadie lee preferencias ajenas; escribir en `avisos` da "permission
  denied"). Función: `tsc --strict` sin errores. Firefox sin ventana con Prueba1 en localhost: sin permiso aparece el
  cartel y "Activar avisos"; la campanita muestra 2 avisos de prueba (uno del grupo) y el número se borra al abrirla;
  con una suscripción simulada desaparece el cartel, el menú dice "🔔 Avisos" y apagar el chat guarda `chat=false`.
  Capturas en compu y celular. Datos de prueba borrados. Firefox sin ventana no puede suscribirse de verdad (AbortError
  del servicio de Mozilla), así que el aviso real al celular falta probarlo.
- **Prueba de Franco (mismo día, Firefox de la notebook contra pruebas):** con el chat apagado, un mensaje del Grupo de
  prueba no se mandó (`intentos: 0`), la mención `@Prueba1` sí llegó y el aviso manual llegó y quedó en la campanita.
  La función nueva quedó también en producción por error; no afecta nada hasta correr `sql/41` (sin las tablas, el
  filtro no filtra y la campanita no guarda). Los usuarios ya no tienen TRUNCATE ni otros permisos sobre `avisos`.
- **Después:** borrar avisos de la campanita (✕ por aviso y "Borrar todos"; se esconden en ese celular). Probado en
  Firefox sin ventana: borrar uno, sigue borrado al recargar, el número no los cuenta, "Borrar todos" deja la lista vacía.
- **Pendiente:** en producción `sql/39`, `sql/40` y `sql/41` y un solo push (la función ya está).

### 2026-12-06 — Menos consumo de los planes gratis: consultas en pausa y usuarios a pedido (D-033, sin subir)
- **Responsable:** Claude Code
- **Hecho:** las consultas de cada 30 s (chat) y 60 s (mis pronósticos y randoms) no corren con la app oculta y se
  repiten al volver; el chequeo de versión pasó a 15 minutos y solo a la vista. Ya no se baja la lista entera de
  usuarios: `cargarUsuarios(ids)` en `app.js` pide solo los que se muestran (Comparativa, En vivo); la lista completa,
  solo el VIP al cargar un campeón.
- **Verificación:** Firefox sin ventana manejado por WebDriver BiDi, con sesión de Prueba1 en localhost: 0 pedidos a
  Supabase en 70 s con la app oculta, 6 al volver, 12 en 70 s a la vista; la Comparativa muestra los 7 jugadores y pide
  usuarios por id; "Así va el día" con un partido real terminado (Osasuna–Elche, cargado y borrado en pruebas) muestra
  los 7 jugadores; sin errores en la consola.

### 2026-12-06 — Fase 0 de ingresos: panel de números y términos; "de plata" en premios (sin subir)
- **Responsable:** Claude Code
- **Hecho:** panel 📊 Números del VIP (`js/numeros.js`, `sql/40`: tabla `visitas_dia`, funciones `registrar_visita` y
  `estadisticas_uso`) con datos por semana, torneos más jugados y botón "Copiar resumen para un sponsor".
  `public/terminos.html` enlazado en la portada, el registro y el perfil; privacidad actualizada (días de entrada,
  números solo totales). Premios: "medalla de plata" / "copa de plata" se aceptan (`utilidades.js` y `sql/39`).
- **Verificación:** `sql/39` y `sql/40` corridos en pruebas. SQL 39: "Medalla de plata y copa de plata" pasa y
  "Se lleva la plata" da error; misma regla en node con 7 ejemplos. SQL 40: el VIP ve los números y un usuario común
  recibe "Solo el VIP"; `registrar_visita` guarda una fila. Capturas en Firefox sin ventana del panel (compu y celular,
  con los números reales de pruebas) y de los términos en el celular. `node --check` de los módulos.
- **Pendiente:** `sql/39` y `sql/40` en producción y un solo push (APP_VERSION 2026120602).
- **Después (mismo día):** privacidad lista para sponsors (sin "sin fines de lucro" ni "no tiene publicidad"; los
  sponsors no reciben datos). Límites gratis medidos en `docs/limites-gratis.md` (tamaños reales de respuestas con un
  usuario de prueba y de los archivos publicados en Netlify).

### 2026-12-06 — En producción: premios sin dinero, En vivo, carga más rápida y randoms solo donde juega
- **Responsable:** Franco (prueba en localhost con la base de pruebas), Claude Code (SQL con psql y push)
- **Hecho:** copia de producción `2026-12-06_1254`; `sql/37` y `sql/38` corridos en producción; borrados los randoms
  viejos de torneos que cada usuario nunca jugó (decisión de Franco: 1578 pronósticos al azar de 11 usuarios; quedaron
  2335 pronósticos en total) y 32 anotaciones sueltas de `autos_usados`. Borrados el archivo y los datos de la prueba
  del En vivo (fecha 99) en la base de pruebas. Un solo push con APP_VERSION 2026120601.
- **Verificación:** SQL 37: trigger creado y ningún grupo con premios con dinero (verificación 2 vacía). SQL 38: índice
  creado. Después del borrado, 0 randoms en torneos no jugados. En vivo: 20 partidos reales del 6/12 emparejados con ESPN.

### 2026-12-01 — Premios sin dinero (D-027) y pestaña En vivo (D-028), sin subir
- **Responsable:** Claude Code
- **Hecho:** los premios no aceptan cifras, monedas ni palabras de dinero (página y `sql/37`). Pestaña 🔴 En vivo
  (`js/envivo.js`) con datos de ESPN, emparejados solos con los partidos de la app por liga, horario y nombres.
- **Verificación:** regla de premios con 15 ejemplos en node. En vivo: emparejamiento con 7 partidos reales (incluye
  local/visitante invertidos, alargue, penales y uno inexistente); capturas en Firefox sin ventana de una página de
  prueba con datos inventados y ESPN real (hoy, mañana y ancho de celular). El SQL 37 no se corrió todavía.
- **Después (mismo día):** carga más rápida (D-029; portada probada en Firefox sin ventana con los cambios) y
  `sql/38`: randoms solo en los torneos que cada uno juega (D-030, no corrido).
- **Escudos:** con `f_auto` Cloudinary guardaba una copia por navegador (`vary: User-Agent`) y cada celular nuevo esperaba
  ~0,5 s por escudo; pasaron a WebP fijo (`f_webp,q_80`, una copia para todos) y sin carga diferida.
  `scripts/precalentar-escudos.sh` fabricó los 212 en 96 y 192 px (424 pedidos, 0 errores). El celular los guarda 30 días.
- **Prueba del En vivo:** `sql/prueba-en-vivo-2026-12-02.sql` (solo base de pruebas) carga 13 partidos reales del 2/12;
  los 13 se emparejan con ESPN. Borrar el archivo y los datos después de la prueba.
  El 2026-12-06 se reemplazó por `sql/prueba-en-vivo-2026-12-06.sql`: 20 partidos reales de ese día en 7 torneos (fecha
  99, terminados, en juego y por jugar) con 140 pronósticos al azar; los 20 se emparejan con ESPN (prueba en node).
- **Pendiente:** SQL 37 y 38 en pruebas; probar todo en localhost con la base de pruebas; un solo push.

### 2026-11-30 — Randoms fantasma: limpieza automática (SQL 36)
- **Responsable:** Claude Code (corrido con psql en pruebas y en producción, con copia previa `2026-11-30_1959`)
- **Hecho:** `limpiar_randoms_fantasma()` borra las anotaciones de `autos_usados` sin ningún pronóstico al azar del
  usuario en esa fecha; `rellenar_randoms()` la llama antes de rellenar (cron cada 5 minutos).
- **Verificación:** prueba en producción dentro de una transacción deshecha (0 fantasmas, 48 anotaciones). En pruebas
  limpió 7 fantasmas que habían quedado de las pruebas (fechas borradas o cargadas a mano) y quedaron 0. En producción,
  relleno sin errores, 48 anotaciones; el VIP conserva solo la fecha 18 del Clausura.

### 2026-11-30 — Randoms fantasma del VIP; perfil de jugador y portada nueva en producción
- **Responsable:** Claude Code; Franco (SQL 35 y función `cuentas` en producción)
- **Problema:** el papá de Franco veía "límite alcanzado" con un solo random usado (Clausura, fecha 18). Tenía además
  anotadas en `autos_usados` las fechas 14 y 15, que había cargado completas a mano (0 pronósticos `es_auto`):
  anotaciones viejas de antes del relleno en el servidor. Era el único caso de las 50 anotaciones.
- **Arreglo:** copia de seguridad (`2026-11-30_1937`, subida a Drive) y borrado de esas 2 filas dentro de una
  transacción que verificaba que fueran exactamente 2 y sin pronósticos al azar. Le quedan 2 randoms.
- **Publicado:** perfil de jugador (D-025) y portada nueva (hinchada nítida desde Cloudinary, opción B en la compu,
  sombra detrás del texto, línea que explica qué es y tres íconos).

### 2026-11-30 — Todo lo pendiente (salvo el dominio) en producción, en un solo deploy
- **Responsable:** Claude Code; Franco (SQL 29 a 34 y funciones en producción; pruebas en la base de pruebas)
- **Hecho:** estado de la fecha (D-018), reacciones y menciones (D-019), antispam del chat (D-020), página pública del
  grupo (D-021), salón de la fama (D-022), premios por grupo (D-023) y la preparación del lanzamiento (D-024):
  estadísticas calculadas en la base, avisos que se reparan solos, caché con revalidación, íconos comprimidos,
  privacidad y borrado de cuenta, bienvenida y reglamento (`docs/reglamento.md`, se carga desde la página).
- **Verificación:** las funciones `tabla-publica`, `avisos-push` y `cuentas` (con `borrar_cuenta`) responden en
  producción; `tabla_posiciones` existe y rechaza sin sesión. Netlify publicó `APP_VERSION` 2026113011; `app.js`,
  `tabla-publica.js`, `privacidad.html` (con senaldegol@gmail.com) e íconos nuevos responden 200; `Cache-Control:
  no-cache` y una revalidación con ETag devuelve 304.
- **Falta:** cargar el reglamento en producción y que el papá de Franco confirme las dos reglas nuevas; decidir el
  relleno de randoms por torneo jugado; script de copias de seguridad; dominio.

### 2026-11-29 — Avisos push probados en la base de pruebas; filas de partidos en el celular
- **Responsable:** Claude Code; Franco (función, secretos y SQL 28 en pruebas; pruebas en Firefox)
- **Hecho:** avisos push (D-017). El aviso de fecha nueva espera a que todos los partidos tengan horario (pedido del
  papá de Franco). En el celular cada partido de la pantalla de pronósticos (y de "Resultados" del panel VIP) ocupa dos
  renglones: arriba los equipos completos, abajo pronóstico, guardado y real; antes los nombres largos cortaban las
  columnas (el menú lateral deja ~220 px).
- **Problemas encontrados:** la función, los secretos y el SQL 28 se cargaron primero en producción por error (la
  función ahí da error interno; se rehace al pasar a producción). En pruebas, el secreto de vault no coincidía con
  `AVISOS_SECRET` (las llamadas de la base volvían 401); se corrigió con `vault.update_secret`.
- **Verificación:** aviso manual y aviso del chat llegan a Firefox en la compu; `net._http_response` sin errores.
  Maqueta de la fila con los estilos reales a 360 px y a 1100 px de ancho. TypeScript y ESLint sin errores nuevos.
- **Fecha nueva:** probada en pruebas (llegó el aviso de la fecha 20 del Clausura al completar el horario).
- **Producción (2026-11-29):** función redesplegada, secretos recargados y vault corregido (había quedado apuntando a
  la función de pruebas: por eso pruebas recibía una llamada 401 cada 10 minutos). La función responde y acepta el
  secreto; push de la página.
- **Falta:** que los usuarios activen los avisos y probarlos en el celular.

### 2026-11-28 — Proxy de partidos (football-data.org), `index.html` partido y app instalable, en producción
- **Responsable:** Claude Code (función, SQL y página); Franco (SQL 27, función y secretos en pruebas; prueba en el navegador)
- **Hecho:** función `partidos-api` (solo VIP, claves como secretos, caché de 10 min en `api_cache`): football-data.org
  para Premier, La Liga, Serie A, Bundesliga, Ligue 1, Champions y Mundial; API-Football (api-sports.io) para lo
  argentino, sin uso por ahora (D-015). La clave de RapidAPI salió de la página: no tenía suscripción ("You are not
  subscribed to this API", 403). `index.html` partido en `css/estilos.css` y módulos de `js/` (D-014);
  `APP_VERSION` vuelve a subirse en cada cambio.
- **Archivos:** `supabase/functions/partidos-api/`, `sql/27-cache-api.sql`, `public/` (index.html, css/, js/), `docs/`
- **Verificación:** TypeScript de la función; ESLint (`no-undef`) de los módulos; portada en Firefox sin ventana;
  Franco cargó partidos de la Premier desde football-data.org en localhost: anda.
- **Producción:** Franco corrió el SQL 27 y creó la función con `FOOTBALLDATA_KEY`; después un solo push (7 commits,
  con la app instalable de D-016 y el `ignore` de `netlify.toml`). Verificado: `APP_VERSION` 2026112803, `js/`, `css/`,
  `manifest.json`, `sw.js` e íconos responden 200; la clave de RapidAPI ya no está; la portada carga.
- **App instalable:** Franco la instaló en su celular desde "📲 Instalar app": anda.

### 2026-11-28 — Randoms por grupo y lista de miembros para todos (D-013), en producción
- **Responsable:** Claude Code (SQL y página); Franco (SQL 26 en la base de pruebas y prueba en el navegador)
- **Hecho:** el relleno carga siempre aleatorios y cada tabla aplica su propio límite de 3. El VIP renueva en la
  general y el admin de cada grupo, en las tablas de su grupo (tabla nueva `renovaciones_randoms`; `autos_usados`
  pasa a ser historial con `creado_en`). Volvió el botón "Renovar Randoms del Grupo". Todos los miembros ven el botón
  👤 Miembros con la lista del grupo; expulsar y renovar siguen siendo del admin. Se arregló de paso el error al abrir
  Miembros (`setResetTorneoGrupo` no existía desde la etapa 2).
- **Archivos:** `sql/26-randoms-por-grupo.sql`, `public/index.html`, `docs/decisiones.md`, `docs/pendientes.md`
- **Verificación:** `node --check` del script; prueba aparte de `randomsSinPuntos()` (sin renovación, renovación del
  grupo, de otro grupo y de la general); Franco lo probó en localhost contra la base de pruebas: funciona.
- **Producción:** Franco corrió el SQL 26 (políticas `autos_ver`, `renov_admin_grupo`, `renov_ver`,
  `renov_vip_general`; ya no está `autos_vip_renovar`); después push y Netlify publicó la página nueva.

### 2026-11-28 — Base de pruebas: borrado el usuario Diagclave
- **Responsable:** Franco (SQL Editor del proyecto de pruebas), con el SQL armado por Claude Code
- **Hecho:** se borró el usuario de diagnóstico `Diagclave` (del 2026-11-20) de `auth.users` y de `usuarios`; sus
  datos asociados se fueron por `ON DELETE CASCADE`. No había creado grupos ni figuraba en `temporadas`.
- **Archivos:** `docs/pendientes.md`, `docs/progreso.md`
- **Verificación:** antes de borrar, 1 fila con el mismo id en Auth y 0 grupos/temporadas; después, 0 filas en
  `usuarios` y en `auth.users`.

### 2026-11-24 — Campeones sin filtro por grupo (D-012)
- **Responsable:** Claude Code
- **Hecho:** la sección Campeones muestra todas las temporadas juntas; se quitó el filtro por grupo, la etiqueta de
  grupo en las tarjetas y el selector "Grupo / Prode" al registrar una temporada.
- **Archivos:** `public/index.html`, `docs/decisiones.md`
- **Verificación:** `node --check` del script; Franco lo probó en localhost contra la base de pruebas: funciona.

### 2026-11-23 — Códigos de grupo privados probados en la base de pruebas (por la API)
- **Responsable:** Franco (SQL 25 en pruebas), Claude Code (código y pruebas)
- **Hecho:** rama `grupos-codigo`: `sql/25-codigos-grupo.sql` y página (D-011).
- **Verificación:** leer `grupos.codigo` da "permission denied"; `codigos_grupos()` devuelve a Prueba1 solo sus
  grupos y a Prueba2 nada; Prueba2 no puede agregarse directo a `grupo_miembros` (ni como admin); `unirse_grupo` con
  código equivocado → `no_encontrado`, correcto (en minúsculas) → `ok`, repetido → `ya_miembro`; dos grupos con igual
  nombre y código → `candidatos` con creador y descripción, y eligiendo por id se une; id con código equivocado →
  `no_encontrado`; sin sesión no se puede llamar. Los creadores borraron sus grupos de prueba (miembros y grupo).
- **Navegador:** Franco creó un grupo con Prueba2 y se unió con Prueba1 (se corrigió el botón «Unirse», que pasaba el
  evento del clic como id de grupo); el VIP ve los códigos.
- **Producción (2026-11-23):** SQL 25 corrido por Franco; página publicada (`1d2a5bf`). Las funciones nuevas existen y
  rechazan llamadas sin sesión.

### 2026-11-23 — Etapas 1 y 2 del login en producción
- **Responsable:** Franco (SQL 22 y 24, función `cuentas`, contraseña provisoria del VIP), Claude Code (publicación y
  verificación)
- **Hecho:** en `fimnnijbommaskdgulbg`: SQL 22, función `cuentas` (Verify JWT apagado), SQL 24 (11 contraseñas
  pasaron a `claves_viejas`), página publicada en Netlify desde `main` (`af05bf6`).
- **Verificación:** sin sesión solo se leen los torneos; `usuarios`, `pronosticos` y `claves_viejas` dan
  "permission denied"; la función responde (acción inválida → 400, OPTIONS → 200).
- **Falta:** que el papá entre como VIP (cambio obligatorio) y con Lapavota; confirmar `EMAILJS_TEMPLATE_RECUPERO` y
  "Allow new users to sign up" apagado en producción. Juan_ac77, FranAA, Franco2 y el VIP no tienen email: entran
  igual, pero no pueden recuperar la clave por mail.

### 2026-11-23 — Etapa 2 de seguridad probada en la base de pruebas (por la API)
- **Responsable:** Franco (SQL 24, función `cuentas`, usuario `Prueba5`), Claude Code (pruebas por la API)
- **Hecho:** `sql/24-etapa2-seguridad.sql` y la función `cuentas` nueva en `ptdovhnxremcssitgchk` (D-010).
- **Verificación:**
  - Sin sesión solo se leen los torneos.
  - Prueba1 no lee emails ni `usuarios_admin()`, no edita `es_admin`/`debe_cambiar_clave` ni el perfil de otro (el
    propio sí), no crea fechas ni partidos, no cambia torneos, no borra `autos_usados` ni pronósticos ajenos, no ve
    `chat_lecturas` ajenas; `rellenar_randoms()` responde.
  - Pronósticos: en fechas cerradas ve los de los 7 usuarios; en abiertas solo los suyos (66 ajenos ocultos).
    Cambiar o hacer upsert en una fecha cerrada se rechaza; cargar a nombre de otro se rechaza; guardar el propio en
    una abierta funciona.
  - `Prueba5` (contraseña vieja en `claves_viejas`): con clave equivocada "Contraseña incorrecta"; con la correcta
    entra y pasa a Auth; el segundo ingreso va directo por Auth.
- **Falta:** chat de grupos (no hay mensajes de grupo en pruebas), prueba en el navegador y pasar a producción.

### 2026-11-23 — Relleno de randoms en el servidor (rama `arreglo-randoms`)
- **Responsable:** Claude Code (código y verificación por la API), Franco (SQL en la base de pruebas)
- **Hecho:** el relleno con aleatorios pasa a la función `rellenar_randoms()` con `pg_cron` cada 5 minutos
  (D-009). La página ya no rellena desde el navegador: llama a la función por RPC y refresca contador y pronósticos
  cada minuto. Causa del aviso de Lapavota: el relleno de fondo cargaba la fecha 17 pero no actualizaba el contador
  (la base tenía 1 random usado; la pantalla mostraba 3 disponibles).
- **Archivos:** `sql/23-relleno-randoms-servidor.sql`, `public/index.html`, `docs/decisiones.md`
- **Verificación (base de pruebas):** la primera llamada completó 700 pronósticos; después no quedaron partidos sin
  pronóstico en fechas cerradas, nadie pasó de 3 randoms por torneo y toda fecha aleatoria quedó contada. Prueba con
  una fecha cerrada nueva: quien tenía cupo recibió aleatorios y gastó 1 random, quien no, quedó en blanco; dos
  llamadas en paralelo contaron una sola vez; un partido agregado después se rellenó igual que el resto sin
  descontar otro random. Las filas de la prueba se borraron. `node --check` del script de la página.
- **Cron:** en la base de pruebas corre solo cada 5 minutos (`cron.job_run_details`: `succeeded` a las 16:10 y
  16:15 UTC).
- **Producción (2026-11-23):** Franco corrió el SQL 23; la primera llamada completó 1551 pronósticos de fechas
  cerradas. Página publicada en Netlify (commit `9ec89d0`). Falta que Lapavota confirme que ve 2 randoms en el Clausura.

### 2026-11-20 — Etapa 1 del login desplegada y probada en la base de pruebas
- **Responsable:** Franco (SQL 22, función `cuentas`, secretos y ajustes de Auth en el panel; pruebas en el navegador),
  Claude Code (verificación por la API y diagnóstico del servidor local)
- **Hecho:** etapa 1 funcionando en `ptdovhnxremcssitgchk`. Producción sin tocar: se migra junto con la etapa 2.
- **Verificación:**
  - Por la API: columnas `es_admin`/`debe_cambiar_clave` (VIP en true), tabla `recuperaciones`, la función responde sin
    JWT, `disable_signup = true`.
  - Migración progresiva: Prueba1, Prueba2 y Prueba3 entraron con `prueba123` y quedaron con `password_hash` en null.
  - Registro nuevo: Prueba4 y FrancoPrueba.
  - VIP: le pidió el cambio obligatorio de contraseña al entrar.
  - Recuperación: el mail llegó por EmailJS y el link permitió poner una clave nueva.
- **Observaciones:** el link del mail llegaba como texto plano; se ajusta en la plantilla `template_rqic4mv` de EmailJS
  con un `<a href="{{reset_link}}">`.
- **VIP y cambio obligatorio:** después de la primera prueba, el VIP seguía con `debe_cambiar_clave = true` y su clave no
  entraba. Con un usuario descartable (`Diagclave`), Claude Code repitió el recorrido por la API (login → `PUT /auth/v1/user` →
  update del flag con el token del usuario → login con la clave nueva) y todo respondió 200. Franco reseteó la clave del
  VIP en `auth.users` con `extensions.crypt(..., gen_salt('bf'))`, entró, completó el cambio, la pantalla se cerró y no
  volvió a aparecer, y el flag quedó en false. Conclusión: la primera vez el cambio no se había completado; el código funciona.
- **Ojo:** desde que el VIP tiene cuenta en Auth, la consulta sobre `usuarios.password_hash` ya no sirve para darle
  clave. Hay que usar la de `auth.users`.

### 2026-11-19 — Etapa 1: login con Supabase Auth implementada en código
- **Responsable:** Codex (implementación), Claude Code (revisión: los errores 4xx/5xx de la función se leen de `error.context`,
  porque supabase-js no los pone en `data`; mensaje en español si la contraseña nueva es igual a la actual)
- **Hecho:** login y migración progresiva de hashes a Auth, alta y recuperación vía Edge Function `cuentas`; sesión basada en Auth; eliminación de `VIP_PASS` y del EmailJS de recuperación en el navegador; cambio de contraseña por Auth y cambio obligatorio al VIP; SQL 22 y guía de despliegue.
- **Archivos:** `public/index.html`, `supabase/functions/cuentas/`, `sql/22-login-supabase-auth.sql`, `docs/`
- **Verificación:** `node --check` del script inline; todavía no se probó contra Supabase porque la función y el SQL no están desplegados.



### 2026-11-19 — Login: una cuenta sin contraseña ya no se puede reclamar
- **Responsable:** Claude Code
- **Hecho:** antes, si una cuenta no tenía `password_hash`, `doLogin` guardaba la primera contraseña que alguien
  escribiera y lo dejaba entrar. Ahora muestra un aviso y manda a «¿Olvidaste tu contraseña?». Registro y cambio de
  contraseña siempre guardan una, así que solo afectaba a cuentas viejas (en producción no queda ninguna así).
- **Archivos:** `public/index.html`
- **Verificación:** `node --check`; Franco lo probó en el navegador con una cuenta sin contraseña (no entra con ninguna) y con `Prueba1` (entra).

### 2026-11-19 — Base de pruebas separada; limpieza de usuarios
- **Responsable:** Franco (proyecto nuevo en Supabase, exportación y ejecución del esquema), Claude Code (scripts y cambio en la página)
- **Hecho:** proyecto Supabase de pruebas con la misma estructura que producción (`sql/00-esquema.sql`, exportada con
  `sql/exportar-esquema.sql`) y datos de `scripts/sembrar-pruebas.mjs` (26 torneos, 86 fechas, 375 partidos, reglamento,
  VIP + 3 usuarios falsos, 1 grupo, 1125 pronósticos). La página usa la base de pruebas en local (`ES_PRUEBAS`).
  En producción se borraron los usuarios de prueba Juan y Paula (sin datos asociados); copia en
  `~/Proyectos/senal-de-gol-respaldos/`. FranAA y Juan_ac77 quedan porque están en el podio de "Apertura 2026".
- **Archivos:** `public/index.html`, `sql/00-esquema.sql`, `sql/exportar-esquema.sql`, `scripts/sembrar-pruebas.mjs`, `docs/`
- **Verificación:** las 12 tablas responden en la base de pruebas; la clave `sb_publishable_…` funciona con los mismos
  encabezados que manda supabase-js; `node --check` del script de la página. Franco entró con `Prueba1` en el navegador.

### 2026-11-18 — Netlify enlazado con GitHub
- **Responsable:** Franco (enlace en Netlify), Claude Code (`public/` + `netlify.toml`)
- **Hecho:** Netlify publica `public/` desde la rama `main`. Se borró la carpeta de deploy manual.
- **Verificación:** la página publicada es idéntica a `public/index.html`; `netlify.toml`, `docs/`, `sql/` y
  `AGENTS.md` dan 404 en el sitio.

### 2026-11-18 — Publicado en Netlify; WhatsApp confirmado
- **Responsable:** Franco (deploy manual), Claude Code (verificación)
- **Hecho:** subida de `index.html` + `_headers` a Netlify. El WhatsApp de CallMeBot llegó al papá (con demora).
- **Verificación:** el HTML de senaldegol.netlify.app es idéntico al `index.html` del repo.

### 2026-11-18 — Función `aviso-chat` configurada en Supabase
- **Responsable:** Franco (configuración en el panel), Claude Code (guía y diagnóstico)
- **Hecho:** función desplegada, 8 secretos cargados, webhook en INSERT de `comentarios` (Integrations → Database Webhooks).
- **Verificación:** mensajes de prueba desde localhost: log `aviso-chat resultado { whatsapp: "ok", email: "ok" }`;
  el correo llegó a senaldegol@gmail.com; el WhatsApp todavía no (ver pendientes).

### 2026-11-18 — Avisos del chat por WhatsApp y correo desde Supabase
- **Responsable:** Codex (implementación), Claude Code (revisión; validación del texto de respuesta de CallMeBot)
- **Hecho:** Edge Function `aviso-chat` con README de configuración; se quitó `notifyVipNewMessage` de `index.html`.
- **Archivos:** `supabase/functions/aviso-chat/index.ts`, `supabase/functions/aviso-chat/README.md`, `index.html`
- **Verificación:** `node --check` del script de la página y `tsc --noEmit` de la función. Falta la prueba real en Supabase.

### 2026-11-18 — Contador de mensajes no leídos
- **Responsable:** Codex (implementación), Claude Code (revisión y ajuste del orden del sondeo)
- **Hecho:** el conteo usa `created_at > last_read_at`; `markChatRead` guarda el `created_at` más reciente del chat
  (hora del servidor) sin retroceder; filtros de chat unificados en `filterChatQuery` (el conteo de grupos no filtraba
  `torneo_clave`); errores de `chat_lecturas` a la consola; con el chat abierto, el sondeo de 30 s recarga y marca leído.
- **Archivos:** `index.html`
- **Verificación:** `node --check` del script; Franco lo probó en localhost contra producción: los contadores
  desaparecen y no vuelven; `chat_lecturas` pasó a tener filas.

### 2026-11-18 — Alta del proyecto y diagnóstico del chat
- **Responsable:** Claude Code
- **Hecho:** clon de GitHub, reemplazo por la versión de Netlify, `AGENTS.md` y `docs/`. Diagnóstico: `chat_lecturas`
  con RLS sin políticas (0 filas). Franco ejecutó las políticas en Supabase.
- **Verificación:** consulta al catálogo de Postgres hecha por Franco en el SQL Editor.
