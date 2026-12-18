// Señal de Gol — Funciones puras: puntos, randoms por tabla, formatos de fecha, etc.
import {ES_PRUEBAS,SUPA_URL,SUPA_KEY,AUTO_LIMIT,db,useState,useEffect,useRef,h} from './config.js';
import {TEAM_ASSETS,shieldUrl,LEAGUE_MAP,ROUND_HINTS,EQUIPOS_ARG,teamNameFromKey,teamLabel} from './equipos.js';

export const rnd=()=>Math.floor(Math.random()*5);

// Fechas aleatorias que NO suman en una tabla (grupoId null = general). Cada tabla permite AUTO_LIMIT randoms por
// usuario y torneo; cada renovación de esa tabla empieza una cuenta nueva. Devuelve claves "usuario|torneo|fecha".
export function randomsSinPuntos(autos,renov,grupoId){
  const sin=new Set(),porClave={},ren={},t=x=>Date.parse(x);
  (autos||[]).forEach(a=>{const k=a.usuario_id+'|'+a.torneo_clave;(porClave[k]=porClave[k]||[]).push(a);});
  (renov||[]).filter(r=>(r.grupo_id||null)===(grupoId||null)).forEach(r=>{const k=r.usuario_id+'|'+r.torneo_clave;(ren[k]=ren[k]||[]).push(t(r.creado_en));});
  Object.entries(porClave).forEach(([k,lista])=>{
    lista.sort((a,b)=>(t(a.creado_en)-t(b.creado_en))||(a.fecha_numero-b.fecha_numero));
    const rs=(ren[k]||[]).sort((a,b)=>a-b);
    let seg=-1,cuenta=0;
    lista.forEach(a=>{
      let n=0;while(n<rs.length&&rs[n]<t(a.creado_en))n++; // renovaciones anteriores a este random
      if(n!==seg){seg=n;cuenta=0;}
      if(++cuenta>AUTO_LIMIT)sin.add(k+'|'+a.fecha_numero);
    });
  });
  return sin;
}
export function calcPts(pred,partido){
  if(!pred||pred.es_blanco||partido.goles_local==null)return null;
  const rl=partido.goles_local,rv=partido.goles_visitante,pl=pred.goles_local,pv=pred.goles_visitante;
  const rW=rl>rv?'L':rv>rl?'V':'E',pW=pl>pv?'L':pv>pl?'V':'E';
  if(rW!==pW)return 0;
  if(pl===rl&&pv===rv)return((rl+rv)>=4)?4:2;
  return 1;
}
// Trae todas las filas de un pedido, de a 1000 (el tope de Supabase). "armar" devuelve el pedido nuevo cada vez.
// Supabase corta cada respuesta en 1000 filas: pide de a 1000, en un orden fijo, hasta traer todo. Sirve también para
// las funciones de la base (db.rpc), con su propia columna para ordenar (por ejemplo usuario_id).
export async function todasLasFilas(armar,orden='id'){
  let filas=[];
  for(let d=0;d<500000;d+=1000){
    const {data,error}=await armar().order(orden).range(d,d+999);
    if(error)return {filas,error};
    filas=filas.concat(data||[]);
    if(!data||data.length<1000)break;
  }
  return {filas,error:null};
}
// Lo mismo, con la forma de respuesta de Supabase ({data,error}) para no cambiar a quien la usa.
export async function todas(armar,orden='id'){const {filas,error}=await todasLasFilas(armar,orden);return {data:filas,error};}
export function fmtClock(ms){const h=Math.floor(ms/3600000),m=Math.floor((ms%3600000)/60000),s=Math.floor((ms%60000)/1000),p=n=>String(n).padStart(2,'0');return h>0?`${h}:${p(m)}:${p(s)}`:`${p(m)}:${p(s)}`;}
export function ordinalPuesto(n){
  const medals={1:'🥇',2:'🥈',3:'🥉'};
  return medals[n]||`${n}°`;
}
export function fmtDate(iso){if(!iso)return'';return new Date(iso).toLocaleString('es-AR',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false});}
export function fmtTime(iso){if(!iso)return'';return new Date(iso).toLocaleString('es-AR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false});}
export function dtLocal(iso){if(!iso)return'';const d=new Date(iso),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;}
export function pCls(pts){return pts===4?'p4':pts===2?'p2':pts===1?'p1':pts===0?'p0':'';}
export function genCode(){return Math.random().toString(36).substring(2,8).toUpperCase();}
// Primero se neutraliza el HTML: el texto nunca puede meter etiquetas ni código en la página (D-063).
export function renderMd(md){if(!md)return'';return md.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/^# (.+)$/gm,'<h1>$1</h1>').replace(/^## (.+)$/gm,'<h2>$1</h2>').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>').replace(/^[\d]+\. (.+)$/gm,'<li>$1</li>').replace(/^- (.+)$/gm,'<li>$1</li>').replace(/(<li>.*?<\/li>\n?)+/gs,s=>`<ul>${s.replace(/\n/g,'')}</ul>`).replace(/\n\n+/g,'</p><p>').replace(/\n/g,'<br>');}
// Premios del grupo: que no mencionen dinero (riesgo de juegos de azar, D-027). Misma regla que sql/37.
// Devuelve el motivo si el texto no se acepta, o null si está bien.
const PALABRAS_DINERO=/\b(pesos?|dolar(es)?|euros?|usd|ars|eur|lucas?|palos?|mangos?|guita|plata|efectivo|transferencias?|cbu|cvu|mercado ?pago|mil|miles|millon(es)?|cien(tos?)?)\b/;
export function textoConDinero(txt){
  if(!txt)return null;
  if(/[0-9]/.test(txt))return 'no uses números ni cifras';
  if(/\p{Sc}/u.test(txt))return 'no uses símbolos de moneda ($, €, US$…)';
  // "de plata" se permite (medalla de plata, copa de plata): Franco, 2026-12-06. "La plata" sola sigue sin pasar.
  const t=txt.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\bde plata\b/g,'de metal');
  const m=t.match(PALABRAS_DINERO);
  if(m)return `no menciones dinero ("${m[0]}")`;
  return null;
}
