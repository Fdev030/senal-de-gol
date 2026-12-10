-- Señal de Gol — Link de invitación a cada grupo (D-044)
-- Ejecutar a mano (primero en la base de pruebas). Va ANTES de la página.
--
-- Cada grupo tiene un link (…/?unirse=<token>) que ven y copian TODOS sus miembros, para mandarlo por donde quieran.
-- El token no es el código del grupo: el código sigue siendo solo del admin. El admin del grupo (o el VIP) puede
-- cambiar el link, y el viejo deja de andar. Quien abre el link se suma igual que con nombre y código: si el grupo
-- es Pro y aprueba entradas, queda como pedido pendiente.

begin;

-- 1. Token del link (no se puede leer de la tabla: grupos solo da select por columnas, y esta no está).
alter table public.grupos add column if not exists link_token text;
update public.grupos set link_token = substr(replace(gen_random_uuid()::text, '-', ''), 1, 16) where link_token is null;
alter table public.grupos alter column link_token set default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
alter table public.grupos alter column link_token set not null;
create unique index if not exists grupos_link_token_idx on public.grupos (link_token);

-- 2. Token del link de un grupo: para sus miembros, su creador y el VIP.
create or replace function public.link_grupo(p_grupo uuid)
returns text
language sql stable security definer set search_path = public as $$
  select g.link_token from grupos g
   where g.id = p_grupo
     and (es_admin() or g.creador_id = auth.uid()
          or exists (select 1 from grupo_miembros m where m.grupo_id = g.id and m.usuario_id = auth.uid()));
$$;

-- 3. Cambiar el link (el viejo deja de andar): admin del grupo o VIP.
create or replace function public.nuevo_link_grupo(p_grupo uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if not (es_admin() or es_admin_grupo(p_grupo)) then raise exception 'Solo el admin del grupo'; end if;
  update grupos set link_token = substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)
   where id = p_grupo returning link_token into t;
  return t;
end;
$$;

-- 4. Qué grupo es un link (para el cartel "Te invitaron a…"). Solo con sesión.
create or replace function public.grupo_de_link(p_token text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', g.id, 'nombre', g.nombre, 'descripcion', g.descripcion,
                            'ya_miembro', exists (select 1 from grupo_miembros m where m.grupo_id = g.id and m.usuario_id = auth.uid()))
    from grupos g where auth.uid() is not null and g.link_token = p_token;
$$;

-- 5. Sumarse con el link. Mismas respuestas que unirse_grupo: {ok, nombre}, {pendiente, nombre} o {error}.
create or replace function public.unirse_por_link(p_token text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare g record;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  select id, nombre, aprobar_entradas into g from grupos where link_token = p_token;
  if g.id is null then return jsonb_build_object('error', 'no_encontrado'); end if;
  if exists (select 1 from grupo_miembros where grupo_id = g.id and usuario_id = auth.uid()) then
    return jsonb_build_object('error', 'ya_miembro', 'nombre', g.nombre);
  end if;
  if g.aprobar_entradas and es_pro(g.id) then
    insert into grupo_solicitudes (grupo_id, usuario_id) values (g.id, auth.uid()) on conflict do nothing;
    return jsonb_build_object('pendiente', true, 'nombre', g.nombre);
  end if;
  insert into grupo_miembros (grupo_id, usuario_id, is_admin) values (g.id, auth.uid(), false);
  return jsonb_build_object('ok', true, 'nombre', g.nombre);
end;
$$;

revoke execute on function public.link_grupo(uuid), public.nuevo_link_grupo(uuid), public.grupo_de_link(text),
  public.unirse_por_link(text) from public, anon;
grant execute on function public.link_grupo(uuid), public.nuevo_link_grupo(uuid), public.grupo_de_link(text),
  public.unirse_por_link(text) to authenticated;

commit;

-- Verificación: todos los grupos con link, y nadie puede leer el token de la tabla (tiene que dar false).
select count(*) as grupos, count(link_token) as con_link from public.grupos;
select has_column_privilege('authenticated', 'public.grupos', 'link_token', 'select');
