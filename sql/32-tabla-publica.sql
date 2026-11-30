-- Señal de Gol — Página pública del grupo (tabla de posiciones de solo lectura)
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas).
--
-- Un grupo tiene link público si tiene fila en grupos_publicos. El token (64 caracteres al azar) va en el link:
-- senaldegol.netlify.app/?tabla=<token>. Lo activan, cambian y desactivan el admin del grupo y el VIP.
-- La tabla la arma la función tabla-publica (sin sesión), que muestra apodos (usuarios.nombre), no nombres reales.

begin;

create table if not exists public.grupos_publicos (
  grupo_id uuid primary key references public.grupos(id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  creado_en timestamptz not null default now()
);
alter table public.grupos_publicos enable row level security;
drop policy if exists publico_ver on public.grupos_publicos;
drop policy if exists publico_activar on public.grupos_publicos;
drop policy if exists publico_desactivar on public.grupos_publicos;
create policy publico_ver on public.grupos_publicos for select to authenticated
  using (es_admin() or es_admin_grupo(grupo_id));
create policy publico_activar on public.grupos_publicos for insert to authenticated
  with check (es_admin() or es_admin_grupo(grupo_id));
create policy publico_desactivar on public.grupos_publicos for delete to authenticated
  using (es_admin() or es_admin_grupo(grupo_id));
revoke all on public.grupos_publicos from anon;
grant select, delete on public.grupos_publicos to authenticated;
grant insert (grupo_id) on public.grupos_publicos to authenticated; -- el token lo pone la base, nunca la página

commit;

-- Verificación: 3 políticas.
select policyname, cmd from pg_policies where tablename = 'grupos_publicos' order by 1;
