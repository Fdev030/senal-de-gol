-- Señal de Gol — Sponsor en el aviso de cierre de fecha (D-040)
-- Ejecutar a mano (primero en la base de pruebas). Va junto con la función avisos-push nueva y la página.
--
-- El aviso "⏰ Cierra en menos de 1 hora" suma "Te la trae <sponsor>": el mismo que se ve en esa fecha cerrada (de la
-- fecha, si no del torneo, si no el general; nunca uno de grupo). Para el informe al sponsor se cuentan esos avisos en
-- sponsor_numeros con el lugar 'aviso' (en "vistas"). Los cuenta solo la función avisos-push (service role).

begin;

alter table public.sponsor_numeros drop constraint if exists sponsor_numeros_lugar_check;
alter table public.sponsor_numeros add constraint sponsor_numeros_lugar_check
  check (lugar in ('fecha', 'tabla', 'publica', 'aviso'));

create or replace function public.sponsor_sumar_avisos(s uuid, n integer)
returns void
language sql security definer set search_path = public as $$
  insert into sponsor_numeros (sponsor_id, dia, lugar, vistas, clics)
  values (s, (now() at time zone 'America/Argentina/Buenos_Aires')::date, 'aviso', greatest(n, 0), 0)
  on conflict on constraint sponsor_numeros_pkey do update set vistas = sponsor_numeros.vistas + excluded.vistas;
$$;
revoke execute on function public.sponsor_sumar_avisos(uuid, integer) from public, anon, authenticated;
grant execute on function public.sponsor_sumar_avisos(uuid, integer) to service_role;

commit;

-- Verificación
select pg_get_constraintdef(oid) from pg_constraint where conname = 'sponsor_numeros_lugar_check';
select proname from pg_proc where proname = 'sponsor_sumar_avisos';
