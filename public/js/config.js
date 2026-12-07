// Señal de Gol — Credenciales públicas, cliente de Supabase y atajos de React.

// ══════════════════════════════════════
// CREDENCIALES
// ══════════════════════════════════════
// En la compu (localhost o la red de casa) se usa la base de pruebas; en Netlify, la de producción.
export const ES_PRUEBAS = location.protocol==='file:' || /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/.test(location.hostname);
export const SUPA_URL  = ES_PRUEBAS ? "https://ptdovhnxremcssitgchk.supabase.co" : "https://fimnnijbommaskdgulbg.supabase.co";
export const SUPA_KEY  = ES_PRUEBAS ? "sb_publishable_e0SV9gOcDvLbVTzTEJNdpg_NKaI9JZ-" : "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpbW5uaWpib21tYXNrZGd1bGJnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4NTYwMjIsImV4cCI6MjA5MDQzMjAyMn0.4vHQ3st2g-ddSrD3IcgfcieakFY2LTdX8CwQgpZwBB8";
if(ES_PRUEBAS)addEventListener('DOMContentLoaded',()=>{const b=document.createElement('div');b.textContent='BASE DE PRUEBAS';b.style.cssText='position:fixed;bottom:6px;left:6px;z-index:99999;background:#f59e0b;color:#000;font:700 11px sans-serif;padding:3px 8px;border-radius:4px;pointer-events:none';document.body.appendChild(b);});

export const AUTO_LIMIT  = 3;
// Fase 1 de ingresos (D-035): link de Señal de Gol en cafecito.app. Vacío = el botón y el mensaje no se muestran.
export const CAFECITO_URL = 'https://cafecito.app/senaldegol';
// Clave pública de los avisos push (la privada es secreto de la función avisos-push). Misma en pruebas y producción.
export const VAPID_PUBLIC = 'BKOyTYwRj6qd8735fgqM4YJK4ikno5ZCYMdfOqc3Aq8LS-imMmL54Mz4RPDLTpFyq4tspoAQpxlMekxWaqUq5qk';

export const db=supabase.createClient(SUPA_URL,SUPA_KEY);
export const {useState,useEffect,useRef}=React;
export const h=React.createElement;
