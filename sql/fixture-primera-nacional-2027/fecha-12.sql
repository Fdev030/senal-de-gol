-- Señal de Gol — Primera Nacional 2027, fecha 12 (fin de semana del 02/05/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 12) then
    raise exception 'No existe la fecha 12 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 12) then
    raise exception 'La fecha 12 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Almagro', 'Almirante Brown'),
  (1, 'Arsenal Sarandí', 'Aldosivi'),
  (2, 'Central Norte', 'Agropecuario'),
  (3, 'Chaco For Ever', 'Gimnasia (J)'),
  (4, 'Morón', 'Mitre (SdE)'),
  (5, 'Ferro', 'Racing (CBA)'),
  (6, 'Patronato', 'All Boys'),
  (7, 'Quilmes', 'Temperley'),
  (8, 'San Martín (SJ)', 'Excursionistas'),
  (9, 'Atl Rafaela', 'Atlanta'),
  (10, 'Cipolletti', 'Chacarita Jrs'),
  (11, 'Ciudad de Bolivar', 'Maipú'),
  (12, 'Colegiales', 'Colón'),
  (13, 'Def Belgrano', 'Midland'),
  (14, 'Estudiantes (RC)', 'Estudiantes Bs.As'),
  (15, 'Los Andes', 'San Telmo'),
  (16, 'San Martín (T)', 'San Martín (F)'),
  (17, 'Tristán Suárez', 'Gimnasia y Tiro')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 12;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 12 order by p.posicion;
