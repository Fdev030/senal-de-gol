-- Señal de Gol — La base controla lo que manda la página al pronosticar y en el chat (D-060)
-- Ejecutar a mano (primero en la base de pruebas).
--
-- 1. Pronósticos de los jugadores: el torneo sale del partido (antes lo mandaba la página y podía quedar en otro
--    torneo), la hora de carga la pone la base (de ella depende desde qué fecha hay randoms, sql/57), no se pueden
--    marcar como random y los goles van de 0 a 20. No toca lo que hace la base por su cuenta (randoms, renovar
--    temporada): ahí current_user no es "authenticated".
-- 2. Chat: máximo 1000 letras (la página permite 500) y la hora la pone la base.
-- 3. Corrige los pronósticos que ya estaban anotados en otro torneo. No cambia ningún resultado pronosticado.

begin;

create or replace function public.pronostico_controlado()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
begin
  if current_user <> 'authenticated' then return new; end if;
  if new.goles_local not between 0 and 20 or new.goles_visitante not between 0 and 20 then
    raise exception 'Los goles tienen que ser de 0 a 20';
  end if;
  select t.clave into new.torneo_clave
  from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
  where p.id = new.partido_id;
  if new.torneo_clave is null then raise exception 'Ese partido no existe'; end if;
  new.es_auto := false;
  new.es_blanco := false;
  new.created_at := case when tg_op = 'INSERT' then now() else old.created_at end;
  return new;
end;
$function$;
revoke execute on function public.pronostico_controlado() from public, anon, authenticated;

drop trigger if exists pronostico_controlado on public.pronosticos;
create trigger pronostico_controlado before insert or update on public.pronosticos
  for each row execute function public.pronostico_controlado();

create or replace function public.mensaje_controlado()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
begin
  if current_user <> 'authenticated' then return new; end if;
  if char_length(btrim(new.texto)) = 0 then raise exception 'El mensaje está vacío'; end if;
  if char_length(new.texto) > 1000 then raise exception 'El mensaje es demasiado largo'; end if;
  new.created_at := now();
  return new;
end;
$function$;
revoke execute on function public.mensaje_controlado() from public, anon, authenticated;

drop trigger if exists mensaje_controlado on public.comentarios;
create trigger mensaje_controlado before insert on public.comentarios
  for each row execute function public.mensaje_controlado();

update pronosticos pr set torneo_clave = t.clave
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where p.id = pr.partido_id and pr.torneo_clave is distinct from t.clave;

commit;

-- Verificación: las tres tienen que dar true.
select not exists (select 1 from pronosticos pr join partidos p on p.id = pr.partido_id join fechas f on f.id = p.fecha_id
                   join torneos t on t.id = f.torneo_id where pr.torneo_clave is distinct from t.clave) as torneos_bien,
       exists (select 1 from pg_trigger where tgname = 'pronostico_controlado') as control_pronosticos,
       exists (select 1 from pg_trigger where tgname = 'mensaje_controlado') as control_chat;
