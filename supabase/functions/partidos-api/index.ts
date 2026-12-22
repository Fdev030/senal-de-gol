// Proxy de APIs de partidos para Señal de Gol.
// - Fuentes: football-data.org (ligas europeas grandes y Mundial; gratis) y API-Football (api-sports.io).
// - Las claves viven como secretos (FOOTBALLDATA_KEY, APISPORTS_KEY), nunca en la página.
// - Solo el Admin VIP puede usarla (la página manda la sesión del usuario en Authorization).
// - Cachea cada respuesta 10 minutos en public.api_cache para ahorrar cuota.
// - Devuelve los partidos ya en el formato de la tabla partidos.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, x-client-info, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
  "content-type": "application/json; charset=utf-8",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: CORS });
const err = (message: string, status = 400) => json({ error: message }, status);

type Partido = {
  equipo_local: string;
  equipo_visitante: string;
  posicion: number;
  api_fixture_id: number;
  goles_local: number | null;
  goles_visitante: number | null;
  horario: string | null;
};
type Resultado = { partidos: Partido[] } | { error: string };

const CACHE_MS = 10 * 60 * 1000;
const LIGAS_APISPORTS = new Set([1, 9, 11, 13, 112, 130, 131]); // las de LEAGUE_MAP en la página
const COMPETICIONES_FD = new Set(["PL", "PD", "SA", "BL1", "FL1", "CL", "WC"]);

async function pedir(url: string, headers: Record<string, string>): Promise<Response | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    return await fetch(url, { headers, signal: controller.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// Nombres de football-data.org que chocan con otro equipo de TEAM_ASSETS (public/js/equipos.js): se cambian al
// guardar para que salga el escudo correcto. "Liverpool" a secas es el de Uruguay (Libertadores, por API-Football).
const RENOMBRAR_FD: Record<string, string> = { "Liverpool": "Liverpool FC" };
// deno-lint-ignore no-explicit-any
const nombreFd = (t: any) => {
  const n = t?.shortName || t?.name || "A definir";
  return RENOMBRAR_FD[n] || n;
};

// football-data.org. ronda: número de fecha ("5") o etapa de copa ("LAST_16", "QUARTER_FINALS", ...).
async function footballData(key: string, comp: string, season: number, ronda: string): Promise<Resultado> {
  const q = new URLSearchParams({ season: String(season) });
  if (/^\d{1,2}$/.test(ronda)) q.set("matchday", ronda);
  else q.set("stage", ronda.toUpperCase());
  const res = await pedir(`https://api.football-data.org/v4/competitions/${comp}/matches?${q}`, { "X-Auth-Token": key });
  if (!res) return { error: "No se pudo conectar con football-data.org" };
  const data = await res.json().catch(() => null);
  if (!res.ok) return { error: `football-data.org: ${data?.message || res.status}` };
  // deno-lint-ignore no-explicit-any
  const partidos = (data?.matches || []).map((m: any, i: number): Partido => {
    const terminado = m.status === "FINISHED";
    return {
      equipo_local: nombreFd(m.homeTeam),
      equipo_visitante: nombreFd(m.awayTeam),
      posicion: i,
      api_fixture_id: m.id,
      goles_local: terminado ? m.score?.fullTime?.home ?? null : null,
      goles_visitante: terminado ? m.score?.fullTime?.away ?? null : null,
      horario: m.utcDate || null,
    };
  });
  return { partidos };
}

// API-Football. ronda con el formato de la API ("Regular Season - 1", "Group Stage - 1", ...).
async function apiSports(key: string, league: number, season: number, ronda: string): Promise<Resultado> {
  const q = new URLSearchParams({ league: String(league), season: String(season), round: ronda });
  const res = await pedir(`https://v3.football.api-sports.io/fixtures?${q}`, { "x-apisports-key": key });
  if (!res) return { error: "No se pudo conectar con API-Football" };
  if (!res.ok) return { error: `API-Football: ${res.status}` };
  const data = await res.json().catch(() => null);
  // api-sports contesta 200 aunque falle (clave mala, plan sin esa temporada, límite diario): el motivo va en errors.
  const errores = data?.errors && typeof data.errors === "object" ? Object.values(data.errors).filter(Boolean) : [];
  if (errores.length) return { error: `API-Football: ${errores.join(" · ")}` };
  // deno-lint-ignore no-explicit-any
  const partidos = (data?.response || []).map((f: any, i: number): Partido => ({
    equipo_local: f.teams.home.name,
    equipo_visitante: f.teams.away.name,
    posicion: i,
    api_fixture_id: f.fixture.id,
    goles_local: f.goals.home,
    goles_visitante: f.goals.away,
    horario: f.fixture.date || null,
  }));
  return { partidos };
}

// Estado de las fuentes (D-058): lo pide el panel del VIP y, una vez por día, GitHub Actions (que manda un mail a Franco
// si algo falla). No devuelve datos de partidos ni gasta cuota: /status de API-Football no cuenta para el límite diario,
// football-data.org se consulta con un pedido chico y ESPN con el marcador de la Liga. Queda 10 minutos en caché.
type Fuente = { nombre: string; ok: boolean; detalle: string };
async function estadoFuentes(fdKey?: string, asKey?: string): Promise<Fuente[]> {
  const fd = async (): Promise<Fuente> => {
    const nombre = "football-data.org";
    if (!fdKey) return { nombre, ok: false, detalle: "Falta el secreto FOOTBALLDATA_KEY" };
    const res = await pedir("https://api.football-data.org/v4/competitions/PL", { "X-Auth-Token": fdKey });
    if (!res) return { nombre, ok: false, detalle: "No contesta" };
    const data = await res.json().catch(() => null);
    return res.ok ? { nombre, ok: true, detalle: "Anda" } : { nombre, ok: false, detalle: `${res.status}: ${data?.message || "error"}` };
  };
  const as = async (): Promise<Fuente> => {
    const nombre = "API-Football";
    // Sin clave a propósito (D-015: el plan gratis no alcanza; esos torneos se cargan a mano): no cuenta como falla.
    if (!asKey) return { nombre, ok: true, detalle: "Sin configurar (sus torneos se cargan a mano)" };
    const res = await pedir("https://v3.football.api-sports.io/status", { "x-apisports-key": asKey });
    if (!res) return { nombre, ok: false, detalle: "No contesta" };
    const data = await res.json().catch(() => null);
    const errores = data?.errors && typeof data.errors === "object" ? Object.values(data.errors).filter(Boolean) : [];
    if (!res.ok || errores.length) return { nombre, ok: false, detalle: errores.join(" · ") || String(res.status) };
    const r = data?.response?.requests, sub = data?.response?.subscription;
    if (sub && sub.active === false) return { nombre, ok: false, detalle: "La suscripción está inactiva" };
    if (r?.limit_day && r.current >= r.limit_day) return { nombre, ok: false, detalle: `Límite del día agotado (${r.current}/${r.limit_day})` };
    return { nombre, ok: true, detalle: r?.limit_day ? `Anda (${r.current}/${r.limit_day} pedidos hoy)` : "Anda" };
  };
  const espn = async (): Promise<Fuente> => {
    const nombre = "ESPN (En vivo)";
    // ESPN contesta 403 al agente de Deno: se manda uno de navegador.
    const res = await pedir("https://site.api.espn.com/apis/site/v2/sports/soccer/arg.1/scoreboard", { "user-agent": "Mozilla/5.0 (compatible; SenalDeGol/1.0)" });
    if (!res) return { nombre, ok: false, detalle: "No contesta" };
    const data = await res.json().catch(() => null);
    if (!res.ok) return { nombre, ok: false, detalle: String(res.status) };
    if (!Array.isArray(data?.events)) return { nombre, ok: false, detalle: "Cambió el formato de la respuesta" };
    return { nombre, ok: true, detalle: "Anda" };
  };
  return await Promise.all([fd(), as(), espn()]);
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (request.method !== "POST") return err("Método no permitido", 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return err("Falta configurar la función", 500);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  let body: { accion?: unknown; fuente?: unknown; liga?: unknown; season?: unknown; round?: unknown };
  try { body = await request.json(); } catch { return err("Pedido inválido"); }

  // 0. Estado de las fuentes: abierto (solo dice si andan), con caché para que no se pueda usar para gastar cuota.
  if (body.accion === "estado") {
    const { data: c } = await admin.from("api_cache").select("respuesta,creado_en").eq("clave", "estado").maybeSingle();
    if (c && Date.now() - Date.parse(c.creado_en) < CACHE_MS) return json({ ...c.respuesta, cache: true });
    const fuentes = await estadoFuentes(Deno.env.get("FOOTBALLDATA_KEY"), Deno.env.get("APISPORTS_KEY"));
    const respuesta = { fuentes, ok: fuentes.every((f) => f.ok), revisado: new Date().toISOString() };
    await admin.from("api_cache").upsert({ clave: "estado", respuesta, creado_en: respuesta.revisado });
    return json({ ...respuesta, cache: false });
  }

  // 1. Solo el VIP.
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await admin.auth.getUser(token);
  if (!auth?.user) return err("Tenés que iniciar sesión", 401);
  const { data: perfil } = await admin.from("usuarios").select("es_admin").eq("id", auth.user.id).single();
  if (!perfil?.es_admin) return err("Solo el Admin VIP", 403);

  // 2. Datos pedidos.
  const fuente = body.fuente === "fd" ? "fd" : "apisports";
  const season = Number(body.season);
  const ronda = typeof body.round === "string" ? body.round.trim() : "";
  if (!Number.isInteger(season) || season < 2000 || season > 2100) return err("Temporada inválida");
  if (!ronda || ronda.length > 80) return err("Ronda inválida");
  if (fuente === "fd" && !/^(\d{1,2}|[A-Za-z_]{3,30})$/.test(ronda)) return err("Ronda inválida: número de fecha o etapa");
  const liga = String(body.liga ?? "");
  if (fuente === "fd" ? !COMPETICIONES_FD.has(liga) : !LIGAS_APISPORTS.has(Number(liga))) return err("Liga no permitida");

  const keyName = fuente === "fd" ? "FOOTBALLDATA_KEY" : "APISPORTS_KEY";
  const apiKey = Deno.env.get(keyName);
  if (!apiKey) return err(`Falta cargar el secreto ${keyName}`, 500);

  // 3. Caché.
  const clave = `${fuente}:${liga}:${season}:${ronda}`;
  const { data: cache } = await admin.from("api_cache").select("respuesta,creado_en").eq("clave", clave).maybeSingle();
  if (cache && Date.now() - Date.parse(cache.creado_en) < CACHE_MS) return json({ ...cache.respuesta, cache: true });

  // 4. API.
  const r = fuente === "fd"
    ? await footballData(apiKey, liga, season, ronda)
    : await apiSports(apiKey, Number(liga), season, ronda);
  if ("error" in r) return err(r.error, 502);

  // Solo se cachean respuestas con partidos, para poder reintentar enseguida si vino vacía.
  if (r.partidos.length) {
    await admin.from("api_cache").upsert({ clave, respuesta: r, creado_en: new Date().toISOString() });
  }
  return json({ ...r, cache: false });
});
