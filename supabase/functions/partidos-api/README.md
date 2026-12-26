# Función `partidos-api`

Proxy de APIs de partidos. La página no tiene ninguna clave: le pide los partidos a esta función, que solo atiende al
Admin VIP, guarda cada respuesta 10 minutos en `public.api_cache` y devuelve los partidos en el formato de `partidos`.

| Fuente | Torneos | Secreto | Ronda |
|--------|---------|---------|-------|
| football-data.org (gratis, temporada actual, resultados con unos minutos de demora) | Premier, La Liga, Serie A, Bundesliga, Ligue 1, Champions, Mundial | `FOOTBALLDATA_KEY` | número de fecha (`5`) o etapa (`LAST_16`, `QUARTER_FINALS`, …) |
| API-Football (api-sports.io; ya no está en RapidAPI) | Copa América (lo argentino, la Libertadores y la Sudamericana van por ESPN desde la página, D-069) | `APISPORTS_KEY` | `Regular Season - 1`, `Group Stage - 1`, … |

El mapa torneo → fuente está en `LEAGUE_MAP` (`public/js/equipos.js`). La temporada es el año en que empieza
(2025 = 2025/26). El plan gratis de API-Football no incluiría la temporada actual: por eso no se cargó su clave.

## Despliegue desde el panel de Supabase

1. Ejecutá en el SQL Editor `sql/27-cache-api.sql` (crea `api_cache`).
2. En **Edge Functions → Deploy a new function → Via Editor**, creá `partidos-api` y pegá el contenido de `index.ts`.
3. Apagá **Verify JWT** (igual que en `cuentas`): la función valida la sesión por su cuenta y exige que sea el VIP.
4. En **Edge Functions → Secrets**, cargá `FOOTBALLDATA_KEY` (token que llega por mail al registrarse en
   https://www.football-data.org/client/register). Opcional: `APISPORTS_KEY` (https://dashboard.api-football.com →
   Account → My Access). `SUPABASE_URL` y
   `SUPABASE_SERVICE_ROLE_KEY` ya están como secretos del sistema.

Primero en la base de pruebas y después en producción.

## Clave vieja de RapidAPI

La clave de RapidAPI que estaba escrita en la página no tiene suscripción a API-Football ("You are not subscribed to
this API"), así que no da acceso a nada. Ya no se usa; si existe el secreto `RAPIDAPI_KEY`, se puede borrar.
