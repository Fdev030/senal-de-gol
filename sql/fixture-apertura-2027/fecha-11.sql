-- Señal de Gol — Apertura 2027, fecha 11 (fin de semana del 11/04/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 11) then
    raise exception 'No existe la fecha 11 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 11) then
    raise exception 'La fecha 11 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Belgrano (CBA)', 'Barracas Central'),
  (1, 'Gimnasia (LP)', 'Defensa y Justicia'),
  (2, 'Godoy Cruz', 'Central Córdoba'),
  (3, 'Gimnasia (M)', 'Newells'),
  (4, 'Tigre', 'Lanus'),
  (5, 'Argentinos Juniors', 'Unión'),
  (6, 'Racing Club', 'River Plate'),
  (7, 'Dep Riestra', 'Talleres (CBA)'),
  (8, 'Sarmiento', 'Estudiantes (LP)'),
  (9, 'Atl Tucumán', 'Dep Madryn'),
  (10, 'Rosario Central', 'Ind Rivadavia'),
  (11, 'Banfield', 'Vélez Sarsfield'),
  (12, 'Instituto (CBA)', 'Platense'),
  (13, 'Boca Juniors', 'Independiente'),
  (14, 'San Lorenzo', 'Huracan')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 11;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 11 order by p.posicion;
