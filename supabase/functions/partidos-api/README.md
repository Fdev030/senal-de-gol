# Función `partidos-api`

Proxy de API-Football (api-sports.io; ya no está en RapidAPI). La página ya no tiene la clave: le pide los partidos a esta función, que solo
atiende al Admin VIP y guarda cada respuesta 10 minutos en `public.api_cache`.

## Despliegue desde el panel de Supabase

1. Ejecutá en el SQL Editor `sql/27-cache-api.sql` (crea `api_cache`).
2. En **Edge Functions → Deploy a new function → Via Editor**, creá `partidos-api` y pegá el contenido de `index.ts`.
3. Apagá **Verify JWT** (igual que en `cuentas`): la función valida la sesión por su cuenta y exige que sea el VIP.
4. En **Edge Functions → Secrets**, cargá `APISPORTS_KEY` con la clave de https://dashboard.api-football.com
   (Account → My Access). Plan gratis: 100 pedidos por día. `SUPABASE_URL` y
   `SUPABASE_SERVICE_ROLE_KEY` ya están como secretos del sistema.

Primero en la base de pruebas y después en producción.

## Clave vieja de RapidAPI

La clave de RapidAPI que estaba escrita en la página no tiene suscripción a API-Football ("You are not subscribed to
this API"), así que no da acceso a nada. Ya no se usa; si existe el secreto `RAPIDAPI_KEY`, se puede borrar.
