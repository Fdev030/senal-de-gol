#!/usr/bin/env bash
# Pasa un .webm grabado con docs/difusion/animar.html a MP4 para Instagram y TikTok, sin que la voz se adelante.
# Los huecos del audio se rellenan con silencio en su lugar (aresample async) y el audio dura lo mismo que la imagen.
# Un limitador evita que la voz sature (los picos de más de 1 suenan rasposos).
# Uso: bash scripts/webm-a-mp4.sh ~/Descargas/senal-de-gol-escena-123.webm [salida.mp4]
set -euo pipefail
ENTRADA="${1:?Falta el .webm}"
SALIDA="${2:-${ENTRADA%.webm}.mp4}"
[ -e "$SALIDA" ] && { echo "Ya existe $SALIDA: elegí otro nombre."; exit 1; }
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$ENTRADA")
ffmpeg -v error -i "$ENTRADA" -map 0:v -map 0:a -vf fps=30 -af "aresample=async=1:first_pts=0,apad,alimiter=limit=0.95:level=disabled" -t "$DUR" \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$SALIDA"
echo "Listo: $SALIDA"
ffprobe -v error -show_entries stream=codec_type,duration -of compact "$SALIDA"
