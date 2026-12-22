-- Señal de Gol — Primera Nacional 2027, fecha 10 (fin de semana del 17/04/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 10) then
    raise exception 'No existe la fecha 10 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 10) then
    raise exception 'La fecha 10 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Almagro', 'Racing (CBA)'),
  (1, 'Arsenal Sarandí', 'Temperley'),
  (2, 'Central Norte', 'Mitre (SdE)'),
  (3, 'Chaco For Ever', 'Agropecuario'),
  (4, 'Excursionistas', 'All Boys'),
  (5, 'Ferro', 'Morón'),
  (6, 'Patronato', 'Gimnasia (J)'),
  (7, 'Quilmes', 'Almirante Brown'),
  (8, 'San Martín (SJ)', 'Aldosivi'),
  (9, 'Atl Rafaela', 'Colón'),
  (10, 'Cipolletti', 'San Telmo'),
  (11, 'Ciudad de Bolivar', 'Colegiales'),
  (12, 'Def Belgrano', 'Maipú'),
  (13, 'Estudiantes Bs.As', 'Chacarita Jrs'),
  (14, 'Estudiantes (RC)', 'Gimnasia y Tiro'),
  (15, 'Los Andes', 'Atlanta'),
  (16, 'San Martín (T)', 'Midland'),
  (17, 'Tristán Suárez', 'San Martín (F)')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 10;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 10 order by p.posicion;
