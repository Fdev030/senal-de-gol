// Señal de Gol — Partidos desde ESPN (directo, espn.js) o desde football-data.org y API-Football (función partidos-api).
import {ES_PRUEBAS,SUPA_URL,SUPA_KEY,AUTO_LIMIT,db,useState,useEffect,useRef,h} from './config.js';
import {TEAM_ASSETS,shieldUrl,LEAGUE_MAP,ROUND_HINTS,EQUIPOS_ARG,teamNameFromKey,teamLabel} from './equipos.js';
import {rnd,randomsSinPuntos,calcPts,fmtClock,ordinalPuesto,fmtDate,fmtTime,dtLocal,pCls,genCode,renderMd} from './utilidades.js';
import {ShieldImg,TorneoIcon} from './componentes.js';
import {traerEspn} from './espn.js';

export const fuenteDe=key=>{const lg=LEAGUE_MAP[key];return lg?.espn?'ESPN':lg?.fd?'football-data.org':'API-Football';};
// Temporada si no se escribe ninguna. ESPN: el año (en diciembre ya se carga el que viene). Europa: el año en que empezó.
export const temporadaActual=key=>{const d=new Date(),m=d.getMonth(),a=d.getFullYear();return String(LEAGUE_MAP[key]?.espn?(m===11?a+1:a):(m>=6?a:a-1));};

export async function apiFetch(key,season,round){
  const lg=LEAGUE_MAP[key];if(!lg)return{fixtures:null,msg:'Torneo manual.'};
  if(lg.espn)return traerEspn(key,lg.espn,+season,round,n=>!!TEAM_ASSETS[n]);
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
