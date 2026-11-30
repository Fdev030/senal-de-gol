// Señal de Gol — Punto de entrada.
import {h} from './config.js';
import {App} from './app.js';
import {TablaPublica} from './tabla-publica.js';
import './actualizacion.js';

// App instalable: registra el service worker y guarda el aviso de instalación (Android/Chrome) para el botón del menú.
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.sdgInstalar=e;dispatchEvent(new Event('sdg-instalable'));});
addEventListener('appinstalled',()=>{window.sdgInstalar=null;dispatchEvent(new Event('sdg-instalable'));});

// ?tabla=<token>: página pública de un grupo (sin sesión). Si no, la app.
const tokenTabla=new URLSearchParams(location.search).get('tabla');
ReactDOM.createRoot(document.getElementById('root')).render(h(React.StrictMode,null,tokenTabla?h(TablaPublica,{token:tokenTabla}):h(App,null)));
