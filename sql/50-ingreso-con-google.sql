-- Señal de Gol — Ingreso con Google (D-045)
-- Ejecutar a mano (primero en la base de pruebas), después de sql/48 (usa nombre_clave y nombre_disponible).
-- Va ANTES de la función cuentas nueva y la página. Además hay que prender Google en Supabase (ver docs/decisiones.md, D-045).
--
-- Quien entra con Google por primera vez tiene sesión pero no fila en usuarios. La página le pide usuario y nombre
-- real, y esta función crea la fila con el id de su sesión y el mail que dio Google. Si ese mail ya es de una cuenta
-- con contraseña, no crea nada: esa persona tiene que entrar con su usuario y conectar Google desde Mi perfil.

begin;

create or replace function public.crear_mi_perfil(p_nombre text, p_nombre_real text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
  n text := regexp_replace(btrim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
  r text := regexp_replace(btrim(coalesce(p_nombre_real, '')), '\s+', ' ', 'g');
begin
  if yo is null then raise exception 'Sin sesión'; end if;
  if exists (select 1 from usuarios where id = yo) then return jsonb_build_object('error', 'ya_tiene_perfil'); end if;
  n := upper(left(n, 1)) || substr(n, 2);
  if length(n) < 2 or length(n) > 40 then return jsonb_build_object('error', 'nombre_corto'); end if;
  if array_length(regexp_split_to_array(r, ' '), 1) < 2 or length(r) > 60 then return jsonb_build_object('error', 'nombre_real'); end if;
  if mail <> '' and exists (select 1 from usuarios where email = mail) then return jsonb_build_object('error', 'email_registrado'); end if;
  if not nombre_disponible(n) then return jsonb_build_object('error', 'nombre_ocupado'); end if;
  insert into usuarios (id, nombre, nombre_real, email) values (yo, n, r, mail);
  return jsonb_build_object('ok', true, 'nombre', n);
exception when unique_violation then
  return jsonb_build_object('error', 'nombre_ocupado');
end;
$$;
revoke execute on function public.crear_mi_perfil(text, text) from public, anon;
grant execute on function public.crear_mi_perfil(text, text) to authenticated;

commit;

-- Verificación
select proname from pg_proc where proname = 'crear_mi_perfil';
