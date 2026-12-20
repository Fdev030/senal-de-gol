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

type Fila = { nombre: string; pts: number; aP: number; aG: number; total: number };

async function armar(db: SupabaseClient, token: string) {
  const { data: pub } = await db.from("grupos_publicos").select("grupo_id").eq("token", token).maybeSingle();
  if (!pub) return null;
  const grupoId = pub.grupo_id as string;
  const { data: g } = await db.from("grupos").select("nombre,plan,pro_hasta,logo_url,color").eq("id", grupoId).single();
  // Grupo Pro vigente (D-037, sql/43): logo y color, solo los torneos elegidos y sin sponsors de terceros.
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  const pro = g?.plan === "pro" && (!g.pro_hasta || g.pro_hasta >= hoy);
  const marca = pro ? { logo: g?.logo_url || null, color: g?.color || null } : null;
  // Sponsor propio del grupo (D-039, sql/45): aprobado por el VIP, activo y vigente. Va antes que cualquier otro.
  const { data: sps } = await db.from("sponsors").select("id,nombre,logo_url,link,desde,hasta")
    .eq("grupo_id", grupoId).eq("estado", "aprobado").eq("activo", true);
  const sponsor = ((sps || []) as { id: string; nombre: string; logo_url: string | null; link: string | null; desde: string | null; hasta: string | null }[])
    .filter((x) => (!x.desde || x.desde <= hoy) && (!x.hasta || x.hasta >= hoy))
    .map(({ id, nombre, logo_url, link }) => ({ id, nombre, logo_url, link }))[0] || null;
  const { data: torneos } = await db.from("torneos").select("clave,nombre,icono,orden,visible").eq("visible", true).order("orden");

  // La cuenta la hace la base (tabla_posiciones), la misma de la pantalla de Estadísticas (D-062).
  // De a 1000 filas (el tope de Supabase por pedido), igual que todas() en utilidades.js: un grupo puede tener más.
  const tabla = async (clave: string | null): Promise<Fila[]> => {
    let data: { nombre: string; pts: number; ap: number; ag: number; total: number }[] = [];
    for (let d = 0; d < 500000; d += 1000) {
      const { data: parte, error } = await db.rpc("tabla_posiciones", { p_torneo: clave, p_fecha: null, p_grupo: grupoId })
        .order("usuario_id").range(d, d + 999);
      if (error) throw error;
      data = data.concat(parte || []);
      if (!parte || parte.length < 1000) break;
    }
    return data
      .map((f) => ({ nombre: f.nombre, pts: f.pts, aP: f.ap, aG: f.ag, total: f.total }))
      .sort((a, b) => b.pts - a.pts || b.aG - a.aG || b.aP - a.aP || Number(b.total > 0) - Number(a.total > 0) || a.nombre.localeCompare(b.nombre));
  };
  const visibles = (torneos || []) as { clave: string; nombre: string; icono: string | null }[];
  const [general, ...porTorneo] = await Promise.all([tabla(null), ...visibles.map((t) => tabla(t.clave))]);
  // Solo los torneos que alguien del grupo jugó.
  const lista = visibles.map((t, i) => ({ clave: t.clave, nombre: t.nombre, icono: t.icono, tabla: porTorneo[i] }))
    .filter((t) => t.tabla.some((f) => f.total > 0));
  return {
    grupo: g?.nombre || "Grupo",
    pro: marca,
    sponsor,
    torneos: [{ clave: "", nombre: "Todos los torneos", icono: "🏆", tabla: general }, ...lista],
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
