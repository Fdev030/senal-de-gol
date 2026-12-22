// Señal de Gol — Imagen del fixture de la fecha (panel del Admin VIP).
// Dibuja en el navegador la misma imagen que Franco armaba a mano en Canva: la plantilla de Señal de Gol de fondo y,
// encima, un recuadro con el torneo, la ronda y cada partido (día y hora, equipos y escudos). Los colores del recuadro
// cambian según el torneo; el fondo, el logo y las letras son siempre los de Señal de Gol. Hasta 8 partidos por imagen:
// si hay más, se reparten en dos (o las que hagan falta). No usa ninguna API: escudos de Cloudinary (TEAM_ASSETS).
import {ES_PRUEBAS,DOMINIO,SITIO,useState,useEffect,useRef,h} from './config.js';
import {shieldUrl,EQUIPOS_ARG,teamLabel} from './equipos.js';

const FONDO='img/plantilla-fixture.jpg'; // 768×1376 (de Canva); el recuadro blanco queda tapado por el que se dibuja
const W=1080,S=W/768,H=Math.round(1376*S);            // la plantilla se agranda a 1080 px de ancho
const CAJA={x:89*S,y:229*S,w:(677-89)*S,h:(1133-229)*S}; // borde blanco del recuadro de la plantilla
const BORDE=4*S;
const POR_IMAGEN=8;
const LINK=ES_PRUEBAS?DOMINIO:SITIO.replace(/^https?:\/\//,'');
// En la imagen el link no se puede tocar: va también como texto al compartir (en WhatsApp sale debajo de la foto y se toca).
const TEXTO_LINK=`⚽ No te olvides de hacer tus pronósticos en: https://${LINK}`;
const GUARDADOS='sdg_fixture_nombres'; // nombres corregidos a mano, por equipo (quedan en este navegador)

// Colores por torneo: cabecera, franja del día y detalle. Lo que no está acá usa el verde de Señal de Gol.
const SDG={cab:'#142f1c',franja:'#1d351d',acento:'#f2b632'};
const TEMAS={
  copa_arg:{cab:'#0b3a6e',franja:'#0f2c52',acento:'#75aadb'},
  libertadores:{cab:'#141414',franja:'#24211a',acento:'#d4af37'},
  sudamericana:{cab:'#0a2a5c',franja:'#0d2148',acento:'#f5c400'},
  mundial:{cab:'#6b0f1a',franja:'#4a0a12',acento:'#d4af37'},
  copa_america:{cab:'#0b1d3a',franja:'#091530',acento:'#e4002b'},
  mundial_clubes:{cab:'#0a1f44',franja:'#08172f',acento:'#d4af37'},
  champions:{cab:'#0b1d51',franja:'#081540',acento:'#8fd3ff'},
  europa_league:{cab:'#1a1a1a',franja:'#2b1d05',acento:'#ff7a00'},
  conference:{cab:'#0b3d2e',franja:'#072a20',acento:'#2bd94a'},
  premier:{cab:'#37003c',franja:'#28002c',acento:'#00ff85'},
  fa_cup:{cab:'#0c2340',franja:'#091a30',acento:'#e03a3e'},
  carabao_cup:{cab:'#0a3b2c',franja:'#072b20',acento:'#3ddc84'},
  la_liga:{cab:'#1a1a2e',franja:'#141422',acento:'#ff4b44'},
  copa_rey:{cab:'#7a1020',franja:'#560b17',acento:'#f1bf00'},
  serie_a:{cab:'#032b6b',franja:'#022050',acento:'#12d18e'},
  coppa_italia:{cab:'#00387a',franja:'#002a5c',acento:'#e8394b'},
  bundesliga:{cab:'#a8000f',franja:'#73000a',acento:'#ffffff'},
  ligue_1:{cab:'#091c3e',franja:'#071530',acento:'#dafb3c'},
  mls:{cab:'#001f5b',franja:'#001645',acento:'#e31937'},
  concacaf_champions:{cab:'#0b2b4c',franja:'#082039',acento:'#00c389'},
};

function textoDia(iso){
  if(!iso)return 'DÍA Y HORA A CONFIRMAR';
  const p=Object.fromEntries(new Intl.DateTimeFormat('es-AR',{timeZone:'America/Argentina/Buenos_Aires',weekday:'long',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso)).map(x=>[x.type,x.value]));
  return `${p.weekday.toUpperCase()} ${p.day}/${p.month} - ${p.hour}:${p.minute} HS`;
}

// Nombre que va en la imagen: el corto de la lista de equipos argentinos si existe ("Boca Jrs"), si no el cargado.
export function nombreFixture(n){
  const e=EQUIPOS_ARG.find(x=>x.n===n);
  return (e?.lbl||teamLabel(n)||'').toUpperCase();
}

function titulosPorDefecto(torneo,numero,partidos,nombreFecha){
  const anio=(partidos.find(p=>p.horario)?.horario||new Date().toISOString()).slice(0,4);
  const nombre=(torneo?.nombre||'').replace(/^Torneo\s+/i,'');
  return {torneo:`${nombre} ${anio}`.toUpperCase(),ronda:(nombreFecha||`${torneo?.label_fecha||'Fecha'} ${numero}`).toUpperCase()};
}

// Letras: Bebas Neue (equipos, títulos y días), Anton (link) y Roboto Condensed (frase del pie).
let letrasListas=null;
function cargarLetras(){
  if(!letrasListas){
    // Primero tiene que llegar la hoja de estilos de Google; recién ahí el navegador sabe de dónde bajar cada letra.
    const hoja=new Promise(ok=>{
      const l=document.createElement('link');l.rel='stylesheet';l.onload=ok;l.onerror=ok;
      l.href='https://fonts.googleapis.com/css2?family=Anton&family=Roboto+Condensed:wght@400&display=swap';
      document.head.appendChild(l);
    });
    letrasListas=hoja.then(()=>Promise.all(['40px "Bebas Neue"','40px "Anton"','40px "Roboto Condensed"'].map(f=>document.fonts.load(f)))).catch(()=>{});
  }
  return letrasListas;
}

const imagenes=new Map();
function cargarImagen(src){
  if(!src)return Promise.resolve(null);
  if(!imagenes.has(src))imagenes.set(src,new Promise(ok=>{
    const i=new Image();i.crossOrigin='anonymous';i.decoding='async';
    i.onload=()=>ok(i);i.onerror=()=>{imagenes.delete(src);ok(null);};i.src=src;
  }));
  return imagenes.get(src);
}
const iconoTorneo=ic=>ic&&ic.startsWith('http')?ic.replace('/image/upload/','/image/upload/e_trim,w_192,h_192,c_pad,b_transparent,f_png/'):null;

// Texto centrado que se achica hasta entrar en el ancho.
function texto(ctx,t,x,y,{max,size,font='Bebas Neue',color='#fff',align='center',sombra=false}){
  let s=size;ctx.font=`${s}px "${font}"`;
  while(s>12&&ctx.measureText(t).width>max){s-=1;ctx.font=`${s}px "${font}"`;}
  ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';
  if(sombra){ctx.shadowColor='rgba(0,0,0,.85)';ctx.shadowBlur=14;ctx.shadowOffsetY=3;}
  ctx.fillText(t,x,y);
  ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetY=0;
}

function escudo(ctx,img,nombre,cx,cy,tam){
  if(img){
    const k=Math.min(tam/img.width,tam/img.height),w=img.width*k,hh=img.height*k;
    ctx.drawImage(img,cx-w/2,cy-hh/2,w,hh);return;
  }
  ctx.fillStyle='#e6e6e6';ctx.beginPath();ctx.arc(cx,cy,tam/2.3,0,Math.PI*2);ctx.fill();
  const ini=(nombre||'?').split(' ').map(w=>w[0]).join('').substring(0,2).toUpperCase();
  texto(ctx,ini,cx,cy+2,{max:tam,size:tam*.45,color:'#333'});
}

async function dibujar({fondo,tema,icono,titulos,grupo,nombres,parte,partes}){
  const c=document.createElement('canvas');c.width=W;c.height=H;
  const ctx=c.getContext('2d');
  if(fondo)ctx.drawImage(fondo,0,0,W,H);else{ctx.fillStyle='#0f2414';ctx.fillRect(0,0,W,H);}

  // Recuadro: borde blanco y fondo del color del torneo (tapa las franjas de la plantilla).
  ctx.fillStyle='#fff';ctx.fillRect(CAJA.x,CAJA.y,CAJA.w,CAJA.h);
  const x0=CAJA.x+BORDE,y0=CAJA.y+BORDE,ancho=CAJA.w-2*BORDE,alto=CAJA.h-2*BORDE;
  ctx.fillStyle=tema.franja;ctx.fillRect(x0,y0,ancho,alto);

  // Cabecera
  const cabH=183;
  ctx.fillStyle=tema.cab;ctx.fillRect(x0,y0,ancho,cabH);
  ctx.fillStyle=tema.acento;ctx.fillRect(x0,y0+cabH-7,ancho,7);
  const ic=60;
  if(icono){
    escudo(ctx,icono,'',x0+18+ic/2,y0+56,ic);
    escudo(ctx,icono,'',x0+ancho-18-ic/2,y0+56,ic);
  }
  texto(ctx,'FIXTURE DE LA FECHA',x0+ancho/2,y0+60,{max:ancho-2*(ic+40),size:66});
  texto(ctx,titulos.torneo,x0+12,y0+135,{max:ancho/2-24,size:50,align:'left',color:tema.acento});
  texto(ctx,titulos.ronda,x0+ancho-12,y0+135,{max:ancho/2-24,size:50,align:'right',color:tema.acento});

  // Franja blanca de separación (en la plantilla está vacía); si hay varias imágenes, dice cuál es.
  const sepH=52;
  ctx.fillStyle='#fff';ctx.fillRect(x0,y0+cabH,ancho,sepH);
  if(partes>1)texto(ctx,`PARTE ${parte} DE ${partes}`,x0+ancho/2,y0+cabH+sepH/2+2,{max:ancho,size:32,color:'#555'});

  // Partidos: franja con el día y la hora y, debajo, los equipos. Con menos de 8 las filas crecen un poco y se centran.
  const zonaY=y0+cabH+sepH,zonaH=alto-cabH-sepH;
  const base=zonaH/POR_IMAGEN,fila=Math.min(zonaH/grupo.length,base*1.3);
  let y=zonaY+(zonaH-fila*grupo.length)/2;
  const franjaH=fila*.4,eqH=fila-franjaH-3;
  const cx=x0+ancho/2,separacion=ancho*.155,tamEsc=Math.min(eqH*.84,92);
  const anchoNombre=cx-separacion-tamEsc/2-x0-14;
  for(const p of grupo){
    ctx.fillStyle=tema.franja;ctx.fillRect(x0,y,ancho,franjaH);
    texto(ctx,textoDia(p.horario),cx,y+franjaH/2+2,{max:ancho-20,size:Math.min(franjaH*.72,38)});
    const ye=y+franjaH,mid=ye+eqH/2;
    ctx.fillStyle='#fff';ctx.fillRect(x0,ye,ancho,eqH);
    const [eL,eV]=await Promise.all([cargarImagen(shieldUrl(p.equipo_local,96)),cargarImagen(shieldUrl(p.equipo_visitante,96))]);
    escudo(ctx,eL,p.equipo_local,cx-separacion,mid,tamEsc);
    escudo(ctx,eV,p.equipo_visitante,cx+separacion,mid,tamEsc);
    // "Vs" como en Canva: la s más chica (Bebas Neue no tiene minúsculas).
    const vs=Math.min(eqH*.6,46);ctx.font=`${vs}px "Bebas Neue"`;const aV=ctx.measureText('V').width;ctx.font=`${vs*.72}px "Bebas Neue"`;const aS=ctx.measureText('S').width;
    ctx.fillStyle='#111';ctx.textBaseline='alphabetic';ctx.textAlign='left';
    ctx.font=`${vs}px "Bebas Neue"`;ctx.fillText('V',cx-(aV+aS)/2,mid+vs*.36);
    ctx.font=`${vs*.72}px "Bebas Neue"`;ctx.fillText('S',cx-(aV+aS)/2+aV,mid+vs*.36);
    const tam=Math.min(eqH*.62,46);
    texto(ctx,nombres[p.equipo_local]??nombreFixture(p.equipo_local),x0+7+anchoNombre/2,mid+3,{max:anchoNombre,size:tam,color:'#111'});
    texto(ctx,nombres[p.equipo_visitante]??nombreFixture(p.equipo_visitante),x0+ancho-7-anchoNombre/2,mid+3,{max:anchoNombre,size:tam,color:'#111'});
    y+=fila;
    ctx.fillStyle=tema.franja;ctx.fillRect(x0,y-3,ancho,3);
  }

  // Pie
  texto(ctx,'No te olvides de hacer tus pronósticos en:',W/2,1667,{max:W-120,size:36,font:'Roboto Condensed',sombra:true});
  texto(ctx,`https://${LINK}`,W/2,1785,{max:W-110,size:68,font:'Anton',sombra:true});
  return c;
}

export function FixtureImagen({torneo,numero,nombreFecha,partidos,onClose}){
  const [titulos,setTitulos]=useState(()=>titulosPorDefecto(torneo,numero,partidos,nombreFecha));
  const [nombres,setNombres]=useState(()=>{try{return JSON.parse(localStorage.getItem(GUARDADOS)||'{}');}catch(e){return {};}});
  const [imgs,setImgs]=useState([]); // [{url,blob,nombre}]
  const [cargando,setCargando]=useState(true);
  const [verNombres,setVerNombres]=useState(false);
  const turno=useRef(0);

  const grupos=[];
  const partes=Math.max(1,Math.ceil(partidos.length/POR_IMAGEN));
  const porParte=Math.ceil(partidos.length/partes);
  for(let i=0;i<partidos.length;i+=porParte)grupos.push(partidos.slice(i,i+porParte));
  const equipos=[...new Set(partidos.flatMap(p=>[p.equipo_local,p.equipo_visitante]))];

  useEffect(()=>{
    const yo=++turno.current;
    const t=setTimeout(async()=>{
      setCargando(true);
      await cargarLetras();
      const [fondo,icono]=await Promise.all([cargarImagen(FONDO),cargarImagen(iconoTorneo(torneo?.icono))]);
      const tema=TEMAS[torneo?.clave]||SDG;
      const nuevas=[];
      for(let i=0;i<grupos.length;i++){
        const c=await dibujar({fondo,tema,icono,titulos,grupo:grupos[i],nombres,parte:i+1,partes:grupos.length});
        const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));
        const archivo=`fixture-${(torneo?.clave||'torneo')}-${numero}${grupos.length>1?`-${i+1}de${grupos.length}`:''}.png`;
        nuevas.push({url:URL.createObjectURL(blob),blob,nombre:archivo});
      }
      if(yo!==turno.current){nuevas.forEach(n=>URL.revokeObjectURL(n.url));return;}
      setImgs(prev=>{prev.forEach(n=>URL.revokeObjectURL(n.url));return nuevas;});
      setCargando(false);
    },250);
    return ()=>clearTimeout(t);
  },[titulos,nombres]);
  useEffect(()=>()=>setImgs(prev=>{prev.forEach(n=>URL.revokeObjectURL(n.url));return [];}),[]);

  function cambiarNombre(eq,v){
    setNombres(prev=>{
      const n={...prev};
      if(!v.trim()||v.trim().toUpperCase()===nombreFixture(eq))delete n[eq];else n[eq]=v.toUpperCase();
      try{localStorage.setItem(GUARDADOS,JSON.stringify(n));}catch(e){}
      return n;
    });
  }
  function descargar(im){const a=document.createElement('a');a.href=im.url;a.download=im.nombre;document.body.appendChild(a);a.click();a.remove();}
  const archivos=imgs.map(im=>new File([im.blob],im.nombre,{type:'image/png'}));
  const sePuedeCompartir=archivos.length>0&&navigator.canShare&&navigator.canShare({files:archivos});
  async function compartir(){try{await navigator.share({files:archivos,text:TEXTO_LINK});}catch(e){}}
  const [copiado,setCopiado]=useState(false);
  async function copiarTexto(){try{await navigator.clipboard.writeText(TEXTO_LINK);setCopiado(true);setTimeout(()=>setCopiado(false),2000);}catch(e){}}

  return h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl')onClose();}},
    h('div',{className:'mdl vip-mdl',style:{width:560}},
      h('h3',{style:{color:'var(--vip)'}},'🖼️ Imagen del fixture'),
      partidos.length===0?h('div',{style:{fontSize:13,color:'var(--tx3)',marginBottom:12}},'Esta fecha no tiene partidos cargados.')
      :h('div',null,
        h('div',{style:{display:'flex',gap:8}},
          h('div',{style:{flex:1}},h('label',{className:'mlbl'},'Torneo'),h('input',{className:'mi',value:titulos.torneo,onChange:e=>setTitulos(t=>({...t,torneo:e.target.value.toUpperCase()}))})),
          h('div',{style:{flex:1}},h('label',{className:'mlbl'},'Ronda'),h('input',{className:'mi',value:titulos.ronda,placeholder:'Ej: 8VOS DE FINAL',onChange:e=>setTitulos(t=>({...t,ronda:e.target.value.toUpperCase()}))}))
        ),
        h('button',{className:'bol',style:{fontSize:11,marginBottom:10},onClick:()=>setVerNombres(v=>!v)},verNombres?'▲ Ocultar nombres':'✏ Cambiar cómo se ven los nombres'),
        verNombres&&h('div',{style:{marginBottom:10}},
          h('div',{style:{fontSize:11,color:'var(--tx3)',marginBottom:6}},'Solo cambia la imagen, no el partido. Lo que cambies queda guardado en este navegador para las próximas fechas.'),
          equipos.map(eq=>h('div',{key:eq,style:{display:'flex',alignItems:'center',gap:8,marginBottom:5}},
            h('span',{style:{flex:'0 0 42%',fontSize:12,color:'var(--tx2)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},eq),
            h('input',{className:'mi',style:{marginBottom:0,padding:'6px 9px'},value:nombres[eq]??nombreFixture(eq),onChange:e=>cambiarNombre(eq,e.target.value)})
          ))
        ),
        h('div',{style:{display:'flex',gap:8,overflowX:'auto',marginBottom:10,minHeight:200,alignItems:'center',justifyContent:imgs.length>1?'flex-start':'center',opacity:cargando?.5:1,transition:'opacity .2s'}},
          imgs.length===0?h('span',{style:{fontSize:12,color:'var(--tx3)'}},h('span',{className:'spin'}),' Armando la imagen...')
          :imgs.map(im=>h('img',{key:im.url,src:im.url,alt:im.nombre,style:{height:420,maxWidth:'100%',borderRadius:8,boxShadow:'0 2px 12px rgba(0,0,0,.25)',flexShrink:0}}))
        )
      ),
      h('div',{className:'mda'},
        h('button',{className:'btn-c',onClick:onClose},'Cerrar'),
        sePuedeCompartir&&h('button',{className:'btn-v',disabled:cargando,onClick:compartir},'📤 Compartir'),
        imgs.length>0&&h('button',{className:'btn-v',disabled:cargando,onClick:()=>imgs.forEach(descargar)},imgs.length>1?`⬇ Descargar las ${imgs.length}`:'⬇ Descargar'),
        imgs.length>0&&h('button',{className:'btn-c',disabled:cargando,onClick:copiarTexto,title:TEXTO_LINK},copiado?'✓ Copiado':'📋 Copiar texto con el link')
      )
    )
  );
}
