-- Señal de Gol — Aviso al admin cuando alguien pide entrar a su grupo, y sponsor propio de un grupo (D-039)
-- Ejecutar a mano (primero en la base de pruebas). Va junto con la función avisos-push nueva y la página.
--
-- 1. Pedidos para entrar (grupos Pro con aprobación, sql/43): al crearse uno, la base llama a avisos-push y le llega un
--    aviso al celular a los admins del grupo. Como mucho uno por pedido y persona cada hora (si cancela y vuelve a pedir).
-- 2. Sponsor de grupo: el admin de un grupo pide un sponsor propio (por ejemplo, el comercio que pone el asado). El
--    pedido queda en `sponsors` con estado 'pedido' y sin mostrarse; al VIP le llega un aviso y lo aprueba o rechaza en
--    "🤝 Sponsors" (subiendo el logo a Cloudinary). Aprobado, se muestra solo en ese grupo (Estadísticas y su tabla
--    pública), antes que cualquier otro sponsor; también en los grupos Pro, porque lo pidió su admin. Al admin le llega
--    un aviso con la respuesta. Precio: ajustes_cobro.precio_sponsor_grupo por temporada (gratis en los grupos Pro); el
--    VIP lo marca "Activo" cuando se acredita el pago (por ahora a mano, como los sponsors generales).

begin;

alter table public.ajustes_cobro add column if not exists precio_sponsor_grupo integer not null default 12000;
grant update (precio_sponsor_grupo) on public.ajustes_cobro to authenticated;

-- 1. Sponsors de grupo y pedidos
alter table public.sponsors add column if not exists grupo_id uuid references public.grupos(id) on delete cascade;
alter table public.sponsors add column if not exists estado text not null default 'aprobado';
alter table public.sponsors add column if not exists pedido_por uuid references public.usuarios(id) on delete set null;
alter table public.sponsors add column if not exists pedido_logo text;     -- link del logo que mandó el admin (cualquier https)
alter table public.sponsors add column if not exists pedido_nota text;     -- comentario del admin para el VIP
alter table public.sponsors add column if not exists respuesta text;       -- motivo del rechazo, si hay
alter table public.sponsors drop constraint if exists sponsors_alcance_check;
alter table public.sponsors drop constraint if exists sponsors_check;
alter table public.sponsors drop constraint if exists sponsors_estado_check;
alter table public.sponsors drop constraint if exists sponsors_pedido_check;
alter table public.sponsors add constraint sponsors_alcance_check check (alcance in ('general', 'torneo', 'fecha', 'grupo'));
alter table public.sponsors add constraint sponsors_check check (
     (alcance = 'general' and torneo_id is null and fecha_numero is null and grupo_id is null)
  or (alcance = 'torneo' and torneo_id is not null and fecha_numero is null and grupo_id is null)
  or (alcance = 'fecha' and torneo_id is not null and fecha_numero is not null and grupo_id is null)
  or (alcance = 'grupo' and grupo_id is not null and torneo_id is null and fecha_numero is null));
alter table public.sponsors add constraint sponsors_estado_check check (estado in ('pedido', 'aprobado', 'rechazado'));
alter table public.sponsors add constraint sponsors_pedido_check check (
  (pedido_logo is null or (pedido_logo ~ '^https://' and length(pedido_logo) <= 400))
  and (pedido_nota is null or length(pedido_nota) <= 300) and (respuesta is null or length(respuesta) <= 300));
create index if not exists sponsors_grupo_idx on public.sponsors (grupo_id) where grupo_id is not null;

-- Lo que se muestra: solo aprobados, activos y vigentes. Los pedidos los ve el VIP y los admins de ese grupo.
drop policy if exists sponsors_ver on public.sponsors;
drop policy if exists sponsors_pedidos on public.sponsors;
create policy sponsors_ver on public.sponsors for select to anon, authenticated
  using (activo and estado = 'aprobado'
    and (desde is null or desde <= (now() at time zone 'America/Argentina/Buenos_Aires')::date)
    and (hasta is null or hasta >= (now() at time zone 'America/Argentina/Buenos_Aires')::date));
create policy sponsors_pedidos on public.sponsors for select to authenticated
  using (grupo_id is not null and es_admin_grupo(grupo_id));
-- Sin sesión (tabla pública) no se ven los datos del pedido.
revoke select on public.sponsors from anon;
grant select (id, nombre, logo_url, link, alcance, torneo_id, fecha_numero, grupo_id, desde, hasta, activo, estado, creado_en)
  on public.sponsors to anon;

-- El admin del grupo pide (o cambia su pedido pendiente). Un pedido pendiente por grupo; hasta 5 pedidos por día.
create or replace function public.pedir_sponsor_grupo(p_grupo uuid, p_nombre text, p_link text, p_logo text,
  p_desde date, p_hasta date, p_nota text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  nuevo uuid;
begin
  if not es_admin_grupo(p_grupo) then raise exception 'Solo el admin del grupo'; end if;
  p_nombre := nullif(trim(p_nombre), ''); p_link := nullif(trim(p_link), '');
  p_logo := nullif(trim(p_logo), ''); p_nota := nullif(trim(p_nota), '');
  if p_nombre is null or length(p_nombre) > 60 then raise exception 'Poné el nombre del sponsor (hasta 60 letras)'; end if;
  if p_link is not null and (p_link !~ '^https://' or length(p_link) > 400) then raise exception 'El link tiene que empezar con https://'; end if;
  if p_logo is not null and (p_logo !~ '^https://' or length(p_logo) > 400) then raise exception 'El logo tiene que ser un link https://'; end if;
  if p_nota is not null and length(p_nota) > 300 then raise exception 'El comentario puede tener hasta 300 letras'; end if;
  if p_desde is not null and p_hasta is not null and p_desde > p_hasta then raise exception '"Desde" tiene que ser antes que "hasta"'; end if;
  if (select count(*) from sponsors where grupo_id = p_grupo and pedido_por is not null
        and creado_en > now() - interval '1 day') >= 5 then
    raise exception 'Ya mandaste muchos pedidos hoy. Probá mañana.';
  end if;
  delete from sponsors where grupo_id = p_grupo and estado = 'pedido';
  insert into sponsors (nombre, link, alcance, grupo_id, desde, hasta, activo, estado, pedido_por, pedido_logo, pedido_nota)
  values (p_nombre, p_link, 'grupo', p_grupo, p_desde, p_hasta, false, 'pedido', auth.uid(), p_logo, p_nota)
  returning id into nuevo;
  return nuevo;
end;
$$;

-- El admin del grupo cancela su pedido pendiente o saca el sponsor de su grupo.
create or replace function public.quitar_sponsor_grupo(p_sponsor uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  g uuid;
begin
  select grupo_id into g from sponsors where id = p_sponsor;
  if g is null or not es_admin_grupo(g) then raise exception 'Solo el admin del grupo'; end if;
  delete from sponsors where id = p_sponsor;
end;
$$;

revoke execute on function public.pedir_sponsor_grupo(uuid, text, text, text, date, date, text),
  public.quitar_sponsor_grupo(uuid) from public, anon;
grant execute on function public.pedir_sponsor_grupo(uuid, text, text, text, date, date, text),
  public.quitar_sponsor_grupo(uuid) to authenticated;

-- 2. Avisos al celular (función avisos-push, sql/28): pedidos para entrar y pedidos de sponsor
create or replace function public.avisar_pedidos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'grupo_solicitudes' then
    perform llamar_avisos_push(jsonb_build_object('tipo', 'solicitud', 'grupo_id', new.grupo_id, 'usuario_id', new.usuario_id));
  elsif tg_op = 'INSERT' and new.estado = 'pedido' then
    perform llamar_avisos_push(jsonb_build_object('tipo', 'pedido_sponsor', 'sponsor_id', new.id));
  elsif tg_op = 'UPDATE' and old.estado = 'pedido' and new.estado <> 'pedido' and new.pedido_por is not null then
    perform llamar_avisos_push(jsonb_build_object('tipo', 'sponsor_respuesta', 'sponsor_id', new.id));
  end if;
  return null;
end;
$$;
revoke execute on function public.avisar_pedidos() from public, anon, authenticated;
drop trigger if exists avisar_solicitud on public.grupo_solicitudes;
create trigger avisar_solicitud after insert on public.grupo_solicitudes
  for each row execute function public.avisar_pedidos();
drop trigger if exists avisar_pedido_sponsor on public.sponsors;
create trigger avisar_pedido_sponsor after insert or update of estado on public.sponsors
  for each row execute function public.avisar_pedidos();

commit;

-- Verificación
select conname from pg_constraint where conrelid = 'public.sponsors'::regclass and conname like 'sponsors_%check' order by 1;
select policyname from pg_policies where tablename = 'sponsors' order by 1;
select tgname from pg_trigger where tgname in ('avisar_solicitud', 'avisar_pedido_sponsor') order by 1;
