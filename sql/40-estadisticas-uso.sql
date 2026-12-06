-- Señal de Gol — Números de uso para el VIP (D-032, fase 0 del plan de ingresos)
-- Ejecutar a mano (primero en la base de pruebas). Va junto con el panel "📊 Números" de la página.
--
-- Para venderle a un sponsor hace falta mostrar cuánta gente usa la app. Todo sale de la base: no hay servicios de
-- estadísticas de terceros ni cookies. Lo único nuevo que se guarda es qué días abrió la app cada usuario
-- (visitas_dia: una fila por usuario y día, sin hora, sin IP, sin dispositivo). Se borra sola a los 400 días.
-- La cuenta del VIP no cuenta en ningún número.

begin;

create table if not exists public.visitas_dia (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  dia date not null,
  primary key (usuario_id, dia)
);
create index if not exists visitas_dia_dia_idx on public.visitas_dia (dia);
alter table public.visitas_dia enable row level security;
-- Sin políticas: nadie la lee ni la escribe directo. Solo las dos funciones de abajo.

-- La página la llama al abrir (una vez por día y por usuario alcanza; repetir no suma).
create or replace function public.registrar_visita()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if auth.uid() is null then
    return;
  end if;
  insert into visitas_dia (usuario_id, dia) values (auth.uid(), hoy) on conflict do nothing;
  if found then
    delete from visitas_dia where dia < hoy - 400;
  end if;
end;
$$;
revoke all on function public.registrar_visita() from public, anon;
grant execute on function public.registrar_visita() to authenticated;

-- Números para el panel del VIP. Semanas de lunes a domingo, hora argentina.
create or replace function public.estadisticas_uso()
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  lunes date := date_trunc('week', hoy)::date;
  res json;
begin
  if not es_admin() then
    raise exception 'Solo el VIP' using errcode = 'insufficient_privilege';
  end if;

  with
  gente as (select id, created_at from usuarios where not es_admin),
  propios as (
    select p.usuario_id, p.torneo_clave, (p.created_at at time zone 'America/Argentina/Buenos_Aires')::date as dia
    from pronosticos p join gente g on g.id = p.usuario_id
    where not p.es_auto and not p.es_blanco
  ),
  semanas as (select generate_series(lunes - 7 * 7, lunes, interval '7 days')::date as desde),
  serie as (
    select s.desde,
      (select count(distinct v.usuario_id) from visitas_dia v join gente g on g.id = v.usuario_id
        where v.dia >= s.desde and v.dia < s.desde + 7) as visitantes,
      (select count(distinct p.usuario_id) from propios p where p.dia >= s.desde and p.dia < s.desde + 7) as jugadores,
      (select count(*) from propios p where p.dia >= s.desde and p.dia < s.desde + 7) as pronosticos,
      (select count(*) from comentarios c join gente g on g.id = c.usuario_id
        where (c.created_at at time zone 'America/Argentina/Buenos_Aires')::date >= s.desde
          and (c.created_at at time zone 'America/Argentina/Buenos_Aires')::date < s.desde + 7) as mensajes,
      (select count(*) from gente g where (g.created_at at time zone 'America/Argentina/Buenos_Aires')::date >= s.desde
        and (g.created_at at time zone 'America/Argentina/Buenos_Aires')::date < s.desde + 7) as nuevos
    from semanas s
  ),
  miembros as (
    select gm.grupo_id, count(*) as n from grupo_miembros gm join gente g on g.id = gm.usuario_id group by gm.grupo_id
  ),
  torneos_30 as (
    select t.nombre, t.icono, count(distinct p.usuario_id) as jugadores, count(*) as pronosticos
    from propios p join torneos t on t.clave = p.torneo_clave
    where p.dia > hoy - 30
    group by t.nombre, t.icono
  )
  select json_build_object(
    'generado', now(),
    'usuarios', (select count(*) from gente),
    'visitantes_hoy', (select count(*) from visitas_dia v join gente g on g.id = v.usuario_id where v.dia = hoy),
    'visitantes_30', (select count(distinct v.usuario_id) from visitas_dia v join gente g on g.id = v.usuario_id where v.dia > hoy - 30),
    'jugadores_30', (select count(distinct usuario_id) from propios where dia > hoy - 30),
    'visitas_desde', (select min(dia) from visitas_dia),
    'grupos', (select count(*) from grupos),
    'grupos_3_o_mas', (select count(*) from miembros where n >= 3),
    'grupos_tabla_publica', (select count(*) from grupos_publicos),
    'miembros_promedio', (select round(avg(n), 1) from miembros),
    'semanas', (select json_agg(serie order by desde) from serie),
    'torneos', (select coalesce(json_agg(torneos_30 order by jugadores desc, pronosticos desc), '[]'::json) from torneos_30)
  ) into res;
  return res;
end;
$$;
revoke all on function public.estadisticas_uso() from public, anon;
grant execute on function public.estadisticas_uso() to authenticated;

commit;

-- Verificación: la tabla existe con RLS y las funciones también.
select relname, relrowsecurity from pg_class where relname = 'visitas_dia';
select proname from pg_proc where proname in ('registrar_visita', 'estadisticas_uso') order by 1;
