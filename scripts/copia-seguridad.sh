#!/usr/bin/env bash
# Señal de Gol — Copia de seguridad de la base de Supabase.
#
# Uso:  bash scripts/copia-seguridad.sh            (producción)
#       bash scripts/copia-seguridad.sh pruebas    (base de pruebas)
#
# Guarda en ~/Proyectos/senal-de-gol-copias/<base>/<fecha_hora>/:
#   public.dump   toda la estructura y los datos de la app (tablas, funciones, políticas). Formato de pg_restore.
#   auth.sql      las cuentas (usuarios y contraseñas cifradas), para poder restaurar los inicios de sesión.
#   resumen.txt   cuántas filas tenía cada tabla, para comparar.
# No borra copias viejas. No incluye: los secretos de vault y de las funciones, ni el código de las funciones
# (ese está en este repositorio).
#
# Necesita: pg_dump y psql (paquete postgresql-libs) y el archivo de configuración
# ~/Proyectos/senal-de-gol-copias/config con las direcciones de conexión (ver docs/copias-de-seguridad.md).
set -euo pipefail

BASE="${1:-produccion}"
DIR_COPIAS="$HOME/Proyectos/senal-de-gol-copias"
CONFIG="$DIR_COPIAS/config"

case "$BASE" in
  produccion|pruebas) ;;
  *) echo "Uso: $0 [produccion|pruebas]"; exit 1 ;;
esac
command -v pg_dump >/dev/null || { echo "Falta pg_dump: instalá postgresql-libs (sudo pacman -S --needed postgresql-libs)."; exit 1; }
[ -f "$CONFIG" ] || { echo "Falta $CONFIG (ver docs/copias-de-seguridad.md)."; exit 1; }
if [ "$(stat -c %a "$CONFIG")" != "600" ]; then echo "Aviso: $CONFIG tiene la contraseña; corrijo los permisos a 600."; chmod 600 "$CONFIG"; fi

# shellcheck source=/dev/null
source "$CONFIG"
if [ "$BASE" = produccion ]; then URL="${PRODUCCION_URL:-}"; else URL="${PRUEBAS_URL:-}"; fi
[ -n "$URL" ] || { echo "Falta la dirección de $BASE en $CONFIG."; exit 1; }
case "$URL" in *"[YOUR-PASSWORD]"*|*CONTRASEÑA*) echo "Poné la contraseña real de la base en $CONFIG."; exit 1 ;; esac

DESTINO="$DIR_COPIAS/$BASE/$(date +%Y-%m-%d_%H%M)"
mkdir -p "$DESTINO"
chmod 700 "$DIR_COPIAS"
echo "Copiando la base de $BASE en $DESTINO ..."

echo "1/3 Estructura y datos de la app (esquema public)..."
pg_dump "$URL" --format=custom --no-owner --no-privileges --schema=public --file="$DESTINO/public.dump"

echo "2/3 Cuentas (auth.users y auth.identities)..."
if ! pg_dump "$URL" --data-only --no-owner --no-privileges --table=auth.users --table=auth.identities \
     --file="$DESTINO/auth.sql" 2>"$DESTINO/auth.err"; then
  echo "    No se pudieron copiar las cuentas (ver auth.err). La copia de la app igual quedó hecha."
else
  rm -f "$DESTINO/auth.err"
fi

echo "3/3 Resumen de filas por tabla..."
# Cuenta exacta de filas de cada tabla (la estadística de Postgres es aproximada y en Supabase suele estar en 0).
psql "$URL" --no-psqlrc --quiet --tuples-only --no-align --field-separator=' ' --command="
  select table_name,
         (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', table_name), false, true, '')))[1]::text
  from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name;" \
  > "$DESTINO/resumen.txt"
psql "$URL" --no-psqlrc --quiet --tuples-only --no-align --command="
  select 'tamaño de la base: ' || pg_size_pretty(pg_database_size(current_database()));" >> "$DESTINO/resumen.txt"

chmod 600 "$DESTINO"/*
echo
echo "Listo. Archivos:"
ls -lh "$DESTINO"
echo
tail -n 1 "$DESTINO/resumen.txt"
echo "Espacio total de las copias: $(du -sh "$DIR_COPIAS" | cut -f1)"
