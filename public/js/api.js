// Señal de Gol — Partidos de API-Football a través de la función partidos-api.
import {ES_PRUEBAS,SUPA_URL,SUPA_KEY,AUTO_LIMIT,db,useState,useEffect,useRef,h} from './config.js';
import {TEAM_ASSETS,shieldUrl,LEAGUE_MAP,ROUND_HINTS,EQUIPOS_ARG,teamNameFromKey,teamLabel} from './equipos.js';
import {rnd,randomsSinPuntos,calcPts,fmtClock,ordinalPuesto,fmtDate,fmtTime,dtLocal,pCls,genCode,renderMd} from './utilidades.js';
import {ShieldImg,TorneoIcon} from './componentes.js';

export async function apiFetch(key,season,round){
  const lg=LEAGUE_MAP[key];if(!lg)return{fixtures:null,msg:'Torneo manual.'};
  // La clave de RapidAPI la tiene la función partidos-api (solo para el VIP, con caché de 10 minutos).
  try{const {data,error}=await db.functions.invoke('partidos-api',{body:{league:lg.id,season:+season,round}});
  if(error){let m='';try{m=(await error.context.json())?.error||'';}catch(e){}return{fixtures:null,msg:m||'No se pudo conectar con el servidor.'};}
  if(!data?.response?.length)return{fixtures:null,msg:'No se encontraron partidos.'};
  return{fixtures:data.response.map((f,i)=>({equipo_local:f.teams.home.name,equipo_visitante:f.teams.away.name,posicion:i,api_fixture_id:f.fixture.id,goles_local:f.goals.home,goles_visitante:f.goals.away,horario:f.fixture.date||null})),msg:null};
  }catch(e){return{fixtures:null,msg:`Error: ${e.message}`};}
}
