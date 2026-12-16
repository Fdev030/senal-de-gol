// Crea un pago en Mercado Pago (Checkout Pro) para el premium de un jugador o un grupo Pro (D-038, sql/44).
// La página manda {tipo: "premium" | "pro_chico" | "pro_mediano", grupo_id?} con la sesión del usuario y recibe {url}
// para abrir el pago de Mercado Pago. El precio lo pone la base (ajustes_cobro), nunca la página.
// Lo que activa el premium o el Pro es la función mp-aviso, cuando Mercado Pago confirma el pago.
// Secretos: MP_ACCESS_TOKEN (de prueba o real, del panel de desarrolladores de Mercado Pago), SUPABASE_URL y
// SUPABASE_SERVICE_ROLE_KEY (del sistema). Opcional: SITIO_URL (por defecto, el origen de la página que pide).
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, x-client-info, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
  "content-type": "application/json; charset=utf-8",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: CORS });
const err = (message: string, status = 400) => json({ error: message }, status);

// Páginas a las que Mercado Pago puede volver después de pagar.
const ORIGENES = [/^https:\/\/(www\.)?xn--sealdegol-m6a\.com\.ar$/, /^https:\/\/senaldegol\.netlify\.app$/, /^https:\/\/senal-de-gol\.pages\.dev$/, /^http:\/\/localhost:\d+$/];
const TOPES: Record<string, number> = { pro_chico: 30, pro_mediano: 100 };
const NOMBRES: Record<string, string> = {
  premium: "Señal de Gol Premium (temporada)",
  pro_chico: "Grupo Pro Chico (hasta 30 jugadores, temporada)",
  pro_mediano: "Grupo Pro Mediano (hasta 100 jugadores, temporada)",
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (request.method !== "POST") return err("Método no permitido", 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const mpToken = Deno.env.get("MP_ACCESS_TOKEN");
  if (!url || !serviceKey) return err("Falta configurar la función", 500);
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });

  // 1. Cobros prendidos y usuario con sesión.
  const { data: aj } = await db.from("ajustes_cobro").select("*").single();
  if (!aj?.cobros_activos) return err("Los pagos todavía no están habilitados", 403);
  if (!mpToken) return err("Falta cargar el secreto MP_ACCESS_TOKEN", 500);
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await db.auth.getUser(token);
  if (!auth?.user) return err("Tenés que iniciar sesión", 401);
  const uid = auth.user.id;

  // 2. Qué compra.
  let body: { tipo?: unknown; grupo_id?: unknown };
  try { body = await request.json(); } catch { return err("Pedido inválido"); }
  const tipo = String(body.tipo || "");
  if (!(tipo in NOMBRES)) return err("Tipo de pago inválido");
  const monto = tipo === "premium" ? aj.precio_premium : tipo === "pro_chico" ? aj.precio_pro_chico : aj.precio_pro_mediano;
  let grupoId: string | null = null;

  if (tipo === "premium") {
    const { data: u } = await db.from("usuarios").select("es_admin").eq("id", uid).single();
    if (u?.es_admin) return err("El Admin VIP no necesita premium");
  } else {
    grupoId = typeof body.grupo_id === "string" ? body.grupo_id : "";
    if (!/^[0-9a-f-]{36}$/.test(grupoId)) return err("Grupo inválido");
    const { data: g } = await db.from("grupos").select("id,nombre,creador_id,plan,pro_hasta,pro_tope").eq("id", grupoId).maybeSingle();
    if (!g) return err("No existe ese grupo", 404);
    const { data: m } = await db.from("grupo_miembros").select("is_admin").eq("grupo_id", grupoId).eq("usuario_id", uid).maybeSingle();
    if (g.creador_id !== uid && !m?.is_admin) return err("Solo el admin del grupo puede pagarlo", 403);
    // Pro sin vencimiento: lo activó el VIP a mano; no hace falta pagar.
    if (g.plan === "pro" && !g.pro_hasta) return err("Este grupo ya es Pro sin vencimiento");
    const { count } = await db.from("grupo_miembros").select("usuario_id", { count: "exact", head: true }).eq("grupo_id", grupoId);
    if ((count || 0) > TOPES[tipo]) return err(`El grupo tiene ${count} jugadores: el plan elegido es para hasta ${TOPES[tipo]}`);
  }

  // 3. Fila del pago (pendiente) y preferencia de Mercado Pago.
  const { data: pago, error: ep } = await db.from("pagos")
    .insert({ usuario_id: uid, tipo, grupo_id: grupoId, monto }).select("id").single();
  if (ep || !pago) return err("No se pudo crear el pago", 500);

  const origen = request.headers.get("origin") || "";
  const sitio = Deno.env.get("SITIO_URL") || (ORIGENES.some((r) => r.test(origen)) ? origen : "https://xn--sealdegol-m6a.com.ar");
  const vuelta = (estado: string) => `${sitio}/?pago=${estado}&ref=${pago.id}`;
  const preferencia = {
    items: [{ id: tipo, title: NOMBRES[tipo], quantity: 1, unit_price: monto, currency_id: "ARS" }],
    external_reference: pago.id,
    notification_url: `${url}/functions/v1/mp-aviso`,
    back_urls: { success: vuelta("ok"), pending: vuelta("pendiente"), failure: vuelta("error") },
    auto_return: "approved",
    statement_descriptor: "SENALDEGOL",
    payment_methods: { installments: 1 },
  };
  let r: Response;
  try {
    r = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { authorization: `Bearer ${mpToken}`, "content-type": "application/json", "x-idempotency-key": pago.id },
      body: JSON.stringify(preferencia),
    });
  } catch {
    return err("No se pudo conectar con Mercado Pago", 502);
  }
  const data = await r.json().catch(() => null);
  if (!r.ok || !data?.init_point) {
    console.error("pagos: preferencia", r.status, JSON.stringify(data)?.slice(0, 300));
    await db.from("pagos").update({ estado: "rechazado", actualizado_en: new Date().toISOString() }).eq("id", pago.id);
    return err("Mercado Pago no aceptó el pago. Probá de nuevo más tarde.", 502);
  }
  await db.from("pagos").update({ mp_preferencia: data.id }).eq("id", pago.id);
  return json({ url: data.init_point, pago: pago.id });
});
