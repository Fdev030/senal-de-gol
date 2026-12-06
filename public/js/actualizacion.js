// Señal de Gol — Auto-actualización. La versión está en index.html (window.APP_VERSION): subila en cada cambio.
const APP_VERSION=window.APP_VERSION;
// ── Auto-actualización: detecta si hay una versión más nueva del sitio y se refresca sola ──
// (bypassea cualquier caché -de navegador, operadora, etc.- porque cada chequeo pide una URL única)
(function(){
  async function checkForUpdate(isFirstCheck){
    try{
      const res=await fetch(window.location.pathname+'?_v='+Date.now(),{cache:'no-store'});
      const txt=await res.text();
      const m=txt.match(/APP_VERSION\s*=\s*'([^']+)'/);
      if(!m||m[1]===APP_VERSION)return;
      // Hay una versión nueva
      if(isFirstCheck&&!sessionStorage.getItem('sdg_reloaded_'+m[1])){
        sessionStorage.setItem('sdg_reloaded_'+m[1],'1');
        window.location.reload();
      } else {
        showUpdateBanner();
      }
    }catch(e){/* sin conexión u otro error: no hacer nada */}
  }
  function showUpdateBanner(){
    if(document.getElementById('sdg-update-banner'))return;
    const b=document.createElement('div');
    b.id='sdg-update-banner';
    b.style.cssText='position:fixed;bottom:0;left:0;right:0;z-index:99999;background:#1a7a3c;color:#fff;padding:12px 16px;text-align:center;font-family:Barlow,sans-serif;font-weight:700;font-size:14px;cursor:pointer;box-shadow:0 -2px 10px rgba(0,0,0,.2);';
    b.textContent='🔄 Hay una actualización disponible — Tocá para actualizar';
    b.onclick=()=>window.location.reload();
    document.body.appendChild(b);
  }
  window.addEventListener('load',()=>{
    checkForUpdate(true);
    // Re-chequea cada 15 minutos, solo con la página a la vista (cada chequeo es un pedido a Netlify; docs/limites-gratis.md).
    setInterval(()=>{if(!document.hidden)checkForUpdate(false);},15*60*1000);
  });
  // Chequeos extra para celulares: cuando se vuelve a la pestaña (cambiar de app y volver)
  // el navegador a veces restaura la página tal cual estaba, sin recargarla ni disparar
  // 'load' de nuevo, así que sin esto el chequeo podía no correr nunca hasta un cierre total.
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible')checkForUpdate(true);
  });
  window.addEventListener('pageshow',e=>{
    if(e.persisted)checkForUpdate(true);
  });
})();
