-- Señal de Gol — Primera Nacional 2027, fecha 2 (fin de semana del 20/02/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 2) then
    raise exception 'No existe la fecha 2 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 2) then
    raise exception 'La fecha 2 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Agropecuario', 'Gimnasia (J)'),
  (1, 'Almagro', 'Patronato'),
  (2, 'Almirante Brown', 'Aldosivi'),
  (3, 'Central Norte', 'Arsenal Sarandí'),
  (4, 'Morón', 'San Martín (SJ)'),
  (5, 'Mitre (SdE)', 'All Boys'),
  (6, 'Quilmes', 'Chaco For Ever'),
  (7, 'Racing (CBA)', 'Excursionistas'),
  (8, 'Temperley', 'Ferro'),
  (9, 'Atlanta', 'San Telmo'),
  (10, 'Atl Rafaela', 'Tristán Suárez'),
  (11, 'Colegiales', 'Estudiantes (RC)'),
  (12, 'Colón', 'Chacarita Jrs'),
  (13, 'Def Belgrano', 'Cipolletti'),
  (14, 'Maipú', 'Estudiantes Bs.As'),
  (15, 'Midland', 'Gimnasia y Tiro'),
  (16, 'San Martín (F)', 'Ciudad de Bolivar'),
  (17, 'San Martín (T)', 'Los Andes')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 2;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 2 order by p.posicion;
