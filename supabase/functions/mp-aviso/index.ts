// Recibe los avisos (webhooks) de Mercado Pago y activa o revierte el premium o el grupo Pro (D-038, sql/44).
// Nunca confía en lo que trae el aviso: con el id del pago le pregunta a la API de Mercado Pago el estado, el monto y
// la referencia, y recién ahí llama a aplicar_pago() en la base (idempotente: avisos repetidos no cambian nada).
// Si está el secreto MP_WEBHOOK_SECRET, además verifica la firma (x-signature) del aviso.
// IMPORTANTE: esta función se publica SIN "Verify JWT" (Mercado Pago no manda sesión de Supabase).
// Secretos: MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET (clave secreta de la sección Webhooks del panel de Mercado Pago),
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (del sistema).
import { createClient } from "jsr:@supabase/supabase-js@2";

const ok = (msg = "ok") => new Response(msg, { status: 200 });

// Firma de Mercado Pago: x-signature = "ts=...,v1=<hmac sha256 hex>" sobre "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
async function firmaValida(secreto: string, firma: string, requestId: string, dataId: string): Promise<boolean> {
  const partes = Object.fromEntries(firma.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  if (!partes.ts || !partes.v1) return false;
  let manifiesto = `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`;
  if (requestId) manifiesto += `request-id:${requestId};`;
  manifiesto += `ts:${partes.ts};`;
  const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", clave, new TextEncoder().encode(manifiesto)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex.length !== partes.v1.length) return false;
  let dif = 0;
  for (let i = 0; i < hex.length; i++) dif |= hex.charCodeAt(i) ^ partes.v1.charCodeAt(i);
  return dif === 0;
}

const ESTADOS: Record<string, string> = {
  approved: "aprobado",
  rejected: "rechazado",
  cancelled: "rechazado",
  refunded: "devuelto",
  charged_back: "devuelto",
};

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return new Response("Método no permitido", { status: 405 });
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const mpToken = Deno.env.get("MP_ACCESS_TOKEN");
  if (!url || !serviceKey || !mpToken) return new Response("Falta configurar la función", { status: 500 });

  // 1. Qué pago avisa. Mercado Pago lo manda en la URL (?type=payment&data.id=123) y en el cuerpo.
  const q = new URL(request.url).searchParams;
  // deno-lint-ignore no-explicit-any
  let body: any = {};
  try { body = await request.json(); } catch { /* algunos avisos vienen sin cuerpo */ }
  const tipo = q.get("type") || q.get("topic") || body?.type || body?.topic || "";
  const dataId = String(q.get("data.id") || q.get("id") || body?.data?.id || "");
  if (tipo !== "payment" || !/^\d{1,20}$/.test(dataId)) return ok("ignorado"); // otros avisos: nada que hacer

  // 2. Firma (si está configurada).
  const secreto = Deno.env.get("MP_WEBHOOK_SECRET");
  if (secreto) {
    const valida = await firmaValida(secreto, request.headers.get("x-signature") || "", request.headers.get("x-request-id") || "", dataId);
    if (!valida) return new Response("Firma inválida", { status: 401 });
  }

  // 3. Estado real del pago, preguntado a Mercado Pago.
  let r: Response;
  try {
    r = await fetch(`https://api.mercadopago.com/v1/payments/${dataId}`, { headers: { authorization: `Bearer ${mpToken}` } });
  } catch {
    return new Response("Sin conexión con Mercado Pago", { status: 502 }); // Mercado Pago reintenta
  }
  if (r.status === 404) return ok("pago desconocido");
  const pago = await r.json().catch(() => null);
  if (!r.ok || !pago) return new Response("Mercado Pago no respondió bien", { status: 502 });

  const estado = ESTADOS[pago.status];
  const ref = String(pago.external_reference || "");
  if (!estado || !/^[0-9a-f-]{36}$/.test(ref)) return ok("sin cambios"); // pendiente, en proceso o ajeno

  // 4. Controles: el pago es nuestro, en pesos y por el monto pedido.
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: fila } = await db.from("pagos").select("id,monto,estado").eq("id", ref).maybeSingle();
  if (!fila) return ok("referencia desconocida");
  if (estado === "aprobado" && (pago.currency_id !== "ARS" || Number(pago.transaction_amount) < fila.monto)) {
    console.error("mp-aviso: monto o moneda no coinciden", ref, pago.currency_id, pago.transaction_amount, fila.monto);
    return ok("monto distinto");
  }

  const { data: res, error } = await db.rpc("aplicar_pago", { p_pago: ref, p_mp: dataId, p_estado: estado });
  if (error) {
    console.error("mp-aviso: aplicar_pago", error.message);
    return new Response("Error al aplicar el pago", { status: 500 }); // Mercado Pago reintenta
  }
  console.log("mp-aviso", ref, dataId, pago.status, res);
  return ok(String(res));
});
