# Pendientes — Señal de Gol

> Marcar con [x] al completar y mover a progreso.md con su verificación.

## Por hacer

Ideas elegidas por Franco el 2026-11-19, de cara al **lanzamiento público del 1/1/2027** (decidido el 2026-12-13; antes era febrero).
El orden es el sugerido: primero lo técnico, porque lo demás se apoya en eso.

### 1. Técnico y seguridad
- [x] **Etapa 2 de seguridad y login** (2026-11-23, en producción; ver progreso).
- [x] **Randoms por grupo** (2026-11-28, en producción; D-013).
- [x] **Códigos de grupo privados** (2026-11-23, en producción; D-011).
- [x] **Etapa 1 de login** (pruebas 2026-11-20; producción 2026-11-23 junto con la etapa 2).
- [x] **Limpieza de la base de pruebas** (2026-11-28; ver progreso).
- [x] **Proxy de partidos** (2026-11-28, en producción; D-015: football-data.org para las ligas europeas).
- [x] **Partir `index.html`** (2026-11-28, en producción; D-014).
- [x] **Dominio propio `señaldegol.com.ar`** (con ñ, a propósito) y mudanza a Cloudflare Pages: en producción desde el
      2026-12-16 (D-055, D-056), con Search Console y sitemap. Netlify solo redirige. Vence el 13/12/2027.
- [x] **Avisar la mudanza a los usuarios (Franco; se lo pasó a su papá para que avise, 2026-12-19):** tienen que entrar al dominio nuevo, iniciar sesión, instalar la app y
      activar los avisos de nuevo. En la bio de las redes va `senaldegol.netlify.app`
      (redirige): Instagram muestra el dominio con ñ en punycode.
- [x] **Contacto en `avisos-push`:** subido el 2026-12-18. `pagos` todavía no está en
      producción (va con la fase 4).

- [ ] **Verificación en dos pasos (Franco):** al 2026-12-17 no está activada en ninguna de las cuentas de las que depende la
      página: Gmail, GitHub, Supabase, Cloudflare y Netlify. Empezar por Gmail (con ese mail se recuperan las demás) y
      guardar los códigos de respaldo.
      **2026-12-20:** Gmail no se pudo: todas las verificaciones van al celular del papá de Franco (es el número de la cuenta).
      Ya agregados (20/12): llave de acceso (no quedó en el iPhone de Franco: borrarla) y la app Authenticator, pero falta
      tocar "Activar". Con el papá (alcanza un llamado: que toque "Sí"): cambiar el teléfono por el de Franco, borrar esa llave,
      activar y bajar los códigos de respaldo.
      **GitHub (Fdev030, antes Frandev030): activada el 2026-12-20** con Google Authenticator y recovery codes; git y gh siguen andando.
      **Supabase: activada el 2026-12-20** (Authenticator y códigos de respaldo, entra con mail y contraseña).
      **Cloudflare y Netlify: activadas el 2026-12-20** (Authenticator y códigos de respaldo). Falta el Gmail personal de Franco
      (correo de recuperación de senaldegol; no depende del papá).
- [x] **Randoms de quien se suma tarde y fechas sin cierre** (`sql/57`, en producción el 2026-12-17; D-060).
- [x] **Revisión D-060:** `sql/58` y la página, en producción (2026-12-17).
- [x] **D-061:** `sql/59` (con copia previa) y la página, en producción (2026-12-17).
- [x] **Funciones `avisos-push`, `cuentas` y `tabla-publica`:** subidas por Franco el 2026-12-17.
- [x] **Función `tabla-publica`** (D-062): subida por Franco el 2026-12-18.
- [x] **D-063 en producción** (2026-12-18): copia `2026-12-18_1339`, `sql/61`, página (f9e164b, APP_VERSION 2026121705) y `sql/62`.
- [x] **Función `cuentas`** (D-063): subida por Franco el 2026-12-18.
- [x] **D-064 y D-065 en producción** (2026-12-18): copia `2026-12-18_1936`, `sql/63`, `sql/64` y la página (APP_VERSION 2026121803).
- [x] **`avisos-push`** (D-064 y contacto nuevo): subida por Franco el 2026-12-18.
- [x] **Captcha en el registro (D-066):** en producción desde el 2026-12-18 (widget, secreto y `cuentas` por Franco).
- [x] **Resultados pendientes** (cargados por Franco el 2026-12-18 desde 🗄 Temporadas archivadas, D-067): Clausura 2026 F4 Unión 1-2 Central Córdoba,
      F11 Banfield 1-1 Rosario Central y Sarmiento 1-1 River, F17 Boca 2-0 Ind. Rivadavia, F20 Rosario Central 0-0 River
      (final, River por penales); Mundial F2 Colombia 1-0 RD Congo.
- [x] **Más de 1000 registrados:** paginado en producción desde el 2026-12-18 (`todas()` en `utilidades.js`: tablas, estado de la fecha,
      perfil, En vivo y listas de usuarios), probado por Franco en localhost. `tabla-publica` paginada el 2026-12-20
      (de a 1000, por `usuario_id`) y subida por Franco (verificada el 2026-12-21).
- [ ] **Fixture del Apertura 2027:** sorteado el 2026-12-22 y copiado del video oficial en `docs/fixture-2027.md` (Apertura y Clausura).
      Falta (Franco): copia de seguridad, `sql/66` (prepara las 19 fechas, una sola vez) y después **una fecha por vez** con
      `sql/fixture-apertura-2027/fecha-NN.sql` cuando estén los horarios; cierre y horarios desde el panel. Franco lo corrió en producción
      el 2026-12-22 y los partidos se ven (cargó solo la fecha 1).
      Carrusel del fixture completo (17 placas, `fix0`–`fix16`) y placa `n14` (los clásicos) hechos; carrusel y reel "Salió el fixture" publicados el 2026-12-22.
- [ ] **Partidos desde ESPN (D-069):** publicado el 2026-12-26. Falta que el papá de Franco confirme "Traer Partidos". No lleva SQL
      ni funciones. Con esto, los horarios del Apertura, la Primera Nacional y la Copa Argentina se pueden traer con el botón.
- [ ] **Escudos que faltan de Libertadores y Sudamericana 2027** (19, según ESPN al 2026-12-25; mientras tanto se ven las iniciales).
      Franco los sube a Cloudinary y pasa link y nombre; Claude los agrega a `TEAM_ASSETS` y a `EQUIPOS_ESPN` (`espn.js`) y corre
      `scripts/precalentar-escudos.sh`. Volver a mirar la lista cuando estén todos los clasificados.
      - Libertadores: **Real Potosí (primero: juega la fase 1, el 2/2 a la noche)**, Everton (Chile; no confundir con el inglés), Athletico Paranaense,
        Aucas y Sport Huancayo.
      - Sudamericana (desde el 23/2): Estudiantes de Mérida, Ñublense, Deportes Limache, Once Caldas, Sportivo Ameliano, Albion, Aurora,
        Guayaquil City, Oriente Petrolero, Portuguesa (Venezuela), La Serena, Montevideo Wanderers, Deportivo Maldonado y Deportivo Cali.
- [ ] **Copa Argentina 2027:** sorteada el 2026-12-22. Carrusel `cop0`–`cop5` publicado el 2026-12-22. Los 13 escudos que faltaban ya están en
      `public/js/equipos.js`. `sql/67` corrido en producción el 2026-12-22.
      Cuando se confirmen horarios: `sql/copa-argentina-2027/32avos-tanda.sql`, una vez por tanda (sin probar). Los 16avos en adelante van como
      fechas nuevas después de la última tanda.
- [ ] **Primera Nacional 2027:** sorteada el 2026-12-22; fixture en `docs/fixture-primera-nacional-2027.md` y carrusel `nac0`–`nac19`, publicado el 2026-12-22.
      Son 36 fechas, la 7 y la 25 interzonales; arranca el 13/2. `sql/68` corrido en producción el 2026-12-22; faltan los partidos:
      `sql/fixture-primera-nacional-2027/fecha-01.sql` a `fecha-36.sql`, semana a semana. Falta confirmar la localía de las interzonales (7 y 25).
- [ ] **Copa América (D-068):** `sql/65` y `partidos-api` subidos por Franco el 2026-12-22 (verificado). Falta subir la página (APP_VERSION 2026122201)
      (revisar si ya está). Logo puesto como ícono por Franco el 2026-12-22.
- [ ] **Probar en un celular real** un aviso y la elección por torneo, y abrir una 🌐 tabla pública (D-061).
- [x] **Reglamento nuevo:** pegado por Franco el 2026-12-18 (con la tabla por año).
- [x] **Premier fechas 1 y 2:** borrados los 40 partidos repetidos o de la otra fecha, sin pronósticos (2026-12-17).
- [x] **Cierres de Premier** (2026-12-18): fechas 16 a 38, con el horario del primer partido (la regla de los otros torneos).
- [ ] **Premier, horarios por confirmar:** la liga confirma los horarios por TV unas semanas antes. Si el Admin VIP cambia
      el horario del primer partido de una fecha, tiene que cambiar también el cierre (no se mueve solo).

### 2. Funcionalidades
- [x] **PWA instalable** (2026-11-28, en producción e instalada en el celular de Franco; D-016).
- [x] **Notificaciones push** (2026-11-29, en producción; D-017): cierre de fecha, fecha nueva, chat y aviso manual.
- [x] **Reacciones en el chat:** tabla nueva (`comentario_id`, `usuario_id`, `emoji`, único por los tres).
      Probado el 2026-11-30 (D-019, `sql/30-reacciones-chat.sql`).
- [x] **Menciones en el chat:** autocompletar `@usuario` al escribir, resaltar la mención y avisar al mencionado.
      Probado el 2026-11-30 (D-019). Antispam del chat probado (D-020, `sql/31-antispam-chat.sql`).
- [x] **Panel "estado de la fecha":** quién pronosticó y quién no, por fecha y por grupo, con botón de recordatorio.
      Probado en la base de pruebas el 2026-11-30 (D-018, `sql/29-estado-fecha.sql`); solo lo ve el VIP. En
      producción (SQL 29 y función). Falta probar el recordatorio en el celular.
- [x] **Página pública del grupo:** tabla de posiciones de solo lectura con un link difícil de adivinar. La activa
      el admin del grupo (apagada por defecto) y muestra apodos, no nombres reales.
      Probada el 2026-11-30 (D-021, `sql/32-tabla-publica.sql`, función `tabla-publica`).
- [x] **Salón de la fama:** la pestaña de campeones (`temporadas`) ya existe; falta el palmarés por jugador
      (títulos y podios) y una vista más vistosa.
      Probado el 2026-11-30 (D-022, sin SQL).
- [x] **Pozo o premios por grupo (opcional):** el admin del grupo decide si lo activa. Texto libre por puesto
      ("1° se lleva el asado"). La app solo lo muestra: no cobra ni maneja dinero.
      Probado el 2026-11-30 (D-023, `sql/33-premios-grupo.sql`).
- [x] **Premios sin dinero** (D-027): aviso en el formulario y rechazo de cifras, monedas y palabras de dinero.
      En producción desde el 2026-12-06 (`sql/37`; ningún grupo tenía premios con dinero).

- [x] **En vivo** (D-028): pestaña 🔴 En vivo con los partidos cargados de ayer, hoy y mañana, resultado y minuto desde
      ESPN, goles y rojas, el resultado a los 90' cuando hay alargue y "Así va el día". Probado con datos inventados y
      ESPN real (2026-12-01); probado por Franco en localhost y en producción desde el 2026-12-06. No necesita SQL.

### 3. Antes del lanzamiento (revisión del 2026-11-30, D-024)
- [x] Probado en pruebas (2026-11-30): tabla calculada en la base (`sql/34`), avisos que se reparan solos, privacidad,
      borrar cuenta (función `cuentas`), bienvenida. Se sacó la comparación con la cuenta vieja.
- [x] Mail de contacto en `public/privacidad.html`: senaldegol@gmail.com.
- [x] Relleno de randoms solo en los torneos que cada uno juega: lo decidió el papá de Franco el 2026-12-01 (D-030).
      `sql/38` en producción desde el 2026-12-06; ese día se borraron los randoms viejos de torneos que cada uno nunca jugó (Franco).
- [x] **Carga más rápida** (D-029): escudos livianos, módulos en paralelo y supabase-js fija. En producción desde el 2026-12-06.
- [x] Copias de seguridad (`scripts/copia-seguridad.sh`, `docs/copias-de-seguridad.md`). Primera copia de producción el
      2026-11-30: 15 MB de base, 11 usuarios, 3913 pronósticos, 379 partidos, 26 torneos.
- [x] Reglamento cargado en la página (Franco, 2026-11-30).
      Que el papá de Franco confirme las reglas que se escribieron sin estar definidas: vale el tiempo reglamentario
      (sin alargue ni penales) y "ante cualquier duda decide el Admin VIP".

- [x] **Actualizar el reglamento** con todo lo nuevo: `docs/reglamento.md`, cargado en la página por Franco el 2026-12-07.

### Reglamento
- [x] Reglamento nuevo (secciones 4, 11 y 12) pegado en la página por Franco el 2026-12-12; todo probado en producción.
- [x] Desempate del podio de grupo (exactos, después aciertos; D-052): confirmado por el papá de Franco el 2026-12-13.
- [x] **Alargue y textos de puntos (D-053) y pelota sin marcas (D-054):** en producción desde el 2026-12-15. Reglamento
      nuevo pegado en la página por Franco el 2026-12-13: desde ahí el VIP carga los resultados con el alargue.
- [x] Cafecito a $500 por unidad: cambiado por Franco en cafecito.app el 2026-12-30 (antes $1.000).
- [ ] **Redes, primera semana:** placas listas el 2026-12-13 (`docs/difusion/placas.html` → `placas/`: a1–a5 la
      presentación, b1–b6 "Los del prode", d1–d4 tapas de destacadas). Cuentas creadas.
      **2026-12-14:** subida la presentación (a1–a5) en Instagram y también en TikTok (decisión de Franco).
      **2026-12-16:** "Los del prode" publicada solo en Instagram; la presentación de TikTok sigue en revisión.
      TikTok le marcó una advertencia a la presentación sin decir la norma; "Estado de la cuenta" sin asuntos pendientes;
      Franco apeló el 14/12. Sospecha: la palabra "apuestas" (o "prode"). En TikTok, textos sin "apuestas".
      **2026-12-20:** buscada desde otra cuenta, no aparece: TikTok la sacó (solo la ve Franco). Volver a subirla sin "apuestas" ni "prode":
      `placas/t1` + `a2` + `a3` + `a4` + `t5` (hechas el 2026-12-20; el logo de t1 dice "PRODE" chiquito abajo). **Subida por Franco el 2026-12-20** (vieja borrada,
      con "Tu marca" y la etiqueta de IA). Si dura unos días, "prode" no era el problema (los videos lo dicen al cierre).
      Para TikTok (2026-12-20): carrusel del 23/12 = `placas/te1` + `e2`–`e5`; textos sin esas palabras en `plan.html`
      ("Para TikTok", 8 posteos del 23/12 al 14/2) y hashtags sin #prode.
- [ ] **Carruseles de fin de diciembre** (2026-12-19): `placas/c1–c5` "Los puntos, fáciles" (28/12) y `placas/e1–e5`
      "Cómo armar tu grupo en 1 minuto" (23/12), con capturas de la base de pruebas en `docs/difusion/capturas/`
      (grupo "Los del asado" creado ahí por Prueba1). Chat "Nochebuena en familia" (24/12) reescrito en `animar.html`
      y probado. Reels "El 2026 de Gonza" (30/12) y "Lanzamiento: ¡ya abrió!" (1/1) agregados a `animar.html` y probados sin voz.
      **Videos grabados por Claude el 2026-12-20** (1080x1920, en `~/Descargas/senal-de-gol-videos/`): "¿Hoy cerraba?" con gancho,
      Nochebuena, Gonza y lanzamiento. Grabados con un Chrome con ventana (el headless no captura la pestaña) y las voces de Franco.
      **2026-12-20:** vistos por Franco; "¿Hoy cerraba?" regrabado sin el puntero del mouse (`hoy-cerraba-nico-sin-mouse.mp4`;
      `animar.html` ahora esconde el cursor mientras graba).
      Falta (Franco): publicarlos esos días con el texto de `plan.html` (música en la app, al 15–20 %).
- [ ] **Voces de los personajes:** Piper suena robótico y no marca la edad (Franco, 2026-12-13). Hecho el 2026-12-13:
      Chatterbox (MIT) en `~/Proyectos/senal-de-gol-voces/chatterbox-venv` + banco de voces argentinas de Google
      (OpenSLR 61, CC BY-SA 4.0: citar en las descripciones), página `docs/difusion/voces/muestras.html` (elegir voz por
      personaje o grabar la propia) y `animar.html` con las voces 🎭 y "Emoción". Muestras completas el
      2026-12-16: 13 hombres y 31 mujeres. Voces elegidas por Franco (guardadas en su navegador).
- [x] **Video desfasado** (2026-12-18): el .webm traía dos huecos en el audio (13,1–15,1 s y 20,9–23,9 s: en los
      silencios largos Chrome dejó de mandar sonido) y el MP4 pegaba el audio de corrido, hasta ~5 s adelantado. Arreglado:
      `~/Descargas/senal-de-gol-hoy-cerraba-sincronizado.mp4`; `animar.html` graba con un tono inaudible para que no haya
      huecos y `scripts/webm-a-mp4.sh` convierte respetando los tiempos.
      Ruidos al final de algunas frases (gruñidos, "un perro"): los inventa Chatterbox después de la última palabra.
      `servidor-voces.py` ahora los recorta (`cola_voz.py`); se limpiaron 15 de los 50 audios guardados (copia en
      `senal-de-gol-voces/cache-antes-de-recortar-2026-12-18`). Video sin ruidos: `~/Descargas/senal-de-gol-hoy-cerraba-sin-ruidos.mp4`.
      **Retención (2026-12-18):** `Gancho:` en el guion (texto grande al empezar), palabra que se dice resaltada en el globo,
      sonidos generados en la página (mensaje, tecleo, aviso, whoosh) y chats sin voces. La música se pone en Instagram/TikTok
      al publicar (licenciada, a 15–20 %). "¿Hoy cerraba?" con gancho grabado el 2026-12-20; la previa del Trofeo quedó vieja (se jugó el 19/12) y no se graba.
- [ ] **Pelota nueva de la Liga:** cuando AFA y Adidas presenten la que reemplace a la Argentum "Gambeta" (las últimas
      salieron a mitad de año), hacer la versión sin marcas como en D-054.

### 2b. Avisos (D-034)
- [x] **Importantes que no se apagan, cartel y campanita:** en producción desde el 2026-12-06 (también borrar avisos).
      Mail y WhatsApp del chat sacados el 2026-12-12 con el OK del papá de Franco (D-051, `sql/55`).
- [x] **Avisos del chat, chat por chat (D-041):** en producción desde el 2026-12-10.
- [x] **Nombres sin repetir (D-042):** en producción desde el 2026-12-10.
- [x] **Listas cortas (D-043):** en producción desde el 2026-12-10.
- [x] **Avisos con varias cuentas por celular (D-046):** en producción desde el 2026-12-10. El papá de Franco confirmó
      el 2026-12-12 que le llega el aviso de cierre ("en una hora cierra la fecha") al celular.
- [x] **Suscripción renovada (D-049):** en producción desde el 2026-12-12 (push 290dbca). programada el 2026-12-11 (`sw.js`, `avisos-push`, `sql/53`). Probada en pruebas el
      2026-12-12. `sql/53` en producción (2026-12-12, copia previa `2026-12-12_1412`). Falta: función `avisos-push` en
      producción (Franco) y el push, junto con Logros y Google.
- [x] **Tabla en vivo (D-047):** en producción desde el 2026-12-10.
- [ ] **Difusión (charlado 2026-12-09):** seguir la charla y que Claude arme el contenido y un calendario de
      publicaciones para enero-febrero (Instagram/TikTok: fixture antes de cada fecha, "el que la clavó" después,
      encuestas, reels de cómo armar un grupo; cuenta "próximamente" hasta el lanzamiento con la Liga Profesional).
      Motor: grupos (link de invitación, tabla pública, imagen del fixture). Cuidados: nada de la marca de Gran DT y
      dejar claro que no es apuesta. **2026-12-10:** Franco eligió personajes en vez de aparecer él: fichas y bocetos en
      `docs/difusion/personajes.html`. **2026-12-12:** hechos nombre, biografía, foto (`docs/difusion/foto-perfil.png`) y calendario
      14/12–28/02 con el texto de cada publicación (`docs/difusion/plan.html`). **2026-12-13:** animación hecha y probada
      (`docs/difusion/animar.html` + `servidor-voces.py`: escena y chat, gestos, pantallas, voces Piper, grabar video);
      QR de los stickers hechos (`scripts/qr-stickers.sh`, hoja A4 en `docs/difusion/qr/stickers.html`); silueta del logo
      revisada (ver progreso). **2026-12-13:** lanzamiento el **1/1/2027** (decidido por Franco y su papá; plan
      actualizado) y logo de la página en redes e íconos con el peinado del jugador retocado. Clausura y Apertura renovados por Franco (confirmado el 2026-12-19).
      **2026-12-16:** los stickers con QR no se hacen por ahora (el papá ya mandó a hacer los suyos). Ojo si se retoman:
      `scripts/qr-stickers.sh` apunta a `senaldegol.com.ar` sin ñ, que no es nuestro; hay que corregirlo antes de imprimir.
- [x] **Logros (D-048):** página en producción desde el 2026-12-12 (push 290dbca), con el reglamento. lista final aprobada, programada y probada en pruebas el 2026-12-11. En producción ya
      están la función `avisos-push` y `sql/52` (Franco, 2026-12-11); la página está en el commit 3595a00 **sin subir**
      (se junta con otros cambios por el cupo de Netlify). El cron `logros` queda prendido (Franco: no hace falta
      pausarlo). **Al hacer el push:** pegar el reglamento nuevo (sección 11).
      XP y niveles en una segunda etapa.
- [x] **Ingreso con Google (D-045):** en producción desde el 2026-12-12 (push 290dbca). `sql/50` en pruebas y producción (2026-12-12). Falta: Franco configura Google
      Cloud y Supabase (pasos en D-045) y publica la función `cuentas` en las dos bases; después `GOOGLE_LOGIN = true`,
      el texto de Google en `privacidad.html` (hecho el 2026-12-12, sin subir) y probar en localhost antes del push.
      Necesita D-050 (registros con control, `sql/54`): en pruebas desde el 2026-12-12; en producción desde el 2026-12-12
      (registro directo → 403). Las 5 pruebas en localhost pasaron el 2026-12-12 (Franco). Probar: cuenta nueva, cancelar, mail ya registrado, conectar desde Mi perfil, borrar.
- [x] **Link de invitación (D-044):** en producción desde el 2026-12-10 (con las tarjetas de grupo rearmadas).

- [x] **Renovar temporada (D-052):** en producción desde el 2026-12-12 (push 290dbca). probada por Franco en localhost el 2026-12-12; `sql/56` y `tabla-publica` en las dos
      bases. Falta: el push y pegar el reglamento nuevo (secciones 4 y 12). Para 2027: renovar Apertura
      (sin guardar podio, ya está cargado) y Clausura cuando terminen. Confirmar el desempate del podio de grupo.

### 3b. Ingresos (D-031, plan completo en `docs/plan-ingresos.md`)
- [ ] **Fase 0 — Base:** números de uso en el panel del VIP y términos y condiciones hechos el 2026-12-06 (D-032; en
      producción desde el mismo día). Límites gratis medidos (`docs/limites-gratis.md`). Falta: consulta de monotributo (Franco).
- [x] **Antes del lanzamiento, por los límites gratis** (resuelto: chat sin mail ni WhatsApp y página en Cloudflare Pages desde el 2026-12-16) (`docs/limites-gratis.md`): chat sin mail ni WhatsApp por mensaje
      (hecho el 2026-12-12, D-051: el papá eligió solo los avisos al celular) y menos pedidos a Netlify
      (o pasar a Cloudflare Pages, **junto con el dominio**). Hechos el 2026-12-06 (D-033): pausar consultas con la app
      oculta y no bajar todos los usuarios.
- [x] **Fase 1 — Cafecito:** en producción desde el 2026-12-06 (D-035, https://cafecito.app/senaldegol).
- [ ] **Fase 2 — Sponsors:** en producción desde el 2026-12-06 (D-036). Sponsor de grupo pedido por su admin ($12.000 por temporada): hecho el 2026-12-07 (D-039, en producción y verificado). Sponsor en el aviso de cierre: hecho el 2026-12-07
      (D-040). Venta desde febrero (Franco).
- [ ] **Fase 3 — Grupos Pro para empresas, clubes y escuelas:** en producción desde el 2026-12-07 (D-037), con
      precios en `empresas.html` y pago online preparado (D-038). Falta: venta desde marzo–abril (Franco).
- [ ] **Fase 4 — Premium de jugadores con Mercado Pago:** programada y apagada (2026-12-07, D-038). `sql/44` en producción (Franco, 2026-12-07). Falta (Franco):
      credenciales de prueba y probar un pago (`docs/cobros-mercado-pago.md`, paso 1); con el
      monotributo, credenciales reales y prender los cobros (paso 2). Al prender, poner el premium en $3.990 de lanzamiento
      (lista $4.990; ver `docs/plan-ingresos.md`) y pegar el reglamento nuevo (`docs/reglamento.md`: grupos Pro, tope
      y sección 10). Términos con premium y botón de arrepentimiento: hecho el 2026-12-07; confirmar con el contador que
      el botón cumple la norma vigente (la Res. 424/2020 fue reemplazada en 2025).
      Antes: cuando la gente vuelva todas las semanas.
      Antes, Franco quiere saber si necesita monotributo y si puede cobrar con su cuenta personal de Mercado Pago.
- [ ] Fase 5 — Publicidad común: en espera hasta que haya mucho tráfico.

### 4. Después del lanzamiento (ideas)
- [x] Perfil de jugador y portada nítida (D-025), en producción desde el 2026-11-30.
- [ ] App en Play Store (TWA): descartada por ahora; cuesta USD 25 una vez y una prueba cerrada con ~12 personas.

## Riesgos y dudas abiertas
- Pozo con dinero real: si la app cobrara entradas o pagara premios podría entrar en la regulación de juegos de azar.
  Por eso solo se registra lo que el grupo acordó por fuera.
- El cambio de login es el más riesgoso: puede dejar a usuarios sin poder entrar. Conviene probarlo en la base de
  pruebas y avisar antes de pasarlo a producción.
- Lanzamiento público: con más usuarios hay que revisar los límites gratis de EmailJS, RapidAPI y Supabase.
