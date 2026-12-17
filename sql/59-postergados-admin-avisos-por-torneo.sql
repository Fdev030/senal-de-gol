-- Señal de Gol — Partidos postergados, cambiar el admin de un grupo, avisos por torneo y randoms sin anular lo propio (D-061)
-- Corrido en pruebas y en producción el 2026-12-17. Va ANTES de la función avisos-push nueva y de la página.
--
-- 1. Con los 3 randoms usados, si faltaba un partido se anulaba la fecha ENTERA, también lo que el jugador había
--    cargado. Ahora solo quedan sin puntos los partidos completados al azar (lo que dice el reglamento).
-- 2. Postergar un partido (postergar_partido, solo el VIP): no toca el resto de la fecha. Ese partido cierra aparte, en
--    su horario nuevo (sin horario: queda abierto hasta que se lo pongan). Lo que cada uno cargó queda y se puede
--    cambiar hasta entonces. Si se lo habían completado al azar, ese random se saca y, si era el único de la fecha,
--    vuelve solo. Al cerrar, a quien no lo cargó se le completa al azar (gasta un random si no gastó uno en esa fecha).
-- 3. salir_de_grupo: el admin elige a qué miembro le deja el grupo antes de irse.
-- 4. avisos_preferencias.torneos_apagados (claves de torneo) y avisos.torneo_clave: la campanita tampoco muestra los
--    avisos de los torneos apagados (política avisos_ver). Los del VIP (sin torneo) los ven todos.

begin;

alter table public.partidos add column if not exists postergado boolean not null default false;
alter table public.partidos add column if not exists horario_original timestamptz;
alter table public.avisos_preferencias add column if not exists torneos_apagados text[] not null default '{}';
alter table public.avisos add column if not exists torneo_clave text;
drop policy if exists avisos_ver on public.avisos;
create policy avisos_ver on public.avisos for select to authenticated
  using ((grupo_id is null or es_miembro(grupo_id) or es_admin())
     and (torneo_clave is null or not exists (
       select 1 from public.avisos_preferencias ap
       where ap.usuario_id = (select auth.uid()) and avisos.torneo_clave = any (ap.torneos_apagados))));

CREATE OR REPLACE FUNCTION public.tabla_posiciones(p_torneo text DEFAULT NULL::text, p_fecha integer DEFAULT NULL::integer, p_grupo uuid DEFAULT NULL::uuid)
 RETURNS TABLE(usuario_id uuid, nombre text, nombre_real text, equipo_favorito text, pts integer, ap integer, ag integer, total integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
           (pr.es_blanco or (pr.es_auto and exists (select 1 from autos s where s.rn > 3 and s.usuario_id = pr.usuario_id
                                     and s.torneo_clave = pr.torneo_clave and s.fecha_numero = f.numero))) as anulado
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
$function$
;

CREATE OR REPLACE FUNCTION public.calcular_logros()
 RETURNS TABLE(usuario_id uuid, codigo text, nivel smallint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with
  -- Fechas con partidos: cierre (deadline o, si no tiene, el primer partido) y cuántos partidos tienen resultado.
  fe as (
    select f.id, t.clave as torneo, f.numero, t.total_fechas,
           coalesce(f.deadline, min(pa.horario)) as cierre,
           count(pa.id) as n_par,
           count(pa.id) filter (where pa.goles_local is not null and pa.goles_visitante is not null) as n_res
    from fechas f
    join torneos t on t.id = f.torneo_id
    join partidos pa on pa.fecha_id = f.id
    group by f.id, t.clave, f.numero, t.total_fechas, f.deadline
  ),
  fc as (
    select fe.*, row_number() over (partition by fe.torneo order by fe.cierre, fe.numero) as pos
    from fe where fe.cierre < now()
  ),
  -- Pronósticos de fechas cerradas.
  pr as (
    select p.usuario_id, p.partido_id, p.es_auto, p.es_blanco,
           p.goles_local as gl, p.goles_visitante as gv, pa.goles_local as rl, pa.goles_visitante as rv,
           fc.id as fecha_id, fc.torneo, fc.numero, coalesce(pa.horario, fc.cierre) as cuando
    from pronosticos p
    join partidos pa on pa.id = p.partido_id
    join fc on fc.id = pa.fecha_id
    where p.usuario_id is not null
  ),
  -- Pronósticos propios con resultado, con sus puntos (calcPts).
  pv as (
    select pr.*,
           case when sign(gl - gv) <> sign(rl - rv) then 0
                when gl = rl and gv = rv then case when rl + rv >= 4 then 4 else 2 end
                else 1 end as pts
    from pr
    where not es_auto and not es_blanco and rl is not null and rv is not null
  ),
  uf as (
    select pr.usuario_id, pr.fecha_id,
           count(*) filter (where not pr.es_auto and not pr.es_blanco) as propios
    from pr group by pr.usuario_id, pr.fecha_id
  ),
  ufp as (
    select pv.usuario_id, pv.fecha_id,
           count(*) filter (where pv.pts >= 2) as exactos,
           count(*) filter (where pv.pts >= 1) as aciertos
    from pv group by pv.usuario_id, pv.fecha_id
  ),
  comp as (
    select uf.usuario_id, fc.id as fecha_id, fc.torneo, fc.numero, fc.total_fechas, fc.pos, fc.n_par, fc.n_res,
           coalesce(ufp.aciertos, 0) as aciertos
    from uf
    join fc on fc.id = uf.fecha_id
    left join ufp on ufp.usuario_id = uf.usuario_id and ufp.fecha_id = uf.fecha_id
    where uf.propios = fc.n_par
  ),
  -- Fechas completas seguidas de un mismo torneo (islas de posiciones consecutivas).
  seguidas as (
    select c.usuario_id, c.torneo, c.pos - row_number() over (partition by c.usuario_id, c.torneo order by c.pos) as isla
    from comp c
  ),
  -- Partidos seguidos sumando puntos (en el orden en que se jugaron, todos los torneos).
  orden as (
    select pv.usuario_id, pv.pts,
           row_number() over (partition by pv.usuario_id order by pv.cuando, pv.partido_id) as n
    from pv
  ),
  racha as (
    select o.usuario_id, o.n - row_number() over (partition by o.usuario_id order by o.n) as isla
    from orden o where o.pts > 0
  ),
  -- Grupos: miembros (con el creador) y los de 3 jugadores o más.
  miembros as (
    select m.grupo_id, m.usuario_id from grupo_miembros m where m.usuario_id is not null
    union
    select g.id, g.creador_id from grupos g where g.creador_id is not null
  ),
  grupos_ok as (
    select mi.grupo_id from miembros mi group by mi.grupo_id having count(distinct mi.usuario_id) >= 3
  ),
  -- Tablas por fecha (general = grupo_id null), con las mismas cuentas de randoms que tabla_posiciones.
  alc as (
    select null::uuid as grupo_id
    union all
    select go.grupo_id from grupos_ok go
  ),
  au as (
    select x.grupo_id, x.usuario_id, x.torneo_clave, x.fecha_numero,
           row_number() over (partition by x.grupo_id, x.usuario_id, x.torneo_clave, x.seg order by x.creado_en, x.fecha_numero) as rn
    from (
      select alc.grupo_id, a.usuario_id, a.torneo_clave, a.fecha_numero, a.creado_en,
             (select count(*) from renovaciones_randoms r
               where r.usuario_id = a.usuario_id and r.torneo_clave = a.torneo_clave
                 and r.grupo_id is not distinct from alc.grupo_id and r.creado_en < a.creado_en) as seg
      from autos_usados a
      join alc on alc.grupo_id is null
               or exists (select 1 from miembros mi where mi.grupo_id = alc.grupo_id and mi.usuario_id = a.usuario_id)
    ) x
  ),
  ps as (
    select alc.grupo_id, pr.usuario_id, pr.fecha_id,
           sum(case when sign(pr.gl - pr.gv) <> sign(pr.rl - pr.rv) then 0
                    when pr.gl = pr.rl and pr.gv = pr.rv then case when pr.rl + pr.rv >= 4 then 4 else 2 end
                    else 1 end) as pts
    from pr
    join fc on fc.id = pr.fecha_id and fc.n_res = fc.n_par
    join alc on alc.grupo_id is null
             or exists (select 1 from miembros mi where mi.grupo_id = alc.grupo_id and mi.usuario_id = pr.usuario_id)
    where not pr.es_blanco
      and not (pr.es_auto and exists (select 1 from au where au.grupo_id is not distinct from alc.grupo_id and au.usuario_id = pr.usuario_id
                        and au.torneo_clave = pr.torneo and au.fecha_numero = pr.numero and au.rn > 3))
    group by alc.grupo_id, pr.usuario_id, pr.fecha_id
  ),
  ganadores as (
    select ps.grupo_id, ps.usuario_id
    from ps
    join (select grupo_id, fecha_id, max(pts) as mx from ps group by grupo_id, fecha_id) m
      on m.grupo_id is not distinct from ps.grupo_id and m.fecha_id = ps.fecha_id
    where ps.pts = m.mx and m.mx > 0
  ),
  -- Valor de cada medida por jugador; el nivel sale de comparar con el umbral del catálogo.
  medidas (usuario_id, codigo, valor) as (
    select c.usuario_id, 'debut', count(*) from comp c group by c.usuario_id
    union all
    select c.usuario_id, 'veterano', count(*) from comp c group by c.usuario_id
    union all
    select s.usuario_id, 'sin_faltazos', max(s.n) from (
      select se.usuario_id, count(*) as n from seguidas se group by se.usuario_id, se.torneo, se.isla) s
    group by s.usuario_id
    union all
    select t.usuario_id, 'punta_a_punta', count(*) from (
      select c.usuario_id, c.torneo from comp c
      where c.total_fechas > 0 and c.numero between 1 and c.total_fechas
      group by c.usuario_id, c.torneo, c.total_fechas
      having count(distinct c.numero) = c.total_fechas) t
    group by t.usuario_id
    union all
    select pv.usuario_id, 'primer_exacto', count(*) from pv where pv.pts >= 2 group by pv.usuario_id
    union all
    select pv.usuario_id, 'golazo', count(*) from pv where pv.pts = 4 group by pv.usuario_id
    union all
    select ufp.usuario_id, 'tres_de_tres', max(ufp.exactos) from ufp group by ufp.usuario_id
    union all
    select c.usuario_id, 'fecha_perfecta', count(*) from comp c
    where c.n_par >= 5 and c.n_res = c.n_par and c.aciertos = c.n_par group by c.usuario_id
    union all
    select r.usuario_id, 'en_racha', max(r.n) from (
      select ra.usuario_id, count(*) as n from racha ra group by ra.usuario_id, ra.isla) r
    group by r.usuario_id
    union all
    select g.usuario_id, 'ganador_fecha', count(*) from ganadores g where g.grupo_id is null group by g.usuario_id
    union all
    select g.usuario_id, 'rey_grupo', count(*) from ganadores g where g.grupo_id is not null group by g.usuario_id
    union all
    select g.creador_id, 'fundador', count(*) from grupos g join grupos_ok go on go.grupo_id = g.id
    where g.creador_id is not null group by g.creador_id
    union all
    select g.creador_id, 'convocador', count(distinct m.usuario_id) from grupos g
    join grupos_ok go on go.grupo_id = g.id
    join grupo_miembros m on m.grupo_id = g.id and m.usuario_id is not null and m.usuario_id <> g.creador_id
    where g.creador_id is not null group by g.creador_id
    union all
    select p.usuario_id, 'podio', max(p.valor) from (
      select t.primer_id as usuario_id, 3 as valor, t.grupo_id from temporadas t where t.primer_id is not null
      union all
      select t.segundo_id, 2, t.grupo_id from temporadas t where t.segundo_id is not null
      union all
      select t.tercer_id, 1, t.grupo_id from temporadas t where t.tercer_id is not null) p
    where p.grupo_id is null or p.grupo_id in (select go.grupo_id from grupos_ok go)
    group by p.usuario_id
  )
  select md.usuario_id, c.codigo, c.nivel
  from medidas md
  join logros_catalogo c on c.codigo = md.codigo and md.valor >= c.umbral
  where exists (select 1 from usuarios u where u.id = md.usuario_id);
$function$
;

CREATE OR REPLACE FUNCTION public.partido_cerrado(p uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select case when f.deadline is not null and not pa.postergado then f.deadline <= now()
                               else pa.goles_local is not null or coalesce(pa.horario <= now(), false) end
                   from partidos pa join fechas f on f.id = pa.fecha_id where pa.id = p), false)
$function$
;

CREATE OR REPLACE FUNCTION public.rellenar_randoms()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
          -- Postergado: se completa recién cuando cierra ese partido (D-061).
          and (not p.postergado or p.goles_local is not null or coalesce(p.horario <= now(), false))
          and not exists (select 1 from pronosticos pr where pr.usuario_id = u.id and pr.partido_id = p.id)
      )
    order by u.id, f.deadline, f.numero
  loop
    insert into pronosticos (usuario_id, partido_id, torneo_clave, goles_local, goles_visitante, es_auto, es_blanco)
    select r.usuario_id, p.id, r.clave, floor(random() * 5)::int, floor(random() * 5)::int, true, false
    from partidos p
    where p.fecha_id = r.fecha_id
      and p.created_at <= r.deadline
      and (not p.postergado or p.goles_local is not null or coalesce(p.horario <= now(), false))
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
$function$
;

create or replace function public.postergar_partido(p_partido uuid, p_horario timestamptz default null)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  p partidos%rowtype;
  n integer;
begin
  if not es_admin() then raise exception 'Solo el Admin VIP'; end if;
  -- Que no se cruce con el relleno de randoms.
  perform pg_advisory_xact_lock(hashtext('rellenar_randoms'));
  select * into p from partidos where id = p_partido for update;
  if p.id is null then raise exception 'Ese partido no existe'; end if;
  if p.goles_local is not null then raise exception 'Ese partido ya tiene resultado: borralo antes de postergarlo'; end if;
  if p_horario is not null and p_horario <= now() then raise exception 'El horario nuevo tiene que ser más adelante'; end if;
  update partidos set postergado = true, horario = p_horario,
         horario_original = case when p.postergado then p.horario_original else p.horario end
  where id = p_partido;
  delete from pronosticos where partido_id = p_partido and (es_auto or es_blanco);
  get diagnostics n = row_count;
  perform limpiar_randoms_fantasma();
  return n; -- cuántos randoms se sacaron
end;
$function$;
revoke execute on function public.postergar_partido(uuid, timestamptz) from public, anon;
grant execute on function public.postergar_partido(uuid, timestamptz) to authenticated;

-- Si se postergó por error: vuelve a cerrar con su fecha, con el horario que tenía.
create or replace function public.quitar_postergacion(p_partido uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not es_admin() then raise exception 'Solo el Admin VIP'; end if;
  update partidos set postergado = false, horario = horario_original, horario_original = null where id = p_partido and postergado;
  if not found then raise exception 'Ese partido no está postergado'; end if;
end;
$function$;
revoke execute on function public.quitar_postergacion(uuid) from public, anon;
grant execute on function public.quitar_postergacion(uuid) to authenticated;

create or replace function public.salir_de_grupo(p_grupo uuid, p_nuevo_admin uuid default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  yo uuid := auth.uid();
  g grupos%rowtype;
begin
  if yo is null then raise exception 'Sin sesión'; end if;
  select * into g from grupos where id = p_grupo for update;
  if g.id is null then raise exception 'Ese grupo ya no existe'; end if;
  if g.creador_id is distinct from yo and not exists (select 1 from grupo_miembros where grupo_id = p_grupo and usuario_id = yo) then
    raise exception 'No sos miembro de ese grupo';
  end if;
  if es_admin_grupo(p_grupo) then
    if p_nuevo_admin is null or p_nuevo_admin = yo
       or not exists (select 1 from grupo_miembros where grupo_id = p_grupo and usuario_id = p_nuevo_admin) then
      raise exception 'Elegí a un miembro del grupo como nuevo admin';
    end if;
    update grupo_miembros set is_admin = true where grupo_id = p_grupo and usuario_id = p_nuevo_admin;
    update grupos set creador_id = p_nuevo_admin where id = p_grupo;
  end if;
  delete from grupo_miembros where grupo_id = p_grupo and usuario_id = yo;
end;
$function$;
revoke execute on function public.salir_de_grupo(uuid, uuid) from public, anon;
grant execute on function public.salir_de_grupo(uuid, uuid) to authenticated;

commit;

-- Verificación: las tres tienen que dar true.
select (select count(*) = 2 from information_schema.columns where table_schema = 'public' and column_name in ('postergado', 'torneos_apagados')) as columnas,
       (select count(*) = 3 from pg_proc where proname in ('postergar_partido', 'quitar_postergacion', 'salir_de_grupo')) as funciones,
       position('not pa.postergado' in pg_get_functiondef('public.partido_cerrado'::regproc)) > 0 as cierre;
