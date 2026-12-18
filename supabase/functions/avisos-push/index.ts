// Avisos push de Señal de Gol.
// La llaman:
//   * la base (pg_net), con el header x-avisos-secret:  {tipo:"revisar"} (cron cada 10 min) y {tipo:"chat", comentario_id}
//     y, por triggers de sql/45 (D-039): {tipo:"solicitud", grupo_id, usuario_id} (a los admins del grupo),
//     {tipo:"pedido_sponsor", sponsor_id} (al VIP) y {tipo:"sponsor_respuesta", sponsor_id} (al admin que lo pidió)
//     y, por el cron de sql/52 (D-048): {tipo:"logros"} (a cada uno, sus logros nuevos)
//   * el service worker de un celular, sin sesión:        {tipo:"renovar", viejo, nuevo:{endpoint,p256dh,auth}} (D-049)
//   * la página del VIP, con su sesión:                   {tipo:"manual", titulo, cuerpo}
//   * la página del VIP o del admin de un grupo:          {tipo:"recordatorio", fecha_id, grupo_id|null}
// Importantes (cierre, fecha nueva, manual, recordatorio): llegan siempre y quedan en la campanita (tabla avisos), salvo
// los de un torneo que el usuario apagó (avisos_preferencias.torneos_apagados, D-061). Los manuales son para todos.
// Opcionales (chat, menciones y logros): cada usuario los apaga en avisos_preferencias (D-034); el chat, también chat por chat (D-041).
// Secretos: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, AVISOS_SECRET (+ SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY del sistema).
import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, x-client-info, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
  "content-type": "application/json; charset=utf-8",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: CORS });
const err = (message: string, status = 400) => json({ error: message }, status);

const HORA = 60 * 60 * 1000;
const ESPERA_RECORDATORIO = HORA; // como mucho un recordatorio por hora para cada fecha y tabla
const ESPERA_CHAT = 5 * 60 * 1000; // el aviso común de cada chat sale como mucho cada 5 minutos (antispam)
const MAX_MENCIONES = 3; // menciones con aviso por mensaje (antispam)
const ESPERA_FECHA_NUEVA = 15 * 60 * 1000; // después del último partido cargado

// ttl: segundos que el servicio de avisos guarda el aviso si el celular está apagado o sin internet (por defecto 1 h).
type Aviso = { titulo: string; cuerpo: string; tag: string; url?: string; ttl?: number };
const DIA_S = 24 * 60 * 60; // D-046: los importantes esperan hasta un día a que el celular se conecte
type Suscripcion = { id: string; usuario_id: string; endpoint: string; p256dh: string; auth: string };

function iguales(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

// Manda un aviso a cada usuario de la lista (a todos sus celulares). Borra las suscripciones vencidas.
type Envio = { enviados: number; intentos: number; errores: string[] };
async function mandar(db: SupabaseClient, porUsuario: Map<string, Aviso>): Promise<Envio> {
  if (!porUsuario.size) return { enviados: 0, intentos: 0, errores: [] };
  // De a tandas: muchos usuarios no entran en un solo pedido, y cada pedido devuelve como mucho 1000 filas (D-060).
  const ids = [...porUsuario.keys()];
  const data: Suscripcion[] = [];
  for (let i = 0; i < ids.length; i += 150) {
    data.push(...await todas<Suscripcion>((a, b) => db.from("push_suscripciones").select("id,usuario_id,endpoint,p256dh,auth")
      .in("usuario_id", ids.slice(i, i + 150)).order("id").range(a, b)));
  }
  let enviados = 0;
  const vencidas: string[] = [];
  const errores: string[] = [];
  // D-046: un celular puede tener varias cuentas (una fila por cuenta, mismo endpoint). Si el aviso es el mismo, sale
  // una sola vez; si es distinto (ej. una mención para una de las cuentas), sale cada uno.
  const vistos = new Set<string>();
  const filas = data.filter((s) => {
    const a = porUsuario.get(s.usuario_id)!;
    const clave = `${s.endpoint}|${a.titulo}|${a.cuerpo}`;
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
  await Promise.all(filas.map(async (s) => {
    const a = porUsuario.get(s.usuario_id)!;
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ titulo: a.titulo, cuerpo: a.cuerpo, tag: a.tag, url: a.url || "/" }),
        // urgency high: el celular lo entrega al momento y lo muestra con sonido (con "normal", iPhone y Android
        // pueden entregarlo en silencio o más tarde si la pantalla está apagada).
        { TTL: a.ttl ?? 3600, urgency: "high" },
      );
      enviados++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) vencidas.push(s.endpoint); // vencida para todas las cuentas de ese celular
      errores.push(`${code ?? "sin código"}: ${String((e as Error).message).slice(0, 120)}`);
      console.error("push", code, (e as Error).message);
    }
  }));
  if (vencidas.length) {
    // D-049: se guardan 30 días por si el celular las renueva después (tipo "renovar").
    const { data: cuentas } = await db.from("push_suscripciones").select("endpoint,usuario_id").in("endpoint", vencidas);
    if (cuentas?.length) {
      await db.from("push_vencidas").upsert(cuentas.map((c: { endpoint: string; usuario_id: string }) => ({ ...c, vencida_en: new Date().toISOString() })),
        { onConflict: "endpoint,usuario_id" });
    }
    await db.from("push_suscripciones").delete().in("endpoint", vencidas);
  }
  return { enviados, intentos: filas.length, errores };
}

// D-049: el navegador cambió la suscripción del celular. El service worker manda la vieja y la nueva; todas las
// cuentas de la vieja (vigente o vencida hace menos de 30 días) pasan a la nueva. Sin sesión: la prueba de que es ese
// celular es conocer la dirección vieja, que solo sabe él (y la base).
async function renovar(db: SupabaseClient, viejo: unknown, nuevo: unknown) {
  const n = nuevo as { endpoint?: unknown; p256dh?: unknown; auth?: unknown } | null;
  const texto = (x: unknown, max: number): x is string => typeof x === "string" && x.length > 0 && x.length <= max;
  if (!texto(viejo, 1000) || !n || !texto(n.endpoint, 1000) || !texto(n.p256dh, 200) || !texto(n.auth, 100)) return err("Pedido inválido");
  if (!/^https:\/\//.test(n.endpoint) || viejo === n.endpoint) return err("Pedido inválido");
  const [{ data: vigentes }, { data: vencidas }] = await Promise.all([
    db.from("push_suscripciones").select("usuario_id").eq("endpoint", viejo),
    db.from("push_vencidas").select("usuario_id").eq("endpoint", viejo),
  ]);
  const cuentas = [...new Set([...(vigentes || []), ...(vencidas || [])].map((r: { usuario_id: string }) => r.usuario_id))];
  if (!cuentas.length) return json({ renovadas: 0 });
  const { error } = await db.from("push_suscripciones").upsert(
    cuentas.map((usuario_id) => ({ usuario_id, endpoint: n.endpoint, p256dh: n.p256dh, auth: n.auth })),
    { onConflict: "endpoint,usuario_id" });
  if (error) return err(error.message, 500);
  await db.from("push_suscripciones").delete().eq("endpoint", viejo);
  await db.from("push_vencidas").delete().eq("endpoint", viejo);
  return json({ renovadas: cuentas.length });
}

// Trae todas las filas de a 1000 (el tope de Supabase por pedido).
// deno-lint-ignore no-explicit-any
async function todas<T>(pedido: (desde: number, hasta: number) => PromiseLike<{ data: any[] | null }>): Promise<T[]> {
  let filas: T[] = [];
  for (let desde = 0; desde < 500_000; desde += 1000) {
    const { data } = await pedido(desde, desde + 999);
    filas = filas.concat((data || []) as T[]);
    if (!data || data.length < 1000) break;
  }
  return filas;
}

async function suscriptos(db: SupabaseClient): Promise<string[]> {
  const filas = await todas<{ usuario_id: string }>((a, b) =>
    db.from("push_suscripciones").select("usuario_id").order("id").range(a, b));
  return [...new Set(filas.map((r) => r.usuario_id))];
}

// Guarda un aviso importante en la campanita de la app (lo ven también quienes no dieron permiso para avisos).
const DIAS_CAMPANITA = 30;
async function campanita(db: SupabaseClient, tipo: string, titulo: string, cuerpo: string, grupoId: string | null = null, torneo: string | null = null) {
  const { error } = await db.from("avisos").insert({ tipo, titulo, cuerpo, grupo_id: grupoId, torneo_clave: torneo });
  if (error) console.error("campanita", error.message);
}

// Quiénes apagaron un aviso opcional ("chat", "menciones" o "logros"). Sin fila = prendido.
async function apagados(db: SupabaseClient, campo: "chat" | "menciones" | "logros", usuarios: string[]): Promise<Set<string>> {
  if (!usuarios.length) return new Set();
  const fuera = new Set<string>();
  for (let i = 0; i < usuarios.length; i += 150) {
    const { data } = await db.from("avisos_preferencias").select("usuario_id").eq(campo, false).in("usuario_id", usuarios.slice(i, i + 150));
    for (const r of (data || []) as { usuario_id: string }[]) fuera.add(r.usuario_id);
  }
  return fuera;
}

// Torneos que cada uno apagó (D-061): "usuario|clave". Sin fila = todos prendidos.
async function torneosApagados(db: SupabaseClient): Promise<Set<string>> {
  const filas = await todas<{ usuario_id: string; torneos_apagados: string[] | null }>((a, b) =>
    db.from("avisos_preferencias").select("usuario_id,torneos_apagados").neq("torneos_apagados", "{}").order("usuario_id").range(a, b));
  return new Set(filas.flatMap((r) => (r.torneos_apagados || []).map((c) => `${r.usuario_id}|${c}`)));
}

// Marca el aviso como mandado. Devuelve false si ya estaba (otra ejecución lo tomó).
async function marcar(db: SupabaseClient, clave: string) {
  const { error } = await db.from("avisos_enviados").insert({ clave });
  return !error;
}

type Fecha = {
  id: string;
  numero: number;
  nombre: string | null;
  torneo_id: string;
  deadline: string | null;
  torneos: { clave: string; nombre: string; label_fecha: string | null; visible: boolean } | null;
  partidos: { id: string; created_at: string; horario: string | null; postergado: boolean }[];
};
type Postergado = { id: string; equipo_local: string; equipo_visitante: string; horario: string; fechas: Fecha | null };
// Con nombre propio (D-064) va ese: "Clausura · Octavos"; si no, "Clausura · Fecha 17".
const nombreFecha = (f: Pick<Fecha, "numero" | "torneos"> & { nombre?: string | null }) =>
  `${f.torneos?.nombre} · ${f.nombre || `${f.torneos?.label_fecha || "Fecha"} ${f.numero}`}`;

// Sponsor del aviso de cierre (D-040): el mismo que se ve en esa fecha cerrada (fecha > torneo > general, sin los de
// grupo, porque el aviso es de toda la app). Solo aprobados, activos y vigentes (hora argentina).
type Sponsor = { id: string; nombre: string; alcance: string; torneo_id: string | null; fecha_numero: number | null };
async function sponsorsVigentes(db: SupabaseClient): Promise<Sponsor[]> {
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  const { data } = await db.from("sponsors").select("id,nombre,alcance,torneo_id,fecha_numero,desde,hasta")
    .eq("activo", true).eq("estado", "aprobado").neq("alcance", "grupo").order("creado_en");
  return ((data || []) as (Sponsor & { desde: string | null; hasta: string | null })[])
    .filter((x) => (!x.desde || x.desde <= hoy) && (!x.hasta || x.hasta >= hoy));
}
function sponsorDe(lista: Sponsor[], f: Fecha): Sponsor | null {
  return lista.find((x) => x.alcance === "fecha" && x.torneo_id === f.torneo_id && x.fecha_numero === f.numero)
    || lista.find((x) => x.alcance === "torneo" && x.torneo_id === f.torneo_id)
    || lista.find((x) => x.alcance === "general") || null;
}

// Cuenta los avisos de cierre que llevaron el nombre del sponsor (lugar 'aviso' de sponsor_numeros, sql/46).
async function sumarAvisos(db: SupabaseClient, sponsorId: string, n: number) {
  const { error } = await db.rpc("sponsor_sumar_avisos", { s: sponsorId, n });
  if (error) console.error("sponsor_sumar_avisos", error.message);
}

async function revisar(db: SupabaseClient) {
  const usuarios = await suscriptos(db);
  const ahora = Date.now();
  // La campanita guarda 30 días.
  await db.from("avisos").delete().lt("creado_en", new Date(ahora - DIAS_CAMPANITA * 24 * HORA).toISOString());
  await db.from("push_vencidas").delete().lt("vencida_en", new Date(ahora - 30 * 24 * HORA).toISOString());
  const { data } = await db.from("fechas")
    .select("id,numero,nombre,torneo_id,deadline,torneos(clave,nombre,label_fecha,visible),partidos(id,created_at,horario,postergado)")
    .or(`deadline.is.null,deadline.gt.${new Date(ahora).toISOString()}`);
  // Los postergados cierran aparte (más abajo): no cuentan para los avisos de su fecha (D-061).
  const fechas = ((data || []) as unknown as Fecha[])
    .map((f) => ({ ...f, partidos: (f.partidos || []).filter((p) => !p.postergado) }))
    .filter((f) => f.torneos?.visible && f.partidos.length);
  const fuera = await torneosApagados(db);
  const quiere = (u: string, f: Pick<Fecha, "torneos">) => !fuera.has(`${u}|${f.torneos?.clave}`);
  const ya = await todas<{ clave: string }>((a, b) => db.from("avisos_enviados").select("clave").order("clave").range(a, b));
  const enviados = new Set(ya.map((r) => r.clave));

  // Cierre: deadline dentro de la próxima hora.
  const cierran: Fecha[] = [];
  for (const f of fechas) {
    if (!f.deadline || Date.parse(f.deadline) - ahora > HORA || enviados.has(`cierre:${f.id}`)) continue;
    if (await marcar(db, `cierre:${f.id}`)) cierran.push(f);
  }
  const avisosCierre = new Map<string, Aviso>();
  if (cierran.length) {
    for (const f of cierran) {
      await campanita(db, "cierre", "⏰ Cierra en menos de 1 hora", `Revisá que tengas todo cargado: ${nombreFecha(f)}`, null, f.torneos?.clave);
    }
    const partidoIds = cierran.flatMap((f) => f.partidos.map((p) => p.id));
    const preds = await todas<{ usuario_id: string; partido_id: string }>((a, b) =>
      db.from("pronosticos").select("usuario_id,partido_id").in("partido_id", partidoIds).order("id").range(a, b));
    const tiene = new Set(preds.map((p) => `${p.usuario_id}|${p.partido_id}`));
    const sponsors = await sponsorsVigentes(db);
    const porSponsor = new Map<string, number>(); // avisos con cada sponsor, para su informe
    for (const u of usuarios) {
      const faltan = cierran.filter((f) => quiere(u, f) && f.partidos.some((p) => !tiene.has(`${u}|${p.id}`)));
      if (!faltan.length) continue;
      const sp = sponsorDe(sponsors, faltan[0]);
      if (sp) porSponsor.set(sp.id, (porSponsor.get(sp.id) || 0) + 1);
      avisosCierre.set(u, {
        titulo: "⏰ Cierra en menos de 1 hora",
        cuerpo: `Te faltan pronósticos: ${faltan.map(nombreFecha).join(", ")}${sp ? `. Te la trae ${sp.nombre}` : ""}`,
        tag: `cierre-${Date.now()}`, // único: no tapa a otro aviso de cierre en el celular (D-046)
      });
    }
    for (const [id, n] of porSponsor) await sumarAvisos(db, id, n);
  }

  // Partidos postergados que empiezan (y cierran) en la próxima hora: un aviso por partido, a quien no lo cargó.
  const { data: dataPost } = await db.from("partidos")
    .select("id,equipo_local,equipo_visitante,horario,fechas(numero,nombre,torneos(clave,nombre,label_fecha,visible))")
    .eq("postergado", true).is("goles_local", null)
    .gt("horario", new Date(ahora).toISOString()).lte("horario", new Date(ahora + HORA).toISOString());
  const avisosPost: Map<string, Aviso>[] = [];
  for (const p of (dataPost || []) as unknown as Postergado[]) {
    const f = p.fechas;
    const clave = `cierre-post:${p.id}:${p.horario}`; // con el horario: si se vuelve a postergar, se avisa de nuevo
    if (!f?.torneos?.visible || enviados.has(clave) || !(await marcar(db, clave))) continue;
    const titulo = "⏰ Partido postergado: cierra en menos de 1 hora";
    const cuerpo = `${p.equipo_local} vs ${p.equipo_visitante} (${nombreFecha(f)})`;
    await campanita(db, "cierre", titulo, cuerpo, null, f.torneos.clave);
    const preds = await todas<{ usuario_id: string }>((a, b) =>
      db.from("pronosticos").select("usuario_id").eq("partido_id", p.id).order("id").range(a, b));
    const cargaron = new Set(preds.map((x) => x.usuario_id));
    avisosPost.push(new Map(usuarios.filter((u) => !cargaron.has(u) && quiere(u, f))
      .map((u) => [u, { titulo, cuerpo: `Te falta: ${cuerpo}`, tag: `cierre-post-${p.id}` }])));
  }

  // Fecha nueva: todos sus partidos tienen día y horario (el VIP puede cargar el fixture sin horarios y completarlos
  // después), el último partido se cargó hace más de 15 min y la fecha no cierra en la próxima hora.
  const nuevas: Fecha[] = [];
  for (const f of fechas) {
    if (enviados.has(`nueva:${f.id}`)) continue;
    if (f.deadline && Date.parse(f.deadline) - ahora <= HORA) continue;
    if (f.partidos.some((p) => !p.horario)) continue;
    // Ya empezaron todos los partidos (fecha vieja cargada después): no hay nada para pronosticar (D-060).
    if (f.partidos.every((p) => Date.parse(p.horario!) <= ahora)) continue;
    const ultimo = Math.max(...f.partidos.map((p) => Date.parse(p.created_at)));
    if (ahora - ultimo < ESPERA_FECHA_NUEVA) continue;
    if (await marcar(db, `nueva:${f.id}`)) nuevas.push(f);
  }
  const avisosNueva = new Map<string, Aviso>();
  if (nuevas.length) {
    // tag único: si salen varios en tandas, cada uno queda en el celular (no se tapan) (D-046).
    const titulo = "⚽ Ya podés pronosticar", tag = `nueva-${Date.now()}`;
    for (const f of nuevas) await campanita(db, "nueva", titulo, nombreFecha(f), null, f.torneos?.clave);
    for (const u of usuarios) {
      const suyas = nuevas.filter((f) => quiere(u, f));
      if (suyas.length) avisosNueva.set(u, { titulo, cuerpo: suyas.map(nombreFecha).join(", "), tag, ttl: DIA_S });
    }
  }

  const c = await mandar(db, avisosCierre), n = await mandar(db, avisosNueva);
  for (const m of avisosPost) {
    const r = await mandar(db, m);
    c.enviados += r.enviados; c.intentos += r.intentos; c.errores.push(...r.errores);
  }
  return {
    cierre: c.enviados,
    nueva: n.enviados,
    // Para diagnosticar (sin datos personales): qué se intentó y qué contestó el servicio de avisos.
    detalle: {
      suscriptos: usuarios.length,
      fechas_abiertas: fechas.length,
      cierran: cierran.map(nombreFecha),
      nuevas: nuevas.map(nombreFecha),
      intentos: c.intentos + n.intentos,
      errores: [...c.errores, ...n.errores],
    },
  };
}

async function chat(db: SupabaseClient, comentarioId: string): Promise<Envio> {
  const { data: c } = await db.from("comentarios").select("id,texto,usuario_id,grupo_id,torneo_clave")
    .eq("id", comentarioId).single();
  if (!c) return { enviados: 0, intentos: 0, errores: ["mensaje no encontrado"] };
  let autor = "Admin";
  if (c.usuario_id) {
    const { data: u } = await db.from("usuarios").select("nombre").eq("id", c.usuario_id).single();
    autor = u?.nombre || "Alguien";
  }
  let destino = await suscriptos(db);
  let titulo = "💬 Chat general";
  if (c.grupo_id) {
    const { data: g } = await db.from("grupos").select("nombre,creador_id").eq("id", c.grupo_id).single();
    const { data: m } = await db.from("grupo_miembros").select("usuario_id").eq("grupo_id", c.grupo_id);
    const miembros = new Set((m || []).map((r: { usuario_id: string }) => r.usuario_id));
    if (g?.creador_id) miembros.add(g.creador_id);
    destino = destino.filter((u) => miembros.has(u));
    titulo = `💬 ${g?.nombre || "Grupo"}`;
  }
  // No se le avisa a quien escribió (los mensajes del VIP tienen usuario_id null).
  if (c.usuario_id) destino = destino.filter((u) => u !== c.usuario_id);
  else {
    const { data: admins } = await db.from("usuarios").select("id").eq("es_admin", true);
    const ids = new Set((admins || []).map((r: { id: string }) => r.id));
    destino = destino.filter((u) => !ids.has(u));
  }
  const texto = String(c.texto || "");
  const corto = texto.length > 140 ? texto.slice(0, 137) + "…" : texto;
  const a: Aviso = { titulo, cuerpo: `${autor}: ${corto}`, tag: `chat-${c.grupo_id || "general"}` };
  // Aviso común: como mucho uno cada 5 minutos por chat (si hay mucho movimiento, el que entra ve todo junto).
  const claveChat = `chat:${c.grupo_id || "general"}`;
  const { data: previo } = await db.from("avisos_enviados").select("creado_en").eq("clave", claveChat).maybeSingle();
  const comun = !previo || Date.now() - Date.parse(previo.creado_en) >= ESPERA_CHAT;
  // Los avisos del chat son opcionales: no les llegan a quienes los apagaron todos o apagaron este chat (D-041).
  const sinChat = await apagados(db, "chat", destino);
  if (destino.length) {
    const { data: silenciados } = await db.from("avisos_preferencias").select("usuario_id")
      .contains("chats_apagados", [c.grupo_id || "general"]).in("usuario_id", destino);
    (silenciados || []).forEach((r: { usuario_id: string }) => sinChat.add(r.usuario_id));
  }
  const porUsuario = new Map<string, Aviso>(comun ? destino.filter((u) => !sinChat.has(u)).map((u) => [u, a]) : []);
  if (comun && destino.length) await db.from("avisos_enviados").upsert({ clave: claveChat, creado_en: new Date().toISOString() });

  // Menciones (@nombre, el nombre puede tener espacios): el mencionado recibe un aviso propio, que no se reemplaza
  // con los demás mensajes del chat.
  if (texto.includes("@") && destino.length) {
    const sinMenciones = await apagados(db, "menciones", destino);
    const { data: gente } = await db.from("usuarios").select("id,nombre").in("id", destino.filter((u) => !sinMenciones.has(u)));
    const escapar = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let menciones = 0;
    for (const u of (gente || []) as { id: string; nombre: string }[]) {
      if (menciones >= MAX_MENCIONES) break;
      if (!u.nombre || !new RegExp(`@${escapar(u.nombre)}(?![\\p{L}\\p{N}_])`, "iu").test(texto)) continue;
      menciones++;
      porUsuario.set(u.id, {
        titulo: `📣 ${autor} te mencionó`,
        cuerpo: `${titulo.replace(/^💬 /, "")}: ${corto}`,
        tag: `mencion-${c.id}`,
      });
    }
  }
  return await mandar(db, porUsuario);
}

// Logros nuevos (D-048): los marca como avisados (así otra ejecución no los repite) y manda un aviso por logro, sin
// juntarlos. Opcional: no va a la campanita y no le llega a quien lo apagó en 🔔 Avisos.
const NIVELES = ["", "bronce", "plata", "oro"];
async function logros(db: SupabaseClient): Promise<Envio> {
  const { data: nuevos, error } = await db.from("logros_usuario").update({ notificado: true }).eq("notificado", false)
    .select("usuario_id,codigo,nivel");
  if (error) return { enviados: 0, intentos: 0, errores: [error.message] };
  if (!nuevos?.length) return { enviados: 0, intentos: 0, errores: [] };
  const { data: catalogo } = await db.from("logros_catalogo").select("codigo,nivel,emoji,nombre,descripcion");
  const cat = new Map((catalogo || []).map((c: { codigo: string; nivel: number }) => [`${c.codigo}:${c.nivel}`, c]));
  const niveles = new Map<string, number>();
  for (const c of catalogo || []) niveles.set(c.codigo, (niveles.get(c.codigo) || 0) + 1);
  const fuera = await apagados(db, "logros", [...new Set(nuevos.map((n: { usuario_id: string }) => n.usuario_id))]);
  const total: Envio = { enviados: 0, intentos: 0, errores: [] };
  // Un envío por logro y nivel (mandar() admite un aviso por usuario).
  const porLogro = new Map<string, string[]>();
  for (const n of nuevos as { usuario_id: string; codigo: string; nivel: number }[]) {
    if (fuera.has(n.usuario_id)) continue;
    const k = `${n.codigo}:${n.nivel}`;
    porLogro.set(k, [...(porLogro.get(k) || []), n.usuario_id]);
  }
  for (const [k, usuarios] of porLogro) {
    const c = cat.get(k) as { codigo: string; nivel: number; emoji: string; nombre: string; descripcion: string } | undefined;
    if (!c) continue;
    const nivel = (niveles.get(c.codigo) || 1) > 1 ? ` (${NIVELES[c.nivel]})` : "";
    const a: Aviso = { titulo: `🏅 Logro nuevo: ${c.emoji} ${c.nombre}${nivel}`, cuerpo: `${c.descripcion} Miralo en tu tarjeta de jugador.`, tag: `logro-${k}` };
    const r = await mandar(db, new Map(usuarios.map((u) => [u, a])));
    total.enviados += r.enviados; total.intentos += r.intentos; total.errores.push(...r.errores);
  }
  return total;
}

// Recordatorio manual (panel "estado de la fecha"): solo a quienes les faltan pronósticos de esa fecha, en la tabla
// general (lo manda el VIP) o en un grupo (lo manda su admin o el VIP). No se le manda a quien lo pide.
// Pedidos (D-039). Avisos importantes, solo al celular (la campanita es de todo el grupo y estos son para uno o dos).
const ESPERA_SOLICITUD = HORA; // si alguien cancela y vuelve a pedir, el admin recibe como mucho un aviso por hora

async function adminsDeGrupo(db: SupabaseClient, grupoId: string): Promise<{ nombre: string; ids: string[] }> {
  const { data: g } = await db.from("grupos").select("nombre,creador_id").eq("id", grupoId).maybeSingle();
  const { data: m } = await db.from("grupo_miembros").select("usuario_id").eq("grupo_id", grupoId).eq("is_admin", true);
  const ids = new Set((m || []).map((r: { usuario_id: string }) => r.usuario_id));
  if (g?.creador_id) ids.add(g.creador_id);
  return { nombre: g?.nombre || "tu grupo", ids: [...ids] };
}

async function solicitud(db: SupabaseClient, grupoId: string, usuarioId: string): Promise<Envio> {
  const clave = `solicitud:${grupoId}:${usuarioId}`;
  const { data: previo } = await db.from("avisos_enviados").select("creado_en").eq("clave", clave).maybeSingle();
  if (previo && Date.now() - Date.parse(previo.creado_en) < ESPERA_SOLICITUD) return { enviados: 0, intentos: 0, errores: [] };
  await db.from("avisos_enviados").upsert({ clave, creado_en: new Date().toISOString() });
  const { nombre, ids } = await adminsDeGrupo(db, grupoId);
  const { data: u } = await db.from("usuarios").select("nombre").eq("id", usuarioId).maybeSingle();
  const a: Aviso = {
    titulo: `🙋 Pedido para entrar a ${nombre}`,
    cuerpo: `${u?.nombre || "Alguien"} quiere sumarse. Aceptalo o rechazalo en Grupos → Miembros.`,
    tag: `solicitud-${grupoId}`,
  };
  return mandar(db, new Map(ids.filter((id) => id !== usuarioId).map((id) => [id, a])));
}

async function pedidoSponsor(db: SupabaseClient, sponsorId: string, respuesta: boolean): Promise<Envio> {
  const { data: s } = await db.from("sponsors").select("nombre,grupo_id,estado,activo,pedido_por,respuesta").eq("id", sponsorId).maybeSingle();
  if (!s?.grupo_id) return { enviados: 0, intentos: 0, errores: ["sponsor no encontrado"] };
  const { data: g } = await db.from("grupos").select("nombre").eq("id", s.grupo_id).maybeSingle();
  const grupo = g?.nombre || "un grupo";
  if (!respuesta) {
    if (s.estado !== "pedido") return { enviados: 0, intentos: 0, errores: [] };
    const { data: vips } = await db.from("usuarios").select("id").eq("es_admin", true);
    const a: Aviso = { titulo: "🤝 Pedido de sponsor", cuerpo: `${grupo} pide a "${s.nombre}" como sponsor. Revisalo en 🤝 Sponsors.`, tag: "pedido-sponsor" };
    return mandar(db, new Map((vips || []).map((v: { id: string }) => [v.id, a])));
  }
  if (!s.pedido_por || s.estado === "pedido") return { enviados: 0, intentos: 0, errores: [] };
  const a: Aviso = s.estado === "aprobado"
    ? { titulo: "🤝 Sponsor aprobado", cuerpo: s.activo ? `"${s.nombre}" ya aparece en ${grupo}.` : `"${s.nombre}" se aprobó para ${grupo}. Se va a ver cuando se acredite el pago: te escribimos.`, tag: `sponsor-${s.grupo_id}` }
    : { titulo: "🤝 Sponsor no aprobado", cuerpo: `"${s.nombre}" no se aprobó para ${grupo}.${s.respuesta ? " " + s.respuesta : ""}`.slice(0, 220), tag: `sponsor-${s.grupo_id}` };
  return mandar(db, new Map([[s.pedido_por, a]]));
}

async function recordatorio(db: SupabaseClient, quien: string, esVip: boolean, fechaId: string, grupoId: string | null) {
  if (grupoId) {
    const { data: g } = await db.from("grupos").select("nombre,creador_id").eq("id", grupoId).single();
    if (!g) return err("Grupo no encontrado", 404);
    const { data: m } = await db.from("grupo_miembros").select("is_admin").eq("grupo_id", grupoId).eq("usuario_id", quien).maybeSingle();
    if (!esVip && g.creador_id !== quien && !m?.is_admin) return err("Solo el admin del grupo", 403);
  } else if (!esVip) return err("Solo el Admin VIP", 403);

  const { data: f } = await db.from("fechas").select("id,numero,nombre,deadline,torneos(clave,nombre,label_fecha),partidos(id)")
    .eq("id", fechaId).single();
  if (!f) return err("Fecha no encontrada", 404);
  const fecha = f as unknown as { numero: number; nombre: string | null; deadline: string | null; torneos: { clave: string; nombre: string; label_fecha: string | null } | null; partidos: { id: string }[] };
  if (fecha.deadline && Date.parse(fecha.deadline) <= Date.now()) return err("La fecha ya cerró");
  if (!fecha.partidos.length) return err("La fecha no tiene partidos");

  const clave = `recordatorio:${fechaId}:${grupoId || "general"}`;
  const { data: previo } = await db.from("avisos_enviados").select("creado_en").eq("clave", clave).maybeSingle();
  if (previo && Date.now() - Date.parse(previo.creado_en) < ESPERA_RECORDATORIO) {
    const min = Math.ceil((ESPERA_RECORDATORIO - (Date.now() - Date.parse(previo.creado_en))) / 60000);
    return err(`Ya se mandó un recordatorio hace poco. Podés mandar otro en ${min} minuto${min === 1 ? "" : "s"}.`, 429);
  }

  const fuera = await torneosApagados(db); // D-061
  let destino = (await suscriptos(db)).filter((u) => u !== quien && !fuera.has(`${u}|${fecha.torneos?.clave}`));
  let titulo = "⏰ Acordate de pronosticar";
  if (grupoId) {
    const { data: g } = await db.from("grupos").select("nombre,creador_id").eq("id", grupoId).single();
    const { data: m } = await db.from("grupo_miembros").select("usuario_id").eq("grupo_id", grupoId);
    const miembros = new Set((m || []).map((r: { usuario_id: string }) => r.usuario_id));
    if (g?.creador_id) miembros.add(g.creador_id);
    destino = destino.filter((u) => miembros.has(u));
    titulo = `⏰ ${g?.nombre || "Tu grupo"}: acordate de pronosticar`;
  }
  const ids = fecha.partidos.map((p) => p.id);
  const preds = await todas<{ usuario_id: string }>((a, b) =>
    db.from("pronosticos").select("usuario_id").in("partido_id", ids).order("id").range(a, b));
  const cuenta = new Map<string, number>();
  for (const p of preds) cuenta.set(p.usuario_id, (cuenta.get(p.usuario_id) || 0) + 1);
  const faltan = destino.filter((u) => (cuenta.get(u) || 0) < ids.length);

  await db.from("avisos_enviados").upsert({ clave, creado_en: new Date().toISOString() });
  const nombre = `${fecha.torneos?.nombre} · ${fecha.nombre || `${fecha.torneos?.label_fecha || "Fecha"} ${fecha.numero}`}`;
  const a: Aviso = { titulo, cuerpo: `Te faltan pronósticos: ${nombre}`, tag: `recordatorio-${fechaId}`, ttl: DIA_S };
  await campanita(db, "recordatorio", titulo, `Revisá que tengas todo cargado: ${nombre}`, grupoId, fecha.torneos?.clave);
  return json({ ...(await mandar(db, new Map(faltan.map((u) => [u, a])))), faltan: faltan.length });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (request.method !== "POST") return err("Método no permitido", 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const pub = Deno.env.get("VAPID_PUBLIC_KEY");
  const priv = Deno.env.get("VAPID_PRIVATE_KEY");
  const secreto = Deno.env.get("AVISOS_SECRET");
  if (!url || !serviceKey || !pub || !priv || !secreto) return err("Falta configurar la función", 500);
  webpush.setVapidDetails("https://xn--sealdegol-m6a.com.ar", pub, priv);
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });

  let body: { tipo?: unknown; viejo?: unknown; nuevo?: unknown; comentario_id?: unknown; usuario_id?: unknown; sponsor_id?: unknown; titulo?: unknown; cuerpo?: unknown; fecha_id?: unknown; grupo_id?: unknown };
  try { body = await request.json(); } catch { return err("Pedido inválido"); }

  // Desde la base (cron o trigger del chat).
  const header = request.headers.get("x-avisos-secret") || "";
  if (header) {
    if (!iguales(header, secreto)) return err("No autorizado", 401);
    if (body.tipo === "revisar") return json(await revisar(db));
    if (body.tipo === "chat" && typeof body.comentario_id === "string") return json(await chat(db, body.comentario_id));
    if (body.tipo === "logros") return json(await logros(db));
    const uuid = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/.test(x);
    if (body.tipo === "solicitud" && uuid(body.grupo_id) && uuid(body.usuario_id)) return json(await solicitud(db, body.grupo_id, body.usuario_id));
    if ((body.tipo === "pedido_sponsor" || body.tipo === "sponsor_respuesta") && uuid(body.sponsor_id)) {
      return json(await pedidoSponsor(db, body.sponsor_id, body.tipo === "sponsor_respuesta"));
    }
    return err("Tipo inválido");
  }

  // Desde el service worker de un celular (D-049).
  if (body.tipo === "renovar") return await renovar(db, body.viejo, body.nuevo);

  // Desde la página: aviso manual del VIP o recordatorio del VIP / admin de grupo.
  if (body.tipo !== "manual" && body.tipo !== "recordatorio") return err("Tipo inválido");
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await db.auth.getUser(token);
  if (!auth?.user) return err("Tenés que iniciar sesión", 401);
  const { data: perfil } = await db.from("usuarios").select("es_admin").eq("id", auth.user.id).single();
  if (body.tipo === "recordatorio") {
    if (typeof body.fecha_id !== "string") return err("Falta la fecha");
    const grupoId = typeof body.grupo_id === "string" && body.grupo_id ? body.grupo_id : null;
    return await recordatorio(db, auth.user.id, !!perfil?.es_admin, body.fecha_id, grupoId);
  }
  if (!perfil?.es_admin) return err("Solo el Admin VIP", 403);
  const titulo = typeof body.titulo === "string" ? body.titulo.trim().slice(0, 60) : "";
  const cuerpo = typeof body.cuerpo === "string" ? body.cuerpo.trim().slice(0, 200) : "";
  if (!cuerpo) return err("Escribí el mensaje");
  const usuarios = await suscriptos(db);
  const a: Aviso = { titulo: titulo || "📣 Señal de Gol", cuerpo, tag: `manual-${Date.now()}`, ttl: DIA_S };
  await campanita(db, "manual", a.titulo, cuerpo);
  return json(await mandar(db, new Map(usuarios.map((u) => [u, a]))));
});
