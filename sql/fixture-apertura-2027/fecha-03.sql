-- Señal de Gol — Apertura 2027, fecha 3 (fin de semana del 07/02/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 3) then
    raise exception 'No existe la fecha 3 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 3) then
    raise exception 'La fecha 3 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Tigre', 'Godoy Cruz'),
  (1, 'Argentinos Juniors', 'Gimnasia (LP)'),
  (2, 'Racing Club', 'Belgrano (CBA)'),
  (3, 'Boca Juniors', 'San Lorenzo'),
  (4, 'Unión', 'Barracas Central'),
  (5, 'Lanus', 'Defensa y Justicia'),
  (6, 'Newells', 'Central Córdoba'),
  (7, 'Dep Madryn', 'Vélez Sarsfield'),
  (8, 'Estudiantes (LP)', 'Platense'),
  (9, 'Talleres (CBA)', 'Independiente'),
  (10, 'Huracan', 'River Plate'),
  (11, 'Dep Riestra', 'Instituto (CBA)'),
  (12, 'Sarmiento', 'Banfield'),
  (13, 'Rosario Central', 'Atl Tucumán'),
  (14, 'Gimnasia (M)', 'Ind Rivadavia')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 3;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 3 order by p.posicion;
