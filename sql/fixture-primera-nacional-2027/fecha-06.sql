-- Señal de Gol — Primera Nacional 2027, fecha 6 (fin de semana del 20/03/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 6) then
    raise exception 'No existe la fecha 6 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 6) then
    raise exception 'La fecha 6 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Agropecuario', 'San Martín (SJ)'),
  (1, 'Aldosivi', 'Ferro'),
  (2, 'Almagro', 'Central Norte'),
  (3, 'Almirante Brown', 'Patronato'),
  (4, 'Morón', 'Quilmes'),
  (5, 'Gimnasia (J)', 'All Boys'),
  (6, 'Mitre (SdE)', 'Arsenal Sarandí'),
  (7, 'Racing (CBA)', 'Chaco For Ever'),
  (8, 'Temperley', 'Excursionistas'),
  (9, 'Atlanta', 'Estudiantes (RC)'),
  (10, 'Colegiales', 'San Martín (T)'),
  (11, 'Colón', 'Tristán Suárez'),
  (12, 'Def Belgrano', 'Atl Rafaela'),
  (13, 'Maipú', 'Los Andes'),
  (14, 'Gimnasia y Tiro', 'Ciudad de Bolivar'),
  (15, 'Midland', 'Cipolletti'),
  (16, 'San Martín (F)', 'Estudiantes Bs.As'),
  (17, 'San Telmo', 'Chacarita Jrs')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 6;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 6 order by p.posicion;
