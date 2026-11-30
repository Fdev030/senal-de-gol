-- Señal de Gol — Pozo o premios por grupo
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas).
--
-- Texto libre por puesto ("1° se lleva el asado") y una nota. Lo carga el admin del grupo (o el VIP); lo ven los
-- miembros. La app solo lo muestra: no cobra ni maneja dinero (ver "Riesgos" en docs/pendientes.md).

begin;

create table if not exists public.grupo_premios (
  grupo_id uuid primary key references public.grupos(id) on delete cascade,
  activo boolean not null default true,
  premios text[] not null default '{}',   -- posición 1 = 1° puesto; hasta 5
  nota text not null default '',
  actualizado_en timestamptz not null default now(),
  constraint premios_max check (coalesce(array_length(premios, 1), 0) <= 5),
  constraint nota_max check (char_length(nota) <= 200)
);
alter table public.grupo_premios enable row level security;
drop policy if exists premios_ver on public.grupo_premios;
drop policy if exists premios_crear on public.grupo_premios;
drop policy if exists premios_editar on public.grupo_premios;
create policy premios_ver on public.grupo_premios for select to authenticated
  using (es_miembro(grupo_id) or es_admin());
create policy premios_crear on public.grupo_premios for insert to authenticated
  with check (es_admin_grupo(grupo_id) or es_admin());
create policy premios_editar on public.grupo_premios for update to authenticated
  using (es_admin_grupo(grupo_id) or es_admin()) with check (es_admin_grupo(grupo_id) or es_admin());
revoke all on public.grupo_premios from anon;
grant select, insert, update on public.grupo_premios to authenticated;

commit;

-- Verificación: 3 políticas.
select policyname, cmd from pg_policies where tablename = 'grupo_premios' order by 1;
