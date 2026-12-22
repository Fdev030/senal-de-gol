-- Señal de Gol — Primera Nacional 2027, fecha 26 (fin de semana del 14/08/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 8 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 26) then
    raise exception 'No existe la fecha 26 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 26) then
    raise exception 'La fecha 26 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Aldosivi', 'All Boys'),
  (1, 'Almirante Brown', 'Arsenal Sarandí'),
  (2, 'Morón', 'Central Norte'),
  (3, 'Mitre (SdE)', 'Chaco For Ever'),
  (4, 'Gimnasia (J)', 'Excursionistas'),
  (5, 'Almagro', 'Ferro'),
  (6, 'Agropecuario', 'Patronato'),
  (7, 'Racing (CBA)', 'Quilmes'),
  (8, 'Temperley', 'San Martín (SJ)'),
  (9, 'Colegiales', 'Atl Rafaela'),
  (10, 'Gimnasia y Tiro', 'Chacarita Jrs'),
  (11, 'Atlanta', 'Cipolletti'),
  (12, 'Def Belgrano', 'Ciudad de Bolivar'),
  (13, 'San Telmo', 'Estudiantes Bs.As'),
  (14, 'San Martín (F)', 'Estudiantes (RC)'),
  (15, 'Colón', 'Los Andes'),
  (16, 'Maipú', 'San Martín (T)'),
  (17, 'Midland', 'Tristán Suárez')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 26;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 26 order by p.posicion;
