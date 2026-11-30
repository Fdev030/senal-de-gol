# Copias de seguridad de la base

El plan gratis de Supabase no guarda copias que se puedan descargar. `scripts/copia-seguridad.sh` baja una copia de la
base a la compu de Franco, en `~/Proyectos/senal-de-gol-copias/` (fuera del repositorio).

## Preparación (una sola vez)

1. Instalar el cliente de PostgreSQL: `sudo pacman -S --needed postgresql-libs` (trae `pg_dump` y `psql`).
2. Completar `~/Proyectos/senal-de-gol-copias/config` (ya creado, permisos 600) con la dirección de cada base:
   en Supabase → **Connect** → **Session pooler**, copiar la dirección `postgresql://…` y reemplazar `[YOUR-PASSWORD]`
   por la contraseña de la base. Si no se conoce, se cambia en **Project Settings → Database → Reset database
   password**: la página y las funciones no la usan (usan las claves de la API), así que cambiarla no rompe nada.
   Si la contraseña tiene símbolos (`@ : / ? # %`), elegir una nueva solo con letras y números.

## Hacer una copia

```
bash ~/Proyectos/senal-de-gol/scripts/copia-seguridad.sh            # producción
bash ~/Proyectos/senal-de-gol/scripts/copia-seguridad.sh pruebas    # base de pruebas
```

Cada copia queda en una carpeta con la fecha: `public.dump` (estructura y datos de la app), `auth.sql` (cuentas, con
las contraseñas cifradas) y `resumen.txt` (filas exactas por tabla y tamaño de la base). Recomendado: una por
semana durante la temporada y siempre antes de correr un SQL nuevo en producción. Las copias viejas no se borran
solas; ocupan poco.

No incluye los secretos (vault y de las funciones: están en `~/Proyectos/senal-de-gol-claves-avisos.txt` y en el
panel), ni los trabajos de `pg_cron` (se recrean con los SQL 23 y 28), ni el código de las funciones (está en el repo).

## Copia automática semanal

En la compu de Franco hay un temporizador de systemd (de su usuario, sin root) que copia **producción** todos los
domingos a las 21:00; si la compu estaba apagada, la copia se hace al volver a prenderla. Al terminar muestra una
notificación ("Copia hecha" o "Falló la copia") y deja el detalle en `~/Proyectos/senal-de-gol-copias/ultima-copia.log`.

- Programa: `~/.local/bin/copia-senal-de-gol` (espera hasta 10 minutos a que haya internet y corre el script).
- Unidades: `~/.config/systemd/user/copia-senal-de-gol.{service,timer}`.
- Ver cuándo toca: `systemctl --user list-timers copia-senal-de-gol.timer`
- Hacer una ya: `systemctl --user start copia-senal-de-gol.service`
- Apagarla: `systemctl --user disable --now copia-senal-de-gol.timer`

### Copia en Google Drive (cifrada)

Después de cada copia, el mismo programa sube con **rclone** (paquete `rclone`) la carpeta
`~/Proyectos/senal-de-gol-copias` (copias y `config`) y `~/Proyectos/senal-de-gol-claves-avisos.txt` al Drive de
Franco, **cifradas**: en Drive se ve una carpeta `senal-de-gol-copias` con nombres y contenido ilegibles.

- Remotos de rclone (`~/.config/rclone/rclone.conf`): `gdrive` (Google Drive con permiso `drive.file`: solo ve lo
  que crea rclone) y `senal-cifrado` (cifrado sobre `gdrive:senal-de-gol-copias`).
- **La clave del cifrado** está en `~/Proyectos/senal-de-gol-clave-drive.txt` y tiene que estar guardada **fuera de la
  compu** (gestor de contraseñas o papel). No se sube a Drive.
- Se usa `rclone copy` (no `sync`): lo que se borra en la compu no se borra en Drive.
- Ver lo que hay: `rclone tree senal-cifrado:` · Verificar: `rclone cryptcheck ~/Proyectos/senal-de-gol-copias senal-cifrado:copias`
- **Recuperar desde otra compu:** instalar rclone, `rclone config create gdrive drive scope=drive.file` (inicia
  sesión con la misma cuenta de Google; con `drive.file` solo se ven los archivos creados por rclone, así que si no
  aparecen hay que usar `scope=drive`), después
  `rclone config create senal-cifrado crypt remote=gdrive:senal-de-gol-copias password=$(rclone obscure 'LA_CLAVE')`
  y bajar todo con `rclone copy senal-cifrado: ~/recuperado`.
- Aviso de rclone: el `client_id` compartido de rclone para Google Drive "se retira durante 2026". Si un domingo
  llega la notificación "no se pudo subir a Drive", hay que crear un `client_id` propio en Google Cloud
  (https://rclone.org/drive/#making-your-own-client-id) y cargarlo con `rclone config update gdrive client_id=… client_secret=…`.

## Restaurar (si se pierde la base)

En un proyecto de Supabase **vacío** (nuevo, o el de pruebas para practicar), con su dirección en `$URL`:

```
pg_restore --no-owner --no-privileges --dbname="$URL" public.dump
psql "$URL" -f auth.sql
```

Después: volver a correr los SQL que crean trabajos de `pg_cron` y triggers que dependen de vault (23, 28), cargar los
secretos de vault y de las funciones, desplegar las funciones y, si cambió el proyecto, actualizar `SUPA_URL` y
`SUPA_KEY` en `public/js/config.js`. Conviene practicarlo una vez contra la base de pruebas.
