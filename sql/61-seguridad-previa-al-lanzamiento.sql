-- Señal de Gol — Controles de seguridad antes del lanzamiento (D-063)
-- Ejecutar a mano (primero en la base de pruebas), ANTES de publicar la página nueva. No borra ni cambia datos de nadie.
-- Después de publicar la página: sql/62.

begin;

-- 1. Nombres: largo, letras de otros alfabetos o invisibles (para copiar el nombre de otro) y nombres reservados.
create or replace function public.usuario_controlado()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare clave text;
begin
  if tg_op = 'INSERT' or new.nombre is distinct from old.nombre then
    new.nombre := regexp_replace(btrim(coalesce(new.nombre, '')), '\s+', ' ', 'g');
    if new.nombre ilike 'eliminado-%' then
      -- Solo lo pone la función cuentas al borrar una cuenta (sin sesión de usuario): esconde de las tablas.
      if auth.uid() is not null or new.nombre <> 'eliminado-' || left(new.id::text, 8) then
        raise exception 'Ese nombre de usuario está reservado. Elegí otro.';
      end if;
    else
      if char_length(new.nombre) not between 2 and 40 then raise exception 'El usuario debe tener entre 2 y 40 caracteres.'; end if;
      if new.nombre ~ '[\u0000-\u001F\u007F-\u00A0\u00AD\u0370-\u058F\u200B-\u200F\u2028-\u202F\u2060-\u206F\u3164\uFEFF\uFF00-\uFFEF]' then
        raise exception 'El nombre de usuario tiene letras que no se pueden usar.';
      end if;
      clave := regexp_replace(nombre_clave(new.nombre), '[^a-z0-9]', '', 'g');
      if not coalesce(new.es_admin, false)
         and clave ~ '^(el)?(admin|administrador|administradora|administracion|vip|senaldegol|soporte|moderador|moderadora)(admin|vip|oficial|senaldegol|soporte)*$' then
        raise exception 'Ese nombre de usuario está reservado. Elegí otro.';
      end if;
    end if;
  end if;
  if char_length(new.nombre_real) > 60 and (tg_op = 'INSERT' or new.nombre_real is distinct from old.nombre_real) then
    raise exception 'El nombre real puede tener hasta 60 caracteres.';
  end if;
  if char_length(new.equipo_favorito) > 60 and (tg_op = 'INSERT' or new.equipo_favorito is distinct from old.equipo_favorito) then
    raise exception 'El equipo no es válido.';
  end if;
  return new;
end;
$$;
revoke execute on function public.usuario_controlado() from public, anon, authenticated;
drop trigger if exists usuario_controlado on public.usuarios;
create trigger usuario_controlado before insert or update on public.usuarios
  for each row execute function public.usuario_controlado();

-- 2. Grupos: largos.
alter table public.grupos drop constraint if exists grupos_largos;
alter table public.grupos add constraint grupos_largos check (
  char_length(btrim(nombre)) between 1 and 50 and char_length(coalesce(descripcion, '')) <= 200
  and char_length(btrim(codigo)) between 4 and 12);

-- 3. Avisos al celular: solo a los servicios de avisos de los navegadores (no a cualquier servidor).
alter table public.push_suscripciones drop constraint if exists push_servicio_conocido;
alter table public.push_suscripciones add constraint push_servicio_conocido check (
  char_length(endpoint) <= 1000 and endpoint ~
  '^https://(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/');

-- 4. Intentos fallidos de entrar a un grupo (los lee y escribe solo unirse_grupo).
create table if not exists public.intentos_grupo (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  creado_en timestamptz not null default now());
create index if not exists intentos_grupo_usuario_idx on public.intentos_grupo (usuario_id, creado_en);
alter table public.intentos_grupo enable row level security;
revoke all on public.intentos_grupo from public, anon, authenticated;

-- 5. Nombre real: solo el propio, el de los compañeros de grupo, el de quien pide entrar a un grupo que administro y,
--    para el Admin VIP, todos. Es lo que promete la política de privacidad.
create or replace function public.nombres_reales(p_ids uuid[])
returns table (id uuid, nombre_real text)
language sql
stable security definer
set search_path to 'public'
as $$
  with mios as (
    select m.grupo_id from grupo_miembros m where m.usuario_id = auth.uid()
    union select g.id from grupos g where g.creador_id = auth.uid()
  )
  select u.id, u.nombre_real from usuarios u
  where auth.uid() is not null and u.id = any (p_ids) and (
    u.id = auth.uid() or es_admin()
    or exists (select 1 from grupo_miembros m where m.usuario_id = u.id and m.grupo_id in (select grupo_id from mios))
    or exists (select 1 from grupos g where g.creador_id = u.id and g.id in (select grupo_id from mios))
    or exists (select 1 from grupo_solicitudes s where s.usuario_id = u.id and es_admin_grupo(s.grupo_id)));
$$;
revoke execute on function public.nombres_reales(uuid[]) from public, anon;
grant execute on function public.nombres_reales(uuid[]) to authenticated;

-- 6. tabla_posiciones y estado_fecha: sin nombre real fuera de un grupo. unirse_grupo: tope de intentos.
CREATE OR REPLACE FUNCTION public.estado_fecha(f uuid, g uuid DEFAULT NULL::uuid)
 RETURNS TABLE(usuario_id uuid, nombre text, nombre_real text, cargados integer, total integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  con_real boolean := g is not null or es_admin();  -- nombre real: solo dentro del grupo (D-063)
begin
  if auth.uid() is null then raise exception 'Tenés que iniciar sesión'; end if;
  if g is not null and not (es_miembro(g) or es_admin()) then raise exception 'No sos miembro de ese grupo'; end if;

  return query
  with partidos_fecha as (select p.id from partidos p where p.fecha_id = f),
       gente as (
         select u.id, u.nombre, u.nombre_real from usuarios u
         where g is null
            or exists (select 1 from grupo_miembros m where m.grupo_id = g and m.usuario_id = u.id)
            or exists (select 1 from grupos gr where gr.id = g and gr.creador_id = u.id)
       )
  select ge.id, ge.nombre, case when con_real then ge.nombre_real end,
         (select count(*)::int from pronosticos pr where pr.usuario_id = ge.id and pr.partido_id in (select id from partidos_fecha)),
         (select count(*)::int from partidos_fecha)
  from gente ge
  order by 4 desc, 2;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.tabla_posiciones(p_torneo text DEFAULT NULL::text, p_fecha integer DEFAULT NULL::integer, p_grupo uuid DEFAULT NULL::uuid)
 RETURNS TABLE(usuario_id uuid, nombre text, nombre_real text, equipo_favorito text, pts integer, ap integer, ag integer, total integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
declare
  elegidos text[];
  con_real boolean := p_grupo is not null or es_admin();  -- nombre real: solo dentro del grupo (D-063)
  archivadas text[];
begin
  if auth.uid() is null and coalesce(auth.role(), '') <> 'service_role' then raise exception 'Tenés que iniciar sesión'; end if;
  if p_grupo is not null and auth.uid() is not null and not (es_miembro(p_grupo) or es_admin()) then
    raise exception 'No sos miembro de ese grupo';
  end if;
  if p_grupo is not null and es_pro(p_grupo) then
    select gr.torneos into elegidos from grupos gr where gr.id = p_grupo;
    -- D-052: las temporadas archivadas de los torneos elegidos también cuentan como elegidas.
    if elegidos is not null then
      elegidos := elegidos || array(select a.clave from torneos a join torneos v on v.id = a.archivo_de where v.clave = any (elegidos));
    end if;
  end if;
  -- D-052: sin torneo elegido ("Todos") solo cuentan las temporadas actuales.
  if p_torneo is null then
    archivadas := array(select a.clave from torneos a where a.archivo_de is not null);
  else
    archivadas := '{}';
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
        and not (x.torneo_clave = any (archivadas))
    ) a
  ),
  preds as (
    select pr.usuario_id, pr.goles_local as pl, pr.goles_visitante as pv,
           pa.goles_local as rl, pa.goles_visitante as rv, f.numero,
           (pr.es_blanco or (pr.es_auto and exists (select 1 from autos s where s.rn > 3 and s.usuario_id = pr.usuario_id
                                     and s.torneo_clave = pr.torneo_clave and s.fecha_numero = f.numero))) as anulado
    from pronosticos pr
    join partidos pa on pa.id = pr.partido_id
    join fechas f on f.id = pa.fecha_id
    where pr.usuario_id in (select id from gente) and (p_torneo is null or pr.torneo_clave = p_torneo)
      and (elegidos is null or pr.torneo_clave = any (elegidos))
      and not (pr.torneo_clave = any (archivadas))
  ),
  validos as (
    select * from preds
    where not anulado and rl is not null and rv is not null and (p_fecha is null or numero = p_fecha)
  )
  select g.id, g.nombre, case when con_real then g.nombre_real end, g.equipo_favorito,
         coalesce(sum(case when v.usuario_id is null then 0
                           when sign(v.pl - v.pv) <> sign(v.rl - v.rv) then 0
                           when v.pl = v.rl and v.pv = v.rv then case when v.rl + v.rv >= 4 then 4 else 2 end
                           else 1 end), 0)::int,
         (count(*) filter (where sign(v.pl - v.pv) = sign(v.rl - v.rv)))::int,
         (count(*) filter (where v.pl = v.rl and v.pv = v.rv))::int,
         count(v.usuario_id)::int
  from gente g
  left join validos v on v.usuario_id = g.id
  -- Están todos, con 0 si no jugaron (D-062). Quedan afuera las cuentas borradas sin pronósticos y, en una temporada
  -- archivada, quienes no la jugaron (pueden haberse registrado después).
  where exists (select 1 from preds p where p.usuario_id = g.id)
     or (g.nombre not like 'eliminado-%'
         and not exists (select 1 from torneos a where a.clave = p_torneo and a.archivo_de is not null))
  group by g.id, g.nombre, g.nombre_real, g.equipo_favorito
  order by 5 desc, 2;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.unirse_grupo(p_nombre text, p_codigo text, p_grupo uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  n integer;
  g record;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;

  -- Hasta 10 intentos fallidos cada 15 minutos por cuenta: que no se pueda adivinar un código probando (D-063).
  -- El candado evita que muchos pedidos a la vez pasen antes de que se anote el primero.
  perform pg_advisory_xact_lock(hashtextextended('unirse_grupo' || auth.uid()::text, 0));
  delete from intentos_grupo where usuario_id = auth.uid() and creado_en < now() - interval '15 minutes';
  if (select count(*) from intentos_grupo where usuario_id = auth.uid()) >= 10 then
    return jsonb_build_object('error', 'muchos_intentos');
  end if;

  select count(*) into n from grupos
   where lower(nombre) = lower(trim(p_nombre)) and codigo = upper(trim(p_codigo))
     and (p_grupo is null or id = p_grupo);
  if n = 0 then
    insert into intentos_grupo (usuario_id) values (auth.uid());
    return jsonb_build_object('error', 'no_encontrado');
  end if;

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
$function$
;

-- 7. Permisos de más (las políticas ya los frenaban; así no dependen solo de ellas).
revoke all on public.recuperaciones from anon, authenticated;
revoke all on public.visitas_dia from anon;
revoke insert, update, delete on public.autos_usados from anon, authenticated;
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

commit;
