-- Señal de Gol — Avisos importantes y opcionales, y campanita (D-034)
-- Ejecutar a mano (primero en la base de pruebas). Va junto con la función avisos-push nueva y la página.
--
-- Avisos importantes (llegan siempre a quien dio permiso; no se apagan desde la app): cierre de fecha, fecha nueva,
-- aviso del VIP y recordatorio de pronosticar. También quedan en la campanita de la app (tabla avisos), para que los
-- vea quien no dio permiso.
-- Avisos opcionales (cada uno los apaga en "🔔 Avisos"): mensajes del chat y menciones (avisos_preferencias).

begin;

-- 1. Preferencias de los avisos opcionales. Sin fila = todo prendido.
create table if not exists public.avisos_preferencias (
  usuario_id uuid primary key default auth.uid() references public.usuarios(id) on delete cascade,
  chat boolean not null default true,
  menciones boolean not null default true,
  actualizado_en timestamptz not null default now()
);
alter table public.avisos_preferencias enable row level security;
drop policy if exists avisos_pref_ver on public.avisos_preferencias;
drop policy if exists avisos_pref_crear on public.avisos_preferencias;
drop policy if exists avisos_pref_editar on public.avisos_preferencias;
create policy avisos_pref_ver on public.avisos_preferencias for select to authenticated using (usuario_id = auth.uid());
create policy avisos_pref_crear on public.avisos_preferencias for insert to authenticated with check (usuario_id = auth.uid());
create policy avisos_pref_editar on public.avisos_preferencias for update to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
revoke all on public.avisos_preferencias from anon;
grant select, insert, update on public.avisos_preferencias to authenticated;

-- 2. Campanita: una fila por aviso importante (no por usuario). Los de un grupo solo los ven sus miembros.
--    La escribe solo la función avisos-push; se borran solas a los 30 días.
create table if not exists public.avisos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('cierre', 'nueva', 'manual', 'recordatorio')),
  titulo text not null,
  cuerpo text not null,
  grupo_id uuid references public.grupos(id) on delete cascade,
  creado_en timestamptz not null default now()
);
create index if not exists avisos_creado_en_idx on public.avisos (creado_en desc);
alter table public.avisos enable row level security;
drop policy if exists avisos_ver on public.avisos;
create policy avisos_ver on public.avisos for select to authenticated
  using (grupo_id is null or es_miembro(grupo_id) or es_admin());
revoke all on public.avisos from anon;
revoke insert, update, delete on public.avisos from authenticated;
grant select on public.avisos to authenticated;

commit;

-- Verificación: las dos tablas con RLS y sus políticas.
select relname, relrowsecurity from pg_class where relname in ('avisos', 'avisos_preferencias') order by relname;
select tablename, policyname from pg_policies where tablename in ('avisos', 'avisos_preferencias') order by 1, 2;
