-- Señal de Gol — Apertura 2027, fecha 15 (fin de semana del 09/05/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 15) then
    raise exception 'No existe la fecha 15 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 15) then
    raise exception 'La fecha 15 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Barracas Central', 'Central Córdoba'),
  (1, 'San Lorenzo', 'Newells'),
  (2, 'Talleres (CBA)', 'Lanus'),
  (3, 'Gimnasia (LP)', 'Unión'),
  (4, 'Godoy Cruz', 'River Plate'),
  (5, 'Gimnasia (M)', 'Racing Club'),
  (6, 'Tigre', 'Argentinos Juniors'),
  (7, 'Atl Tucumán', 'Dep Riestra'),
  (8, 'Rosario Central', 'Huracan'),
  (9, 'Banfield', 'Belgrano (CBA)'),
  (10, 'Instituto (CBA)', 'Estudiantes (LP)'),
  (11, 'Boca Juniors', 'Dep Madryn'),
  (12, 'Independiente', 'Ind Rivadavia'),
  (13, 'Platense', 'Vélez Sarsfield'),
  (14, 'Sarmiento', 'Defensa y Justicia')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 15;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 15 order by p.posicion;
