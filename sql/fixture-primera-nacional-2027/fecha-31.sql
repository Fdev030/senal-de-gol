-- Señal de Gol — Primera Nacional 2027, fecha 31 (fin de semana del 18/09/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 13 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 31) then
    raise exception 'No existe la fecha 31 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 31) then
    raise exception 'La fecha 31 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Almagro', 'Agropecuario'),
  (1, 'Chaco For Ever', 'Aldosivi'),
  (2, 'Arsenal Sarandí', 'All Boys'),
  (3, 'Morón', 'Almirante Brown'),
  (4, 'Patronato', 'Excursionistas'),
  (5, 'Quilmes', 'Gimnasia (J)'),
  (6, 'Racing (CBA)', 'Mitre (SdE)'),
  (7, 'Ferro', 'San Martín (SJ)'),
  (8, 'Central Norte', 'Temperley'),
  (9, 'Def Belgrano', 'Atlanta'),
  (10, 'Tristán Suárez', 'Chacarita Jrs'),
  (11, 'Maipú', 'Colón'),
  (12, 'Cipolletti', 'Estudiantes Bs.As'),
  (13, 'Ciudad de Bolivar', 'Estudiantes (RC)'),
  (14, 'Los Andes', 'Gimnasia y Tiro'),
  (15, 'Colegiales', 'Midland'),
  (16, 'Atl Rafaela', 'San Martín (F)'),
  (17, 'San Martín (T)', 'San Telmo')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 31;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 31 order by p.posicion;
