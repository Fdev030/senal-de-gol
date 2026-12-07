// Señal de Gol — Sponsors (D-036, sql/42): la banda que se muestra y el panel del VIP para cargarlos.
// Un solo sponsor por lugar, el más específico: de la fecha, si no del torneo, si no el general.
// Lugares: 'fecha' (fecha cerrada), 'tabla' (tabla de posiciones) y 'publica' (tabla pública del grupo).
import {db,useState,useEffect,h} from './config.js';

const hoyAR=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Argentina/Buenos_Aires'});
const CAMPOS='id,nombre,logo_url,link,alcance,torneo_id,fecha_numero,desde,hasta,activo,creado_en,torneos(clave)';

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

const vigente=(s,hoy)=>s.activo&&(!s.desde||s.desde<=hoy)&&(!s.hasta||s.hasta>=hoy);

export function elegirSponsor(lista,{torneoId,torneoClave,fecha}){
  const hoy=hoyAR();
  const deTorneo=s=>(torneoId&&s.torneo_id===torneoId)||(torneoClave&&s.torneos?.clave===torneoClave);
  const v=lista.filter(s=>vigente(s,hoy));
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

export function SponsorBanda({lugar,torneoId,torneoClave,fecha,oscuro}){
  const [lista,setLista]=useState(null);
  useEffect(()=>{let vivo=true;cargarSponsors().then(l=>{if(vivo)setLista(l);});return()=>{vivo=false;};},[]);
  const s=lista&&elegirSponsor(lista,{torneoId,torneoClave,fecha});
  useEffect(()=>{if(s)contar(s,lugar,'vista');},[s?.id,lugar]);
  return s?h(Banda,{s,lugar,oscuro}):null;
}

// ══ Panel del VIP ══
const VACIO={id:null,nombre:'',logo_url:'',link:'',alcance:'general',torneo_id:'',fecha_numero:'',desde:'',hasta:'',activo:true};
const fmtN=n=>(n??0).toLocaleString('es-AR');
const fmtDia=d=>d?new Date(d+'T12:00:00').toLocaleDateString('es-AR',{day:'numeric',month:'numeric',year:'2-digit'}):'';
const LUGARES={fecha:'fecha cerrada',tabla:'tabla de posiciones',publica:'tablas públicas'};

export function SponsorsPanel({torneos,showT}){
  const [lista,setLista]=useState(null);
  const [nums,setNums]=useState({});
  const [form,setForm]=useState(null);
  const [err,setErr]=useState('');
  const [copiado,setCopiado]=useState('');

  async function cargar(){
    const l=await cargarSponsors(true);setLista([...l].reverse());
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
    if(f.alcance!=='general'&&!f.torneo_id)return setErr('Elegí el torneo.');
    if(f.alcance==='fecha'&&!(Number(f.fecha_numero)>0))return setErr('Poné el número de fecha.');
    if(f.desde&&f.hasta&&f.desde>f.hasta)return setErr('"Desde" tiene que ser antes que "hasta".');
    const fila={nombre:f.nombre.trim(),logo_url:f.logo_url.trim()||null,link:f.link.trim()||null,alcance:f.alcance,
      torneo_id:f.alcance==='general'?null:f.torneo_id,fecha_numero:f.alcance==='fecha'?Number(f.fecha_numero):null,
      desde:f.desde||null,hasta:f.hasta||null,activo:!!f.activo};
    const {error}=f.id?await db.from('sponsors').update(fila).eq('id',f.id):await db.from('sponsors').insert(fila);
    if(error){setErr('No se pudo guardar: '+error.message);return;}
    setForm(null);showT('✓ Sponsor guardado','success');cargar();
  }
  async function borrar(s){
    if(!window.confirm(`¿Borrar el sponsor "${s.nombre}"? También se borran sus números.`))return;
    const {error}=await db.from('sponsors').delete().eq('id',s.id);
    if(error){showT('❌ No se pudo borrar','error');return;}
    showT('🗑 Sponsor borrado','success');cargar();
  }
  const dondeTxt=s=>{
    const t=torneos.find(x=>x.id===s.torneo_id)?.nombre||'torneo borrado';
    if(s.alcance==='general')return 'Toda la app';
    if(s.alcance==='torneo')return t;
    return `${t} · Fecha ${s.fecha_numero}`;
  };
  const periodo=s=>s.desde||s.hasta?`${s.desde?'del '+fmtDia(s.desde):''}${s.hasta?' al '+fmtDia(s.hasta):''}`.trim():'sin fecha de fin';
  async function copiarInforme(s){
    const n=nums[s.id]||{vistas:0,clics:0,lugares:{}};
    const det=Object.entries(n.lugares).map(([l,x])=>`- En ${LUGARES[l]||l}: ${fmtN(x.vistas)} vistas, ${fmtN(x.clics)} clics`).join('\n');
    const txt=`Informe para ${s.nombre} — Señal de Gol\nDónde: ${dondeTxt(s)} (${periodo(s)})\nTu marca se vio ${fmtN(n.vistas)} veces y la tocaron ${fmtN(n.clics)} veces.${det?'\n'+det:''}\n(Cada persona cuenta una vez por visita.)`;
    try{await navigator.clipboard.writeText(txt);setCopiado(s.id);setTimeout(()=>setCopiado(''),2000);}catch(e){window.prompt('Copiá el informe:',txt);}
  }

  const hoy=hoyAR();
  return h('div',{className:'pg'},
    h('div',{className:'stitle',style:{color:'#d9aefb'}},'🤝 SPONSORS'),
    h('div',{className:'ssub'},'Se muestra uno por lugar: el de la fecha, si no el del torneo, si no el general. Aparece en la fecha cerrada, la tabla de posiciones y las tablas públicas; nunca mientras se pronostica. Rubros que no: apuestas, alcohol y política.'),
    !form&&h('button',{className:'bvip',style:{marginBottom:14},onClick:()=>{setForm({...VACIO});setErr('');}},'➕ Nuevo sponsor'),
    form&&h('div',{className:'vsec'},
      h('h4',null,form.id?'Editar sponsor':'Nuevo sponsor'),
      err&&h('div',{className:'mdl-err'},err),
      h('label',{className:'mlbl'},'Nombre'),h('input',{className:'mi',value:form.nombre,maxLength:60,placeholder:'Ej: Parrilla Don José',onChange:e=>set('nombre',e.target.value)}),
      h('label',{className:'mlbl'},'Logo (link de Cloudinary, opcional)'),h('input',{className:'mi',value:form.logo_url,placeholder:'https://res.cloudinary.com/...',onChange:e=>set('logo_url',e.target.value)}),
      h('label',{className:'mlbl'},'Link al tocarlo (opcional)'),h('input',{className:'mi',value:form.link,placeholder:'https://instagram.com/...',onChange:e=>set('link',e.target.value)}),
      h('label',{className:'mlbl'},'Dónde'),
      h('select',{className:'mse',value:form.alcance,onChange:e=>set('alcance',e.target.value)},
        h('option',{value:'general'},'Toda la app'),h('option',{value:'torneo'},'Un torneo'),h('option',{value:'fecha'},'Una fecha de un torneo')),
      form.alcance!=='general'&&h('select',{className:'mse',value:form.torneo_id,onChange:e=>set('torneo_id',e.target.value)},
        h('option',{value:''},'Elegí el torneo'),torneos.map(t=>h('option',{key:t.id,value:t.id},t.nombre))),
      form.alcance==='fecha'&&h('input',{className:'mi',type:'number',min:1,value:form.fecha_numero,placeholder:'Número de fecha',onChange:e=>set('fecha_numero',e.target.value)}),
      h('div',{style:{display:'flex',gap:8}},
        h('div',{style:{flex:1}},h('label',{className:'mlbl'},'Desde (opcional)'),h('input',{className:'mi',type:'date',value:form.desde||'',onChange:e=>set('desde',e.target.value)})),
        h('div',{style:{flex:1}},h('label',{className:'mlbl'},'Hasta (opcional)'),h('input',{className:'mi',type:'date',value:form.hasta||'',onChange:e=>set('hasta',e.target.value)}))),
      h('label',{style:{display:'flex',alignItems:'center',gap:8,fontSize:13,fontWeight:600,marginBottom:10,cursor:'pointer'}},h('input',{type:'checkbox',checked:!!form.activo,onChange:e=>set('activo',e.target.checked)}),'Activo'),
      form.nombre.trim()&&h('div',null,h('div',{className:'mlbl'},'Así se ve'),h(Banda,{s:{...form,nombre:form.nombre.trim(),logo_url:form.logo_url.trim()||null,link:null},lugar:form.alcance==='fecha'?'fecha':'tabla'})),
      h('div',{className:'mda'},h('button',{className:'btn-c',onClick:()=>setForm(null)},'Cancelar'),h('button',{className:'btn-g',onClick:guardar},'Guardar'))),
    lista===null?h('div',{className:'empty'},h('span',{className:'spin'}),'Cargando...')
    :lista.length===0?h('div',{className:'empty'},h('p',null,'Todavía no hay sponsors.'))
    :h('div',{className:'sp-lista'},lista.map(s=>{
      const n=nums[s.id]||{vistas:0,clics:0};
      const estado=!s.activo?'Pausado':vigente(s,hoy)?'Se muestra':(s.desde&&s.desde>hoy?'Todavía no empieza':'Terminó');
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
