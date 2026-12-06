-- Señal de Gol — Randoms solo en los torneos que cada uno juega (D-030)
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas). No necesita cambios en la página.
--
-- Hasta ahora el relleno cargaba pronósticos al azar a TODOS los usuarios en TODAS las fechas cerradas de TODOS los
-- torneos, los jugaran o no. Con el lanzamiento (más usuarios × 26 torneos) eso llena la base de filas que nadie mira.
-- Decisión del papá de Franco (2026-12-01): el relleno solo va a los torneos donde el usuario "juega", es decir, donde
-- cargó al menos un pronóstico a mano (cualquier fecha; los "en blanco" del relleno viejo no cuentan). Quien nunca pronosticó un torneo no recibe randoms en él.

begin;

-- Para que la pregunta "¿juega este torneo?" sea rápida.
create index if not exists pronosticos_juega_idx on public.pronosticos (usuario_id, torneo_clave) where not es_auto and not es_blanco;

-- Mismo cuerpo que en sql/36, con la condición "juega" agregada.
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
      -- Solo los torneos que juega: al menos un pronóstico propio (ni al azar ni en blanco) en ese torneo.
      and exists (select 1 from pronosticos j where j.usuario_id = u.id and j.torneo_clave = t.clave and not j.es_auto and not j.es_blanco)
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

-- Verificación 1: el índice existe.
select indexname from pg_indexes where tablename = 'pronosticos' and indexname = 'pronosticos_juega_idx';

-- Verificación 2 (solo mira): randoms YA cargados en torneos que el usuario no juega, por persona.
select u.nombre, count(distinct p.torneo_clave) as torneos, count(*) as pronosticos_al_azar
from pronosticos p join usuarios u on u.id = p.usuario_id
where (p.es_auto or p.es_blanco)
  and not exists (select 1 from pronosticos j where j.usuario_id = p.usuario_id and j.torneo_clave = p.torneo_clave and not j.es_auto and not j.es_blanco)
group by u.nombre order by 3 desc;

-- ── OPCIONAL: borrar los randoms viejos de torneos que no juega ─────────────────────────────────────────────────
-- NO correr sin que Franco y su papá lo decidan: esos randoms hoy SUMAN puntos y cambiarían las tablas de esos
-- torneos. Antes, hacer una copia (scripts/copia-seguridad.sh). Para correrlo, sacar los "--" de las 3 líneas.
-- La próxima vuelta del cron (limpiar_randoms_fantasma) borra solas las anotaciones de autos_usados que queden sueltas.
--
-- delete from pronosticos p where (p.es_auto or p.es_blanco)
--   and not exists (select 1 from pronosticos j where j.usuario_id = p.usuario_id and j.torneo_clave = p.torneo_clave and not j.es_auto and not j.es_blanco);
-- select limpiar_randoms_fantasma();
