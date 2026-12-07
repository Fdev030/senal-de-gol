-- Señal de Gol — Grupos Pro para empresas, clubes y escuelas (D-037, fase 3 del plan de ingresos)
-- Ejecutar a mano (primero en la base de pruebas). Va junto con la página (js/app.js, js/tabla-publica.js,
-- empresas.html) y la función tabla-publica.
--
-- Un grupo Pro lo activa el VIP a mano cuando la empresa paga (plan = 'pro', hasta una fecha). Mientras está vigente,
-- su admin puede ponerle logo y color, elegir qué torneos cuentan en la tabla del grupo, pedir aprobación para entrar
-- y fijar un mensaje. Dentro del grupo no aparecen sponsors de terceros. Cuando vence, todo eso deja de verse (los datos
-- quedan guardados por si renueva) y el grupo sigue funcionando como uno gratis.
-- Los grupos gratis no cambian en nada.

begin;

-- 1. Datos del plan y de la marca del grupo
alter table public.grupos
  add column if not exists plan text not null default 'gratis',
  add column if not exists pro_hasta date,
  add column if not exists logo_url text,
  add column if not exists color text,
  add column if not exists torneos text[],
  add column if not exists aprobar_entradas boolean not null default false,
  add column if not exists mensaje_fijado text;
alter table public.grupos drop constraint if exists grupos_plan_ok;
alter table public.grupos add constraint grupos_plan_ok check (plan in ('gratis', 'pro'));
alter table public.grupos drop constraint if exists grupos_logo_ok;
alter table public.grupos add constraint grupos_logo_ok check (logo_url is null or logo_url ~ '^https://[^\s"''<>]+$');
alter table public.grupos drop constraint if exists grupos_color_ok;
alter table public.grupos add constraint grupos_color_ok check (color is null or color ~ '^#[0-9a-fA-F]{6}$');
alter table public.grupos drop constraint if exists grupos_mensaje_ok;
alter table public.grupos add constraint grupos_mensaje_ok check (mensaje_fijado is null or char_length(mensaje_fijado) <= 300);

-- Se pueden leer (son la marca del grupo); se cambian solo con las funciones de abajo.
grant select (plan, pro_hasta, logo_url, color, torneos, aprobar_entradas, mensaje_fijado) on public.grupos to authenticated;

create or replace function public.es_pro(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from grupos where id = g and plan = 'pro' and (pro_hasta is null or pro_hasta >= current_date))
$$;

-- 2. El VIP activa o saca el plan Pro (hasta = null: sin vencimiento)
create or replace function public.vip_plan_grupo(p_grupo uuid, p_plan text, p_hasta date default null)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo el Admin VIP'; end if;
  if p_plan not in ('gratis', 'pro') then raise exception 'Plan inválido'; end if;
  update grupos set plan = p_plan, pro_hasta = case when p_plan = 'pro' then p_hasta else null end where id = p_grupo;
end;
$$;

-- 3. El admin del grupo (o el VIP) configura su grupo Pro
create or replace function public.config_grupo_pro(p_grupo uuid, p_logo text, p_color text, p_torneos text[],
                                                   p_aprobar boolean, p_mensaje text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (es_admin_grupo(p_grupo) or es_admin()) then raise exception 'Solo el admin del grupo'; end if;
  if not es_pro(p_grupo) then raise exception 'El grupo no es Pro'; end if;
  update grupos set
    logo_url = nullif(trim(p_logo), ''),
    color = nullif(trim(p_color), ''),
    torneos = case when coalesce(array_length(p_torneos, 1), 0) = 0 then null else p_torneos end,
    aprobar_entradas = coalesce(p_aprobar, false),
    mensaje_fijado = nullif(trim(p_mensaje), '')
  where id = p_grupo;
end;
$$;

-- 4. Pedidos para entrar a un grupo que pide aprobación
create table if not exists public.grupo_solicitudes (
  grupo_id uuid not null references public.grupos(id) on delete cascade,
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (grupo_id, usuario_id)
);
alter table public.grupo_solicitudes enable row level security;
drop policy if exists solicitudes_ver on public.grupo_solicitudes;
drop policy if exists solicitudes_cancelar on public.grupo_solicitudes;
create policy solicitudes_ver on public.grupo_solicitudes for select to authenticated
  using (usuario_id = auth.uid() or es_admin_grupo(grupo_id) or es_admin());
create policy solicitudes_cancelar on public.grupo_solicitudes for delete to authenticated
  using (usuario_id = auth.uid() or es_admin_grupo(grupo_id) or es_admin());
revoke all on public.grupo_solicitudes from anon, authenticated;
grant select, delete on public.grupo_solicitudes to authenticated; -- se crean solo con unirse_grupo

create or replace function public.responder_solicitud(p_grupo uuid, p_usuario uuid, p_aceptar boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (es_admin_grupo(p_grupo) or es_admin()) then raise exception 'Solo el admin del grupo'; end if;
  delete from grupo_solicitudes where grupo_id = p_grupo and usuario_id = p_usuario;
  if not found then raise exception 'Ese pedido ya no existe'; end if;
  if p_aceptar and not exists (select 1 from grupo_miembros where grupo_id = p_grupo and usuario_id = p_usuario) then
    insert into grupo_miembros (grupo_id, usuario_id, is_admin) values (p_grupo, p_usuario, false);
  end if;
end;
$$;

-- 5. unirse_grupo (SQL 25) con aprobación: en un grupo Pro que la pide, queda como pedido y devuelve {pendiente}.
create or replace function public.unirse_grupo(p_nombre text, p_codigo text, p_grupo uuid default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  n integer;
  g record;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;

  select count(*) into n from grupos
   where lower(nombre) = lower(trim(p_nombre)) and codigo = upper(trim(p_codigo))
     and (p_grupo is null or id = p_grupo);
  if n = 0 then return jsonb_build_object('error', 'no_encontrado'); end if;

  if n > 1 then
    return jsonb_build_object('candidatos', (
      select jsonb_agg(jsonb_build_object('id', gr.id, 'nombre', gr.nombre, 'descripcion', gr.descripcion,
                                          'creador', coalesce(u.nombre, 'señaldegol (Admin)')))
      from grupos gr left join usuarios u on u.id = gr.creador_id
      where lower(gr.nombre) = lower(trim(p_nombre)) and gr.codigo = upper(trim(p_codigo))));
  end if;

  select id, nombre, aprobar_entradas into g from grupos
   where lower(nombre) = lower(trim(p_nombre)) and codigo = upper(trim(p_codigo))
     and (p_grupo is null or id = p_grupo);
  if exists (select 1 from grupo_miembros where grupo_id = g.id and usuario_id = auth.uid()) then
    return jsonb_build_object('error', 'ya_miembro');
  end if;

  if g.aprobar_entradas and es_pro(g.id) then
    insert into grupo_solicitudes (grupo_id, usuario_id) values (g.id, auth.uid()) on conflict do nothing;
    return jsonb_build_object('pendiente', true, 'nombre', g.nombre);
  end if;

  insert into grupo_miembros (grupo_id, usuario_id, is_admin) values (g.id, auth.uid(), false);
  return jsonb_build_object('ok', true, 'nombre', g.nombre);
end;
$$;

revoke execute on function public.es_pro(uuid), public.vip_plan_grupo(uuid, text, date),
  public.config_grupo_pro(uuid, text, text, text[], boolean, text), public.responder_solicitud(uuid, uuid, boolean)
  from public, anon;
grant execute on function public.es_pro(uuid), public.vip_plan_grupo(uuid, text, date),
  public.config_grupo_pro(uuid, text, text, text[], boolean, text), public.responder_solicitud(uuid, uuid, boolean)
  to authenticated;

-- 6. tabla_posiciones (SQL 34): en un grupo Pro con torneos elegidos, solo cuentan esos torneos.
create or replace function public.tabla_posiciones(p_torneo text default null, p_fecha integer default null, p_grupo uuid default null)
returns table (usuario_id uuid, nombre text, nombre_real text, equipo_favorito text,
               pts integer, ap integer, ag integer, total integer)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  elegidos text[];
begin
  if auth.uid() is null and coalesce(auth.role(), '') <> 'service_role' then raise exception 'Tenés que iniciar sesión'; end if;
  if p_grupo is not null and auth.uid() is not null and not (es_miembro(p_grupo) or es_admin()) then
    raise exception 'No sos miembro de ese grupo';
  end if;
  if p_grupo is not null and es_pro(p_grupo) then
    select gr.torneos into elegidos from grupos gr where gr.id = p_grupo;
  end if;

  return query
  with gente as (
    select u.id, u.nombre, u.nombre_real, u.equipo_favorito from usuarios u
    where p_grupo is null
       or exists (select 1 from grupo_miembros m where m.grupo_id = p_grupo and m.usuario_id = u.id)
       or exists (select 1 from grupos g where g.id = p_grupo and g.creador_id = u.id)
  ),
  autos as (
    select a.usuario_id, a.torneo_clave, a.fecha_numero,
           row_number() over (partition by a.usuario_id, a.torneo_clave, a.seg order by a.creado_en, a.fecha_numero) as rn
    from (
      select x.*, (select count(*) from renovaciones_randoms r
                   where r.usuario_id = x.usuario_id and r.torneo_clave = x.torneo_clave
                     and r.grupo_id is not distinct from p_grupo and r.creado_en < x.creado_en) as seg
      from autos_usados x
      where x.usuario_id in (select id from gente) and (p_torneo is null or x.torneo_clave = p_torneo)
        and (elegidos is null or x.torneo_clave = any (elegidos))
    ) a
  ),
  preds as (
    select pr.usuario_id, pr.goles_local as pl, pr.goles_visitante as pv,
           pa.goles_local as rl, pa.goles_visitante as rv, f.numero,
           (pr.es_blanco or exists (select 1 from autos s where s.rn > 3 and s.usuario_id = pr.usuario_id
                                     and s.torneo_clave = pr.torneo_clave and s.fecha_numero = f.numero)) as anulado
    from pronosticos pr
    join partidos pa on pa.id = pr.partido_id
    join fechas f on f.id = pa.fecha_id
    where pr.usuario_id in (select id from gente) and (p_torneo is null or pr.torneo_clave = p_torneo)
      and (elegidos is null or pr.torneo_clave = any (elegidos))
  ),
  validos as (
    select * from preds
    where not anulado and rl is not null and rv is not null and (p_fecha is null or numero = p_fecha)
  )
  select g.id, g.nombre, g.nombre_real, g.equipo_favorito,
         coalesce(sum(case when sign(v.pl - v.pv) <> sign(v.rl - v.rv) then 0
                           when v.pl = v.rl and v.pv = v.rv then case when v.rl + v.rv >= 4 then 4 else 2 end
                           else 1 end), 0)::int,
         (count(*) filter (where sign(v.pl - v.pv) = sign(v.rl - v.rv)))::int,
         (count(*) filter (where v.pl = v.rl and v.pv = v.rv))::int,
         count(v.usuario_id)::int
  from gente g
  join (select distinct p.usuario_id from preds p) con on con.usuario_id = g.id
  left join validos v on v.usuario_id = g.id
  group by g.id, g.nombre, g.nombre_real, g.equipo_favorito
  order by 5 desc, 2;
end;
$$;
revoke execute on function public.tabla_posiciones(text, integer, uuid) from public, anon;
grant execute on function public.tabla_posiciones(text, integer, uuid) to authenticated, service_role;

commit;

-- Verificación: columnas nuevas, la tabla de pedidos con sus políticas y las funciones
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'grupos' and column_name in
   ('plan', 'pro_hasta', 'logo_url', 'color', 'torneos', 'aprobar_entradas', 'mensaje_fijado') order by 1;
select policyname, cmd from pg_policies where tablename = 'grupo_solicitudes' order by 1;
select proname from pg_proc where proname in ('es_pro', 'vip_plan_grupo', 'config_grupo_pro', 'responder_solicitud',
                                               'unirse_grupo', 'tabla_posiciones') order by 1;
