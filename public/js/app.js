// Señal de Gol — La aplicación (componente App).
import {ES_PRUEBAS,SUPA_URL,SUPA_KEY,SITIO,AUTO_LIMIT,VAPID_PUBLIC,CAFECITO_URL,GOOGLE_LOGIN,db,useState,useEffect,useRef,h} from './config.js';
import {TEAM_ASSETS,shieldUrl,LEAGUE_MAP,ROUND_HINTS,EQUIPOS_ARG,teamNameFromKey,teamLabel} from './equipos.js';
import {rnd,randomsSinPuntos,calcPts,fmtClock,ordinalPuesto,fmtDate,fmtTime,dtLocal,pCls,genCode,renderMd,textoConDinero,todasLasFilas,todas} from './utilidades.js';
import {ShieldImg,TorneoIcon,FiltroCorto,CampoClave} from './componentes.js';
import {apiFetch,estadoFuentes,fuenteDe,temporadaActual} from './api.js';
import {EnVivo} from './envivo.js';
import {Numeros,registrarVisita} from './numeros.js';
import {SponsorBanda,SponsorsPanel,SponsorGrupo} from './sponsors.js';
import {FixtureImagen} from './fixture-imagen.js';
import {Captcha} from './captcha.js';
import {TURNSTILE_KEY} from './credenciales.js';
import {esPro,COLUMNAS_PRO,LogoGrupo,MarcaGrupo,ConfigPro,PlanVip,exportarPlanilla,textoResumen} from './grupos-pro.js';
import {esPremium,cargarAjustes,esperarPago,Insignia,aplicarTema,PremiumPage,PagosVip,ComprarPro,mensajeTope} from './premium.js';


// ══════════════════════════════════════════════════════
// APP
// ══════════════════════════════════════════════════════
export function App(){
  // Si hay sesión guardada o vuelve de Google, arranca en "cargando" (no en la portada) hasta leer la sesión (2026-12-12).
  // Quien abre un link de invitación sin sesión va directo a Registrarse, no a la portada (D-071).
  const [porLink]=useState(()=>!!new URLSearchParams(location.search).get('unirse'));
  const [screen,setScreen]=useState(()=>{
    try{if(/access_token=|error_description=|[?&]code=/.test(location.hash+location.search)||Object.keys(localStorage).some(k=>/^sb-.+-auth-token$/.test(k)))return 'cargando';}catch(e){}
    return porLink?'auth':'landing';
  });
  const [user,setUser]=useState(null);
  const [resetToken,setResetToken]=useState(()=>new URLSearchParams(location.search).get('reset')||'');
  const [resetErr,setResetErr]=useState('');
  const [forcePassword,setForcePassword]=useState(false);
  const [page,setPage]=useState('prode');
  const [torneos,setTorneos]=useState([]);
  // Temporadas archivadas (D-052): torneos con archivo_de. No van al menú: solo al selector de temporada de la tabla.
  const [archivos,setArchivos]=useState([]);
  function separarTorneos(data){setArchivos((data||[]).filter(t=>t.archivo_de));loadNombresF();return (data||[]).filter(t=>!t.archivo_de);}
  // Nombre propio de una fecha (D-064): "Octavos", "Playoffs"... Sin nombre se muestra "F 17" (o "Fecha 17", larga).
  const [nombresF,setNombresF]=useState({}); // `${torneo_id}:${numero}` → nombre
  const [nomFVal,setNomFVal]=useState('');
  const etiquetaF=(t,n,larga)=>nombresF[(t?.id)+':'+n]||`${t?.label_fecha||(larga?'Fecha':'F')} ${n}`;
  async function loadNombresF(){const {data}=await db.from('fechas').select('torneo_id,numero,nombre').not('nombre','is',null);setNombresF(Object.fromEntries((data||[]).map(f=>[f.torneo_id+':'+f.numero,f.nombre])));}
  const archivosDe=clave=>{const tt=torneos.find(t=>t.clave===clave);return tt?archivos.filter(a=>a.archivo_de===tt.id).sort((a,b)=>(b.created_at||'').localeCompare(a.created_at||'')):[];};
  // Renovar la temporada de un torneo (D-052): datos de la ventana del VIP.
  const [renov,setRenov]=useState(null); // {temporada, guardar, tabla, podio:[id,id,id], confirma, abiertas, fechas, cargando}
  const [curT,setCurT]=useState(null);
  const [curF,setCurF]=useState(1);
  const [fechaDe,setFechaDe]=useState(null); // torneo (y usuario) para el que ya se eligió la fecha que se muestra al entrar
  const [fechaObj,setFechaObj]=useState(null);
  const [partidos,setPartidos]=useState([]);
  const [showFix,setShowFix]=useState(false); // imagen del fixture (VIP)
  const [myPreds,setMyPreds]=useState({});
  const [allPreds,setAllPreds]=useState([]);
  const [allUsers,setAllUsers]=useState([]); // jugadores de la comparación (no todos los usuarios)
  const [champUsers,setChampUsers]=useState([]); // lista completa, solo para el formulario de campeones del VIP
  const usuariosRef=useRef(new Map());
  const [autoUsed,setAutoUsed]=useState(0);
  const [misSinPts,setMisSinPts]=useState(()=>new Set()); // fechas aleatorias mías que no suman en la general
  const [compareSinPts,setCompareSinPts]=useState(()=>new Set()); // ídem para la comparativa (general o grupo activo)
  const [inputs,setInputs]=useState({});
  const [realInp,setRealInp]=useState({});
  const [countdown,setCd]=useState(null);
  const [toast,setToast]=useState(null);
  const [loading,setLoading]=useState(false);

  // Stats/compare filter
  const [statsData,setStatsData]=useState([]);
  const [statsZoom,setStatsZoom]=useState(100);
  const [compareZoom,setCompareZoom]=useState(100);
  const [statsT,setStatsT]=useState(null);
  const [statsF,setStatsF]=useState(null);
  const [statsArch,setStatsArch]=useState(null); // clave de una temporada archivada elegida en la tabla (D-052)
  const [statsAnio,setStatsAnio]=useState(null); // D-065: año elegido con "Todos" los torneos (suma también los archivados)
  const [anios,setAnios]=useState([]);
  const [activeGrupo,setActiveGrupo]=useState(()=>{try{return sessionStorage.getItem('sdg_grupo')||null;}catch(e){return null;}}); // null=Competición General (todos)
  function chooseGrupo(id){setActiveGrupo(id);try{if(id)sessionStorage.setItem('sdg_grupo',id);else sessionStorage.removeItem('sdg_grupo');}catch(e){}}

  // Champions
  const [champData,setChampData]=useState([]);
  const [champFilterT,setChampFilterT]=useState(null);
  const [champFilterY,setChampFilterY]=useState(null);
  const [famaSel,setFamaSel]=useState(null); // jugador abierto en el salón de la fama
  const [champYears,setChampYears]=useState([]);

  // Grupos — now private: solo mis grupos
  const [misGrupos,setMisGrupos]=useState([]); // grupos donde el usuario es miembro
  const [grupoMiembros,setGrupoMiembros]=useState([]); // miembros del grupo actual
  const [showGrupoMembers,setShowGrupoMembers]=useState(false);
  const [currentGrupo,setCurrentGrupo]=useState(null);
  const [linkPublico,setLinkPublico]=useState(undefined); // token de la tabla pública del grupo abierto (null = apagada)
  const [showBorrar,setShowBorrar]=useState(false);const [borrarPass,setBorrarPass]=useState('');const [borrarTxt,setBorrarTxt]=useState('');const [borrarErr,setBorrarErr]=useState('');const [borrando,setBorrando]=useState(false);
  const [bienvenida,setBienvenida]=useState(null); // paso de la bienvenida (null = cerrada)
  const [perfEstado,setPerfEstado]=useState('');
  const [perfilVer,setPerfilVer]=useState(null); // id del jugador cuya tarjeta está abierta
  const [perfilData,setPerfilData]=useState(null);
  const [ajustes,setAjustes]=useState({cobros_activos:false});
  const [premiumIds,setPremiumIds]=useState(()=>new Set());
  const [premiosForm,setPremiosForm]=useState(null); // premios del grupo abierto en la ventana de miembros
  const [premiosGrupo,setPremiosGrupo]=useState(null); // premios del grupo activo (para Estadísticas)

  // Reg/chat
  const [regTxt,setRegTxt]=useState('');
  const [regId,setRegId]=useState(null);
  const [regEdit,setRegEdit]=useState(false);
  const [regDraft,setRegDraft]=useState('');
  const [chatMsgs,setChatMsgs]=useState([]);
  const [chatTxt,setChatTxt]=useState('');
  const [chatBusy,setChatBusy]=useState(false);
  const [replyTo,setReplyTo]=useState(null);
  const [reacciones,setReacciones]=useState({}); // comentario_id → [{usuario_id, emoji}]
  const [pickerFor,setPickerFor]=useState(null); // mensaje con el selector de emojis abierto
  const [chatGente,setChatGente]=useState([]); // usuarios que se pueden mencionar en el chat abierto
  const [sugerencias,setSugerencias]=useState([]); // autocompletado de @menciones
  const chatInpRef=useRef(null);
  const [silenciados,setSilenciados]=useState(()=>new Set()); // ids silenciados en el chat (lo usa el VIP)
  const [unreadCounts,setUnreadCounts]=useState({}); // chat_key -> cantidad de mensajes sin leer
  const [chatScope,setChatScope]=useState(null); // null = torneo, grupoId = grupo
  const [adminUsers,setAdminUsers]=useState([]);
  const [adminGrupos,setAdminGrupos]=useState([]);
  const [resetSelUsers,setResetSelUsers]=useState([]); // ids seleccionados para renovar randoms (VIP); vacío = todos
  const [resetTorneoGrupo,setResetTorneoGrupo]=useState(''); // torneo elegido para renovar randoms de un grupo
  const chatRef=useRef(null);
  const cdRef=useRef(null);
  const pageRef=useRef(page);
  const chatScopeRef=useRef(chatScope);
  pageRef.current=page;
  chatScopeRef.current=chatScope;

  // Auth
  const [authMode,setAuthMode]=useState(porLink?'register':'login');
  const [aUser,setAUser]=useState('');
  const [aNReal,setANReal]=useState('');
  const [aEmail,setAEmail]=useState('');
  const [aPass,setAPass]=useState('');
  const [captchaTok,setCaptchaTok]=useState(''),[captchaN,setCaptchaN]=useState(0); // D-066
  const [aPass2,setAPass2]=useState('');
  const [aLoad,setALoad]=useState(false);
  const [aErr,setAErr]=useState('');
  const [aOk,setAOk]=useState('');
  const [showVipM,setShowVipM]=useState(false);
  const [vPass,setVPass]=useState('');
  const [vUser,setVUser]=useState('');
  const [vipErr,setVipErr]=useState('');
  const [showForgot,setShowForgot]=useState(false);
  const [forgotEmail,setForgotEmail]=useState('');
  const [forgotMsg,setForgotMsg]=useState('');
  const [forgotErr,setForgotErr]=useState('');
  const [forgotLoad,setForgotLoad]=useState(false);

  // VIP
  const [showDl,setShowDl]=useState(false);
  const [dlVal,setDlVal]=useState('');
  const [showPM,setShowPM]=useState(false);
  const [editP,setEditP]=useState(null);
  const [posterga,setPosterga]=useState(null); // {p, horario, cargando}: postergar un partido (VIP)
  const [salirG,setSalirG]=useState(null); // {grupo, gente, nuevo, cargando}: el admin elige quién queda antes de salir
  const [pmSaving,setPmSaving]=useState(false);
  const [pmErr,setPmErr]=useState('');
  const [apiSeason,setApiSeason]=useState('');
  const [apiRound,setApiRound]=useState('');
  const [apiSt,setApiSt]=useState(null);
  const [fuentesSt,setFuentesSt]=useState(null); // D-058: estado de las fuentes de partidos (null, 'cargando' o la respuesta)
  const [apiMsg,setApiMsg]=useState('');
  const [showAddF,setShowAddF]=useState(false);
  const [addFCount,setAddFCount]=useState(1);

  // Modals
  const [showChamp,setShowChamp]=useState(false);
  const [champForm,setChampForm]=useState({nombre:'',torneo_id:'',primer_id:'',segundo_id:'',tercer_id:'',primer_pts:0,segundo_pts:0,tercer_pts:0,anio:new Date().getFullYear()});
  const [champEditId,setChampEditId]=useState(null);
  const [showGrupoM,setShowGrupoM]=useState(false);
  // Ingreso con Google (D-045): perfilNuevo = {real, email} cuando entró con Google y le falta crear el perfil.
  const [perfilNuevo,setPerfilNuevo]=useState(null);const [pnUser,setPnUser]=useState('');const [pnReal,setPnReal]=useState(null);
  const [pnErr,setPnErr]=useState('');const [pnLoad,setPnLoad]=useState(false);
  // Error que devuelve Google/Supabase en la dirección al volver (ej. esa cuenta de Google ya está conectada a otro usuario).
  const [oauthErr]=useState(()=>{
    const q=new URLSearchParams(location.search),hs=new URLSearchParams(location.hash.replace(/^#/,''));
    const e=q.get('error_description')||hs.get('error_description');
    if(e){q.delete('error');q.delete('error_code');q.delete('error_description');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:''));}
    return e?e.replace(/\+/g,' '):'';
  });
  // Link de invitación (D-044): ?unirse=<token>. Se guarda en el celular para que sobreviva al registro o al login.
  const [unirseToken,setUnirseToken]=useState(()=>{
    const t=new URLSearchParams(location.search).get('unirse');
    if(t){try{localStorage.setItem('sdg_unirse',t);}catch(e){}const q=new URLSearchParams(location.search);q.delete('unirse');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash);return t;}
    try{return localStorage.getItem('sdg_unirse')||'';}catch(e){return '';}
  });
  const [invitacion,setInvitacion]=useState(null); // {id, nombre, descripcion, ya_miembro} del link abierto
  const [linkInv,setLinkInv]=useState(null); // {grupo, url} del modal "Invitar"
  const [grupoMode,setGrupoMode]=useState('create'); // create|join
  const [grupoForm,setGrupoForm]=useState({nombre:'',descripcion:'',codigo:'',joinNombre:'',joinCodigo:''});
  const [joinCandidatos,setJoinCandidatos]=useState([]);
  const [grupoErr,setGrupoErr]=useState('');
  const [showPerf,setShowPerf]=useState(false);
  const [perfTeam,setPerfTeam]=useState('');
  const [perfNReal,setPerfNReal]=useState('');
  const [perfUser,setPerfUser]=useState('');
  const [perfErr,setPerfErr]=useState('');
  const [perfTeamQ,setPerfTeamQ]=useState('');
  // Equipo favorito (D-043): a la vista los 5 más elegidos (completando con los más conocidos); el resto, desplegable.
  const CONOCIDOS=['boca','river','racing','indep','san_lo'];
  const [perfTop,setPerfTop]=useState(CONOCIDOS);
  const [perfTodos,setPerfTodos]=useState(false);
  const [showPass,setShowPass]=useState(false);
  const [oldP,setOldP]=useState('');
  const [newP,setNewP]=useState('');
  const [newP2,setNewP2]=useState('');
  const [passErr,setPassErr]=useState('');

  const isVip=user?.isVip||false;
  const displayName=u=>u?.nombre||'?';

  // ── INIT ──
  const usuarioActualRef=useRef(null); // id del usuario ya cargado en pantalla
  useEffect(()=>{
    try{sessionStorage.removeItem('sdg_user');}catch(e){}
    let alive=true;
    const hydrate=async(session)=>{if(!session?.user){usuarioActualRef.current=null;if(alive){setUser(null);setScreen(oauthErr||porLink?'auth':'landing');}return;}
    const pedirPerfil=()=>db.from('usuarios').select('id,nombre,equipo_favorito,created_at,es_admin,debe_cambiar_clave,chat_silenciado,estado').eq('id',session.user.id).maybeSingle();
    let {data,error}=await pedirPerfil();
    // Un corte de red no es "no tiene perfil": se reintenta y, si sigue fallando, no se cierra la sesión (D-060).
    for(let i=1;error&&alive&&i<=3;i++){await new Promise(r=>setTimeout(r,i*1500));({data,error}=await pedirPerfil());}
    if(!alive)return;
    if(error){console.error('perfil',error.message);setScreen(x=>x==='cargando'?'landing':x);return;}
    if(!data){
      // Entró con Google y todavía no tiene perfil (D-045): pedirle usuario y nombre real. Si no, la sesión no sirve.
      const prov=session.user.app_metadata?.providers||[],meta=session.user.user_metadata||{};
      // Directo al "Último paso": si quedaba en la portada, la portada ganaba y no se veía (2026-12-12).
      if(prov.length&&!prov.includes('email')){setUser(null);setPerfilNuevo({real:meta.full_name||meta.name||'',email:session.user.email||''});setScreen('auth');return;}
      await db.auth.signOut();setUser(null);setScreen('landing');return;}
    await sumarNombresReales([data]);if(!alive)return;
    setPerfilNuevo(null);
    const prov=session.user.app_metadata?.providers||['email'];
    const u={...data,isVip:!!data.es_admin,conClave:prov.includes('email'),conGoogle:prov.includes('google')};
    // Supabase vuelve a avisar de la sesión cada vez que se vuelve a la app: con el mismo usuario no se pisa el premium,
    // ni lo que se está escribiendo en Mi perfil, ni la pantalla en la que está.
    const mismo=usuarioActualRef.current===u.id;usuarioActualRef.current=u.id;
    setForcePassword(!!data.debe_cambiar_clave);
    if(mismo){setUser(prev=>{if(prev?.id!==u.id)return u;return Object.keys(u).some(k=>prev[k]!==u[k])?{...prev,...u}:prev;});setScreen(x=>x==='cargando'?'auth':x);return;}
    setUser(u);registrarVisita(u);setScreen('auth');setAuthMode('login');setPerfTeam(u.equipo_favorito||'');setPerfNReal(u.nombre_real||'');setPerfEstado(u.estado||'');setPerfUser(u.nombre||'');};
    db.auth.getSession().then(({data})=>hydrate(data.session)).catch(()=>{if(alive)setScreen(x=>x==='cargando'?'landing':x);});
    setTimeout(()=>{if(alive)setScreen(x=>x==='cargando'?'landing':x);},10000); // por si la red no responde
    const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>{if(session)queueMicrotask(()=>hydrate(session));else if(alive){usuarioActualRef.current=null;setUser(null);setScreen(_event==='INITIAL_SESSION'&&porLink?'auth':'landing');}});
    loadTorneos();return()=>{alive=false;subscription.unsubscribe();};
  },[]);
  // Al iniciar sesión: refrescar visibilidad de torneos y no mostrar uno oculto a usuarios comunes
  useEffect(()=>{
    if(!user||user.isVip)return;
    (async()=>{
      const {data:todos}=await db.from('torneos').select('*').order('orden');
      if(!todos?.length)return;
      const data=separarTorneos(todos);
      setTorneos(data);
      setCurT(prev=>{
        if(prev&&data.find(t=>t.id===prev.id&&t.visible!==false))return prev;
        const v=data.find(t=>t.visible!==false);
        return v||prev;
      });
    })();
  },[user?.id]);
  useEffect(()=>{
    if(window.location.hash==='#sdg-portal-9236'){
      setScreen('auth');
      setTimeout(()=>setShowVipM(true),150);
      history.replaceState(null,'',window.location.pathname+window.location.search);
    }
  },[]);
  useEffect(()=>{
    document.body.classList.toggle('landing-bg',screen==='landing');
    return ()=>document.body.classList.remove('landing-bg');
  },[screen]);
  useEffect(()=>{if(user){usuariosRef.current.clear();loadAutoCount();loadMisGrupos();}},[user,curT]);
  useEffect(()=>{if(user)loadUnreadCounts();},[user,misGrupos]);
  useEffect(()=>{
    if(!user)return;
    // Con la app oculta (otra pestaña, celular bloqueado) no se consulta: ahorra cupo de Supabase (docs/limites-gratis.md).
    const tick=async()=>{
      if(document.hidden)return;
      // Primero marcar como leído el chat que está abierto, después contar (evita que el badge parpadee)
      if(pageRef.current==='chat'){
        const ck=chatScopeRef.current||'general';
        const msgs=await loadChat(chatScopeRef.current);
        await markChatRead(ck,msgs);
      }
      await loadUnreadCounts();
    };
    const iv=setInterval(tick,30000);
    const alVolver=()=>{if(!document.hidden)tick();};
    document.addEventListener('visibilitychange',alVolver);
    return ()=>{clearInterval(iv);document.removeEventListener('visibilitychange',alVolver);};
  },[user,misGrupos]);
  // Con sesión: antes de entrar la base no deja leer las fechas, y hay que pedirlas de nuevo al entrar (D-060).
  useEffect(()=>{if(curT&&user?.id&&fechaDe===curT.id+user.id)loadFP();},[curT,curF,user?.id,fechaDe]);
  // Al entrar o cambiar de torneo se abre la fecha que se está jugando, no siempre la 1 (D-063).
  useEffect(()=>{
    if(!curT?.id||!user?.id)return;
    let vale=true;pedidoFP.current++;setLoading(true);
    fechaVigente(curT.id).catch(()=>1).then(n=>{if(!vale)return;setCurF(Math.min(n,curT.total_fechas||n));setFechaDe(curT.id+user.id);});
    return()=>{vale=false;};
  },[curT?.id,user?.id]);
  useEffect(()=>{if(user&&partidos.length)loadMyPreds();},[user,partidos]);
  // Premium y cobros (D-038). Si la base todavía no tiene sql/44, todo queda apagado sin romper nada.
  async function cargarPremium(){
    if(!user?.id)return;
    const aj=await cargarAjustes(true);setAjustes(aj);
    const hoyAr=new Date().toLocaleDateString('en-CA',{timeZone:'America/Argentina/Buenos_Aires'});
    const [yo,todos]=await Promise.all([
      db.from('usuarios').select('premium_hasta').eq('id',user.id).maybeSingle(),
      db.from('usuarios').select('id').gte('premium_hasta',hoyAr),
    ]);
    const ph=yo.error?null:yo.data?.premium_hasta||null;
    setUser(u=>u&&u.premium_hasta!==ph?{...u,premium_hasta:ph}:u);
    aplicarTema({premium_hasta:ph});
    setPremiumIds(new Set((todos.data||[]).map(x=>x.id)));
  }
  useEffect(()=>{cargarAjustes().then(setAjustes);},[]); // para el botón de arrepentimiento de la portada
  useEffect(()=>{if(user?.id)cargarPremium();},[user?.id]);
  useEffect(()=>{
    if(!user?.id)return;
    const q=new URLSearchParams(location.search);const ref=q.get('ref'),est=q.get('pago');
    if(!est)return;
    history.replaceState(null,'',location.pathname);
    if(est==='error'){showT('❌ El pago no se completó','error');return;}
    if(ref&&/^[0-9a-f-]{36}$/.test(ref))esperarPago(ref,showT,async()=>{await cargarPremium();await loadMisGrupos();});
  },[user?.id]);
  useEffect(()=>{if(page==='stats')loadStats();},[page,statsT,statsF,statsArch,statsAnio,curT,activeGrupo]);
  useEffect(()=>{if(page==='stats'&&!anios.length)db.rpc('anios_jugados').then(({data})=>setAnios(data||[]));},[page]);
  useEffect(()=>{setStatsArch(null);},[statsT]);
  useEffect(()=>{setNomFVal(fechaObj?.nombre||'');},[fechaObj?.id]);
  useEffect(()=>{if(showChamp&&isVip)loadAllUsers();},[showChamp]);
  useEffect(()=>{if(page!=='stats'||!activeGrupo){setPremiosGrupo(null);return;}db.from('grupo_premios').select('activo,premios,nota').eq('grupo_id',activeGrupo).maybeSingle().then(({data})=>setPremiosGrupo(data||null));},[page,activeGrupo]);
  // Panel "estado de la fecha": se carga al abrirlo y se recarga si cambia la fecha, el grupo o se guardan pronósticos.
  const [estadoOpen,setEstadoOpen]=useState(false);
  const [estado,setEstado]=useState(null); // null = cargando
  useEffect(()=>{if(estadoOpen&&fechaObj?.id)loadEstado();},[estadoOpen,fechaObj?.id,activeGrupo,myPreds]);
  useEffect(()=>{if(page==='compare'&&partidos.length)loadCompare();},[page,partidos,activeGrupo]);
  useEffect(()=>{if(page==='campeones'){loadChampions();}},[page]);
  useEffect(()=>{if(page==='reglamento')loadReglamento();},[page]);
  useEffect(()=>{if(page==='chat'){loadChat(chatScope).then(msgs=>markChatRead(chatScope||'general',msgs));setReplyTo(null);setPickerFor(null);setSugerencias([]);loadChatGente(chatScope);}},[page,curT,chatScope]);
  useEffect(()=>{if((page==='admin_users'||page==='vip')&&isVip)loadAdminUsers();},[page]);
  useEffect(()=>{if((page==='admin_users'||page==='chat')&&isVip)loadSilenciados();},[page]);
  useEffect(()=>{if(page==='admin_grupos'&&isVip)loadAdminGrupos();},[page]);
  useEffect(()=>{if(chatRef.current)chatRef.current.scrollTop=chatRef.current.scrollHeight;},[chatMsgs]);
  const rellenarRef=useRef(null);
  rellenarRef.current=rellenarRandoms; // siempre la versión más reciente (con partidos y torneo actuales)
  useEffect(()=>{if(user?.id&&rellenarRef.current)rellenarRef.current();},[user?.id]);
  // El cron del servidor puede rellenar con la página abierta: refrescar contador y pronósticos cada minuto.
  useEffect(()=>{if(!user?.id)return;const tick=()=>{if(document.hidden)return;loadAutoCountRef.current?.();loadMyPredsRef.current?.();};const iv=setInterval(tick,60000);const alVolver=()=>{if(!document.hidden)tick();};document.addEventListener('visibilitychange',alVolver);return()=>{clearInterval(iv);document.removeEventListener('visibilitychange',alVolver);};},[user?.id]);
  useEffect(()=>{
    clearInterval(cdRef.current);
    if(!fechaObj?.deadline){setCd(null);return;}
    // Si la fecha cierra mientras se está mirando, se pide el relleno en el momento; si ya estaba cerrada, lo hizo el cron.
    let abierta=false;
    const tick=()=>{const diff=new Date(fechaObj.deadline)-new Date();setCd(diff);if(diff>0){abierta=true;return;}clearInterval(cdRef.current);if(abierta&&user&&rellenarRef.current)rellenarRef.current();};
    tick();cdRef.current=setInterval(tick,1000);
    return()=>clearInterval(cdRef.current);
  },[fechaObj,user,isVip]);

  async function loadTorneos(){const {data:todos}=await db.from('torneos').select('*').order('orden');const data=separarTorneos(todos);if(data?.length){setTorneos(data);const vis=(isVip?data:data.filter(t=>t.visible!==false));setCurT(vis[0]||data[0]);}}
  // Nombre real: la base solo da el propio y el de los compañeros de grupo (todos, al VIP). D-063.
  async function sumarNombresReales(lista,idDe=u=>u.id,poner=(u,r)=>{u.nombre_real=r;}){
    if(!lista.length)return lista;
    const {data,error}=await db.rpc('nombres_reales',{p_ids:[...new Set(lista.map(idDe))]});
    if(error)console.error('nombres_reales',error.message);
    const m=new Map((data||[]).map(r=>[r.id,r.nombre_real]));
    lista.forEach(u=>poner(u,m.get(idDe(u))||''));
    return lista;
  }
  const conRealEnMiembro=l=>sumarNombresReales(l,m=>m.usuario_id,(m,r)=>{if(m.usuarios)m.usuarios.nombre_real=r;});
  // Usuarios: se piden solo los que se muestran (no la lista entera: con miles de usuarios pesaría mucho, D-033).
  // Quedan guardados en usuariosRef hasta cambiar de torneo.
  async function cargarUsuarios(ids){
    const unicos=[...new Set(ids)].filter(Boolean);
    const faltan=unicos.filter(id=>!usuariosRef.current.has(id));
    for(let i=0;i<faltan.length;i+=150){
      const {data}=await db.from('usuarios').select('id,nombre,equipo_favorito').in('id',faltan.slice(i,i+150));
      await sumarNombresReales(data||[]);
      (data||[]).forEach(u=>usuariosRef.current.set(u.id,u));
    }
    return unicos.map(id=>usuariosRef.current.get(id)).filter(Boolean).sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));
  }
  // Lista completa: solo para el VIP al cargar campeones.
  async function loadAllUsers(){const {data}=await todas(()=>db.from('usuarios').select('id,nombre,equipo_favorito'));setChampUsers((data||[]).sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||'')));}
  async function loadAdminUsers(){const {data}=await db.rpc('usuarios_admin');setAdminUsers(data||[]);} // el email solo lo ve el VIP
  async function loadAdminGrupos(){
    const {data}=await db.from('grupos').select('id,nombre,descripcion,creador_id,created_at,'+COLUMNAS_PRO).order('nombre');
    const codigos=await codigosDeGrupos();
    const withInfo=await Promise.all((data||[]).map(async g=>{
      let creatorName='(desconocido)';
      if(g.creador_id){
        const {data:cu}=await db.from('usuarios').select('nombre').eq('id',g.creador_id).single();
        if(cu)creatorName=cu.nombre;
      } else {
        creatorName='señaldegol (Admin)';
      }
      const {count}=await db.from('grupo_miembros').select('id',{count:'exact',head:true}).eq('grupo_id',g.id);
      return {...g,codigo:codigos[g.id]||'',creatorName,memberCount:count||0};
    }));
    setAdminGrupos(withInfo);
  }
  const loadAutoCountRef=useRef(null);loadAutoCountRef.current=loadAutoCount;
  const loadMyPredsRef=useRef(null);loadMyPredsRef.current=loadMyPreds;
  // Randoms anotados y renovaciones (de a 1000 filas, el tope de Supabase). Filtra por torneo y usuario si se pasan.
  async function cargarRandoms(torneoClave,usuarioId){
    const todo=async(tabla,cols)=>{let filas=[];for(let from=0;from<200000;from+=1000){let q=db.from(tabla).select(cols).order('id').range(from,from+999);if(torneoClave)q=q.eq('torneo_clave',torneoClave);if(usuarioId)q=q.eq('usuario_id',usuarioId);const {data,error}=await q;if(error){console.error(tabla,error.message);break;}filas=filas.concat(data||[]);if(!data||data.length<1000)break;}return filas;};
    const [autos,renov]=await Promise.all([todo('autos_usados','usuario_id,torneo_clave,fecha_numero,creado_en'),todo('renovaciones_randoms','usuario_id,torneo_clave,grupo_id,creado_en')]);
    return {autos,renov};
  }
  // Contador de la pantalla de pronósticos: sigue a la tabla general.
  async function loadAutoCount(){
    if(!user||!curT)return;
    const {autos,renov}=await cargarRandoms(curT.clave,user.id);
    const ult=renov.filter(r=>!r.grupo_id).reduce((m,r)=>Math.max(m,Date.parse(r.creado_en)),-Infinity);
    setAutoUsed(Math.min(AUTO_LIMIT,autos.filter(a=>Date.parse(a.creado_en)>ult).length));
    setMisSinPts(randomsSinPuntos(autos,renov,null));
  }

  async function loadMisGrupos(){
    if(!user)return;
    const {data,error}=await db.from('grupo_miembros').select('grupo_id,is_admin,grupos(id,nombre,descripcion,creador_id,'+COLUMNAS_PRO+')').eq('usuario_id',user.id);
    if(error){console.error('mis grupos',error.message);return;}
    const codigos=await codigosDeGrupos();
    const lista=(data||[]).map(m=>({...m.grupos,codigo:codigos[m.grupos?.id]||'',isAdmin:m.is_admin||m.grupos?.creador_id===user.id}));
    // Pedidos para entrar a los grupos que administra (D-039): se ven en la tarjeta del grupo.
    const admin=lista.filter(g=>g.isAdmin&&g.aprobar_entradas).map(g=>g.id);
    if(admin.length){const {data:sol}=await db.from('grupo_solicitudes').select('grupo_id').in('grupo_id',admin);(sol||[]).forEach(x=>{const g=lista.find(y=>y.id===x.grupo_id);if(g)g.pedidos=(g.pedidos||0)+1;});}
    setMisGrupos(lista);
    // Si ya no está en el grupo que estaba mirando (se fue, lo sacaron, se borró u otra cuenta en el mismo celular).
    const sigue=id=>!id||lista.some(g=>g.id===id);
    setActiveGrupo(id=>{if(sigue(id))return id;try{sessionStorage.removeItem('sdg_grupo');}catch(e){}return null;});
    setChatScope(id=>sigue(id)?id:null);
  }
  // Códigos de los grupos que administra el usuario (todos, si es el VIP), por id de grupo.
  async function codigosDeGrupos(){const {data}=await db.rpc('codigos_grupos');const m={};(data||[]).forEach(c=>{m[c.id]=c.codigo;});return m;}

  async function loadGrupoMembers(grupoId){
    const {data}=await db.from('grupo_miembros').select('usuario_id,is_admin,usuarios(nombre)').eq('grupo_id',grupoId);
    setGrupoMiembros(await conRealEnMiembro(data||[]));
  }

  // La primera fecha con algún partido por jugar; si ya se jugaron todos, la última con partidos. Un partido postergado
  // no la frena, y uno viejo al que le falta el resultado tampoco.
  async function fechaVigente(torneoId){
    const {data,error}=await db.from('fechas').select('numero,partidos(horario,goles_local,postergado)').eq('torneo_id',torneoId).order('numero');
    if(error)return 1;
    const con=(data||[]).filter(f=>f.partidos?.length),ayer=Date.now()-86400000;
    // Un partido sin horario ni resultado solo cuenta si no se jugó ninguna fecha posterior.
    const jugada=con.reduce((m,f)=>f.partidos.some(p=>p.goles_local!=null)?f.numero:m,0);
    const viva=con.find(f=>f.partidos.some(p=>p.goles_local==null&&!p.postergado&&(p.horario?Date.parse(p.horario)>ayer:f.numero>=jugada)));
    return (viva||con[con.length-1])?.numero||1;
  }
  const pedidoFP=useRef(0),pedidoPreds=useRef(0),pedidoCmp=useRef(0),pedidoStats=useRef(0),pedidoChat=useRef(0);
  async function loadFP(){
    // Solo vale la respuesta del último torneo/fecha elegido (si no, una lenta pisaba a la nueva).
    const pedido=++pedidoFP.current,viejo=()=>pedido!==pedidoFP.current;
    setLoading(true);
    let {data:f,error}=await db.from('fechas').select('*').eq('torneo_id',curT.id).eq('numero',curF).maybeSingle();
    if(viejo())return;
    if(error&&error.code!=='PGRST116'){showT('Error cargando fecha','error');setLoading(false);return;}
    if(!f&&!isVip){setFechaObj(null);setPartidos([]);setLoading(false);return;} // solo el VIP crea fechas
    if(!f){const {data:nf,error:ie}=await db.from('fechas').insert({torneo_id:curT.id,numero:curF}).select().single();if(viejo())return;if(ie){showT('Error: '+ie.message,'error');setLoading(false);return;}f=nf;}
    const {data:ps,error:pe}=await db.from('partidos').select('*').eq('fecha_id',f.id).order('horario',{ascending:true,nullsFirst:false}).order('posicion');
    if(viejo())return;
    if(pe){showT('Error cargando los partidos','error');setLoading(false);return;}
    setFechaObj(f);setPartidos(ps||[]);
    // Pre-fill realInp ONLY for VIP admin (so they can see and edit existing results)
    // Regular users have separate 'inputs' state that is never pre-filled
    if(isVip){
      const ri={};(ps||[]).forEach(p=>{if(p.goles_local!=null){ri[p.id+'_l']=p.goles_local;ri[p.id+'_v']=p.goles_visitante;}});setRealInp(ri);
    }
    setLoading(false);
  }

  async function loadMyPreds(){
    if(!user||!partidos.length){setMyPreds({});return;}
    const pedido=++pedidoPreds.current;
    const {data,error}=await db.from('pronosticos').select('*').eq('usuario_id',user.id).in('partido_id',partidos.map(p=>p.id));
    if(pedido!==pedidoPreds.current)return;
    if(error){console.error('mis pronósticos',error.message);return;}
    const map={};(data||[]).forEach(p=>{map[p.partido_id]=p;});setMyPreds(map);
  }

  // El relleno de randoms lo hace la base (función rellenar_randoms, corre cada 5 minutos para todos).
  // La página solo la pide al cerrar una fecha o al entrar, para no esperar al cron, y refresca lo que se ve.
  async function rellenarRandoms(){
    try{await db.rpc('rellenar_randoms');}catch(e){ /* si falla, lo completa el cron */ }
    await loadMyPreds();await loadAutoCount();
  }

  async function loadCompare(){
    const pedido=++pedidoCmp.current;
    if(!partidos.length){setAllPreds([]);return;}
    // Jugadores a mostrar: todos, los mismos que en la tabla de posiciones del torneo (D-062).
    const [{filas:data,error},tp,rr]=await Promise.all([todasLasFilas(()=>db.from('pronosticos').select('*').in('partido_id',partidos.map(p=>p.id))),todas(()=>db.rpc('tabla_posiciones',{p_torneo:curT?.clave||null,p_fecha:null,p_grupo:activeGrupo||null}),'usuario_id'),curT?cargarRandoms(curT.clave):{autos:[],renov:[]}]);
    if(pedido!==pedidoCmp.current)return;
    const usersToShow=(tp.data||[]).map(f=>({id:f.usuario_id,nombre:f.nombre,nombre_real:f.nombre_real,equipo_favorito:f.equipo_favorito})).sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));
    if(error||tp.error){console.error('comparativa',(error||tp.error).message);showT('❌ No se pudo cargar la comparativa','error');return;}
    setCompareSinPts(randomsSinPuntos(rr.autos,rr.renov,activeGrupo));
    setAllPreds(data||[]);
    setAllUsers(usersToShow);
  }

  // Tabla de posiciones: la calcula la base (tabla_posiciones) y devuelve una fila por jugador.
  async function loadStats(){
    const pedido=++pedidoStats.current;
    const {data,error}=await todas(()=>db.rpc('tabla_posiciones',{p_torneo:statsArch||statsT||null,p_fecha:statsT&&statsF!==null?statsF:null,p_grupo:activeGrupo||null,...(!statsT&&statsAnio?{p_anio:statsAnio}:{})}),'usuario_id');
    if(pedido!==pedidoStats.current)return;
    if(error){console.error('tabla_posiciones',error.message);showT('❌ No se pudo cargar la tabla','error');setStatsData([]);return;}
    // En un grupo se muestra el nombre real. Una fila por jugador: dos con el mismo nombre no se suman (D-060).
    setStatsData((data||[]).map(u=>({id:u.usuario_id,nombre:activeGrupo?(u.nombre_real||u.nombre):u.nombre,equipo:u.equipo_favorito||'',pts:u.pts,aP:u.ap,aG:u.ag,total:u.total})).sort((a,b)=>b.pts-a.pts||(b.total>0)-(a.total>0)));
  }

  async function loadChampions(){
    const {data}=await db.from('temporadas').select(`*,torneos(nombre,icono,clave),u1:usuarios!temporadas_primer_id_fkey(nombre,equipo_favorito),u2:usuarios!temporadas_segundo_id_fkey(nombre,equipo_favorito),u3:usuarios!temporadas_tercer_id_fkey(nombre,equipo_favorito)`).is('grupo_id',null).order('anio',{ascending:false});
    setChampData(data||[]);setChampYears([...new Set((data||[]).map(t=>t.anio).filter(Boolean))].sort((a,b)=>b-a));
  }
  async function loadReglamento(){const {data}=await db.from('reglamento').select('*').limit(1).single();if(data){setRegTxt(data.contenido);setRegId(data.id);setRegDraft(data.contenido);}}

  // Notificaciones de chat: cuántos mensajes sin leer hay en cada chat (General + cada grupo)
  function filterChatQuery(q,chatKey){
    return chatKey==='general'?q.eq('torneo_clave','general').is('grupo_id',null):q.eq('grupo_id',chatKey).is('torneo_clave',null);
  }
  async function loadUnreadCounts(){
    if(!user)return;
    const myId=user.id;
    const chatKeys=['general',...misGrupos.map(g=>g.id)];
    if(chatKeys.length===0){setUnreadCounts({});return;}
    const {data:reads,error:readError}=await db.from('chat_lecturas').select('chat_key,last_read_at').eq('usuario_id',myId);
    if(readError)console.error('chat_lecturas select error',readError.message||readError);
    const readMap={};(reads||[]).forEach(r=>{readMap[r.chat_key]=r.last_read_at;});
    const counts={};
    await Promise.all(chatKeys.map(async ck=>{
      let q=db.from('comentarios').select('id',{count:'exact',head:true});
      q=filterChatQuery(q,ck);
      if(readMap[ck])q=q.gt('created_at',readMap[ck]);
      q=isVip?q.not('usuario_id','is',null):q.or(`usuario_id.is.null,usuario_id.neq.${myId}`);
      const {count,error}=await q;
      if(error)console.error('chat unread count error',error.message||error);
      counts[ck]=count||0;
    }));
    setUnreadCounts(counts);
  }
  async function markChatRead(chatKey,mensajesActuales){
    if(!user)return;
    const ck=chatKey||'general';
    const myId=user.id;
    let lastReadAt=(mensajesActuales||[]).reduce((max,m)=>m.created_at&&(!max||m.created_at>max)?m.created_at:max,null)||new Date().toISOString();
    try{
      const {data:existing,error:selectError}=await db.from('chat_lecturas').select('last_read_at').eq('usuario_id',myId).eq('chat_key',ck).maybeSingle();
      if(selectError)console.error('chat_lecturas select error',selectError.message||selectError);
      if(existing?.last_read_at&&existing.last_read_at>lastReadAt)lastReadAt=existing.last_read_at;
      const {error:upsertError}=await db.from('chat_lecturas').upsert({usuario_id:myId,chat_key:ck,last_read_at:lastReadAt},{onConflict:'usuario_id,chat_key'});
      if(upsertError)console.error('chat_lecturas upsert error',upsertError.message||upsertError);
    }catch(e){console.error('chat_lecturas error',e?.message||e);}
    setUnreadCounts(prev=>({...prev,[ck]:0}));
  }

  // CHAT FIX: correct column usage
  // ── Reacciones y menciones del chat ──
  const EMOJIS=['👍','❤️','😂','😮','😢','🔥','⚽'];
  async function loadReacciones(ids){
    if(!ids.length){setReacciones({});return;}
    const {data,error}=await db.from('comentario_reacciones').select('comentario_id,usuario_id,emoji').in('comentario_id',ids);
    if(error){console.error('reacciones',error.message);return;}
    const m={};(data||[]).forEach(r=>{(m[r.comentario_id]=m[r.comentario_id]||[]).push(r);});
    setReacciones(m);
  }
  async function toggleReaccion(msgId,emoji){
    setPickerFor(null);
    const mia=(reacciones[msgId]||[]).some(r=>r.usuario_id===user.id&&r.emoji===emoji);
    const {error}=mia
      ?await db.from('comentario_reacciones').delete().eq('comentario_id',msgId).eq('usuario_id',user.id).eq('emoji',emoji)
      :await db.from('comentario_reacciones').insert({comentario_id:msgId,usuario_id:user.id,emoji});
    if(error){showT('❌ No se pudo guardar la reacción','error');return;}
    await loadReacciones(chatMsgs.map(m=>m.id));
  }
  async function loadChatGente(scope){
    if(scope){
      const {data}=await db.from('grupo_miembros').select('usuarios(id,nombre)').eq('grupo_id',scope);
      setChatGente((data||[]).map(m=>m.usuarios).filter(u=>u?.nombre));
    } else {
      const {data:sinOrden}=await todas(()=>db.from('usuarios').select('id,nombre'));const data=(sinOrden||[]).sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||''));
      setChatGente((data||[]).filter(u=>u.nombre));
    }
  }
  // Autocompletado: si justo antes del cursor hay "@algo", sugiere usuarios cuyo nombre empieza con "algo".
  function onChatChange(e){
    const v=e.target.value;setChatTxt(v);
    const antes=v.slice(0,e.target.selectionStart??v.length);
    const m=antes.match(/@([^@\n]{0,20})$/);
    if(!m){setSugerencias([]);return;}
    const q=m[1].toLowerCase();
    setSugerencias(chatGente.filter(u=>u.id!==user.id&&u.nombre.toLowerCase().startsWith(q)).slice(0,6));
  }
  function elegirMencion(nombre){
    const el=chatInpRef.current;const cur=el?.selectionStart??chatTxt.length;
    const antes=chatTxt.slice(0,cur).replace(/@([^@\n]{0,20})$/,'@'+nombre+' ');
    const nuevo=antes+chatTxt.slice(cur);
    setChatTxt(nuevo);setSugerencias([]);
    setTimeout(()=>{if(el){el.focus();el.setSelectionRange(antes.length,antes.length);}},0);
  }
  // Texto del mensaje con las menciones resaltadas (nombres más largos primero, por los que tienen espacios).
  function textoConMenciones(texto){
    const nombres=chatGente.map(u=>u.nombre).sort((a,b)=>b.length-a.length).map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
    if(!nombres.length||!texto.includes('@'))return texto;
    const re=new RegExp('@('+nombres.join('|')+')(?![\\p{L}\\p{N}_])','giu');
    const partes=[];let ultimo=0,m;
    while((m=re.exec(texto))){
      if(m.index>ultimo)partes.push(texto.slice(ultimo,m.index));
      const yo=m[1].toLowerCase()===(user.nombre||'').toLowerCase();
      partes.push(h('span',{key:m.index,className:`mencion${yo?' yo':''}`},m[0]));
      ultimo=m.index+m[0].length;
    }
    if(ultimo<texto.length)partes.push(texto.slice(ultimo));
    return partes;
  }
  // ── Moderación del chat ──
  async function loadSilenciados(){const {data}=await todas(()=>db.from('usuarios').select('id').eq('chat_silenciado',true));setSilenciados(new Set((data||[]).map(u=>u.id)));}
  async function silenciar(id,nombre,silenciar){
    if(!window.confirm(silenciar?`¿Silenciar a ${nombre}? Va a poder seguir jugando, pero no va a poder escribir ni reaccionar en el chat.`:`¿Quitarle el silencio a ${nombre}?`))return;
    const {error}=await db.rpc('silenciar_usuario',{u:id,silenciar});
    if(error){showT('❌ '+error.message,'error');return;}
    await loadSilenciados();showT(silenciar?`🔇 ${nombre} silenciado`:`🔊 ${nombre} puede volver a escribir`,'success');
  }
  async function borrarMensaje(msg){
    if(!window.confirm('¿Borrar este mensaje? No se puede deshacer.'))return;
    const {error}=await db.from('comentarios').delete().eq('id',msg.id);
    if(error){showT('❌ No se pudo borrar','error');return;}
    if(replyTo?.id===msg.id)setReplyTo(null);
    await loadChat(chatScope);
  }
  async function loadChat(scope=chatScope){
    try{
      let q=db.from('comentarios').select('*,usuarios(nombre,equipo_favorito)').order('created_at',{ascending:false}).limit(120);
      q=filterChatQuery(q,scope||'general');
      const pedido=++pedidoChat.current;
      const {data,error}=await q;
      if(pedido!==pedidoChat.current)return data?data.slice().reverse():[];
      if(error){console.error('chat load error',error);return [];} // se deja lo que ya se veía
      const ordenados=(data||[]).slice().reverse();
      setChatMsgs(ordenados);
      await loadReacciones(ordenados.map(m=>m.id));
      return ordenados;
    }catch(e){console.error(e);return[];}
  }

  // AUTH
  async function invokeCuenta(payload){
    const {data,error}=await db.functions.invoke('cuentas',{body:payload});
    // Con status 4xx/5xx supabase-js no devuelve el cuerpo en data: el mensaje de la función está en error.context.
    if(error){let msg='';try{msg=(await error.context.json())?.error||'';}catch(e){}throw new Error(msg||'No se pudo conectar con el servidor. Intentá de nuevo.');}
    if(data?.error)throw new Error(data.error);return data;}
  function msgClaveAuth(error){return /different/i.test(error?.message||'')?'La contraseña nueva tiene que ser distinta de la actual.':'No se pudo cambiar la contraseña. Intentá de nuevo.';}
  async function cargarPerfilAuth(email,password){const {error}=await db.auth.signInWithPassword({email,password});if(error)throw new Error('Usuario o contraseña incorrectos.');}
  async function doLogin(){
    if(!aUser.trim()||!aPass){setAErr('Completá usuario y contraseña.');return;}setALoad(true);setAErr('');
    try{const data=await invokeCuenta({accion:'login',usuario:aUser.trim(),password:aPass});if(data.clave_corta){setResetToken(data.token);setResetErr('Por seguridad, elegí una contraseña nueva de al menos 6 caracteres.');setNewP('');setNewP2('');setALoad(false);return;}await cargarPerfilAuth(data.email_interno,aPass);setALoad(false);}
    catch(e){setAErr(e.message);setALoad(false);}
  }
  async function submitReset(){
    if(newP.length<6){setResetErr('La contraseña debe tener al menos 6 caracteres.');return;}if(newP!==newP2){setResetErr('Las contraseñas no coinciden.');return;}
    setALoad(true);setResetErr('');try{const d=await invokeCuenta({accion:'restablecer',token:resetToken,password:newP});await cargarPerfilAuth(d.email_interno,newP);history.replaceState(null,'',location.pathname+location.hash);setResetToken('');setNewP('');setNewP2('');setALoad(false);}catch(e){setResetErr(e.message);setALoad(false);}
  }
  async function updateForcedPassword(){if(newP.length<6){setPassErr('La contraseña debe tener al menos 6 caracteres.');return;}if(newP!==newP2){setPassErr('Las contraseñas no coinciden.');return;}setPassErr('');const {error}=await db.auth.updateUser({password:newP});if(error){setPassErr(msgClaveAuth(error));return;}const {error:dbError}=await db.rpc('clave_cambiada');if(dbError){setPassErr('No se pudo actualizar el perfil. Intentá nuevamente.');return;}setUser(prev=>({...prev,debe_cambiar_clave:false}));setForcePassword(false);setNewP('');setNewP2('');}


  async function doRegister(){
    const nombre=aUser.trim();if(!nombre||nombre.length<2){setAErr('El usuario debe tener al menos 2 caracteres.');return;}if(!aNReal.trim()||aNReal.trim().split(' ').filter(Boolean).length<2){setAErr('Ingresá tu nombre Y apellido real (ej: Juan García).');return;}if(!aEmail.trim()||!aEmail.includes('@')){setAErr('Ingresá un email válido.');return;}if(aPass.length<6){setAErr('La contraseña debe tener al menos 6 caracteres.');return;}if(aPass!==aPass2){setAErr('Las contraseñas no coinciden.');return;}
    if(TURNSTILE_KEY&&!captchaTok){setAErr('Esperá un segundo a que se complete la verificación de abajo.');return;}
    setALoad(true);setAErr('');try{const data=await invokeCuenta({accion:'registro',nombre,nombre_real:aNReal.trim(),email:aEmail.trim().toLowerCase(),password:aPass,captcha:captchaTok});await cargarPerfilAuth(data.email_interno,aPass);await rellenarRandoms();setALoad(false);}catch(e){setAErr(e.message);setALoad(false);setCaptchaTok('');setCaptchaN(n=>n+1);}
  }
  async function doVipLogin(){
    if(!vUser.trim()){setVipErr('Ingresá el usuario.');return;}if(!vPass){setVipErr('Ingresá la contraseña.');return;}setVipErr('');
    try{const data=await invokeCuenta({accion:'login',usuario:vUser.trim(),password:vPass});if(data.clave_corta){setResetToken(data.token);setResetErr('Por seguridad, elegí una contraseña nueva de al menos 6 caracteres.');setShowVipM(false);return;}await cargarPerfilAuth(data.email_interno,vPass);const {data:{user:authUser}}=await db.auth.getUser();const {data:row}=await db.from('usuarios').select('id,es_admin').eq('id',authUser.id).single();if(!row?.es_admin){await db.auth.signOut();setVipErr('Usuario incorrecto.');return;}setShowVipM(false);setVPass('');setVUser('');setPage('vip');}
    catch(e){setVipErr(e.message==='Usuario o contraseña incorrectos.'?'Contraseña incorrecta.':e.message);}
  }

  async function doForgotPassword(){if(!forgotEmail.trim()||!forgotEmail.includes('@')){setForgotErr('Ingresá un email válido.');return;}setForgotLoad(true);setForgotErr('');setForgotMsg('');try{await invokeCuenta({accion:'recuperar',email:forgotEmail.trim().toLowerCase(),url_base:location.origin+location.pathname});setForgotMsg('✅ Te enviamos un email. Revisá tu bandeja (y spam).');}catch(e){setForgotErr(e.message);}setForgotLoad(false);}
  // D-046: cerrar sesión no apaga los avisos de esta cuenta en este celular (solo se apagan desde los ajustes del celular).
  async function logout(){setAvisosOn(false);await db.auth.signOut();setUser(null);setMyPreds({});setInputs({});setAErr('');setAOk('');setAPass('');setAPass2('');setANReal('');setAEmail('');setPage('prode');chooseGrupo(null);setChatScope(null);setScreen('landing');}

  // PRONÓSTICOS
  // Igual que partido_cerrado() en la base (sql/57): con horario de cierre, cierra la fecha entera; sin horario, cada
  // partido cierra cuando empieza o cuando tiene resultado.
  // Un partido postergado (D-061) cierra aparte, en su horario nuevo, aunque la fecha ya haya cerrado.
  const cerroFecha=!!fechaObj?.deadline&&new Date()>=new Date(fechaObj.deadline);
  const cerradoP=p=>fechaObj?.deadline&&!p.postergado?cerroFecha:p.goles_local!=null||(!!p.horario&&new Date()>=new Date(p.horario));
  const isClosed=fechaObj?.deadline&&!partidos.some(p=>p.postergado)?cerroFecha:partidos.length>0&&partidos.every(cerradoP);
  const postergadosAbiertos=partidos.filter(p=>p.postergado&&!cerradoP(p));
  const algunoCerrado=partidos.some(cerradoP);
  const golValido=x=>/^\d{1,2}$/.test(String(x))&&+x<=20;
  const vacio=x=>x===undefined||x===null||x==='';
  // Saca de los casilleros solo lo que se guardó (lo escrito a medias o en otra fecha queda).
  const limpiarGuardados=rows=>setInputs(prev=>{const n={...prev};rows.forEach(r=>{delete n[r.partido_id+'_l'];delete n[r.partido_id+'_v'];});return n;});
  async function saveAll(){
    if(isClosed){showT('🔒 Pronósticos cerrados','error');return;}
    if(loading)return;
    const abiertos=partidos.filter(p=>!cerradoP(p)),rows=[];let aMedias=0;
    for(const p of abiertos){
      const l=inputs[p.id+'_l'],v=inputs[p.id+'_v'];
      if(vacio(l)&&vacio(v))continue;
      if(vacio(l)||vacio(v)){aMedias++;continue;}
      if(!golValido(l)||!golValido(v)){showT(`⚠ ${p.equipo_local} vs ${p.equipo_visitante}: poné goles de 0 a 20, sin signos ni decimales`,'warning');return;}
      rows.push({usuario_id:user.id,partido_id:p.id,torneo_clave:curT.clave,goles_local:+l,goles_visitante:+v,es_auto:false,es_blanco:false});
    }
    const faltaUno=aMedias===1?'A 1 partido le falta el gol de un equipo':`A ${aMedias} partidos les falta el gol de un equipo`;
    if(!rows.length){showT(aMedias?`⚠ ${faltaUno}: no se guardó nada`:'⚠ No ingresaste resultados','warning');return;}
    const {error}=await db.from('pronosticos').upsert(rows,{onConflict:'usuario_id,partido_id'});
    if(error){showT('❌ Error: '+error.message,'error');return;}
    limpiarGuardados(rows);await loadMyPreds();
    const hechos=`${rows.length} pronóstico${rows.length>1?'s':''} guardado${rows.length>1?'s':''}`;
    showT(aMedias?`⚠ ${hechos}. ${faltaUno}: completalo y guardá de nuevo`:`✓ ${hechos}`,aMedias?'warning':'success');
  }
  async function fillRandom(){
    if(isClosed){showT('🔒 Cerrado','error');return;}
    if(loading)return;
    // Completa solo lo que falta: no pisa lo guardado ni lo que ya escribió. Si no falta nada, pregunta antes de cambiar todo.
    const abiertos=partidos.filter(p=>!cerradoP(p));
    let aCargar=abiertos.filter(p=>!myPreds[p.id]);
    const todos=abiertos.length>0&&!aCargar.length;
    if(todos){if(!window.confirm('Ya tenés cargados todos los partidos de esta fecha. ¿Cambiarlos todos por resultados al azar?'))return;aCargar=abiertos;}
    const rows=aCargar.map(p=>{
      const l=inputs[p.id+'_l'],v=inputs[p.id+'_v'],escrito=!todos&&golValido(l)&&golValido(v);
      return {usuario_id:user.id,partido_id:p.id,torneo_clave:curT.clave,goles_local:escrito?+l:rnd(),goles_visitante:escrito?+v:rnd(),es_auto:false,es_blanco:false};
    });
    if(!rows.length)return;
    const {error}=await db.from('pronosticos').upsert(rows,{onConflict:'usuario_id,partido_id'});
    if(error){showT('❌ Error: '+error.message,'error');return;}
    limpiarGuardados(rows);await loadMyPreds();showT(rows.length===partidos.length?'🎲 Aleatorios guardados':`🎲 Completé ${rows.length===1?'el partido que faltaba':`los ${rows.length} partidos que faltaban`}`,'success');
  }

  // VIP
  async function quitarDeadline(){const {error}=await db.from('fechas').update({deadline:null}).eq('id',fechaObj.id);if(error){showT('❌ '+error.message,'error');return;}setFechaObj(prev=>({...prev,deadline:null}));setShowDl(false);showT('✓ La fecha quedó sin cierre','success');}
  async function guardarNombreF(){
    const v=nomFVal.trim().replace(/\s+/g,' ').slice(0,30)||null;
    const {error}=await db.from('fechas').update({nombre:v}).eq('id',fechaObj.id);
    if(error){showT('❌ '+error.message,'error');return;}
    setFechaObj(prev=>({...prev,nombre:v}));setNomFVal(v||'');
    setNombresF(m=>{const n={...m},k=curT.id+':'+curF;if(v)n[k]=v;else delete n[k];return n;});
    showT(v?`✓ La fecha ahora se llama "${v}"`:'✓ Nombre quitado','success');
  }
  async function saveDeadline(){if(!dlVal){showT('⚠ Ingresá fecha y hora','warning');return;}const {error}=await db.from('fechas').update({deadline:new Date(dlVal).toISOString()}).eq('id',fechaObj.id);if(error){showT('❌ '+error.message,'error');return;}setFechaObj(prev=>({...prev,deadline:new Date(dlVal).toISOString()}));setShowDl(false);showT('✓ Horario guardado','success');}
  async function savePartido(){
    if(!editP?.local?.trim()||!editP?.visitante?.trim()){setPmErr('Completá ambos equipos.');return;}
    if(!fechaObj?.id){setPmErr('Error: no hay fecha cargada. Seleccioná un torneo y fecha.');return;}
    setPmSaving(true);setPmErr('');
    let error;
    if(editP.id){
      ({error}=await db.from('partidos').update({equipo_local:editP.local.trim(),equipo_visitante:editP.visitante.trim(),horario:editP.horario?new Date(editP.horario).toISOString():null}).eq('id',editP.id));
    } else {
      ({error}=await db.from('partidos').insert({fecha_id:fechaObj.id,equipo_local:editP.local.trim(),equipo_visitante:editP.visitante.trim(),posicion:partidos.length,horario:editP.horario?new Date(editP.horario).toISOString():null}));
    }
    setPmSaving(false);
    if(error){setPmErr('❌ '+error.message);return;}
    setShowPM(false);
    await loadFP();
    showT('✓ Guardado','success');
  }
  // Postergar (D-061): lo hace la base (postergar_partido). El resto de la fecha no se toca.
  const textoHorario=p=>p.postergado?`📅 Postergado · ${p.horario?fmtDate(p.horario):'día a confirmar'}`:'🕒 '+fmtDate(p.horario);
  async function guardarPostergado(){
    if(!posterga||posterga.cargando)return;
    if(posterga.horario&&new Date(posterga.horario)<=new Date()){showT('⚠ El día nuevo tiene que ser más adelante','warning');return;}
    setPosterga(x=>({...x,cargando:true}));
    const {data,error}=await db.rpc('postergar_partido',{p_partido:posterga.p.id,p_horario:posterga.horario?new Date(posterga.horario).toISOString():null});
    if(error){setPosterga(x=>x&&({...x,cargando:false}));showT('❌ '+error.message,'error');return;}
    setPosterga(null);await loadFP();showT(data>0?`📅 Partido postergado. ${data===1?'Se sacó 1 random':`Se sacaron ${data} randoms`} de ese partido`:'📅 Partido postergado','success');
  }
  async function quitarPostergacion(){
    if(!posterga||posterga.cargando)return;
    if(!window.confirm('¿El partido se juega en su día original? Vuelve a cerrar junto con su fecha.'))return;
    setPosterga(x=>({...x,cargando:true}));
    const {error}=await db.rpc('quitar_postergacion',{p_partido:posterga.p.id});
    if(error){setPosterga(x=>x&&({...x,cargando:false}));showT('❌ '+error.message,'error');return;}
    setPosterga(null);await loadFP();showT('✓ El partido vuelve a su día original','success');
  }
  async function deletePartido(id){
    if(!window.confirm('¿Eliminar este partido?'))return;
    const {error}=await db.from('partidos').delete().eq('id',id);
    if(error){showT('❌ Error: '+error.message,'error');return;}
    await loadFP();
    showT('✓ Partido eliminado','success');
  }
  async function deleteFecha(){
    if(!fechaObj){showT('⚠ No hay fecha seleccionada','warning');return;}
    if(!curT){showT('⚠ No hay torneo seleccionado','warning');return;}
    if(!window.confirm(`¿Eliminar ${etiquetaF(curT,curF,true)}? Esto borrará todos los partidos y pronósticos de esta fecha.`))return;
    // 1. Eliminar pronósticos de los partidos de esta fecha
    const partidoIds=partidos.map(p=>p.id);
    if(partidoIds.length>0){
      const {error:epron}=await db.from('pronosticos').delete().in('partido_id',partidoIds);
      if(epron){showT('❌ Error al eliminar pronósticos: '+epron.message,'error');return;}
    }
    // 2. Eliminar partidos de esta fecha
    const {error:ep}=await db.from('partidos').delete().eq('fecha_id',fechaObj.id);
    if(ep){showT('❌ Error al eliminar partidos: '+ep.message,'error');return;}
    // 3. Eliminar la fecha
    const {error:ef}=await db.from('fechas').delete().eq('id',fechaObj.id);
    if(ef){showT('❌ Error al eliminar fecha: '+ef.message,'error');return;}
    // Una fecha del medio queda vacía: si se achicara el torneo, la última fecha dejaría de verse.
    if(curF<curT.total_fechas){setRealInp({});await loadFP();showT(`✓ ${etiquetaF(curT,curF,true)} vaciada`,'success');return;}
    // 4. Era la última: reducir total_fechas del torneo
    const newTotal=Math.max(1,curT.total_fechas-1);
    const {error:et}=await db.from('torneos').update({total_fechas:newTotal}).eq('id',curT.id);
    if(et){showT('❌ Error al actualizar torneo: '+et.message,'error');return;}
    // 5. Actualizar estado local
    const newF=Math.max(1,curF-1);
    setCurT(prev=>({...prev,total_fechas:newTotal}));
    setTorneos(prev=>prev.map(t=>t.id===curT.id?{...t,total_fechas:newTotal}:t));
    setFechaObj(null);
    setPartidos([]);
    setRealInp({});
    setCurF(newF);
    showT(`✓ ${etiquetaF(curT,curF,true)} eliminada`,'success');
  }

  async function resetRandomsVip(scopeAllTorneos){
    const ids=resetSelUsers.length>0?resetSelUsers:adminUsers.map(u=>u.id);
    if(ids.length===0){showT('⚠ No hay usuarios para renovar','warning');return;}
    const quienes=resetSelUsers.length>0?`${resetSelUsers.length} usuario${resetSelUsers.length!==1?'s':''} seleccionado${resetSelUsers.length!==1?'s':''}`:'TODOS los usuarios';
    const donde=scopeAllTorneos?'en TODOS los torneos':`en ${curT?.nombre||'este torneo'}`;
    if(!window.confirm(`¿Renovar los randoms de ${quienes} ${donde}? Van a volver a tener sus 3 randoms disponibles.`))return;
    if(!scopeAllTorneos&&!curT){showT('⚠ Elegí un torneo primero','warning');return;}
    const claves=scopeAllTorneos?torneos.map(t=>t.clave).filter(Boolean):[curT.clave];
    const filas=ids.flatMap(id=>claves.map(c=>({usuario_id:id,torneo_clave:c,grupo_id:null})));
    const {error}=await db.from('renovaciones_randoms').insert(filas);
    if(error){showT('❌ '+error.message,'error');return;}
    await loadAutoCount();
    showT('✓ Randoms renovados en la tabla general','success');
  }

  // Admin de un grupo: renueva los randoms de todos los miembros, solo para las tablas de ese grupo.
  async function resetRandomsGrupo(){
    if(!resetTorneoGrupo){showT('⚠ Elegí un torneo','warning');return;}
    const ids=grupoMiembros.map(m=>m.usuario_id);
    if(ids.length===0){showT('⚠ El grupo no tiene miembros','warning');return;}
    const tNom=torneos.find(t=>t.clave===resetTorneoGrupo)?.nombre||resetTorneoGrupo;
    if(!window.confirm(`¿Renovar los randoms de los ${ids.length} miembros de "${currentGrupo?.nombre}" en ${tNom}? Solo cambia las tablas de este grupo.`))return;
    const {error}=await db.from('renovaciones_randoms').insert(ids.map(id=>({usuario_id:id,torneo_clave:resetTorneoGrupo,grupo_id:currentGrupo.id})));
    if(error){showT('❌ '+error.message,'error');return;}
    showT('✓ Randoms renovados para el grupo','success');
  }

  async function addFechas(){
    if(!addFCount||addFCount<1)return;
    if(!curT){showT('⚠ Seleccioná un torneo primero','warning');return;}
    const newT=curT.total_fechas+addFCount;
    const {error}=await db.from('torneos').update({total_fechas:newT}).eq('id',curT.id);
    if(error){showT('❌ Error: '+error.message,'error');return;}
    setCurT(prev=>({...prev,total_fechas:newT}));
    setTorneos(prev=>prev.map(t=>t.id===curT.id?{...t,total_fechas:newT}:t));
    setShowAddF(false);
    showT(`✓ ${addFCount} fecha${addFCount>1?'s':''} agregada${addFCount>1?'s':''}. Total: ${newT}`,'success');
  }
  async function saveReal(){
    // Save ALL partidos that have values in realInp (pre-filled or manually entered)
    const toUp=[];
    for(const p of partidos){
      const l=realInp[p.id+'_l'],v=realInp[p.id+'_v'];
      if(vacio(l)&&vacio(v)){if(p.goles_local!=null&&l===''&&v==='')toUp.push({id:p.id,l:null,v:null});continue;} // borró los dos: queda sin resultado
      if(!golValido(l)||!golValido(v)){showT(`⚠ ${p.equipo_local} vs ${p.equipo_visitante}: completá los goles de los dos equipos (de 0 a 20)`,'warning');return;}
      toUp.push({id:p.id,l:+l,v:+v});
    }
    if(!toUp.length){showT('⚠ Ingresá al menos un resultado antes de guardar.','warning');return;}
    const results=await Promise.all(toUp.map(p=>
      db.from('partidos').update({
        goles_local:p.l,
        goles_visitante:p.v
      }).eq('id',p.id)
    ));
    const err=results.find(r=>r.error);
    if(err){showT('❌ Error: '+err.error.message,'error');return;}
    setRealInp({});await loadFP();
    showT('✓ Resultados guardados. Los puntos se calculan automáticamente para todos los participantes.','success');
  }
  async function fetchApiPartidos(){if(!LEAGUE_MAP[curT.clave]){showT('Torneo manual','warning');return;}if(!apiRound.trim()){showT('⚠ Ingresá la ronda','warning');return;}
    const temporada=apiSeason.trim()||temporadaActual(curT.clave);if(!/^20\d\d$/.test(temporada)){showT('⚠ La temporada es un año, por ejemplo '+temporadaActual(curT.clave),'warning');return;}
    setApiSt('loading');setApiMsg('');const {fixtures,msg,nuevos=[],salteados=[]}=await apiFetch(curT.clave,temporada,apiRound);if(!fixtures){setApiSt('err');setApiMsg(msg);return;}
    // No repetir los que la fecha ya tiene: apretar dos veces "Traer Partidos" los duplicaba (D-060). Se compara por escudo,
    // así "Huracan" y "Huracán" son el mismo equipo.
    const {data:hay,error:eh}=await db.from('partidos').select('id,equipo_local,equipo_visitante,horario,postergado,goles_local').eq('fecha_id',fechaObj.id);
    if(eh){setApiSt('err');setApiMsg('Error: '+eh.message);return;}
    const eq=n=>TEAM_ASSETS[n]||(n||'').toLowerCase(),cruce=p=>eq(p.equipo_local)+'|'+eq(p.equipo_visitante),ya=new Map((hay||[]).map(p=>[cruce(p),p]));
    const rows=fixtures.filter(f=>!ya.has(cruce(f))).map(({api_fixture_id,...f})=>({...f,fecha_id:fechaObj.id}));
    if(rows.length){const {error}=await db.from('partidos').insert(rows);if(error){setApiSt('err');setApiMsg('Error: '+error.message);return;}}
    // ESPN: a los que ya estaban sin horario se les pone el confirmado. Nunca se pisa uno cargado (D-069).
    const conHora=LEAGUE_MAP[curT.clave].espn?fixtures.filter(f=>{const p=ya.get(cruce(f));return f.horario&&p&&!p.horario&&!p.postergado&&p.goles_local==null;}):[];
    const ups=await Promise.all(conHora.map(f=>db.from('partidos').update({horario:f.horario}).eq('id',ya.get(cruce(f)).id).is('horario',null)));
    const eu=ups.find(r=>r.error);if(eu){setApiSt('err');setApiMsg('Error al poner los horarios: '+eu.error.message);await loadFP();return;}
    const repetidos=fixtures.length-rows.length,sinHora=fixtures.filter(f=>!f.horario&&!ya.get(cruce(f))?.horario).length;
    setApiSt('ok');setApiMsg([sinHora&&`${sinHora} sin horario confirmado todavía`,nuevos.length&&`Equipos nuevos, revisá nombre y escudo: ${nuevos.join(', ')}`,salteados.length&&`No se cargaron: ${salteados.join(', ')}`].filter(Boolean).join(' · '));await loadFP();
    const hecho=[rows.length&&`${rows.length} partidos cargados`,conHora.length&&`${conHora.length} horarios puestos`].filter(Boolean).join(' y ');
    showT(hecho?`✓ ${hecho}${repetidos&&!conHora.length?` (${repetidos} ya estaban)`:''}`:'Esos partidos ya estaban cargados',hecho?'success':'warning');}

  // RENOVAR TEMPORADA (D-052)
  async function abrirRenovar(){
    if(!curT)return;
    setRenov({temporada:String(new Date().getFullYear()),guardar:true,tabla:null,podio:['','',''],confirma:'',abiertas:0,fechas:null,cargando:false});
    const [{data:tabla},{data:fs}]=await Promise.all([
      todas(()=>db.rpc('tabla_posiciones',{p_torneo:curT.clave,p_fecha:null,p_grupo:null}),'usuario_id'),
      db.from('fechas').select('id,deadline').eq('torneo_id',curT.id)]);
    const filas=(tabla||[]).filter(f=>f.total>0).sort((a,b)=>b.pts-a.pts||b.ag-a.ag||b.ap-a.ap||a.nombre.localeCompare(b.nombre));
    const ahora=Date.now(),abiertas=(fs||[]).filter(f=>!f.deadline||new Date(f.deadline).getTime()>ahora).length;
    setRenov(r=>r&&({...r,tabla:filas,podio:[0,1,2].map(i=>filas[i]?.usuario_id||''),abiertas,fechas:(fs||[]).length}));
  }
  async function confirmarRenovar(){
    if(!renov||!curT)return;
    const temp=renov.temporada.trim();
    if(temp.length<2){showT('⚠ Poné el nombre de la temporada que termina','warning');return;}
    if(renov.confirma.trim().toUpperCase()!=='RENOVAR'){showT('⚠ Escribí RENOVAR para confirmar','warning');return;}
    const [p1,p2,p3]=renov.podio;
    const conPodio=renov.guardar&&renov.tabla?.length>0;
    if(conPodio&&!p1){showT('⚠ Elegí al menos el campeón, o destildá "Guardar el podio"','warning');return;}
    if(conPodio&&((p1&&(p1===p2||p1===p3))||(p2&&p2===p3))){showT('⚠ Un jugador no puede estar dos veces en el podio','warning');return;}
    setRenov(r=>({...r,cargando:true}));
    const {data,error}=await db.rpc('renovar_torneo',{p_torneo:curT.id,p_temporada:temp,p_guardar_podio:!!renov.guardar,p_primer:conPodio&&p1||null,p_segundo:conPodio&&p2||null,p_tercer:conPodio&&p3||null});
    if(error){setRenov(r=>({...r,cargando:false}));showT('❌ '+error.message,'error');return;}
    const {data:todos}=await db.from('torneos').select('*').order('orden');
    const lista=separarTorneos(todos);setTorneos(lista);setCurT(lista.find(t=>t.id===curT.id)||curT);setCurF(1);
    setRenov(null);loadChampions();
    showT(`✓ ${data?.nombre||'Temporada'} guardada: la tabla de ${curT.nombre} arranca de cero`,'success');
  }

  // CHAMPIONS
  async function saveChampion(){
    if(!champForm.nombre.trim()){showT('⚠ Ingresá un nombre','warning');return;}
    const row={nombre:champForm.nombre,torneo_id:champForm.torneo_id||null,grupo_id:null,primer_id:champForm.primer_id||null,segundo_id:champForm.segundo_id||null,tercer_id:champForm.tercer_id||null,primer_pts:+champForm.primer_pts,segundo_pts:+champForm.segundo_pts,tercer_pts:+champForm.tercer_pts,anio:+champForm.anio||new Date().getFullYear()};
    const {error}=champEditId?await db.from('temporadas').update(row).eq('id',champEditId):await db.from('temporadas').insert(row);
    if(error){showT('❌ '+error.message,'error');return;}
    setShowChamp(false);setChampEditId(null);await loadChampions();showT(champEditId?'✓ Temporada actualizada':'✓ Temporada guardada','success');
  }
  async function deleteChampion(id,nombre){
    if(!window.confirm(`¿Eliminar la temporada "${nombre}"? Esta acción no se puede deshacer.`))return;
    const {error}=await db.from('temporadas').delete().eq('id',id);
    if(error){showT('❌ '+error.message,'error');return;}
    await loadChampions();showT('✓ Temporada eliminada','success');
  }

  // GRUPOS — private, with name+code join
  async function createGrupo(){
    if(!grupoForm.nombre.trim()){setGrupoErr('Ingresá un nombre.');return;}
    if(!grupoForm.codigo.trim()||grupoForm.codigo.trim().length<4){setGrupoErr('El código debe tener al menos 4 caracteres.');return;}
    const code=grupoForm.codigo.trim().toUpperCase();
    const {data:g,error}=await db.from('grupos').insert({nombre:grupoForm.nombre.trim(),descripcion:grupoForm.descripcion.trim(),codigo:code,creador_id:user.id}).select('id,nombre').single();
    if(error){setGrupoErr(mensajeTope(error.message)||'Error: '+error.message);return;}
    const {error:em}=await db.from('grupo_miembros').insert({grupo_id:g.id,usuario_id:user.id,is_admin:true});
    if(em){await db.from('grupos').delete().eq('id',g.id);setGrupoErr(mensajeTope(em.message)||'No se pudo crear el grupo: '+em.message);return;}
    setShowGrupoM(false);setGrupoErr('');await loadMisGrupos();
    showT('✓ Grupo "'+g.nombre+'" creado — Código: '+code,'success');
  }

  // Sumarse a un grupo: el servidor verifica nombre y código (los códigos no se pueden leer desde la página).
  async function joinGrupo(grupoId){
    const nombre=grupoForm.joinNombre.trim();
    const code=grupoForm.joinCodigo.trim().toUpperCase();
    if(!nombre){setGrupoErr('Ingresá el nombre del grupo.');return;}
    if(!code){setGrupoErr('Ingresá el código.');return;}
    const {data:r,error}=await db.rpc('unirse_grupo',{p_nombre:nombre,p_codigo:code,p_grupo:grupoId||null});
    if(error){setGrupoErr(mensajeTope(error.message)||'Error: '+error.message);return;}
    if(r?.error==='no_encontrado'){setGrupoErr('No se encontró ningún grupo con ese nombre y código. Verificá ambos datos.');return;}
    if(r?.error==='muchos_intentos'){setGrupoErr('Probaste muchas veces. Esperá 15 minutos o pedile el link de invitación al admin del grupo.');return;}
    if(r?.error==='ya_miembro'){setGrupoErr('Ya sos miembro de ese grupo.');return;}
    // Mismo nombre + mismo código en más de un grupo: mostrar el creador de cada uno para elegir el correcto
    if(r?.candidatos){setJoinCandidatos(r.candidatos.map(g=>({...g,creatorName:g.creador})));setGrupoErr('');return;}
    setShowGrupoM(false);setGrupoErr('');setJoinCandidatos([]);
    if(r?.pendiente){showT('📨 Pedido enviado a "'+r.nombre+'": el admin del grupo tiene que aceptarte','success');return;}
    await loadMisGrupos();
    showT('✓ Te uniste a "'+r.nombre+'"','success');
  }

  // ── Ingreso con Google (D-045) ──
  const volverA=()=>location.origin+'/';
  async function entrarConGoogle(){
    const {error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:volverA(),queryParams:{prompt:'select_account'}}});
    if(error)setAErr('No se pudo abrir Google: '+error.message);
  }
  async function conectarGoogle(){
    const {error}=await db.auth.linkIdentity({provider:'google',options:{redirectTo:volverA(),queryParams:{prompt:'select_account'}}});
    if(error)showT('❌ No se pudo conectar Google: '+error.message,'error');
  }
  async function crearPerfilGoogle(){
    const real=(pnReal??perfilNuevo.real).trim(),nombre=pnUser.trim();
    if(nombre.length<2){setPnErr('El usuario debe tener al menos 2 caracteres.');return;}
    if(real.split(/\s+/).filter(Boolean).length<2){setPnErr('Ingresá tu nombre Y apellido real (ej: Juan García).');return;}
    setPnLoad(true);setPnErr('');
    const {data:r,error}=await db.rpc('crear_mi_perfil',{p_nombre:nombre,p_nombre_real:real});
    setPnLoad(false);
    if(error){setPnErr(error.code==='P0001'?error.message:'No se pudo crear la cuenta: '+error.message);return;}
    const msj={nombre_corto:'El usuario debe tener entre 2 y 40 caracteres.',nombre_real:'Ingresá tu nombre Y apellido real (hasta 60 caracteres).',
      nombre_ocupado:'Ese nombre de usuario ya existe (o uno casi igual). Elegí otro.',
      email_registrado:'Ya tenés una cuenta con ese mail. Entrá con tu usuario y contraseña, y conectá Google desde 👤 Mi perfil.'}[r?.error];
    if(r?.error&&r.error!=='ya_tiene_perfil'){setPnErr(msj||'No se pudo crear la cuenta.');return;}
    try{await db.rpc('rellenar_randoms');}catch(e){}
    location.reload(); // vuelve a cargar con el perfil nuevo
  }
  async function descartarGoogle(){
    try{await invokeCuenta({accion:'descartar_oauth'});}catch(e){console.error('descartar_oauth',e.message);}
    await db.auth.signOut();setPerfilNuevo(null);setPnUser('');setPnReal(null);setPnErr('');setScreen('auth');
  }

  // ── Link de invitación (D-044) ──
  function olvidarInvitacion(){try{localStorage.removeItem('sdg_unirse');}catch(e){}setUnirseToken('');setInvitacion(null);}
  async function aceptarInvitacion(){
    const {data:r,error}=await db.rpc('unirse_por_link',{p_token:unirseToken});
    if(error){showT('❌ '+(mensajeTope(error.message)||error.message),'error');return;}
    olvidarInvitacion();
    if(r?.error==='no_encontrado'){showT('⚠ Ese link ya no es válido: pedile uno nuevo a quien te lo mandó','warning');return;}
    if(r?.error==='ya_miembro'){showT('Ya sos miembro de "'+r.nombre+'"','success');return;}
    if(r?.pendiente){showT('📨 Pedido enviado a "'+r.nombre+'": el admin del grupo tiene que aceptarte','success');return;}
    await loadMisGrupos();setPage('grupos');showT('✓ Te uniste a "'+r.nombre+'"','success');
  }
  const urlInvitacion=t=>SITIO+'/?unirse='+encodeURIComponent(t);
  async function abrirInvitar(g){
    const {data,error}=await db.rpc('link_grupo',{p_grupo:g.id});
    if(error||!data){showT('❌ No se pudo obtener el link','error');return;}
    setLinkInv({grupo:g,url:urlInvitacion(data)});
  }
  async function copiarInvitacion(){
    try{await navigator.clipboard.writeText(linkInv.url);showT('📋 Link copiado','success');}catch(e){window.prompt('Copiá el link:',linkInv.url);}
  }
  async function compartirInvitacion(){
    const texto=`Sumate a mi grupo "${linkInv.grupo.nombre}" en Señal de Gol, el prode de fútbol:`;
    if(navigator.share){try{/* El link va dentro del texto: en el campo url el navegador lo pasa a punycode (xn--…) (D-055). */await navigator.share({title:'Señal de Gol',text:`${texto} ${linkInv.url}`});return;}catch(e){if(e?.name==='AbortError')return;}}
    copiarInvitacion();
  }
  async function cambiarInvitacion(){
    if(!window.confirm('¿Cambiar el link? El link viejo deja de andar: quien no se haya sumado todavía va a necesitar el nuevo.'))return;
    const {data,error}=await db.rpc('nuevo_link_grupo',{p_grupo:linkInv.grupo.id});
    if(error||!data){showT('❌ No se pudo cambiar el link','error');return;}
    setLinkInv({...linkInv,url:urlInvitacion(data)});showT('🔄 Link nuevo listo','success');
  }

  // El admin no se va sin dejar a otro en su lugar (D-061). Lo controla la base (salir_de_grupo).
  async function leaveGrupo(g){
    if(!g.isAdmin){if(window.confirm(`¿Abandonar el grupo "${g.nombre}"?`))await confirmarSalida(g,null);return;}
    const {data,error}=await db.from('grupo_miembros').select('usuario_id,usuarios(nombre)').eq('grupo_id',g.id).neq('usuario_id',user.id);
    if(error){showT('❌ No se pudieron cargar los participantes: '+error.message,'error');return;}
    setSalirG({grupo:g,gente:await conRealEnMiembro(data||[]),nuevo:'',cargando:false});
  }
  async function confirmarSalida(g,nuevo){
    setSalirG(x=>x&&({...x,cargando:true}));
    const {error}=await db.rpc('salir_de_grupo',{p_grupo:g.id,p_nuevo_admin:nuevo});
    if(error){setSalirG(x=>x&&({...x,cargando:false}));showT('❌ No se pudo salir del grupo: '+error.message,'error');return;}
    const quien=nuevo&&salirG?.gente.find(m=>m.usuario_id===nuevo)?.usuarios;
    setSalirG(null);await loadMisGrupos();showT(`✓ Saliste de "${g.nombre}"${quien?`. Ahora lo maneja ${quien.nombre_real||quien.nombre}`:''}`,'success');
    if(chatScope===g.id)setChatScope(null);
  }

  async function deleteGrupo(grupoId,grupoNombre){
    if(!window.confirm(`¿Eliminar el grupo "${grupoNombre}" definitivamente? Esta acción no se puede deshacer y van a perder acceso todos sus miembros.`))return;
    await db.from('grupo_miembros').delete().eq('grupo_id',grupoId);
    const {error}=await db.from('grupos').delete().eq('id',grupoId);
    if(error){showT('❌ '+error.message,'error');return;}
    if(isVip){await loadAdminGrupos();}else{await loadMisGrupos();}
    showT(`✓ Grupo "${grupoNombre}" eliminado`,'success');
    if(chatScope===grupoId)setChatScope(null);
  }

  // ── Tabla pública del grupo (la maneja su admin) ──
  async function loadLinkPublico(grupoId){
    setLinkPublico(undefined);
    const {data}=await db.from('grupos_publicos').select('token').eq('grupo_id',grupoId).maybeSingle();
    setLinkPublico(data?.token||null);
  }
  const urlPublica=t=>`${SITIO}/?tabla=${t}`;
  async function activarLinkPublico(){
    const {error}=await db.from('grupos_publicos').insert({grupo_id:currentGrupo.id});
    if(error){showT('❌ '+error.message,'error');return;}
    await loadLinkPublico(currentGrupo.id);showT('🌐 Tabla pública activada','success');
  }
  async function quitarLinkPublico(cambiar){
    if(!window.confirm(cambiar?'¿Cambiar el link? El link viejo deja de funcionar.':'¿Desactivar la tabla pública? El link deja de funcionar.'))return;
    const {error}=await db.from('grupos_publicos').delete().eq('grupo_id',currentGrupo.id);
    if(error){showT('❌ '+error.message,'error');return;}
    if(cambiar){await activarLinkPublico();return;}
    setLinkPublico(null);showT('Tabla pública desactivada','success');
  }
  async function compartirLinkPublico(){
    const url=urlPublica(linkPublico);
    if(navigator.share){try{await navigator.share({title:`${currentGrupo.nombre} · Señal de Gol`,text:`Tabla de posiciones de ${currentGrupo.nombre}: ${url}`});return;}catch(e){if(e?.name==='AbortError')return;}}
    try{await navigator.clipboard.writeText(url);showT('📋 Link copiado','success');}catch(e){window.prompt('Copiá el link:',url);}
  }
  // ── Pozo o premios del grupo (solo texto: la app no cobra ni maneja dinero) ──
  async function loadPremiosForm(grupoId){
    setPremiosForm(null);
    const {data}=await db.from('grupo_premios').select('activo,premios,nota').eq('grupo_id',grupoId).maybeSingle();
    const p=data?.premios||[];
    setPremiosForm({existe:!!data,activo:data?data.activo:false,premios:[0,1,2,3,4].map(i=>p[i]||''),nota:data?.nota||''});
  }
  async function guardarPremios(activo){
    const lista=premiosForm.premios.map(x=>x.trim());
    while(lista.length&&!lista[lista.length-1])lista.pop();
    if(activo&&!lista.some(Boolean)){showT('⚠ Escribí al menos el premio del 1° puesto','warning');return;}
    if(activo){
      const malos=[...lista.map((x,i)=>[`${i+1}° puesto`,x]),['Nota',premiosForm.nota.trim()]].map(([q,x])=>[q,textoConDinero(x)]).filter(([,m])=>m);
      if(malos.length){showT(`⚠ ${malos[0][0]}: ${malos[0][1]}. Los premios no pueden ser de dinero.`,'warning');return;}
    }
    const fila={grupo_id:currentGrupo.id,activo,premios:lista,nota:premiosForm.nota.trim(),actualizado_en:new Date().toISOString()};
    const {error}=await db.from('grupo_premios').upsert(fila,{onConflict:'grupo_id'});
    if(error){showT('❌ '+error.message,'error');return;}
    setPremiosForm(f=>({...f,existe:true,activo}));
    showT(activo?'🏆 Premios guardados':'Premios desactivados','success');
  }
  // Borrar la cuenta propia: la función cuentas verifica la contraseña, deja los pronósticos anónimos y borra el resto.
  async function borrarCuenta(){
    if(borrarTxt.trim().toUpperCase()!=='BORRAR'){setBorrarErr('Escribí BORRAR para confirmar.');return;}
    if(!borrarPass&&user.conClave!==false){setBorrarErr('Ingresá tu contraseña.');return;}
    setBorrando(true);setBorrarErr('');
    try{
      await invokeCuenta({accion:'borrar_cuenta',password:borrarPass});
      // D-046: no se da de baja el celular: puede tener otras cuentas (la fila de esta cuenta la borra la función).
      await db.auth.signOut();
      setShowBorrar(false);setShowPerf(false);setUser(null);setScreen('landing');
      window.alert('Tu cuenta fue borrada. ¡Gracias por haber jugado en Señal de Gol!');
    }catch(e){setBorrarErr(e.message);}
    setBorrando(false);
  }
  // Bienvenida: una sola vez por usuario en cada celular (no al VIP).
  useEffect(()=>{if(!user||isVip)return;let vista=false;try{vista=localStorage.getItem('sdg_bienvenida_'+user.id)==='1';}catch(e){}if(!vista)setBienvenida(0);},[user]);
  function cerrarBienvenida(){try{localStorage.setItem('sdg_bienvenida_'+user.id,'1');}catch(e){}setBienvenida(null);}
  // Logros (D-048): catálogo (se baja una vez) y lo ganado por el jugador. Uno por logro: el nivel más alto ganado
  // y, si le falta alguno, cómo se gana el siguiente. Los que no tiene se ven en gris con cómo se ganan.
  const catalogoLogros=useRef(null);
  const [verLogros,setVerLogros]=useState(false);
  function armarLogros(cat,ganados){
    const tiene=new Set(ganados.map(g=>g.codigo+':'+g.nivel));
    const porCodigo=new Map();
    cat.forEach(c=>{if(!porCodigo.has(c.codigo))porCodigo.set(c.codigo,[]);porCodigo.get(c.codigo).push(c);});
    return [...porCodigo.values()].map(niv=>{
      const hechos=niv.filter(c=>tiene.has(c.codigo+':'+c.nivel));
      const mejor=hechos[hechos.length-1]||null,proximo=niv.find(c=>!tiene.has(c.codigo+':'+c.nivel))||null;
      return {codigo:niv[0].codigo,categoria:niv[0].categoria,emoji:niv[0].emoji,nombre:niv[0].nombre,orden:niv[0].orden,
        varios:niv.length>1,mejor,proximo};
    }).sort((a,b)=>a.orden-b.orden);
  }
  // ── Tarjeta de jugador: se abre tocando un nombre (tablas, comparativa, chat, salón de la fama) ──
  async function abrirPerfil(id){
    if(!id)return;
    setPerfilVer(id);setPerfilData(null);setVerLogros(false);
    const [u,tabla,temps,mg,lg,cat]=await Promise.all([
      db.from('usuarios').select('id,nombre,equipo_favorito,created_at,estado').eq('id',id).single(),
      todas(()=>db.rpc('tabla_posiciones',{p_torneo:null,p_fecha:null,p_grupo:null}),'usuario_id'),
      db.from('temporadas').select('nombre,anio,primer_id,segundo_id,tercer_id').or(`primer_id.eq.${id},segundo_id.eq.${id},tercer_id.eq.${id}`),
      db.from('grupo_miembros').select('grupo_id').eq('usuario_id',id),
      db.from('logros_usuario').select('codigo,nivel,ganado_en').eq('usuario_id',id),
      catalogoLogros.current?{data:catalogoLogros.current}:db.from('logros_catalogo').select('codigo,nivel,categoria,emoji,nombre,descripcion,orden').order('orden').order('nivel'),
    ]);
    if(u.error||!u.data){setPerfilData({error:true});return;}
    await sumarNombresReales([u.data]);
    if(!cat.error&&cat.data?.length)catalogoLogros.current=cat.data;
    const filas=(tabla.data||[]).sort((a,b)=>b.pts-a.pts||a.nombre.localeCompare(b.nombre));let puesto=null,prev=null,rank=0;
    filas.forEach(f=>{if(f.pts!==prev){rank++;prev=f.pts;}if(f.usuario_id===id&&f.total>0)puesto=rank;});
    const yo=filas.find(f=>f.usuario_id===id);
    const t=temps.data||[];
    const susGrupos=new Set((mg.data||[]).map(m=>m.grupo_id));
    const comunes=id===user.id?[]:misGrupos.filter(g=>susGrupos.has(g.id));
    setPerfilData({u:u.data,puesto,total:filas.filter(f=>f.total>0).length,yo,comunes,
      logros:armarLogros(catalogoLogros.current||[],lg.data||[]),
      oro:t.filter(x=>x.primer_id===id),plata:t.filter(x=>x.segundo_id===id),bronce:t.filter(x=>x.tercer_id===id)});
  }
  async function borrarEstadoJugador(id){
    if(!window.confirm('¿Borrar el estado de este jugador?'))return;
    const {error}=await db.rpc('borrar_estado',{u:id});
    if(error){showT('❌ '+error.message,'error');return;}
    setPerfilData(d=>d&&{...d,u:{...d.u,estado:''}});showT('Estado borrado','success');
  }
  async function kickMember(grupoId,usuarioId,nombreUsuario){
    if(!window.confirm(`¿Eliminar a ${nombreUsuario} del grupo?`))return;
    const {error}=await db.from('grupo_miembros').delete().eq('grupo_id',grupoId).eq('usuario_id',usuarioId);
    if(error){showT('❌ No se pudo sacar del grupo: '+error.message,'error');return;}
    await loadGrupoMembers(grupoId);showT(`✓ ${nombreUsuario} fue removido del grupo`,'success');
  }

  // REGLAMENTO
  async function saveReglamento(){const {error}=await db.from('reglamento').update({contenido:regDraft,updated_at:new Date().toISOString(),updated_by:user.nombre}).eq('id',regId);if(error){showT('❌ No se pudo guardar: '+error.message,'error');return;}setRegTxt(regDraft);setRegEdit(false);showT('✓ Reglamento actualizado','success');}

  // CHAT — FIXED: uses correct column structure
  async function sendChat(){
    if(!chatTxt.trim()||!user||chatBusy)return; // chatBusy: dos Enter seguidos no lo mandan dos veces
    setChatBusy(true);
    // Build the row correctly
    const row={texto:chatTxt.trim()};
    if(isVip){
      row.usuario_id=null; // admin has no user row
    } else {
      row.usuario_id=user.id;
    }
    if(chatScope){
      row.grupo_id=chatScope;
      // torneo_clave stays null for group chats
    } else {
      row.torneo_clave='general';
      // grupo_id stays null for the general chat
    }
    if(replyTo)row.reply_to=String(replyTo.id);
    const {error}=await db.from('comentarios').insert(row);
    if(error){showT('❌ '+error.message,'error');setChatBusy(false);return;}
    // El aviso al Admin VIP lo manda la Edge Function aviso-chat.
    setChatTxt('');setReplyTo(null);setSugerencias([]);const msgs=await loadChat(chatScope);await markChatRead(chatScope||'general',msgs);setChatBusy(false);
  }

  // PERFIL
  function botonEquipo(eq){
    return h('div',{key:eq.k,className:`team-btn${(perfTeam||user.equipo_favorito)===eq.k?' sel':''}`,onClick:()=>setPerfTeam(eq.k)},
      h(ShieldImg,{nombre:eq.n,size:28}),
      h('span',{style:{display:'block',marginTop:3,fontSize:10}},eq.lbl||teamLabel(eq.n)));
  }
  useEffect(()=>{
    if(!showPerf)return;setPerfTodos(false);setPerfTeamQ('');let vale=true;
    todas(()=>db.from('usuarios').select('equipo_favorito').not('equipo_favorito','is',null).neq('equipo_favorito','')).then(({data,error})=>{
      if(error||!vale)return;
      const n={};(data||[]).forEach(u=>{n[u.equipo_favorito]=(n[u.equipo_favorito]||0)+1;});
      const validos=new Set(EQUIPOS_ARG.map(e=>e.k));
      const top=Object.keys(n).filter(k=>validos.has(k)).sort((a,b)=>n[b]-n[a]).slice(0,5);
      CONOCIDOS.forEach(k=>{if(top.length<5&&!top.includes(k))top.push(k);});
      setPerfTop(top);
    });
    return()=>{vale=false;};
  },[showPerf]);
  // Al abrir Mi perfil se muestran los datos guardados (no lo que quedó escrito sin guardar la vez anterior).
  useEffect(()=>{
    if(!showPerf||!user)return;
    setPerfTeam(user.equipo_favorito||'');setPerfNReal(user.nombre_real||'');setPerfEstado(user.estado||'');setPerfUser(user.nombre||'');setPerfErr('');
  },[showPerf]);
  async function savePerfil(){
    setPerfErr('');
    if(!perfNReal.trim()||perfNReal.trim().split(' ').filter(Boolean).length<2){setPerfErr('Ingresá nombre Y apellido.');return;}
    const limpio=perfUser.trim().replace(/\s+/g,' '),normUser=limpio.charAt(0).toUpperCase()+limpio.slice(1);
    if(normUser.length<2){setPerfErr('El usuario debe tener al menos 2 caracteres.');return;}
    if(normUser!==user.nombre){
      // Repetido aunque cambien mayúsculas, tildes o espacios (D-042). Su propio nombre con otras mayúsculas vale.
      const {data:libre,error:libreErr}=await db.rpc('nombre_disponible',{p_nombre:normUser,p_excluir:user.id});
      if(libreErr){setPerfErr('No se pudo revisar el nombre. Intentá nuevamente.');return;}
      if(!libre){setPerfErr('Ese nombre de usuario ya existe (o uno casi igual).');return;}
    }
    const {error:perfError}=await db.from('usuarios').update({equipo_favorito:perfTeam,...(perfNReal.trim()?{nombre_real:perfNReal.trim()}:{}),nombre:normUser,estado:perfEstado.trim().slice(0,60)}).eq('id',user.id);
    if(perfError?.code==='23505'){setPerfErr('Ese nombre de usuario ya existe (o uno casi igual).');return;}
    if(perfError){setPerfErr(perfError.code==='P0001'?perfError.message:'No se pudo guardar: '+perfError.message);return;}
    setUser(prev=>({...prev,equipo_favorito:perfTeam,nombre_real:perfNReal.trim()||prev.nombre_real,nombre:normUser,estado:perfEstado.trim().slice(0,60)}));
    setShowPerf(false);setPerfErr('');showT('✓ Perfil actualizado','success');
  }
  async function changePassword(){
    if(newP.length<6){setPassErr('Mínimo 6 caracteres.');return;}if(newP!==newP2){setPassErr('Las contraseñas no coinciden.');return;}
    const email=`${user.id}@cuentas.senaldegol.netlify.app`;const {error:loginError}=await db.auth.signInWithPassword({email,password:oldP});if(loginError){setPassErr('Contraseña actual incorrecta.');return;}const {error}=await db.auth.updateUser({password:newP});if(error){setPassErr(msgClaveAuth(error));return;}
    setShowPass(false);setOldP('');setNewP('');setNewP2('');setPassErr('');showT('✓ Contraseña actualizada','success');
  }

  // Botón "Instalar app": se ve siempre que no se esté usando la app instalada (D-070). En Android/Chrome usa el aviso del
  // navegador; si el navegador no lo da (ya instalada, rechazado antes, Firefox, Instagram), explica cómo hacerlo a mano.
  const yaInstalada=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const esIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
  async function instalarApp(){
    if(window.sdgInstalar){const e=window.sdgInstalar;e.prompt();const r=await e.userChoice.catch(()=>null);if(r?.outcome==='accepted')window.sdgInstalar=null;return;}
    if(esIOS){window.alert('Para instalar Señal de Gol en el iPhone:\n\n1. Abrí la página en Safari.\n2. Tocá el botón Compartir (el cuadrado con la flecha).\n3. Elegí "Agregar a inicio".');return;}
    window.alert('Para instalar Señal de Gol:\n\n1. Abrí la página en Chrome (si entraste desde Instagram o Facebook, abrila en el navegador).\n2. Tocá el menú (los tres puntos).\n3. Elegí "Instalar app" o "Agregar a la pantalla principal".\n\nSi no te aparece la opción, fijate si ya la tenés instalada en el celular.');
  }
  // Avisos push. En iPhone solo existen con la app instalada (iOS 16.4+). Cada celular es una fila en push_suscripciones.
  const pushPosible='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
  const [avisosOn,setAvisosOn]=useState(false);
  // avisosListo: ya se revisó si este celular tiene los avisos (para no mostrar el cartel de golpe al entrar).
  const [avisosListo,setAvisosListo]=useState(false);
  const permisoAvisos=pushPosible?Notification.permission:'no';
  // Avisos opcionales (D-034): chat, menciones y logros (D-048). Los importantes no se apagan desde la app.
  const [showAvisos,setShowAvisos]=useState(false);
  const [prefAvisos,setPrefAvisos]=useState({chat:true,menciones:true,logros:true,chats_apagados:[],torneos_apagados:[]});
  const [avisoTit,setAvisoTit]=useState('');const [avisoTxt,setAvisoTxt]=useState('');
  async function suscripcionActual(){if(!pushPosible)return null;const reg=await navigator.serviceWorker.ready;return reg.pushManager.getSubscription();}
  // Registra (o vuelve a registrar) este celular para los avisos de esta cuenta. Devuelve true si quedó guardado.
  async function registrarSuscripcion(){
    const reg=await navigator.serviceWorker.ready;
    const clave=Uint8Array.from(atob(VAPID_PUBLIC.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
    // D-046: la suscripción del celular se comparte entre todas las cuentas que lo usan (una fila por cuenta). Nunca se
    // le saca a otra cuenta ni se da de baja: los avisos importantes tienen que llegar siempre.
    const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:clave});
    const k=sub.toJSON().keys;
    const {error}=await db.from('push_suscripciones').upsert({usuario_id:user.id,endpoint:sub.endpoint,p256dh:k.p256dh,auth:k.auth},{onConflict:'endpoint,usuario_id'});
    if(error)throw error;
    // D-049: el service worker guarda la dirección para poder renovarla solo si el navegador la cambia.
    try{reg.active&&reg.active.postMessage({tipo:'guardar-suscripcion'});}catch(e){}
    return true;
  }
  // Al entrar: si ya dio permiso, los avisos se reparan solos (el servicio de avisos a veces vence la suscripción, o el
  // celular se usó con otra cuenta). Desde D-034 no se apagan desde la app: para no recibir nada se saca el permiso.
  useEffect(()=>{if(!user)return;if(!pushPosible){setAvisosListo(true);return;}(async()=>{
    try{localStorage.removeItem('sdg_avisos_off');}catch(e){}
    setAvisosOn(Notification.permission==='granted'&&await registrarSuscripcion());
  })().catch(e=>{console.error('push',e);setAvisosOn(false);}).finally(()=>setAvisosListo(true));},[user]);
  async function activarAvisos(){
    if(!pushPosible){window.alert(esIOS?'En iPhone los avisos funcionan solo con la app instalada. Instalala desde "📲 Instalar app" y activalos desde ahí.':'Este navegador no permite avisos.');return;}
    if(await Notification.requestPermission()!=='granted'){showT('⚠ No diste permiso para los avisos. Podés darlo desde los ajustes del navegador.','warning');return;}
    try{
      await registrarSuscripcion();
      try{localStorage.removeItem('sdg_avisos_off');}catch(e){}
      setAvisosOn(true);showT('🔔 Avisos activados','success');
    }catch(e){showT('❌ No se pudieron activar los avisos','error');console.error('push',e);}
  }
  async function abrirAvisos(){
    setShowAvisos(true);
    // Mientras carga no se guarda nada: si no, al cambiar de cuenta se podían grabar las preferencias de la anterior.
    setPrefAvisos(p=>({...p,cargando:true}));
    const {data,error}=await db.from('avisos_preferencias').select('chat,menciones,logros,chats_apagados,torneos_apagados').eq('usuario_id',user.id).maybeSingle();
    if(error){console.error('avisos_preferencias',error.message);return;}
    setPrefAvisos(data?{...data,chats_apagados:data.chats_apagados||[],torneos_apagados:data.torneos_apagados||[]}:{chat:true,menciones:true,logros:true,chats_apagados:[],torneos_apagados:[]});
  }
  async function cambiarPrefAviso(campo,valor){
    if(prefAvisos.cargando)return;
    const antes=prefAvisos,nuevo={...prefAvisos,[campo]:valor};setPrefAvisos(nuevo);
    const {error}=await db.from('avisos_preferencias').upsert({usuario_id:user.id,...nuevo,actualizado_en:new Date().toISOString()},{onConflict:'usuario_id'});
    if(error){setPrefAvisos(antes);showT('❌ No se pudo guardar','error');console.error('avisos_preferencias',error.message);}
  }
  // Chat por chat (D-041): 'general' o el id del grupo.
  function cambiarAvisoChat(clave,prendido){
    const resto=(prefAvisos.chats_apagados||[]).filter(x=>x!==clave);
    cambiarPrefAviso('chats_apagados',prendido?resto:[...resto,clave]);
  }
  // Torneo por torneo (D-061): guarda las claves apagadas, así un torneo nuevo arranca prendido.
  async function cambiarAvisoTorneo(clave,prendido){
    const resto=(prefAvisos.torneos_apagados||[]).filter(x=>x!==clave);
    await cambiarPrefAviso('torneos_apagados',prendido?resto:[...resto,clave]);
    cargarCampana(); // la base esconde los de los torneos apagados
  }
  // Campanita (D-034): los avisos importantes de los últimos 30 días, también para quien no dio permiso.
  // "Visto" se guarda en el celular. Se consulta al entrar y al volver a la app (como mucho cada 10 minutos).
  const [campana,setCampana]=useState([]);const [showCampana,setShowCampana]=useState(false);
  const [campanaVisto,setCampanaVisto]=useState('');
  const campanaUlt=useRef(0);
  // Borrar un aviso lo esconde solo en este celular (la fila es compartida). Se guardan los ids escondidos.
  const [campanaBorrados,setCampanaBorrados]=useState([]);
  // D-046: lo visto y lo borrado de la campanita es de cada cuenta (antes era del celular y se mezclaba entre cuentas).
  const claveCampana=n=>`sdg_campana_${n}_${user?.id||''}`;
  useEffect(()=>{
    if(!user?.id)return;
    try{setCampanaVisto(localStorage.getItem(claveCampana('visto'))||'');setCampanaBorrados(JSON.parse(localStorage.getItem(claveCampana('borrados'))||'[]'));}catch(e){}
  },[user?.id]);
  function guardarBorrados(ids){setCampanaBorrados(ids);try{localStorage.setItem(claveCampana('borrados'),JSON.stringify(ids));}catch(e){}}
  const campanaVisible=campana.filter(a=>!campanaBorrados.includes(a.id));
  async function cargarCampana(){
    campanaUlt.current=Date.now();
    const {data,error}=await db.from('avisos').select('id,tipo,titulo,cuerpo,creado_en').gte('creado_en',new Date(Date.now()-30*864e5).toISOString()).order('creado_en',{ascending:false}).limit(30);
    if(error){console.error('avisos',error.message);return;}
    setCampana(data||[]);
    // Los avisos de más de 30 días ya no vienen: se olvidan sus ids para que la lista no crezca.
    const ids=new Set((data||[]).map(a=>a.id));
    setCampanaBorrados(prev=>{const quedan=prev.filter(id=>ids.has(id));if(quedan.length!==prev.length)try{localStorage.setItem(claveCampana('borrados'),JSON.stringify(quedan));}catch(e){}return quedan;});
  }
  // Al entrar con un link de invitación pendiente, mostrar a qué grupo es (D-044).
  useEffect(()=>{
    if(!user?.id||!unirseToken)return;let vale=true;
    db.rpc('grupo_de_link',{p_token:unirseToken}).then(({data,error})=>{
      if(!vale)return;
      if(error){console.error('grupo_de_link',error.message);return;}
      if(!data){olvidarInvitacion();showT('⚠ Ese link de invitación ya no es válido','warning');return;}
      setInvitacion(data);
    });
    return()=>{vale=false;};
  },[user?.id,unirseToken]);
  // Filtro de fechas en Estadísticas (D-043): a la vista, las últimas 5 fechas cerradas del torneo elegido.
  const [statsUlt,setStatsUlt]=useState(null);
  useEffect(()=>{
    setStatsUlt(null);const t=statsArch?archivos.find(x=>x.clave===statsArch):torneos.find(x=>x.clave===statsT);if(!t)return;let vale=true;
    db.from('fechas').select('numero').eq('torneo_id',t.id).lte('deadline',new Date().toISOString()).order('numero',{ascending:false}).limit(1)
      .then(({data})=>{if(vale)setStatsUlt(data?.[0]?.numero||null);});
    return()=>{vale=false;};
  },[statsT,statsArch]);
  useEffect(()=>{if(!user?.id)return;cargarCampana();const alVolver=()=>{if(!document.hidden&&Date.now()-campanaUlt.current>600000)cargarCampana();};document.addEventListener('visibilitychange',alVolver);return()=>document.removeEventListener('visibilitychange',alVolver);},[user?.id]);
  const campanaSinLeer=campanaVisible.filter(a=>a.creado_en>campanaVisto).length;
  function abrirCampana(){
    setShowCampana(true);
    if(campana[0]){const v=campana[0].creado_en;setCampanaVisto(v);try{localStorage.setItem(claveCampana('visto'),v);}catch(e){}}
  }
  // Cartel fijo arriba mientras este celular no tenga los avisos (D-034).
  function CartelAvisos(){
    if(!avisosListo||avisosOn)return null;
    let texto,boton=null;
    if(pushPosible&&permisoAvisos==='denied')texto='Bloqueaste los avisos. Para no perderte ningún cierre, permitilos en los ajustes del navegador o del celular (Notificaciones → Señal de Gol).';
    else if(pushPosible){texto='Activá los avisos para que no se te pase ningún cierre de fecha.';boton=h('button',{className:'cartel-avisos-btn',onClick:activarAvisos},'🔔 Activar');}
    else if(esIOS&&!yaInstalada){texto='En iPhone los avisos llegan solo con la app instalada.';boton=h('button',{className:'cartel-avisos-btn',onClick:instalarApp},'📲 Instalar');}
    else return null;
    return h('div',{className:'cartel-avisos'},h('span',null,texto),boton);
  }
  // D-059: a quien entra con contraseña y no conectó Google, un cartel hasta que lo conecte o lo cierre (una vez por cuenta).
  const claveCartelG=()=>'sdg_cartel_google_'+(user?.id||'');
  const [cartelGCerrado,setCartelGCerrado]=useState(false);
  function CartelGoogle(){
    if(!GOOGLE_LOGIN||!user||user.isVip||!user.conClave||user.conGoogle||cartelGCerrado)return null;
    if(avisosListo&&!avisosOn)return null; // primero el de los avisos: de a un cartel por vez
    try{if(localStorage.getItem(claveCartelG()))return null;}catch(e){}
    const cerrar=()=>{try{localStorage.setItem(claveCartelG(),'1');}catch(e){}setCartelGCerrado(true);};
    return h('div',{className:'cartel-avisos'},
      h('span',null,'Conectá tu cuenta de Google para entrar más fácil, sin depender de la contraseña.'),
      h('button',{className:'cartel-avisos-btn',onClick:()=>{cerrar();conectarGoogle();}},'Conectar Google'),
      h('button',{className:'cartel-cerrar',onClick:cerrar,'aria-label':'Cerrar'},'✕'));
  }
  async function enviarAvisoVip(){
    if(!avisoTxt.trim()){showT('⚠ Escribí el mensaje','warning');return;}
    if(!window.confirm('¿Mandar este aviso a todos los que tienen los avisos activados?'))return;
    const {data,error}=await db.functions.invoke('avisos-push',{body:{tipo:'manual',titulo:avisoTit.trim(),cuerpo:avisoTxt.trim()}});
    if(error){let m='';try{m=(await error.context.json())?.error||'';}catch(e){}showT('❌ '+(m||'No se pudo mandar'),'error');return;}
    setAvisoTit('');setAvisoTxt('');showT(`✓ Aviso mandado a ${data?.enviados||0} celular${data?.enviados===1?'':'es'}`,'success');
  }
  async function loadEstado(){
    setEstado(null);
    const {data,error}=await todas(()=>db.rpc('estado_fecha',{f:fechaObj.id,g:activeGrupo||null}),'usuario_id');
    if(error){console.error('estado_fecha',error.message);setEstado([]);return;}
    setEstado((data||[]).sort((a,b)=>b.cargados-a.cargados||(a.nombre||'').localeCompare(b.nombre||'')));
  }
  async function mandarRecordatorio(cuantos){
    if(!window.confirm(`¿Mandarle un aviso a ${cuantos===1?'la persona que le faltan':`las ${cuantos} personas que les faltan`} pronósticos? Solo les llega a quienes activaron los avisos.`))return;
    const {data,error}=await db.functions.invoke('avisos-push',{body:{tipo:'recordatorio',fecha_id:fechaObj.id,grupo_id:activeGrupo||null}});
    if(error){let m='';try{m=(await error.context.json())?.error||'';}catch(e){}showT('⚠ '+(m||'No se pudo mandar'),'warning');return;}
    showT(`✓ Recordatorio mandado a ${data?.enviados||0} celular${data?.enviados===1?'':'es'}`,'success');
  }
  // El reloj del aviso anterior se corta: si no, borraba al nuevo antes de tiempo. Los largos duran más.
  const toastRef=useRef(null);
  function showT(msg,type='success'){clearTimeout(toastRef.current);setToast({msg,type});toastRef.current=setTimeout(()=>setToast(null),msg.length>60?6000:3500);}

  function Avatar({nombre,nreal,equipo,size=28}){
    const eqN=teamNameFromKey(equipo);
    if(eqN&&equipo!=='otra'){
      const url=shieldUrl(eqN,size);
      const [err,setErr]=useState(false);
      if(url&&!err)return h('img',{src:url,style:{width:size,height:size,borderRadius:'50%',objectFit:'contain',background:'#f0f4f0',border:'1px solid var(--bd)',flexShrink:0},onError:()=>setErr(true),decoding:'async'});
    }
    const init=(nreal||nombre||'?')[0].toUpperCase();
    return h('div',{style:{width:size,height:size,borderRadius:'50%',background:'var(--ac)',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,color:'#fff',flexShrink:0,fontSize:Math.round(size*.4)}},init);
  }

  // Pestañas de fecha (D-043): a la vista las 5 alrededor de la elegida; el resto con "＋ N más". Se llama como función
  // (no con h) para que el desplegable no se cierre solo en cada render.
  function FechaTabs(){
    const total=curT?.total_fechas||1,desde=Math.max(1,Math.min((curF||1)-2,total-4));
    return h(FiltroCorto,{key:'fechas-'+(curT?.id||''),fila:'fn',boton:'ft',aLaVista:it=>it.k>=desde&&it.k<desde+5,
      items:Array.from({length:total},(_,i)=>i+1).map(f=>({k:f,on:f===curF,onClick:()=>setCurF(f),contenido:etiquetaF(curT,f)}))});
  }

  function CdBanner(){
    if(!fechaObj?.deadline)return isClosed?h('div',{className:'cd closed'},h('span',null,'🔒'),h('div',null,h('div',{className:'cdt'},'Pronósticos cerrados')))
      :h('div',{className:'cd none'},h('span',null,'⏰'),h('div',null,h('div',{className:'cdt'},'Sin horario de cierre'),h('div',{className:'cds'},isVip?'Configuralo en el Panel Admin. Mientras tanto, cada partido cierra cuando empieza':'Cada partido cierra cuando empieza')));
    const ds=fmtDate(fechaObj.deadline);
    if(countdown!==null&&countdown<=0)return h('div',{className:'cd closed'},h('span',null,'🔒'),h('div',null,h('div',{className:'cdt'},'Pronósticos cerrados'),h('div',{className:'cds'},ds),postergadosAbiertos.length>0&&h('div',{className:'cds'},postergadosAbiertos.length===1?'📅 Hay un partido postergado: ese lo podés cargar o cambiar hasta que empiece':`📅 Hay ${postergadosAbiertos.length} partidos postergados: esos los podés cargar o cambiar hasta que empiecen`)));
    const warn=countdown!==null&&countdown<600000;
    return h('div',{className:`cd ${warn?'warn':'open'}`},h('span',null,warn?'⚠':'✅'),h('div',null,h('div',{className:'cdt'},warn?'¡Cerrando pronto!':'Pronósticos abiertos'),h('div',{className:'cds'},`Cierre: ${ds}`)),countdown!==null&&countdown>0&&h('div',{className:`cdclock${warn?' w':''}`},fmtClock(countdown)));
  }

  // Cafecito (D-035): mensaje suave en una fecha que cerró hace menos de 7 días y en la que jugó. Se cierra con la ✕
  // y no vuelve a salir para esa fecha (se guarda en el celular).
  const [cafecitoCerrados,setCafecitoCerrados]=useState(()=>{try{return JSON.parse(localStorage.getItem('sdg_cafecito_cerrados')||'[]');}catch(e){return [];}});
  function CafecitoCard(){
    if(!CAFECITO_URL||isVip||!fechaObj?.id||!fechaObj.deadline||cafecitoCerrados.includes(fechaObj.id))return null;
    const hace=Date.now()-Date.parse(fechaObj.deadline);
    if(hace<=0||hace>7*864e5||!Object.keys(myPreds).length)return null;
    const cerrar=()=>{const ids=[...cafecitoCerrados,fechaObj.id].slice(-50);setCafecitoCerrados(ids);try{localStorage.setItem('sdg_cafecito_cerrados',JSON.stringify(ids));}catch(e){}};
    return h('div',{className:'cafecito-card'},
      h('span',{style:{fontSize:22}},'☕'),
      h('div',{style:{flex:1}},'¿Te gusta Señal de Gol? Es gratis: si querés, bancala con un cafecito.'),
      h('a',{className:'cafecito-btn',href:CAFECITO_URL,target:'_blank',rel:'noopener'},'Invitar un cafecito'),
      h('button',{className:'cafecito-x',title:'Cerrar',onClick:cerrar},'✕'));
  }

  // ════════════════════════════════
  // LANDING
  // ════════════════════════════════
  if(resetToken)return h('div',{className:'auth-screen'},h('div',{className:'auth-card'},h('div',{className:'auth-logo'},'⚽ Nueva contraseña'),h('div',{className:'auth-sub'},resetErr||'Elegí una contraseña nueva.'),h('label',{className:'flbl'},'Nueva contraseña'),h(CampoClave,{className:'fi',value:newP,onChange:e=>setNewP(e.target.value)}),h('label',{className:'flbl'},'Repetir contraseña'),h(CampoClave,{className:'fi',value:newP2,onChange:e=>setNewP2(e.target.value),onKeyDown:e=>e.key==='Enter'&&submitReset()}),h('button',{className:'bp',onClick:submitReset,disabled:aLoad},aLoad?'Guardando...':'Guardar contraseña')));
    if(screen==='cargando'&&!user&&!perfilNuevo)return h('div',{className:'auth-screen'},h('div',{className:'auth-card',style:{textAlign:'center'}},
      h('div',{className:'auth-logo'},'⚽ Señal de Gol'),h('div',{className:'auth-sub'},h('span',{className:'spin'}),'Cargando...')));
    if(screen==='landing')return h('div',{className:'landing'},
    h('div',{className:'land-lines'}),
    h('div',{className:'land-circle land-c1'}),
    h('div',{className:'land-circle land-c2'}),
    h('div',{className:'land-arc'}),
    h('div',{className:'land-inner'},
      h('img',{className:'land-ball',src:'/img/pelota.webp',alt:'pelota'}),
      h('div',{className:'land-title'},'Señal de Gol'),
      h('div',{className:'land-slogan'},'Pasión de Multitudes'),
      h('div',{className:'land-desc'},'El prode para jugar con amigos: Liga Profesional, Libertadores, Champions, Mundial y más.'),
      h('div',{className:'land-btns'},
        h('button',{className:'btn-lp',onClick:()=>setScreen('auth')},'JUGAR AHORA')
      ),
      h('div',{className:'land-feats'},h('span',null,'⚽ Pronosticá'),h('span',null,'👥 Armá tu grupo'),h('span',null,'🏆 Ganá el prode')),
      h('div',{style:{marginTop:18,fontSize:11,color:'#fff',textShadow:'0 1px 4px rgba(0,0,0,.9)'}},h('a',{href:'/privacidad.html',style:{color:'#fff'}},'Política de privacidad'),' · ',h('a',{href:'/terminos.html',style:{color:'#fff'}},'Términos y condiciones'),ajustes.cobros_activos&&' · ',ajustes.cobros_activos&&h('a',{href:'/terminos.html#arrepentimiento',style:{color:'#fff'}},'Botón de arrepentimiento')),
    )
  );

  // ════════════════════════════════
  // AUTH
  // ════════════════════════════════
  if(!user&&perfilNuevo)return h('div',{className:'auth-screen'},
    h('div',{className:'auth-card'},
      h('div',{className:'auth-logo'},'⚽ Señal de Gol'),
      h('div',{className:'auth-sub'},'Último paso para crear tu cuenta'),
      perfilNuevo.email&&h('div',{style:{fontSize:12,color:'var(--tx3)',textAlign:'center',marginBottom:10}},'Con Google: ',h('b',null,perfilNuevo.email)),
      pnErr&&h('div',{className:'err-box'},pnErr),
      h('label',{className:'flbl'},'Nombre y Apellido'),
      h('input',{className:'fi',value:pnReal??perfilNuevo.real,placeholder:'Ej: Juan García',maxLength:60,onChange:e=>{setPnReal(e.target.value);setPnErr('');}}),
      h('label',{className:'flbl'},'Usuario'),
      h('input',{className:'fi',value:pnUser,placeholder:'Cómo te van a ver en las tablas',maxLength:40,onChange:e=>{setPnUser(e.target.value);setPnErr('');},onKeyDown:e=>e.key==='Enter'&&crearPerfilGoogle()}),
      h('button',{className:'bp',onClick:crearPerfilGoogle,disabled:pnLoad},pnLoad?h('span',null,h('span',{className:'spin'}),'Creando...'):'CREAR MI CUENTA'),
      h('div',{style:{fontSize:11,color:'var(--tx3)',textAlign:'center',marginTop:8}},'Al registrarte aceptás los ',h('a',{href:'/terminos.html',target:'_blank',rel:'noopener'},'términos y condiciones'),' y la ',h('a',{href:'/privacidad.html',target:'_blank',rel:'noopener'},'política de privacidad'),'.'),
      h('div',{className:'txt-lnk',onClick:descartarGoogle},'← Cancelar')
    )
  );
  if(!user)return h('div',{className:'auth-screen'},
    h('div',{className:'auth-card'},
      h('div',{className:'auth-logo'},'⚽ Señal de Gol'),
      h('div',{className:'auth-sub'},'Pasión de Multitudes'),
      unirseToken&&h('div',{className:'inv-aviso'},'👥 Te invitaron a un grupo. Entrá o creá tu cuenta y te sumamos.'),
      h('div',{className:'auth-tabs'},
        h('button',{className:`auth-tab${authMode==='login'?' on':''}`,onClick:()=>{setAuthMode('login');setAErr('');setAOk('');}},
          'Iniciar Sesión'),
        h('button',{className:`auth-tab${authMode==='register'?' on':''}`,onClick:()=>{setAuthMode('register');setAErr('');setAOk('');}},
          'Registrarse')
      ),
      // D-059: Google primero (no depende de la contraseña ni del mail de recuperación); usuario y contraseña, abajo.
      GOOGLE_LOGIN&&h('button',{className:'btn-google btn-google-top',onClick:entrarConGoogle},
        h('svg',{width:18,height:18,viewBox:'0 0 48 48','aria-hidden':true},
          h('path',{fill:'#FFC107',d:'M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z'}),
          h('path',{fill:'#FF3D00',d:'M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z'}),
          h('path',{fill:'#4CAF50',d:'M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z'}),
          h('path',{fill:'#1976D2',d:'M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z'})),
        'Continuar con Google'),
      GOOGLE_LOGIN&&h('div',{className:'auth-o'},h('span',null,authMode==='login'?'o con usuario y contraseña':'o registrate con usuario y contraseña')),
      aErr&&h('div',{className:'err-box'},aErr),
      !aErr&&oauthErr&&h('div',{className:'err-box'},'Google: '+oauthErr),
      aOk&&h('div',{className:'ok-box'},aOk),
      authMode==='register'&&h('div',null,
        h('label',{className:'flbl'},'Nombre y Apellido'),
        h('input',{className:'fi',value:aNReal,placeholder:'Ej: Juan García',maxLength:60,autoComplete:'name',onChange:e=>{setANReal(e.target.value);setAErr('');}})
      ),
      h('label',{className:'flbl'},authMode==='login'?'Usuario o Email':'Usuario'),
      h('input',{className:'fi',value:aUser,placeholder:authMode==='login'?'Tu usuario o email':'Tu nombre de usuario',maxLength:authMode==='login'?120:40,autoComplete:'username',onChange:e=>{setAUser(e.target.value);setAErr('');},onKeyDown:e=>e.key==='Enter'&&(authMode==='login'?doLogin():doRegister())}),
      authMode==='register'&&h('div',null,
        h('label',{className:'flbl'},'Email'),
        h('input',{className:'fi',type:'email',value:aEmail,placeholder:'tucorreo@email.com',autoComplete:'email',onChange:e=>{setAEmail(e.target.value);setAErr('');}})
      ),
      h('label',{className:'flbl'},'Contraseña'),
      h(CampoClave,{className:'fi',value:aPass,placeholder:'••••••••',autoComplete:authMode==='login'?'current-password':'new-password',onChange:e=>{setAPass(e.target.value);setAErr('');},onKeyDown:e=>e.key==='Enter'&&(authMode==='login'?doLogin():doRegister())}),
      authMode==='register'&&h('div',null,
        h('label',{className:'flbl'},'Repetir Contraseña'),
        h(CampoClave,{className:'fi',value:aPass2,placeholder:'••••••••',autoComplete:'new-password',onChange:e=>{setAPass2(e.target.value);setAErr('');},onKeyDown:e=>e.key==='Enter'&&doRegister()})
      ),
      authMode!=='login'&&TURNSTILE_KEY&&h(Captcha,{key:'cap'+captchaN,onToken:setCaptchaTok}),
      h('button',{className:'bp',onClick:authMode==='login'?doLogin:doRegister,disabled:aLoad},
        aLoad?h('span',null,h('span',{className:'spin'}),'Cargando...')
          :authMode==='login'?'INICIAR SESIÓN':'REGISTRARSE'),
      authMode!=='login'&&h('div',{style:{fontSize:11,color:'var(--tx3)',textAlign:'center',marginTop:8}},'Al registrarte aceptás los ',h('a',{href:'/terminos.html',target:'_blank',rel:'noopener'},'términos y condiciones'),' y la ',h('a',{href:'/privacidad.html',target:'_blank',rel:'noopener'},'política de privacidad'),'.'),
      authMode==='login'&&h('div',{className:'txt-lnk',onClick:()=>setShowForgot(true)},'¿Olvidaste tu contraseña?'),
      h('div',{className:'vip-lnk',onClick:()=>setShowVipM(true)},'👑 Acceso Admin VIP'),
      h('div',{className:'txt-lnk',onClick:()=>setScreen('landing')},'← Volver al inicio')
    ),
    showVipM&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl'){setShowVipM(false);setVipErr('');setVUser('');setVPass('');}}},
      h('div',{className:'mdl vip-mdl'},h('h3',{style:{color:'var(--vip)'}},'👑 Acceso Admin VIP'),vipErr&&h('div',{className:'mdl-err'},vipErr),h('label',{className:'mlbl'},'Usuario'),h('input',{type:'text',className:'mi',value:vUser,placeholder:'Usuario',autoFocus:true,onChange:e=>{setVUser(e.target.value);setVipErr('');}}),h('label',{className:'mlbl'},'Contraseña'),h(CampoClave,{className:'mi',value:vPass,placeholder:'••••••••',onChange:e=>{setVPass(e.target.value);setVipErr('');},onKeyDown:e=>e.key==='Enter'&&doVipLogin()}),h('div',{className:'mda'},h('button',{className:'btn-c',onClick:()=>{setShowVipM(false);setVipErr('');setVUser('');setVPass('');}},'Cancelar'),h('button',{className:'btn-v',onClick:doVipLogin},'ENTRAR')))
    ),
    showForgot&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl'){setShowForgot(false);setForgotEmail('');setForgotMsg('');setForgotErr('');}}},
      h('div',{className:'mdl'},h('h3',null,'🔑 Recuperar Contraseña'),forgotErr&&h('div',{className:'mdl-err'},forgotErr),forgotMsg&&h('div',{className:'mdl-ok'},forgotMsg),!forgotMsg&&h('div',null,h('div',{style:{fontSize:12,color:'var(--tx3)',marginBottom:12}},`Ingresá el email con el que te registraste.`),h('label',{className:'mlbl'},'Email'),h('input',{type:'email',className:'mi',placeholder:'tucorreo@email.com',value:forgotEmail,onChange:e=>{setForgotEmail(e.target.value);setForgotErr('');},onKeyDown:e=>e.key==='Enter'&&doForgotPassword()})),h('div',{className:'mda'},h('button',{className:'btn-c',onClick:()=>{setShowForgot(false);setForgotEmail('');setForgotMsg('');setForgotErr('');}},'Cerrar'),!forgotMsg&&h('button',{className:'btn-g',onClick:doForgotPassword,disabled:forgotLoad},forgotLoad?h('span',null,h('span',{className:'spin'}),'Enviando...'):'Enviar Email')))
    )
  );

  // ════════════════════════════════
  // MAIN APP
  if(forcePassword&&user)return h('div',{className:'ovl',style:{zIndex:100000}},h('div',{className:'mdl'},h('h3',null,'Elegí tu contraseña nueva'),h('div',{style:{fontSize:12,color:'var(--tx3)',marginBottom:12}},'Por seguridad, actualizá tu contraseña para continuar.'),passErr&&h('div',{className:'mdl-err'},passErr),h('label',{className:'mlbl'},'Nueva contraseña'),h(CampoClave,{className:'mi',value:newP,onChange:e=>setNewP(e.target.value)}),h('label',{className:'mlbl'},'Repetir contraseña'),h(CampoClave,{className:'mi',value:newP2,onChange:e=>setNewP2(e.target.value)}),h('div',{className:'mda'},h('button',{className:'btn-g',onClick:updateForcedPassword},'Guardar'))));
  // ════════════════════════════════
  const autoBanned=autoUsed>=AUTO_LIMIT;
  const sinPtsCmp=pred=>pred.es_blanco||(pred.es_auto&&compareSinPts.has(pred.usuario_id+'|'+pred.torneo_clave+'|'+curF)); // lo que cargó la persona suma siempre
  const hasApi=!!LEAGUE_MAP[curT?.clave];
  const filteredChamps=champData.filter(c=>{if(champFilterT&&c.torneos?.clave!==champFilterT)return false;if(champFilterY&&c.anio!==champFilterY)return false;return true;});

  const sbItems=[
    {id:'prode',ic:'🎯',lb:'Pronósticos'},
    {id:'envivo',ic:'🔴',lb:'En vivo'},
    {id:'grupos',ic:'👥',lb:'Grupos'},
    {id:'stats',ic:'📊',lb:'Estadísticas'},
    {id:'compare',ic:'🔍',lb:'Comparativa'},
    {id:'campeones',ic:'🏆',lb:'Campeones'},
    {id:'reglamento',ic:'📋',lb:'Reglamento'},
    {id:'chat',ic:'💬',lb:'Chat'},
    ...((ajustes.cobros_activos||esPremium(user))&&!isVip?[{id:'premium',ic:'⭐',lb:'Premium'}]:[]),
  ];
  const mobileItems=[...sbItems,...(isVip?[{id:'vip',ic:'⚙️',lb:'Admin',vip:true},{id:'admin_users',ic:'👤',lb:'Usuarios',vip:true},{id:'numeros',ic:'📊',lb:'Números',vip:true},{id:'sponsors',ic:'🤝',lb:'Sponsors',vip:true},{id:'admin_grupos',ic:'👥',lb:'Ver Grupos',vip:true},{id:'pagos',ic:'💳',lb:'Pagos',vip:true}]:[]),'sep',...(isVip?torneos:torneos.filter(t=>t.visible!==false)).map(t=>({id:'t:'+t.id,ic:t.icono,lb:t.nombre,torneo:t}))];

  // Control de zoom para tablas (para que cada usuario pueda agrandar/achicar, útil para sacar capturas)
  // Panel "estado de la fecha" (solo el VIP): quién tiene todos los pronósticos, quién algunos y quién ninguno.
  function EstadoFecha(){
    const nom=u=>activeGrupo?(u.nombre_real||u.nombre):u.nombre;
    const puedeRecordar=!isClosed&&!cerroFecha;
    if(!estadoOpen)return h('div',{style:{margin:'0 0 12px'}},h('button',{className:'bol',onClick:()=>setEstadoOpen(true)},'📋 Estado de la fecha'));
    const completos=(estado||[]).filter(e=>e.total>0&&e.cargados>=e.total);
    const parciales=(estado||[]).filter(e=>e.cargados>0&&e.cargados<e.total);
    const nada=(estado||[]).filter(e=>e.cargados===0);
    const grupo=(titulo,lista,fn)=>lista.length>0&&h('div',{style:{marginBottom:10}},
      h('div',{style:{fontSize:12,fontWeight:700,color:'var(--tx2)',marginBottom:4}},`${titulo} (${lista.length})`),
      h('div',{style:{display:'flex',flexWrap:'wrap',gap:6}},lista.map(e=>h('span',{key:e.usuario_id,className:'estado-chip'},fn(e)))));
    return h('div',{className:'vsec',style:{margin:'0 0 12px'}},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8,gap:8}},
        h('h4',{style:{margin:0}},'📋 Estado de la fecha'+(activeGrupo?` · ${misGrupos.find(g=>g.id===activeGrupo)?.nombre||'Grupo'}`:'')),
        h('button',{className:'bol',style:{fontSize:11,padding:'4px 10px'},onClick:()=>setEstadoOpen(false)},'Ocultar')),
      estado===null?h('div',{style:{fontSize:12,color:'var(--tx3)'}},'Cargando...')
      :h('div',null,
        grupo('✅ Completos',completos,e=>nom(e)),
        grupo('🟡 Les faltan algunos',parciales,e=>`${nom(e)} ${e.cargados}/${e.total}`),
        grupo('⏳ Sin pronosticar',nada,e=>nom(e)),
        (isClosed||cerroFecha)&&h('div',{style:{fontSize:11,color:'var(--tx3)'}},'La fecha ya cerró: a los que les faltaban se les cargaron randoms o quedaron en blanco.'),
        puedeRecordar&&(parciales.length+nada.length)>0&&h('button',{className:'bvip',style:{marginTop:4},onClick:()=>mandarRecordatorio(parciales.length+nada.length)},`📣 Recordar a los que faltan (${parciales.length+nada.length})`)
      ));
  }
  // Salón de la fama: palmarés por jugador (títulos, segundos y terceros) con las temporadas filtradas.
  function SalonFama({temporadas}){
    const m={};
    temporadas.forEach(t=>{
      const tit=`${t.nombre}${t.anio?' '+t.anio:''}`;
      [['oro',t.primer_id,t.u1],['plata',t.segundo_id,t.u2],['bronce',t.tercer_id,t.u3]].forEach(([k,id,u])=>{
        if(!id||!u?.nombre)return;
        (m[id]=m[id]||{id,u,oro:[],plata:[],bronce:[]})[k].push(tit);
      });
    });
    const lista=Object.values(m).sort((a,b)=>b.oro.length-a.oro.length||b.plata.length-a.plata.length||b.bronce.length-a.bronce.length||displayName(a.u).localeCompare(displayName(b.u)));
    if(!lista.length)return null;
    const medallas=j=>[['🥇',j.oro],['🥈',j.plata],['🥉',j.bronce]].filter(([,l])=>l.length).map(([e,l])=>`${e}×${l.length}`).join('  ');
    return h('div',{className:'fama'},
      h('div',{className:'fama-tit'},'🏛️ SALÓN DE LA FAMA'),
      h('div',{className:'fama-sub'},'Tocá un jugador para ver su palmarés'),
      lista.map((j,i)=>{
        const abierto=famaSel===j.id;
        return h('div',{key:j.id,className:`fama-row${i<3?' top'+(i+1):''}`,onClick:()=>setFamaSel(abierto?null:j.id)},
          h('div',{className:'fama-linea'},
            h('span',{className:'fama-pos'},i===0?'👑':`${i+1}°`),
            h(Avatar,{nombre:j.u.nombre,nreal:j.u.nombre_real,equipo:j.u.equipo_favorito,size:i===0?34:28}),
            h('span',{className:'fama-nombre link-jugador',onClick:e=>{e.stopPropagation();abrirPerfil(j.id);}},displayName(j.u)),
            h('span',{className:'fama-med'},medallas(j))),
          abierto&&h('div',{className:'fama-detalle'},
            [['🥇 Campeón',j.oro],['🥈 Subcampeón',j.plata],['🥉 Tercero',j.bronce]].filter(([,l])=>l.length).map(([t,l])=>
              h('div',{key:t},h('b',null,t+': '),l.join(' · ')))));
      }));
  }
  function ZoomControl({zoom,setZoom}){
    return h('div',{className:'zoom-ctrl'},
      h('button',{className:'zoom-btn',onClick:()=>setZoom(z=>Math.max(60,z-10))},'−'),
      h('span',{className:'zoom-lbl'},zoom+'%'),
      h('button',{className:'zoom-btn',onClick:()=>setZoom(z=>Math.min(180,z+10))},'+'),
      zoom!==100&&h('button',{className:'zoom-reset',onClick:()=>setZoom(100)},'Restablecer')
    );
  }

  // Group filter tabs for stats/compare. Se llama como función (no con h) para que no se rearme en cada render y el
  // "＋ N más" de FiltroCorto no se cierre solo.
  function GrupoFilterTabs({current,onChange}){
    return h('div',null,
      h('div',{className:'filter-label',style:{marginTop:8}},'Filtrar por grupo'),
      h(FiltroCorto,{primero:{on:!current,onClick:()=>onChange(null),contenido:'🌍 Tabla general (todos)'},
        items:misGrupos.map(g=>({k:g.id,on:current===g.id,onClick:()=>onChange(g.id),contenido:`👥 ${g.nombre}`}))})
    );
  }

  // Barra global: elegir entre Competición General o uno de mis grupos (afecta Estadísticas y Comparativa en toda la app)
  function ActiveGrupoBar(){
    if(misGrupos.length===0)return null;
    const activeName=activeGrupo?misGrupos.find(g=>g.id===activeGrupo)?.nombre:null;
    return h('div',{className:'grupo-activo-bar'},
      h('span',{className:'gab-lbl'},'📍 Viendo:'),
      h('div',{className:'gab-tabs'},
        h('button',{className:`gab-tab${!activeGrupo?' on':''}`,onClick:()=>chooseGrupo(null)},'🌍 Competición General'),
        misGrupos.map(g=>h('button',{key:g.id,className:`gab-tab${activeGrupo===g.id?' on':''}`,style:esPro(g)&&activeGrupo===g.id&&g.color?{background:g.color,borderColor:g.color,color:'#fff'}:null,onClick:()=>chooseGrupo(g.id)},esPro(g)?h('span',{style:{display:'inline-flex',alignItems:'center',gap:5}},h(LogoGrupo,{grupo:g,size:15}),g.nombre):`👥 ${g.nombre}`))
      )
    );
  }

  // Grupo activo Pro (D-037): marca, torneos elegidos, sin sponsors y exportar.
  const grupoActivo=activeGrupo?misGrupos.find(g=>g.id===activeGrupo):null;
  const proActivo=esPro(grupoActivo);
  const torneosStats=proActivo&&grupoActivo.torneos?.length?torneos.filter(t=>grupoActivo.torneos.includes(t.clave)):torneos;
  const torneoStats=torneos.find(t=>t.clave===statsT);
  const torneoFechasStats=statsArch?archivos.find(t=>t.clave===statsArch):torneoStats;
  const tituloStats=torneoStats?`${torneoStats.nombre}${statsF!==null?` · ${etiquetaF(torneoFechasStats,statsF,true)}`:''}`:`Todos los torneos${statsAnio?` · ${statsAnio}`:''}`;
  async function copiarResumen(){
    const txt=textoResumen(grupoActivo,tituloStats,statsData);
    try{await navigator.clipboard.writeText(txt);showT('📋 Resumen copiado: pegalo en el mail o el WhatsApp','success');}catch(e){window.prompt('Copiá el resumen:',txt);}
  }

  return h('div',null,
    h('header',null,
      h('div',{className:'logo-hdr',onClick:()=>setScreen('landing')},'⚽ Señal de Gol'),
      h('div',{className:'hdr-r'},
        isVip&&h('span',{className:'vip-bdg'},'👑 ADMIN'),
        CAFECITO_URL&&h('a',{className:'cafe-hdr',href:CAFECITO_URL,target:'_blank',rel:'noopener',title:'Invitame un cafecito'},'☕',h('span',{className:'cafe-hdr-t'},'Cafecito')),
        h('button',{className:'campana',title:'Avisos',onClick:abrirCampana},'🔔',campanaSinLeer>0&&h('span',{className:'campana-n'},campanaSinLeer>9?'9+':campanaSinLeer)),
        h('div',{className:'u-pill',onClick:()=>!isVip&&setShowPerf(true)},
          h(Avatar,{nombre:user.nombre,nreal:user.nombre_real,equipo:user.equipo_favorito,size:22}),
          h('span',null,user.nombre)
        ),
        h('button',{className:'btn-out',onClick:logout},'Salir')
      )
    ),

    h('div',{className:'mobile-nav'},
      h('div',{className:'mn-inner'},
        mobileItems.map((it,i)=>{
          if(it==='sep')return h(React.Fragment,{key:'s'+i},CAFECITO_URL&&h('a',{className:'mn-btn cafe-mn',href:CAFECITO_URL,target:'_blank',rel:'noopener'},'☕ Cafecito'),h('div',{className:'mn-sep'}));
          if(it.torneo)return h('button',{key:it.id,className:`mn-btn${curT?.id===it.torneo.id&&['prode','compare','vip'].includes(page)?' on':''}`,onClick:()=>{setCurT(it.torneo);setPage(isVip?'vip':'prode');}},h('span',{style:{display:'inline-flex',alignItems:'center',gap:5}},h(TorneoIcon,{icono:it.ic,size:14}),it.lb));
          return h('button',{key:it.id,className:`mn-btn${it.vip?' von':''} ${page===it.id?' on':''}`,onClick:()=>setPage(it.id)},`${it.ic} ${it.lb}`);
        })
      )
    ),

    h(CartelAvisos,null),
    h(CartelGoogle,null),
    h(ActiveGrupoBar,null),

    h('div',{className:'app-body'},
      h('nav',{className:'sidebar'},
        h('div',{className:'sblbl'},'Navegación'),
        sbItems.map(it=>h('div',{key:it.id,className:`sbit${page===it.id?' on':''}`,onClick:()=>setPage(it.id)},h('span',{className:'sbic'},it.ic),it.lb,it.id==='chat'&&Object.values(unreadCounts).reduce((a,b)=>a+b,0)>0&&h('span',{className:'chat-badge'},Object.values(unreadCounts).reduce((a,b)=>a+b,0)))),
        CAFECITO_URL&&h('a',{className:'sbit cafe-sb',href:CAFECITO_URL,target:'_blank',rel:'noopener'},h('span',{className:'sbic'},'☕'),'Invitame un cafecito'),
        isVip&&h('div',null,h('hr',{className:'sbdiv'}),h('div',{className:'sblbl vip-l'},'👑 Admin'),h('div',{className:`sbit von${page==='vip'?' on':''}`,onClick:()=>setPage('vip')},h('span',{className:'sbic'},'⚙️'),'Panel Admin'),h('div',{className:`sbit von${page==='admin_users'?' on':''}`,onClick:()=>setPage('admin_users')},h('span',{className:'sbic'},'👤'),'Ver Usuarios'),h('div',{className:`sbit von${page==='admin_grupos'?' on':''}`,onClick:()=>setPage('admin_grupos')},h('span',{className:'sbic'},'👥'),'Ver Grupos'),h('div',{className:`sbit von${page==='numeros'?' on':''}`,onClick:()=>setPage('numeros')},h('span',{className:'sbic'},'📊'),'Números'),h('div',{className:`sbit von${page==='sponsors'?' on':''}`,onClick:()=>setPage('sponsors')},h('span',{className:'sbic'},'🤝'),'Sponsors'),h('div',{className:`sbit von${page==='pagos'?' on':''}`,onClick:()=>setPage('pagos')},h('span',{className:'sbic'},'💳'),'Pagos')),
        h('hr',{className:'sbdiv'}),h('div',{className:'sblbl'},'Torneos'),
        (isVip?torneos:torneos.filter(t=>t.visible!==false)).map(t=>h('div',{key:t.id,className:`sbit${curT?.id===t.id&&['prode','compare','vip'].includes(page)?' on':''}`,onClick:()=>{setCurT(t);setPage(isVip?'vip':'prode');}},h('span',{className:'sbic'},h(TorneoIcon,{icono:t.icono,size:15})),h('span',{style:{fontSize:10,lineHeight:1.2}},t.nombre))),
        h('hr',{className:'sbdiv'}),h('div',{className:'sblbl'},'Mi Cuenta'),
        !isVip&&h('div',{className:'sbit',onClick:()=>setShowPerf(true)},h('span',{className:'sbic'},'👤'),'Mi Perfil'),
        !isVip&&user.conClave!==false&&h('div',{className:'sbit',onClick:()=>setShowPass(true)},h('span',{className:'sbic'},'🔑'),'Contraseña'),
        !yaInstalada&&h('div',{className:'sbit',onClick:instalarApp},h('span',{className:'sbic'},'📲'),'Instalar app'),
        h('div',{className:'sbit',onClick:avisosOn?abrirAvisos:activarAvisos},h('span',{className:'sbic'},'🔔'),avisosOn?'Avisos':'Activar avisos')
      ),

      h('main',{className:'main-content'},

        // ══ EN VIVO ══ (D-028)
        page==='envivo'&&h(EnVivo,{user,torneos,cargarUsuarios,activeGrupo,abrirPerfil,cargarRandoms}),

        // ══ PRONÓSTICOS ══
        page==='prode'&&h('div',{className:'pg'},
          h('div',{className:'stitle'},(curT?.nombre||'PRONÓSTICOS').toUpperCase()),
          h('div',{className:'ssub',style:{display:'flex',alignItems:'center',gap:6}},h(TorneoIcon,{icono:curT?.icono,size:16}),curT?.nombre||''),
          h('div',{className:'legend'},
            [{c:'var(--gold)',t:'4 pts: exacto con 4 goles o más (ej: 4-0, 3-1, 2-2, 3-2, 3-3)'},{c:'var(--ac)',t:'2 pts: exacto con hasta 3 goles (ej: 2-1, 1-1, 3-0, 2-0, 1-0, 0-0)'},{c:'var(--lo)',t:'1 pt: solo acertó ganador o empate'},{c:'var(--dg)',t:'Nada = 0 pts'}]
            .map((l,i)=>h('div',{key:i,className:'lgit'},h('div',{className:'lgdot',style:{background:l.c}}),l.t))
          ),
          h('div',{className:'albar'},
            h('span',null,`🎲 Randoms en ${curT?.nombre||''}:`),
            h('div',{className:'alpips'},[0,1,2].map(i=>h('div',{key:i,className:`alpip${i<autoUsed?(autoBanned?' ban':' used'):''}`}))),
            h('span',{style:{color:autoBanned?'var(--dg)':'var(--tx3)'}},autoBanned?'⛔ Ya usaste los 3: lo que no cargues no suma':`${AUTO_LIMIT-autoUsed===1?'Te queda':'Te quedan'} ${AUTO_LIMIT-autoUsed}`)
          ),
          FechaTabs(),h(CdBanner,null),
          // Sponsor solo con la fecha cerrada: nunca mientras se pronostica (D-036).
          fechaObj?.deadline&&Date.parse(fechaObj.deadline)<=Date.now()&&h(SponsorBanda,{lugar:'fecha',torneoId:curT?.id,fecha:curF}),
          h(CafecitoCard,null),
          loading?h('div',{className:'empty'},h('span',{className:'spin'}),'Cargando...')
          :partidos.length===0?h('div',{className:'empty'},h('div',{className:'empty-ico'},'📋'),h('p',null,'El Admin VIP debe cargar los partidos.'))
          :h('div',{className:'ptbl'},
              h('div',{className:'ptblh pron'},h('span',{style:{textAlign:'left'}},'Partido'),h('span',null,'Pronóstico'),h('span',null,'Guardado'),h('span',null,'Real')),
              partidos.map(p=>{
                const pred=myPreds[p.id];
                let saved=h('span',{style:{color:'var(--tx3)',fontSize:11,fontWeight:600}},'—');
                if(pred){if(pred.es_blanco||(pred.es_auto&&misSinPts.has(user.id+'|'+curT.clave+'|'+curF)))saved=h('span',{className:'sblank'},'SIN PTS');else if(pred.es_auto)saved=h('span',{className:'sauto'},`${pred.goles_local}-${pred.goles_visitante} 🎲`);else saved=h('span',{className:'ssaved'},`${pred.goles_local}-${pred.goles_visitante}`);}
                return h('div',{key:p.id,className:'prow pron'},
                  h('div',{className:'eqs'},
                    h(ShieldImg,{nombre:p.equipo_local,size:26}),h('span',{className:'eql'},p.equipo_local),h('span',{className:'vs'},'vs'),h('span',{className:'eqv'},p.equipo_visitante),h(ShieldImg,{nombre:p.equipo_visitante,size:26}),
                    cerradoP(p)&&h('span',{className:'lkico'},'🔒'),
                    (p.horario||p.postergado)&&h('span',{style:{display:'block',width:'100%',fontSize:11,color:p.postergado?'var(--wn,#d97706)':'var(--tx3)',fontWeight:600,marginTop:2}},textoHorario(p))
                  ),
                  h('div',{className:'cc'},h('input',{className:'si',type:'number',min:0,max:20,placeholder:'0',disabled:cerradoP(p),value:inputs[p.id+'_l']??'',onChange:e=>setInputs(prev=>({...prev,[p.id+'_l']:e.target.value}))}),h('span',{className:'sp'},'-'),h('input',{className:'si',type:'number',min:0,max:20,placeholder:'0',disabled:cerradoP(p),value:inputs[p.id+'_v']??'',onChange:e=>setInputs(prev=>({...prev,[p.id+'_v']:e.target.value}))})),
                  h('div',{className:'cc'},saved),
                  h('div',{className:'cc'},p.goles_local!=null?h('span',{className:'ssaved',style:{color:'var(--ac)'}},`${p.goles_local}-${p.goles_visitante}`):h('span',{style:{color:'var(--tx3)',fontSize:11,fontWeight:600}},'—'))
                );
              })
            ),
          isVip&&partidos.length>0&&h(EstadoFecha,null),
          h('div',{className:'ab'},h('button',{className:'bsave',onClick:saveAll,disabled:!!isClosed||loading},'💾 Guardar'),h('button',{className:'brnd',onClick:fillRandom,disabled:!!isClosed||loading},'🎲 Aleatorio'),h('button',{className:'bol',onClick:()=>setInputs({})},'✕ Limpiar'))
        ),

        // ══ ESTADÍSTICAS ══
        page==='stats'&&h('div',{className:'pg'},
          h('div',{className:'stitle'},'ESTADÍSTICAS'),h('div',{className:'ssub'},'Puntos, aciertos de partido y de goles'),
          proActivo&&h(MarcaGrupo,{grupo:grupoActivo}),
          h('div',{className:'filter-label'},'Filtrar por torneo'),
          h(FiltroCorto,{primero:{on:!statsT,onClick:()=>setStatsT(null),contenido:'Todos'},items:torneosStats.map(t=>({k:t.id,on:statsT===t.clave,style:{display:'inline-flex',alignItems:'center',gap:5},onClick:()=>setStatsT(t.clave),contenido:[h(TorneoIcon,{key:'i',icono:t.icono,size:14}),t.nombre]}))}),
          !statsT&&anios.length>0&&h('div',null,h('div',{className:'filter-label',style:{marginTop:8}},'Año'),h(FiltroCorto,{
            primero:{on:!statsAnio,onClick:()=>setStatsAnio(null),contenido:'Temporadas actuales'},
            items:anios.map(a=>({k:a,on:statsAnio===a,onClick:()=>setStatsAnio(a),contenido:String(a)}))})),
          statsT&&archivosDe(statsT).length>0&&h('div',null,h('div',{className:'filter-label',style:{marginTop:8}},'Temporada'),h(FiltroCorto,{
            primero:{on:!statsArch,onClick:()=>{setStatsArch(null);setStatsF(null);},contenido:'Actual'},
            items:archivosDe(statsT).map(a=>({k:a.id,on:statsArch===a.clave,onClick:()=>{setStatsArch(a.clave);setStatsF(null);},contenido:a.temporada||a.nombre}))})),
          statsT&&h('div',null,h('div',{className:'filter-label',style:{marginTop:8}},'Filtrar por fecha'),h(FiltroCorto,{primero:{on:statsF===null,onClick:()=>setStatsF(null),contenido:'Todas'},
            aLaVista:it=>statsUlt?it.k<=statsUlt&&it.k>statsUlt-5:it.k<=5,
            items:Array.from({length:torneoFechasStats?.total_fechas||14},(_,i)=>i+1).map(f=>({k:f,on:statsF===f,onClick:()=>setStatsF(f),contenido:etiquetaF(torneoFechasStats,f)}))})),
          misGrupos.length>0&&GrupoFilterTabs({current:activeGrupo,onChange:chooseGrupo}),
          activeGrupo&&premiosGrupo?.activo&&(premiosGrupo.premios||[]).some(Boolean)&&h('div',{className:'premios'},
            h('div',{className:'premios-tit'},'🏆 Premios del grupo'),
            (premiosGrupo.premios||[]).map((p,i)=>p&&h('div',{key:i,className:'premios-fila'},h('span',{className:'premios-pos'},['🥇','🥈','🥉'][i]||`${i+1}°`),h('span',null,p))),
            premiosGrupo.nota&&h('div',{className:'premios-nota'},premiosGrupo.nota),
            h('div',{className:'premios-aviso'},'Lo acordó el grupo. Señal de Gol no cobra ni maneja dinero.')),
          h('div',{className:'divider'}),
          // Grupo Pro: sin sponsors de terceros (D-037).
          h(SponsorBanda,{key:'sp-'+(activeGrupo||''),lugar:'tabla',torneoClave:statsT,fecha:statsF,grupoId:activeGrupo||null,soloGrupo:proActivo}),
          proActivo&&grupoActivo.isAdmin&&statsData.length>0&&h('div',{className:'ab',style:{marginBottom:12}},
            h('button',{className:'bol',style:{fontSize:12},onClick:()=>exportarPlanilla(grupoActivo,tituloStats,statsData)},'⬇ Planilla (Excel)'),
            h('button',{className:'bol',style:{fontSize:12},onClick:copiarResumen},'📋 Copiar resumen')),
          h('div',{className:'info-box',style:{background:'#f0fdf4',border:'1px solid #86efac',borderRadius:10,padding:'9px 14px',marginBottom:12,fontSize:11,lineHeight:1.7}},
            h('strong',{style:{color:'var(--ac)'}},'Sistema de puntos: '),
            '🟡 4 pts (exacto, 4 goles o más entre ambos)  🟢 2 pts (exacto, 3 goles o menos)  🔵 1 pt (solo ganador o empate)  🔴 0 pts'
          ),
          statsData.length===0?h('div',{className:'empty'},h('div',{className:'empty-ico'},'📊'),h('p',null,'Sin datos todavía.'))
          :h(React.Fragment,null,
            h(ZoomControl,{zoom:statsZoom,setZoom:setStatsZoom}),
            h('div',{className:'stbl',style:{zoom:statsZoom+'%'}},h('table',null,
              h('thead',null,h('tr',null,h('th',null,'Puesto'),h('th',null,'Participante'),h('th',{className:'c'},'Pts'),h('th',null,'Acierto Partido'),h('th',null,'Acierto Goles'))),
              h('tbody',null,(()=>{let rank=0,prevPts=null;return statsData.map((u,i)=>{
                if(u.pts!==prevPts){rank++;prevPts=u.pts;}
                const pctP=u.total>0?Math.round(u.aP/u.total*100):0,pctG=u.total>0?Math.round(u.aG/u.total*100):0;
                const esVos=u.id===user.id;
                return h('tr',{key:u.id,className:i%2===1?'stbl-alt':''},
                  h('td',null,h('span',{style:{fontWeight:800,color:'var(--tx2)',whiteSpace:'nowrap'}},u.total>0?ordinalPuesto(rank):'—')), // quien no jugó aparece sin puesto (D-062)
                  h('td',null,h('div',{style:{display:'flex',alignItems:'center',gap:8}},h(Avatar,{nombre:u.nombre,nreal:u.nombre,equipo:u.equipo,size:26}),h('span',{className:'link-jugador',onClick:()=>abrirPerfil(u.id),style:{fontWeight:esVos?800:700,fontSize:13,color:esVos?'var(--ac)':'var(--tx)'}},u.nombre,premiumIds.has(u.id)&&h(Insignia,{u:{premium_hasta:'9999-12-31'}}),esVos&&h('span',{style:{fontSize:10,color:'var(--ac)',marginLeft:6}},'(vos)')))),
                  h('td',{className:'c'},h('span',{className:'pts-n'},u.pts)),
                  h('td',null,h('div',{className:'pct-row'},h('div',{className:'pct-bar'},h('div',{className:'pct-fill',style:{width:pctP+'%',background:'var(--lo)'}})),h('span',{className:'pct-txt'},`${u.aP}/${u.total} (${pctP}%)`))),
                  h('td',null,h('div',{className:'pct-row'},h('div',{className:'pct-bar'},h('div',{className:'pct-fill',style:{width:pctG+'%',background:'var(--ac)'}})),h('span',{className:'pct-txt'},`${u.aG}/${u.total} (${pctG}%)`)))
                );
              });})())
            ))
        )),

        // ══ COMPARATIVA (estilo Picci Prode) ══
        page==='compare'&&h('div',{className:'pg'},
          h('div',{className:'stitle'},'COMPARATIVA'),
          h('div',{className:'ssub'},'Todos los pronósticos de cada fecha'),
          FechaTabs(),
          misGrupos.length>0&&GrupoFilterTabs({current:activeGrupo,onChange:chooseGrupo}),
          h('div',{className:'divider'}),
          !isClosed&&h('div',{style:{background:'#fff8e6',border:'1px solid #f5d982',borderRadius:10,padding:'10px 14px',marginBottom:12,fontSize:12,fontWeight:600,color:'#8a6d1f'}},
            algunoCerrado?'🔒 Hay partidos que todavía no cerraron: de esos solo ves tu pronóstico. Los del resto aparecen cuando cierre cada partido.':'🔒 La fecha todavía no cerró — por ahora solo ves tus propios pronósticos. Los del resto de los participantes se van a poder ver una vez que cierre la fecha.'
          ),
          h('div',{style:{background:'#f0fdf4',border:'1px solid #86efac',borderRadius:10,padding:'10px 14px',marginBottom:12,lineHeight:1.8,fontSize:11}},
            h('div',{style:{fontWeight:700,color:'var(--ac)',marginBottom:3,fontSize:12}},'📊 Cómo se calculan los puntos:'),
            h('div',{style:{display:'flex',flexWrap:'wrap',gap:'4px 18px'}},
              h('span',null,'🟡 ',h('b',null,'4 pts'),' — Resultado exacto con 4 goles o más (ej: 3-1, 2-2)'),
              h('span',null,'🟢 ',h('b',null,'2 pts'),' — Resultado exacto con hasta 3 goles (ej: 1-0, 2-1, 0-0)'),
              h('span',null,'🔵 ',h('b',null,'1 pt'),' — Acertó quién gana o el empate, no el resultado'),
              h('span',null,'🔴 ',h('b',null,'0 pts'),' — No acertó'),
              h('span',null,'🎲 Random (lo completó la app)'),
              h('span',null,'✗ Sin puntos (ya había usado sus 3 randoms)')
            )
          ),
          partidos.length===0?h('div',{className:'empty'},h('p',null,'No hay partidos.'))
          :h(React.Fragment,null,
          h(ZoomControl,{zoom:compareZoom,setZoom:setCompareZoom}),
          h('div',{className:'compare-wrap',style:{zoom:compareZoom+'%'}},
            h('table',{className:'compare-tbl'},
              // Header row 1: partido names
              h('thead',null,
                h('tr',null,
                  h('th',null,'Puesto'),
                  h('th',null,'Participante'),
                  h('th',{style:{minWidth:60,textAlign:'center'}},'Total'),
                  partidos.map(p=>h('th',{key:p.id,style:{textAlign:'center',minWidth:80}},
                    h('div',{className:'match-header'},
                      h('div',{className:'match-teams'},
                        h(ShieldImg,{nombre:p.equipo_local,size:34}),
                        h('span',null,' vs '),
                        h(ShieldImg,{nombre:p.equipo_visitante,size:34})
                      ),
                      p.goles_local!=null&&h('div',{style:{fontSize:13,fontWeight:700,letterSpacing:1}},`${p.goles_local} - ${p.goles_visitante}`),
                      p.goles_local==null&&p.postergado&&h('div',{style:{fontSize:10,fontWeight:700}},'📅 Postergado')
                    )
                  ))
                )
              ),
              h('tbody',null,(()=>{
                const visibleUsers=algunoCerrado?allUsers:allUsers.filter(u=>u.id===user.id);
                const predDe=new Map(allPreds.map(pr=>[pr.partido_id+'|'+pr.usuario_id,pr]));
                const withPts=visibleUsers.map(u=>({u,pts:partidos.reduce((a,p)=>{const pred=predDe.get(p.id+'|'+u.id);if(!pred||sinPtsCmp(pred)||p.goles_local==null)return a;return a+(calcPts(pred,p)||0);},0)}));
                withPts.sort((a,b)=>b.pts-a.pts);
                let rank=0,prevPts=null;
                return withPts.map(({u,pts:userPts})=>{
                  if(userPts!==prevPts){rank++;prevPts=userPts;}
                  return h('tr',{key:u.id},
                    h('td',null,h('span',{style:{fontWeight:800,color:'var(--tx2)',fontSize:11,whiteSpace:'nowrap'}},partidos.some(p=>predDe.has(p.id+'|'+u.id))?ordinalPuesto(rank):'—')),
                    h('td',null,
                      h('div',{style:{display:'flex',alignItems:'center',gap:6}},
                        h(Avatar,{nombre:u.nombre,nreal:u.nombre_real,equipo:u.equipo_favorito,size:22}),
                        h('span',{className:'link-jugador',onClick:()=>abrirPerfil(u.id),style:{fontSize:12,fontWeight:700}},activeGrupo?(u.nombre_real||u.nombre):displayName(u),u.id===user.id&&h('span',{style:{fontSize:9,color:'var(--ac)',marginLeft:4}},'⭐'))
                      )
                    ),
                    h('td',{style:{textAlign:'center'}},h('span',{style:{fontFamily:"'Bebas Neue'",fontSize:18,color:'var(--ac)'}},userPts)),
                    partidos.map(p=>{
                      const pred=predDe.get(p.id+'|'+u.id);
                      if(!pred)return h('td',{key:p.id,style:{textAlign:'center'}},h('span',{style:{color:'var(--tx3)',fontSize:12}},'—'));
                      if(sinPtsCmp(pred))return h('td',{key:p.id,style:{textAlign:'center'}},h('div',{className:'pred-cell'},h('div',{className:'pred-badge blank'},'✗ sin pts')));
                      const pts=p.goles_local!=null?calcPts(pred,p):null;
                      const pc=pCls(pts);
                      return h('td',{key:p.id,style:{textAlign:'center'}},
                        h('div',{className:'pred-cell'},
                          h('div',{className:'pred-score',style:{color:pts===4?'var(--gold)':pts===2?'var(--ac)':pts===1?'var(--lo)':pts===0?'var(--dg)':'var(--tx)'}},`${pred.goles_local}-${pred.goles_visitante}`),
                          pred.es_auto?h('div',{className:'pred-badge auto'},'🎲 random')
                            :pts!==null?h('div',{className:`pred-badge ${pc}`},`${pts} pt${pts!==1?'s':''}`)
                            :null
                        )
                      );
                    })
                  );
                })
              })()),
              h('tfoot',null,h('tr',null,
                h('td',null,'TOTAL POR FECHA'),
                h('td',null,''),
                partidos.map(p=>{
                  return h('td',{key:p.id},
                    p.goles_local!=null
                      ? h('span',{style:{fontFamily:"'Bebas Neue'",fontSize:15,color:'#fff',letterSpacing:1}},`${p.goles_local}-${p.goles_visitante}`)
                      : h('span',{style:{fontSize:10,color:'rgba(255,255,255,.5)'}},'Sin resultado')
                  );
                })
              ))
            )
          )
        )
      ),

        // ══ CAMPEONES ══
        page==='campeones'&&h('div',{className:'pg'},
          h('div',{className:'stitle'},'TABLA DE CAMPEONES'),h('div',{className:'ssub'},'Podio por temporada'),
          h('div',{className:'filter-label'},'Filtrar por torneo'),h(FiltroCorto,{primero:{on:!champFilterT,onClick:()=>setChampFilterT(null),contenido:'Todos'},items:torneos.map(t=>({k:t.id,on:champFilterT===t.clave,style:{display:'inline-flex',alignItems:'center',gap:5},onClick:()=>setChampFilterT(t.clave),contenido:[h(TorneoIcon,{key:'i',icono:t.icono,size:14}),t.nombre]}))}),
          champYears.length>0&&h('div',null,h('div',{className:'filter-label',style:{marginTop:8}},'Filtrar por año'),h('div',{className:'filter-row'},h('button',{className:`ftab${!champFilterY?' on':''}`,onClick:()=>setChampFilterY(null)},'Todos'),champYears.map(y=>h('button',{key:y,className:`ftab${champFilterY===y?' on':''}`,onClick:()=>setChampFilterY(y)},y)))),
          h('div',{className:'divider'}),
          isVip&&h('button',{className:'bvip',style:{marginBottom:14},onClick:()=>{setChampForm({nombre:'',torneo_id:'',primer_id:'',segundo_id:'',tercer_id:'',primer_pts:0,segundo_pts:0,tercer_pts:0,anio:new Date().getFullYear()});setChampEditId(null);setShowChamp(true);}},
            '+ Registrar Temporada'),
          filteredChamps.length>0&&h(SalonFama,{temporadas:filteredChamps}),
          filteredChamps.length===0?h('div',{className:'empty'},h('div',{className:'empty-ico'},'🏆'),h('p',null,'Sin temporadas para los filtros seleccionados.'))
          :h('div',{className:'champ-grid'},filteredChamps.map(t=>h('div',{key:t.id,className:'champ-card'},
              h('div',{className:'champ-hd'},h('span',{style:{fontSize:18}},h(TorneoIcon,{icono:t.torneos?.icono,size:20})),h('div',null,h('div',{className:'champ-hd-title'},t.nombre),h('div',{style:{fontSize:11,color:'rgba(255,255,255,.7)',fontWeight:600}},`${t.torneos?.nombre||''} ${t.anio?'· '+t.anio:''}`))),
              [{pos:'🥇',u:t.u1,pts:t.primer_pts},{pos:'🥈',u:t.u2,pts:t.segundo_pts},{pos:'🥉',u:t.u3,pts:t.tercer_pts}].filter(r=>r.u?.nombre)
              .map((r,i)=>h('div',{key:i,className:'champ-row'},h('span',{className:'champ-pos'},r.pos),h('span',{className:'champ-name'},displayName(r.u)),h('span',{className:'champ-pts'},`${r.pts} pts`))),
              isVip&&h('div',{style:{display:'flex',gap:6,marginTop:10}},
                h('button',{className:'bedl',style:{fontSize:11,padding:'5px 10px'},onClick:()=>{setChampForm({nombre:t.nombre,torneo_id:t.torneo_id||'',primer_id:t.primer_id||'',segundo_id:t.segundo_id||'',tercer_id:t.tercer_id||'',primer_pts:t.primer_pts||0,segundo_pts:t.segundo_pts||0,tercer_pts:t.tercer_pts||0,anio:t.anio||new Date().getFullYear()});setChampEditId(t.id);setShowChamp(true);}},'✏️ Editar'),
                h('button',{className:'bdel',style:{fontSize:11,padding:'5px 10px'},onClick:()=>deleteChampion(t.id,t.nombre)},'🗑️ Eliminar')
              )
            )))
        ),

        // ══ GRUPOS — PRIVADOS ══
        page==='grupos'&&h('div',{className:'pg'},
          h('div',{className:'stitle'},'GRUPOS / PRODES'),
          h('div',{className:'ssub'},'Tus grupos privados de pronósticos'),
          h('div',{className:'grupos-actions'},
            h('button',{className:'bsave',onClick:()=>{setGrupoMode('create');setGrupoForm({nombre:'',descripcion:'',codigo:'',joinNombre:'',joinCodigo:''});setGrupoErr('');setShowGrupoM(true);}},'+ Crear Grupo'),
            h('button',{className:'brnd',onClick:()=>{setGrupoMode('join');setGrupoForm({nombre:'',descripcion:'',codigo:'',joinNombre:'',joinCodigo:''});setGrupoErr('');setJoinCandidatos([]);setShowGrupoM(true);}},
              '🔑 Unirse con Código')
          ),
          misGrupos.length===0?h('div',{className:'empty'},h('div',{className:'empty-ico'},'👥'),h('p',null,'Todavía no pertenecés a ningún grupo.'),h('p',null,'Creá uno nuevo o pedile el código al creador.'))
          :h('div',{className:'mis-grupos-list'},
              misGrupos.map(g=>h('div',{key:g.id,className:'mg-card'},
                h('div',{className:'mg-icon',style:esPro(g)&&g.color?{background:g.color+'22'}:null},h(LogoGrupo,{grupo:g,size:26})),
                h('div',{className:'mg-info'},
                  h('div',{className:'mg-name'},g.nombre),
                  h('div',{className:'mg-tags'},
                    h('span',{className:'mg-role'},g.isAdmin?'👑 Admin':'Miembro'),
                    esPro(g)&&h('span',{className:'pro-bdg'},'⭐ PRO'),
                    g.pedidos>0&&h('span',{className:'pro-bdg mg-pedidos',title:'Pedidos para entrar: aceptalos en Miembros'},`🙋 ${g.pedidos} ${g.pedidos===1?'pedido':'pedidos'}`)),
                  g.isAdmin&&h('div',{className:'mg-code'},'🔑 Código: ',h('b',null,g.codigo))
                ),
                h('div',{className:'mg-actions'},
                  h('button',{className:'bol',onClick:()=>{setChatScope(g.id);setPage('chat');}},
                    '💬 Chat'),
                  h('button',{className:'bol',onClick:()=>abrirInvitar(g)},'🔗 Invitar'),
                  h('button',{className:'bedl',onClick:async()=>{await loadGrupoMembers(g.id);setCurrentGrupo(g);setResetTorneoGrupo('');if(g.isAdmin||isVip){loadLinkPublico(g.id);loadPremiosForm(g.id);}setShowGrupoMembers(true);}},
                    '👤 Miembros'),
                  g.isAdmin&&h('button',{className:'bdel',onClick:()=>deleteGrupo(g.id,g.nombre)},'🗑 Eliminar'),
                  h('button',{className:'bdel',onClick:()=>leaveGrupo(g)},'🚪 Salir')
                )
              ))
            )
        ),

        // ══ REGLAMENTO ══
        page==='reglamento'&&h('div',{className:'pg'},
          h('div',{className:'stitle'},'REGLAMENTO'),h('div',{className:'ssub'},'Reglas y sistema de puntos del prode'),
          isVip&&!regEdit&&h('button',{className:'bedl',style:{marginBottom:12},onClick:()=>{setRegDraft(regTxt);setRegEdit(true);}},'✏ Editar Reglamento'),
          regEdit&&h('div',{style:{marginBottom:14}},h('textarea',{className:'mta',style:{height:280,marginBottom:8},value:regDraft,onChange:e=>setRegDraft(e.target.value)}),h('div',{className:'ab'},h('button',{className:'bsave',onClick:saveReglamento},'💾 Guardar'),h('button',{className:'bol',onClick:()=>setRegEdit(false)},'Cancelar'))),
          !regEdit&&h('div',{className:'reg-body',dangerouslySetInnerHTML:{__html:'<p>'+renderMd(regTxt)+'</p>'}})
        ),

        // ══ CHAT ══
        page==='chat'&&h('div',{className:'pg'},
          h('div',{className:'stitle'},'CHAT'),
          h('div',{className:'ssub'},chatScope?`Chat: ${misGrupos.find(g=>g.id===chatScope)?.nombre||''}`:'🌍 Chat General (todos los usuarios)'),
          chatScope&&h(MarcaGrupo,{grupo:misGrupos.find(g=>g.id===chatScope)}),
          h('div',{className:'filter-label',style:{marginBottom:5}},'Elegí el chat:'),
          // D-043: a la vista el general, 5 grupos, el elegido y los que tienen mensajes sin leer; el resto con "＋ N más".
          h('div',{style:{marginBottom:12}},h(FiltroCorto,{
            primero:{on:!chatScope,onClick:()=>setChatScope(null),contenido:['🌍 General',unreadCounts.general>0&&h('span',{key:'b',className:'chat-badge'},unreadCounts.general)]},
            aLaVista:(it,i)=>i<5||unreadCounts[it.k]>0,
            items:misGrupos.map(g=>({k:g.id,on:chatScope===g.id,onClick:()=>setChatScope(g.id),contenido:[`👥 ${g.nombre}`,unreadCounts[g.id]>0&&h('span',{key:'b',className:'chat-badge'},unreadCounts[g.id])]}))})),
          h('div',{className:'chat-wrap'},
            h('div',{className:'chat-msgs',ref:chatRef},
              chatMsgs.length===0&&h('div',{className:'empty'},h('p',null,'Sin mensajes. ¡Sé el primero!')),
              chatMsgs.map(msg=>{
                const isMe=(!isVip&&msg.usuario_id===user.id)||(isVip&&!msg.usuario_id);
                const uName=!msg.usuario_id?'Admin 👑':displayName(msg.usuarios);
                const quoted=msg.reply_to?chatMsgs.find(m=>String(m.id)===String(msg.reply_to)):null;
                const quotedName=quoted?(!quoted.usuario_id?'Admin 👑':displayName(quoted.usuarios)):null;
                return h('div',{key:msg.id,className:`chat-msg${isMe?' mine':''}`},
                  h('div',{className:'chat-av',style:{background:!msg.usuario_id?'var(--vip)':msg.usuario_id===user.id?'var(--ac)':'var(--lo)'}},
                    !msg.usuario_id?'👑':(uName[0]?.toUpperCase()||'?')
                  ),
                  h('div',{className:'chat-bub'},
                    h('div',{className:`chat-un${msg.usuario_id?' link-jugador':''}`,style:{color:!msg.usuario_id?'var(--vip)':''},onClick:()=>msg.usuario_id&&abrirPerfil(msg.usuario_id)},uName,premiumIds.has(msg.usuario_id)&&h(Insignia,{u:{premium_hasta:'9999-12-31'}})),
                    quoted&&h('div',{className:'chat-quote'},h('div',{className:'chat-quote-name'},quotedName),h('div',{className:'chat-quote-txt'},quoted.texto)),
                    !quoted&&msg.reply_to&&h('div',{className:'chat-quote'},h('div',{className:'chat-quote-txt',style:{fontStyle:'italic'}},'Mensaje original no disponible')),
                    h('div',{className:'chat-txt'},textoConMenciones(msg.texto)),
                    (()=>{
                      const rs=reacciones[msg.id]||[];
                      const nombreDe=id=>chatGente.find(u=>u.id===id)?.nombre||usuariosRef.current.get(id)?.nombre||'?';
                      const usados=EMOJIS.filter(e=>rs.some(r=>r.emoji===e));
                      return usados.length>0&&h('div',{className:'chat-reacs'},usados.map(e=>{
                        const de=rs.filter(r=>r.emoji===e);
                        const mia=de.some(r=>r.usuario_id===user.id);
                        return h('button',{key:e,className:`chat-reac${mia?' mia':''}`,title:de.map(r=>nombreDe(r.usuario_id)).join(', '),onClick:()=>toggleReaccion(msg.id,e)},e,' ',de.length);
                      }));
                    })(),
                    pickerFor===msg.id&&h('div',{className:'chat-picker'},EMOJIS.map(e=>h('button',{key:e,onClick:()=>toggleReaccion(msg.id,e)},e))),
                    h('div',{className:'chat-msg-foot'},
                      h('div',{className:'chat-ts'},fmtTime(msg.created_at)),
                      !user.chat_silenciado&&h('button',{className:'chat-reply-btn',onClick:()=>setPickerFor(pickerFor===msg.id?null:msg.id)},'🙂'),
                      !user.chat_silenciado&&h('button',{className:'chat-reply-btn',onClick:()=>setReplyTo(msg)},'↩ Responder'),
                      (isMe||isVip)&&h('button',{className:'chat-reply-btn',title:'Borrar mensaje',onClick:()=>borrarMensaje(msg)},'🗑'),
                      isVip&&msg.usuario_id&&h('button',{className:'chat-reply-btn',title:silenciados.has(msg.usuario_id)?'Quitar silencio':'Silenciar en el chat',onClick:()=>silenciar(msg.usuario_id,uName,!silenciados.has(msg.usuario_id))},silenciados.has(msg.usuario_id)?'🔊':'🔇')
                    )
                  )
                );
              })
            ),
            replyTo&&h('div',{className:'chat-replying'},
              h('div',{className:'chat-replying-info'},
                h('div',{className:'chat-quote-name'},'Respondiendo a ',!replyTo.usuario_id?'Admin 👑':displayName(replyTo.usuarios)),
                h('div',{className:'chat-quote-txt'},replyTo.texto)
              ),
              h('button',{className:'chat-replying-x',onClick:()=>setReplyTo(null)},'✕')
            ),
            user.chat_silenciado?h('div',{className:'chat-silenciado'},'🔇 Estás silenciado en el chat. Hablá con el Admin.'):null,
            !user.chat_silenciado&&sugerencias.length>0&&h('div',{className:'chat-sugs'},sugerencias.map(u=>h('button',{key:u.id,onMouseDown:e=>e.preventDefault(),onClick:()=>elegirMencion(u.nombre)},'@'+u.nombre))),
            !user.chat_silenciado&&h('div',{className:'chat-inp-row'},
              h('input',{ref:chatInpRef,className:'chat-inp',value:chatTxt,placeholder:isVip?'Escribí como Admin... (@ para mencionar)':'Escribí un mensaje... (@ para mencionar)',maxLength:500,onChange:onChatChange,onKeyDown:e=>{if(e.key==='Enter'&&!e.shiftKey){if(sugerencias.length){e.preventDefault();elegirMencion(sugerencias[0].nombre);}else sendChat();}else if(e.key==='Escape')setSugerencias([]);}}),
              h('button',{className:'chat-send',onClick:sendChat,disabled:chatBusy||!chatTxt.trim()},'Enviar')
            )
          ),
          h('button',{className:'bol',onClick:()=>loadChat()},'🔄 Actualizar')
        ),

        // ══ VIP PANEL ══
        page==='vip'&&isVip&&h('div',{className:'pg'},
          h('div',{className:'stitle',style:{color:'#d9aefb'}},'👑 PANEL ADMIN VIP'),
          h('div',{className:'ssub',style:curT?{display:'flex',alignItems:'center',gap:6}:{}},curT?h(React.Fragment,null,h(TorneoIcon,{icono:curT.icono,size:16}),curT.nombre):'← Seleccioná un torneo del menú lateral'),
          !curT&&h('div',{style:{background:'#f6edfc',border:'1px solid rgba(106,26,154,.3)',borderRadius:10,padding:'18px',textAlign:'center',color:'var(--vip)',fontWeight:700,fontSize:14,marginTop:12}},'👈 Elegí un torneo del menú lateral para comenzar a administrar'),
          curT?.archivo_de&&h('div',{style:{background:'#fff7e6',border:'1px solid #f5c26b',borderRadius:10,padding:'10px 14px',marginBottom:12,fontSize:12,lineHeight:1.5,display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
            h('span',{style:{flex:1,minWidth:200}},h('strong',null,'🗄 Estás editando una temporada archivada. '),'Podés cargar o corregir resultados: la tabla de esa temporada se actualiza, pero el podio que se guardó al renovar no cambia.'),
            h('button',{className:'bedl',onClick:()=>{const v=torneos.find(t=>t.id===curT.archivo_de);if(v){setCurT(v);setCurF(1);}}},'← Volver a la temporada actual')),
          curT&&FechaTabs(),
          curT&&h('div',{className:'ab',style:{marginBottom:14}},
            h('button',{className:'bvip',onClick:()=>{setAddFCount(1);setShowAddF(true);}},'+ Agregar Fechas'),
            h('button',{className:'bdanger',onClick:deleteFecha},`✕ Eliminar ${etiquetaF(curT,curF,true)}`)
          ),
          curT&&!curT.archivo_de&&h('div',{className:'vsec'},
            h('h4',null,'👁 Visibilidad para Usuarios'),
            h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
              h('span',{style:{fontSize:12,color:'var(--tx2)',fontWeight:600}},curT.visible!==false?'✅ Visible para todos los usuarios':'🚫 Oculto para los usuarios (vos igual lo seguís viendo)'),
              h('button',{className:'bedl',onClick:async()=>{const nuevoValor=!(curT.visible!==false);const {error}=await db.from('torneos').update({visible:nuevoValor}).eq('id',curT.id);if(error){showT('❌ '+error.message,'error');return;}setTorneos(prev=>prev.map(t=>t.id===curT.id?{...t,visible:nuevoValor}:t));setCurT(prev=>({...prev,visible:nuevoValor}));showT(nuevoValor?'✓ Torneo visible para todos':'✓ Torneo oculto para los usuarios','success');}},curT.visible!==false?'Ocultar':'Mostrar')
            )
          ),
          curT&&!curT.archivo_de&&archivosDe(curT.clave).length>0&&h('div',{className:'vsec'},
            h('h4',null,'🗄 Temporadas archivadas'),
            h('div',{style:{fontSize:12,color:'var(--tx2)',marginBottom:8}},'Para cargar o corregir resultados de una temporada que ya renovaste.'),
            h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},archivosDe(curT.clave).map(a=>h('button',{key:a.id,className:'bedl',onClick:()=>{setCurT(a);setCurF(1);}},`✏ ${a.temporada||a.nombre}`)))
          ),
          curT&&!curT.archivo_de&&h('div',{className:'vsec'},
            h('h4',null,'🔄 Fin de temporada'),
            h('div',{style:{fontSize:12,color:'var(--tx2)',marginBottom:8,lineHeight:1.5}},'Cuando termina la temporada de este torneo: la tabla vuelve a cero para todos (también en los grupos) y las fechas arrancan de nuevo en la 1. Lo jugado queda guardado y se puede ver en Estadísticas → Temporada.'),
            h('button',{className:'bedl',onClick:abrirRenovar},`Renovar temporada de ${curT.nombre}`)
          ),
          curT&&h('div',{className:'vsec'},
            h('h4',null,'⏰ Horario de Cierre'),
            h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
              h('span',{style:{fontSize:12,color:'var(--tx2)',fontWeight:600}},fechaObj?.deadline?h('span',null,'Actual: ',h('strong',{style:{color:'var(--ac)'}},fmtDate(fechaObj.deadline))):h('span',{style:{color:'var(--tx3)'}},'Sin horario')),
              h('button',{className:'bedl',onClick:()=>{setDlVal(dtLocal(fechaObj?.deadline));setShowDl(true);}},fechaObj?.deadline?'Editar':'Configurar')
            )
          ),
          curT&&fechaObj&&h('div',{className:'vsec'},
            h('h4',null,'🏷 Nombre de la fecha'),
            h('div',{style:{fontSize:12,color:'var(--tx3)',marginBottom:8}},`Opcional, por ejemplo "Octavos" o "Playoffs" (hasta 30 letras). Vacío se llama "${curT.label_fecha||'Fecha'} ${curF}".`),
            h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}},
              h('input',{className:'mi',style:{flex:1,minWidth:140,marginBottom:0},maxLength:30,placeholder:`${curT.label_fecha||'Fecha'} ${curF}`,value:nomFVal,onChange:e=>setNomFVal(e.target.value)}),
              h('button',{className:'bedl',onClick:guardarNombreF,disabled:(nomFVal.trim()||null)===(fechaObj.nombre||null)},'Guardar'))
          ),
          h('div',{className:'vsec'},
            h('h4',null,'📣 Aviso a todos'),
            h('div',{style:{fontSize:12,color:'var(--tx3)',marginBottom:10}},'Le llega al celular a todos los que activaron los avisos.'),
            h('input',{className:'mi',placeholder:'Título (opcional)',maxLength:60,value:avisoTit,onChange:e=>setAvisoTit(e.target.value)}),
            h('textarea',{className:'mi',placeholder:'Mensaje',maxLength:200,rows:3,value:avisoTxt,onChange:e=>setAvisoTxt(e.target.value)}),
            h('button',{className:'bvip',onClick:enviarAvisoVip},'📣 Mandar aviso')
          ),
          curT&&h('div',{className:'vsec'},
            h('h4',null,'🎲 Renovar Randoms'),
            h('div',{style:{fontSize:12,color:'var(--tx3)',marginBottom:10}},'Le devuelve a cada usuario elegido sus 3 randoms disponibles para este torneo en la tabla general (las tablas de cada grupo las maneja su admin). Si no elegís a nadie de la lista, se renuevan para TODOS los usuarios.'),
            h('div',{style:{display:'flex',gap:8,marginBottom:8,flexWrap:'wrap'}},
              h('button',{className:'bol',style:{fontSize:11},onClick:()=>setResetSelUsers(adminUsers.map(u=>u.id))},'Seleccionar todos'),
              h('button',{className:'bol',style:{fontSize:11},onClick:()=>setResetSelUsers([])},'Deseleccionar todos')
            ),
            h('div',{className:'reset-user-list'},
              adminUsers.map(u=>h('label',{key:u.id,className:'reset-user-row'},
                h('input',{type:'checkbox',checked:resetSelUsers.includes(u.id),onChange:e=>setResetSelUsers(prev=>e.target.checked?[...prev,u.id]:prev.filter(id=>id!==u.id))}),
                h('span',null,u.nombre)
              ))
            ),
            h('div',{className:'ab',style:{marginTop:10}},
              h('button',{className:'bvip',onClick:()=>resetRandomsVip(false)},`🎲 Renovar en ${curT.nombre}`),
              h('button',{className:'bdanger',onClick:()=>resetRandomsVip(true)},'🎲 Renovar en TODOS los torneos')
            )
          ),
          curT&&h('div',{className:'vsec'},
            h('h4',null,'📋 Partidos de esta Fecha'),
            h('div',{style:{background:'var(--sf2)',border:'1px solid var(--bd)',borderRadius:9,padding:'12px',marginBottom:11}},
              h('div',{style:{fontSize:12,color:'var(--tx2)',marginBottom:7,fontWeight:700}},`🤖 ${hasApi?fuenteDe(curT.clave):'Partidos automáticos'} ${hasApi?'✅':'— torneo manual'}`),
              hasApi&&h('div',null,
                h('div',{style:{display:'flex',gap:7,marginBottom:7,flexWrap:'wrap'}},
                  h('div',{style:{flex:'0 0 85px'}},h('label',{className:'mlbl'},'Temporada'),h('input',{className:'mi',style:{marginBottom:0},placeholder:curT?temporadaActual(curT.clave):'',value:apiSeason,onChange:e=>setApiSeason(e.target.value)})),
                  h('div',{style:{flex:1,minWidth:140}},h('label',{className:'mlbl'},'Ronda'),h('input',{className:'mi',style:{marginBottom:0},placeholder:ROUND_HINTS[curT?.clave]||'',value:apiRound,onChange:e=>setApiRound(e.target.value)}))
                ),
                apiSt&&h('div',{className:`api-st ${apiSt}`},h('div',{className:`api-dot ${apiSt}`}),apiSt==='loading'?'Buscando...':apiSt==='ok'?'Listo ✓'+(apiMsg?' · '+apiMsg:''):apiMsg),
                h('button',{className:'bvip',onClick:fetchApiPartidos,disabled:apiSt==='loading'},apiSt==='loading'?h('span',null,h('span',{className:'spin'}),'...'):'🤖 Traer Partidos')
              )
            ),
            h('div',{style:{background:'var(--sf2)',border:'1px solid var(--bd)',borderRadius:9,padding:'12px',marginBottom:11}},
              h('div',{style:{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}},
                h('div',{style:{fontSize:12,color:'var(--tx2)',fontWeight:700,flex:1}},'🩺 Fuentes de partidos'),
                h('button',{className:'bvip',disabled:fuentesSt==='cargando',onClick:async()=>{setFuentesSt('cargando');setFuentesSt(await estadoFuentes());}},fuentesSt==='cargando'?'Revisando...':'Revisar')
              ),
              fuentesSt&&fuentesSt!=='cargando'&&(fuentesSt.error
                ?h('div',{style:{fontSize:12,color:'#ef4444',fontWeight:600,marginTop:7}},'❌ '+fuentesSt.error)
                :h('div',{style:{marginTop:7}},fuentesSt.fuentes.map(f=>h('div',{key:f.nombre,style:{fontSize:12,fontWeight:600,color:f.ok?'var(--tx2)':'#ef4444',marginBottom:3}},`${f.ok?'✅':'❌'} ${f.nombre}: ${f.detalle}`)),
                  h('div',{style:{fontSize:11,color:'var(--tx3)',marginTop:4}},'Se revisa sola una vez por día: si algo falla, te llega un mail de GitHub.')))
            ),
            partidos.length===0?h('div',{style:{color:'var(--tx3)',fontSize:12,fontWeight:600}},'Sin partidos.')
            :partidos.map(p=>h('div',{key:p.id,className:'pvr'},
                h('div',{className:'eqs',style:{flex:1}},h(ShieldImg,{nombre:p.equipo_local,size:22}),h('span',{className:'eql'},p.equipo_local),h('span',{className:'vs'},'vs'),h('span',{className:'eqv'},p.equipo_visitante),h(ShieldImg,{nombre:p.equipo_visitante,size:22}),h('span',{style:{display:'block',width:'100%',fontSize:11,color:'var(--tx3)',fontWeight:600,marginTop:2}},p.horario||p.postergado?textoHorario(p):'⚠ Sin horario')),
                p.goles_local==null&&h('button',{className:'bedl',title:p.postergado?'Cambiar el día nuevo':'Postergar',onClick:()=>setPosterga({p,horario:p.postergado?dtLocal(p.horario):'',cargando:false})},'📅'),
                h('button',{className:'bedl',onClick:()=>{setEditP({id:p.id,local:p.equipo_local,visitante:p.equipo_visitante,horario:dtLocal(p.horario)});setPmErr('');setShowPM(true);}},'✏'),
                h('button',{className:'bdel',onClick:()=>deletePartido(p.id)},'✕')
              )),
            h('button',{className:'bvip',style:{marginTop:10},onClick:()=>{setEditP({local:'',visitante:'',horario:''});setPmErr('');setShowPM(true);}},'+ Agregar Manualmente'),
            partidos.length>0&&h('button',{className:'bvip',style:{marginTop:10,marginLeft:8},onClick:()=>setShowFix(true)},'🖼️ Imagen del fixture')
          ),
          curT&&h('div',{className:'vsec'},
            h('h4',null,'⚽ Resultados Reales'),
            partidos.length===0?h('div',{style:{color:'var(--tx3)',fontSize:12,fontWeight:600}},'Sin partidos.')
            :h('div',null,
                h('div',{className:'ptbl'},
                  h('div',{className:'ptblh real'},h('span',{style:{textAlign:'left'}},'Partido'),h('span',null,'Real')),
                  partidos.map(p=>h('div',{key:p.id,className:'prow real'},
                    h('div',{className:'eqs'},h(ShieldImg,{nombre:p.equipo_local,size:20}),h('span',{className:'eql'},p.equipo_local),h('span',{className:'vs'},'vs'),h('span',{className:'eqv'},p.equipo_visitante),h(ShieldImg,{nombre:p.equipo_visitante,size:20})),
                    h('div',{className:'cc'},
                      h('input',{className:'ri',type:'number',min:0,max:30,placeholder:'0',value:realInp[p.id+'_l']??(p.goles_local!=null?p.goles_local:''),onChange:e=>setRealInp(prev=>({...prev,[p.id+'_l']:e.target.value}))}),
                      h('span',{className:'sp',style:{color:'var(--vip)'}},'-'),
                      h('input',{className:'ri',type:'number',min:0,max:30,placeholder:'0',value:realInp[p.id+'_v']??(p.goles_visitante!=null?p.goles_visitante:''),onChange:e=>setRealInp(prev=>({...prev,[p.id+'_v']:e.target.value}))})
                    )
                  ))
                ),
                h('button',{className:'bvip',style:{marginTop:10},onClick:saveReal},'💾 Guardar Resultados')
              )
          )
        ),

        // ══ ADMIN USUARIOS ══
        page==='admin_users'&&isVip&&h('div',{className:'pg'},
          h('div',{className:'stitle',style:{color:'#d9aefb'}},'👤 PARTICIPANTES'),
          h('div',{className:'ssub'},'Todos los usuarios registrados'),
          adminUsers.length===0?h('div',{className:'empty'},h('p',null,'Sin usuarios.'))
          :h('div',{className:'admin-tbl'},
              h('table',null,
                h('thead',null,h('tr',null,h('th',null,'Usuario'),h('th',null,'Nombre'),h('th',null,'Email'),h('th',null,'Equipo'),h('th',null,'Chat'))),
                h('tbody',null,adminUsers.map(u=>h('tr',{key:u.id},
                  h('td',null,h('div',{style:{display:'flex',alignItems:'center',gap:7}},h(Avatar,{nombre:u.nombre,nreal:u.nombre_real,equipo:u.equipo_favorito,size:24}),h('span',{style:{fontWeight:700,color:'var(--tx)'}},u.nombre))),
                  h('td',null,h('span',{style:{color:'var(--tx)',fontWeight:600}},u.nombre_real||h('span',{style:{color:'var(--tx3)'}},'-'))),
                  h('td',null,h('span',{style:{color:'var(--lo)',fontWeight:600}},u.email||h('span',{style:{color:'var(--tx3)'}},'-'))),
                  h('td',null,teamLabel(EQUIPOS_ARG.find(e=>e.k===u.equipo_favorito)?.n)||h('span',{style:{color:'var(--tx3)'}},'-')),
                  h('td',null,u.id===user.id?h('span',{style:{color:'var(--tx3)'}},'-'):h('button',{className:silenciados.has(u.id)?'bvip':'bol',style:{fontSize:11,padding:'4px 10px',whiteSpace:'nowrap'},onClick:()=>silenciar(u.id,u.nombre,!silenciados.has(u.id))},silenciados.has(u.id)?'🔊 Quitar silencio':'🔇 Silenciar'))
                )))
              )
            )
        ),

        // ══ ADMIN: VER GRUPOS ══
        page==='numeros'&&isVip&&h(Numeros,null),
        page==='sponsors'&&isVip&&h(SponsorsPanel,{torneos,showT}),
        page==='pagos'&&isVip&&h('div',{className:'pg'},h('div',{className:'stitle'},'PAGOS'),h('div',{className:'ssub'},'Cobros con Mercado Pago: interruptor, precios y pagos'),h(PagosVip,{showT})),
        page==='premium'&&h('div',{className:'pg'},h('div',{className:'stitle'},'PREMIUM'),h('div',{className:'ssub'},'Más para los que viven el prode'),h(PremiumPage,{user,torneos,ajustes,showT,cargarUsuarios})),
        page==='admin_grupos'&&isVip&&h('div',{className:'pg'},
          h('div',{className:'stitle',style:{color:'#d9aefb'}},'👥 GRUPOS'),
          h('div',{className:'ssub'},'Todos los grupos creados en la página'),
          adminGrupos.length===0?h('div',{className:'empty'},h('p',null,'Sin grupos creados todavía.'))
          :h('div',{className:'admin-tbl'},
              h('table',null,
                h('thead',null,h('tr',null,h('th',null,'Nombre'),h('th',null,'Código'),h('th',null,'Creado por'),h('th',null,'Miembros'),h('th',null,'Descripción'),h('th',null,'Plan'),h('th',null,''))),
                h('tbody',null,adminGrupos.map(g=>h('tr',{key:g.id},
                  h('td',null,h('span',{style:{fontWeight:700,color:'var(--tx)'}},g.nombre)),
                  h('td',null,h('span',{style:{fontFamily:"'Bebas Neue'",fontSize:15,letterSpacing:1,color:'var(--ac)'}},g.codigo)),
                  h('td',null,h('span',{style:{color:'var(--tx2)',fontWeight:600}},g.creatorName)),
                  h('td',null,h('span',{style:{color:'var(--tx2)'}},g.memberCount)),
                  h('td',null,h('span',{style:{color:'var(--tx3)',fontSize:11}},g.descripcion||'-')),
                  h('td',null,h(PlanVip,{key:g.id+(g.pro_hasta||'')+g.plan,grupo:g,showT,onCambio:loadAdminGrupos})),
                  h('td',null,h('button',{className:'bdel',style:{padding:'4px 10px',fontSize:11},onClick:()=>deleteGrupo(g.id,g.nombre)},'🗑 Eliminar'))
                )))
              )
            )
        )
      )
    ),

    // ════ MODALES ════

    showFix&&curT&&h(FixtureImagen,{torneo:curT,numero:curF,nombreFecha:fechaObj?.nombre,partidos,onClose:()=>setShowFix(false)}),
    showDl&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl')setShowDl(false);}},
      h('div',{className:'mdl vip-mdl'},h('h3',{style:{color:'var(--vip)'}},`⏰ Cierre — ${etiquetaF(curT,curF)}`),h('label',{className:'mlbl'},'Fecha y hora del primer partido'),h('input',{type:'datetime-local',className:'mi',value:dlVal,onChange:e=>setDlVal(e.target.value)}),h('div',{className:'mda'},fechaObj?.deadline&&h('button',{className:'btn-c',onClick:quitarDeadline},'Quitar cierre'),h('button',{className:'btn-c',onClick:()=>setShowDl(false)},'Cancelar'),h('button',{className:'btn-v',onClick:saveDeadline},'Guardar')))
    ),

    posterga&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl')setPosterga(null);}},
      h('div',{className:'mdl vip-mdl'},
        h('h3',{style:{color:'var(--vip)'}},posterga.p.postergado?'📅 Cambiar el día nuevo':'📅 Postergar partido'),
        h('div',{style:{fontWeight:700,marginBottom:10}},`${posterga.p.equipo_local} vs ${posterga.p.equipo_visitante}`),
        h('label',{className:'mlbl'},'Día y horario nuevos (si ya se saben)'),
        h('input',{type:'datetime-local',className:'mi',value:posterga.horario,onChange:e=>{const v=e.target.value;setPosterga(x=>({...x,horario:v}));}}),
        h('div',{style:{fontSize:12,color:'var(--tx3)',lineHeight:1.5,marginBottom:10}},'El resto de la fecha sigue igual. Este partido se puede cargar o cambiar hasta que empiece, y lo que cada uno ya había puesto queda. Si a alguien se lo completó un random, ese random se saca. Si todavía no sabés el día, dejalo vacío y cargalo después con el mismo botón.'),
        h('div',{className:'mda'},
          h('button',{className:'btn-c',onClick:()=>setPosterga(null)},'Cancelar'),
          posterga.p.postergado&&h('button',{className:'bol',disabled:posterga.cargando,onClick:quitarPostergacion},'Quitar postergación'),
          h('button',{className:'btn-v',disabled:posterga.cargando,onClick:guardarPostergado},posterga.cargando?h('span',{className:'spin'}):'Guardar')))
    ),
    salirG&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl')setSalirG(null);}},
      h('div',{className:'mdl'},
        h('h3',null,`🚪 Salir de "${salirG.grupo.nombre}"`),
        salirG.gente.length===0
          ?h('div',{style:{fontSize:13,lineHeight:1.5,marginBottom:10}},'No hay nadie más en el grupo para dejar como admin. Si no lo querés más, eliminalo.')
          :h('div',null,
            h('label',{className:'mlbl'},'¿Quién queda como admin?'),
            h('select',{className:'mse',value:salirG.nuevo,onChange:e=>{const v=e.target.value;setSalirG(x=>({...x,nuevo:v}));}},
              h('option',{value:''},'-- Elegí a un participante --'),
              salirG.gente.map(m=>h('option',{key:m.usuario_id,value:m.usuario_id},m.usuarios?.nombre_real?`${m.usuarios.nombre_real} (${m.usuarios.nombre})`:m.usuarios?.nombre||'Sin nombre'))),
            h('div',{style:{fontSize:12,color:'var(--tx3)',lineHeight:1.5,margin:'8px 0 10px'}},'Esa persona pasa a manejar el grupo. Si después querés volver, tenés que sumarte de nuevo con el código.')),
        h('div',{className:'mda'},
          h('button',{className:'btn-c',onClick:()=>setSalirG(null)},'Cancelar'),
          salirG.gente.length>0&&h('button',{className:'btn-g',disabled:!salirG.nuevo||salirG.cargando,onClick:()=>confirmarSalida(salirG.grupo,salirG.nuevo)},salirG.cargando?h('span',{className:'spin'}):'Dejar el grupo')))
    ),
    showPM&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl')setShowPM(false);}},
      h('div',{className:'mdl vip-mdl'},h('h3',{style:{color:'var(--vip)'}},editP?.id?'✏ Editar Partido':'➕ Nuevo Partido'),pmErr&&h('div',{className:'mdl-err'},pmErr),h('label',{className:'mlbl'},'Equipo Local'),h('input',{type:'text',className:'mi',placeholder:'Ej: River Plate',value:editP?.local||'',onChange:e=>{setEditP(p=>({...p,local:e.target.value}));setPmErr('');}}),h('label',{className:'mlbl'},'Equipo Visitante'),h('input',{type:'text',className:'mi',placeholder:'Ej: Boca Juniors',value:editP?.visitante||'',onChange:e=>{setEditP(p=>({...p,visitante:e.target.value}));setPmErr('');},onKeyDown:e=>e.key==='Enter'&&!pmSaving&&savePartido()}),h('label',{className:'mlbl'},'Fecha y horario del partido (opcional)'),h('input',{type:'datetime-local',className:'mi',value:editP?.horario||'',onChange:e=>{setEditP(p=>({...p,horario:e.target.value}));setPmErr('');}}),h('div',{style:{fontSize:11,color:'var(--tx3)',marginBottom:8}},'Los partidos se ordenan solos según este horario, del más próximo al más lejano. Si lo dejás vacío, ese partido queda al final de la lista.'),h('div',{className:'mda'},h('button',{className:'btn-c',onClick:()=>setShowPM(false)},'Cancelar'),h('button',{className:'btn-v',onClick:savePartido,disabled:pmSaving},pmSaving?h('span',{className:'spin'}):'Guardar')))
    ),

    showAddF&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl')setShowAddF(false);}},
      h('div',{className:'mdl vip-mdl'},h('h3',{style:{color:'var(--vip)'}},'➕ Agregar Fechas'),h('div',{style:{fontSize:12,color:'var(--tx3)',marginBottom:12}},`${curT?.nombre} tiene ${curT?.total_fechas} fechas actualmente.`),h('label',{className:'mlbl'},'¿Cuántas fechas agregar?'),h('input',{type:'number',className:'mi',min:1,max:50,value:addFCount,onChange:e=>setAddFCount(+e.target.value),onKeyDown:e=>e.key==='Enter'&&addFechas()}),h('div',{className:'mda'},h('button',{className:'btn-c',onClick:()=>setShowAddF(false)},'Cancelar'),h('button',{className:'btn-v',onClick:addFechas},`Agregar ${addFCount} fecha${addFCount!==1?'s':''}`)))
    ),

    renov&&curT&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl'&&!renov.cargando)setRenov(null);}},
      h('div',{className:'mdl vip-mdl'},
        h('h3',{style:{color:'var(--vip)'}},`🔄 Renovar ${curT.nombre}`),
        h('div',{style:{fontSize:12,color:'var(--tx2)',marginBottom:10,lineHeight:1.5}},
          `La tabla de ${curT.nombre} vuelve a cero para todos, también en los grupos. Las ${renov.fechas??'…'} fechas jugadas, con sus partidos y pronósticos, pasan a la temporada que pongas acá abajo, y cualquiera la puede seguir viendo en Estadísticas. Desde la página no se puede deshacer.`),
        renov.abiertas>0&&h('div',{className:'mdl-err'},`⚠ Hay ${renov.abiertas} fecha${renov.abiertas!==1?'s':''} sin cerrar: también pasa${renov.abiertas!==1?'n':''} a la temporada vieja. Si es de la temporada nueva, borrala antes de renovar.`),
        h('label',{className:'mlbl'},'Nombre de la temporada que termina'),
        h('input',{type:'text',className:'mi',value:renov.temporada,maxLength:30,placeholder:'Ej: 2026',onChange:e=>setRenov(r=>({...r,temporada:e.target.value}))}),
        h('div',{style:{fontSize:11,color:'var(--tx3)',margin:'-4px 0 10px'}},`Va a quedar como "${curT.nombre} ${renov.temporada.trim()||'…'}".`),
        h('label',{style:{display:'flex',alignItems:'center',gap:8,fontSize:13,fontWeight:600,margin:'6px 0 8px'}},
          h('input',{type:'checkbox',checked:renov.guardar,onChange:e=>setRenov(r=>({...r,guardar:e.target.checked}))}),'Guardar el podio en el Salón de la fama'),
        renov.guardar&&(renov.tabla===null?h('div',{style:{fontSize:12,color:'var(--tx3)'}},'Cargando la tabla...')
          :renov.tabla.length===0?h('div',{style:{fontSize:12,color:'var(--tx3)'}},'Nadie sumó puntos en este torneo: no hay podio para guardar.')
          :h('div',null,
            h('div',{style:{fontSize:11,color:'var(--tx3)',marginBottom:6}},'Propuesto con la tabla final. Si hay empate, elegí vos. El podio de cada grupo se calcula solo (desempatan los resultados exactos).'),
            ['🥇 1°','🥈 2°','🥉 3°'].map((pos,i)=>h('div',{key:i},h('label',{className:'mlbl'},pos),
              h('select',{className:'mse',value:renov.podio[i],onChange:e=>{const v=e.target.value;setRenov(r=>{const p=[...r.podio];p[i]=v;return {...r,podio:p};});}},
                h('option',{value:''},'— Nadie —'),
                renov.tabla.map(f=>h('option',{key:f.usuario_id,value:f.usuario_id},`${f.nombre} · ${f.pts} pts`))))))),
        h('label',{className:'mlbl',style:{marginTop:10}},'Para confirmar, escribí RENOVAR'),
        h('input',{type:'text',className:'mi',value:renov.confirma,onChange:e=>setRenov(r=>({...r,confirma:e.target.value}))}),
        h('div',{className:'mda'},
          h('button',{className:'btn-c',disabled:renov.cargando,onClick:()=>setRenov(null)},'Cancelar'),
          h('button',{className:'btn-v',disabled:renov.cargando||renov.confirma.trim().toUpperCase()!=='RENOVAR',onClick:confirmarRenovar},renov.cargando?'Renovando...':'Renovar temporada'))
      )
    ),

    showChamp&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl'){setShowChamp(false);setChampEditId(null);}}},
      h('div',{className:'mdl vip-mdl'},
        h('h3',{style:{color:'var(--vip)'}},champEditId?'✏️ Editar Temporada':'🏆 Registrar Temporada'),
        h('label',{className:'mlbl'},'Nombre'),h('input',{type:'text',className:'mi',placeholder:'Ej: Apertura 2025',value:champForm.nombre,onChange:e=>setChampForm(p=>({...p,nombre:e.target.value}))}),
        h('label',{className:'mlbl'},'Año'),h('input',{type:'number',className:'mi',value:champForm.anio,onChange:e=>setChampForm(p=>({...p,anio:+e.target.value}))}),
        h('label',{className:'mlbl'},'Torneo'),h('select',{className:'mse',value:champForm.torneo_id,onChange:e=>setChampForm(p=>({...p,torneo_id:e.target.value}))},h('option',{value:''},'-- Seleccioná --'),torneos.map(t=>h('option',{key:t.id,value:t.id},t.icono&&t.icono.startsWith('http')?t.nombre:`${t.icono} ${t.nombre}`))),
        ['1°','2°','3°'].map((pos,idx)=>{const[ik,pk]=[['primer_id','primer_pts'],['segundo_id','segundo_pts'],['tercer_id','tercer_pts']][idx];return h('div',{key:idx},h('label',{className:'mlbl'},`${pos} Puesto`),h('select',{className:'mse',value:champForm[ik],onChange:e=>setChampForm(p=>({...p,[ik]:e.target.value}))},h('option',{value:''},'-- Jugador --'),champUsers.map(u=>h('option',{key:u.id,value:u.id},displayName(u)))),h('input',{type:'number',className:'mi',placeholder:'Puntos',value:champForm[pk],onChange:e=>setChampForm(p=>({...p,[pk]:+e.target.value}))}));}),
        h('div',{className:'mda'},h('button',{className:'btn-c',onClick:()=>{setShowChamp(false);setChampEditId(null);}},'Cancelar'),h('button',{className:'btn-v',onClick:saveChampion},champEditId?'Guardar Cambios':'Guardar'))
      )
    ),

    // Link de invitación (D-044): el que abrió un link
    invitacion&&h('div',{className:'ovl'},
      h('div',{className:'mdl'},
        h('h3',null,'👥 Te invitaron a un grupo'),
        h('div',{style:{fontSize:16,fontWeight:700,margin:'6px 0'}},invitacion.nombre),
        invitacion.descripcion&&h('div',{style:{fontSize:12,color:'var(--tx2)',marginBottom:8}},invitacion.descripcion),
        invitacion.ya_miembro?h('div',{style:{fontSize:13,margin:'8px 0'}},'Ya sos miembro de este grupo.')
          :h('div',{style:{fontSize:12,color:'var(--tx3)',margin:'8px 0'}},'Vas a ver su tabla, su chat y competir con sus miembros.'),
        h('div',{className:'mda'},
          invitacion.ya_miembro?h('button',{className:'btn-g',onClick:()=>{olvidarInvitacion();setPage('grupos');}},'Listo')
          :[h('button',{key:'n',className:'btn-c',onClick:olvidarInvitacion},'Ahora no'),h('button',{key:'s',className:'btn-g',onClick:aceptarInvitacion},'Sumarme')])
      )
    ),
    // Link de invitación (D-044): compartir el de un grupo (cualquier miembro)
    linkInv&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl')setLinkInv(null);}},
      h('div',{className:'mdl'},
        h('h3',null,'🔗 Invitar a ',linkInv.grupo.nombre),
        h('div',{style:{fontSize:12,color:'var(--tx2)',marginBottom:8,lineHeight:1.5}},'Mandale este link a quien quieras, por WhatsApp, mail o donde sea. Al abrirlo entra a Señal de Gol (o se crea la cuenta) y se suma al grupo'+(linkInv.grupo.aprobar_entradas&&esPro(linkInv.grupo)?', cuando el admin lo acepte.':'.')),
        h('input',{type:'text',className:'mi',readOnly:true,value:linkInv.url,onFocus:e=>e.target.select()}),
        h('div',{className:'ab',style:{marginTop:8}},
          h('button',{className:'bsave',onClick:copiarInvitacion},'📋 Copiar'),
          h('button',{className:'brnd',onClick:compartirInvitacion},'📤 Compartir')),
        (linkInv.grupo.isAdmin||isVip)&&h('div',{style:{fontSize:11,color:'var(--tx3)',marginTop:10}},
          '¿Se pasó a quien no tenía que tenerlo? Cambialo y el viejo deja de andar.',
          h('div',{style:{marginTop:6}},h('button',{className:'bol',style:{padding:'4px 10px',fontSize:11},onClick:cambiarInvitacion},'🔄 Cambiar el link'))),
        h('div',{className:'mda'},h('button',{className:'btn-g',onClick:()=>setLinkInv(null)},'Listo'))
      )
    ),

    // Modal: Crear / Unirse a grupo
    showGrupoM&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl'){setShowGrupoM(false);setGrupoErr('');}}},
      h('div',{className:'mdl'},
        grupoMode==='create'&&h('div',null,
          h('h3',null,'👥 Crear Grupo / Prode'),
          grupoErr&&h('div',{className:'mdl-err'},grupoErr),
          h('label',{className:'mlbl'},'Nombre del grupo'),
          h('input',{type:'text',className:'mi',placeholder:'Ej: Los Cracks de la Oficina',maxLength:50,value:grupoForm.nombre,onChange:e=>{setGrupoForm(p=>({...p,nombre:e.target.value}));setGrupoErr('');}}),
          h('label',{className:'mlbl'},'Descripción (opcional)'),
          h('input',{type:'text',className:'mi',placeholder:'Descripción breve',maxLength:200,value:grupoForm.descripcion,onChange:e=>setGrupoForm(p=>({...p,descripcion:e.target.value}))}),
          h('label',{className:'mlbl'},'Código de acceso (mínimo 4 caracteres, lo elegís vos)'),
          h('input',{type:'text',className:'mi',placeholder:'Ej: CRACKS25',value:grupoForm.codigo,maxLength:12,style:{textTransform:'uppercase',letterSpacing:2,fontFamily:"'Bebas Neue'",fontSize:18},onChange:e=>{setGrupoForm(p=>({...p,codigo:e.target.value.toUpperCase()}));setGrupoErr('');}}),
          h('div',{style:{fontSize:11,color:'var(--tx3)',marginBottom:10}},'💡 Solo vos y los que invites sabrán este código.'),
          h('div',{className:'mda'},h('button',{className:'btn-c',onClick:()=>{setShowGrupoM(false);setGrupoErr('');}},'Cancelar'),h('button',{className:'btn-g',onClick:createGrupo},'Crear Grupo'))
        ),
        grupoMode==='join'&&h('div',null,
          h('h3',null,'🔑 Unirse a un Grupo'),
          grupoErr&&h('div',{className:'mdl-err'},grupoErr),
          joinCandidatos.length===0?h(React.Fragment,null,
            h('div',{style:{fontSize:12,color:'var(--tx3)',marginBottom:12}},'Pedile al creador del grupo el nombre exacto y el código de acceso.'),
            h('label',{className:'mlbl'},'Nombre del grupo (exacto)'),
            h('input',{type:'text',className:'mi',placeholder:'Nombre exacto del grupo',value:grupoForm.joinNombre,onChange:e=>{setGrupoForm(p=>({...p,joinNombre:e.target.value}));setGrupoErr('');}}),
            h('label',{className:'mlbl'},'Código de acceso'),
            h('input',{type:'text',className:'mi',placeholder:'Código del creador',value:grupoForm.joinCodigo,maxLength:12,style:{textTransform:'uppercase',letterSpacing:2,fontFamily:"'Bebas Neue'",fontSize:18},onChange:e=>{setGrupoForm(p=>({...p,joinCodigo:e.target.value.toUpperCase()}));setGrupoErr('');},onKeyDown:e=>e.key==='Enter'&&joinGrupo()}),
            h('div',{className:'mda'},h('button',{className:'btn-c',onClick:()=>{setShowGrupoM(false);setGrupoErr('');}},'Cancelar'),h('button',{className:'btn-g',onClick:()=>joinGrupo()},'Unirse'))
          ):h(React.Fragment,null,
            h('div',{style:{fontSize:12,color:'var(--tx3)',marginBottom:12}},'Encontramos ',h('b',null,joinCandidatos.length),' grupos con ese mismo nombre y código. Elegí el que corresponde según quién lo creó:'),
            h('div',{style:{display:'flex',flexDirection:'column',gap:8,marginBottom:12}},
              joinCandidatos.map((g,i)=>h('div',{key:g.id,className:'team-btn',style:{textAlign:'left',cursor:'pointer'},onClick:()=>joinGrupo(g.id)},
                h('div',{style:{fontWeight:700,fontSize:13}},`Opción ${i+1}`),
                h('div',{style:{fontSize:11,color:'var(--tx3)'}},`👤 Creado por: ${g.creatorName}`,g.descripcion&&` — ${g.descripcion}`)
              ))
            ),
            h('div',{className:'mda'},h('button',{className:'btn-c',onClick:()=>{setJoinCandidatos([]);setGrupoErr('');}},'← Volver'))
          )
        )
      )
    ),

    // Modal: Miembros del grupo (para el creador)
    showGrupoMembers&&currentGrupo&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl')setShowGrupoMembers(false);}},
      h('div',{className:'mdl'},
        h('h3',null,`👥 Miembros de "${currentGrupo.nombre}"`),
        h('div',{style:{fontSize:11,color:'var(--tx3)',marginBottom:12}},`${grupoMiembros.length} miembro${grupoMiembros.length!==1?'s':''} en este grupo`),
        h('div',{className:'mg-members-modal'},
          grupoMiembros.map(m=>{
            const mName=displayName(m.usuarios);
            const isCreator=m.usuario_id===currentGrupo.creador_id;
            const isMe=m.usuario_id===user.id;
            return h('div',{key:m.usuario_id,className:'mg-member-row'},
              h('div',{style:{flex:1}},
                h('span',{style:{fontWeight:700,color:'var(--tx)'}},mName),
                isCreator&&h('span',{style:{fontSize:10,color:'var(--vip)',marginLeft:6,fontWeight:700}},' 👑 Admin'),
                isMe&&h('span',{style:{fontSize:10,color:'var(--ac)',marginLeft:6}},' (vos)')
              ),
              currentGrupo.isAdmin&&!isCreator&&!isMe&&h('button',{className:'bdel',onClick:()=>kickMember(currentGrupo.id,m.usuario_id,mName)},'Eliminar')
            );
          })
        ),
        (currentGrupo.isAdmin||isVip)&&h('div',{className:'vsec',style:{marginTop:14}},
          h('h4',null,'🌐 Tabla pública'),
          h('div',{style:{fontSize:11,color:'var(--tx3)',marginBottom:8}},'Un link para compartir la tabla de posiciones del grupo con quien quieras, sin que tenga que entrar a la página. Muestra los apodos, no los nombres reales.'),
          linkPublico===undefined?h('div',{style:{fontSize:12,color:'var(--tx3)'}},'Cargando...')
          :linkPublico===null?h('button',{className:'bvip',onClick:activarLinkPublico},'🌐 Activar tabla pública')
          :h('div',null,
            h('div',{style:{fontSize:11,wordBreak:'break-all',background:'var(--sf2)',border:'1px solid var(--bd)',borderRadius:8,padding:'6px 8px',marginBottom:8}},urlPublica(linkPublico)),
            h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},
              h('button',{className:'bvip',onClick:compartirLinkPublico},'📤 Compartir'),
              h('a',{className:'bol',href:urlPublica(linkPublico),target:'_blank',rel:'noopener',style:{textDecoration:'none',fontSize:12,padding:'6px 10px'}},'👀 Ver'),
              h('button',{className:'bol',onClick:()=>quitarLinkPublico(true)},'🔄 Cambiar link'),
              h('button',{className:'bdel',onClick:()=>quitarLinkPublico(false)},'Desactivar')))
        ),
        (currentGrupo.isAdmin||isVip)&&h('div',{className:'vsec',style:{marginTop:14}},
          h('h4',null,'🏆 Premios del grupo'),
          h('div',{style:{fontSize:11,color:'var(--tx3)',marginBottom:8}},'Lo que acordaron entre ustedes ("1° se lleva el asado"). Lo ven los miembros en Estadísticas.'),
          h('div',{className:'premios-aviso',style:{marginTop:0,marginBottom:8,fontSize:11,color:'#f5b301'}},'⚠ No se aceptan premios en dinero: sin montos, cifras ni símbolos de moneda ($, €, US$). Señal de Gol no cobra ni maneja dinero.'),
          premiosForm===null?h('div',{style:{fontSize:12,color:'var(--tx3)'}},'Cargando...')
          :h('div',null,
            premiosForm.premios.map((p,i)=>h('input',{key:i,className:'mi',style:{marginBottom:6},maxLength:80,placeholder:`${i+1}° puesto${i===0?' (ej: se lleva el asado)':' (opcional)'}`,value:p,onChange:e=>{const v=e.target.value;setPremiosForm(f=>({...f,premios:f.premios.map((x,j)=>j===i?v:x)}));}})),
            h('input',{className:'mi',style:{marginBottom:8},maxLength:200,placeholder:'Nota (opcional): ej. el último paga las facturas',value:premiosForm.nota,onChange:e=>{const v=e.target.value;setPremiosForm(f=>({...f,nota:v}));}}),
            h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},
              h('button',{className:'bvip',onClick:()=>guardarPremios(true)},premiosForm.activo?'💾 Guardar premios':'🏆 Activar premios'),
              premiosForm.activo&&h('button',{className:'bdel',onClick:()=>guardarPremios(false)},'Desactivar')))
        ),
        currentGrupo.isAdmin&&h('div',{className:'vsec',style:{marginTop:14}},
          h('h4',null,'🎲 Renovar Randoms del Grupo'),
          h('div',{style:{fontSize:11,color:'var(--tx3)',marginBottom:8}},`Le devuelve a los ${grupoMiembros.length} miembros de este grupo sus 3 randoms disponibles en el torneo que elijas. Solo cambia las tablas de este grupo; la general no se toca.`),
          h('select',{className:'mse',value:resetTorneoGrupo,onChange:e=>setResetTorneoGrupo(e.target.value)},
            h('option',{value:''},'-- Elegí un torneo --'),
            torneos.map(t=>h('option',{key:t.id,value:t.clave},t.nombre))
          ),
          h('button',{className:'bvip',style:{marginTop:8},onClick:resetRandomsGrupo},'🎲 Renovar Randoms')
        ),
        currentGrupo.isAdmin&&h(SponsorGrupo,{key:'sg-'+currentGrupo.id,grupo:currentGrupo,showT}),
        currentGrupo.isAdmin&&h(ComprarPro,{grupo:currentGrupo,miembros:grupoMiembros.length,ajustes,showT}),
        (currentGrupo.isAdmin||isVip)&&h(ConfigPro,{key:currentGrupo.id,grupo:currentGrupo,torneos,showT,onGuardado:async()=>{await loadMisGrupos();await loadGrupoMembers(currentGrupo.id);}}),
        h('div',{className:'mda',style:{marginTop:10}},
          h('button',{className:'btn-c',onClick:()=>setShowGrupoMembers(false)},'Cerrar')
        )
      )
    ),

    // Perfil
    showPerf&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl'){setShowPerf(false);setPerfErr('');}}},
      h('div',{className:'mdl'},
        h('h3',null,'👤 Mi Perfil'),
        h('button',{type:'button',className:'ftab ftab-mas',style:{marginBottom:10,width:'100%'},onClick:()=>{setShowPerf(false);setPerfErr('');abrirPerfil(user.id).then(()=>setVerLogros(true));}},'🏅 Mis logros y tarjeta de jugador'),
        perfErr&&h('div',{className:'mdl-err'},perfErr),
        h('label',{className:'mlbl'},'Nombre de Usuario'),
        h('input',{type:'text',className:'mi',placeholder:'Tu usuario',value:perfUser,maxLength:20,onChange:e=>{setPerfUser(e.target.value);setPerfErr('');}}),
        h('div',{style:{fontSize:10,color:'var(--tx3)',marginBottom:10}},'El usuario debe ser único.'),
        h('label',{className:'mlbl'},'Nombre y Apellido Real'),
        h('input',{type:'text',className:'mi',placeholder:'Juan García',value:perfNReal,maxLength:60,onChange:e=>{setPerfNReal(e.target.value);setPerfErr('');}}),
        h('label',{className:'mlbl'},'Estado (opcional)'),
        h('input',{type:'text',className:'mi',placeholder:'Ej: este año salgo campeón 🏆',value:perfEstado,maxLength:60,onChange:e=>setPerfEstado(e.target.value)}),
        h('div',{style:{fontSize:10,color:'var(--tx3)',marginBottom:10}},'Se ve en tu tarjeta de jugador. Hasta 60 caracteres.'),
        GOOGLE_LOGIN&&h('label',{className:'mlbl'},'Cuenta de Google'),
        !GOOGLE_LOGIN?null:user.conGoogle?h('div',{style:{fontSize:12,color:'var(--ac)',fontWeight:700,marginBottom:10}},'✓ Conectada: podés entrar con «Continuar con Google»')
          :h('div',{style:{marginBottom:10}},h('button',{type:'button',className:'btn-google',style:{marginTop:0},onClick:conectarGoogle},'Conectar con Google'),
            h('div',{style:{fontSize:10,color:'var(--tx3)',marginTop:4}},'Después vas a poder entrar con Google, sin contraseña. Tu usuario y contraseña siguen andando.')),
        h('label',{className:'mlbl',style:{marginBottom:10}},'Equipo Favorito'),
        h('div',{style:{fontSize:11,color:'var(--tx3)',marginBottom:6}},'⭐ Los más elegidos'),
        h('div',{className:'team-grid'},
          EQUIPOS_ARG.filter(eq=>perfTop.includes(eq.k)||(perfTeam||user.equipo_favorito)===eq.k)
            .sort((a,b)=>{const i=k=>{const x=perfTop.indexOf(k);return x<0?99:x;};return i(a.k)-i(b.k);}).map(botonEquipo)),
        h('button',{type:'button',className:'ftab ftab-mas',style:{margin:'10px 0',width:'100%'},onClick:()=>setPerfTodos(!perfTodos)},
          perfTodos?'▴ Ocultar la lista':`▾ Ver todos los equipos (${EQUIPOS_ARG.length})`),
        perfTodos&&h('div',null,
          h('input',{type:'text',className:'mi',placeholder:'🔎 Buscar equipo...',value:perfTeamQ,style:{marginBottom:10},onChange:e=>setPerfTeamQ(e.target.value)}),
          h('div',{className:'team-grid'},
            EQUIPOS_ARG.filter(eq=>!perfTeamQ.trim()||eq.n.toLowerCase().includes(perfTeamQ.trim().toLowerCase())||(eq.lbl||'').toLowerCase().includes(perfTeamQ.trim().toLowerCase())).map(botonEquipo))),
        h('div',{className:'mda',style:{marginTop:12}},
          h('button',{className:'btn-c',onClick:()=>{setShowPerf(false);setPerfErr('');}},'Cancelar'),
          h('button',{className:'btn-g',onClick:savePerfil},'Guardar')
        ),
        h('div',{style:{display:'flex',justifyContent:'space-between',marginTop:14,fontSize:12}},
          h('span',null,h('a',{href:'/privacidad.html',target:'_blank',rel:'noopener'},'🔒 Privacidad'),' · ',h('a',{href:'/terminos.html',target:'_blank',rel:'noopener'},'📜 Términos'),CAFECITO_URL&&' · ',CAFECITO_URL&&h('a',{href:CAFECITO_URL,target:'_blank',rel:'noopener'},'☕ Cafecito')),
          h('span',{style:{color:'var(--dg)',cursor:'pointer',fontWeight:700},onClick:()=>{setBorrarPass('');setBorrarTxt('');setBorrarErr('');setShowBorrar(true);}},'🗑 Borrar mi cuenta'))
      )
    ),

    // Tarjeta de jugador
    perfilVer&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl')setPerfilVer(null);}},
      h('div',{className:'mdl jugador'},
        !perfilData?h('div',{className:'empty'},h('span',{className:'spin'}),'Cargando...')
        :perfilData.error?h('p',null,'No se pudo cargar el jugador.')
        :(()=>{
          const {u,puesto,total,yo,comunes,oro,plata,bronce,logros}=perfilData;
          const medalla=n=>['','🥉','🥈','🥇'][n]||'';
          const ganados=(logros||[]).filter(l=>l.mejor);
          const equipo=EQUIPOS_ARG.find(e=>e.k===u.equipo_favorito);
          const efect=yo&&yo.total>0?Math.round(yo.ap/yo.total*100):null;
          const desde=u.created_at?new Date(u.created_at).toLocaleDateString('es-AR',{month:'long',year:'numeric'}):'';
          const titulos=(l,e)=>l.length>0&&h('div',{className:'jug-tit'},`${e}×${l.length} `,h('span',null,l.map(x=>`${x.nombre}${x.anio?' '+x.anio:''}`).join(' · ')));
          return h('div',null,
            h('div',{className:'jug-cab'},
              h(Avatar,{nombre:u.nombre,nreal:u.nombre_real,equipo:u.equipo_favorito,size:58}),
              h('div',{style:{minWidth:0}},
                h('div',{className:'jug-nombre'},u.nombre,premiumIds.has(u.id)&&h(Insignia,{u:{premium_hasta:'9999-12-31'},size:16}),u.id===user.id&&h('span',{className:'jug-vos'},' (vos)')),
                (comunes.length>0||u.id===user.id)&&u.nombre_real&&h('div',{className:'jug-real'},u.nombre_real),
                equipo&&h('div',{className:'jug-equipo'},h(ShieldImg,{nombre:equipo.n,size:16}),' ',equipo.lbl||teamLabel(equipo.n)))),
            u.estado&&h('div',{className:'jug-estado'},'💬 ',u.estado,isVip&&u.id!==user.id&&h('button',{className:'chat-reply-btn',style:{marginLeft:6},title:'Borrar estado',onClick:()=>borrarEstadoJugador(u.id)},'🗑')),
            h('div',{className:'jug-stats'},
              h('div',null,h('b',null,puesto?`${puesto}°`:'—'),h('span',null,`de ${total} en la general`)),
              h('div',null,h('b',null,yo?yo.pts:0),h('span',null,'puntos')),
              h('div',null,h('b',null,efect!==null?efect+'%':'—'),h('span',null,'efectividad'))),
            (oro.length+plata.length+bronce.length)>0&&h('div',{className:'jug-sec'},h('div',{className:'jug-sec-t'},'🏛️ Palmarés'),titulos(oro,'🥇'),titulos(plata,'🥈'),titulos(bronce,'🥉')),
            (logros||[]).length>0&&h('div',{className:'jug-sec'},
              h('div',{className:'jug-sec-t'},`🏅 Logros (${ganados.length} de ${logros.length})`),
              ganados.length>0&&h('div',{className:'logros-chips'},ganados.map(l=>h('span',{key:l.codigo,className:'logro-chip',title:l.mejor.descripcion},l.emoji,' ',l.nombre,' ',medalla(l.mejor.nivel)))),
              h('button',{type:'button',className:'ftab ftab-mas',style:{marginTop:6,width:'100%'},onClick:()=>setVerLogros(!verLogros)},verLogros?'▴ Ocultar':'▾ Ver todos y cómo se ganan'),
              verLogros&&['constancia','punteria','grupo'].map(cat=>h('div',{key:cat,className:'logros-cat'},
                h('div',{className:'logros-cat-t'},{constancia:'Constancia',punteria:'Puntería',grupo:'Grupo'}[cat]),
                logros.filter(l=>l.categoria===cat).map(l=>h('div',{key:l.codigo,className:'logro'+(l.mejor?'':' logro-no')},
                  h('span',{className:'logro-emo'},l.emoji),
                  h('div',{style:{minWidth:0}},
                    h('div',{className:'logro-nom'},l.nombre,l.mejor&&' '+medalla(l.mejor.nivel),!l.varios&&!l.mejor&&l.proximo&&h('span',{className:'logro-niv'},' '+medalla(l.proximo.nivel))),
                    l.mejor&&h('div',{className:'logro-desc'},'✓ ',l.mejor.descripcion),
                    l.proximo&&h('div',{className:'logro-desc'},l.mejor?`Siguiente ${medalla(l.proximo.nivel)}: `:(l.varios?`${medalla(l.proximo.nivel)} `:''),l.proximo.descripcion))))))),
            comunes.length>0&&h('div',{className:'jug-sec'},h('div',{className:'jug-sec-t'},'👥 Juegan juntos en'),h('div',null,comunes.map(g=>g.nombre).join(' · '))),
            desde&&h('div',{className:'jug-desde'},`Juega desde ${desde}`));
        })(),
        h('div',{className:'mda',style:{marginTop:12}},h('button',{className:'btn-c',onClick:()=>setPerfilVer(null)},'Cerrar'))
      )
    ),

    // Bienvenida
    bienvenida!==null&&(()=>{
      const pasos=[
        {ic:'⚽',t:'Pronosticá',d:'En cada fecha cargá el resultado que creés para cada partido y tocá Guardar. Podés cambiarlo hasta que cierre la fecha.'},
        {ic:'🏆',t:'Sumá puntos',d:h('div',null,'Acertar quién gana (o el empate): ',h('b',null,'1 punto'),'. Resultado exacto con hasta 3 goles (ej: 2-1): ',h('b',null,'2 puntos'),'. Exacto con 4 goles o más (ej: 3-1): ',h('b',null,'4 puntos'),'.')},
        {ic:'🎲',t:'Si te olvidás',d:h('div',null,'Cuando cierra la fecha, la app completa al azar los partidos que te falten: eso es un random. Tenés ',h('b',null,'3 randoms por temporada de cada torneo'),' y se gasta uno por fecha, aunque te falte un solo partido. Después, lo que no cargues no suma. Si te sumás con el torneo empezado, arrancás con tus 3 randoms y las fechas que ya cerraron no cuentan.')},
        {ic:'👥',t:'Grupos y avisos',d:'Armá tu prode con amigos en Grupos (cada grupo tiene su código y su tabla). Activá los avisos para que no se te pase ningún cierre.'},
      ];
      const p=pasos[bienvenida],ultimo=bienvenida===pasos.length-1;
      return h('div',{className:'ovl'},
        h('div',{className:'mdl',style:{textAlign:'center'}},
          h('div',{style:{fontSize:46,lineHeight:1.2}},p.ic),
          h('h3',{style:{marginTop:4}},p.t),
          h('div',{style:{fontSize:14,lineHeight:1.55,margin:'6px 0 14px'}},p.d),
          h('div',{style:{display:'flex',justifyContent:'center',gap:6,marginBottom:14}},pasos.map((_,i)=>h('span',{key:i,style:{width:8,height:8,borderRadius:4,background:i===bienvenida?'var(--ac)':'var(--bd)'}}))),
          ultimo&&!avisosOn&&h('button',{className:'bvip',style:{marginBottom:8,width:'100%'},onClick:activarAvisos},'🔔 Activar avisos'),
          h('div',{className:'mda'},
            bienvenida>0?h('button',{className:'btn-c',onClick:()=>setBienvenida(bienvenida-1)},'Atrás'):h('button',{className:'btn-c',onClick:cerrarBienvenida},'Saltear'),
            h('button',{className:'btn-g',onClick:()=>ultimo?cerrarBienvenida():setBienvenida(bienvenida+1)},ultimo?'¡A jugar!':'Siguiente')),
          ultimo&&h('div',{style:{fontSize:11,marginTop:10}},'Las reglas completas están en ',h('span',{style:{color:'var(--ac)',cursor:'pointer',fontWeight:700},onClick:()=>{cerrarBienvenida();setPage('reglamento');}},'📋 Reglamento'),'.')));
    })(),

    // Borrar cuenta
    showBorrar&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl'&&!borrando)setShowBorrar(false);}},
      h('div',{className:'mdl'},
        h('h3',{style:{color:'var(--dg)'}},'🗑 Borrar mi cuenta'),
        borrarErr&&h('div',{className:'mdl-err'},borrarErr),
        h('div',{style:{fontSize:13,lineHeight:1.5,marginBottom:12}},'Se borran tu nombre real, tu mail, tu equipo favorito, tus mensajes del chat y tu acceso. Tus pronósticos quedan, pero anónimos, para no cambiar las tablas de los demás. ',h('b',null,'No se puede deshacer.')),
        user.conClave!==false&&h('label',{className:'mlbl'},'Tu contraseña'),
        user.conClave!==false&&h(CampoClave,{className:'mi',autoComplete:'current-password',value:borrarPass,onChange:e=>{setBorrarPass(e.target.value);setBorrarErr('');}}),
        h('label',{className:'mlbl'},'Escribí BORRAR para confirmar'),
        h('input',{type:'text',className:'mi',value:borrarTxt,onChange:e=>{setBorrarTxt(e.target.value);setBorrarErr('');}}),
        h('div',{className:'mda',style:{marginTop:12}},
          h('button',{className:'btn-c',disabled:borrando,onClick:()=>setShowBorrar(false)},'Cancelar'),
          h('button',{className:'bdel',disabled:borrando,onClick:borrarCuenta},borrando?'Borrando...':'Borrar mi cuenta')
        )
      )
    ),

    // Cambiar contraseña
    showPass&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl'){setShowPass(false);setPassErr('');}}},
      h('div',{className:'mdl'},
        h('h3',null,'🔑 Cambiar Contraseña'),
        passErr&&h('div',{className:'mdl-err'},passErr),
        h('label',{className:'mlbl'},'Contraseña actual'),h(CampoClave,{className:'mi',value:oldP,placeholder:'••••••••',onChange:e=>{setOldP(e.target.value);setPassErr('');}}),
        h('label',{className:'mlbl'},'Nueva contraseña'),h(CampoClave,{className:'mi',value:newP,placeholder:'Mínimo 6 caracteres',onChange:e=>{setNewP(e.target.value);setPassErr('');}}),
        h('label',{className:'mlbl'},'Repetir nueva contraseña'),h(CampoClave,{className:'mi',value:newP2,placeholder:'Repetí la nueva',onChange:e=>{setNewP2(e.target.value);setPassErr('');},onKeyDown:e=>e.key==='Enter'&&changePassword()}),
        h('div',{className:'mda'},h('button',{className:'btn-c',onClick:()=>{setShowPass(false);setOldP('');setNewP('');setNewP2('');setPassErr('');}},'Cancelar'),h('button',{className:'btn-g',onClick:changePassword},'Cambiar'))
      )
    ),

    // Avisos: importantes (siempre) y opcionales (D-034)
    showAvisos&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl')setShowAvisos(false);}},
      h('div',{className:'mdl'},
        h('h3',null,'🔔 Avisos'),
        h('label',{className:'mlbl'},'Importantes (llegan siempre, de los torneos que elijas)'),
        h('div',{className:'avisos-lista'},['⏰ Cierre de fecha (si te faltan pronósticos)','⚽ Fecha nueva para pronosticar','📣 Avisos del Admin VIP','⏰ Recordatorios de tu grupo'].map(t=>h('div',{key:t,className:'avisos-fila'},h('span',null,t),h('span',{className:'avisos-fijo'},'✓')))),
        h('label',{className:'mlbl',style:{marginTop:12}},'¿De qué torneos querés avisos?'),
        h('div',{className:'avisos-lista'},torneos.filter(t=>t.visible!==false).map(t=>h('label',{key:t.id,className:'avisos-fila',style:{cursor:'pointer'}},h('span',{style:{display:'inline-flex',alignItems:'center',gap:8}},h(TorneoIcon,{icono:t.icono,size:20}),t.nombre),h('input',{type:'checkbox',className:'avisos-sw',checked:!(prefAvisos.torneos_apagados||[]).includes(t.clave),onChange:e=>cambiarAvisoTorneo(t.clave,e.target.checked)})))),
        h('div',{style:{fontSize:12,color:'var(--tx3)',margin:'6px 0 0',lineHeight:1.5}},'Si apagás un torneo no te avisamos de sus fechas nuevas, cierres ni recordatorios. Los mensajes del Admin VIP te llegan igual.'),
        h('label',{className:'mlbl',style:{marginTop:12}},'Opcionales'),
        h('div',{className:'avisos-lista'},
          h('label',{className:'avisos-fila',style:{cursor:'pointer'}},h('span',null,'💬 Mensajes del chat'),h('input',{type:'checkbox',className:'avisos-sw',checked:!!prefAvisos.chat,onChange:e=>cambiarPrefAviso('chat',e.target.checked)})),
          // Con el general prendido, cada chat se puede apagar por separado (D-041).
          prefAvisos.chat&&[['general','Chat general'],...misGrupos.filter(g=>g.id).map(g=>[g.id,g.nombre])].map(([k,t])=>h('label',{key:k,className:'avisos-fila avisos-sub',style:{cursor:'pointer'}},h('span',null,t),h('input',{type:'checkbox',className:'avisos-sw',checked:!(prefAvisos.chats_apagados||[]).includes(k),onChange:e=>cambiarAvisoChat(k,e.target.checked)}))),
          h('label',{className:'avisos-fila',style:{cursor:'pointer'}},h('span',null,'📣 Cuando te mencionan en el chat'),h('input',{type:'checkbox',className:'avisos-sw',checked:!!prefAvisos.menciones,onChange:e=>cambiarPrefAviso('menciones',e.target.checked)})),
          h('label',{className:'avisos-fila',style:{cursor:'pointer'}},h('span',null,'🏅 Cuando ganás un logro'),h('input',{type:'checkbox',className:'avisos-sw',checked:prefAvisos.logros!==false,onChange:e=>cambiarPrefAviso('logros',e.target.checked)}))),
        h('div',{style:{fontSize:12,color:'var(--tx3)',margin:'12px 0 4px',lineHeight:1.5}},'Los importantes también quedan en la campanita de arriba. Si no querés recibir ningún aviso, sacale el permiso a Señal de Gol en los ajustes del celular.'),
        h('div',{className:'mda'},h('button',{className:'btn-g',onClick:()=>setShowAvisos(false)},'Listo'))
      )
    ),

    // Campanita (D-034)
    showCampana&&h('div',{className:'ovl',onClick:e=>{if(e.target.className==='ovl')setShowCampana(false);}},
      h('div',{className:'mdl'},
        h('h3',null,'🔔 Avisos'),
        campanaVisible.length===0?h('div',{className:'empty',style:{padding:'18px 0'}},'No tenés avisos.')
        :h('div',{className:'avisos-lista'},campanaVisible.map(a=>h('div',{key:a.id,className:'campana-item'},
          h('button',{className:'campana-x',title:'Borrar',onClick:()=>guardarBorrados([...campanaBorrados,a.id])},'✕'),
          h('div',{className:'campana-tit'},a.titulo),
          h('div',{className:'campana-txt'},a.cuerpo),
          h('div',{className:'campana-fecha'},new Date(a.creado_en).toLocaleString('es-AR',{weekday:'short',day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}))))),
        h('div',{style:{fontSize:11,color:'var(--tx3)',marginTop:10}},'Los avisos se borran solos a los 30 días.'),
        h('div',{className:'mda',style:{marginTop:8}},
          campanaVisible.length>0&&h('button',{className:'btn-c',onClick:()=>guardarBorrados([...campanaBorrados,...campanaVisible.map(a=>a.id)])},'Borrar todos'),
          h('button',{className:'bol',onClick:()=>{setShowCampana(false);abrirAvisos();}},'⚙ Elegir torneos'),h('button',{className:'btn-g',onClick:()=>setShowCampana(false)},'Cerrar'))
      )
    ),

    toast&&h('div',{className:`toast ${toast.type}`},toast.msg)
  );
}
