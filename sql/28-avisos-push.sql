-- Señal de Gol — Avisos push (notificaciones en el celular)
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas), DESPUÉS de crear la función avisos-push.
--
-- Avisos:
--   * Cierre de fecha: falta menos de 1 hora y al usuario le faltan pronósticos.   (cron cada 10 min → función)
--   * Fecha nueva: se cargaron los partidos (15 min después del último cargado).   (cron cada 10 min → función)
--   * Chat: mensaje nuevo en el chat general o en un grupo del usuario.            (trigger en comentarios → función)
--   * Aviso manual del VIP desde el panel.                                         (la página → función)
-- La base llama a la función con pg_net; la dirección y el secreto se guardan en vault (paso 0, abajo).

-- 0. ANTES de correr el resto, una sola vez por base (reemplazá <SECRETO> por AVISOS_SECRET del archivo de claves
--    y usá la dirección de la base que corresponda):
--
--   Pruebas:    select vault.create_secret('https://ptdovhnxremcssitgchk.supabase.co/functions/v1/avisos-push', 'avisos_push_url');
--   Producción: select vault.create_secret('https://fimnnijbommaskdgulbg.supabase.co/functions/v1/avisos-push', 'avisos_push_url');
--   Las dos:    select vault.create_secret('<SECRETO>', 'avisos_push_secret');

begin;

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- 1. Suscripciones (un celular o navegador por fila). Cada uno ve, crea y borra solo las suyas.
create table if not exists public.push_suscripciones (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.usuarios(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  creado_en timestamptz not null default now()
);
alter table public.push_suscripciones enable row level security;
drop policy if exists push_ver on public.push_suscripciones;
drop policy if exists push_crear on public.push_suscripciones;
drop policy if exists push_editar on public.push_suscripciones;
drop policy if exists push_borrar on public.push_suscripciones;
create policy push_ver on public.push_suscripciones for select to authenticated using (usuario_id = auth.uid());
create policy push_crear on public.push_suscripciones for insert to authenticated with check (usuario_id = auth.uid());
create policy push_editar on public.push_suscripciones for update to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy push_borrar on public.push_suscripciones for delete to authenticated using (usuario_id = auth.uid());
revoke all on public.push_suscripciones from anon;
grant select, insert, update, delete on public.push_suscripciones to authenticated;

-- 2. Avisos ya mandados, para no repetirlos ("cierre:<fecha_id>", "nueva:<fecha_id>"). Solo la usa la función.
create table if not exists public.avisos_enviados (
  clave text primary key,
  creado_en timestamptz not null default now()
);
alter table public.avisos_enviados enable row level security;
revoke all on public.avisos_enviados from anon, authenticated;

-- Las fechas que ya tienen partidos no se anuncian como "nuevas" al activar esto.
insert into public.avisos_enviados (clave)
select distinct 'nueva:' || p.fecha_id from public.partidos p where p.fecha_id is not null
on conflict do nothing;

-- 3. Llamada a la función (dirección y secreto desde vault). Si falta alguno, no hace nada.
create or replace function public.llamar_avisos_push(cuerpo jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  u text;
  s text;
begin
  select decrypted_secret into u from vault.decrypted_secrets where name = 'avisos_push_url';
  select decrypted_secret into s from vault.decrypted_secrets where name = 'avisos_push_secret';
  if u is null or s is null then return; end if;
  perform net.http_post(
    url := u,
    body := cuerpo,
    headers := jsonb_build_object('content-type', 'application/json', 'x-avisos-secret', s),
    timeout_milliseconds := 10000
  );
end;
$$;
revoke execute on function public.llamar_avisos_push(jsonb) from public, anon, authenticated;

-- 4. Chat: cada mensaje nuevo avisa (pg_net no frena el guardado del mensaje: el pedido sale después).
create or replace function public.aviso_push_chat()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.llamar_avisos_push(jsonb_build_object('tipo', 'chat', 'comentario_id', new.id));
  return new;
end;
$$;
revoke execute on function public.aviso_push_chat() from public, anon, authenticated;
drop trigger if exists aviso_push_chat on public.comentarios;
create trigger aviso_push_chat after insert on public.comentarios
  for each row execute function public.aviso_push_chat();

-- 5. Cierre de fecha y fecha nueva: cada 10 minutos.
select cron.unschedule('avisos-push') where exists (select 1 from cron.job where jobname = 'avisos-push');
select cron.schedule('avisos-push', '*/10 * * * *', $$select public.llamar_avisos_push('{"tipo":"revisar"}'::jsonb)$$);

commit;

-- Verificación: 2 filas en vault, el trabajo del cron y el trigger.
select name from vault.decrypted_secrets where name in ('avisos_push_url', 'avisos_push_secret') order by name;
select jobname, schedule, active from cron.job where jobname = 'avisos-push';
select tgname from pg_trigger where tgname = 'aviso_push_chat';
