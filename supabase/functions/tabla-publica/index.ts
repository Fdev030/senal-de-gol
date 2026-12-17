// Tabla pública de un grupo (sin sesión). La pide la página con ?tabla=<token>.
// Devuelve, por torneo, puntos, resultados acertados y exactos de cada miembro, con apodo (usuarios.nombre).
// Mismas reglas que la app: calcPts y randomsSinPuntos (public/js/utilidades.js), con las renovaciones del grupo.
// Si se cambian esas reglas en la página, cambiarlas también acá.
// Secretos: SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (del sistema).
import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, x-client-info, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
  "content-type": "application/json; charset=utf-8",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: CORS });
const err = (message: string, status = 400) => json({ error: message }, status);

const AUTO_LIMIT = 3;
type Auto = { usuario_id: string; torneo_clave: string; fecha_numero: number; creado_en: string };
type Renov = { usuario_id: string; torneo_clave: string; grupo_id: string | null; creado_en: string };
type Pred = {
  usuario_id: string;
  torneo_clave: string;
  goles_local: number;
  goles_visitante: number;
  es_auto: boolean;
  es_blanco: boolean;
  partidos: { goles_local: number | null; goles_visitante: number | null; fechas: { numero: number } | null } | null;
};

// Copia de randomsSinPuntos (utilidades.js): fechas aleatorias que no suman en la tabla de este grupo.
function randomsSinPuntos(autos: Auto[], renov: Renov[], grupoId: string) {
  const sin = new Set<string>(), porClave: Record<string, Auto[]> = {}, ren: Record<string, number[]> = {};
  const t = (x: string) => Date.parse(x);
  autos.forEach((a) => { const k = a.usuario_id + "|" + a.torneo_clave; (porClave[k] = porClave[k] || []).push(a); });
  renov.filter((r) => r.grupo_id === grupoId).forEach((r) => {
    const k = r.usuario_id + "|" + r.torneo_clave; (ren[k] = ren[k] || []).push(t(r.creado_en));
  });
  Object.entries(porClave).forEach(([k, lista]) => {
    lista.sort((a, b) => (t(a.creado_en) - t(b.creado_en)) || (a.fecha_numero - b.fecha_numero));
    const rs = (ren[k] || []).sort((a, b) => a - b);
    let seg = -1, cuenta = 0;
    lista.forEach((a) => {
      let n = 0; while (n < rs.length && rs[n] < t(a.creado_en)) n++;
      if (n !== seg) { seg = n; cuenta = 0; }
      if (++cuenta > AUTO_LIMIT) sin.add(k + "|" + a.fecha_numero);
    });
  });
  return sin;
}

// Copia de calcPts (utilidades.js).
function calcPts(pl: number, pv: number, rl: number, rv: number) {
  const rW = rl > rv ? "L" : rv > rl ? "V" : "E", pW = pl > pv ? "L" : pv > pl ? "V" : "E";
  if (rW !== pW) return 0;
  if (pl === rl && pv === rv) return (rl + rv) >= 4 ? 4 : 2;
  return 1;
}

// deno-lint-ignore no-explicit-any
async function todas<T>(pedido: (desde: number, hasta: number) => PromiseLike<{ data: any[] | null; error: unknown }>): Promise<T[]> {
  let filas: T[] = [];
  for (let desde = 0; desde < 500_000; desde += 1000) {
    const { data, error } = await pedido(desde, desde + 999);
    if (error) throw error;
    filas = filas.concat((data || []) as T[]);
    if (!data || data.length < 1000) break;
  }
  return filas;
}

type Fila = { nombre: string; pts: number; aP: number; aG: number; total: number };

async function armar(db: SupabaseClient, token: string) {
  const { data: pub } = await db.from("grupos_publicos").select("grupo_id").eq("token", token).maybeSingle();
  if (!pub) return null;
  const grupoId = pub.grupo_id as string;
  const { data: g } = await db.from("grupos").select("nombre,creador_id,plan,pro_hasta,logo_url,color,torneos").eq("id", grupoId).single();
  // Grupo Pro vigente (D-037, sql/43): logo y color, solo los torneos elegidos y sin sponsors de terceros.
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  const pro = g?.plan === "pro" && (!g.pro_hasta || g.pro_hasta >= hoy);
  const elegidos: string[] | null = pro && g?.torneos?.length ? g.torneos : null;
  const marca = pro ? { logo: g?.logo_url || null, color: g?.color || null } : null;
  // Sponsor propio del grupo (D-039, sql/45): aprobado por el VIP, activo y vigente. Va antes que cualquier otro.
  const { data: sps } = await db.from("sponsors").select("id,nombre,logo_url,link,desde,hasta")
    .eq("grupo_id", grupoId).eq("estado", "aprobado").eq("activo", true);
  const sponsor = ((sps || []) as { id: string; nombre: string; logo_url: string | null; link: string | null; desde: string | null; hasta: string | null }[])
    .filter((x) => (!x.desde || x.desde <= hoy) && (!x.hasta || x.hasta >= hoy))
    .map(({ id, nombre, logo_url, link }) => ({ id, nombre, logo_url, link }))[0] || null;
  const { data: m } = await db.from("grupo_miembros").select("usuario_id").eq("grupo_id", grupoId);
  const ids = [...new Set([...(m || []).map((r: { usuario_id: string }) => r.usuario_id), g?.creador_id].filter(Boolean))] as string[];
  if (!ids.length) return { grupo: g?.nombre || "Grupo", pro: marca, sponsor, torneos: [] };

  const { data: gente } = await db.from("usuarios").select("id,nombre").in("id", ids);
  const apodo = new Map<string, string>((gente || []).map((u: { id: string; nombre: string }) => [u.id, u.nombre]));
  const { data: torneos } = await db.from("torneos").select("clave,nombre,icono,orden,visible,archivo_de").order("orden");
  // D-052: las temporadas archivadas no suman en "Todos los torneos" (y como están ocultas, tampoco tienen pestaña).
  const archivadas = new Set(((torneos || []) as { clave: string; archivo_de: string | null }[]).filter((t) => t.archivo_de).map((t) => t.clave));

  const [preds, autos, renov] = await Promise.all([
    todas<Pred>((a, b) => db.from("pronosticos")
      .select("usuario_id,torneo_clave,goles_local,goles_visitante,es_auto,es_blanco,partidos(goles_local,goles_visitante,fechas(numero))")
      .in("usuario_id", ids).order("id").range(a, b)),
    todas<Auto>((a, b) => db.from("autos_usados").select("usuario_id,torneo_clave,fecha_numero,creado_en")
      .in("usuario_id", ids).order("id").range(a, b)),
    todas<Renov>((a, b) => db.from("renovaciones_randoms").select("usuario_id,torneo_clave,grupo_id,creado_en")
      .in("usuario_id", ids).order("id").range(a, b)),
  ]);
  const sinPts = randomsSinPuntos(autos, renov, grupoId);

  // Por torneo y "todos" (clave ""): igual que la pantalla de estadísticas.
  const tablas: Record<string, Map<string, Fila>> = { "": new Map() };
  for (const p of preds) {
    const nombre = apodo.get(p.usuario_id);
    if (!nombre) continue;
    if (elegidos && !elegidos.includes(p.torneo_clave)) continue;
    const claves = archivadas.has(p.torneo_clave) ? [p.torneo_clave] : ["", p.torneo_clave];
    for (const clave of claves) {
      const t = (tablas[clave] = tablas[clave] || new Map());
      if (!t.has(p.usuario_id)) t.set(p.usuario_id, { nombre, pts: 0, aP: 0, aG: 0, total: 0 });
    }
    if (p.es_blanco || (p.es_auto && sinPts.has(`${p.usuario_id}|${p.torneo_clave}|${p.partidos?.fechas?.numero}`))) continue;
    const r = p.partidos;
    if (!r || r.goles_local == null || r.goles_visitante == null) continue;
    const pts = calcPts(p.goles_local, p.goles_visitante, r.goles_local, r.goles_visitante);
    const exacto = p.goles_local === r.goles_local && p.goles_visitante === r.goles_visitante;
    for (const clave of claves) {
      const f = tablas[clave].get(p.usuario_id)!;
      f.total++; f.pts += pts; if (pts > 0) f.aP++; if (exacto) f.aG++;
    }
  }
  const ordenar = (t: Map<string, Fila>) => [...t.values()].sort((a, b) => b.pts - a.pts || b.aG - a.aG || b.aP - a.aP || a.nombre.localeCompare(b.nombre));
  const lista = ((torneos || []) as { clave: string; nombre: string; icono: string | null; visible: boolean }[])
    .filter((t) => t.visible && tablas[t.clave]?.size && [...tablas[t.clave].values()].some((f) => f.total > 0))
    .map((t) => ({ clave: t.clave, nombre: t.nombre, icono: t.icono, tabla: ordenar(tablas[t.clave]) }));
  return {
    grupo: g?.nombre || "Grupo",
    pro: marca,
    sponsor,
    torneos: [{ clave: "", nombre: "Todos los torneos", icono: "🏆", tabla: ordenar(tablas[""]) }, ...lista],
  };
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (request.method !== "POST") return err("Método no permitido", 405);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return err("Falta configurar la función", 500);
  let body: { token?: unknown };
  try { body = await request.json(); } catch { return err("Pedido inválido"); }
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!/^[0-9a-f]{64}$/.test(token)) return err("Link inválido", 404);
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  try {
    const r = await armar(db, token);
    if (!r) return err("Este link no existe o el grupo lo desactivó", 404);
    return json(r);
  } catch (e) {
    console.error("tabla-publica", (e as Error).message);
    return err("No se pudo armar la tabla", 500);
  }
});
