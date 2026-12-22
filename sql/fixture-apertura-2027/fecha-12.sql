-- Señal de Gol — Apertura 2027, fecha 12 (fin de semana del 18/04/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 12) then
    raise exception 'No existe la fecha 12 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 12) then
    raise exception 'La fecha 12 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'River Plate', 'Argentinos Juniors'),
  (1, 'Unión', 'Tigre'),
  (2, 'Lanus', 'Gimnasia (M)'),
  (3, 'Newells', 'Godoy Cruz'),
  (4, 'Central Córdoba', 'Gimnasia (LP)'),
  (5, 'Defensa y Justicia', 'Belgrano (CBA)'),
  (6, 'Barracas Central', 'San Lorenzo'),
  (7, 'Platense', 'Boca Juniors'),
  (8, 'Vélez Sarsfield', 'Instituto (CBA)'),
  (9, 'Ind Rivadavia', 'Banfield'),
  (10, 'Dep Madryn', 'Rosario Central'),
  (11, 'Estudiantes (LP)', 'Atl Tucumán'),
  (12, 'Talleres (CBA)', 'Sarmiento'),
  (13, 'Huracan', 'Dep Riestra'),
  (14, 'Racing Club', 'Independiente')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 12;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 12 order by p.posicion;
