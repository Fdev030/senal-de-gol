-- Señal de Gol — Que no queden randoms "fantasma"
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas). No necesita cambios en la página.
--
-- Una fecha anotada en autos_usados cuenta como random gastado. El 2026-11-30 el VIP tenía anotadas las fechas 14 y
-- 15 del Clausura aunque las había cargado completas a mano (anotaciones viejas). Puede volver a pasar si se borran
-- los partidos o los pronósticos de una fecha, o si una temporada nueva reusa los números de fecha.
-- Regla: una anotación vale solo si ese usuario tiene al menos un pronóstico al azar (es_auto) en esa fecha.
-- rellenar_randoms() (cron cada 5 minutos) borra primero las que no cumplen. Como el relleno pone los pronósticos y
-- la anotación en la misma transacción, nunca borra un random recién usado.

begin;

create or replace function public.limpiar_randoms_fantasma()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  delete from autos_usados a
  where not exists (
    select 1
    from torneos t
    join fechas f on f.torneo_id = t.id and f.numero = a.fecha_numero
    join partidos p on p.fecha_id = f.id
    join pronosticos pr on pr.partido_id = p.id and pr.usuario_id = a.usuario_id and pr.es_auto
    where t.clave = a.torneo_clave
  );
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.limpiar_randoms_fantasma() from public, anon, authenticated;

-- El relleno llama a la limpieza antes de rellenar (mismo cuerpo que en sql/26, con la llamada agregada).
create or replace function public.rellenar_randoms()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  filas integer := 0;
  n integer;
begin
  perform pg_advisory_xact_lock(hashtext('rellenar_randoms'));
  perform limpiar_randoms_fantasma();

  for r in
    select u.id as usuario_id, t.clave, f.id as fecha_id, f.numero
    from usuarios u
    cross join fechas f
    join torneos t on t.id = f.torneo_id
    where f.deadline < now()
      and t.clave is not null
      and exists (
        select 1 from partidos p
        where p.fecha_id = f.id
          and not exists (select 1 from pronosticos pr where pr.usuario_id = u.id and pr.partido_id = p.id)
      )
    order by u.id, f.deadline, f.numero
  loop
    insert into pronosticos (usuario_id, partido_id, torneo_clave, goles_local, goles_visitante, es_auto, es_blanco)
    select r.usuario_id, p.id, r.clave, floor(random() * 5)::int, floor(random() * 5)::int, true, false
    from partidos p
    where p.fecha_id = r.fecha_id
      and not exists (select 1 from pronosticos pr where pr.usuario_id = r.usuario_id and pr.partido_id = p.id)
    on conflict (usuario_id, partido_id) do nothing;
    get diagnostics n = row_count;
    filas := filas + n;

    insert into autos_usados (usuario_id, torneo_clave, fecha_numero)
    values (r.usuario_id, r.clave, r.numero)
    on conflict (usuario_id, torneo_clave, fecha_numero) do nothing;
  end loop;

  return filas;
end;
$$;

commit;

-- Verificación: cuántas anotaciones fantasma quedan (tiene que dar 0 después de la próxima vuelta del cron, o ya).
select count(*) as fantasmas from autos_usados a
where not exists (select 1 from torneos t join fechas f on f.torneo_id = t.id and f.numero = a.fecha_numero
                  join partidos p on p.fecha_id = f.id
                  join pronosticos pr on pr.partido_id = p.id and pr.usuario_id = a.usuario_id and pr.es_auto
                  where t.clave = a.torneo_clave);
