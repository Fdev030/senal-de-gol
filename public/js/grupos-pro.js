// Señal de Gol — Grupos Pro para empresas, clubes y escuelas (D-037, sql/43-grupos-pro.sql).
// El VIP activa el plan a mano cuando la empresa paga; el admin del grupo le pone logo, color, torneos, aprobación
// para entrar y un mensaje fijado. Cuando vence, nada de esto se muestra y el grupo sigue como uno gratis.
import {db,SITIO,useState,useEffect,h} from './config.js';
import {TorneoIcon} from './componentes.js';

const hoy=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Argentina/Buenos_Aires'}); // AAAA-MM-DD
export const COLOR_PRO='#1a7a3c';
export function esPro(g){return !!g&&g.plan==='pro'&&(!g.pro_hasta||g.pro_hasta>=hoy());}
export const COLUMNAS_PRO='plan,pro_hasta,logo_url,color,torneos,aprobar_entradas,mensaje_fijado';
const fmtDia=d=>d?d.split('-').reverse().join('/'):'';

// Logo del grupo Pro (o el ícono de siempre).
export function LogoGrupo({grupo,size=22}){
  const [err,setErr]=useState(false);
  if(esPro(grupo)&&grupo.logo_url&&!err)
    return h('img',{src:grupo.logo_url,alt:'',onError:()=>setErr(true),style:{width:size,height:size,objectFit:'contain',borderRadius:4,flexShrink:0,background:'#fff'}});
  return h('span',{style:{fontSize:size*.8}},'👥');
}

// Encabezado con la marca del grupo y su mensaje fijado (Estadísticas y chat del grupo).
export function MarcaGrupo({grupo}){
  if(!esPro(grupo))return null;
  const color=grupo.color||COLOR_PRO;
  return h('div',{className:'pro-marca',style:{borderColor:color,borderLeftWidth:8}},
    h('div',{className:'pro-marca-cab'},
      h(LogoGrupo,{grupo,size:34}),
      h('div',{style:{flex:1,minWidth:0}},h('div',{className:'pro-marca-nom',style:{color}},grupo.nombre),h('div',{className:'pro-marca-sub'},'⭐ Grupo Pro'))),
    grupo.mensaje_fijado&&h('div',{className:'pro-fijado'},'📌 ',grupo.mensaje_fijado));
}

// ── Panel del admin del grupo (dentro de "Miembros") ──
export function ConfigPro({grupo,torneos,showT,onGuardado}){
  const [f,setF]=useState({logo:grupo.logo_url||'',color:grupo.color||COLOR_PRO,torneos:grupo.torneos||[],aprobar:!!grupo.aprobar_entradas,mensaje:grupo.mensaje_fijado||''});
  const [pedidos,setPedidos]=useState(null);
  const [guardando,setGuardando]=useState(false);
  async function cargarPedidos(){
    const {data}=await db.from('grupo_solicitudes').select('usuario_id,creado_en,usuarios(nombre)').eq('grupo_id',grupo.id).order('creado_en');
    if(data?.length){const {data:r}=await db.rpc('nombres_reales',{p_ids:data.map(p=>p.usuario_id)});data.forEach(p=>{if(p.usuarios)p.usuarios.nombre_real=(r||[]).find(x=>x.id===p.usuario_id)?.nombre_real||'';});}
    setPedidos(data||[]);
  }
  useEffect(()=>{cargarPedidos();},[grupo.id]);

  if(!esPro(grupo))return h('div',{className:'vsec',style:{marginTop:14}},
    h('h4',null,'⭐ Grupo Pro'),
    h('div',{style:{fontSize:12,color:'var(--tx3)'}},grupo.plan==='pro'?`El plan Pro de este grupo venció el ${fmtDia(grupo.pro_hasta)}. Para renovarlo, `:'¿Es el prode de una empresa, un club o una escuela? Con el plan Pro le ponés su logo y sus colores, elegís los torneos y aprobás a los que entran. ',
      h('a',{href:'/empresas.html',target:'_blank',rel:'noopener'},grupo.plan==='pro'?'escribinos':'Conocé los grupos Pro'),'.'));

  async function guardar(){
    const logo=f.logo.trim();
    if(logo&&!/^https:\/\/[^\s"'<>]+$/.test(logo)){showT('⚠ El logo tiene que ser un link que empiece con https://','warning');return;}
    if(f.mensaje.length>300){showT('⚠ El mensaje fijado puede tener hasta 300 letras','warning');return;}
    setGuardando(true);
    const {error}=await db.rpc('config_grupo_pro',{p_grupo:grupo.id,p_logo:logo,p_color:f.color,p_torneos:f.torneos,p_aprobar:f.aprobar,p_mensaje:f.mensaje});
    setGuardando(false);
    if(error){showT('❌ '+error.message,'error');return;}
    showT('✓ Grupo Pro guardado','success');onGuardado&&onGuardado();
  }
  async function responder(p,aceptar){
    const {error}=await db.rpc('responder_solicitud',{p_grupo:grupo.id,p_usuario:p.usuario_id,p_aceptar:aceptar});
    if(error){showT('❌ '+error.message,'error');return;}
    showT(aceptar?`✓ ${p.usuarios?.nombre||'El jugador'} ya es del grupo`:'Pedido rechazado','success');
    cargarPedidos();onGuardado&&onGuardado();
  }
  const marcar=(clave,si)=>setF(x=>({...x,torneos:si?[...x.torneos,clave]:x.torneos.filter(t=>t!==clave)}));

  return h('div',{className:'vsec',style:{marginTop:14}},
    h('h4',null,'⭐ Grupo Pro',grupo.pro_hasta&&h('span',{style:{fontSize:11,color:'var(--tx3)',fontWeight:600,marginLeft:6}},`(hasta el ${fmtDia(grupo.pro_hasta)})`)),
    f.aprobar&&h('div',{style:{marginBottom:12}},
      h('label',{className:'mlbl'},`Pedidos para entrar${pedidos?.length?` (${pedidos.length})`:''}`),
      pedidos===null?h('div',{style:{fontSize:12,color:'var(--tx3)'}},'Cargando...')
      :pedidos.length===0?h('div',{style:{fontSize:12,color:'var(--tx3)'}},'No hay pedidos.')
      :pedidos.map(p=>h('div',{key:p.usuario_id,className:'mg-member-row'},
        h('div',{style:{flex:1}},h('span',{style:{fontWeight:700}},p.usuarios?.nombre||'?'),p.usuarios?.nombre_real&&h('span',{style:{fontSize:11,color:'var(--tx3)',marginLeft:6}},p.usuarios.nombre_real)),
        h('button',{className:'bvip',style:{padding:'4px 10px',fontSize:11},onClick:()=>responder(p,true)},'✓ Aceptar'),
        h('button',{className:'bdel',style:{marginLeft:6},onClick:()=>responder(p,false)},'Rechazar')))),
    h('label',{className:'mlbl'},'Logo (link de la imagen)'),
    h('div',{style:{display:'flex',gap:8,alignItems:'center'}},
      h('input',{className:'mi',style:{flex:1},placeholder:'https://...',value:f.logo,onChange:e=>setF(x=>({...x,logo:e.target.value}))}),
      f.logo.startsWith('https://')&&h('img',{src:f.logo,alt:'',style:{width:34,height:34,objectFit:'contain',marginBottom:11,background:'#fff',borderRadius:6,border:'1px solid var(--bd)'}})),
    h('label',{className:'mlbl'},'Color del grupo'),
    h('div',{style:{display:'flex',gap:8,alignItems:'center',marginBottom:11}},
      h('input',{type:'color',value:f.color,onChange:e=>setF(x=>({...x,color:e.target.value})),style:{width:46,height:32,border:'1px solid var(--bd)',borderRadius:6,padding:2,background:'#fff'}}),
      h('span',{style:{fontSize:12,color:'var(--tx3)'}},f.color)),
    h('label',{className:'mlbl'},'Torneos que cuentan en la tabla del grupo'),
    h('div',{style:{fontSize:11,color:'var(--tx3)',marginBottom:6}},'Si no marcás ninguno, cuentan todos.'),
    h('div',{className:'pro-torneos'},torneos.filter(t=>t.visible!==false).map(t=>h('label',{key:t.clave,className:'pro-torneo'},
      h('input',{type:'checkbox',checked:f.torneos.includes(t.clave),onChange:e=>marcar(t.clave,e.target.checked)}),
      h(TorneoIcon,{icono:t.icono,size:14}),h('span',null,t.nombre)))),
    h('label',{className:'pro-torneo',style:{margin:'12px 0'}},
      h('input',{type:'checkbox',checked:f.aprobar,onChange:e=>setF(x=>({...x,aprobar:e.target.checked}))}),
      h('span',null,'Aprobar a los que quieren entrar (aunque tengan el código)')),
    h('label',{className:'mlbl'},'Mensaje fijado (arriba de la tabla y del chat del grupo)'),
    h('textarea',{className:'mi',rows:2,maxLength:300,placeholder:'Ej: El ganador del torneo se lleva una cena para dos',value:f.mensaje,onChange:e=>setF(x=>({...x,mensaje:e.target.value}))}),
    h('button',{className:'bvip',disabled:guardando,onClick:guardar},guardando?'Guardando...':'💾 Guardar'));
}

// ── Control del VIP (en "Ver Grupos") ──
export function PlanVip({grupo,showT,onCambio}){
  const [hasta,setHasta]=useState(grupo.pro_hasta||'');
  async function cambiar(plan){
    if(plan==='gratis'&&!window.confirm(`¿Sacarle el plan Pro a "${grupo.nombre}"? Deja de ver su logo, sus colores y lo demás.`))return;
    const {error}=await db.rpc('vip_plan_grupo',{p_grupo:grupo.id,p_plan:plan,p_hasta:hasta||null});
    if(error){showT('❌ '+error.message,'error');return;}
    showT(plan==='pro'?`⭐ "${grupo.nombre}" es Pro${hasta?' hasta el '+fmtDia(hasta):''}`:'Plan Pro sacado','success');onCambio&&onCambio();
  }
  const pro=esPro(grupo);
  return h('div',{style:{display:'flex',gap:5,alignItems:'center',flexWrap:'wrap'}},
    pro?h('span',{className:'pro-bdg'},'⭐ PRO'):grupo.plan==='pro'&&h('span',{style:{fontSize:10,color:'var(--dg)',fontWeight:700}},'Pro vencido'),
    h('input',{type:'date',className:'mi',style:{width:132,marginBottom:0,padding:'4px 6px',fontSize:11},title:'Pro hasta (vacío: sin vencimiento)',value:hasta,onChange:e=>setHasta(e.target.value)}),
    h('button',{className:'bvip',style:{padding:'4px 10px',fontSize:11},onClick:()=>cambiar('pro')},pro?'Guardar fecha':'⭐ Hacer Pro'),
    grupo.plan==='pro'&&h('button',{className:'bdel',style:{padding:'4px 10px',fontSize:11},onClick:()=>cambiar('gratis')},'Sacar Pro'));
}

// ── Exportar (Estadísticas de un grupo Pro, para su admin) ──
function bajar(nombre,texto,tipo){
  const url=URL.createObjectURL(new Blob([texto],{type:tipo}));
  const a=document.createElement('a');a.href=url;a.download=nombre;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
const archivo=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase();
// filas: [{nombre,pts,aP,aG,total}] ya ordenadas. Puestos compartidos a igualdad de puntos, como en la tabla.
function conPuestos(filas){let p=0,prev=null;return filas.map(f=>{if(f.pts!==prev){p++; /* 1,1,2: como Estadísticas */prev=f.pts;}return {...f,puesto:f.total>0?p:'—'};});}
export function exportarPlanilla(grupo,titulo,filas){
  const c=v=>{const s=String(v??'');return /[;"\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;};
  const lineas=[['Puesto','Jugador','Puntos','Aciertos','Exactos','Partidos'].join(';'),
    ...conPuestos(filas).map(f=>[f.puesto,f.nombre,f.pts,f.aP,f.aG,f.total].map(c).join(';'))];
  // BOM para que Excel lea bien los acentos; punto y coma porque Excel en español usa la coma para decimales.
  bajar(`tabla-${archivo(grupo.nombre)}-${archivo(titulo)}.csv`,'﻿'+lineas.join('\r\n'),'text/csv;charset=utf-8');
}
export function textoResumen(grupo,titulo,filas){
  const med=['🥇','🥈','🥉'];
  const lista=conPuestos(filas).map(f=>`${f.puesto==='—'?'—':f.puesto<=3?med[f.puesto-1]:f.puesto+'°'} ${f.nombre}: ${f.pts} pts (${f.aG} exacto${f.aG===1?'':'s'})`);
  return [`⚽ ${grupo.nombre} — ${titulo}`,'',...lista,'',`Tabla completa en Señal de Gol: ${SITIO}`].join('\n');
}
