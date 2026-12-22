-- Señal de Gol — Apertura 2027, fecha 9 (fin de semana del 21/03/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 9) then
    raise exception 'No existe la fecha 9 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 9) then
    raise exception 'La fecha 9 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Gimnasia (LP)', 'San Lorenzo'),
  (1, 'Godoy Cruz', 'Barracas Central'),
  (2, 'Gimnasia (M)', 'Defensa y Justicia'),
  (3, 'Tigre', 'Central Córdoba'),
  (4, 'Argentinos Juniors', 'Newells'),
  (5, 'Racing Club', 'Lanus'),
  (6, 'River Plate', 'Unión'),
  (7, 'Huracan', 'Estudiantes (LP)'),
  (8, 'Dep Riestra', 'Dep Madryn'),
  (9, 'Sarmiento', 'Ind Rivadavia'),
  (10, 'Atl Tucumán', 'Vélez Sarsfield'),
  (11, 'Rosario Central', 'Platense'),
  (12, 'Banfield', 'Independiente'),
  (13, 'Instituto (CBA)', 'Boca Juniors'),
  (14, 'Belgrano (CBA)', 'Talleres (CBA)')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 9;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 9 order by p.posicion;
