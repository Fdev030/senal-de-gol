// Señal de Gol — Captcha del registro con Cloudflare Turnstile (D-066). Casi siempre se resuelve solo, sin tocar nada.
// El script de Cloudflare se carga recién cuando alguien abre el registro.
import {h,useEffect,useRef} from './config.js';
import {TURNSTILE_KEY} from './credenciales.js';

let cargando=null;
function cargarTurnstile(){
  if(window.turnstile)return Promise.resolve();
  if(!cargando)cargando=new Promise((ok,mal)=>{
    const s=document.createElement('script');
    s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;
    s.onload=ok;s.onerror=()=>{cargando=null;mal(new Error('No se pudo cargar el captcha'));};
    document.head.appendChild(s);
  });
  return cargando;
}

// onToken recibe el código cuando se resuelve, y '' si vence o falla. Para pedir uno nuevo, remontarlo (cambiarle la key).
export function Captcha({onToken}){
  const ref=useRef(null);
  useEffect(()=>{
    let id=null,vivo=true;
    cargarTurnstile().then(()=>{
      if(!vivo||!ref.current)return;
      id=window.turnstile.render(ref.current,{sitekey:TURNSTILE_KEY,language:'es',theme:'light',
        callback:t=>onToken(t),'expired-callback':()=>onToken(''),'error-callback':()=>onToken('')});
    }).catch(()=>onToken(''));
    return ()=>{vivo=false;if(id!==null)try{window.turnstile.remove(id);}catch(e){}};
  },[]);
  return h('div',{ref,style:{margin:'4px 0 10px',minHeight:65,display:'flex',justifyContent:'center'}});
}
