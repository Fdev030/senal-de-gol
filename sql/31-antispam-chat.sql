-- Señal de Gol — Protección del chat contra spam
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas), ANTES de publicar la página nueva
-- (la página lee usuarios.chat_silenciado al iniciar sesión).
--
--   * Límite: 5 mensajes por minuto y 60 por hora por usuario (el VIP no tiene límite).
--   * Silenciar: el VIP puede silenciar a un usuario (sigue jugando; no escribe ni reacciona en el chat).
--   * Borrar: cada uno borra sus mensajes; el VIP borra cualquiera. Las reacciones se borran con el mensaje.
--   * Los avisos agrupados y el tope de menciones están en la función avisos-push.

begin;

-- 1. Silenciados
alter table public.usuarios add column if not exists chat_silenciado boolean not null default false;
grant select (chat_silenciado) on public.usuarios to authenticated; -- update: no (solo por silenciar_usuario)

create or replace function public.chat_silenciado() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select chat_silenciado from usuarios where id = auth.uid()), false)
$$;

create or replace function public.silenciar_usuario(u uuid, silenciar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not es_admin() then raise exception 'Solo el Admin VIP'; end if;
  update usuarios set chat_silenciado = silenciar where id = u and not es_admin;
end;
$$;
revoke execute on function public.silenciar_usuario(uuid, boolean) from public, anon;
grant execute on function public.silenciar_usuario(uuid, boolean) to authenticated;

-- 2. Límite de mensajes y silencio (antes de guardar cada mensaje)
create or replace function public.chat_control()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  por_minuto integer;
  por_hora integer;
begin
  if es_admin() then return new; end if;
  if chat_silenciado() then raise exception 'Estás silenciado en el chat. Hablá con el Admin.'; end if;
  select count(*) filter (where created_at > now() - interval '1 minute'), count(*)
    into por_minuto, por_hora
    from comentarios where usuario_id = auth.uid() and created_at > now() - interval '1 hour';
  if por_minuto >= 5 then raise exception 'Estás escribiendo muy rápido. Esperá un momento.'; end if;
  if por_hora >= 60 then raise exception 'Llegaste al límite de mensajes por hora. Probá más tarde.'; end if;
  return new;
end;
$$;
revoke execute on function public.chat_control() from public, anon, authenticated;
drop trigger if exists chat_control on public.comentarios;
create trigger chat_control before insert on public.comentarios for each row execute function public.chat_control();
create index if not exists comentarios_usuario_fecha_idx on public.comentarios (usuario_id, created_at);

-- 3. Reacciones: los silenciados no reaccionan
drop policy if exists reacciones_poner on public.comentario_reacciones;
create policy reacciones_poner on public.comentario_reacciones for insert to authenticated
  with check (usuario_id = auth.uid() and not chat_silenciado()
              and exists (select 1 from public.comentarios c where c.id = comentario_id));

-- 4. Borrar mensajes: los propios, y el VIP cualquiera (sus mensajes tienen usuario_id null)
drop policy if exists comentarios_borrar on public.comentarios;
create policy comentarios_borrar on public.comentarios for delete to authenticated
  using (usuario_id = auth.uid() or es_admin());
grant delete on public.comentarios to authenticated;

commit;

-- Verificación: la columna, el trigger y la política de borrado.
select (select count(*) from information_schema.columns where table_name = 'usuarios' and column_name = 'chat_silenciado') as columna,
       (select count(*) from pg_trigger where tgname = 'chat_control') as trigger,
       (select count(*) from pg_policies where tablename = 'comentarios' and policyname = 'comentarios_borrar') as borrar;
