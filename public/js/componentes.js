// Señal de Gol — Componentes chicos que no dependen del estado de la app.
import {ES_PRUEBAS,SUPA_URL,SUPA_KEY,AUTO_LIMIT,db,useState,useEffect,useRef,h} from './config.js';
import {TEAM_ASSETS,shieldUrl,LEAGUE_MAP,ROUND_HINTS,EQUIPOS_ARG,teamNameFromKey,teamLabel} from './equipos.js';
import {rnd,randomsSinPuntos,calcPts,fmtClock,ordinalPuesto,fmtDate,fmtTime,dtLocal,pCls,genCode,renderMd} from './utilidades.js';

// Escudo component con fallback a iniciales
export function ShieldImg({nombre,size=26}){
  const url=shieldUrl(nombre);
  const [err,setErr]=useState(false);
  if(!url||err){
    const init=(nombre||'?').split(' ').map(w=>w[0]).join('').substring(0,2).toUpperCase();
    return h('div',{className:'shield-fallback',style:{width:size,height:size,fontSize:size>22?11:9}},init);
  }
  return h('img',{src:url,className:'shield',style:{width:size,height:size},alt:nombre,onError:()=>setErr(true),loading:'lazy'});
}

export function TorneoIcon({icono,size=16}){
  const [err,setErr]=useState(false);
  if(icono&&icono.startsWith('http')&&!err){
    return h('img',{src:icono,style:{width:size,height:size,objectFit:'contain',verticalAlign:'middle',flexShrink:0},onError:()=>setErr(true),loading:'lazy'});
  }
  return h('span',null,icono||'⚽');
}
