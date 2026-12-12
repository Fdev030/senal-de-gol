-- Señal de Gol — Registros nuevos: solo con Google o por la función cuentas (D-050)
-- Ejecutar a mano (primero en la base de pruebas). Después, en el panel de Supabase de esa base:
--   1. Authentication → Hooks → "Before User Created" → Postgres → función public.antes_de_crear_usuario.
--   2. Authentication → Sign In / Providers → prender "Allow new users to sign up".
-- En ese orden: si se prenden los registros antes que el hook, cualquiera podría crear un acceso suelto.
--
-- Desde el 2026-11-20 los registros estaban apagados: las cuentas las crea la función cuentas (D-010). Pero entrar
-- con Google por primera vez (D-045) necesita que estén prendidos. Este hook revisa cada usuario antes de crearlo y
-- solo deja pasar:
--   * los que entran con Google;
--   * los que crea la función cuentas: su mail es <id del usuario>@cuentas.senaldegol.netlify.app. Desde afuera no
--     se puede elegir el id, así que nadie puede copiar ese formato.
-- Cualquier otro registro directo (mail y contraseña por la API) se rechaza.

begin;

create or replace function public.antes_de_crear_usuario(event jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  u jsonb := event -> 'user';
  proveedor text := coalesce(u -> 'app_metadata' ->> 'provider', '');
  mail text := lower(coalesce(u ->> 'email', ''));
begin
  if proveedor = 'google' then
    return '{}'::jsonb;
  end if;
  if proveedor = 'email' and mail = lower(coalesce(u ->> 'id', '')) || '@cuentas.senaldegol.netlify.app' then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Para crear una cuenta usá el formulario de Señal de Gol o «Continuar con Google».'));
end;
$$;

-- Solo la usa Auth.
revoke execute on function public.antes_de_crear_usuario(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.antes_de_crear_usuario(jsonb) to supabase_auth_admin;

commit;

-- Verificación (no crea nada): Google pasa, la función cuentas pasa, un registro directo se rechaza.
select
  public.antes_de_crear_usuario('{"user":{"id":"11111111-1111-1111-1111-111111111111","email":"alguien@gmail.com","app_metadata":{"provider":"google"}}}') as google,
  public.antes_de_crear_usuario('{"user":{"id":"11111111-1111-1111-1111-111111111111","email":"11111111-1111-1111-1111-111111111111@cuentas.senaldegol.netlify.app","app_metadata":{"provider":"email"}}}') as funcion_cuentas,
  public.antes_de_crear_usuario('{"user":{"id":"22222222-2222-2222-2222-222222222222","email":"11111111-1111-1111-1111-111111111111@cuentas.senaldegol.netlify.app","app_metadata":{"provider":"email"}}}') as copia_del_formato,
  public.antes_de_crear_usuario('{"user":{"id":"22222222-2222-2222-2222-222222222222","email":"alguien@gmail.com","app_metadata":{"provider":"email"}}}') as registro_directo;
