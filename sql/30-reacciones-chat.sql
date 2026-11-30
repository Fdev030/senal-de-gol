-- Señal de Gol — Reacciones en el chat
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas).
--
-- Una fila por (mensaje, usuario, emoji). Cada uno pone y saca las suyas. Se ven las de los mensajes que el usuario
-- puede ver (la política de comentarios se aplica dentro del exists). Emojis permitidos: los 7 de la página.

begin;

create table if not exists public.comentario_reacciones (
  id uuid primary key default gen_random_uuid(),
  comentario_id uuid not null references public.comentarios(id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.usuarios(id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '😮', '😢', '🔥', '⚽')),
  creado_en timestamptz not null default now(),
  unique (comentario_id, usuario_id, emoji)
);
create index if not exists comentario_reacciones_comentario_idx on public.comentario_reacciones (comentario_id);
alter table public.comentario_reacciones enable row level security;

drop policy if exists reacciones_ver on public.comentario_reacciones;
drop policy if exists reacciones_poner on public.comentario_reacciones;
drop policy if exists reacciones_sacar on public.comentario_reacciones;
create policy reacciones_ver on public.comentario_reacciones for select to authenticated
  using (exists (select 1 from public.comentarios c where c.id = comentario_id));
create policy reacciones_poner on public.comentario_reacciones for insert to authenticated
  with check (usuario_id = auth.uid() and exists (select 1 from public.comentarios c where c.id = comentario_id));
create policy reacciones_sacar on public.comentario_reacciones for delete to authenticated
  using (usuario_id = auth.uid());

revoke all on public.comentario_reacciones from anon;
grant select, insert, delete on public.comentario_reacciones to authenticated;

commit;

-- Verificación: 3 políticas.
select policyname, cmd from pg_policies where tablename = 'comentario_reacciones' order by 1;
