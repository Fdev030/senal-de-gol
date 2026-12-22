-- Señal de Gol — Apertura 2027, fecha 4 (fin de semana del 14/02/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 4) then
    raise exception 'No existe la fecha 4 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 4) then
    raise exception 'La fecha 4 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Central Córdoba', 'Lanus'),
  (1, 'Defensa y Justicia', 'Unión'),
  (2, 'Barracas Central', 'Boca Juniors'),
  (3, 'San Lorenzo', 'Racing Club'),
  (4, 'Belgrano (CBA)', 'Argentinos Juniors'),
  (5, 'Gimnasia (LP)', 'Tigre'),
  (6, 'Godoy Cruz', 'Gimnasia (M)'),
  (7, 'Banfield', 'Atl Tucumán'),
  (8, 'Instituto (CBA)', 'Sarmiento'),
  (9, 'River Plate', 'Dep Riestra'),
  (10, 'Independiente', 'Huracan'),
  (11, 'Platense', 'Talleres (CBA)'),
  (12, 'Vélez Sarsfield', 'Estudiantes (LP)'),
  (13, 'Ind Rivadavia', 'Dep Madryn'),
  (14, 'Newells', 'Rosario Central')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 4;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 4 order by p.posicion;
