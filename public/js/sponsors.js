// Señal de Gol — Sponsors (D-036, sql/42): la banda que se muestra y el panel del VIP para cargarlos.
// Un solo sponsor por lugar, el más específico: de la fecha, si no del torneo, si no el general.
// Lugares: 'fecha' (fecha cerrada), 'tabla' (tabla de posiciones) y 'publica' (tabla pública del grupo).
import {db,useState,useEffect,h} from './config.js';
import {cargarAjustes,pesos} from './premium.js';
import {esPro} from './grupos-pro.js';

const hoyAR=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Argentina/Buenos_Aires'});
const CAMPOS='id,nombre,logo_url,link,alcance,torneo_id,fecha_numero,grupo_id,estado,desde,hasta,activo,creado_en,torneos(clave)';

// Una sola consulta cada 10 minutos para toda la página.
let cache=null,cacheEn=0;
export function cargarSponsors(forzar){
  if(!forzar&&cache&&Date.now()-cacheEn<600000)return cache;
  cacheEn=Date.now();
  cache=db.from('sponsors').select(CAMPOS).order('creado_en').then(({data,error})=>{
    if(error){console.warn('sponsors',error.message);cacheEn=0;return [];}
    return data||[];
  });
  return cache;
}

const vigente=(s,hoy)=>s.activo&&s.estado!=='pedido'&&s.estado!=='rechazado'&&(!s.desde||s.desde<=hoy)&&(!s.hasta||s.hasta>=hoy);

// Viendo un grupo, su sponsor propio va primero (D-039). soloGrupo: grupos Pro, que no muestran sponsors de terceros.
export function elegirSponsor(lista,{torneoId,torneoClave,fecha,grupoId,soloGrupo}){
  const hoy=hoyAR();
  const deTorneo=s=>(torneoId&&s.torneo_id===torneoId)||(torneoClave&&s.torneos?.clave===torneoClave);
  const v=lista.filter(s=>vigente(s,hoy));
  const delGrupo=grupoId?v.find(s=>s.alcance==='grupo'&&s.grupo_id===grupoId):null;
  if(delGrupo||soloGrupo)return delGrupo||null;
  return v.find(s=>s.alcance==='fecha'&&deTorneo(s)&&fecha!=null&&s.fecha_numero===Number(fecha))
    ||v.find(s=>s.alcance==='torneo'&&deTorneo(s))
    ||v.find(s=>s.alcance==='general')
    ||null;
}

// Cuenta una vista por sesión, sponsor y lugar (y cada clic). La base no cuenta al VIP.
function contar(s,lugar,tipo){
  if(tipo==='vista'){
    const k=`sdg_sp_${s.id}_${lugar}`;
    try{if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,'1');}catch(e){}
  }
  db.rpc('sponsor_contar',{s:s.id,lugar,tipo}).then(({error})=>{if(error)console.warn('sponsor_contar',error.message);});
}

function Banda({s,lugar,oscuro}){
  const cont=[
    h('span',{key:'e',className:'sp-etq'},'Sponsor'),
    s.logo_url&&h('img',{key:'l',className:'sp-logo',src:s.logo_url,alt:'',loading:'lazy'}),
    h('span',{key:'t',className:'sp-txt'},lugar==='fecha'?'Esta fecha te la trae ':'Te la trae ',h('b',null,s.nombre)),
  ];
  const cls=`sp${oscuro?' sp-oscuro':''}`;
  if(!s.link)return h('div',{className:cls},cont);
  return h('a',{className:cls,href:s.link,target:'_blank',rel:'sponsored noopener',onClick:()=>contar(s,lugar,'clic')},cont);
}

export function SponsorBanda({lugar,torneoId,torneoClave,fecha,grupoId,soloGrupo,fijo,oscuro}){
  const [lista,setLista]=useState(null);
  useEffect(()=>{if(fijo!==undefined)return;let vivo=true;cargarSponsors().then(l=>{if(vivo)setLista(l);});return()=>{vivo=false;};},[]);
  // fijo: el sponsor ya elegido (la tabla pública lo recibe de su función); null = ninguno.
  const s=fijo!==undefined?fijo:lista&&elegirSponsor(lista,{torneoId,torneoClave,fecha,grupoId,soloGrupo});
  useEffect(()=>{if(s)contar(s,lugar,'vista');},[s?.id,lugar]);
  return s?h(Banda,{s,lugar,oscuro}):null;
}

// ══ Panel del VIP ══
const VACIO={id:null,nombre:'',logo_url:'',link:'',alcance:'general',torneo_id:'',fecha_numero:'',grupo_id:null,desde:'',hasta:'',activo:true};
const fmtN=n=>(n??0).toLocaleString('es-AR');
const fmtDia=d=>d?new Date(d+'T12:00:00').toLocaleDateString('es-AR',{day:'numeric',month:'numeric',year:'2-digit'}):'';
const LUGARES={fecha:'fecha cerrada',tabla:'tabla de posiciones',publica:'tablas públicas',aviso:'avisos al celular de cierre de fecha'};
const CAMPOS_VIP='id,nombre,logo_url,link,alcance,torneo_id,fecha_numero,grupo_id,estado,desde,hasta,activo,creado_en,pedido_logo,pedido_nota,respuesta,grupos(nombre,plan,pro_hasta),usuarios(nombre)';

export function SponsorsPanel({torneos,showT}){
  const [lista,setLista]=useState(null);
  const [nums,setNums]=useState({});
  const [form,setForm]=useState(null);
  const [err,setErr]=useState('');
  const [copiado,setCopiado]=useState('');

  async function cargar(){
    cargarSponsors(true);
    const {data:l,error:el}=await db.from('sponsors').select(CAMPOS_VIP).order('creado_en',{ascending:false});
    if(el){console.warn('sponsors',el.message);setLista([]);return;}
    setLista(l||[]);
    const {data,error}=await db.from('sponsor_numeros').select('sponsor_id,lugar,vistas,clics');
    if(error){console.warn('sponsor_numeros',error.message);return;}
    const n={};
    for(const r of data||[]){
      const x=n[r.sponsor_id]||(n[r.sponsor_id]={vistas:0,clics:0,lugares:{}});
      x.vistas+=r.vistas;x.clics+=r.clics;
      const y=x.lugares[r.lugar]||(x.lugares[r.lugar]={vistas:0,clics:0});y.vistas+=r.vistas;y.clics+=r.clics;
    }
    setNums(n);
  }
  useEffect(()=>{cargar();},[]);

  const set=(k,v)=>{setForm({...form,[k]:v});setErr('');};
  async function guardar(){
    const f=form;
    if(!f.nombre.trim())return setErr('Poné el nombre del sponsor.');
    if(f.logo_url&&!/^https:\/\/res\.cloudinary\.com\//.test(f.logo_url.trim()))return setErr('El logo tiene que ser un link de Cloudinary (https://res.cloudinary.com/...).');
    if(f.link&&!/^https:\/\//.test(f.link.trim()))return setErr('El link tiene que empezar con https://');
    if(f.alcance!=='general'&&f.alcance!=='grupo'&&!f.torneo_id)return setErr('Elegí el torneo.');
    if(f.alcance==='fecha'&&!(Number(f.fecha_numero)>0))return setErr('Poné el número de fecha.');
    if(f.desde&&f.hasta&&f.desde>f.hasta)return setErr('"Desde" tiene que ser antes que "hasta".');
    const fila={nombre:f.nombre.trim(),logo_url:f.logo_url.trim()||null,link:f.link.trim()||null,alcance:f.alcance,
      torneo_id:f.alcance==='general'||f.alcance==='grupo'?null:f.torneo_id,fecha_numero:f.alcance==='fecha'?Number(f.fecha_numero):null,
      grupo_id:f.alcance==='grupo'?f.grupo_id:null,desde:f.desde||null,hasta:f.hasta||null,activo:!!f.activo};
    if(f.aprobando)Object.assign(fila,{estado:'aprobado',respuesta:null});
    const {error}=f.id?await db.from('sponsors').update(fila).eq('id',f.id):await db.from('sponsors').insert(fila);
    if(error){setErr('No se pudo guardar: '+error.message);return;}
    setForm(null);showT(f.aprobando?'✅ Sponsor aprobado: ya se ve en el grupo':'✓ Sponsor guardado','success');cargar();
  }
  // Pedidos de sponsor de grupo (D-039): aprobar abre el formulario (para subir el logo a Cloudinary); rechazar pide el motivo.
  // En los grupos Pro es gratis: se muestra enseguida. Si no, "Activo" se marca cuando se acredita el pago.
  function aprobar(s){setForm({...VACIO,...s,aprobando:true,activo:!!(s.grupos&&esPro(s.grupos)),logo_url:s.logo_url||'',link:s.link||'',torneo_id:'',fecha_numero:'',desde:s.desde||'',hasta:s.hasta||''});setErr('');scrollTo({top:0,behavior:'smooth'});}
  async function rechazar(s){
    const motivo=window.prompt(`¿Por qué no se aprueba "${s.nombre}"? (le llega al admin del grupo; podés dejarlo vacío)`,'');
    if(motivo===null)return;
    const {error}=await db.from('sponsors').update({estado:'rechazado',activo:false,respuesta:motivo.trim().slice(0,300)||null}).eq('id',s.id);
    if(error){showT('❌ No se pudo rechazar','error');return;}
    showT('Pedido rechazado','success');cargar();
  }
  async function borrar(s){
    if(!window.confirm(`¿Borrar el sponsor "${s.nombre}"? También se borran sus números.`))return;
    const {error}=await db.from('sponsors').delete().eq('id',s.id);
    if(error){showT('❌ No se pudo borrar','error');return;}
    showT('🗑 Sponsor borrado','success');cargar();
  }
  const dondeTxt=s=>{
    const t=torneos.find(x=>x.id===s.torneo_id)?.nombre||'torneo borrado';
    if(s.alcance==='grupo')return `Grupo ${s.grupos?.nombre||'borrado'}`;
    if(s.alcance==='general')return 'Toda la app';
    if(s.alcance==='torneo')return t;
    return `${t} · Fecha ${s.fecha_numero}`;
  };
  const periodo=s=>s.desde||s.hasta?`${s.desde?'del '+fmtDia(s.desde):''}${s.hasta?' al '+fmtDia(s.hasta):''}`.trim():'sin fecha de fin';
  async function copiarInforme(s){
    const n=nums[s.id]||{vistas:0,clics:0,lugares:{}};
    const det=Object.entries(n.lugares).map(([l,x])=>l==='aviso'?`- En ${LUGARES.aviso}: llegó en ${fmtN(x.vistas)} avisos`:`- En ${LUGARES[l]||l}: ${fmtN(x.vistas)} vistas, ${fmtN(x.clics)} clics`).join('\n');
    const txt=`Informe para ${s.nombre} — Señal de Gol\nDónde: ${dondeTxt(s)} (${periodo(s)})\nTu marca se vio ${fmtN(n.vistas)} veces y la tocaron ${fmtN(n.clics)} veces.${det?'\n'+det:''}\n(Cada persona cuenta una vez por visita.)`;
    try{await navigator.clipboard.writeText(txt);setCopiado(s.id);setTimeout(()=>setCopiado(''),2000);}catch(e){window.prompt('Copiá el informe:',txt);}
  }

  const hoy=hoyAR();
  const pedidos=(lista||[]).filter(s=>s.estado==='pedido');
  return h('div',{className:'pg'},
    h('div',{className:'stitle',style:{color:'#d9aefb'}},'🤝 SPONSORS'),
    h('div',{className:'ssub'},'Se muestra uno por lugar: el del grupo (si lo pidió su admin y lo aprobaste), si no el de la fecha, si no el del torneo, si no el general. Aparece en la fecha cerrada, la tabla de posiciones, las tablas públicas y el aviso al celular de "cierra en menos de 1 hora" (los de grupo, solo en su grupo); nunca mientras se pronostica. Rubros que no: apuestas, alcohol y política.'),
    !form&&pedidos.length>0&&h('div',{className:'vsec'},
      h('h4',null,`🙋 Pedidos de sponsor de grupo (${pedidos.length})`),
      h('div',{style:{fontSize:12,color:'var(--tx3)',marginBottom:8}},'Los pide el admin del grupo. Revisá el rubro (nada de apuestas, alcohol ni política). Al aprobar, subí el logo a Cloudinary y pegá ese link.'),
      pedidos.map(s=>h('div',{key:s.id,className:'sp-item'},
        h('div',{style:{fontWeight:800}},s.nombre,h('span',{style:{fontWeight:600,fontSize:12,color:'var(--tx3)'}},` · ${s.grupos?.nombre||'grupo'} · pedido por ${s.usuarios?.nombre||'?'}`)),
        s.link&&h('div',{style:{fontSize:12}},'Link: ',h('a',{href:s.link,target:'_blank',rel:'noopener'},s.link)),
        s.pedido_logo&&h('div',{style:{fontSize:12}},'Logo: ',h('a',{href:s.pedido_logo,target:'_blank',rel:'noopener'},'ver la imagen')),
        (s.desde||s.hasta)&&h('div',{style:{fontSize:12}},'Período: ',periodo(s)),
        s.pedido_nota&&h('div',{style:{fontSize:12,fontStyle:'italic'}},`"${s.pedido_nota}"`),
        h('div',{style:{display:'flex',gap:6,marginTop:8}},
          h('button',{className:'sp-btn',onClick:()=>aprobar(s)},'✅ Aprobar'),
          h('button',{className:'sp-btn sp-btn-x',onClick:()=>rechazar(s)},'❌ Rechazar'))))),
    !form&&h('button',{className:'bvip',style:{marginBottom:14},onClick:()=>{setForm({...VACIO});setErr('');}},'➕ Nuevo sponsor'),
    form&&h('div',{className:'vsec'},
      h('h4',null,form.aprobando?'Aprobar sponsor de grupo':form.id?'Editar sponsor':'Nuevo sponsor'),
      form.aprobando&&h('div',{style:{fontSize:12,marginBottom:6,fontWeight:700,color:'var(--vi)'}},form.activo?'Grupo Pro: el sponsor de grupo está incluido, se muestra enseguida.':'Se cobra por temporada (precio en 💳 Pagos). Dejá "Activo" sin marcar hasta que pague; al aprobarlo, al admin le llega un aviso de que le vas a escribir.'),
      form.aprobando&&form.pedido_logo&&h('div',{style:{fontSize:12,marginBottom:6}},'Logo que mandó el admin: ',h('a',{href:form.pedido_logo,target:'_blank',rel:'noopener'},'abrir para bajarlo'),' (subilo a Cloudinary y pegá el link abajo).'),
      err&&h('div',{className:'mdl-err'},err),
      h('label',{className:'mlbl'},'Nombre'),h('input',{className:'mi',value:form.nombre,maxLength:60,placeholder:'Ej: Parrilla Don José',onChange:e=>set('nombre',e.target.value)}),
      h('label',{className:'mlbl'},'Logo (link de Cloudinary, opcional)'),h('input',{className:'mi',value:form.logo_url,placeholder:'https://res.cloudinary.com/...',onChange:e=>set('logo_url',e.target.value)}),
      h('label',{className:'mlbl'},'Link al tocarlo (opcional)'),h('input',{className:'mi',value:form.link,placeholder:'https://instagram.com/...',onChange:e=>set('link',e.target.value)}),
      h('label',{className:'mlbl'},'Dónde'),
      form.alcance==='grupo'?h('div',{style:{fontSize:13,fontWeight:700,marginBottom:10}},`👥 Solo en el grupo ${form.grupos?.nombre||''}`)
      :h('select',{className:'mse',value:form.alcance,onChange:e=>set('alcance',e.target.value)},
        h('option',{value:'general'},'Toda la app'),h('option',{value:'torneo'},'Un torneo'),h('option',{value:'fecha'},'Una fecha de un torneo')),
      form.alcance!=='general'&&form.alcance!=='grupo'&&h('select',{className:'mse',value:form.torneo_id,onChange:e=>set('torneo_id',e.target.value)},
        h('option',{value:''},'Elegí el torneo'),torneos.map(t=>h('option',{key:t.id,value:t.id},t.nombre))),
      form.alcance==='fecha'&&h('input',{className:'mi',type:'number',min:1,value:form.fecha_numero,placeholder:'Número de fecha',onChange:e=>set('fecha_numero',e.target.value)}),
      h('div',{style:{display:'flex',gap:8}},
        h('div',{style:{flex:1}},h('label',{className:'mlbl'},'Desde (opcional)'),h('input',{className:'mi',type:'date',value:form.desde||'',onChange:e=>set('desde',e.target.value)})),
        h('div',{style:{flex:1}},h('label',{className:'mlbl'},'Hasta (opcional)'),h('input',{className:'mi',type:'date',value:form.hasta||'',onChange:e=>set('hasta',e.target.value)}))),
      h('label',{style:{display:'flex',alignItems:'center',gap:8,fontSize:13,fontWeight:600,marginBottom:10,cursor:'pointer'}},h('input',{type:'checkbox',checked:!!form.activo,onChange:e=>set('activo',e.target.checked)}),'Activo'),
      form.nombre.trim()&&h('div',null,h('div',{className:'mlbl'},'Así se ve'),h(Banda,{s:{...form,nombre:form.nombre.trim(),logo_url:form.logo_url.trim()||null,link:null},lugar:form.alcance==='fecha'?'fecha':'tabla'})),
      h('div',{className:'mda'},h('button',{className:'btn-c',onClick:()=>setForm(null)},'Cancelar'),h('button',{className:'btn-g',onClick:guardar},form.aprobando?'Aprobar y mostrar':'Guardar'))),
    lista===null?h('div',{className:'empty'},h('span',{className:'spin'}),'Cargando...')
    :lista.filter(s=>s.estado!=='pedido').length===0?h('div',{className:'empty'},h('p',null,'Todavía no hay sponsors.'))
    :h('div',{className:'sp-lista'},lista.filter(s=>s.estado!=='pedido').map(s=>{
      const n=nums[s.id]||{vistas:0,clics:0};
      const estado=s.estado==='rechazado'?'Rechazado':!s.activo?'Pausado':vigente(s,hoy)?'Se muestra':(s.desde&&s.desde>hoy?'Todavía no empieza':'Terminó');
      return h('div',{key:s.id,className:'sp-item'},
        h('div',{style:{display:'flex',alignItems:'center',gap:10}},
          s.logo_url&&h('img',{className:'sp-logo',src:s.logo_url,alt:''}),
          h('div',{style:{flex:1,minWidth:0}},
            h('div',{style:{fontWeight:800}},s.nombre,' ',h('span',{className:`sp-estado${estado==='Se muestra'?' on':''}`},estado)),
            h('div',{style:{fontSize:12,color:'var(--tx3)'}},`${dondeTxt(s)} · ${periodo(s)}`),
            h('div',{style:{fontSize:12,color:'var(--tx2)',fontWeight:600}},`👁 ${fmtN(n.vistas)} vistas · 👆 ${fmtN(n.clics)} clics`))),
        h('div',{style:{display:'flex',gap:6,marginTop:8,flexWrap:'wrap'}},
          h('button',{className:'sp-btn',onClick:()=>{setForm({...VACIO,...s,logo_url:s.logo_url||'',link:s.link||'',torneo_id:s.torneo_id||'',fecha_numero:s.fecha_numero??'',desde:s.desde||'',hasta:s.hasta||''});setErr('');scrollTo({top:0,behavior:'smooth'});}},'✏️ Editar'),
          h('button',{className:'sp-btn',onClick:()=>copiarInforme(s)},copiado===s.id?'✅ Copiado':'📋 Informe para el sponsor'),
          h('button',{className:'sp-btn sp-btn-x',onClick:()=>borrar(s)},'🗑 Borrar')));
    })),
  );
}

// ══ Sponsor propio de un grupo: lo pide su admin (en Miembros) y lo aprueba el VIP (D-039, sql/45) ══
export function SponsorGrupo({grupo,showT}){
  const [lista,setLista]=useState(null);
  const [form,setForm]=useState(null);
  const [err,setErr]=useState('');
  const [precio,setPrecio]=useState(null);
  useEffect(()=>{cargarAjustes().then(a=>setPrecio(a?.precio_sponsor_grupo||null));},[]);
  async function cargar(){
    const {data}=await db.from('sponsors').select('id,nombre,logo_url,link,estado,activo,desde,hasta,respuesta,pedido_por,creado_en')
      .eq('grupo_id',grupo.id).order('creado_en',{ascending:false});
    setLista(data||[]);
  }
  useEffect(()=>{cargar();},[grupo.id]);
  if(lista===null)return null;
  const hoy=hoyAR();
  const actual=lista.find(s=>s.estado==='aprobado'&&vigente(s,hoy));
  const pedido=lista.find(s=>s.estado==='pedido');
  const sinPagar=!actual&&lista.find(s=>s.estado==='aprobado'&&!s.activo);
  const pro=esPro(grupo);
  const rechazado=!pedido&&lista.find(s=>s.estado==='rechazado');
  const set=(k,v)=>{setForm({...form,[k]:v});setErr('');};
  async function enviar(){
    const f=form;
    if(!f.nombre.trim())return setErr('Poné el nombre del sponsor.');
    if(f.link.trim()&&!/^https:\/\//.test(f.link.trim()))return setErr('El link tiene que empezar con https://');
    if(f.logo.trim()&&!/^https:\/\//.test(f.logo.trim()))return setErr('El logo tiene que ser un link https:// (por ejemplo, de Instagram o de Google Drive).');
    if(f.desde&&f.hasta&&f.desde>f.hasta)return setErr('"Desde" tiene que ser antes que "hasta".');
    const {error}=await db.rpc('pedir_sponsor_grupo',{p_grupo:grupo.id,p_nombre:f.nombre,p_link:f.link,p_logo:f.logo,p_desde:f.desde||null,p_hasta:f.hasta||null,p_nota:f.nota});
    if(error){setErr(error.message);return;}
    setForm(null);showT('✓ Pedido enviado: te avisamos cuando se apruebe','success');cargar();
  }
  async function quitar(s,txt){
    if(!window.confirm(txt))return;
    const {error}=await db.rpc('quitar_sponsor_grupo',{p_sponsor:s.id});
    if(error){showT('❌ '+error.message,'error');return;}
    cargar();
  }
  return h('div',{className:'vsec',style:{marginTop:14}},
    h('h4',null,'🤝 Sponsor del grupo'),
    actual&&h('div',null,
      h('div',{style:{fontSize:12,color:'var(--tx3)',marginBottom:6}},'Se muestra en Estadísticas y en la tabla pública del grupo:'),
      h(Banda,{s:actual,lugar:'tabla'}),
      h('button',{className:'bol',style:{fontSize:11,padding:'4px 10px'},onClick:()=>quitar(actual,`¿Sacar a "${actual.nombre}" del grupo?`)},'Sacar sponsor')),
    pedido&&h('div',{style:{fontSize:13,margin:'6px 0'}},'⏳ Pedido enviado: ',h('b',null,pedido.nombre),'. Lo está revisando Señal de Gol. ',
      h('button',{className:'bol',style:{fontSize:11,padding:'3px 8px'},onClick:()=>quitar(pedido,'¿Cancelar el pedido?')},'Cancelar')),
    sinPagar&&h('div',{style:{fontSize:13,margin:'6px 0'}},'✅ ',h('b',null,sinPagar.nombre),' está aprobado. Se va a ver cuando se acredite el pago: te escribimos para coordinarlo.'),
    rechazado&&!actual&&h('div',{style:{fontSize:12,color:'var(--dg)',margin:'6px 0'}},`❌ "${rechazado.nombre}" no se aprobó.${rechazado.respuesta?' '+rechazado.respuesta:''}`),
    !actual&&!pedido&&!sinPagar&&!form&&h('div',null,
      h('div',{style:{fontSize:12,color:'var(--tx3)',marginBottom:8}},'¿Un comercio o una marca banca el prode de tu grupo (por ejemplo, pone el asado)? Pedí que aparezca como sponsor del grupo. Lo revisamos antes de mostrarlo: nada de apuestas, alcohol ni política. ',
        h('b',null,pro?'Incluido en tu plan Pro.':precio?`Cuesta ${pesos(precio)} por temporada (hasta el 31/12); si lo aprobamos, te escribimos para el pago.`:'')),
      h('button',{className:'bvip',onClick:()=>{setForm({nombre:'',link:'',logo:'',desde:'',hasta:'',nota:''});setErr('');}},'➕ Pedir sponsor')),
    form&&h('div',null,
      err&&h('div',{className:'mdl-err'},err),
      h('label',{className:'mlbl'},'Nombre'),h('input',{className:'mi',maxLength:60,value:form.nombre,placeholder:'Ej: Parrilla Don José',onChange:e=>set('nombre',e.target.value)}),
      h('label',{className:'mlbl'},'Link al tocarlo (opcional)'),h('input',{className:'mi',value:form.link,placeholder:'https://instagram.com/...',onChange:e=>set('link',e.target.value)}),
      h('label',{className:'mlbl'},'Link del logo (opcional)'),h('input',{className:'mi',value:form.logo,placeholder:'https://...',onChange:e=>set('logo',e.target.value)}),
      h('div',{style:{display:'flex',gap:8}},
        h('div',{style:{flex:1}},h('label',{className:'mlbl'},'Desde (opcional)'),h('input',{className:'mi',type:'date',value:form.desde,onChange:e=>set('desde',e.target.value)})),
        h('div',{style:{flex:1}},h('label',{className:'mlbl'},'Hasta (opcional)'),h('input',{className:'mi',type:'date',value:form.hasta,onChange:e=>set('hasta',e.target.value)}))),
      h('label',{className:'mlbl'},'Comentario para Señal de Gol (opcional)'),h('textarea',{className:'mi',maxLength:300,rows:2,value:form.nota,onChange:e=>set('nota',e.target.value)}),
      h('div',{className:'mda'},h('button',{className:'btn-c',onClick:()=>setForm(null)},'Cancelar'),h('button',{className:'btn-g',onClick:enviar},'Enviar pedido'))));
}
