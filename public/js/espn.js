// Señal de Gol — Partidos para cargar desde ESPN (D-069): torneos argentinos, Libertadores y Sudamericana.
// Gratis y sin clave, pero no es una API oficial: si deja de andar, esos torneos se cargan a mano como siempre.
// Módulo sin dependencias, para poder probarlo con node (scripts/probar-espn.mjs).
const URL_ESPN='https://site.api.espn.com/apis/site/v2/sports/soccer/';

// Código de ESPN → nombre en la app. Va por código y no por parecido, para no confundir homónimos (Racing de Córdoba,
// Libertad de Ecuador, Universidad Católica de Chile…). Tienen que ser nombres con escudo en TEAM_ASSETS.
export const EQUIPOS_ESPN={
  // Liga Profesional
  3:'Argentinos Juniors',9785:'Atl Tucumán',235:'Banfield',10060:'Barracas Central',4:'Belgrano (CBA)',5:'Boca Juniors',
  11989:'Central Córdoba',8950:'Defensa y Justicia',18260:'Dep Madryn',17702:'Dep Riestra',8:'Estudiantes (LP)',
  9:'Gimnasia (LP)',11972:'Gimnasia (M)',6756:'Godoy Cruz',10:'Huracan',9744:'Ind Rivadavia',11:'Independiente',
  2975:'Instituto (CBA)',12:'Lanus',14:'Newells',7764:'Platense',15:'Racing Club',16:'River Plate',17:'Rosario Central',
  18:'San Lorenzo',10158:'Sarmiento',19:'Talleres (CBA)',7767:'Tigre',20:'Unión',21:'Vélez Sarsfield',
  // Primera Nacional
  10145:'Acassuso',13913:'Agropecuario',9739:'Aldosivi',9786:'All Boys',2:'Almagro',9740:'Almirante Brown',
  2635:'Arsenal Sarandí',9747:'Atl Rafaela',10146:'Atlanta',11993:'Central Norte',6:'Chacarita Jrs',11963:'Chaco For Ever',
  11927:'Cipolletti',21799:'Ciudad de Bolivar',10149:'Colegiales',7:'Colón',10151:'Def Belgrano',19685:'Estudiantes (RC)',
  17352:'Estudiantes Bs.As',10054:'Excursionistas',9743:'Ferro',5263:'Gimnasia (J)',10743:'Gimnasia y Tiro',18284:'Güemes',
  13:'Los Andes',11978:'Maipú',10109:'Midland',11990:'Mitre (SdE)',10154:'Morón',236:'Chicago',10374:'Patronato',
  2741:'Quilmes',19145:'Racing (CBA)',18328:'San Martín (F)',7845:'San Martín (SJ)',17814:'San Martín (T)',
  10058:'San Miguel',10157:'San Telmo',10162:'Temperley',10163:'Tristán Suárez',
  // Copa Argentina
  19143:'Alvarado',17700:'Argentino (M)',22166:'Argentino (MM)',10152:'Armenio',131652:'Atenas Río Cuarto',
  17349:'Berazategui',18662:'Camioneros',10046:'Cañuelas',10102:'Claypole',17749:'Defensores (VR)',19144:'Dep Rincón',
  11942:'Douglas Haig',131651:'Gimnasia (C)',10105:'Ituzaingó',22531:'Kimberley',6499:'Luján',2636:'Olimpo',
  18844:'Real Pilar',10051:'Sacachispas',22521:'Sarmiento (LB)',17748:'Sol de América (F)',17706:'Sp Barracas',
  11991:'Sp Belgrano',17703:'Sp Italiano',10161:'Talleres (RE)',
  // Libertadores y Sudamericana
  6097:'2 de mayo',18995:'Puerto Cabello',5267:'Alianza Atlético',2680:'Alianza Lima',19425:'Always Ready',
  8109:'América De Cali',6137:'Bucaramanga',4815:'Junior',5264:'Atlético Nacional',7632:'Atlético Mineiro',
  4138:'Audax Italiano',9967:'Bahía',2686:'Barcelona SC',6047:'Blooming',2681:'Bolivar',9999:'Boston River',6086:'Botafogo',
  6037:'Carabobo',4811:'Caracas',2671:'Cerro Porteño',3372:'Cienciano',2675:'Olimpia',4133:'Cobresal',8186:'Coquimbo',
  874:'Corinthians',2022:'Cruzeiro',11995:'Cusco FC',1007:'Defensor Sp.',5489:'Tolima',4812:'Deportivo Cuenca',
  21819:'Garcilaso',17090:'La Guaira',22517:'Recoleta FC',4818:'Deportivo Tachira',819:'Flamengo',3445:'Fluminense',
  6273:'Gremio',9497:'Guabirá',7385:'Club Guaraní',4134:'Huachipato',2690:'Independiente Medellín',
  20889:'Independiente Petrolero',5488:'Santa Fe',17086:'Independiente Del Valle',8416:'Juventud',2670:'Club Libertad',
  21843:'Libertad FC',4816:'Universidad de Quito',5492:'Liverpool',18439:'Macara',7312:'Melgar',13481:'Metropolitanos',
  5484:'Millonarios',9169:'Mirassol',6041:'Monagas',19002:'City Torque',2684:'Nacional',5584:'Club Nacional',
  10311:'Nacional Potosí',6072:"O'Higgins",20695:'Orense',4422:'Palestino',2029:'Palmeiras',2683:'Peñarol',
  9903:'Racing Montevideo',6079:'Bragantino',22137:'San Antonio',2674:'Santos',2673:'Sporting Cristal',
  7466:'Sportivo Trinidense',2026:'Sao Paulo',2687:'The Strongest',10094:'U. Central Venezuela',885:'U. Católica',
  9283:'Universidad Católica',4139:'Universidad De Chile',2685:'Universitario',3454:'Vasco Da Gama',
};

// Lo que escribe el Admin VIP → cómo se llama la etapa en ESPN ("round-of-16", "apertura---round-of-16", …).
const ETAPAS=[
  [/^(32avos|treintaidosavos)$/,/(^|---)round-of-64$/],[/^(16avos|dieciseisavos)$/,/(^|---)round-of-32$/],
  [/^octavos$/,/(^|---)round-of-16$/],[/^cuartos$/,/(^|---)quarterfinals$/],[/^(semis|semifinal|semifinales)$/,/(^|---)semifinals$/],
  [/^final$/,/(^|---|championship-)final$/],[/^final reducido$/,/reducido---finals$/],[/^reducido$/,/reducido---first-round$/],
  [/^fase 1$/,/^first-stage$/],[/^fase 2$/,/^second-stage$/],[/^fase 3$/,/^third-stage$/],[/^playoffs?$/,/^knockout-round-playoffs$/],
];
const FECHAS_REGULARES={apertura:'torneo-apertura',clausura:'torneo-clausura',nacional_b:'regular-season',libertadores:'group-stage',sudamericana:'group-stage'};
const AYUDA='Poné el número de fecha, una etapa (octavos, cuartos, semis, final…) o los días (24/01 o 24/01-27/01).';

const limpio=s=>(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/ de final$/,'').replace(/\s+/g,' ').trim();
const lados=e=>{const c=e.competitions?.[0]?.competitors||[];return [c.find(x=>x.homeAway==='home'),c.find(x=>x.homeAway==='away')];};
const ids=e=>lados(e).map(x=>x?.team?.id);
const diaAr=iso=>new Date(iso).toLocaleDateString('en-CA',{timeZone:'America/Argentina/Buenos_Aires'});
const porDia=(a,b)=>Date.parse(a.date)-Date.parse(b.date)||a.id-b.id;

// ESPN no dice el número de fecha. Se ordena todo el torneo y se corta en tandas: una fecha vale solo si en su tanda cada
// equipo juega exactamente una vez. Primero por código (ESPN suele crearlos en orden y un postergado no lo cambia) y, si
// no, por día. Si ninguno de los dos cierra devuelve null: es mejor avisar que traer partidos de otra fecha.
export function partidosDeFecha(eventos,numero){
  const porFecha=new Set(eventos.flatMap(ids)).size/2;
  if(!porFecha||porFecha%1||eventos.length%porFecha)return null;
  const tandas=orden=>{const l=[...eventos].sort(orden),r=[];for(let i=0;i<l.length;i+=porFecha)r.push(l.slice(i,i+porFecha));return r;};
  const cierra=t=>new Set(t.flatMap(ids)).size===porFecha*2;
  const medio=t=>[...t].sort(porDia)[Math.floor(t.length/2)];
  const porCodigo=tandas((a,b)=>a.id-b.id);
  if(porCodigo.every(cierra))return porCodigo.sort((a,b)=>porDia(medio(a),medio(b)))[numero-1]||[];
  // Por día, un postergado corre las tandas siguientes: solo sirve hasta la primera que no cierra.
  const dias=tandas(porDia);
  if(numero>dias.length)return [];
  return dias.slice(0,numero).every(cierra)?dias[numero-1]:null;
}

// Elige los partidos de la ronda pedida. Devuelve {eventos} o {msg}.
export function elegirRonda(clave,eventos,ronda,anio){
  let r=limpio(ronda);
  const dias=r.match(/^(\d{1,2})\/(\d{1,2})(?:\s*(?:-|a|al)\s*(\d{1,2})\/(\d{1,2}))?$/);
  if(dias){
    const f=(d,m)=>`${anio}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`,desde=f(dias[1],dias[2]),hasta=dias[3]?f(dias[3],dias[4]):desde;
    const base=FECHAS_REGULARES[clave],torneo=clave==='apertura'||clave==='clausura'?clave:null;
    return {eventos:eventos.filter(e=>{const d=diaAr(e.date),s=e.season?.slug||'';return d>=desde&&d<=hasta&&(!torneo||s===base||s.startsWith(torneo+'---'));})};
  }
  const n=r.match(/^(?:fecha )?(\d{1,2})$/);
  if(n){
    if(!FECHAS_REGULARES[clave])return {msg:'Este torneo no tiene fechas numeradas. '+AYUDA};
    const el=partidosDeFecha(eventos.filter(e=>e.season?.slug===FECHAS_REGULARES[clave]),+n[1]);
    return el?{eventos:el}:{msg:'ESPN no deja ver con seguridad qué partidos son de esa fecha (puede haber postergados). Pedilos por día, por ejemplo 24/01-27/01.'};
  }
  const pierna=r.match(/ (ida|vuelta)$/)?.[1];if(pierna)r=r.replace(/ (ida|vuelta)$/,'');
  const etapa=ETAPAS.find(([re])=>re.test(r));
  if(!etapa)return {msg:'No entiendo esa ronda. '+AYUDA};
  let el=eventos.filter(e=>{const s=e.season?.slug||'';
    return etapa[1].test(s)&&((clave!=='apertura'&&clave!=='clausura')||s.startsWith(clave+'---'));}).sort(porDia);
  if(pierna){const vistos=new Set();
    el=el.filter(e=>{const k=ids(e).sort().join('-'),ida=!vistos.has(k);vistos.add(k);return ida===(pierna==='ida');});}
  return {eventos:el};
}

// Pasa los partidos de ESPN al formato de la tabla partidos. conEscudo(nombre): si ese nombre ya es de un equipo de la app.
export function convertir(eventos,conEscudo){
  const fixtures=[],nuevos=new Set(),salteados=[];
  for(const e of [...eventos].sort(porDia)){
    const [l,v]=lados(e);
    if(!l?.team||!v?.team)continue;
    const cruce=`${l.team.displayName} - ${v.team.displayName}`;
    if([l,v].some(x=>/^TBD\b|\b(winner|loser)\b/i.test(x.team.displayName))){salteados.push(cruce+' (sin definir)');continue;}
    // Un equipo que no está en la lista entra con el nombre de ESPN, salvo que ese nombre ya sea de otro (saldría su escudo).
    const nombre=x=>{const t=EQUIPOS_ESPN[x.team.id];if(t)return t;if(conEscudo(x.team.displayName))return null;nuevos.add(x.team.displayName);return x.team.displayName;};
    const local=nombre(l),visitante=nombre(v);
    if(!local||!visitante){salteados.push(cruce+' (nombre dudoso)');continue;}
    const c=e.competitions[0],st=(c.status||e.status)?.type||{},raro=/POSTPONED|CANCELL?ED|SUSPENDED|ABANDONED|FORFEIT/.test(st.name||'');
    const fin=st.state==='post'&&!raro;
    fixtures.push({equipo_local:local,equipo_visitante:visitante,posicion:fixtures.length,api_fixture_id:+e.id,
      // Con el alargue y sin los penales, que ESPN da aparte: lo que vale para el prode.
      goles_local:fin?+l.score:null,goles_visitante:fin?+v.score:null,
      // Sin hora confirmada ESPN pone una de relleno (timeValid false): esa no se carga.
      horario:c.timeValid!==false&&!raro?new Date(e.date).toISOString():null});
  }
  return {fixtures,nuevos:[...nuevos],salteados};
}

export async function traerEspn(clave,liga,anio,ronda,conEscudo){
  const corte=new AbortController(),t=setTimeout(()=>corte.abort(),25000);
  try{
    const res=await fetch(`${URL_ESPN}${liga}/scoreboard?dates=${anio}&limit=1000`,{signal:corte.signal});
    if(!res.ok)return {fixtures:null,msg:`ESPN no contestó bien (${res.status}). Probá más tarde o cargalos a mano.`};
    const d=await res.json();
    if(!Array.isArray(d.events))return {fixtures:null,msg:'ESPN cambió el formato: por ahora, cargalos a mano.'};
    const {eventos,msg}=elegirRonda(clave,d.events,ronda,anio);
    if(msg)return {fixtures:null,msg};
    const r=convertir(eventos,conEscudo);
    if(!r.fixtures.length)return {fixtures:null,msg:'No se encontraron partidos.'+(r.salteados.length?' Salteados: '+r.salteados.join(', '):'')};
    return {...r,msg:null};
  }catch(e){return {fixtures:null,msg:'No se pudo conectar con ESPN. Probá de nuevo o cargalos a mano.'};}
  finally{clearTimeout(t);}
}
