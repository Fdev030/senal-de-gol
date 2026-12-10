-- Señal de Gol — Nombres de usuario que no se repitan por mayúsculas, tildes o espacios (D-042)
-- Ejecutar a mano (primero en la base de pruebas). Va ANTES de la función cuentas nueva y la página.
--
-- Hasta ahora la regla usuarios_nombre_key comparaba el nombre exacto: "Juanpe" y "JuanPe", o "Martín" y "Martin",
-- podían convivir (y una mención @juanpe les avisaba a los dos). nombre_clave() pasa el nombre a minúsculas, saca
-- las tildes y la ñ, y junta los espacios repetidos; el índice único usuarios_nombre_clave_idx no deja repetir esa clave.
--
-- PASO 1: ver si ya hay nombres que chocan. Si esta consulta devuelve filas, NO correr el paso 2: primero hay que
-- cambiarle el nombre a uno de cada par (avisándole). Si no devuelve nada, seguir.

create or replace function public.nombre_clave(t text)
returns text
language sql immutable parallel safe set search_path = '' as $$
  select lower(translate(regexp_replace(btrim(coalesce(t, '')), '\s+', ' ', 'g'),
                         'áàäâéèëêíìïîóòöôúùüûñÁÀÄÂÉÈËÊÍÌÏÎÓÒÖÔÚÙÜÛÑ',
                         'aaaaeeeeiiiioooouuuunAAAAEEEEIIIIOOOOUUUUN'));
$$;

select public.nombre_clave(nombre) as clave, array_agg(nombre order by created_at) as nombres, count(*)
  from public.usuarios group by 1 having count(*) > 1 order by 1;

-- PASO 2 (solo si el paso 1 no devolvió nada)
begin;

-- Los nombres guardados pierden los espacios de más (no cambia ninguna clave, así que no puede chocar).
update public.usuarios set nombre = regexp_replace(btrim(nombre), '\s+', ' ', 'g')
 where nombre <> regexp_replace(btrim(nombre), '\s+', ' ', 'g');

create unique index if not exists usuarios_nombre_clave_idx on public.usuarios (public.nombre_clave(nombre));

-- ¿Está libre un nombre? Para el registro (función cuentas) y el cambio de nombre en el perfil.
create or replace function public.nombre_disponible(p_nombre text, p_excluir uuid default null)
returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from usuarios
                      where nombre_clave(nombre) = nombre_clave(p_nombre)
                        and (p_excluir is null or id <> p_excluir));
$$;
revoke execute on function public.nombre_disponible(text, uuid) from public, anon;
grant execute on function public.nombre_disponible(text, uuid) to authenticated, service_role;

commit;

-- Verificación: tiene que dar el índice, true para un nombre nuevo y false para uno que ya existe con otras mayúsculas.
select indexname from pg_indexes where indexname = 'usuarios_nombre_clave_idx';
select public.nombre_disponible('Nombre Que No Existe 123');
select public.nombre_disponible(upper((select nombre from public.usuarios limit 1)));
