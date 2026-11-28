// Proxy de API-Football (api-sports.io) para Señal de Gol.
// - La clave vive como secreto (APISPORTS_KEY), nunca en la página. API-Football ya no se contrata por RapidAPI.
// - Solo el Admin VIP puede usarla (la página manda la sesión del usuario en Authorization).
// - Cachea cada respuesta 10 minutos en public.api_cache para ahorrar cuota.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, x-client-info, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
  "content-type": "application/json; charset=utf-8",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: CORS });
const err = (message: string, status = 400) => json({ error: message }, status);

const LIGAS = new Set([1, 11, 13, 112, 130, 131]); // las de LEAGUE_MAP en la página
const CACHE_MS = 10 * 60 * 1000;
const BASE = "https://v3.football.api-sports.io";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (request.method !== "POST") return err("Método no permitido", 405);

  const apiKey = Deno.env.get("APISPORTS_KEY");
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!apiKey || !url || !serviceKey) return err("Falta configurar la función", 500);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  // 1. Solo el VIP.
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await admin.auth.getUser(token);
  if (!auth?.user) return err("Tenés que iniciar sesión", 401);
  const { data: perfil } = await admin.from("usuarios").select("es_admin").eq("id", auth.user.id).single();
  if (!perfil?.es_admin) return err("Solo el Admin VIP", 403);

  // 2. Datos pedidos.
  let body: { league?: unknown; season?: unknown; round?: unknown };
  try { body = await request.json(); } catch { return err("Pedido inválido"); }
  const league = Number(body.league), season = Number(body.season);
  const round = typeof body.round === "string" ? body.round.trim() : "";
  if (!LIGAS.has(league)) return err("Liga no permitida");
  if (!Number.isInteger(season) || season < 2000 || season > 2100) return err("Temporada inválida");
  if (!round || round.length > 80) return err("Ronda inválida");

  // 3. Caché.
  const clave = `fixtures:${league}:${season}:${round}`;
  const { data: cache } = await admin.from("api_cache").select("respuesta,creado_en").eq("clave", clave).maybeSingle();
  if (cache && Date.now() - Date.parse(cache.creado_en) < CACHE_MS) return json({ ...cache.respuesta, cache: true });

  // 4. API-Football.
  const q = new URLSearchParams({ league: String(league), season: String(season), round });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  let res: Response;
  try {
    res = await fetch(`${BASE}/fixtures?${q}`, {
      headers: { "x-apisports-key": apiKey },
      signal: controller.signal,
    });
  } catch {
    return err("No se pudo conectar con API-Football", 502);
  } finally {
    clearTimeout(timeout);
  }
  if (!res.ok) return err(`Error API: ${res.status}`, 502);
  const data = await res.json();
  // api-sports contesta 200 aunque falle (clave mala, plan sin esa temporada, límite diario): el motivo va en errors.
  const errores = data?.errors && typeof data.errors === "object" ? Object.values(data.errors).filter(Boolean) : [];
  if (errores.length) return err(`API-Football: ${errores.join(" · ")}`, 502);
  const respuesta = { response: Array.isArray(data?.response) ? data.response : [] };

  // Solo se cachean respuestas con partidos, para poder reintentar enseguida si vino vacía.
  if (respuesta.response.length) {
    await admin.from("api_cache").upsert({ clave, respuesta, creado_en: new Date().toISOString() });
  }
  return json({ ...respuesta, cache: false });
});
