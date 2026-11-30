-- Señal de Gol — Tabla de posiciones calculada en la base
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas), ANTES de publicar la página nueva.
--
-- Antes, Estadísticas bajaba TODOS los pronósticos al celular y sumaba ahí: con muchos usuarios son cientos de miles
-- de filas por visita (cuota de egress de Supabase). Ahora la base devuelve una fila por jugador.
-- Mismas reglas que la página (public/js/utilidades.js):
--   * calcPts: resultado errado 0; resultado acertado 1; exacto 2 (4 si el partido tuvo 4 goles o más).
--   * randomsSinPuntos: por usuario y torneo, cada renovación de la tabla (grupo_id null = general) empieza una cuenta
--     nueva; las fechas aleatorias después de la 3.ª de cada cuenta no suman. Las fechas es_blanco tampoco.
--   * Aparece todo el que tenga algún pronóstico en el torneo elegido (aunque sume 0).
-- Si se cambian esas reglas en la página, cambiarlas también acá y en la función tabla-publica.

begin;

create index if not exists renovaciones_randoms_alcance_idx
  on public.renovaciones_randoms (usuario_id, torneo_clave, grupo_id, creado_en);

create or replace function public.tabla_posiciones(p_torneo text default null, p_fecha integer default null, p_grupo uuid default null)
returns table (usuario_id uuid, nombre text, nombre_real text, equipo_favorito text,
               pts integer, ap integer, ag integer, total integer)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  if auth.uid() is null and coalesce(auth.role(), '') <> 'service_role' then raise exception 'Tenés que iniciar sesión'; end if;
  if p_grupo is not null and auth.uid() is not null and not (es_miembro(p_grupo) or es_admin()) then
    raise exception 'No sos miembro de ese grupo';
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
$$;
revoke execute on function public.tabla_posiciones(text, integer, uuid) from public, anon;
grant execute on function public.tabla_posiciones(text, integer, uuid) to authenticated, service_role;

commit;

-- Verificación: desde el SQL Editor no hay sesión, así que tiene que dar el error "Tenés que iniciar sesión"
-- (o funcionar si el editor corre como service_role). Probala desde la página.
select proname from pg_proc where proname = 'tabla_posiciones';
