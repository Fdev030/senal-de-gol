-- Señal de Gol — Sponsors (D-036, fase 2 del plan de ingresos)
-- Ejecutar a mano (primero en la base de pruebas). Va junto con public/js/sponsors.js.
--
-- Un sponsor puede ser general (toda la app), de un torneo o de una fecha de un torneo. Lo carga solo el VIP.
-- Se muestra uno por lugar, el más específico (fecha > torneo > general): en la fecha cerrada, en la tabla de
-- posiciones y en la tabla pública de los grupos. Nunca mientras se pronostica.
-- Para el informe al sponsor se cuentan vistas y clics por día y lugar, solo totales (sin datos de quién).
-- Rubros prohibidos (apuestas, alcohol, política): los controla el VIP al cargarlo.

begin;

create table if not exists public.sponsors (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 1 and 60),
  logo_url text check (logo_url is null or logo_url ~ '^https://res\.cloudinary\.com/'),
  link text check (link is null or link ~ '^https://'),
  alcance text not null check (alcance in ('general', 'torneo', 'fecha')),
  torneo_id uuid references public.torneos(id) on delete cascade,
  fecha_numero integer,
  desde date,
  hasta date,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  check ((alcance = 'general' and torneo_id is null and fecha_numero is null)
      or (alcance = 'torneo' and torneo_id is not null and fecha_numero is null)
      or (alcance = 'fecha' and torneo_id is not null and fecha_numero is not null)),
  check (desde is null or hasta is null or desde <= hasta)
);
alter table public.sponsors enable row level security;
drop policy if exists sponsors_ver on public.sponsors;
drop policy if exists sponsors_vip on public.sponsors;
-- Todos (también la tabla pública, sin sesión) ven los activos y vigentes (hora argentina). El VIP ve y edita todos.
create policy sponsors_ver on public.sponsors for select to anon, authenticated
  using (activo
    and (desde is null or desde <= (now() at time zone 'America/Argentina/Buenos_Aires')::date)
    and (hasta is null or hasta >= (now() at time zone 'America/Argentina/Buenos_Aires')::date));
create policy sponsors_vip on public.sponsors for all to authenticated using (es_admin()) with check (es_admin());
revoke all on public.sponsors from anon, authenticated;
grant select on public.sponsors to anon;
grant select, insert, update, delete on public.sponsors to authenticated;

-- Vistas y clics por sponsor, día y lugar. Nadie la escribe directo: solo sponsor_contar(). La lee el VIP.
create table if not exists public.sponsor_numeros (
  sponsor_id uuid not null references public.sponsors(id) on delete cascade,
  dia date not null,
  lugar text not null check (lugar in ('fecha', 'tabla', 'publica')),
  vistas integer not null default 0,
  clics integer not null default 0,
  primary key (sponsor_id, dia, lugar)
);
alter table public.sponsor_numeros enable row level security;
drop policy if exists sponsor_numeros_vip on public.sponsor_numeros;
create policy sponsor_numeros_vip on public.sponsor_numeros for select to authenticated using (es_admin());
revoke all on public.sponsor_numeros from anon, authenticated;
grant select on public.sponsor_numeros to authenticated;

-- La página la llama al mostrar un sponsor (una vez por sesión y lugar) y al tocarlo. No cuenta al VIP.
create or replace function public.sponsor_contar(s uuid, lugar text, tipo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if tipo not in ('vista', 'clic') or lugar not in ('fecha', 'tabla', 'publica') then
    return;
  end if;
  if auth.uid() is not null and es_admin() then
    return;
  end if;
  if not exists (select 1 from sponsors where id = s and activo) then
    return;
  end if;
  insert into sponsor_numeros (sponsor_id, dia, lugar, vistas, clics)
  values (s, hoy, lugar, (tipo = 'vista')::int, (tipo = 'clic')::int)
  on conflict on constraint sponsor_numeros_pkey do update
    set vistas = sponsor_numeros.vistas + excluded.vistas,
        clics = sponsor_numeros.clics + excluded.clics;
end;
$$;
revoke all on function public.sponsor_contar(uuid, text, text) from public;
grant execute on function public.sponsor_contar(uuid, text, text) to anon, authenticated;

commit;

-- Verificación: tablas con RLS, políticas y la función.
select relname, relrowsecurity from pg_class where relname in ('sponsors', 'sponsor_numeros') order by relname;
select tablename, policyname from pg_policies where tablename in ('sponsors', 'sponsor_numeros') order by 1, 2;
select proname from pg_proc where proname = 'sponsor_contar';
