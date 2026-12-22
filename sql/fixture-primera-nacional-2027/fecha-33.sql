-- Señal de Gol — Primera Nacional 2027, fecha 33 (fin de semana del 02/10/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 15 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 33) then
    raise exception 'No existe la fecha 33 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 33) then
    raise exception 'La fecha 33 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Racing (CBA)', 'Agropecuario'),
  (1, 'Central Norte', 'Aldosivi'),
  (2, 'Quilmes', 'All Boys'),
  (3, 'Mitre (SdE)', 'Almirante Brown'),
  (4, 'Chaco For Ever', 'Excursionistas'),
  (5, 'Almagro', 'Gimnasia (J)'),
  (6, 'Ferro', 'Patronato'),
  (7, 'Arsenal Sarandí', 'San Martín (SJ)'),
  (8, 'Morón', 'Temperley'),
  (9, 'Maipú', 'Atlanta'),
  (10, 'San Martín (T)', 'Chacarita Jrs'),
  (11, 'Ciudad de Bolivar', 'Cipolletti'),
  (12, 'Los Andes', 'Estudiantes Bs.As'),
  (13, 'Tristán Suárez', 'Estudiantes (RC)'),
  (14, 'Atl Rafaela', 'Gimnasia y Tiro'),
  (15, 'Colón', 'Midland'),
  (16, 'Colegiales', 'San Martín (F)'),
  (17, 'Def Belgrano', 'San Telmo')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 33;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 33 order by p.posicion;
