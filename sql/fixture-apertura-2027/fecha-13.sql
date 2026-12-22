-- Señal de Gol — Apertura 2027, fecha 13 (fin de semana del 25/04/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 13) then
    raise exception 'No existe la fecha 13 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 13) then
    raise exception 'La fecha 13 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'San Lorenzo', 'Defensa y Justicia'),
  (1, 'Belgrano (CBA)', 'Central Córdoba'),
  (2, 'Gimnasia (LP)', 'Newells'),
  (3, 'Godoy Cruz', 'Lanus'),
  (4, 'Gimnasia (M)', 'Unión'),
  (5, 'Tigre', 'River Plate'),
  (6, 'Argentinos Juniors', 'Racing Club'),
  (7, 'Sarmiento', 'Huracan'),
  (8, 'Atl Tucumán', 'Talleres (CBA)'),
  (9, 'Rosario Central', 'Estudiantes (LP)'),
  (10, 'Banfield', 'Dep Madryn'),
  (11, 'Instituto (CBA)', 'Ind Rivadavia'),
  (12, 'Boca Juniors', 'Vélez Sarsfield'),
  (13, 'Independiente', 'Platense'),
  (14, 'Barracas Central', 'Dep Riestra')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 13;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 13 order by p.posicion;
