// Señal de Gol — Partidos desde football-data.org o API-Football, a través de la función partidos-api.
import {ES_PRUEBAS,SUPA_URL,SUPA_KEY,AUTO_LIMIT,db,useState,useEffect,useRef,h} from './config.js';
import {TEAM_ASSETS,shieldUrl,LEAGUE_MAP,ROUND_HINTS,EQUIPOS_ARG,teamNameFromKey,teamLabel} from './equipos.js';
import {rnd,randomsSinPuntos,calcPts,fmtClock,ordinalPuesto,fmtDate,fmtTime,dtLocal,pCls,genCode,renderMd} from './utilidades.js';
import {ShieldImg,TorneoIcon} from './componentes.js';

export async function apiFetch(key,season,round){
  const lg=LEAGUE_MAP[key];if(!lg)return{fixtures:null,msg:'Torneo manual.'};
  // Las claves las tiene la función partidos-api (solo para el VIP, con caché de 10 minutos).
  const body=lg.fd?{fuente:'fd',liga:lg.fd,season:+season,round:round.trim()}:{fuente:'apisports',liga:lg.id,season:+season,round:round.trim()};
  try{const {data,error}=await db.functions.invoke('partidos-api',{body});
  if(error){let m='';try{m=(await error.context.json())?.error||'';}catch(e){}return{fixtures:null,msg:m||'No se pudo conectar con el servidor.'};}
  if(!data?.partidos?.length)return{fixtures:null,msg:'No se encontraron partidos.'};
  return{fixtures:data.partidos,msg:null};
  }catch(e){return{fixtures:null,msg:`Error: ${e.message}`};}
}

// Estado de las fuentes de partidos (D-058): football-data.org, API-Football y ESPN. Lo muestra el panel del VIP.
export async function estadoFuentes(){
  try{const {data,error}=await db.functions.invoke('partidos-api',{body:{accion:'estado'}});
  if(error||!data?.fuentes)return{error:'No se pudo revisar (la función no contestó).'};
  return data;}catch(e){return{error:e.message};}
}
