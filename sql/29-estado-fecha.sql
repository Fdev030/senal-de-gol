-- Señal de Gol — Panel "estado de la fecha"
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas).
--
-- estado_fecha(fecha, grupo) devuelve, por usuario, cuántos pronósticos cargó de esa fecha y cuántos partidos tiene.
-- Solo números: los pronósticos ajenos siguen ocultos hasta el cierre (política pronosticos_ver).
--   * grupo null: todos los usuarios (Competición General).
--   * grupo dado: sus miembros (y el creador); solo lo pueden pedir los miembros del grupo y el VIP.

begin;

create or replace function public.estado_fecha(f uuid, g uuid default null)
returns table (usuario_id uuid, nombre text, nombre_real text, cargados integer, total integer)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Tenés que iniciar sesión'; end if;
  if g is not null and not (es_miembro(g) or es_admin()) then raise exception 'No sos miembro de ese grupo'; end if;

  return query
  with partidos_fecha as (select p.id from partidos p where p.fecha_id = f),
       gente as (
         select u.id, u.nombre, u.nombre_real from usuarios u
         where g is null
            or exists (select 1 from grupo_miembros m where m.grupo_id = g and m.usuario_id = u.id)
            or exists (select 1 from grupos gr where gr.id = g and gr.creador_id = u.id)
       )
  select ge.id, ge.nombre, ge.nombre_real,
         (select count(*)::int from pronosticos pr where pr.usuario_id = ge.id and pr.partido_id in (select id from partidos_fecha)),
         (select count(*)::int from partidos_fecha)
  from gente ge
  order by 4 desc, 2;
end;
$$;
revoke execute on function public.estado_fecha(uuid, uuid) from public, anon;
grant execute on function public.estado_fecha(uuid, uuid) to authenticated;

commit;

-- Verificación: tiene que devolver una fila por usuario (con la fecha de prueba que elijas).
-- select * from estado_fecha('<id de una fecha>');   -- desde el SQL Editor da "Tenés que iniciar sesión": es lo esperado.
select proname from pg_proc where proname = 'estado_fecha';
