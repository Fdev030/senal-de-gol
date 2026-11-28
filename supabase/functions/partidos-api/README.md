# Función `partidos-api`

Proxy de API-Football (RapidAPI). La página ya no tiene la clave: le pide los partidos a esta función, que solo
atiende al Admin VIP y guarda cada respuesta 10 minutos en `public.api_cache`.

## Despliegue desde el panel de Supabase

1. Ejecutá en el SQL Editor `sql/27-cache-api.sql` (crea `api_cache`).
2. En **Edge Functions → Deploy a new function → Via Editor**, creá `partidos-api` y pegá el contenido de `index.ts`.
3. Apagá **Verify JWT** (igual que en `cuentas`): la función valida la sesión por su cuenta y exige que sea el VIP.
4. En **Edge Functions → Secrets**, cargá `RAPIDAPI_KEY` con la clave de RapidAPI. `SUPABASE_URL` y
   `SUPABASE_SERVICE_ROLE_KEY` ya están como secretos del sistema.

Primero en la base de pruebas y después en producción.

## Después del despliegue en producción

La clave vieja estuvo escrita en la página publicada y queda en el historial de git: generá una clave nueva en
RapidAPI, cargala en `RAPIDAPI_KEY` (en las dos bases) y dejá de usar la vieja.
