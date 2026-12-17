-- Señal de Gol — Randoms justos para quien se suma tarde y fechas sin horario de cierre
-- Corrido en pruebas y en producción el 2026-12-17 (con copia previa; las tablas de posiciones quedaron iguales).
--
-- 1. El relleno cargaba al azar TODAS las fechas ya cerradas del torneo a quien se sumaba con el torneo empezado: le
--    gastaba los 3 randoms en el momento y le sumaba puntos de partidos ya jugados. Ahora solo se rellenan las fechas
--    que cerraron después de su primer pronóstico propio en ese torneo (o en una temporada archivada, D-052).
-- 2. Un partido agregado después del cierre gastaba un random a quienes habían cargado todo. Ahora no se rellena.
-- 3. Una fecha sin horario de cierre quedaba abierta para siempre, aun con los resultados cargados: se podía copiar el
--    resultado y sumar. Ahora, sin horario de cierre, cada partido se cierra al empezar o al tener resultado.
-- 4. La tabla le daba 1 punto a quien todavía no tenía ningún partido contado (la cuenta tomaba "sin datos" como acierto).
-- No cambia ningún pronóstico ya cargado.

begin;

create or replace function public.rellenar_randoms()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  r record;
  filas integer := 0;
  n integer;
begin
  perform pg_advisory_xact_lock(hashtext('rellenar_randoms'));
  perform limpiar_randoms_fantasma();

  for r in
    select u.id as usuario_id, t.clave, f.id as fecha_id, f.numero, f.deadline
    from usuarios u
    cross join fechas f
    join torneos t on t.id = f.torneo_id
    where f.deadline < now()
      and t.clave is not null
      and t.archivo_de is null
      -- Solo los torneos que juega: al menos un pronóstico propio (ni al azar ni en blanco) en ese torneo o en una
      -- temporada archivada de ese torneo (D-052).
      and exists (select 1 from pronosticos j where j.usuario_id = u.id and not j.es_auto and not j.es_blanco
                    and (j.torneo_clave = t.clave
                         or j.torneo_clave in (select a.clave from torneos a where a.archivo_de = t.id)))
      -- Solo las fechas que cerraron después de que empezó a jugar ese torneo (su primer pronóstico propio).
      and f.deadline > (select min(j.created_at) from pronosticos j where j.usuario_id = u.id and not j.es_auto and not j.es_blanco
                          and (j.torneo_clave = t.clave
                               or j.torneo_clave in (select a.clave from torneos a where a.archivo_de = t.id)))
      and exists (
        select 1 from partidos p
        where p.fecha_id = f.id
          and p.created_at <= f.deadline -- agregado después del cierre: nadie pudo pronosticarlo
          and not exists (select 1 from pronosticos pr where pr.usuario_id = u.id and pr.partido_id = p.id)
      )
    order by u.id, f.deadline, f.numero
  loop
    insert into pronosticos (usuario_id, partido_id, torneo_clave, goles_local, goles_visitante, es_auto, es_blanco)
    select r.usuario_id, p.id, r.clave, floor(random() * 5)::int, floor(random() * 5)::int, true, false
    from partidos p
    where p.fecha_id = r.fecha_id
      and p.created_at <= r.deadline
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
$function$;

create or replace function public.partido_cerrado(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select case when f.deadline is not null then f.deadline <= now()
                               else pa.goles_local is not null or coalesce(pa.horario <= now(), false) end
                   from partidos pa join fechas f on f.id = pa.fecha_id where pa.id = p), false)
$$;

-- Mismo cuerpo que en sql/56, con la línea "v.usuario_id is null" agregada.
create or replace function public.tabla_posiciones(p_torneo text default null, p_fecha integer default null, p_grupo uuid default null)
returns table(usuario_id uuid, nombre text, nombre_real text, equipo_favorito text, pts integer, ap integer, ag integer, total integer)
language plpgsql
stable security definer
set search_path to 'public'
as $function$
#variable_conflict use_column
declare
  elegidos text[];
  archivadas text[];
begin
  if auth.uid() is null and coalesce(auth.role(), '') <> 'service_role' then raise exception 'Tenés que iniciar sesión'; end if;
  if p_grupo is not null and auth.uid() is not null and not (es_miembro(p_grupo) or es_admin()) then
    raise exception 'No sos miembro de ese grupo';
  end if;
  if p_grupo is not null and es_pro(p_grupo) then
    select gr.torneos into elegidos from grupos gr where gr.id = p_grupo;
    -- D-052: las temporadas archivadas de los torneos elegidos también cuentan como elegidas.
    if elegidos is not null then
      elegidos := elegidos || array(select a.clave from torneos a join torneos v on v.id = a.archivo_de where v.clave = any (elegidos));
    end if;
  end if;
  -- D-052: sin torneo elegido ("Todos") solo cuentan las temporadas actuales.
  if p_torneo is null then
    archivadas := array(select a.clave from torneos a where a.archivo_de is not null);
  else
    archivadas := '{}';
  end if;

  return query
  with gente as (
    select u.id, u.nombre, u.nombre_real, u.equipo_favorito from usuarios u
    where p_grupo is null
       or exists (select 1 from grupo_miembros m where m.grupo_id = p_grupo and m.usuario_id = u.id)
       or exists (select 1 from grupos g where g.id = p_grupo and g.creador_id = u.id)
  ),
  autos as (
    select a.usuario_id, a.torneo_clave, a.fecha_numero,
           row_number() over (partition by a.usuario_id, a.torneo_clave, a.seg order by a.creado_en, a.fecha_numero) as rn
    from (
      select x.*, (select count(*) from renovaciones_randoms r
                   where r.usuario_id = x.usuario_id and r.torneo_clave = x.torneo_clave
                     and r.grupo_id is not distinct from p_grupo and r.creado_en < x.creado_en) as seg
      from autos_usados x
      where x.usuario_id in (select id from gente) and (p_torneo is null or x.torneo_clave = p_torneo)
        and (elegidos is null or x.torneo_clave = any (elegidos))
        and not (x.torneo_clave = any (archivadas))
    ) a
  ),
  preds as (
    select pr.usuario_id, pr.goles_local as pl, pr.goles_visitante as pv,
           pa.goles_local as rl, pa.goles_visitante as rv, f.numero,
           (pr.es_blanco or exists (select 1 from autos s where s.rn > 3 and s.usuario_id = pr.usuario_id
                                     and s.torneo_clave = pr.torneo_clave and s.fecha_numero = f.numero)) as anulado
    from pronosticos pr
    join partidos pa on pa.id = pr.partido_id
    join fechas f on f.id = pa.fecha_id
    where pr.usuario_id in (select id from gente) and (p_torneo is null or pr.torneo_clave = p_torneo)
      and (elegidos is null or pr.torneo_clave = any (elegidos))
      and not (pr.torneo_clave = any (archivadas))
  ),
  validos as (
    select * from preds
    where not anulado and rl is not null and rv is not null and (p_fecha is null or numero = p_fecha)
  )
  select g.id, g.nombre, g.nombre_real, g.equipo_favorito,
         coalesce(sum(case when v.usuario_id is null then 0
                           when sign(v.pl - v.pv) <> sign(v.rl - v.rv) then 0
                           when v.pl = v.rl and v.pv = v.rv then case when v.rl + v.rv >= 4 then 4 else 2 end
                           else 1 end), 0)::int,
         (count(*) filter (where sign(v.pl - v.pv) = sign(v.rl - v.rv)))::int,
         (count(*) filter (where v.pl = v.rl and v.pv = v.rv))::int,
         count(v.usuario_id)::int
  from gente g
  join (select distinct p.usuario_id from preds p) con on con.usuario_id = g.id
  left join validos v on v.usuario_id = g.id
  group by g.id, g.nombre, g.nombre_real, g.equipo_favorito
  order by 5 desc, 2;
end;
$function$;

commit;

-- Verificación: las tres tienen que dar true.
select position('p.created_at <= f.deadline' in prosrc) > 0 as relleno_ok from pg_proc where proname = 'rellenar_randoms';
select position('goles_local is not null' in prosrc) > 0 as cierre_ok from pg_proc where proname = 'partido_cerrado';
select position('v.usuario_id is null' in prosrc) > 0 as tabla_ok from pg_proc where proname = 'tabla_posiciones';
