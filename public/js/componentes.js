// Señal de Gol — Componentes chicos que no dependen del estado de la app.
import {ES_PRUEBAS,SUPA_URL,SUPA_KEY,AUTO_LIMIT,db,useState,useEffect,useRef,h} from './config.js';
import {TEAM_ASSETS,shieldUrl,LEAGUE_MAP,ROUND_HINTS,EQUIPOS_ARG,teamNameFromKey,teamLabel} from './equipos.js';
import {rnd,randomsSinPuntos,calcPts,fmtClock,ordinalPuesto,fmtDate,fmtTime,dtLocal,pCls,genCode,renderMd} from './utilidades.js';

// Escudo: primero el propio (TEAM_ASSETS); si no hay o falla, el de respaldo (ej. el de ESPN en En vivo); si no, iniciales.
export function ShieldImg({nombre,size=26,respaldo=null}){
  const propio=shieldUrl(nombre,size);
  const fuentes=[propio,respaldo].filter(Boolean);
  const [fallos,setFallos]=useState(0);
  const url=fuentes[fallos];
  if(!url){
    const init=(nombre||'?').split(' ').map(w=>w[0]).join('').substring(0,2).toUpperCase();
    return h('div',{className:'shield-fallback',style:{width:size,height:size,fontSize:size>22?11:9}},init);
  }
  return h('img',{key:url,src:url,className:'shield',style:{width:size,height:size},alt:nombre,onError:()=>setFallos(n=>n+1),decoding:'async'}); // sin lazy: pesan ~2 KB y conviene pedirlos ya
}

// Fila de filtros corta (D-043): "Todos" + las primeras opciones a la vista (y la elegida, si está más abajo);
// el resto se despliega con "＋ N más". items: [{k, on, contenido, onClick, style?}]. aLaVista(it,i): cuáles se ven
// (por defecto, las primeras `visibles`).
// fila/boton: clases CSS (las pestañas de fecha usan fn/ft).
export function FiltroCorto({primero=null,items,visibles=5,aLaVista=null,fila='filter-row',boton:clase='ftab'}){
  const [abierto,setAbierto]=useState(false);
  const boton=it=>h('button',{key:it.k,className:`${clase}${it.on?' on':''}`,style:it.style,onClick:it.onClick},it.contenido);
  const corto=items.length>visibles+1&&!abierto;
  const mostrar=corto?items.filter((it,i)=>(aLaVista?aLaVista(it,i):i<visibles)||it.on):items;
  const ocultos=items.length-mostrar.length;
  return h('div',{className:fila},primero&&boton({k:'_todos',...primero}),mostrar.map(boton),
    items.length>visibles+1&&h('button',{key:'_mas',className:`${clase} ftab-mas`,onClick:()=>setAbierto(!abierto)},abierto?'▴ Ver menos':`＋ ${ocultos} más`));
}

export function TorneoIcon({icono,size=16}){
  const [err,setErr]=useState(false);
  if(icono&&icono.startsWith('http')&&!err){
    return h('img',{src:icono,style:{width:size,height:size,objectFit:'contain',verticalAlign:'middle',flexShrink:0},onError:()=>setErr(true),loading:'lazy'});
  }
  return h('span',null,icono&&!icono.startsWith('http')?icono:'⚽'); // si el link de la imagen falla, la pelota (no el link)
}

// Campo de contraseña con el ojito para ver u ocultar lo que se está escribiendo (D-070). Recibe lo mismo que un input.
export function CampoClave(props){
  const [ver,setVer]=useState(false);
  return h('div',{className:'clave-caja'},
    h('input',{...props,type:ver?'text':'password',autoCapitalize:'none',autoCorrect:'off',spellCheck:false}),
    h('button',{type:'button',className:'clave-ojo',title:ver?'Ocultar contraseña':'Ver contraseña','aria-label':ver?'Ocultar contraseña':'Ver contraseña','aria-pressed':ver,
      onMouseDown:e=>e.preventDefault(),onClick:()=>setVer(!ver)}, // sin perder el foco del campo
      h('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},
        h('path',{d:'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z'}),h('circle',{cx:12,cy:12,r:3}),ver&&h('path',{d:'M4 4l16 16'}))));
}
