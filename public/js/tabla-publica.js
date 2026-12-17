// Señal de Gol — Página pública de un grupo: señaldegol.com.ar/?tabla=<token>. Sin sesión, solo lectura.
// La tabla la arma la función tabla-publica (mismas reglas de puntos que la app, con apodos).
import {db,useState,useEffect,h} from './config.js';
import {ordinalPuesto} from './utilidades.js';
import {TorneoIcon} from './componentes.js';
import {SponsorBanda} from './sponsors.js';

export function TablaPublica({token}){
  const [datos,setDatos]=useState(null);
  const [error,setError]=useState('');
  const [torneo,setTorneo]=useState('');
  useEffect(()=>{(async()=>{
    const {data,error:e}=await db.functions.invoke('tabla-publica',{body:{token}});
    if(e){let m='';try{m=(await e.context.json())?.error||'';}catch(x){}setError(m||'No se pudo cargar la tabla.');return;}
    setDatos(data);document.title=`${data.grupo} · Señal de Gol`;
  })();},[token]);

  // Grupo Pro (D-037): su logo y su color; Señal de Gol queda chico al lado.
  const pro=datos?.pro;
  const cab=pro?h('div',{className:'pub-cab pub-pro',style:pro.color?{borderColor:pro.color}:null},
      pro.logo&&h('img',{src:pro.logo,alt:'',className:'pub-logo',style:{objectFit:'contain',background:'#fff',borderRadius:10,padding:4}}),
      h('div',null,h('div',{className:'pub-marca'},datos.grupo),h('div',{className:'pub-grupo',style:{fontSize:12,opacity:.85}},'⚽ en Señal de Gol')))
    :h('div',{className:'pub-cab'},
      h('img',{src:'/iconos/icono-192.png',alt:'',className:'pub-logo'}),
      h('div',null,h('div',{className:'pub-marca'},'SEÑAL DE GOL'),datos&&h('div',{className:'pub-grupo'},`👥 ${datos.grupo}`)));
  const pie=h('div',{className:'pub-pie'},h('a',{href:'/',className:'btn-g',style:{textDecoration:'none',display:'inline-block'}},'⚽ Jugá vos también en Señal de Gol'));

  if(error)return h('div',{className:'pub'},cab,h('div',{className:'vsec',style:{textAlign:'center'}},h('p',{style:{fontWeight:700}},'😕 '+error)),pie);
  if(!datos)return h('div',{className:'pub'},cab,h('div',{className:'empty'},h('span',{className:'spin'}),'Cargando tabla...'));

  const actual=datos.torneos.find(t=>t.clave===torneo)||datos.torneos[0];
  let rank=0,prev=null;
  return h('div',{className:'pub'},cab,
    h('div',{className:'stitle'},'TABLA DE POSICIONES'),
    datos.torneos.length>1&&h('select',{className:'mse',style:{maxWidth:320,marginBottom:12},value:actual.clave,onChange:e=>setTorneo(e.target.value)},
      datos.torneos.map(t=>h('option',{key:t.clave||'todos',value:t.clave},t.nombre))),
    datos.sponsor?h(SponsorBanda,{lugar:'publica',fijo:datos.sponsor}):!pro&&h(SponsorBanda,{lugar:'publica',torneoClave:actual.clave||null}),
    actual.tabla.length===0?h('div',{className:'empty'},h('p',null,'Todavía no hay resultados.'))
    :h('div',{className:'stbl'},h('table',null,
      h('thead',null,h('tr',null,h('th',null,'Puesto'),h('th',null,'Jugador'),h('th',{className:'c'},'Pts'),h('th',{className:'c'},'Aciertos'),h('th',{className:'c'},'Exactos'))),
      h('tbody',null,actual.tabla.map((f,i)=>{
        if(f.pts!==prev){rank++;prev=f.pts;}
        return h('tr',{key:f.nombre,className:i%2===1?'stbl-alt':''},
          h('td',null,h('span',{style:{fontWeight:800,color:'var(--tx2)',whiteSpace:'nowrap'}},f.total>0?ordinalPuesto(rank):'—')),
          h('td',null,h('span',{style:{fontWeight:700,fontSize:13}},f.nombre)),
          h('td',{className:'c'},h('span',{className:'pts-n'},f.pts)),
          h('td',{className:'c'},`${f.aP}/${f.total}`),
          h('td',{className:'c'},`${f.aG}/${f.total}`));
      })))),
    actual.clave&&h('div',{style:{fontSize:11,color:'rgba(255,255,255,.75)',marginTop:8}},h(TorneoIcon,{icono:actual.icono,size:14}),' ',actual.nombre),
    pie);
}
