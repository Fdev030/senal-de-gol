// Señal de Gol — Premium de jugadores y cobros con Mercado Pago (D-038, sql/44, funciones pagos y mp-aviso).
// Todo depende de ajustes_cobro.cobros_activos: apagado, no se ve nada para comprar y no rige el tope de grupos.
// El premium nunca da ventaja en los puntos: estadísticas avanzadas, insignia ⭐, temas de colores y grupos sin tope.
import {db,useState,useEffect,h} from './config.js';
import {TorneoIcon} from './componentes.js';
import {calcPts} from './utilidades.js';

const hoy=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Argentina/Buenos_Aires'});
export const esPremium=u=>!!u?.premium_hasta&&u.premium_hasta>=hoy();
const fmtDia=d=>d?d.split('-').reverse().join('/'):'';
export const pesos=n=>'$'+Number(n||0).toLocaleString('es-AR');

// Interruptor y precios (una sola fila; la cambia el VIP).
let ajustesCache=null;
export async function cargarAjustes(forzar){
  if(ajustesCache&&!forzar)return ajustesCache;
  const {data}=await db.from('ajustes_cobro').select('*').maybeSingle();
  ajustesCache=data||{cobros_activos:false};
  return ajustesCache;
}

// Abre el pago de Mercado Pago. tipo: premium | pro_chico | pro_mediano.
export async function pagar(tipo,grupoId,showT){
  showT&&showT('Abriendo Mercado Pago...','success');
  const {data,error}=await db.functions.invoke('pagos',{body:{tipo,grupo_id:grupoId||null}});
  if(error){let m='';try{m=(await error.context.json())?.error||'';}catch(e){}showT&&showT('❌ '+(m||'No se pudo iniciar el pago'),'error');return;}
  if(data?.url)location.href=data.url;
}

// Al volver de Mercado Pago (?pago=ok&ref=...): espera a que llegue el aviso y avisa cómo terminó.
export async function esperarPago(ref,showT,alTerminar){
  for(let i=0;i<12;i++){
    const {data}=await db.from('pagos').select('estado,tipo').eq('id',ref).maybeSingle();
    if(data?.estado==='aprobado'){showT(data.tipo==='premium'?'⭐ ¡Listo! Ya sos premium':'⭐ ¡Listo! Tu grupo ya es Pro','success');alTerminar&&alTerminar();return;}
    if(data?.estado==='rechazado'){showT('❌ El pago no se aprobó','error');return;}
    await new Promise(r=>setTimeout(r,2500));
  }
  showT('⏳ Mercado Pago todavía está procesando el pago. Cuando se apruebe, se activa solo.','warning');
}

export function Insignia({u,size=11}){
  if(!esPremium(u))return null;
  return h('span',{className:'prem-ins',title:'Premium',style:{fontSize:size}},'⭐');
}

// ── Temas de colores (solo premium; se guardan en el navegador) ──
export const TEMAS=[
  {k:'sdg',n:'Verde Señal de Gol',bg:'#0a3d1a',ac:'#1a7a3c'},
  {k:'azul',n:'Azul y oro',bg:'#0b2346',ac:'#1f4fa3'},
  {k:'rojo',n:'Rojo',bg:'#4a0a0f',ac:'#c8102e'},
  {k:'celeste',n:'Celeste',bg:'#0b3550',ac:'#2b86c5'},
  {k:'negro',n:'Negro',bg:'#141414',ac:'#3a3a3a'},
  {k:'violeta',n:'Violeta',bg:'#2a0b45',ac:'#6a1a9a'},
  {k:'naranja',n:'Naranja',bg:'#3f1a00',ac:'#d35400'},
  {k:'bordo',n:'Bordó',bg:'#3a0912',ac:'#8b1c2c'},
];
export function aplicarTema(user){
  const k=esPremium(user)?(localStorage.getItem('sdg_tema')||'sdg'):'sdg';
  const t=TEMAS.find(x=>x.k===k)||TEMAS[0];
  const r=document.documentElement.style;
  if(t.k==='sdg'){r.removeProperty('--bg');r.removeProperty('--ac');}else{r.setProperty('--bg',t.bg);r.setProperty('--ac',t.ac);}
}

// ── Estadísticas avanzadas ──
// Pronósticos con resultado de un jugador (de a 1000 filas), con torneo, fecha y horario del partido.
async function pronosticosDe(uid){
  let filas=[];
  for(let d=0;d<50000;d+=1000){
    const {data,error}=await db.from('pronosticos').select('goles_local,goles_visitante,es_blanco,torneo_clave,partidos(goles_local,goles_visitante,horario,fechas(numero))')
      .eq('usuario_id',uid).order('id').range(d,d+999);
    if(error)break;filas=filas.concat(data||[]);if(!data||data.length<1000)break;
  }
  return filas.filter(p=>!p.es_blanco&&p.partidos&&p.partidos.goles_local!=null&&p.partidos.goles_visitante!=null)
    .map(p=>({t:p.torneo_clave,f:p.partidos.fechas?.numero,h:p.partidos.horario||'',pts:calcPts(p,p.partidos),ex:p.goles_local===p.partidos.goles_local&&p.goles_visitante===p.partidos.goles_visitante}));
}
// Nota: los randoms que no suman (más de 3 por temporada) se cuentan igual acá; la tabla oficial es Estadísticas.
function resumir(lista){
  const porT={},porF={};
  lista.forEach(p=>{
    const t=(porT[p.t]=porT[p.t]||{n:0,pts:0,ac:0,ex:0});t.n++;t.pts+=p.pts;if(p.pts>0)t.ac++;if(p.ex)t.ex++;
    const k=p.t+'|'+p.f;(porF[k]=porF[k]||{t:p.t,f:p.f,pts:0,n:0});porF[k].pts+=p.pts;porF[k].n++;
  });
  const orden=[...lista].sort((a,b)=>a.h.localeCompare(b.h));
  let racha=0,mejor=0;orden.forEach(p=>{if(p.pts>0){racha++;mejor=Math.max(mejor,racha);}else racha=0;});
  const fechas=Object.values(porF).filter(f=>f.n>=3);
  const total=lista.length,ac=lista.filter(p=>p.pts>0).length;
  return {total,pts:lista.reduce((s,p)=>s+p.pts,0),ac,ex:lista.filter(p=>p.ex).length,efect:total?Math.round(ac*100/total):0,
    rachaActual:racha,mejorRacha:mejor,porT,
    mejorFecha:fechas.reduce((m,f)=>!m||f.pts>m.pts?f:m,null),peorFecha:fechas.reduce((m,f)=>!m||f.pts<m.pts?f:m,null)};
}

export function EstadisticasAvanzadas({user,torneos,cargarUsuarios}){
  const [mio,setMio]=useState(null);
  const [rival,setRival]=useState(null);
  const [rivalId,setRivalId]=useState('');
  const [busca,setBusca]=useState('');
  const [opciones,setOpciones]=useState([]);
  useEffect(()=>{pronosticosDe(user.id).then(l=>setMio(resumir(l)));},[user.id]);
  useEffect(()=>{if(!rivalId){setRival(null);return;}setRival('cargando');pronosticosDe(rivalId).then(l=>setRival(resumir(l)));},[rivalId]);
  useEffect(()=>{
    const q=busca.trim();if(q.length<2){setOpciones([]);return;}
    const t=setTimeout(async()=>{const {data}=await db.from('usuarios').select('id,nombre').ilike('nombre',`%${q.replace(/[%_]/g,'')}%`).neq('id',user.id).limit(8);setOpciones(data||[]);},300);
    return ()=>clearTimeout(t);
  },[busca]);
  const nomT=k=>torneos.find(t=>t.clave===k);
  const fechaTxt=f=>f?`${nomT(f.t)?.nombre||f.t} · ${nomT(f.t)?.label_fecha||'Fecha'} ${f.f}: ${f.pts} pts`:'—';
  if(!mio)return h('div',{className:'empty'},h('span',{className:'spin'}),'Calculando...');
  const r=rival&&rival!=='cargando'?rival:null;
  const fila=(lbl,a,b)=>h('tr',null,h('td',null,lbl),h('td',{className:'c'},h('b',null,a)),rivalId&&h('td',{className:'c'},r?b:'…'));
  return h('div',null,
    h('div',{className:'prem-kpis'},
      [['Efectividad',mio.efect+'%'],['Racha actual',mio.rachaActual],['Mejor racha',mio.mejorRacha],['Exactos',mio.ex]].map(([l,v])=>h('div',{key:l,className:'prem-kpi'},h('div',{className:'prem-kpi-v'},v),h('div',{className:'prem-kpi-l'},l)))),
    h('div',{className:'vsec'},
      h('h4',null,'📅 Fechas'),
      h('div',{style:{fontSize:13,lineHeight:1.8}},h('div',null,'🔥 Mejor: ',h('b',null,fechaTxt(mio.mejorFecha))),h('div',null,'🥶 Peor: ',h('b',null,fechaTxt(mio.peorFecha)))),
      h('div',{style:{fontSize:11,color:'var(--tx3)',marginTop:4}},'Fechas con 3 partidos o más. La racha cuenta partidos seguidos con puntos.')),
    h('div',{className:'vsec'},
      h('h4',null,'🏆 Por torneo'),
      Object.keys(mio.porT).length===0?h('div',{style:{fontSize:12,color:'var(--tx3)'}},'Todavía no hay partidos con resultado.')
      :h('div',{className:'stbl'},h('table',null,
        h('thead',null,h('tr',null,h('th',null,'Torneo'),h('th',{className:'c'},'Pts'),h('th',{className:'c'},'Efectividad'),h('th',{className:'c'},'Exactos'))),
        h('tbody',null,Object.entries(mio.porT).sort((a,b)=>b[1].pts-a[1].pts).map(([k,t])=>h('tr',{key:k},
          h('td',null,h('span',{style:{display:'inline-flex',gap:5,alignItems:'center'}},h(TorneoIcon,{icono:nomT(k)?.icono,size:14}),nomT(k)?.nombre||k)),
          h('td',{className:'c'},h('span',{className:'pts-n'},t.pts)),h('td',{className:'c'},Math.round(t.ac*100/t.n)+'%'),h('td',{className:'c'},`${t.ex}/${t.n}`))))))),
    h('div',{className:'vsec'},
      h('h4',null,'🆚 Comparate con otro jugador'),
      h('input',{className:'mi',placeholder:'Buscá un usuario',value:busca,onChange:e=>{setBusca(e.target.value);}}),
      opciones.length>0&&h('div',{className:'prem-opciones'},opciones.map(o=>h('button',{key:o.id,className:'bol',style:{fontSize:12,padding:'5px 10px'},onClick:()=>{setRivalId(o.id);setBusca(o.nombre);setOpciones([]);}},o.nombre))),
      rivalId&&h('div',{className:'stbl',style:{marginTop:8}},h('table',null,
        h('thead',null,h('tr',null,h('th',null,''),h('th',{className:'c'},'Vos'),h('th',{className:'c'},busca||'Rival'))),
        h('tbody',null,fila('Puntos',mio.pts,r?.pts),fila('Efectividad',mio.efect+'%',r?.efect+'%'),fila('Exactos',mio.ex,r?.ex),fila('Mejor racha',mio.mejorRacha,r?.mejorRacha),fila('Partidos',mio.total,r?.total))))));
}

// ── Pantalla ⭐ Premium ──
export function PremiumPage({user,torneos,ajustes,showT,cargarUsuarios}){
  const [tema,setTema]=useState(()=>localStorage.getItem('sdg_tema')||'sdg');
  const premium=esPremium(user);
  if(!premium)return h('div',null,
    h('div',{className:'prem-hero'},
      h('div',{className:'prem-hero-t'},'⭐ Señal de Gol Premium'),
      h('div',{className:'prem-hero-s'},'Más para los que viven el prode. Nunca da ventaja en los puntos.'),
      h('div',{className:'prem-precio'},pesos(ajustes?.precio_premium),h('small',null,' por temporada (hasta el 31/12)'))),
    h('div',{className:'prem-ventajas'},
      [['📈','Estadísticas avanzadas','Efectividad por torneo, rachas, tu mejor y peor fecha, y comparate con quien quieras.'],
       ['⭐','Insignia','Una estrella al lado de tu nombre en las tablas, el chat y tu tarjeta.'],
       ['🎨','Temas de colores','Elegí el color de la app.'],
       ['👥','Grupos sin tope',`Sin premium se puede estar en hasta ${ajustes?.tope_grupos_gratis||3} grupos.`]]
      .map(([i,t,d])=>h('div',{key:t,className:'prem-ventaja'},h('div',{className:'prem-v-i'},i),h('div',null,h('b',null,t),h('div',null,d))))),
    h('button',{className:'prem-btn',onClick:()=>pagar('premium',null,showT)},`Pagar ${pesos(ajustes?.precio_premium)} con Mercado Pago`),
    h('div',{style:{fontSize:11,color:'rgba(255,255,255,.75)',marginTop:8,textAlign:'center'}},'Pago único: no se renueva solo. Al terminar la temporada seguís jugando gratis como siempre. ',h('a',{href:'/terminos.html#arrepentimiento',target:'_blank',style:{color:'#fff'}},'Condiciones y botón de arrepentimiento'),'.'));
  return h('div',null,
    h('div',{className:'prem-hero'},h('div',{className:'prem-hero-t'},'⭐ Sos premium'),h('div',{className:'prem-hero-s'},`Hasta el ${fmtDia(user.premium_hasta)}. ¡Gracias por bancar Señal de Gol!`),h('div',{style:{fontSize:11,marginTop:4}},h('a',{href:'/terminos.html#arrepentimiento',target:'_blank',style:{color:'#fff'}},'Botón de arrepentimiento'))),
    h('div',{className:'vsec'},
      h('h4',null,'🎨 Tema de colores'),
      h('div',{className:'prem-temas'},TEMAS.map(t=>h('button',{key:t.k,className:`prem-tema${tema===t.k?' on':''}`,onClick:()=>{setTema(t.k);localStorage.setItem('sdg_tema',t.k);aplicarTema(user);}},
        h('span',{className:'prem-tema-c',style:{background:`linear-gradient(135deg,${t.ac},${t.bg})`}}),t.n)))),
    h(EstadisticasAvanzadas,{user,torneos,cargarUsuarios}));
}

// ── Panel del VIP: interruptor, precios y pagos ──
export function PagosVip({showT}){
  const [aj,setAj]=useState(null);
  const [pagos,setPagos]=useState([]);
  async function cargar(){
    setAj(await cargarAjustes(true));
    const {data}=await db.from('pagos').select('id,tipo,monto,estado,hasta,creado_en,usuarios(nombre),grupos(nombre)').order('creado_en',{ascending:false}).limit(100);
    setPagos(data||[]);
  }
  useEffect(()=>{cargar();},[]);
  if(!aj)return h('div',{className:'empty'},h('span',{className:'spin'}),'Cargando...');
  async function guardar(cambios,msg){
    const {error}=await db.from('ajustes_cobro').update({...cambios,actualizado_en:new Date().toISOString()}).eq('id',true);
    if(error){showT('❌ '+error.message,'error');return;}
    showT(msg||'✓ Guardado','success');cargar();
  }
  const aprobados=pagos.filter(p=>p.estado==='aprobado');
  const NOM={premium:'⭐ Premium',pro_chico:'Grupo Pro Chico',pro_mediano:'Grupo Pro Mediano'};
  return h('div',null,
    h('div',{className:'vsec'},
      h('h4',null,'💳 Cobros con Mercado Pago'),
      h('div',{style:{fontSize:13,fontWeight:700,marginBottom:8,color:aj.cobros_activos?'var(--ac)':'var(--dg)'}},aj.cobros_activos?'✅ Prendidos: se puede pagar y rige el tope de grupos':'⏸ Apagados: nadie ve nada para comprar'),
      h('div',{style:{fontSize:11,color:'var(--tx3)',marginBottom:8}},'Prendelos solo con el monotributo hecho y los secretos de Mercado Pago cargados en las funciones pagos y mp-aviso.'),
      h('button',{className:aj.cobros_activos?'bdel':'bvip',onClick:()=>{if(window.confirm(aj.cobros_activos?'¿Apagar los cobros?':'¿Prender los cobros? Desde ahora se puede pagar y rige el tope de grupos.'))guardar({cobros_activos:!aj.cobros_activos},aj.cobros_activos?'Cobros apagados':'✅ Cobros prendidos');}},aj.cobros_activos?'Apagar cobros':'Prender cobros')),
    h('div',{className:'vsec'},
      h('h4',null,'💲 Precios'),
      h(Precios,{aj,guardar})),
    h('div',{className:'vsec'},
      h('h4',null,`🧾 Pagos (${aprobados.length} aprobados · ${pesos(aprobados.reduce((s,p)=>s+p.monto,0))})`),
      pagos.length===0?h('div',{style:{fontSize:12,color:'var(--tx3)'}},'Todavía no hay pagos.')
      :h('div',{className:'admin-tbl'},h('table',null,
        h('thead',null,h('tr',null,h('th',null,'Fecha'),h('th',null,'Quién'),h('th',null,'Qué'),h('th',null,'Monto'),h('th',null,'Estado'))),
        h('tbody',null,pagos.map(p=>h('tr',{key:p.id},
          h('td',null,new Date(p.creado_en).toLocaleDateString('es-AR')),h('td',null,p.usuarios?.nombre||'?'),
          h('td',null,NOM[p.tipo],p.grupos?.nombre?` · ${p.grupos.nombre}`:''),h('td',null,pesos(p.monto)),
          h('td',null,{aprobado:'✅ Aprobado',pendiente:'⏳ Pendiente',rechazado:'❌ Rechazado',devuelto:'↩ Devuelto'}[p.estado]))))))));
}
function Precios({aj,guardar}){
  const [f,setF]=useState({precio_premium:aj.precio_premium,precio_pro_chico:aj.precio_pro_chico,precio_pro_mediano:aj.precio_pro_mediano,tope_grupos_gratis:aj.tope_grupos_gratis,...(aj.precio_sponsor_grupo!=null?{precio_sponsor_grupo:aj.precio_sponsor_grupo}:{})});
  const campo=(k,l)=>h('div',{style:{flex:'1 1 140px'}},h('label',{className:'mlbl'},l),h('input',{className:'mi',type:'number',min:1,value:f[k],onChange:e=>setF(x=>({...x,[k]:e.target.value}))}));
  return h('div',null,
    h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},campo('precio_premium','Premium ($)'),campo('precio_pro_chico','Pro Chico ($)'),campo('precio_pro_mediano','Pro Mediano ($)'),campo('tope_grupos_gratis','Tope de grupos gratis'),f.precio_sponsor_grupo!=null&&campo('precio_sponsor_grupo','Sponsor de grupo ($)')),
    h('div',{style:{fontSize:11,color:'var(--tx3)',marginBottom:8}},'Si cambiás los precios del Pro o del sponsor de grupo, cambialos también en empresas.html. El sponsor de grupo se cobra a mano (lo activás en 🤝 Sponsors cuando paga).'),
    h('button',{className:'bvip',onClick:()=>{const n=Object.fromEntries(Object.entries(f).map(([k,v])=>[k,Math.round(Number(v))]));if(Object.values(n).some(v=>!(v>0))){return;}guardar(n,'✓ Precios guardados');}},'💾 Guardar precios'));
}

// ── Comprar o renovar el plan Pro de un grupo (admin del grupo, en Miembros) ──
export function ComprarPro({grupo,miembros,ajustes,showT}){
  if(!ajustes?.cobros_activos)return null;
  if(grupo.plan==='pro'&&!grupo.pro_hasta)return null; // Pro sin vencimiento, activado a mano por el VIP
  const vigente=grupo.plan==='pro'&&grupo.pro_hasta>=hoy();
  const finTemp=(Number(hoy().slice(0,4))+(hoy().slice(5,7)==='12'?1:0))+'-12-31';
  if(vigente&&grupo.pro_hasta>=finTemp)return null; // ya tiene pagada la temporada en venta
  const planes=[['pro_chico','Chico',30,ajustes.precio_pro_chico],['pro_mediano','Mediano',100,ajustes.precio_pro_mediano]];
  return h('div',{className:'vsec',style:{marginTop:14}},
    h('h4',null,vigente?'⭐ Renovar el plan Pro':'⭐ Pasar el grupo a Pro'),
    h('div',{style:{fontSize:12,color:'var(--tx3)',marginBottom:8}},vigente?`Vence el ${fmtDia(grupo.pro_hasta)}. Si pagás, queda Pro hasta el 31/12 de la temporada que corresponda.`:'Logo y color del grupo, torneos elegidos, aprobar entradas, mensaje fijado, planilla de resultados y sin publicidad. Pago único por temporada.'),
    h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},planes.map(([tipo,n,tope,precio])=>{
      const entra=(miembros||0)<=tope;
      return h('button',{key:tipo,className:'bvip',disabled:!entra,title:entra?'':`El grupo tiene ${miembros} jugadores`,onClick:()=>pagar(tipo,grupo.id,showT)},`${n} (hasta ${tope}) · ${pesos(precio)}`);
    })),
    h('div',{style:{fontSize:11,color:'var(--tx3)',marginTop:6}},'¿Más de 100 jugadores? Escribinos desde ',h('a',{href:'/empresas.html',target:'_blank'},'la página para empresas'),'. ',h('a',{href:'/terminos.html#arrepentimiento',target:'_blank'},'Condiciones y botón de arrepentimiento'),'.'));
}

// Traduce los errores de tope de la base a un mensaje para el jugador.
export function mensajeTope(msg){
  if(/TOPE_GRUPOS/.test(msg||''))return (msg.split('TOPE_GRUPOS: ')[1]||'Llegaste al tope de grupos')+'. Con ⭐ Premium no hay tope.';
  if(/TOPE_PRO/.test(msg||''))return msg.split('TOPE_PRO: ')[1]||'El grupo llegó al tope de su plan';
  return null;
}
