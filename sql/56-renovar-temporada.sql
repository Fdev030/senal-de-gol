-- Señal de Gol — Renovar la temporada de un torneo (D-052)
-- Ejecutar a mano (primero en la base de pruebas). Va ANTES de la página nueva y de la función tabla-publica nueva.
--
-- Cada torneo ("Torneo Apertura", "Premier League"...) no tiene año: la tabla suma todas sus fechas. Al terminar una
-- temporada, el Admin VIP la renueva desde su panel (decisión de Franco, 2026-12-12):
--   * todo lo jugado (fechas, partidos, pronósticos, randoms usados y renovaciones de randoms) pasa a un torneo
--     archivado nuevo, por ejemplo "Torneo Apertura 2026" (torneos.archivo_de = el torneo de siempre);
--   * el torneo de siempre queda vacío: la tabla vuelve a cero para todos (también en los grupos) y las fechas
--     arrancan de nuevo en la 1. Grupos, sponsors y chats siguen apuntando a él, sin tocar nada;
--   * si el VIP lo pide, se guarda el podio general (lo elige él, con la tabla final propuesta) y el de cada grupo
--     (calculado acá) en el Salón de la fama (tabla temporadas);
--   * cualquiera puede ver la tabla de una temporada vieja (selector de temporada en Estadísticas).
-- Además: la tabla "Todos" cuenta solo las temporadas actuales, los grupos Pro ven las temporadas viejas de sus
-- torneos, y los randoms siguen yendo a quien jugó la temporada anterior aunque todavía no pronosticó la nueva.

begin;

-- 1. Torneos archivados --------------------------------------------------------------------------------------------
alter table public.torneos add column if not exists archivo_de uuid references public.torneos(id) on delete set null;
alter table public.torneos add column if not exists temporada text;
create index if not exists torneos_archivo_de_idx on public.torneos (archivo_de) where archivo_de is not null;
comment on column public.torneos.archivo_de is 'Temporada archivada de este torneo (D-052). Null = torneo de siempre.';
comment on column public.torneos.temporada is 'Nombre de la temporada archivada, por ejemplo 2026 (D-052).';

-- 2. Renovar -------------------------------------------------------------------------------------------------------
create or replace function public.renovar_torneo(
  p_torneo uuid,
  p_temporada text,
  p_guardar_podio boolean default true,
  p_primer uuid default null,
  p_segundo uuid default null,
  p_tercer uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t torneos%rowtype;
  v_temp text := regexp_replace(btrim(coalesce(p_temporada, '')), '\s+', ' ', 'g');
  base text;
  nueva text;
  i integer := 1;
  arch uuid;
  n_fechas integer;
  n_pron integer := 0;
  n_grupos integer := 0;
  anio_t integer;
  g record;
  ids uuid[];
  ptos integer[];
  tabla_gral jsonb;
begin
  if not es_admin() then raise exception 'Solo el Admin VIP puede renovar un torneo'; end if;
  -- Que el relleno de randoms no corra en el medio.
  perform pg_advisory_xact_lock(hashtext('rellenar_randoms'));

  select * into t from torneos where id = p_torneo for update;
  if not found then raise exception 'No existe ese torneo'; end if;
  if t.archivo_de is not null then raise exception 'Esa ya es una temporada archivada'; end if;
  if length(v_temp) < 2 or length(v_temp) > 30 then raise exception 'Poné el nombre de la temporada que termina (por ejemplo: 2026)'; end if;
  if exists (select 1 from torneos a where a.archivo_de = t.id and lower(a.temporada) = lower(v_temp)) then
    raise exception 'Ya hay una temporada "%" de este torneo', v_temp;
  end if;
  select count(*) into n_fechas from fechas where torneo_id = t.id;
  if n_fechas = 0 then raise exception 'Este torneo no tiene fechas: no hay nada que renovar'; end if;
  if (p_primer is not null and (p_primer = p_segundo or p_primer = p_tercer)) or (p_segundo is not null and p_segundo = p_tercer) then
    raise exception 'Un jugador no puede estar dos veces en el podio';
  end if;
  anio_t := coalesce(substring(v_temp from '(\d{4})')::integer, extract(year from now())::integer);

  -- Podios, con la tabla de antes de mover nada.
  if p_guardar_podio then
    if p_primer is not null then
      select coalesce(jsonb_object_agg(x.usuario_id, x.pts), '{}'::jsonb) into tabla_gral from tabla_posiciones(t.clave) x;
      insert into temporadas (nombre, torneo_id, grupo_id, anio, primer_id, segundo_id, tercer_id, primer_pts, segundo_pts, tercer_pts)
      values (t.nombre || ' ' || v_temp, t.id, null, anio_t, p_primer, p_segundo, p_tercer,
              coalesce((tabla_gral ->> p_primer::text)::int, 0),
              coalesce((tabla_gral ->> p_segundo::text)::int, 0),
              coalesce((tabla_gral ->> p_tercer::text)::int, 0));
    end if;
    -- Cada grupo que juega este torneo: los 3 primeros de su tabla. A igualdad de puntos desempatan los resultados
    -- exactos, después los aciertos y, si siguen iguales, el orden alfabético.
    for g in
      select gr.id, gr.nombre from grupos gr
      where not es_pro(gr.id) or gr.torneos is null or cardinality(gr.torneos) = 0 or t.clave = any (gr.torneos)
    loop
      select array_agg(x.usuario_id order by x.pts desc, x.ag desc, x.ap desc, x.nombre),
             array_agg(x.pts order by x.pts desc, x.ag desc, x.ap desc, x.nombre)
        into ids, ptos
      from (select * from tabla_posiciones(t.clave, null, g.id) y where y.total > 0
            order by y.pts desc, y.ag desc, y.ap desc, y.nombre limit 3) x;
      if ids is not null then
        insert into temporadas (nombre, torneo_id, grupo_id, anio, primer_id, segundo_id, tercer_id, primer_pts, segundo_pts, tercer_pts)
        values (t.nombre || ' ' || v_temp || ' · ' || g.nombre, t.id, g.id, anio_t, ids[1], ids[2], ids[3],
                coalesce(ptos[1], 0), coalesce(ptos[2], 0), coalesce(ptos[3], 0));
        n_grupos := n_grupos + 1;
      end if;
    end loop;
  end if;

  -- Torneo archivado: misma configuración, oculto, con una clave nueva.
  base := t.clave || '_' || coalesce(nullif(regexp_replace(lower(v_temp), '[^a-z0-9]+', '', 'g'), ''), to_char(now(), 'YYYYMMDD'));
  nueva := base;
  while exists (select 1 from torneos where clave = nueva) loop
    i := i + 1;
    nueva := base || '_' || i;
  end loop;
  insert into torneos (clave, nombre, icono, total_fechas, label_fecha, orden, visible, archivo_de, temporada)
  values (nueva, t.nombre || ' ' || v_temp, t.icono,
          greatest(coalesce(t.total_fechas, 0), (select max(numero) from fechas where torneo_id = t.id)),
          t.label_fecha, t.orden, false, t.id, v_temp)
  returning id into arch;

  -- Mover la temporada que termina.
  update pronosticos pr set torneo_clave = nueva
  from partidos pa join fechas f on f.id = pa.fecha_id
  where pr.partido_id = pa.id and f.torneo_id = t.id;
  get diagnostics n_pron = row_count;
  update fechas set torneo_id = arch where torneo_id = t.id;
  update autos_usados set torneo_clave = nueva where torneo_clave = t.clave;
  update renovaciones_randoms set torneo_clave = nueva where torneo_clave = t.clave;

  return jsonb_build_object('ok', true, 'archivo', nueva, 'nombre', t.nombre || ' ' || v_temp,
                            'fechas', n_fechas, 'pronosticos', n_pron, 'podios_grupo', n_grupos);
end;
$$;
revoke execute on function public.renovar_torneo(uuid, text, boolean, uuid, uuid, uuid) from public, anon;
grant execute on function public.renovar_torneo(uuid, text, boolean, uuid, uuid, uuid) to authenticated;

-- 3. Tabla de posiciones: "Todos" sin temporadas archivadas; grupos Pro con las temporadas viejas de sus torneos ---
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
         coalesce(sum(case when sign(v.pl - v.pv) <> sign(v.rl - v.rv) then 0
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

-- 4. Randoms: no rellenar temporadas archivadas; "juega" también por la temporada anterior -------------------------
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
    select u.id as usuario_id, t.clave, f.id as fecha_id, f.numero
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
$function$;

commit;

-- Verificación
select proname from pg_proc where proname in ('renovar_torneo', 'tabla_posiciones', 'rellenar_randoms') order by 1;
select column_name from information_schema.columns where table_name = 'torneos' and column_name in ('archivo_de', 'temporada');
