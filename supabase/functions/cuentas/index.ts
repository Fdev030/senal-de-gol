import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, x-client-info, content-type", "access-control-allow-methods": "POST, OPTIONS", "content-type": "application/json; charset=utf-8" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: CORS });
const EMAIL_DOMAIN = "cuentas.senaldegol.netlify.app";
const SALT = "prode_salt_2025";
const VIP_ID = "00000000-0000-0000-0000-000000000001";
// Primera letra en mayúscula y sin espacios de más (D-042).
const norm = (s: string) => { const t = s.trim().replace(/\s+/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); };
const internalEmail = (id: string) => `${id}@${EMAIL_DOMAIN}`;
async function sha256(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}
function constantTimeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}
// Sitios a los que puede apuntar el link de recuperación. El dominio propio va en punycode (así lo manda el navegador).
const SITIOS = ["https://xn--sealdegol-m6a.com.ar", "https://www.xn--sealdegol-m6a.com.ar", "https://senaldegol.netlify.app", "https://senal-de-gol.pages.dev"];
const SITIO_DEFECTO = "https://xn--sealdegol-m6a.com.ar";
function validUrlBase(value: unknown) {
  if (typeof value !== "string") return SITIO_DEFECTO;
  try {
    const u = new URL(value);
    if (SITIOS.includes(u.origin) && (u.pathname === "/" || u.pathname === "")) return u.origin;
    if (["http:"].includes(u.protocol) && /^(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3})$/.test(u.hostname) && u.port && (u.pathname === "/" || u.pathname === "")) return u.origin;
  } catch { /* fallback */ }
  return SITIO_DEFECTO;
}
const err = (message: string, status = 400) => json({ error: message }, status);
// Captcha del registro (Cloudflare Turnstile, D-066): frena la creación de cuentas en masa. Sin el secreto
// TURNSTILE_SECRET no se pide (así subir la función antes de configurarlo no rompe el registro).
async function captchaValido(token: unknown, ip: string | null): Promise<boolean> {
  const secreto = Deno.env.get("TURNSTILE_SECRET");
  if (!secreto) return true;
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const datos = new FormData();
  datos.append("secret", secreto);
  datos.append("response", token);
  if (ip) datos.append("remoteip", ip);
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: datos });
    const v = await r.json() as { success?: boolean; "error-codes"?: string[] };
    if (!v.success) console.warn("cuentas: captcha rechazado", v["error-codes"]);
    return v.success === true;
  } catch (e) {
    console.error("cuentas: no se pudo verificar el captcha", e);
    return false;
  }
}
Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (request.method !== "POST") return err("Método no permitido.", 405);
  let b: Record<string, unknown>;
  try { b = await request.json(); } catch { return err("Solicitud inválida."); }
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) { console.error("cuentas: faltan secretos de Supabase"); return err("Servicio no disponible.", 500); }
  const supabase = createClient(url, key);
  const authAdmin = supabase.auth.admin;
  const createAuth = async (id: string, password: string) => authAdmin.createUser({ id, email: internalEmail(id), password, email_confirm: true });
  // Cliente aparte para verificar una contraseña: así el cliente de servicio no cambia de sesión.
  const claveCorrecta = async (email: string, password: string) => {
    const verif = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    return !(await verif.auth.signInWithPassword({ email, password })).error;
  };
  try {
    if (b.accion === "login") {
      const usuario = typeof b.usuario === "string" ? b.usuario.trim() : "";
      const password = typeof b.password === "string" ? b.password : "";
      if (!usuario || !password) return err("Completá usuario y contraseña.");
      let row = (await supabase.from("usuarios").select("id,nombre,email").eq("nombre", usuario).maybeSingle()).data;
      if (!row) row = (await supabase.from("usuarios").select("id,nombre,email").eq("nombre", norm(usuario)).maybeSingle()).data;
      if (!row && usuario.includes("@")) row = (await supabase.from("usuarios").select("id,nombre,email").eq("email", usuario.toLowerCase()).maybeSingle()).data;
      // "juanp" entra aunque se haya registrado como "JuanP" (la base no deja dos nombres que solo cambien en eso, D-042).
      if (!row) {
        const patron = usuario.replace(/\s+/g, " ").replace(/[\\%_]/g, "\\$&");
        const parecidos = (await supabase.from("usuarios").select("id,nombre,email").ilike("nombre", patron).limit(2)).data || [];
        if (parecidos.length === 1) row = parecidos[0];
      }
      if (!row) return err("Usuario o email no encontrado.", 404);
      const existing = await authAdmin.getUserById(row.id);
      // El mail de acceso es el interno, salvo en cuentas creadas con Google que después se pusieron contraseña (D-045).
      const provs = (existing.data?.user?.app_metadata?.providers as string[] | undefined) || ["email"];
      if (existing.data?.user && !provs.includes("email")) return err("Esta cuenta entra con Google: tocá «Continuar con Google».");
      if (existing.data?.user) {
        const acceso = existing.data.user.email || internalEmail(row.id);
        // Ese mail es el real de la persona: solo se devuelve si la contraseña es correcta (D-063). El interno no dice nada.
        if (acceso !== internalEmail(row.id) && !(await claveCorrecta(acceso, password))) return err("Usuario o contraseña incorrectos.");
        return json({ email_interno: acceso });
      }
      // Contraseña del sistema viejo: está en `claves_viejas`, que solo se lee con service role.
      const vieja = (await supabase.from("claves_viejas").select("password_hash").eq("usuario_id", row.id).maybeSingle()).data;
      if (!vieja?.password_hash) return err("Esta cuenta no tiene contraseña. Usá «¿Olvidaste tu contraseña?» o pedile ayuda al administrador.");
      if (!constantTimeEqual(await sha256(password + SALT), vieja.password_hash)) return err("Contraseña incorrecta.");
      if (password.length < 6) {
        const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, "0")).join("");
        const { error } = await supabase.from("recuperaciones").insert({ usuario_id: row.id, token_hash: await sha256(token), expira: new Date(Date.now() + 3600000).toISOString() });
        if (error) throw error;
        return json({ clave_corta: true, token });
      }
      const { error } = await createAuth(row.id, password); if (error) throw error;
      const { error: deleteError } = await supabase.from("claves_viejas").delete().eq("usuario_id", row.id); if (deleteError) throw deleteError;
      return json({ email_interno: internalEmail(row.id) });
    }
    if (b.accion === "registro") {
      const nombre = typeof b.nombre === "string" ? b.nombre.trim() : "", real = typeof b.nombre_real === "string" ? b.nombre_real.trim() : "", email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "", password = typeof b.password === "string" ? b.password : "";
      if (nombre.length < 2) return err("El usuario debe tener al menos 2 caracteres.");
      if (real.split(/\s+/).filter(Boolean).length < 2) return err("Ingresá tu nombre Y apellido real (ej: Juan García).");
      if (nombre.length > 40 || real.length > 60) return err("El usuario puede tener hasta 40 caracteres y el nombre real hasta 60.");
      if (email.length > 254 || !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(email)) return err("Ingresá un email válido.");
      if (password.length < 6) return err("La contraseña debe tener al menos 6 caracteres.");
      const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || null;
      if (!(await captchaValido(b.captcha, ip))) return err("No pudimos comprobar que no seas un robot. Volvé a intentarlo.", 403);
      const n = norm(nombre);
      // Repetido aunque cambien mayúsculas, tildes o espacios (D-042, sql/48).
      const { data: libre, error: libreError } = await supabase.rpc("nombre_disponible", { p_nombre: n }); if (libreError) throw libreError;
      if (!libre) return err("Ese nombre de usuario ya existe (o uno casi igual). Elegí otro.");
      const { data: duplicateEmail } = await supabase.from("usuarios").select("id").eq("email", email).maybeSingle(); if (duplicateEmail) return err("Ese email ya está registrado.");
      const { data: row, error } = await supabase.from("usuarios").insert({ nombre: n, nombre_real: real, email }).select("id").single();
      if (error?.code === "23505" && /nombre/.test(error.message)) return err("Ese nombre de usuario ya existe (o uno casi igual). Elegí otro.");
      if (error?.code === "P0001") return err(error.message); // nombre reservado o con letras raras (sql/61)
      if (error || !row) throw error;
      const created = await createAuth(row.id, password);
      if (created.error) { await supabase.from("usuarios").delete().eq("id", row.id); throw created.error; }
      return json({ id: row.id, email_interno: internalEmail(row.id) });
    }
    if (b.accion === "recuperar") {
      const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
      const { data: row } = await supabase.from("usuarios").select("id,nombre,nombre_real,email").eq("email", email).maybeSingle();
      if (!row) return err("No hay ninguna cuenta con ese email.", 404);
      const dueño = (await authAdmin.getUserById(row.id)).data?.user;
      if (dueño && !((dueño.app_metadata?.providers as string[] | undefined) || ["email"]).includes("email")) return err("Esa cuenta no tiene contraseña: entra con Google («Continuar con Google»).");
      // Hasta 3 mails por hora por cuenta: que nadie le llene la casilla a otro ni gaste el cupo de mails (D-063).
      const { count } = await supabase.from("recuperaciones").select("id", { count: "exact", head: true }).eq("usuario_id", row.id).gt("expira", new Date().toISOString());
      if ((count || 0) >= 3) return err("Ya te mandamos varios mails en la última hora. Buscalo también en correo no deseado o probá más tarde.", 429);
      const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, "0")).join("");
      const { error } = await supabase.from("recuperaciones").insert({ usuario_id: row.id, token_hash: await sha256(token), expira: new Date(Date.now() + 3600000).toISOString() }); if (error) throw error;
      const serviceId = Deno.env.get("EMAILJS_SERVICE_ID"), templateId = Deno.env.get("EMAILJS_TEMPLATE_RECUPERO"), publicKey = Deno.env.get("EMAILJS_PUBLIC_KEY"), privateKey = Deno.env.get("EMAILJS_PRIVATE_KEY");
      if (!serviceId || !templateId || !publicKey || !privateKey) throw new Error("Faltan secretos de EmailJS");
      const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ service_id: serviceId, template_id: templateId, user_id: publicKey, accessToken: privateKey, template_params: { to_email: row.email, to_name: row.nombre_real || row.nombre, reset_token: token, reset_link: `${validUrlBase(b.url_base)}?reset=${token}` } }) });
      if (!response.ok) throw new Error(`EmailJS HTTP ${response.status}`);
      return json({ ok: true });
    }
    if (b.accion === "restablecer") {
      const token = typeof b.token === "string" ? b.token : "", password = typeof b.password === "string" ? b.password : "";
      if (!token || password.length < 6) return err("La contraseña debe tener al menos 6 caracteres.");
      const { data: reset } = await supabase.from("recuperaciones").select("id,usuario_id").eq("token_hash", await sha256(token)).gt("expira", new Date().toISOString()).maybeSingle();
      if (!reset) return err("El enlace venció o ya fue usado. Pedí uno nuevo.");
      const existing = await authAdmin.getUserById(reset.usuario_id);
      const result = existing.data?.user ? await authAdmin.updateUserById(reset.usuario_id, { password }) : await createAuth(reset.usuario_id, password);
      if (result.error) throw result.error;
      const { error } = await supabase.from("usuarios").update({ debe_cambiar_clave: false }).eq("id", reset.usuario_id); if (error) throw error;
      await supabase.from("claves_viejas").delete().eq("usuario_id", reset.usuario_id);
      await supabase.from("recuperaciones").delete().eq("usuario_id", reset.usuario_id);
      const acceso = (await authAdmin.getUserById(reset.usuario_id)).data?.user?.email || internalEmail(reset.usuario_id);
      return json({ email_interno: acceso });
    }
    // Borrar la cuenta propia (Ley 25.326, derecho de supresión). Pide la contraseña. Los pronósticos quedan anónimos
    // para no cambiar las tablas de los demás; se borran los datos personales, los mensajes del chat y el acceso.
    if (b.accion === "borrar_cuenta") {
      const jwt = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: who } = await supabase.auth.getUser(jwt);
      const id = who?.user?.id;
      if (!id) return err("Tenés que iniciar sesión.", 401);
      const password = typeof b.password === "string" ? b.password : "";
      const { data: row } = await supabase.from("usuarios").select("id,es_admin").eq("id", id).single();
      if (!row) return err("Cuenta no encontrada.", 404);
      if (row.es_admin) return err("La cuenta del Admin VIP no se puede borrar desde acá.", 403);
      // Cuentas solo con Google (D-045): no tienen contraseña; alcanza con la sesión (y el BORRAR de la página).
      const conClave = ((who.user.app_metadata?.providers as string[] | undefined) || ["email"]).includes("email");
      if (conClave) {
        if (!(await claveCorrecta(who.user.email || internalEmail(id), password))) return err("La contraseña no es correcta.", 403);
      }

      // Grupos que creó: si quedan miembros, el más antiguo pasa a ser admin; si no queda nadie, se borra el grupo.
      const { data: suyos } = await supabase.from("grupos").select("id").eq("creador_id", id);
      for (const g of suyos || []) {
        const { data: otros } = await supabase.from("grupo_miembros").select("usuario_id,is_admin,joined_at")
          .eq("grupo_id", g.id).neq("usuario_id", id).order("joined_at");
        if (!otros?.length) { await supabase.from("grupos").delete().eq("id", g.id); continue; }
        const nuevo = otros.find((m: { is_admin: boolean }) => m.is_admin) || otros[0];
        if (!nuevo.is_admin) await supabase.from("grupo_miembros").update({ is_admin: true }).eq("grupo_id", g.id).eq("usuario_id", nuevo.usuario_id);
        await supabase.from("grupos").update({ creador_id: nuevo.usuario_id }).eq("id", g.id); // D-061
      }
      for (const t of ["grupo_miembros", "push_suscripciones", "comentario_reacciones", "comentarios", "chat_lecturas", "recuperaciones", "claves_viejas"]) {
        const { error } = await supabase.from(t).delete().eq("usuario_id", id);
        if (error && !/does not exist/.test(error.message)) throw error;
      }
      const { error: anon } = await supabase.from("usuarios").update({
        nombre: `eliminado-${id.slice(0, 8)}`, nombre_real: "", email: "", equipo_favorito: null, chat_silenciado: true, estado: "",
      }).eq("id", id);
      if (anon) throw anon;
      const { error: delAuth } = await authAdmin.deleteUser(id);
      if (delAuth) throw delAuth;
      return json({ ok: true });
    }
    // Entró con Google pero no terminó de crear el perfil (o su mail ya era de otra cuenta): se borra ese acceso
    // suelto para que no quede un usuario de Auth sin fila en usuarios (D-045).
    if (b.accion === "descartar_oauth") {
      const jwt = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: who } = await supabase.auth.getUser(jwt);
      const id = who?.user?.id;
      if (!id) return err("Tenés que iniciar sesión.", 401);
      const providers = (who.user.app_metadata?.providers as string[] | undefined) || ["email"];
      if (providers.includes("email")) return err("Acción no válida.");
      const { data: row } = await supabase.from("usuarios").select("id").eq("id", id).maybeSingle();
      if (row) return err("Acción no válida.");
      const { error } = await authAdmin.deleteUser(id); if (error) throw error;
      return json({ ok: true });
    }
    return err("Acción no válida.");
  } catch (e) {
    console.error("cuentas error", e);
    return err("No se pudo completar la operación. Intentá de nuevo o contactá al administrador.", 500);
  }
});
