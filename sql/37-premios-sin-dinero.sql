-- Señal de Gol — Premios del grupo sin dinero (D-027)
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas). Va junto con el cambio de la página.
--
-- Con el lanzamiento público, cualquier admin de grupo podría escribir "$50.000 al primero" y la app pasaría a parecer
-- una plataforma de apuestas. Esta regla rechaza, en los premios activos, cifras, símbolos de moneda y palabras de
-- dinero. Es la misma regla que textoConDinero() en public/js/utilidades.js (la página avisa antes; esto es el control
-- real, porque la página se puede saltear). Desactivar los premios siempre se permite, aunque el texto viejo tenga montos.

begin;

create or replace function public.premios_sin_dinero()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  txt text;
  t text;
begin
  if not new.activo then
    return new;
  end if;
  foreach txt in array (new.premios || new.nota) loop
    continue when txt is null or txt = '';
    if txt ~ '[0-9]' then
      raise exception 'Los premios no pueden ser de dinero: no uses números ni cifras.' using errcode = 'check_violation';
    end if;
    if txt ~ '[$€£¥¢₿₱₲₡₽₹₩₪₺₫₴₦]' then
      raise exception 'Los premios no pueden ser de dinero: no uses símbolos de moneda.' using errcode = 'check_violation';
    end if;
    t := translate(lower(txt), 'áéíóúüñ', 'aeiouun');
    if t ~ '\m(pesos?|dolar(es)?|euros?|usd|ars|eur|lucas?|palos?|mangos?|guita|plata|efectivo|transferencias?|cbu|cvu|mercado ?pago|mil|miles|millon(es)?|cien(tos?)?)\M' then
      raise exception 'Los premios no pueden ser de dinero: no menciones montos ni monedas.' using errcode = 'check_violation';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists premios_sin_dinero on public.grupo_premios;
create trigger premios_sin_dinero
  before insert or update on public.grupo_premios
  for each row execute function public.premios_sin_dinero();

commit;

-- Verificación 1: el trigger existe.
select tgname from pg_trigger where tgrelid = 'public.grupo_premios'::regclass and not tgisinternal;

-- Verificación 2: grupos que HOY tienen premios activos con dinero (hay que avisarles o desactivarlos).
select g.nombre, gp.premios, gp.nota
from grupo_premios gp join grupos g on g.id = gp.grupo_id
where gp.activo
  and exists (
    select 1 from unnest(gp.premios || gp.nota) x
    where x ~ '[0-9$€£¥¢₿₱₲₡₽₹₩₪₺₫₴₦]'
       or translate(lower(x), 'áéíóúüñ', 'aeiouun') ~ '\m(pesos?|dolar(es)?|euros?|usd|ars|eur|lucas?|palos?|mangos?|guita|plata|efectivo|transferencias?|cbu|cvu|mercado ?pago|mil|miles|millon(es)?|cien(tos?)?)\M'
  );
