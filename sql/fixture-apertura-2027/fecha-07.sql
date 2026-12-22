-- Señal de Gol — Apertura 2027, fecha 7 (fin de semana del 07/03/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 7) then
    raise exception 'No existe la fecha 7 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 7) then
    raise exception 'La fecha 7 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Godoy Cruz', 'Belgrano (CBA)'),
  (1, 'Gimnasia (M)', 'San Lorenzo'),
  (2, 'Tigre', 'Barracas Central'),
  (3, 'Argentinos Juniors', 'Defensa y Justicia'),
  (4, 'Racing Club', 'Central Córdoba'),
  (5, 'Boca Juniors', 'Newells'),
  (6, 'Unión', 'Lanus'),
  (7, 'Talleres (CBA)', 'Dep Madryn'),
  (8, 'Huracan', 'Ind Rivadavia'),
  (9, 'Dep Riestra', 'Vélez Sarsfield'),
  (10, 'Sarmiento', 'Platense'),
  (11, 'Atl Tucumán', 'Independiente'),
  (12, 'Rosario Central', 'River Plate'),
  (13, 'Banfield', 'Instituto (CBA)'),
  (14, 'Gimnasia (LP)', 'Estudiantes (LP)')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 7;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 7 order by p.posicion;
