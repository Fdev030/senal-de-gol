// Señal de Gol — Credenciales públicas (sin dependencias: las usan la app y las páginas sueltas como empresas.html).
// En la compu (localhost o la red de casa) se usa la base de pruebas; en Netlify, la de producción.
export const ES_PRUEBAS = location.protocol==='file:' || /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/.test(location.hostname);
export const SUPA_URL  = ES_PRUEBAS ? "https://ptdovhnxremcssitgchk.supabase.co" : "https://fimnnijbommaskdgulbg.supabase.co";
export const SUPA_KEY  = ES_PRUEBAS ? "sb_publishable_e0SV9gOcDvLbVTzTEJNdpg_NKaI9JZ-" : "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpbW5uaWpib21tYXNrZGd1bGJnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4NTYwMjIsImV4cCI6MjA5MDQzMjAyMn0.4vHQ3st2g-ddSrD3IcgfcieakFY2LTdX8CwQgpZwBB8";
// Captcha del registro (Cloudflare Turnstile, D-066). En pruebas, la clave de prueba de Cloudflare (siempre pasa).
// Vacía = no se muestra el captcha.
export const TURNSTILE_KEY = ES_PRUEBAS ? "1x00000000000000000000AA" : "0x4AAAAAAG2uEkGgp5iQEtVE";
