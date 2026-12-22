-- Señal de Gol — Apertura 2027, fecha 10 (fin de semana del 04/04/2027). Partidos del sorteo oficial (docs/fixture-2027.md).
-- Correrlo cuando estén los horarios. Después, en el panel del VIP: cierre de la fecha y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' and f.numero = 10) then
    raise exception 'No existe la fecha 10 del Apertura: correr antes sql/66';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'apertura' and f.numero = 10) then
    raise exception 'La fecha 10 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Unión', 'Racing Club'),
  (1, 'Lanus', 'Argentinos Juniors'),
  (2, 'Newells', 'Tigre'),
  (3, 'Central Córdoba', 'Gimnasia (M)'),
  (4, 'Defensa y Justicia', 'Godoy Cruz'),
  (5, 'Barracas Central', 'Gimnasia (LP)'),
  (6, 'San Lorenzo', 'Belgrano (CBA)'),
  (7, 'Independiente', 'Instituto (CBA)'),
  (8, 'Platense', 'Banfield'),
  (9, 'Vélez Sarsfield', 'Rosario Central'),
  (10, 'Ind Rivadavia', 'Atl Tucumán'),
  (11, 'Dep Madryn', 'Sarmiento'),
  (12, 'Estudiantes (LP)', 'Dep Riestra'),
  (13, 'Talleres (CBA)', 'Huracan'),
  (14, 'Boca Juniors', 'River Plate')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'apertura'
join fechas f on f.torneo_id = t.id and f.numero = 10;
commit;

-- Tiene que mostrar 15 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'apertura' and f.numero = 10 order by p.posicion;
