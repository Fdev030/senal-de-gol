-- Señal de Gol — Primera Nacional 2027, fecha 29 (fin de semana del 04/09/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 11 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 29) then
    raise exception 'No existe la fecha 29 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 29) then
    raise exception 'La fecha 29 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Quilmes', 'Agropecuario'),
  (1, 'Patronato', 'Aldosivi'),
  (2, 'San Martín (SJ)', 'All Boys'),
  (3, 'Central Norte', 'Almirante Brown'),
  (4, 'Ferro', 'Excursionistas'),
  (5, 'Arsenal Sarandí', 'Gimnasia (J)'),
  (6, 'Almagro', 'Mitre (SdE)'),
  (7, 'Morón', 'Racing (CBA)'),
  (8, 'Chaco For Ever', 'Temperley'),
  (9, 'San Martín (T)', 'Atlanta'),
  (10, 'Estudiantes (RC)', 'Chacarita Jrs'),
  (11, 'Def Belgrano', 'Colón'),
  (12, 'Colegiales', 'Maipú'),
  (13, 'Ciudad de Bolivar', 'Estudiantes Bs.As'),
  (14, 'Cipolletti', 'Gimnasia y Tiro'),
  (15, 'Atl Rafaela', 'Midland'),
  (16, 'Los Andes', 'San Martín (F)'),
  (17, 'Tristán Suárez', 'San Telmo')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 29;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 29 order by p.posicion;
