-- Señal de Gol — Tabla de posiciones por año (D-065): "Todos los torneos" de un año, archivados incluidos.
-- Agrega p_anio (opcional) a tabla_posiciones. Sin p_anio funciona igual que antes, así que la página vieja sigue andando.
-- Ejecutar ANTES de publicar la página nueva. No cambia datos.

begin;
drop function if exists public.tabla_posiciones(text, integer, uuid);
CREATE OR REPLACE FUNCTION public.tabla_posiciones(p_torneo text DEFAULT NULL::text, p_fecha integer DEFAULT NULL::integer, p_grupo uuid DEFAULT NULL::uuid, p_anio integer DEFAULT NULL::integer)
 RETURNS TABLE(usuario_id uuid, nombre text, nombre_real text, equipo_favorito text, pts integer, ap integer, ag integer, total integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
declare
  elegidos text[];
  con_real boolean := p_grupo is not null or es_admin();  -- nombre real: solo dentro del grupo (D-063)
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
  -- D-065: con un año (y sin torneo) cuentan todos los torneos, también los archivados, pero solo los partidos de ese año.
  if p_torneo is null and p_anio is null then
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
           (pr.es_blanco or (pr.es_auto and exists (select 1 from autos s where s.rn > 3 and s.usuario_id = pr.usuario_id
                                     and s.torneo_clave = pr.torneo_clave and s.fecha_numero = f.numero))) as anulado
    from pronosticos pr
    join partidos pa on pa.id = pr.partido_id
    join fechas f on f.id = pa.fecha_id
    where pr.usuario_id in (select id from gente) and (p_torneo is null or pr.torneo_clave = p_torneo)
      and (p_anio is null or extract(year from coalesce(pa.horario, f.deadline, pa.created_at) at time zone 'America/Argentina/Buenos_Aires') = p_anio)
      and (elegidos is null or pr.torneo_clave = any (elegidos))
      and not (pr.torneo_clave = any (archivadas))
  ),
  validos as (
    select * from preds
    where not anulado and rl is not null and rv is not null and (p_fecha is null or numero = p_fecha)
  )
  select g.id, g.nombre, case when con_real then g.nombre_real end, g.equipo_favorito,
         coalesce(sum(case when v.usuario_id is null then 0
                           when sign(v.pl - v.pv) <> sign(v.rl - v.rv) then 0
                           when v.pl = v.rl and v.pv = v.rv then case when v.rl + v.rv >= 4 then 4 else 2 end
                           else 1 end), 0)::int,
         (count(*) filter (where sign(v.pl - v.pv) = sign(v.rl - v.rv)))::int,
         (count(*) filter (where v.pl = v.rl and v.pv = v.rv))::int,
         count(v.usuario_id)::int
  from gente g
  left join validos v on v.usuario_id = g.id
  -- Están todos, con 0 si no jugaron (D-062). Quedan afuera las cuentas borradas sin pronósticos y, en una temporada
  -- archivada, quienes no la jugaron (pueden haberse registrado después).
  where exists (select 1 from preds p where p.usuario_id = g.id)
     or (g.nombre not like 'eliminado-%' and p_anio is null
         and not exists (select 1 from torneos a where a.clave = p_torneo and a.archivo_de is not null))
  group by g.id, g.nombre, g.nombre_real, g.equipo_favorito
  order by 5 desc, 2;
end;
$function$
;
revoke execute on function public.tabla_posiciones(text, integer, uuid, integer) from public, anon;
grant execute on function public.tabla_posiciones(text, integer, uuid, integer) to authenticated, service_role;

-- Años con partidos jugados, para el selector de la tabla.
create or replace function public.anios_jugados()
returns setof integer
language sql
stable security definer
set search_path to 'public'
as $$
  select distinct extract(year from coalesce(p.horario, f.deadline, p.created_at) at time zone 'America/Argentina/Buenos_Aires')::int
  from partidos p join fechas f on f.id = p.fecha_id where p.goles_local is not null order by 1 desc;
$$;
revoke execute on function public.anios_jugados() from public, anon;
grant execute on function public.anios_jugados() to authenticated;
commit;
