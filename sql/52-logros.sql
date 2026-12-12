-- Señal de Gol — Logros (D-048)
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas), DESPUÉS de publicar la función avisos-push
-- nueva (si no, los avisos de logros quedan esperando hasta que la función los entienda; no se pierden).
--
-- Cómo funciona:
--   * logros_catalogo: la lista de logros y niveles (1 bronce, 2 plata, 3 oro) con el umbral de cada uno. La leen la
--     página (tarjeta de jugador) y la función avisos-push (texto del aviso).
--   * calcular_logros(): calcula, para todos, qué logros corresponden según los datos actuales. Una sola consulta.
--   * revisar_logros(avisar): guarda los logros nuevos en logros_usuario. Corre cada 10 minutos (cron), pero solo
--     recalcula si cambió algo (resultados, pronósticos, grupos, temporadas, fechas cerradas, randoms).
--     Los logros ganados no se sacan nunca (aunque después se corrija un resultado).
--   * Al instalar se calcula todo hacia atrás SIN avisar (los que ya juegan arrancan con lo que ganaron).
--   * Aviso opcional: avisos_preferencias.logros (se apaga en 🔔 Avisos).
--
-- Reglas (las mismas del reglamento):
--   * Fecha completa: fecha cerrada con todos sus partidos cargados por el jugador (ni random 🎲 ni sin puntos).
--     El botón 🎲 Aleatorio cuenta como cargado a mano (se guarda igual).
--   * Puntería: solo pronósticos propios (no los random) de partidos con resultado.
--   * Ganador de fecha / Rey del grupo: más puntos en una fecha con todos los resultados cargados, con las mismas
--     cuentas que la tabla (tabla_posiciones, sql/34); con empate ganan todos; hace falta sumar más de 0.
--   * Logros de grupo: solo grupos de 3 jugadores o más (miembros + creador).
--   * Podio: campeón = oro (y también plata y bronce), 2° = plata (y bronce), 3° = bronce.

begin;

-- 1. Catálogo
create table if not exists public.logros_catalogo (
  codigo text not null,
  nivel smallint not null check (nivel between 1 and 3),
  umbral integer not null,
  categoria text not null,
  emoji text not null,
  nombre text not null,
  descripcion text not null,
  orden integer not null,
  primary key (codigo, nivel)
);
alter table public.logros_catalogo enable row level security;
drop policy if exists logros_catalogo_ver on public.logros_catalogo;
create policy logros_catalogo_ver on public.logros_catalogo for select to authenticated using (true);
revoke all on public.logros_catalogo from anon, authenticated;
grant select on public.logros_catalogo to authenticated;

insert into public.logros_catalogo (codigo, nivel, umbral, categoria, emoji, nombre, descripcion, orden) values
  ('debut',          1,   1, 'constancia', '🎟️', 'Debut',            'Completá tu primera fecha.', 10),
  ('sin_faltazos',   1,   5, 'constancia', '📅', 'Sin faltazos',     '5 fechas completas seguidas de un mismo torneo.', 20),
  ('sin_faltazos',   2,  10, 'constancia', '📅', 'Sin faltazos',     '10 fechas completas seguidas de un mismo torneo.', 20),
  ('sin_faltazos',   3,  20, 'constancia', '📅', 'Sin faltazos',     '20 fechas completas seguidas de un mismo torneo.', 20),
  ('veterano',       1,  25, 'constancia', '🧱', 'Veterano',         '25 fechas completas en total.', 30),
  ('veterano',       2,  50, 'constancia', '🧱', 'Veterano',         '50 fechas completas en total.', 30),
  ('veterano',       3, 100, 'constancia', '🧱', 'Veterano',         '100 fechas completas en total.', 30),
  ('punta_a_punta',  3,   1, 'constancia', '🏁', 'De punta a punta', 'Completá todas las fechas de un torneo en una temporada.', 40),
  ('primer_exacto',  1,   1, 'punteria',   '🎯', 'Primer exacto',    'Acertá tu primer resultado exacto.', 50),
  ('golazo',         1,   1, 'punteria',   '💥', 'Golazo',           'Acertá el resultado exacto de un partido con 4 goles o más.', 60),
  ('golazo',         2,   5, 'punteria',   '💥', 'Golazo',           'Acertá 5 resultados exactos de partidos con 4 goles o más.', 60),
  ('golazo',         3,  15, 'punteria',   '💥', 'Golazo',           'Acertá 15 resultados exactos de partidos con 4 goles o más.', 60),
  ('tres_de_tres',   2,   3, 'punteria',   '🔮', 'Tres de tres',     'Acertá 3 resultados exactos o más en una misma fecha.', 70),
  ('fecha_perfecta', 3,   1, 'punteria',   '✨', 'Fecha perfecta',   'Sumá puntos en todos los partidos de una fecha completa (mínimo 5 partidos).', 80),
  ('en_racha',       1,   5, 'punteria',   '🔥', 'En racha',         '5 partidos seguidos sumando puntos.', 90),
  ('en_racha',       2,   8, 'punteria',   '🔥', 'En racha',         '8 partidos seguidos sumando puntos.', 90),
  ('en_racha',       3,  12, 'punteria',   '🔥', 'En racha',         '12 partidos seguidos sumando puntos.', 90),
  ('ganador_fecha',  2,   1, 'punteria',   '🥇', 'Ganador de fecha', 'Hacé más puntos que todos en una fecha de la tabla general.', 100),
  ('fundador',       1,   1, 'grupo',      '🏗️', 'Fundador',         'Creá un grupo que llegue a 3 jugadores.', 110),
  ('convocador',     1,   5, 'grupo',      '📣', 'Convocador',       '5 jugadores se sumaron a grupos que creaste.', 120),
  ('convocador',     2,  15, 'grupo',      '📣', 'Convocador',       '15 jugadores se sumaron a grupos que creaste.', 120),
  ('convocador',     3,  40, 'grupo',      '📣', 'Convocador',       '40 jugadores se sumaron a grupos que creaste.', 120),
  ('rey_grupo',      1,   1, 'grupo',      '👑', 'Rey del grupo',    'Ganá una fecha en uno de tus grupos.', 130),
  ('podio',          1,   1, 'grupo',      '🏆', 'Podio',            'Terminá 3° en una temporada (general o de grupo).', 140),
  ('podio',          2,   2, 'grupo',      '🏆', 'Podio',            'Terminá 2° en una temporada (general o de grupo).', 140),
  ('podio',          3,   3, 'grupo',      '🏆', 'Podio',            'Salí campeón de una temporada (general o de grupo).', 140)
on conflict (codigo, nivel) do update set
  umbral = excluded.umbral, categoria = excluded.categoria, emoji = excluded.emoji, nombre = excluded.nombre,
  descripcion = excluded.descripcion, orden = excluded.orden;

-- 2. Logros ganados (los escribe solo revisar_logros; todos los ven, para la tarjeta de jugador)
create table if not exists public.logros_usuario (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  codigo text not null,
  nivel smallint not null,
  ganado_en timestamptz not null default now(),
  notificado boolean not null default false,
  primary key (usuario_id, codigo, nivel),
  foreign key (codigo, nivel) references public.logros_catalogo (codigo, nivel) on delete cascade
);
create index if not exists logros_usuario_sin_avisar_idx on public.logros_usuario (notificado) where not notificado;
alter table public.logros_usuario enable row level security;
drop policy if exists logros_usuario_ver on public.logros_usuario;
create policy logros_usuario_ver on public.logros_usuario for select to authenticated using (true);
revoke all on public.logros_usuario from anon, authenticated;
grant select on public.logros_usuario to authenticated;

-- 3. Huella de los datos de la última revisión (para no recalcular si no cambió nada)
create table if not exists public.logros_estado (
  id integer primary key default 1 check (id = 1),
  firma text,
  revisado_en timestamptz
);
alter table public.logros_estado enable row level security;
revoke all on public.logros_estado from anon, authenticated;

-- 4. Aviso opcional
alter table public.avisos_preferencias add column if not exists logros boolean not null default true;

-- 5. Cálculo
create or replace function public.calcular_logros()
returns table (usuario_id uuid, codigo text, nivel smallint)
language sql
stable
security definer
set search_path = public
as $$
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
      and not exists (select 1 from au where au.grupo_id is not distinct from alc.grupo_id and au.usuario_id = pr.usuario_id
                        and au.torneo_clave = pr.torneo and au.fecha_numero = pr.numero and au.rn > 3)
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
$$;
revoke execute on function public.calcular_logros() from public, anon, authenticated;

-- 6. Revisión: guarda los nuevos y, si hay alguno sin avisar, llama a la función avisos-push.
create or replace function public.revisar_logros(avisar boolean default true)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  nueva text;
  vieja text;
  nuevos integer := 0;
begin
  select md5(concat_ws('|',
    (select count(*) || ':' || coalesce(sum(goles_local * 37 + goles_visitante), 0) from partidos
      where goles_local is not null and goles_visitante is not null),
    (select count(*) || ':' || coalesce(max(created_at)::text, '') from pronosticos),
    (select count(*) from pronosticos where es_auto or es_blanco),
    (select count(*) from grupo_miembros),
    (select count(*) || ':' || coalesce(string_agg(id::text || creador_id::text, ',' order by id), '') from grupos),
    (select count(*) || ':' || coalesce(string_agg(concat_ws(',', id, primer_id, segundo_id, tercer_id, grupo_id), ';' order by id), '') from temporadas),
    (select count(*) from fechas where deadline < now()),
    (select count(*) from autos_usados),
    (select count(*) from renovaciones_randoms),
    (select count(*) from usuarios)
  )) into nueva;
  select firma into vieja from logros_estado where id = 1;

  if vieja is distinct from nueva then
    insert into logros_usuario (usuario_id, codigo, nivel, notificado)
    select l.usuario_id, l.codigo, l.nivel, not avisar from calcular_logros() l
    on conflict do nothing;
    get diagnostics nuevos = row_count;
    insert into logros_estado (id, firma, revisado_en) values (1, nueva, now())
    on conflict (id) do update set firma = excluded.firma, revisado_en = excluded.revisado_en;
  end if;

  if avisar and exists (select 1 from logros_usuario where not notificado) then
    perform public.llamar_avisos_push('{"tipo":"logros"}'::jsonb);
  end if;
  return nuevos;
end;
$$;
revoke execute on function public.revisar_logros(boolean) from public, anon, authenticated;

-- 7. Cada 10 minutos (5 minutos corrido del cron de avisos, para no pisarse).
select cron.unschedule('logros') where exists (select 1 from cron.job where jobname = 'logros');
select cron.schedule('logros', '5-55/10 * * * *', $$select public.revisar_logros(true)$$);

commit;

-- 8. Hacia atrás, sin avisar (los que ya juegan arrancan con lo que ganaron). Devuelve cuántos logros guardó.
select public.revisar_logros(false) as logros_guardados;

-- Verificación: logros por jugador y el trabajo del cron.
select u.nombre, string_agg(c.emoji || ' ' || c.nombre || ' ' || l.nivel, ', ' order by c.orden, l.nivel) as logros
from logros_usuario l join usuarios u on u.id = l.usuario_id join logros_catalogo c using (codigo, nivel)
group by u.nombre order by u.nombre;
select jobname, schedule, active from cron.job where jobname = 'logros';
