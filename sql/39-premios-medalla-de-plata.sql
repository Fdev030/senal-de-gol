-- Señal de Gol — Premios: se permite "de plata" (medalla de plata, copa de plata) (D-027, ajuste del 2026-12-06)
-- Ejecutar a mano (primero en la base de pruebas). Va junto con el cambio de textoConDinero() en public/js/utilidades.js.
--
-- Franco: "medalla de plata" se entiende que no es dinero. Antes de buscar palabras de dinero se reemplaza "de plata"
-- por "de metal"; "plata" sola ("se lleva la plata") sigue rechazada. Mismo cuerpo que sql/37 con esa línea agregada.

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
    t := regexp_replace(t, '\mde plata\M', 'de metal', 'g');
    if t ~ '\m(pesos?|dolar(es)?|euros?|usd|ars|eur|lucas?|palos?|mangos?|guita|plata|efectivo|transferencias?|cbu|cvu|mercado ?pago|mil|miles|millon(es)?|cien(tos?)?)\M' then
      raise exception 'Los premios no pueden ser de dinero: no menciones montos ni monedas.' using errcode = 'check_violation';
    end if;
  end loop;
  return new;
end;
$$;

commit;

-- Verificación (no guarda nada): "Medalla de plata" pasa; "Se lleva la plata" da error.
begin;
update grupo_premios set activo = true, premios = array['Medalla de plata y copa de plata'] where grupo_id = (select grupo_id from grupo_premios limit 1);
rollback;
