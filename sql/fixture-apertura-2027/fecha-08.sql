-- Señal de Gol — Apertura 2027, fecha 8 (fin de semana del 14/03/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 8) then
    raise exception 'No existe la fecha 8 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 8) then
    raise exception 'La fecha 8 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Lanus', 'Boca Juniors'),
  (1, 'Newells', 'Racing Club'),
  (2, 'Central Córdoba', 'Argentinos Juniors'),
  (3, 'Defensa y Justicia', 'Tigre'),
  (4, 'Barracas Central', 'Gimnasia (M)'),
  (5, 'San Lorenzo', 'Godoy Cruz'),
  (6, 'Belgrano (CBA)', 'Gimnasia (LP)'),
  (7, 'River Plate', 'Banfield'),
  (8, 'Independiente', 'Rosario Central'),
  (9, 'Platense', 'Atl Tucumán'),
  (10, 'Vélez Sarsfield', 'Sarmiento'),
  (11, 'Ind Rivadavia', 'Dep Riestra'),
  (12, 'Dep Madryn', 'Huracan'),
  (13, 'Estudiantes (LP)', 'Talleres (CBA)'),
  (14, 'Unión', 'Instituto (CBA)')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 8;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 8 order by p.posicion;
