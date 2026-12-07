-- Señal de Gol — Cobros con Mercado Pago: premium de jugadores y grupos Pro (D-038, fase 4 del plan de ingresos)
-- Ejecutar a mano (primero en la base de pruebas). Va junto con las funciones `pagos` y `mp-aviso` y la página.
--
-- Todo queda APAGADO hasta que Franco tenga monotributo y cuenta de Mercado Pago: ajustes_cobro.cobros_activos = false.
-- Con los cobros apagados no se ve nada nuevo en la página, no se puede pagar y no rige el tope de grupos.
-- Para prenderlos (después de cargar los secretos de las funciones):
--   update public.ajustes_cobro set cobros_activos = true;
--
-- Premium: pago único por temporada (hasta el 31/12; si se compra en diciembre, hasta el 31/12 del año siguiente).
-- Da estadísticas avanzadas, insignia ⭐, temas de colores y grupos sin tope. Nunca da ventaja en los puntos.
-- Grupo Pro: el admin del grupo lo paga (plan chico o mediano); queda Pro hasta el 31/12 con tope de miembros.
-- Lo que cambia el estado (premium_hasta, plan del grupo, pagos) lo hace solo la función mp-aviso con service role,
-- después de confirmar el pago con la API de Mercado Pago. Desde la página no se puede.

begin;

-- 1. Interruptor y precios (los lee cualquiera; los cambia solo el VIP)
create table if not exists public.ajustes_cobro (
  id boolean primary key default true check (id),            -- una sola fila
  cobros_activos boolean not null default false,
  precio_premium integer not null default 4990,               -- en pesos, por temporada
  precio_pro_chico integer not null default 48000,            -- hasta 30 jugadores (con 20% de lanzamiento)
  precio_pro_mediano integer not null default 120000,         -- hasta 100 jugadores (con 20% de lanzamiento)
  tope_grupos_gratis integer not null default 3,
  actualizado_en timestamptz not null default now()
);
insert into public.ajustes_cobro (id) values (true) on conflict do nothing;
alter table public.ajustes_cobro enable row level security;
drop policy if exists ajustes_ver on public.ajustes_cobro;
drop policy if exists ajustes_vip on public.ajustes_cobro;
create policy ajustes_ver on public.ajustes_cobro for select to anon, authenticated using (true);
create policy ajustes_vip on public.ajustes_cobro for update to authenticated using (es_admin()) with check (es_admin());
revoke all on public.ajustes_cobro from anon, authenticated;
grant select on public.ajustes_cobro to anon, authenticated;
grant update (cobros_activos, precio_premium, precio_pro_chico, precio_pro_mediano, tope_grupos_gratis)
  on public.ajustes_cobro to authenticated;

-- 2. Premium del jugador
alter table public.usuarios add column if not exists premium_hasta date;
grant select (premium_hasta) on public.usuarios to authenticated; -- update: no (solo mp-aviso)

create or replace function public.es_premium(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from usuarios where id = u and premium_hasta >= current_date)
$$;

-- 3. Tope de miembros de un grupo Pro comprado (null: sin tope, como los que activa el VIP a mano)
alter table public.grupos add column if not exists pro_tope integer;
grant select (pro_tope) on public.grupos to authenticated;

-- 4. Pagos: una fila por intento. La crea y la actualiza solo el servidor (funciones con service role).
create table if not exists public.pagos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  tipo text not null check (tipo in ('premium', 'pro_chico', 'pro_mediano')),
  grupo_id uuid references public.grupos(id) on delete set null,
  monto integer not null check (monto > 0),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobado', 'rechazado', 'devuelto')),
  hasta date,                                                   -- hasta cuándo da premium o Pro, si se aprueba
  mp_preferencia text,
  mp_pago text unique,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index if not exists pagos_usuario_idx on public.pagos (usuario_id, creado_en desc);
alter table public.pagos enable row level security;
drop policy if exists pagos_ver on public.pagos;
create policy pagos_ver on public.pagos for select to authenticated using (usuario_id = auth.uid() or es_admin());
revoke all on public.pagos from anon, authenticated;
grant select on public.pagos to authenticated;

-- 5. Tope de grupos para los que no son premium: rige SOLO con los cobros prendidos.
create or replace function public.controlar_tope_grupos() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  fila jsonb := to_jsonb(new);
  quien uuid;
  grupo uuid;
  aj record;
  n integer;
begin
  if tg_table_name = 'grupos' then quien := (fila ->> 'creador_id')::uuid;
  else quien := (fila ->> 'usuario_id')::uuid; grupo := (fila ->> 'grupo_id')::uuid; end if;
  select cobros_activos, tope_grupos_gratis into aj from ajustes_cobro limit 1;
  if not coalesce(aj.cobros_activos, false) or quien is null then return new; end if;
  if exists (select 1 from usuarios where id = quien and es_admin) or es_premium(quien) then return new; end if;
  -- Al crear su grupo, el creador se agrega como primer miembro: ya se contó al crear el grupo.
  if grupo is not null and exists (select 1 from grupos g where g.id = grupo and g.creador_id = quien)
     and not exists (select 1 from grupo_miembros m where m.grupo_id = grupo) then
    return new;
  end if;
  select count(*) into n from grupo_miembros where usuario_id = quien;
  if n >= aj.tope_grupos_gratis then
    raise exception 'TOPE_GRUPOS: sin premium se puede estar en hasta % grupos', aj.tope_grupos_gratis;
  end if;
  return new;
end;
$$;
drop trigger if exists tope_grupos_crear on public.grupos;
create trigger tope_grupos_crear before insert on public.grupos for each row execute function public.controlar_tope_grupos();
drop trigger if exists tope_grupos_sumar on public.grupo_miembros;
create trigger tope_grupos_sumar before insert on public.grupo_miembros for each row execute function public.controlar_tope_grupos();

-- 6. Tope de miembros de un grupo Pro comprado
create or replace function public.controlar_tope_pro() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  tope integer;
begin
  select pro_tope into tope from grupos where id = new.grupo_id and es_pro(id);
  if tope is not null and (select count(*) from grupo_miembros where grupo_id = new.grupo_id) >= tope then
    raise exception 'TOPE_PRO: el grupo llegó a los % jugadores de su plan', tope;
  end if;
  return new;
end;
$$;
drop trigger if exists tope_pro_sumar on public.grupo_miembros;
create trigger tope_pro_sumar before insert on public.grupo_miembros for each row execute function public.controlar_tope_pro();

-- 7. Aplicar el resultado de un pago (solo la función mp-aviso, con service role, después de preguntarle a Mercado Pago).
-- Idempotente: si Mercado Pago avisa dos veces, la segunda no cambia nada.
create or replace function public.fin_temporada() returns date
language sql stable set search_path = public as $$
  -- La temporada es el año. En diciembre ya se vende la siguiente.
  select case when extract(month from (now() at time zone 'America/Argentina/Buenos_Aires')) = 12
              then make_date(extract(year from (now() at time zone 'America/Argentina/Buenos_Aires'))::int + 1, 12, 31)
              else make_date(extract(year from (now() at time zone 'America/Argentina/Buenos_Aires'))::int, 12, 31) end
$$;

create or replace function public.aplicar_pago(p_pago uuid, p_mp text, p_estado text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  p record;
  v_hasta date;
begin
  if p_estado not in ('aprobado', 'rechazado', 'devuelto') then raise exception 'Estado inválido'; end if;
  select * into p from pagos where id = p_pago for update;
  if not found then return 'no_existe'; end if;
  if p.estado = p_estado then return 'sin_cambios'; end if;
  if p.estado = 'devuelto' then return 'ya_devuelto'; end if;

  if p_estado = 'aprobado' then
    -- Hasta el fin de la temporada en venta; si ya la tenía cubierta, un año más (pagar dos veces nunca se pierde).
    v_hasta := fin_temporada();
    if (case when p.tipo = 'premium' then (select premium_hasta from usuarios where id = p.usuario_id)
             else (select pro_hasta from grupos where id = p.grupo_id) end) >= v_hasta then
      v_hasta := (case when p.tipo = 'premium' then (select premium_hasta from usuarios where id = p.usuario_id)
                       else (select pro_hasta from grupos where id = p.grupo_id) end + interval '1 year')::date;
    end if;
    update pagos set estado = 'aprobado', mp_pago = p_mp, hasta = v_hasta, actualizado_en = now() where id = p.id;
    if p.tipo = 'premium' then
      update usuarios set premium_hasta = greatest(coalesce(premium_hasta, v_hasta), v_hasta) where id = p.usuario_id;
    elsif p.grupo_id is not null then
      update grupos set plan = 'pro', pro_hasta = greatest(coalesce(pro_hasta, v_hasta), v_hasta),
                        pro_tope = case p.tipo when 'pro_chico' then 30 else 100 end
       where id = p.grupo_id;
    end if;
    return 'aprobado';
  end if;

  if p_estado = 'devuelto' and p.estado = 'aprobado' then
    update pagos set estado = 'devuelto', mp_pago = coalesce(mp_pago, p_mp), actualizado_en = now() where id = p.id;
    if p.tipo = 'premium' then
      update usuarios set premium_hasta = (select max(x.hasta) from pagos x where x.usuario_id = p.usuario_id
                                            and x.tipo = 'premium' and x.estado = 'aprobado')
       where id = p.usuario_id;
    elsif p.grupo_id is not null then
      v_hasta := (select max(x.hasta) from pagos x where x.grupo_id = p.grupo_id and x.tipo <> 'premium' and x.estado = 'aprobado');
      update grupos set pro_hasta = v_hasta, plan = case when v_hasta is null then 'gratis' else plan end,
                        pro_tope = case when v_hasta is null then null else pro_tope end
       where id = p.grupo_id and pro_hasta = p.hasta;
    end if;
    return 'devuelto';
  end if;

  if p.estado = 'pendiente' then
    update pagos set estado = p_estado, mp_pago = coalesce(mp_pago, p_mp), actualizado_en = now() where id = p.id;
    return p_estado;
  end if;
  return 'sin_cambios';
end;
$$;
revoke execute on function public.aplicar_pago(uuid, text, text), public.fin_temporada() from public, anon, authenticated;
grant execute on function public.aplicar_pago(uuid, text, text), public.fin_temporada() to service_role;

revoke execute on function public.es_premium(uuid) from public, anon;
grant execute on function public.es_premium(uuid) to authenticated, service_role;

commit;

-- Verificación
select cobros_activos, precio_premium, precio_pro_chico, precio_pro_mediano, tope_grupos_gratis from public.ajustes_cobro;
select tgname from pg_trigger where tgname in ('tope_grupos_crear', 'tope_grupos_sumar', 'tope_pro_sumar') order by 1;
select policyname, cmd from pg_policies where tablename in ('pagos', 'ajustes_cobro') order by 1;
