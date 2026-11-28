-- Señal de Gol — Randoms por grupo
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas). Requiere los SQL 23 y 24.
--
-- Antes: un solo contador de randoms por usuario y torneo. Al pasar de 3, el relleno cargaba la fecha "en blanco"
-- (es_blanco) y esa fecha no sumaba en ninguna tabla. Renovar = borrar filas de autos_usados.
--
-- Ahora:
--   * El relleno carga SIEMPRE resultados aleatorios y anota la fecha en autos_usados (que ya no se borra nunca).
--   * Cada tabla aplica su propio límite de 3: la general cuenta las renovaciones del VIP (grupo_id null) y la de
--     cada grupo, las de su admin (grupo_id del grupo). La cuenta la hace la página (randomsSinPuntos).
--   * Renovar = agregar una fila en renovaciones_randoms. Las fechas aleatorias anotadas después de esa fila
--     empiezan una cuenta nueva de 3 en esa tabla.
--   * Las fechas que ya quedaron en blanco antes de este cambio siguen en blanco en todas las tablas.
--   * Las filas que hoy tiene autos_usados son las contadas desde la última renovación: siguen contando.

begin;

-- 1. Momento en que se anotó cada random (clock_timestamp: distinto por fila, en el orden en que se cargan).
alter table public.autos_usados add column if not exists creado_en timestamptz not null default clock_timestamp();

-- 2. Renovaciones
create table if not exists public.renovaciones_randoms (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  torneo_clave text not null,
  grupo_id uuid references public.grupos(id) on delete cascade, -- null = tabla general
  creado_en timestamptz not null default clock_timestamp(),
  creado_por uuid default auth.uid() references public.usuarios(id) on delete set null
);
create index if not exists renovaciones_randoms_usuario_torneo_idx
  on public.renovaciones_randoms (usuario_id, torneo_clave);
alter table public.renovaciones_randoms enable row level security;

drop policy if exists renov_ver on public.renovaciones_randoms;
drop policy if exists renov_vip_general on public.renovaciones_randoms;
drop policy if exists renov_admin_grupo on public.renovaciones_randoms;
create policy renov_ver on public.renovaciones_randoms for select to authenticated using (true);
-- General: solo el VIP.
create policy renov_vip_general on public.renovaciones_randoms for insert to authenticated
  with check (grupo_id is null and es_admin());
-- Grupo: solo su admin, y solo para miembros del grupo.
create policy renov_admin_grupo on public.renovaciones_randoms for insert to authenticated
  with check (grupo_id is not null and es_admin_grupo(grupo_id)
              and exists (select 1 from grupo_miembros m where m.grupo_id = renovaciones_randoms.grupo_id
                                                          and m.usuario_id = renovaciones_randoms.usuario_id));
revoke all on public.renovaciones_randoms from anon;
grant select, insert on public.renovaciones_randoms to authenticated;

-- 3. autos_usados ya no se borra: es el historial de fechas aleatorias.
drop policy if exists autos_vip_renovar on public.autos_usados;
revoke delete on public.autos_usados from authenticated;

-- 4. Relleno: siempre aleatorios.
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

    -- Si la fecha ya estaba anotada (se le agregó un partido después), no se anota de nuevo.
    insert into autos_usados (usuario_id, torneo_clave, fecha_numero)
    values (r.usuario_id, r.clave, r.numero)
    on conflict (usuario_id, torneo_clave, fecha_numero) do nothing;
  end loop;

  return filas;
end;
$$;

commit;

-- Verificación
select column_name, data_type from information_schema.columns
 where table_schema = 'public' and table_name = 'autos_usados' and column_name = 'creado_en';
select policyname, cmd from pg_policies where tablename in ('renovaciones_randoms', 'autos_usados') order by 1;
