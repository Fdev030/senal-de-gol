#!/usr/bin/env bash
# Genera los QR de los stickers y la hoja para imprimir.
# Uso: scripts/qr-stickers.sh
# Salida: docs/difusion/qr/ (qr-<nombre>.svg y .png) y docs/difusion/qr/stickers.html (hoja A4).
# Necesita qrencode (pacman -S qrencode). Corrección de errores H: el QR se sigue leyendo con el sticker gastado.
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
SALIDA="$RAIZ/docs/difusion/qr"
mkdir -p "$SALIDA"

# nombre|link. Los impresos van con el dominio definitivo (ver docs/difusion/plan.html).
LINKS=(
  "netlify|https://senaldegol.netlify.app/"
  "dominio|https://senaldegol.com.ar/"
)

for par in "${LINKS[@]}"; do
  nombre="${par%%|*}"; link="${par#*|}"
  qrencode -l H -m 2 -t SVG --rle --svg-path -o "$SALIDA/qr-$nombre.svg" "$link"
  qrencode -l H -m 2 -s 24 -t PNG -o "$SALIDA/qr-$nombre.png" "$link"
  echo "Hecho: qr-$nombre (.svg y .png) → $link"
done

# Hoja A4: 12 stickers redondos de 6 cm con el logo, el QR y el texto. Se elige el link desde la misma hoja.
svg_netlify="$(sed '1d' "$SALIDA/qr-netlify.svg")"
svg_dominio="$(sed '1d' "$SALIDA/qr-dominio.svg")"
cat > "$SALIDA/stickers.html" <<EOF
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Señal de Gol · Stickers con QR</title>
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@600;700&family=Barlow+Condensed:wght@700&display=swap" rel="stylesheet">
<style>
@page{size:A4;margin:10mm}
*{box-sizing:border-box}
body{margin:0;font-family:Barlow,sans-serif;background:#eee}
.barra{padding:12px 16px;background:#123d22;color:#fff;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.barra button{font:700 14px Barlow;border:0;border-radius:8px;padding:8px 12px;background:#e9edf0;cursor:pointer}
.barra button.on{background:#f2c230}
.barra .nota{font-size:13px;opacity:.9;flex-basis:100%}
.hoja{width:190mm;margin:10mm auto;background:#fff;display:grid;grid-template-columns:repeat(3,60mm);gap:5mm;justify-content:center;padding:5mm 0}
.st{width:60mm;height:60mm;border-radius:50%;background:#123d22;border:1.2mm solid #f2c230;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1mm;break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.st .t{font:700 5.2mm 'Barlow Condensed',sans-serif;color:#fff;letter-spacing:.2mm;line-height:1}
.st .t b{color:#f2c230}
.st .qr{width:30mm;height:30mm;background:#fff;border-radius:2mm;padding:.8mm}
.st .qr svg{width:100%;height:100%;display:block}
.st .s{font:700 3.1mm Barlow,sans-serif;color:#f2c230;text-align:center;line-height:1.15}
.st .u{font:600 2.5mm Barlow,sans-serif;color:#fff;opacity:.85}
.oculto{display:none}
@media print{body{background:#fff}.barra{display:none}.hoja{margin:0}}
</style>
</head>
<body>
<div class="barra">
  <b>Link del QR:</b>
  <button data-l="dominio" class="on">senaldegol.com.ar</button>
  <button data-l="netlify">senaldegol.netlify.app</button>
  <button onclick="print()">🖨️ Imprimir</button>
  <span class="nota" id="nota"></span>
</div>
<div class="hoja" id="hoja"></div>
<template id="q-dominio">$svg_dominio</template>
<template id="q-netlify">$svg_netlify</template>
<script>
const URLS={dominio:'senaldegol.com.ar',netlify:'senaldegol.netlify.app'};
const NOTAS={dominio:'Usala cuando el dominio ya funcione (probá escanear uno antes de imprimir la tanda).',
  netlify:'Funciona hoy. Ojo: si la página se muda a Cloudflare y se borra el sitio de Netlify, estos QR dejan de andar.'};
function armar(l){
  const q=document.getElementById('q-'+l).innerHTML;
  document.getElementById('hoja').innerHTML=Array.from({length:12},()=>
    '<div class="st"><div class="t">SEÑAL DE <b>GOL</b></div><div class="qr">'+q+'</div><div class="s">Armá el prode<br>de tu grupo</div><div class="u">'+URLS[l]+'</div></div>').join('');
  document.querySelectorAll('[data-l]').forEach(b=>b.classList.toggle('on',b.dataset.l===l));
  document.getElementById('nota').textContent=NOTAS[l];
}
document.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>armar(b.dataset.l));
armar('dominio');
</script>
</body>
</html>
EOF
echo "Hoja para imprimir: $SALIDA/stickers.html"
