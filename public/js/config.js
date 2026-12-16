// Señal de Gol — Credenciales públicas, cliente de Supabase y atajos de React.

// ══════════════════════════════════════
// CREDENCIALES
// ══════════════════════════════════════
export {ES_PRUEBAS,SUPA_URL,SUPA_KEY} from './credenciales.js';
import {ES_PRUEBAS,SUPA_URL,SUPA_KEY} from './credenciales.js';
if(ES_PRUEBAS)addEventListener('DOMContentLoaded',()=>{const b=document.createElement('div');b.textContent='BASE DE PRUEBAS';b.style.cssText='position:fixed;bottom:6px;left:6px;z-index:99999;background:#f59e0b;color:#000;font:700 11px sans-serif;padding:3px 8px;border-radius:4px;pointer-events:none';document.body.appendChild(b);});

// Dominio propio (D-055): es con ñ y el navegador lo da en punycode (xn--sealdegol-m6a.com.ar). Para los links que se
// comparten se usa la forma con ñ, que es la que la gente reconoce; los navegadores la abren igual.
export const DOMINIO = 'señaldegol.com.ar';
export const SITIO = location.hostname==='xn--sealdegol-m6a.com.ar'||location.hostname==='www.xn--sealdegol-m6a.com.ar'?'https://'+DOMINIO:location.origin;

export const AUTO_LIMIT  = 3;
// Fase 1 de ingresos (D-035): link de Señal de Gol en cafecito.app. Vacío = el botón y el mensaje no se muestran.
export const CAFECITO_URL = 'https://cafecito.app/senaldegol';
// Ingreso con Google (D-045): prendido el 2026-12-12, con Google Cloud y Supabase configurados en las dos bases.
export const GOOGLE_LOGIN = true;
// Clave pública de los avisos push (la privada es secreto de la función avisos-push). Misma en pruebas y producción.
export const VAPID_PUBLIC = 'BKOyTYwRj6qd8735fgqM4YJK4ikno5ZCYMdfOqc3Aq8LS-imMmL54Mz4RPDLTpFyq4tspoAQpxlMekxWaqUq5qk';

export const db=supabase.createClient(SUPA_URL,SUPA_KEY);
export const {useState,useEffect,useRef}=React;
export const h=React.createElement;
