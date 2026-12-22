-- Señal de Gol — Apertura 2027, fecha 2 (fin de semana del 31/01/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 2) then
    raise exception 'No existe la fecha 2 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 2) then
    raise exception 'La fecha 2 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Defensa y Justicia', 'Newells'),
  (1, 'Barracas Central', 'Lanus'),
  (2, 'San Lorenzo', 'Unión'),
  (3, 'Belgrano (CBA)', 'River Plate'),
  (4, 'Gimnasia (LP)', 'Racing Club'),
  (5, 'Godoy Cruz', 'Argentinos Juniors'),
  (6, 'Gimnasia (M)', 'Tigre'),
  (7, 'Rosario Central', 'Sarmiento'),
  (8, 'Banfield', 'Dep Riestra'),
  (9, 'Instituto (CBA)', 'Huracan'),
  (10, 'Boca Juniors', 'Talleres (CBA)'),
  (11, 'Independiente', 'Estudiantes (LP)'),
  (12, 'Platense', 'Dep Madryn'),
  (13, 'Vélez Sarsfield', 'Ind Rivadavia'),
  (14, 'Atl Tucumán', 'Central Córdoba')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 2;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 2 order by p.posicion;
