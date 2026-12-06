#!/usr/bin/env bash
# Señal de Gol — Precalentar escudos (D-029)
# Cloudinary fabrica cada tamaño de un escudo la primera vez que alguien lo pide (~0,7 s cada uno; con muchos a la vez,
# segundos). Este script los pide todos una vez, en los tamaños y formatos que usa la página, así ningún usuario espera.
# Correrlo después de agregar escudos a TEAM_ASSETS (public/js/equipos.js). Usa pocas transformaciones del plan gratis.
#
# Uso: scripts/precalentar-escudos.sh
set -euo pipefail
cd "$(dirname "$0")/.."

# Tienen que coincidir con shieldUrl() en public/js/equipos.js.
TAMANIOS=(96 192)
# Formato fijo (WebP): Cloudinary guarda una sola copia para todos los navegadores, así que alcanza con pedirla una vez.
ACEPTA=("image/webp,*/*")

urls=$(grep -oE "https://res.cloudinary.com/[^'\"]+/image/upload/[^'\"]+" public/js/equipos.js | sort -u)
total=$(echo "$urls" | wc -l)
echo "Escudos: $total · tamaños: ${TAMANIOS[*]} · formatos: ${#ACEPTA[@]}"

lista=$(mktemp)
trap 'rm -f "$lista"' EXIT
for px in "${TAMANIOS[@]}"; do
  t="e_trim,w_${px},h_${px},c_pad,b_transparent,f_webp,q_80"
  while read -r u; do
    v="${u/\/image\/upload\//\/image\/upload\/$t\/}"
    for a in "${ACEPTA[@]}"; do printf '%s\t%s\n' "$a" "$v"; done
  done <<< "$urls"
done > "$lista"

# 6 a la vez para no saturar a Cloudinary. Imprime solo los que fallan.
fallos=$(xargs -a "$lista" -d '\n' -P 6 -I{} bash -c '
  a="${1%%$'"'"'\t'"'"'*}"; v="${1#*$'"'"'\t'"'"'}"
  c=$(curl -s -o /dev/null -m 60 -H "Accept: $a" -w "%{http_code}" "$v")
  [ "$c" = 200 ] || echo "$c $v"
' _ {} | tee /dev/stderr | wc -l)
echo "Listo: $(wc -l < "$lista") pedidos, $fallos con error."
