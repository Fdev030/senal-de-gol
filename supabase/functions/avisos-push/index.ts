// Avisos push de Señal de Gol.
// La llaman:
//   * la base (pg_net), con el header x-avisos-secret:  {tipo:"revisar"} (cron cada 10 min) y {tipo:"chat", comentario_id}
//   * la página del VIP, con su sesión:                   {tipo:"manual", titulo, cuerpo}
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
const ESPERA_FECHA_NUEVA = 15 * 60 * 1000; // después del último partido cargado

type Aviso = { titulo: string; cuerpo: string; tag: string; url?: string };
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
  const { data } = await db.from("push_suscripciones").select("id,usuario_id,endpoint,p256dh,auth")
    .in("usuario_id", [...porUsuario.keys()]);
  let enviados = 0;
  const vencidas: string[] = [];
  const errores: string[] = [];
  await Promise.all(((data || []) as Suscripcion[]).map(async (s) => {
    const a = porUsuario.get(s.usuario_id)!;
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ titulo: a.titulo, cuerpo: a.cuerpo, tag: a.tag, url: a.url || "/" }),
        // urgency high: el celular lo entrega al momento y lo muestra con sonido (con "normal", iPhone y Android
        // pueden entregarlo en silencio o más tarde si la pantalla está apagada).
        { TTL: 3600, urgency: "high" },
      );
      enviados++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) vencidas.push(s.id);
      errores.push(`${code ?? "sin código"}: ${String((e as Error).message).slice(0, 120)}`);
      console.error("push", code, (e as Error).message);
    }
  }));
  if (vencidas.length) await db.from("push_suscripciones").delete().in("id", vencidas);
  return { enviados, intentos: (data || []).length, errores };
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

// Marca el aviso como mandado. Devuelve false si ya estaba (otra ejecución lo tomó).
async function marcar(db: SupabaseClient, clave: string) {
  const { error } = await db.from("avisos_enviados").insert({ clave });
  return !error;
}

type Fecha = {
  id: string;
  numero: number;
  deadline: string | null;
  torneos: { nombre: string; label_fecha: string | null; visible: boolean } | null;
  partidos: { id: string; created_at: string; horario: string | null }[];
};
const nombreFecha = (f: Fecha) => `${f.torneos?.nombre} · ${f.torneos?.label_fecha || "Fecha"} ${f.numero}`;

async function revisar(db: SupabaseClient) {
  const usuarios = await suscriptos(db);
  if (!usuarios.length) return { cierre: 0, nueva: 0, detalle: "nadie tiene los avisos activados" };
  const ahora = Date.now();
  const { data } = await db.from("fechas")
    .select("id,numero,deadline,torneos(nombre,label_fecha,visible),partidos(id,created_at,horario)")
    .or(`deadline.is.null,deadline.gt.${new Date(ahora).toISOString()}`);
  const fechas = ((data || []) as unknown as Fecha[]).filter((f) => f.torneos?.visible && f.partidos?.length);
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
    const partidoIds = cierran.flatMap((f) => f.partidos.map((p) => p.id));
    const preds = await todas<{ usuario_id: string; partido_id: string }>((a, b) =>
      db.from("pronosticos").select("usuario_id,partido_id").in("partido_id", partidoIds).order("id").range(a, b));
    const tiene = new Set(preds.map((p) => `${p.usuario_id}|${p.partido_id}`));
    for (const u of usuarios) {
      const faltan = cierran.filter((f) => f.partidos.some((p) => !tiene.has(`${u}|${p.id}`)));
      if (!faltan.length) continue;
      avisosCierre.set(u, {
        titulo: "⏰ Cierra en menos de 1 hora",
        cuerpo: `Te faltan pronósticos: ${faltan.map(nombreFecha).join(", ")}`,
        tag: "cierre",
      });
    }
  }

  // Fecha nueva: todos sus partidos tienen día y horario (el VIP puede cargar el fixture sin horarios y completarlos
  // después), el último partido se cargó hace más de 15 min y la fecha no cierra en la próxima hora.
  const nuevas: Fecha[] = [];
  for (const f of fechas) {
    if (enviados.has(`nueva:${f.id}`)) continue;
    if (f.deadline && Date.parse(f.deadline) - ahora <= HORA) continue;
    if (f.partidos.some((p) => !p.horario)) continue;
    const ultimo = Math.max(...f.partidos.map((p) => Date.parse(p.created_at)));
    if (ahora - ultimo < ESPERA_FECHA_NUEVA) continue;
    if (await marcar(db, `nueva:${f.id}`)) nuevas.push(f);
  }
  const avisosNueva = new Map<string, Aviso>();
  if (nuevas.length) {
    const a = { titulo: "⚽ Ya podés pronosticar", cuerpo: nuevas.map(nombreFecha).join(", "), tag: "nueva" };
    for (const u of usuarios) avisosNueva.set(u, a);
  }

  const c = await mandar(db, avisosCierre), n = await mandar(db, avisosNueva);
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
  const a: Aviso = {
    titulo,
    cuerpo: `${autor}: ${texto.length > 140 ? texto.slice(0, 137) + "…" : texto}`,
    tag: `chat-${c.grupo_id || "general"}`,
  };
  return await mandar(db, new Map(destino.map((u) => [u, a])));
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
  webpush.setVapidDetails("https://senaldegol.netlify.app", pub, priv);
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });

  let body: { tipo?: unknown; comentario_id?: unknown; titulo?: unknown; cuerpo?: unknown };
  try { body = await request.json(); } catch { return err("Pedido inválido"); }

  // Desde la base (cron o trigger del chat).
  const header = request.headers.get("x-avisos-secret") || "";
  if (header) {
    if (!iguales(header, secreto)) return err("No autorizado", 401);
    if (body.tipo === "revisar") return json(await revisar(db));
    if (body.tipo === "chat" && typeof body.comentario_id === "string") return json(await chat(db, body.comentario_id));
    return err("Tipo inválido");
  }

  // Desde la página: solo el aviso manual del VIP.
  if (body.tipo !== "manual") return err("Tipo inválido");
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await db.auth.getUser(token);
  if (!auth?.user) return err("Tenés que iniciar sesión", 401);
  const { data: perfil } = await db.from("usuarios").select("es_admin").eq("id", auth.user.id).single();
  if (!perfil?.es_admin) return err("Solo el Admin VIP", 403);
  const titulo = typeof body.titulo === "string" ? body.titulo.trim().slice(0, 60) : "";
  const cuerpo = typeof body.cuerpo === "string" ? body.cuerpo.trim().slice(0, 200) : "";
  if (!cuerpo) return err("Escribí el mensaje");
  const usuarios = await suscriptos(db);
  const a: Aviso = { titulo: titulo || "📣 Señal de Gol", cuerpo, tag: `manual-${Date.now()}` };
  return json(await mandar(db, new Map(usuarios.map((u) => [u, a]))));
});
