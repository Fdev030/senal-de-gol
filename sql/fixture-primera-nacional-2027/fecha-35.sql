-- Señal de Gol — Primera Nacional 2027, fecha 35 (fin de semana del 16/10/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 17 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 35) then
    raise exception 'No existe la fecha 35 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 35) then
    raise exception 'La fecha 35 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Almirante Brown', 'Agropecuario'),
  (1, 'Morón', 'Aldosivi'),
  (2, 'Almagro', 'All Boys'),
  (3, 'Ferro', 'Arsenal Sarandí'),
  (4, 'Central Norte', 'Excursionistas'),
  (5, 'Racing (CBA)', 'Gimnasia (J)'),
  (6, 'Chaco For Ever', 'Patronato'),
  (7, 'Quilmes', 'San Martín (SJ)'),
  (8, 'Mitre (SdE)', 'Temperley'),
  (9, 'Midland', 'Atlanta'),
  (10, 'Def Belgrano', 'Chacarita Jrs'),
  (11, 'Los Andes', 'Cipolletti'),
  (12, 'Atl Rafaela', 'Estudiantes Bs.As'),
  (13, 'San Martín (T)', 'Estudiantes (RC)'),
  (14, 'Colegiales', 'Gimnasia y Tiro'),
  (15, 'Colón', 'San Martín (F)'),
  (16, 'Maipú', 'San Telmo'),
  (17, 'Ciudad de Bolivar', 'Tristán Suárez')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 35;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 35 order by p.posicion;
