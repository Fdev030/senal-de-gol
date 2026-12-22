-- Señal de Gol — Primera Nacional 2027, fecha 27 (fin de semana del 21/08/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 9 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 27) then
    raise exception 'No existe la fecha 27 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 27) then
    raise exception 'La fecha 27 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Arsenal Sarandí', 'Agropecuario'),
  (1, 'Excursionistas', 'Aldosivi'),
  (2, 'Ferro', 'All Boys'),
  (3, 'Chaco For Ever', 'Almirante Brown'),
  (4, 'Almagro', 'Morón'),
  (5, 'San Martín (SJ)', 'Gimnasia (J)'),
  (6, 'Quilmes', 'Mitre (SdE)'),
  (7, 'Central Norte', 'Racing (CBA)'),
  (8, 'Patronato', 'Temperley'),
  (9, 'Tristán Suárez', 'Atlanta'),
  (10, 'Ciudad de Bolivar', 'Chacarita Jrs'),
  (11, 'Def Belgrano', 'Colegiales'),
  (12, 'San Martín (T)', 'Colón'),
  (13, 'Atl Rafaela', 'Maipú'),
  (14, 'Estudiantes Bs.As', 'Gimnasia y Tiro'),
  (15, 'Los Andes', 'Midland'),
  (16, 'Cipolletti', 'San Martín (F)'),
  (17, 'Estudiantes (RC)', 'San Telmo')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 27;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 27 order by p.posicion;
