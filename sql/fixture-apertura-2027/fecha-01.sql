-- Señal de Gol — Apertura 2027, fecha 1 (fin de semana del 24/01/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 1) then
    raise exception 'No existe la fecha 1 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 1) then
    raise exception 'La fecha 1 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Argentinos Juniors', 'Gimnasia (M)'),
  (1, 'Racing Club', 'Godoy Cruz'),
  (2, 'River Plate', 'Gimnasia (LP)'),
  (3, 'Unión', 'Belgrano (CBA)'),
  (4, 'Lanus', 'San Lorenzo'),
  (5, 'Newells', 'Barracas Central'),
  (6, 'Central Córdoba', 'Defensa y Justicia'),
  (7, 'Ind Rivadavia', 'Platense'),
  (8, 'Dep Madryn', 'Independiente'),
  (9, 'Estudiantes (LP)', 'Boca Juniors'),
  (10, 'Talleres (CBA)', 'Instituto (CBA)'),
  (11, 'Huracan', 'Banfield'),
  (12, 'Dep Riestra', 'Rosario Central'),
  (13, 'Sarmiento', 'Atl Tucumán'),
  (14, 'Tigre', 'Vélez Sarsfield')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 1;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 1 order by p.posicion;
