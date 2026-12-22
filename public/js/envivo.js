// Señal de Gol — En vivo (D-028): resultados en vivo de los partidos cargados en la app, desde el marcador público de
// ESPN (gratis, sin clave; no es una API oficial: si deja de andar, la pestaña muestra "no disponible" y nada más se
// rompe). Si un equipo no tiene escudo propio, usa el de ESPN. Solo muestra: los resultados oficiales los sigue guardando el Admin VIP (el prode vale con el alargue, sin los penales).
import {db,useState,useEffect,useRef,h} from './config.js';
import {teamLabel} from './equipos.js';
import {calcPts,ordinalPuesto,randomsSinPuntos,todasLasFilas,todas} from './utilidades.js';
import {ShieldImg,TorneoIcon} from './componentes.js';

// Torneo de la app → ligas de ESPN donde buscar sus partidos. Los que no están se buscan en OTRAS.
export const ESPN_LIGAS={
  apertura:['arg.1'],clausura:['arg.1'],copa_arg:['arg.copa'],supercopa_arg:['arg.supercopa'],nacional_b:['arg.2'],
  libertadores:['conmebol.libertadores'],sudamericana:['conmebol.sudamericana'],
  amistosos:['fifa.friendly'],mundial:['fifa.world'],copa_america:['conmebol.america'],mundial_clubes:['fifa.cwc'],
  champions:['uefa.champions'],europa_league:['uefa.europa'],conference:['uefa.europa.conf'],
  premier:['eng.1'],carabao_cup:['eng.league_cup'],fa_cup:['eng.fa'],la_liga:['esp.1'],copa_rey:['esp.copa_del_rey'],
  serie_a:['ita.1'],coppa_italia:['ita.coppa_italia'],bundesliga:['ger.1'],ligue_1:['fra.1'],
  mls:['usa.1'],concacaf_champions:['concacaf.champions'],
};
const OTRAS=['arg.1','arg.supercopa','arg.copa']; // Trofeo de Campeones, Supercopa Internacional y torneos nuevos
const ESPN='https://site.api.espn.com/apis/site/v2/sports/soccer/';

// ── Nombres: la app los tiene en castellano ("ALEMANIA", "Talleres Cba."), ESPN en inglés ──
const PAISES={argentina:'argentina',brasil:'brazil',alemania:'germany',francia:'france',espana:'spain',inglaterra:'england',
  mexico:'mexico',japon:'japan',marruecos:'morocco',croacia:'croatia','paises bajos':'netherlands',holanda:'netherlands',
  suiza:'switzerland','estados unidos':'united states',belgica:'belgium',turquia:'turkiye','corea del sur':'south korea',
  'arabia saudita':'saudi arabia',argelia:'algeria','costa de marfil':'ivory coast','cabo verde':'cape verde',
  curazao:'curacao',egipto:'egypt',escocia:'scotland',irak:'iraq',jordania:'jordan',noruega:'norway',
  'nueva zelanda':'new zealand','rep checa':'czechia','republica checa':'czechia',sudafrica:'south africa',
  suecia:'sweden',tunez:'tunisia',italia:'italy',polonia:'poland',dinamarca:'denmark',gales:'wales',irlanda:'ireland',
  grecia:'greece',rumania:'romania',hungria:'hungary',ucrania:'ukraine',camerun:'cameroon',haiti:'haiti',iran:'iran',
  'rep del congo':'congo dr','bosnia herzegovina':'bosnia and herzegovina',
};
const RELLENO=new Set(['club','atletico','atl','ca','cd','fc','cf','sc','afc','ac','de','del','la','el','los','las','y','the','and','dep','deportivo','cba','calcio','sad']);
function normal(s){
  let t=(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
  if(PAISES[t])t=PAISES[t];
  return t;
}
const fichas=s=>normal(s).split(' ').filter(w=>w&&!RELLENO.has(w));
// Parecido entre dos nombres, de 0 a 1.
function parecido(a,b){
  const na=normal(a),nb=normal(b);if(!na||!nb)return 0;
  if(na===nb)return 1;
  const A=fichas(a),B=fichas(b);if(!A.length||!B.length)return 0;
  const ja=A.join(' '),jb=B.join(' ');
  if(ja===jb)return 1;
  if(ja.length>=4&&jb.length>=4&&(ja.includes(jb)||jb.includes(ja)))return .9;
  const igual=(x,y)=>x===y||(x.length>=4&&y.length>=4&&(x.startsWith(y)||y.startsWith(x)));
  const comunes=A.filter(x=>B.some(y=>igual(x,y))).length;
  return comunes/Math.min(A.length,B.length)*.85;
}
const nombresEquipo=t=>[t.displayName,t.shortDisplayName,t.name,t.location].filter(Boolean);
const parecidoEquipo=(nombre,t)=>Math.max(...nombresEquipo(t).map(n=>parecido(nombre,n)),0);

// Busca el partido de ESPN que corresponde a un partido de la app. Devuelve {ev, invertido} o null.
export function emparejar(p,eventos){
  let mejor=null;
  for(const ev of eventos){
    const loc=ev.comp.find(c=>c.homeAway==='home'),vis=ev.comp.find(c=>c.homeAway==='away');if(!loc||!vis)continue;
    const dt=p.horario?Math.abs(Date.parse(ev.date)-Date.parse(p.horario))/60000:null; // minutos de diferencia
    if(dt!=null&&dt>180)continue;
    for(const invertido of [false,true]){
      const a=parecidoEquipo(p.equipo_local,(invertido?vis:loc).team),b=parecidoEquipo(p.equipo_visitante,(invertido?loc:vis).team);
      // Los dos nombres se parecen, o uno es igual y el horario coincide (ej. "Inter de Milán" / "Internazionale").
      const ok=(a>=.5&&b>=.5)||(dt!=null&&dt<=20&&Math.max(a,b)>=.9);
      if(!ok)continue;
      const puntaje=a+b-(invertido?.05:0)-(dt!=null?dt/1000:0);
      if(!mejor||puntaje>mejor.puntaje)mejor={ev,invertido,puntaje};
    }
  }
  return mejor;
}


// Pasa un partido de ESPN a lo que muestra la página. invertido: la app tiene local y visitante al revés.
function leerEvento(ev,invertido){
  const st=ev.status||{},tp=st.type||{};
  const casa=ev.comp.find(c=>c.homeAway==='home'),fuera=ev.comp.find(c=>c.homeAway==='away');
  const [L,V]=invertido?[fuera,casa]:[casa,fuera];
  const tl=+L.score||0,tv=+V.score||0;
  // Resultado que vale para el prode: con el alargue y sin los penales (ESPN deja los penales aparte, en shootoutScore).
  const rl=tl,rv=tv;
  const n=tp.name||'';
  // Postergados, cancelados o interrumpidos: no suman puntos (ESPN marca los cancelados como terminados).
  const raro=/POSTPONED|CANCELED|CANCELLED|SUSPENDED|ABANDONED|FORFEIT/.test(n);
  const estado=raro?'otro':tp.state==='in'?'vivo':tp.state==='post'?'final':'antes';
  let etiqueta;
  if(/POSTPONED/.test(n))etiqueta='Postergado';
  else if(/CANCELED|CANCELLED/.test(n))etiqueta='Cancelado';
  else if(raro)etiqueta='Suspendido';
  else if(estado==='antes')etiqueta=new Date(ev.date).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',hour12:false});
  else if(/HALFTIME/.test(n))etiqueta='Entretiempo';
  else if(estado==='vivo')etiqueta=(st.period>2?'Alargue ':'')+(st.displayClock||'');
  else etiqueta=/PEN/.test(n)?'Final (penales)':/AET/.test(n)?'Final (alargue)':'Final';
  const lado=d=>d.team?.id===L.team.id?'l':'v';
  const incidencias=ev.detalles.filter(d=>(d.scoringPlay&&!d.shootout)||d.redCard).map(d=>({
    lado:lado(d),min:d.clock?.displayValue||'',quien:d.athletesInvolved?.[0]?.shortName||'',
    tipo:d.redCard?'roja':d.ownGoal?'contra':d.penaltyKick?'penal':'gol',
  }));
  // Escudo de ESPN en versión chica (~8 KB): solo se usa si el equipo no tiene uno propio en TEAM_ASSETS.
  const logo=t=>t?.logo?`https://a.espncdn.com/combiner/i?img=${encodeURIComponent(t.logo.replace(/^https:\/\/a\.espncdn\.com/,''))}&w=96&h=96`:null;
  return {estado,etiqueta,gl:tl,gv:tv,rl,rv,alargue:(st.period||0)>2,logoL:logo(L.team),logoV:logo(V.team),
    penales:(L.shootoutScore!=null&&V.shootoutScore!=null)?`${L.shootoutScore}-${V.shootoutScore}`:null,incidencias};
}

// Fechas (AAAAMMDD) en que ESPN puede tener un horario: su día es el de EE.UU., así que se piden el día UTC y el de Nueva York.
const ymd=(d,tz)=>new Date(d).toLocaleDateString('en-CA',{timeZone:tz}).replace(/-/g,'');
const diasEspn=d=>[...new Set([ymd(d,'UTC'),ymd(d,'America/New_York')])];

async function pedirEspn(liga,dia){
  const res=await fetch(`${ESPN}${liga}/scoreboard?dates=${dia}`);
  if(!res.ok)throw new Error('ESPN '+res.status);
  const d=await res.json();
  return (d.events||[]).map(e=>{const c=e.competitions?.[0]||{};return {id:e.id,date:e.date,status:e.status,comp:c.competitors||[],detalles:c.details||[]};});
}

const inicioDia=off=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+off);return d;};
const DIAS=[{off:-1,lb:'Ayer'},{off:0,lb:'Hoy'},{off:1,lb:'Mañana'}];

export function EnVivo({user,torneos,cargarUsuarios,activeGrupo,abrirPerfil,cargarRandoms}){
  const [dia,setDia]=useState(0);
  const [gente,setGente]=useState([]); // solo los que tienen pronósticos en los partidos del día (D-033)
  const [lista,setLista]=useState(null); // partidos de la app del día (null = cargando)
  const [vivo,setVivo]=useState({}); // partido_id → lo que dice ESPN
  const [espnErr,setEspnErr]=useState(false);
  const [preds,setPreds]=useState([]);
  const [miembros,setMiembros]=useState(null);
  const [sinPts,setSinPts]=useState(null); // {autos, renov} de los torneos del día
  const [actualizado,setActualizado]=useState(null);
  const vivoRef=useRef({});
  // Tabla en vivo (D-047): tabla oficial de cada torneo del día (tabla_posiciones) + los puntos de los partidos que
  // todavía no tienen resultado oficial = cómo quedaría si terminara ahora, con quién sube y quién baja.
  const [oficiales,setOficiales]=useState({}); // clave de torneo → filas de tabla_posiciones
  const [tablaT,setTablaT]=useState(null);
  const [vivoTodos,setVivoTodos]=useState(false);
  const ultOficial=useRef(0);
  const listaRef=useRef(null);listaRef.current=lista; // la lista de ahora, para el intervalo de la tabla oficial

  // 1. Partidos de la app del día elegido (con horario en ese día, o sin horario de una fecha que cierra cerca).
  useEffect(()=>{
    let vale=true;setLista(null);setVivo({});vivoRef.current={};
    (async()=>{
      const ini=inicioDia(dia),fin=inicioDia(dia+1);
      const cols='id,equipo_local,equipo_visitante,horario,goles_local,goles_visitante,fecha_id,posicion';
      const {data:conHora}=await db.from('partidos').select(cols).gte('horario',ini.toISOString()).lt('horario',fin.toISOString());
      const desde=new Date(ini);desde.setDate(desde.getDate()-3);
      const {data:fechasCerca}=await db.from('fechas').select('id').gte('deadline',desde.toISOString()).lt('deadline',fin.toISOString());
      let sinHora=[];
      if(fechasCerca?.length){const r=await db.from('partidos').select(cols).is('horario',null).in('fecha_id',fechasCerca.map(f=>f.id));sinHora=(r.data||[]).map(p=>({...p,sinHora:true}));}
      const todos=[...(conHora||[]),...sinHora];
      const fids=[...new Set(todos.map(p=>p.fecha_id))];
      const {data:fechas}=fids.length?await db.from('fechas').select('id,numero,nombre,torneo_id').in('id',fids):{data:[]};
      const fm=Object.fromEntries((fechas||[]).map(f=>[f.id,f]));
      const tm=Object.fromEntries(torneos.map(t=>[t.id,t]));
      const armados=todos.map(p=>{const f=fm[p.fecha_id];return {...p,fecha:f,torneo:f&&tm[f.torneo_id]};}).filter(p=>p.torneo);
      if(!vale)return;
      setLista(armados);
      // Pronósticos (los ajenos solo se ven con la fecha cerrada) y randoms que no suman, por torneo.
      const ids=armados.map(p=>p.id);
      if(ids.length){
        const {filas:pr}=await todasLasFilas(()=>db.from('pronosticos').select('usuario_id,partido_id,torneo_clave,goles_local,goles_visitante,es_auto,es_blanco').in('partido_id',ids));
        const g=await cargarUsuarios([...(pr||[]).map(x=>x.usuario_id),user?.id]);
        if(vale){setPreds(pr||[]);setGente(g);}
        const claves=[...new Set(armados.map(p=>p.torneo.clave))];
        const rr=await Promise.all(claves.map(k=>cargarRandoms(k)));
        if(vale)setSinPts({autos:rr.flatMap(r=>r.autos),renov:rr.flatMap(r=>r.renov)});
      }else{setPreds([]);setGente([]);setSinPts(null);}
    })();
    return()=>{vale=false;};
  },[dia,torneos.length]);

  useEffect(()=>{
    if(!activeGrupo){setMiembros(null);return;}
    db.from('grupo_miembros').select('usuario_id').eq('grupo_id',activeGrupo).then(({data})=>setMiembros(new Set((data||[]).map(m=>m.usuario_id))));
  },[activeGrupo]);

  // 2. ESPN: se pide al abrir y se repite cada 30 s si hay partidos en juego (cada 2 min si no). Solo con la pestaña a la vista.
  useEffect(()=>{
    if(!lista?.length)return;
    let vale=true,timer=null;
    const actualizar=async()=>{
      if(document.hidden){timer=setTimeout(actualizar,5000);return;}
      // Qué pedir: por cada partido, sus ligas y días. Los sin horario se buscan en el día elegido.
      const pedidos=new Map(); // "liga|dia" → partidos
      const ini=inicioDia(dia);
      lista.forEach(p=>{
        const ligas=ESPN_LIGAS[p.torneo.clave]||OTRAS;
        const dias=p.horario?diasEspn(p.horario):[...new Set([...diasEspn(ini),...diasEspn(new Date(+inicioDia(dia+1)-1))])];
        ligas.forEach(l=>dias.forEach(d=>{const k=l+'|'+d;if(!pedidos.has(k))pedidos.set(k,[]);pedidos.get(k).push(p);}));
      });
      const eventosPorPartido={};let fallos=0;
      await Promise.all([...pedidos.entries()].map(async([k,ps])=>{
        const [liga,d]=k.split('|');
        try{const evs=await pedirEspn(liga,d);ps.forEach(p=>{(eventosPorPartido[p.id]=eventosPorPartido[p.id]||[]).push(...evs);});}
        catch(e){fallos++;}
      }));
      if(!vale)return;
      const nuevo={};
      lista.forEach(p=>{
        const evs=eventosPorPartido[p.id]||[];
        const m=emparejar(p,evs);
        if(!m)return;
        // Un partido sin horario solo vale si ESPN lo tiene en el día elegido.
        if(p.sinHora&&(Date.parse(m.ev.date)<+ini||Date.parse(m.ev.date)>=+inicioDia(dia+1)))return;
        nuevo[p.id]={...leerEvento(m.ev,m.invertido),hora:m.ev.date};
      });
      vivoRef.current=nuevo;setVivo(nuevo);setEspnErr(fallos>0&&fallos===pedidos.size);setActualizado(new Date());
      const hayVivo=Object.values(nuevo).some(v=>v.estado==='vivo')||lista.some(p=>{const t=Date.parse(p.horario||0);return t&&t-Date.now()<15*60000&&Date.now()-t<3*3600000;});
      timer=setTimeout(actualizar,hayVivo?30000:120000);
    };
    actualizar();
    const alVolver=()=>{if(!document.hidden){clearTimeout(timer);actualizar();}};
    document.addEventListener('visibilitychange',alVolver);
    return()=>{vale=false;clearTimeout(timer);document.removeEventListener('visibilitychange',alVolver);};
  },[lista,dia]);

  // La tabla oficial cambia solo cuando el Admin carga resultados: se pide al abrir y, como mucho, cada 2 minutos.
  const claves=[...new Set((lista||[]).map(p=>p.torneo.clave))].join(',');
  useEffect(()=>{
    if(!claves){setOficiales({});return;}
    let vale=true;
    const pedir=async()=>{
      ultOficial.current=Date.now();
      const filas=await Promise.all(claves.split(',').map(async k=>{
        const {data,error}=await todas(()=>db.rpc('tabla_posiciones',{p_torneo:k,p_fecha:null,p_grupo:activeGrupo||null}),'usuario_id');
        if(error)console.error('tabla_posiciones',error.message);
        return [k,data||[]];
      }));
      // Los resultados oficiales de los partidos se releen junto con la tabla, para no sumar dos veces un partido
      // que el Admin acaba de cargar (estaría en la tabla oficial y también "en vivo").
      const ids=(listaRef.current||[]).map(p=>p.id);
      const {data:goles}=ids.length?await db.from('partidos').select('id,goles_local,goles_visitante').in('id',ids):{data:[]};
      if(!vale)return;
      const g=Object.fromEntries((goles||[]).map(x=>[x.id,x]));
      if((listaRef.current||[]).some(p=>g[p.id]&&(g[p.id].goles_local!==p.goles_local||g[p.id].goles_visitante!==p.goles_visitante)))
        setLista(prev=>prev&&prev.map(p=>g[p.id]?{...p,goles_local:g[p.id].goles_local,goles_visitante:g[p.id].goles_visitante}:p));
      setOficiales(Object.fromEntries(filas));
    };
    pedir();
    const t=setInterval(()=>{if(!document.hidden&&Date.now()-ultOficial.current>=120000)pedir();},30000);
    return()=>{vale=false;clearInterval(t);};
  },[claves,activeGrupo]);

  if(lista===null)return h('div',{className:'empty'},h('p',null,'Cargando partidos…'));

  // Resultado que cuenta para los puntos: el oficial si el VIP ya lo cargó; si no, el de ESPN (con alargue, sin penales).
  const resultado=p=>{
    if(p.goles_local!=null)return {l:p.goles_local,v:p.goles_visitante,oficial:true};
    const e=vivo[p.id];if(!e||(e.estado!=='vivo'&&e.estado!=='final'))return null;
    return {l:e.rl,v:e.rv,oficial:false};
  };
  const mostrar=lista.filter(p=>!p.sinHora||vivo[p.id]);
  const hora=p=>Date.parse(p.horario||vivo[p.id]?.hora||0);
  mostrar.sort((a,b)=>(hora(a)-hora(b))||(a.torneo.orden-b.torneo.orden)||(a.posicion-b.posicion));
  const sin=sinPts?randomsSinPuntos(sinPts.autos,sinPts.renov,activeGrupo):new Set();
  const cuenta=pr=>!pr.es_blanco&&!(pr.es_auto&&sin.has(pr.usuario_id+'|'+pr.torneo_clave+'|'+(lista.find(p=>p.id===pr.partido_id)?.fecha?.numero)));

  // Tabla del día: puntos de cada uno con los resultados de ahora (en vivo + terminados).
  // Están todos (D-062): la tabla oficial trae a los del grupo, o a todos los registrados, aunque no hayan jugado.
  const padron=new Map(gente.map(u=>[u.id,u]));
  Object.values(oficiales).forEach(fs=>fs.forEach(f=>{if(!padron.has(f.usuario_id))padron.set(f.usuario_id,{id:f.usuario_id,nombre:f.nombre,nombre_real:f.nombre_real,equipo_favorito:f.equipo_favorito});}));
  const enTabla=[...padron.values()].filter(u=>!miembros||miembros.has(u.id));
  const nombre=u=>activeGrupo?(u.nombre_real||u.nombre):u.nombre;
  const delDia=enTabla.map(u=>{
    let pts=0,jugados=0;
    mostrar.forEach(p=>{const r=resultado(p);if(!r)return;const pr=preds.find(x=>x.partido_id===p.id&&x.usuario_id===u.id);if(!pr||!cuenta(pr))return;jugados++;pts+=calcPts(pr,{goles_local:r.l,goles_visitante:r.v})||0;});
    return {u,pts,jugados};
  }).sort((a,b)=>b.pts-a.pts||(b.jugados>0)-(a.jugados>0)||nombre(a.u).localeCompare(nombre(b.u)));
  const tabla=delDia.some(x=>x.jugados>0)?delDia:[];
  let puesto=0,prev=null;

  // Tabla en vivo (D-047), por torneo: solo si hay partidos con resultado en vivo que todavía no es oficial.
  const enJuego=mostrar.filter(p=>{const r=resultado(p);return r&&!r.oficial;});
  const torneosVivo=[...new Map(enJuego.map(p=>[p.torneo.clave,p.torneo])).values()];
  const tv=torneosVivo.find(t=>t.clave===tablaT)||torneosVivo[0];
  let tablaVivo=null;
  if(tv&&oficiales[tv.clave]){
    const filas=new Map();
    oficiales[tv.clave].forEach(f=>filas.set(f.usuario_id,{id:f.usuario_id,nombre:activeGrupo?(f.nombre_real||f.nombre):f.nombre,antes:f.pts,suma:0,jugo:f.total>0}));
    enJuego.filter(p=>p.torneo.clave===tv.clave).forEach(p=>{
      const r=resultado(p);
      preds.filter(x=>x.partido_id===p.id&&cuenta(x)).forEach(pr=>{
        if(miembros&&!miembros.has(pr.usuario_id))return;
        let f=filas.get(pr.usuario_id);
        if(!f){const u=gente.find(g=>g.id===pr.usuario_id);if(!u)return;f={id:u.id,nombre:nombre(u),antes:0,suma:0};filas.set(u.id,f);}
        f.jugo=true;
        f.suma+=calcPts(pr,{goles_local:r.l,goles_visitante:r.v})||0;
      });
    });
    const lst=[...filas.values()].map(f=>({...f,ahora:f.antes+f.suma}));
    const puestoDe=(campo,f)=>1+new Set(lst.filter(x=>x[campo]>f[campo]).map(x=>x[campo])).size; // empatados comparten puesto (1,1,2: como Estadísticas)
    tablaVivo=lst.map(f=>({...f,pAntes:puestoDe('antes',f),pAhora:puestoDe('ahora',f)}))
      .sort((a,b)=>b.ahora-a.ahora||!!b.jugo-!!a.jugo||a.pAntes-b.pAntes||a.nombre.localeCompare(b.nombre));
  }

  const colorPts=pts=>pts===4?'var(--gold)':pts===2?'var(--ac)':pts===1?'var(--lo)':'var(--dg)';

  return h('div',{className:'pg'},
    h('div',{className:'stitle'},'EN VIVO'),
    h('div',{className:'ssub'},'Los resultados de los partidos cargados en Señal de Gol, al momento'),
    h('div',{className:'filter-row'},DIAS.map(d=>h('button',{key:d.off,className:`ftab${dia===d.off?' on':''}`,onClick:()=>setDia(d.off)},d.lb))),
    espnErr&&h('div',{className:'ev-aviso'},'⚠ Los resultados en vivo no están disponibles ahora. Se vuelve a intentar solo.'),
    mostrar.length===0?h('div',{className:'empty'},h('div',{className:'empty-ico'},'📅'),h('p',null,`No hay partidos cargados para ${dia===0?'hoy':dia<0?'ayer':'mañana'}.`))
    :h('div',{className:'ev-lista'},
      mostrar.map((p,i)=>{
        const e=vivo[p.id],r=resultado(p),mio=preds.find(x=>x.partido_id===p.id&&x.usuario_id===user.id);
        const misPts=mio&&r&&cuenta(mio)?calcPts(mio,{goles_local:r.l,goles_visitante:r.v}):null;
        const nuevoTorneo=i===0||mostrar[i-1].torneo.id!==p.torneo.id;
        return h('div',{key:p.id},
          nuevoTorneo&&h('div',{className:'ev-torneo'},h(TorneoIcon,{icono:p.torneo.icono,size:14}),` ${p.torneo.nombre} · ${p.fecha?.nombre||`${p.torneo.label_fecha||'Fecha'} ${p.fecha?.numero??''}`}`),
          h('div',{className:`ev-card${e?.estado==='vivo'?' ev-on':''}`},
            h('div',{className:'ev-estado'},
              e?h('span',{className:`ev-tag ev-${e.estado}`},e.estado==='vivo'&&h('span',{className:'ev-punto'}),e.etiqueta)
              :h('span',{className:'ev-tag ev-antes'},p.horario?new Date(p.horario).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',hour12:false}):'—')),
            h('div',{className:'ev-equipos'},
              h('div',{className:'ev-eq'},h(ShieldImg,{nombre:p.equipo_local,size:24,respaldo:e?.logoL}),h('span',null,teamLabel(p.equipo_local))),
              h('div',{className:'ev-res'},e&&(e.estado==='vivo'||e.estado==='final')?`${e.gl} - ${e.gv}`:'vs'),
              h('div',{className:'ev-eq ev-eqv'},h('span',null,teamLabel(p.equipo_visitante)),h(ShieldImg,{nombre:p.equipo_visitante,size:24,respaldo:e?.logoV}))),
            (e?.alargue||e?.penales)&&h('div',{className:'ev-nota'},(e.alargue?'Con alargue (vale para el prode)':'')+(e.penales?`${e.alargue?' · ':''}Penales ${e.penales} (no cuentan)`:'')),
            e?.incidencias?.length>0&&h('div',{className:'ev-inc'},
              h('div',null,e.incidencias.filter(x=>x.lado==='l').map((x,j)=>h('div',{key:j},`${x.tipo==='roja'?'🟥':'⚽'} ${x.min} ${x.quien}${x.tipo==='penal'?' (p)':x.tipo==='contra'?' (ec)':''}`))),
              h('div',{style:{textAlign:'right'}},e.incidencias.filter(x=>x.lado==='v').map((x,j)=>h('div',{key:j},`${x.quien} ${x.min} ${x.tipo==='roja'?'🟥':'⚽'}${x.tipo==='penal'?' (p)':x.tipo==='contra'?' (ec)':''}`)))),
            h('div',{className:'ev-pie'},
              mio?h('span',null,'Tu pronóstico: ',h('b',null,mio.es_blanco?'en blanco':`${mio.goles_local}-${mio.goles_visitante}`),mio.es_auto&&' 🎲',
                misPts!=null&&h('b',{style:{color:colorPts(misPts),marginLeft:6}},`${misPts} pt${misPts===1?'':'s'}${r.oficial?'':' (por ahora)'}`))
              :h('span',{style:{color:'var(--tx3)'}},'No pronosticaste este partido'),
              r?.oficial&&h('span',{className:'ev-oficial'},'✓ Resultado oficial'),
              !e&&!r&&h('span',{style:{color:'var(--tx3)'}},'Sin datos en vivo'))
          ));
      })),
    tabla.length>0&&h('div',{className:'ev-tabla'},
      h('div',{className:'ev-tabla-tit'},`📈 Así va ${dia===0?'el día':dia<0?'ayer':'mañana'}${activeGrupo?' en el grupo':''}`),
      h('div',{className:'ev-tabla-sub'},'Puntos de estos partidos con los resultados de ahora. Los del en vivo pueden cambiar; los oficiales los carga el Admin.'),
      tabla.map(({u,pts,jugados})=>{if(pts!==prev){puesto++;prev=pts;}return h('div',{key:u.id,className:`ev-fila${u.id===user.id?' ev-yo':''}`},
        h('span',{className:'ev-pos'},jugados>0?ordinalPuesto(puesto):'—'),
        h('span',{className:'link-jugador',onClick:()=>abrirPerfil(u.id)},nombre(u)),
        h('b',null,pts));})),
    tablaVivo&&tablaVivo.length>0&&h('div',{className:'ev-tabla'},
      h('div',{className:'ev-tabla-tit'},`📊 Tabla en vivo · ${tv.nombre}${activeGrupo?' (grupo)':''}`),
      h('div',{className:'ev-tabla-sub'},'Cómo quedaría la tabla del torneo si los partidos terminaran ahora. Las flechas comparan con la tabla oficial. Cuando el Admin carga los resultados, pasa a ser oficial.'),
      torneosVivo.length>1&&h('div',{className:'filter-row'},torneosVivo.map(t=>h('button',{key:t.clave,className:`ftab${t.clave===tv.clave?' on':''}`,onClick:()=>setTablaT(t.clave)},t.nombre))),
      h('div',{className:'ev-fila ev-f5 ev-cab'},h('span',{className:'ev-pos'},'#'),h('span',{className:'ev-mov'}),h('span',{style:{flex:1}},'Jugador'),h('span',{className:'ev-suma'},'En vivo'),h('b',null,'Pts')),
      (()=>{
        const yo=tablaVivo.findIndex(f=>f.id===user.id),LIM=10;
        const ver=vivoTodos?tablaVivo:tablaVivo.filter((f,i)=>i<LIM||i===yo);
        return ver.map(f=>{
          const d=f.pAntes-f.pAhora;
          return h('div',{key:f.id,className:`ev-fila ev-f5${f.id===user.id?' ev-yo':''}`},
            h('span',{className:'ev-pos'},f.jugo?ordinalPuesto(f.pAhora):'—'),
            h('span',{className:`ev-mov ${d>0?'sube':d<0?'baja':''}`,title:d?`Antes ${ordinalPuesto(f.pAntes)}`:'Sin cambios'},d>0?`▲${d}`:d<0?`▼${-d}`:'='),
            h('span',{className:'link-jugador',style:{flex:1},onClick:()=>abrirPerfil(f.id)},f.nombre),
            h('span',{className:'ev-suma'},f.suma?`+${f.suma}`:''),
            h('b',null,f.ahora));
        });
      })(),
      tablaVivo.length>10&&h('button',{className:'ftab ftab-mas',style:{marginTop:8,width:'100%'},onClick:()=>setVivoTodos(!vivoTodos)},vivoTodos?'▴ Ver menos':`▾ Ver toda la tabla (${tablaVivo.length})`)),
    actualizado&&h('div',{className:'ev-fuente'},`Datos: ESPN · actualizado ${actualizado.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',hour12:false})} · se actualiza solo`)
  );
}
