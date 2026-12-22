-- Señal de Gol — Primera Nacional 2027, fecha 14 (fin de semana del 15/05/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 14) then
    raise exception 'No existe la fecha 14 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 14) then
    raise exception 'La fecha 14 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Almagro', 'Temperley'),
  (1, 'Arsenal Sarandí', 'Excursionistas'),
  (2, 'Central Norte', 'Gimnasia (J)'),
  (3, 'Chaco For Ever', 'All Boys'),
  (4, 'Morón', 'Agropecuario'),
  (5, 'Ferro', 'Mitre (SdE)'),
  (6, 'Patronato', 'San Martín (SJ)'),
  (7, 'Quilmes', 'Aldosivi'),
  (8, 'Racing (CBA)', 'Almirante Brown'),
  (9, 'Atl Rafaela', 'San Telmo'),
  (10, 'Cipolletti', 'Estudiantes (RC)'),
  (11, 'Ciudad de Bolivar', 'Colón'),
  (12, 'Colegiales', 'Atlanta'),
  (13, 'Def Belgrano', 'San Martín (F)'),
  (14, 'Maipú', 'Midland'),
  (15, 'Los Andes', 'Chacarita Jrs'),
  (16, 'San Martín (T)', 'Gimnasia y Tiro'),
  (17, 'Tristán Suárez', 'Estudiantes Bs.As')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 14;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 14 order by p.posicion;
