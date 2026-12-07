# Plan de ingresos — Señal de Gol

> Armado el 2026-12-06 (D-031). Idea de Franco: abrirla a todo público en febrero de 2027, con mucho tráfico, y
> generar ingresos. Se eligieron cuatro fuentes; la publicidad común (AdSense o similar) queda para cuando haya
> bastante tráfico, porque con público argentino paga muy poco y empeora la app.

## Reglas que no se rompen
- **Nada de apuestas:** ni publicidad, ni afiliados, ni sponsors de casas de apuestas. La ley de ludopatía (sancionada
  el 2026-11-26) prohíbe su publicidad y patrocinio, y un prode lo juegan menores.
- **Pagar nunca da ventaja en los puntos.** Si pagar cambiara el resultado, el juego se rompe y se parece a una apuesta.
- **Nadie paga para entrar a un torneo con premio en plata:** eso es juego de azar (D-027: los premios no son de dinero).
- **Los datos de los usuarios no se venden ni se comparten** con sponsors (ley 25.326). A un sponsor se le dan números
  totales ("800 jugadores, 3.000 visitas por fecha"), nunca nombres ni mails.

## Orden
| Fase | Cuándo | Qué |
|---|---|---|
| 0. Base | diciembre–enero | Números de uso, términos y condiciones, consulta de monotributo, límites gratis |
| 1. Cafecito | antes del lanzamiento | Botón de donaciones |
| 2. Sponsors | antes del lanzamiento (la parte técnica); venta desde febrero | Sponsors de fecha, torneo o grupo |
| 3. Prode para empresas | desde marzo–abril | Grupos "Pro" para empresas, clubes y escuelas |
| 4. Premium de jugadores | cuando la gente vuelva todas las semanas | Suscripción por temporada con Mercado Pago |
| 5. Publicidad común | cuando haya mucho tráfico | Pocos avisos, nunca en la pantalla de pronosticar |

---

## Fase 0 — Base (sin esto no se puede vender nada) — en curso
> 2026-12-06: hechos el panel de números (`sql/40`, `js/numeros.js`) y los términos (`public/terminos.html`).
> Falta subirlos (con `sql/39` y `sql/40` en producción), la consulta del monotributo y medir los límites gratis.
**Por qué:** para venderle a un sponsor o a una empresa hay que mostrar números y poder facturar.

- **Números de uso (panel del VIP):** jugadores activos por semana (cargaron al menos un pronóstico propio), grupos
  activos, pronósticos por fecha, visitas de la tabla pública. Se calcula con lo que ya está en la base; no hace falta
  ningún servicio externo. Opcional: contador propio de visitas en una tabla, sin cookies de terceros.
- **Términos y condiciones** (`public/terminos.html`), al lado de la página de privacidad: qué es la app, que no es
  un juego de azar, reglas de sponsors y de pagos, cómo se cancela el premium.
- **Monotributo:** para cobrar sponsors, empresas o premium hay que facturar. Consultarlo con un contador antes de cobrar
  el primer peso. Lo hace Franco. Preguntas para el contador:
  - ¿Me tengo que inscribir en el monotributo? ¿En qué actividad y categoría (servicios de publicidad o de software)?
  - ¿Cuánto pago por mes y qué incluye (obra social, jubilación)? ¿Es compatible con mi trabajo actual?
  - ¿Ingresos Brutos de mi provincia (o Convenio Multilateral si vendo a comercios de otras provincias)?
  - ¿Qué factura hago (C) y cómo la hago desde ARCA?
  - Las donaciones de Cafecito, ¿son ingresos que tengo que declarar?
  - Cobros de Mercado Pago: ¿retenciones? ¿Y si algún día cobro en dólares a alguien de afuera?
  - ¿Me conviene que la cuenta del dominio, Mercado Pago y Cafecito estén a mi nombre?
- **Límites gratis:** medir cuánto aguantan gratis Supabase, Netlify y EmailJS con muchos usuarios (ya está en
  riesgos de `pendientes.md`). Parte de lo que entre puede tener que ir a pagar planes.

## Fase 1 — Cafecito (donaciones)
**Qué es:** botón "☕ Invitame un cafecito" que lleva a la página de Señal de Gol en cafecito.app. Cada uno pone lo que
quiere. Da poco, pero arranca desde el primer día y no molesta.

- **Franco:** crear la cuenta en cafecito.app (se cobra con Mercado Pago).
- **App:** link en el menú y en el perfil, y un mensaje suave al cerrar cada fecha ("¿Te gusta Señal de Gol? Bancala con
  un cafecito"), que se puede cerrar y no vuelve a salir en esa fecha. Sin SQL.
- **Esfuerzo:** chico.

## Fase 2 — Sponsors
**Qué es:** un comercio paga para aparecer: "La fecha 5 de la Liga te la trae Parrilla Don X", un logo en la tabla de
un torneo o en la de un grupo grande. Es lo que mejor rinde con poco tráfico: se le vende a un comercio un público
futbolero. El sponsor también puede poner el premio del grupo (el asado del 1°).

- **Tipos:** sponsor general (toda la app), de torneo, de fecha y de grupo.
- **App:**
  - Tabla `sponsors`: nombre, logo (Cloudinary, como los escudos), link, alcance (general, torneo, fecha o grupo),
    desde y hasta, activo. La carga el VIP desde un panel; nadie más puede escribir.
  - Dónde se ve: cabecera de la fecha, tabla de posiciones, tabla pública del grupo y el mensaje de cierre de fecha.
    Un solo sponsor por lugar, chico y con la palabra "Sponsor". Nunca en la pantalla de pronosticar.
  - Conteo de clics y de veces que se mostró (solo totales, sin datos de quién) para el informe al sponsor.
  - Un sponsor de grupo lo puede pedir el admin del grupo; lo aprueba el VIP.
- **Venta:** a mano. Una hoja con los números de la fase 0 (el "kit para sponsors"), precio por fecha, por mes o por
  temporada, cobro por transferencia o Mercado Pago, con factura.
- **Rubros que no:** apuestas, alcohol y política (Franco, 2026-12-06).
- **Esfuerzo:** mediano (SQL, panel del VIP y componentes en 3–4 pantallas).

## Fase 3 — Prode para empresas, clubes y escuelas (grupos "Pro")
**Qué es:** una empresa o un club paga por temporada un grupo con su marca para su gente. Son pocos clientes que pagan
bien, y el producto casi está: grupos, tabla pública, premios y chat.

- **Qué tiene un grupo Pro:**
  - Logo y colores propios en el grupo y en su tabla pública.
  - Sin sponsors de terceros dentro del grupo (o el sponsor es la misma empresa).
  - Elegir qué torneos se juegan en el grupo.
  - Exportar la tabla (planilla) y un resumen por fecha para mandar por mail interno.
  - Más herramientas para el admin: sacar miembros, aprobar a los que entran, mensaje fijado.
- **Los grupos gratis siguen igual:** no se les saca nada de lo que tienen hoy.
- **App:** columnas `plan` (`gratis` o `pro`) y `pro_hasta` en `grupos`; lo activa el VIP a mano cuando la empresa paga.
  Página `public/empresas.html` explicando el servicio, con botón de contacto (mail o WhatsApp).
- **Venta:** a mano al principio, por contacto directo (conocidos, clubes de barrio, empresas de la zona).
- **Esfuerzo:** mediano–grande.
- **Precios (2026-12-07, en `empresas.html`):** por temporada (todo el año), finales en pesos: Chico hasta 30 jugadores
  $60.000, Mediano hasta 100 $150.000, Grande más de 100 desde $300.000; 20% de descuento de lanzamiento ($48.000,
  $120.000, desde $240.000). Referencias del mercado: gratis con logo (ProdeLibre, 365Scores), elprode.ar $28.000–40.000,
  Puntero hasta $300.000 por torneo para 100, Prodear $380.000 por 50. Revisar cada 6 meses por la inflación.
  Contacto: WhatsApp de Franco y senaldegol@gmail.com.

## Fase 4 — Premium para jugadores
> **Estado (2026-12-07):** programada y apagada (D-038). Para prenderla: `docs/cobros-mercado-pago.md`.
>
> **Precio (investigado 2026-12-07):** lista **$4.990 por temporada**, lanzamiento **$3.990** (20%, igual que el Pro).
> Referencias: Spotify Premium Individual ~$4.500/mes + impuestos; Prode 26 cobró $1.500 una vez por todo el Mundial
> (solo la entrada); Gran DT cobra ~$29.000 por torneo, pero con premios en dinero (no comparable). El premium de Señal
> de Gol no da puntos ni premios, así que va como compra de impulso: un año entero por menos de un mes de Spotify.
> Con Mercado Pago (acreditación en el momento, ~6% + IVA) quedan unos $3.700 por venta.

**Qué es:** suscripción por temporada para quien quiera más. Va al final porque necesita cobro automático y mucha gente.

- **Qué tiene (sin ventaja en los puntos):** sin publicidad (cuando exista), estadísticas avanzadas (efectividad por
  torneo, rachas, comparación con otros), insignia en el perfil, temas de colores, más grupos.
- **Cobro:** Mercado Pago (Checkout Pro). No tiene costo fijo: cobra una comisión por cada pago. Una función de
  Supabase crea el pago y otra recibe el aviso de Mercado Pago y activa `premium_hasta` en `usuarios`.
- **Esfuerzo:** grande (cobros, avisos de pago, cancelaciones y devoluciones).

## Fase 5 — Publicidad común (en espera)
Cuando haya mucho tráfico. Pocos avisos (uno en la tabla, ninguno al pronosticar) y nunca de apuestas. El premium la saca.

---

## Para atraer gente (sin tráfico no hay ingresos)
- Invitar a un grupo con un link por WhatsApp (entra directo al grupo después de registrarse).
- Imagen lista para compartir: "Salí 2° en la fecha 5 de mi grupo".
- Instagram y TikTok de Señal de Gol con el ranking de la semana.
- La tabla pública del grupo ya existe (D-021).

## Decidido (2026-12-06)
- Rubros prohibidos para sponsors: apuestas, alcohol y política.
- Vende Franco.

## Precios de sponsors (cómo ponerlos, sin experiencia previa)
1. **Los primeros uno o dos, por canje:** el comercio pone el premio de una fecha o de un grupo (el asado, una
   camiseta) a cambio de aparecer. No hay que facturar y sirve de ejemplo para mostrarle al siguiente.
2. **Después, por mes:** preguntarle al comercio cuánto gasta en promocionar una publicación de Instagram o en un aviso
   de radio local, y cobrar parecido o algo menos. Es el gasto que ya conoce.
3. **Revisar el precio cada 3 meses** con los números del panel: si se duplicó la gente que entra, se puede subir.

## Precio del sponsor de grupo (investigado 2026-12-07)
**$15.000 por temporada de lista, $12.000 de lanzamiento** (20%, como el Pro y el premium); gratis en los grupos Pro.
Se cambia en 💳 Pagos. Referencias: promocionar en Instagram cuesta como mínimo unos $1.500 por día (~$45.000 por mes) y
las agencias recomiendan $8.000–10.000 por día; el CPM ronda $2.000–8.000. Un grupo de 20–30 personas que entra todas
las semanas da unas 2.000–4.000 vistas en la temporada: a ese CPM serían $4.000–30.000. $12.000 queda en el medio,
por debajo de un mes del mínimo de Instagram y de cualquier plan Pro (que lo incluye), y es una cifra que un comercio
de barrio paga sin pensarlo. Al principio sigue valiendo el canje (el comercio pone el premio del grupo).

## Pendiente de Franco
- Precios del grupo Pro y del premium (más adelante).
- Monotributo: hablar con un contador antes del primer cobro (preguntas en la fase 0 de abajo).
- Investigado el 2026-12-07 (a confirmar con el contador): cobrar de forma habitual (sponsors, grupos Pro, premium y,
  según el Consejo Profesional de Ciencias Económicas, también los aportes periódicos de Cafecito) obliga a inscribirse en ARCA; el monotributo es la
  opción simple. Categoría A en diciembre de 2026: ~$49.500 por mes, facturación de hasta ~$12 millones por año, sin
  contar Ingresos Brutos. Las empresas van a pedir factura. Mercado Pago: una persona física con CUIT activo puede
  cobrar (Checkout Pro pide habilitar la cuenta de vendedor), pero ARCA cruza los cobros de las billeteras con lo
  facturado (sistema MOREO, recategoriza o excluye de oficio): no mezclar lo personal con lo de Señal de Gol.
  Inscribirse antes de la primera venta Pro o de sponsor; el premium (fase 4) lo necesita sí o sí.
