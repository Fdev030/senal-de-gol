-- Señal de Gol — Apertura 2027, fecha 14 (fin de semana del 02/05/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 14) then
    raise exception 'No existe la fecha 14 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 14) then
    raise exception 'La fecha 14 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Racing Club', 'Tigre'),
  (1, 'River Plate', 'Gimnasia (M)'),
  (2, 'Unión', 'Godoy Cruz'),
  (3, 'Lanus', 'Gimnasia (LP)'),
  (4, 'Newells', 'Belgrano (CBA)'),
  (5, 'Central Córdoba', 'San Lorenzo'),
  (6, 'Defensa y Justicia', 'Barracas Central'),
  (7, 'Vélez Sarsfield', 'Independiente'),
  (8, 'Ind Rivadavia', 'Boca Juniors'),
  (9, 'Dep Madryn', 'Instituto (CBA)'),
  (10, 'Estudiantes (LP)', 'Banfield'),
  (11, 'Talleres (CBA)', 'Rosario Central'),
  (12, 'Huracan', 'Atl Tucumán'),
  (13, 'Dep Riestra', 'Sarmiento'),
  (14, 'Argentinos Juniors', 'Platense')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 14;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 14 order by p.posicion;
