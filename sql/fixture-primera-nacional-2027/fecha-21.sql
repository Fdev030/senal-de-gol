-- Señal de Gol — Primera Nacional 2027, fecha 21 (fin de semana del 10/07/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 3 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 21) then
    raise exception 'No existe la fecha 21 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 21) then
    raise exception 'La fecha 21 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Agropecuario', 'Aldosivi'),
  (1, 'Almirante Brown', 'All Boys'),
  (2, 'Almagro', 'Arsenal Sarandí'),
  (3, 'Central Norte', 'Chaco For Ever'),
  (4, 'Mitre (SdE)', 'Excursionistas'),
  (5, 'Quilmes', 'Ferro'),
  (6, 'Temperley', 'Gimnasia (J)'),
  (7, 'Morón', 'Patronato'),
  (8, 'Racing (CBA)', 'San Martín (SJ)'),
  (9, 'Midland', 'Chacarita Jrs'),
  (10, 'Colegiales', 'Cipolletti'),
  (11, 'San Martín (T)', 'Ciudad de Bolivar'),
  (12, 'Colón', 'Estudiantes Bs.As'),
  (13, 'Maipú', 'Estudiantes (RC)'),
  (14, 'Atlanta', 'Gimnasia y Tiro'),
  (15, 'Atl Rafaela', 'Los Andes'),
  (16, 'San Martín (F)', 'San Telmo'),
  (17, 'Def Belgrano', 'Tristán Suárez')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 21;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 21 order by p.posicion;
