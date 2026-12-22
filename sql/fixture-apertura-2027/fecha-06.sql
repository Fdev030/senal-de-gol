-- Señal de Gol — Apertura 2027, fecha 6 (fin de semana del 28/02/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 6) then
    raise exception 'No existe la fecha 6 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 6) then
    raise exception 'La fecha 6 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Newells', 'Unión'),
  (1, 'Central Córdoba', 'River Plate'),
  (2, 'Defensa y Justicia', 'Racing Club'),
  (3, 'Barracas Central', 'Argentinos Juniors'),
  (4, 'San Lorenzo', 'Tigre'),
  (5, 'Belgrano (CBA)', 'Gimnasia (M)'),
  (6, 'Gimnasia (LP)', 'Godoy Cruz'),
  (7, 'Instituto (CBA)', 'Rosario Central'),
  (8, 'Boca Juniors', 'Atl Tucumán'),
  (9, 'Independiente', 'Sarmiento'),
  (10, 'Platense', 'Dep Riestra'),
  (11, 'Vélez Sarsfield', 'Huracan'),
  (12, 'Ind Rivadavia', 'Talleres (CBA)'),
  (13, 'Dep Madryn', 'Estudiantes (LP)'),
  (14, 'Lanus', 'Banfield')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 6;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 6 order by p.posicion;
