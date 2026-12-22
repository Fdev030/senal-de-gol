-- Señal de Gol — Apertura 2027, fecha 5 (fin de semana del 21/02/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 5) then
    raise exception 'No existe la fecha 5 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 5) then
    raise exception 'La fecha 5 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Gimnasia (M)', 'Gimnasia (LP)'),
  (1, 'Tigre', 'Belgrano (CBA)'),
  (2, 'Argentinos Juniors', 'San Lorenzo'),
  (3, 'Racing Club', 'Barracas Central'),
  (4, 'River Plate', 'Defensa y Justicia'),
  (5, 'Unión', 'Central Córdoba'),
  (6, 'Lanus', 'Newells'),
  (7, 'Estudiantes (LP)', 'Ind Rivadavia'),
  (8, 'Talleres (CBA)', 'Vélez Sarsfield'),
  (9, 'Huracan', 'Platense'),
  (10, 'Dep Riestra', 'Independiente'),
  (11, 'Sarmiento', 'Boca Juniors'),
  (12, 'Atl Tucumán', 'Instituto (CBA)'),
  (13, 'Rosario Central', 'Banfield'),
  (14, 'Godoy Cruz', 'Dep Madryn')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 5;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 5 order by p.posicion;
