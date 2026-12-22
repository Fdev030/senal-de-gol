-- Señal de Gol — Primera Nacional 2027, fecha 4 (fin de semana del 06/03/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 4) then
    raise exception 'No existe la fecha 4 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 4) then
    raise exception 'La fecha 4 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Agropecuario', 'All Boys'),
  (1, 'Almagro', 'Chaco For Ever'),
  (2, 'Almirante Brown', 'Excursionistas'),
  (3, 'Central Norte', 'Quilmes'),
  (4, 'Morón', 'Arsenal Sarandí'),
  (5, 'Gimnasia (J)', 'Ferro'),
  (6, 'Mitre (SdE)', 'San Martín (SJ)'),
  (7, 'Racing (CBA)', 'Patronato'),
  (8, 'Temperley', 'Aldosivi'),
  (9, 'Atlanta', 'Chacarita Jrs'),
  (10, 'Atl Rafaela', 'San Martín (T)'),
  (11, 'Colegiales', 'Tristán Suárez'),
  (12, 'Colón', 'Estudiantes (RC)'),
  (13, 'Def Belgrano', 'Los Andes'),
  (14, 'Maipú', 'Cipolletti'),
  (15, 'Midland', 'Estudiantes Bs.As'),
  (16, 'San Martín (F)', 'Gimnasia y Tiro'),
  (17, 'San Telmo', 'Ciudad de Bolivar')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 4;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 4 order by p.posicion;
