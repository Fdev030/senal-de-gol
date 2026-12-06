// Señal de Gol — Panel "📊 Números" del VIP (D-032): cuánta gente usa la app, para mostrarle a un sponsor.
// Los números los calcula la base (estadisticas_uso, sql/40). La cuenta del VIP no cuenta.
import {db,useState,useEffect,h} from './config.js';
import {TorneoIcon} from './componentes.js';

// Anota que el usuario abrió la app hoy (una vez por día; repetir no suma). No guarda hora, IP ni dispositivo.
export function registrarVisita(user){
  if(!user||user.isVip)return;
  const hoy=new Date().toLocaleDateString('en-CA',{timeZone:'America/Argentina/Buenos_Aires'});
  const k='sdg_visita_'+user.id;
  try{if(localStorage.getItem(k)===hoy)return;}catch(e){}
  db.rpc('registrar_visita').then(({error})=>{
    if(error){console.warn('registrar_visita',error.message);return;}
    try{localStorage.setItem(k,hoy);}catch(e){}
  });
}

const fmtN=n=>(n??0).toLocaleString('es-AR');
const fmtSemana=d=>{const x=new Date(d+'T12:00:00');return x.toLocaleDateString('es-AR',{day:'numeric',month:'short'});};

function Dato({valor,titulo,nota}){
  return h('div',{className:'nm-dato'},
    h('div',{className:'nm-valor'},fmtN(valor)),
    h('div',{className:'nm-titulo'},titulo),
    nota&&h('div',{className:'nm-nota'},nota));
}

// Texto listo para pegar en un WhatsApp o mail a un sponsor.
function resumen(e){
  const sem=e.semanas||[];const ult=sem[sem.length-2]||{}; // última semana completa
  const tops=(e.torneos||[]).slice(0,3).map(t=>`${t.nombre} (${fmtN(t.jugadores)})`).join(', ');
  return [
    '⚽ Señal de Gol — prode online gratis',
    `• ${fmtN(e.usuarios)} jugadores registrados`,
    `• ${fmtN(e.visitantes_30)} personas abrieron la app en los últimos 30 días`,
    `• ${fmtN(e.jugadores_30)} cargaron pronósticos en los últimos 30 días`,
    `• La semana pasada: ${fmtN(ult.visitantes)} personas entraron y cargaron ${fmtN(ult.pronosticos)} pronósticos`,
    `• ${fmtN(e.grupos)} grupos de amigos (${fmtN(e.grupos_3_o_mas)} con 3 o más integrantes)`,
    tops&&`• Torneos más jugados: ${tops}`,
  ].filter(Boolean).join('\n');
}

export function Numeros(){
  const [e,setE]=useState(null);
  const [err,setErr]=useState('');
  const [copiado,setCopiado]=useState(false);
  async function cargar(){
    setErr('');
    const {data,error}=await db.rpc('estadisticas_uso');
    if(error){setErr(error.message);return;}
    setE(data);
  }
  useEffect(()=>{cargar();},[]);
  async function copiar(){
    try{await navigator.clipboard.writeText(resumen(e));setCopiado(true);setTimeout(()=>setCopiado(false),2500);}
    catch(x){alert(resumen(e));}
  }
  if(err)return h('div',{className:'pg'},h('div',{className:'ev-aviso'},'⚠ No se pudieron cargar los números: '+err));
  if(!e)return h('div',{className:'pg'},h('div',{className:'empty'},h('p',null,'Cargando números…')));
  const sem=e.semanas||[];
  const max=Math.max(1,...sem.map(s=>s.visitantes),...sem.map(s=>s.jugadores));
  return h('div',{className:'pg'},
    h('div',{className:'stitle',style:{color:'#d9aefb'}},'📊 NÚMEROS'),
    h('div',{className:'ssub'},'Cuánta gente usa la página. Tu cuenta no cuenta. Sirve para mostrarle a un sponsor.'),
    h('div',{className:'nm-datos'},
      h(Dato,{valor:e.usuarios,titulo:'Registrados'}),
      h(Dato,{valor:e.visitantes_hoy,titulo:'Entraron hoy'}),
      h(Dato,{valor:e.visitantes_30,titulo:'Entraron (30 días)'}),
      h(Dato,{valor:e.jugadores_30,titulo:'Pronosticaron (30 días)'}),
      h(Dato,{valor:e.grupos,titulo:'Grupos',nota:`${fmtN(e.grupos_3_o_mas)} con 3 o más`}),
      h(Dato,{valor:e.grupos_tabla_publica,titulo:'Tablas públicas'}),
    ),
    e.visitas_desde&&h('div',{className:'nm-nota',style:{marginBottom:10}},`Las entradas se cuentan desde el ${fmtSemana(e.visitas_desde)}.`),
    h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginBottom:16}},
      h('button',{className:'bvip',onClick:copiar},copiado?'✅ Copiado':'📋 Copiar resumen para un sponsor'),
      h('button',{className:'bvip',style:{background:'var(--sf3)',color:'var(--tx2)'},onClick:cargar},'↻ Actualizar'),
    ),
    h('div',{className:'nm-sub'},'Por semana (de lunes a domingo)'),
    h('div',{className:'nm-barras'},sem.map(s=>h('div',{key:s.desde,className:'nm-col',title:`Semana del ${fmtSemana(s.desde)}: ${s.visitantes} entraron, ${s.jugadores} pronosticaron`},
      h('div',{className:'nm-par'},
        h('div',{className:'nm-b nm-b1',style:{height:(s.visitantes/max*100)+'%'}}),
        h('div',{className:'nm-b nm-b2',style:{height:(s.jugadores/max*100)+'%'}})),
      h('div',{className:'nm-lb'},fmtSemana(s.desde))))),
    h('div',{className:'nm-ley'},h('span',{className:'nm-cu nm-b1'}),'Entraron',h('span',{className:'nm-cu nm-b2'}),'Pronosticaron'),
    h('div',{className:'admin-tbl'},h('table',null,
      h('thead',null,h('tr',null,h('th',null,'Semana'),h('th',null,'Entraron'),h('th',null,'Pronosticaron'),h('th',null,'Pronósticos'),h('th',null,'Mensajes'),h('th',null,'Nuevos'))),
      h('tbody',null,[...sem].reverse().map(s=>h('tr',{key:s.desde},
        h('td',null,fmtSemana(s.desde)),h('td',null,fmtN(s.visitantes)),h('td',null,fmtN(s.jugadores)),
        h('td',null,fmtN(s.pronosticos)),h('td',null,fmtN(s.mensajes)),h('td',null,fmtN(s.nuevos)))))
    )),
    h('div',{className:'nm-sub'},'Torneos más jugados (30 días)'),
    (e.torneos||[]).length===0?h('div',{className:'empty'},h('p',null,'Nadie pronosticó en los últimos 30 días.'))
    :h('div',{className:'admin-tbl'},h('table',null,
      h('thead',null,h('tr',null,h('th',null,'Torneo'),h('th',null,'Jugadores'),h('th',null,'Pronósticos'))),
      h('tbody',null,e.torneos.map(t=>h('tr',{key:t.nombre},
        h('td',null,h('span',{style:{display:'inline-flex',alignItems:'center',gap:6}},h(TorneoIcon,{icono:t.icono,size:16}),t.nombre)),
        h('td',null,fmtN(t.jugadores)),h('td',null,fmtN(t.pronosticos)))))
    )),
  );
}
