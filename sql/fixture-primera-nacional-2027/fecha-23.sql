-- Señal de Gol — Primera Nacional 2027, fecha 23 (fin de semana del 24/07/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 5 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 23) then
    raise exception 'No existe la fecha 23 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 23) then
    raise exception 'La fecha 23 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Gimnasia (J)', 'Aldosivi'),
  (1, 'Temperley', 'All Boys'),
  (2, 'Racing (CBA)', 'Arsenal Sarandí'),
  (3, 'Morón', 'Chaco For Ever'),
  (4, 'Agropecuario', 'Excursionistas'),
  (5, 'Central Norte', 'Ferro'),
  (6, 'Mitre (SdE)', 'Patronato'),
  (7, 'Almagro', 'Quilmes'),
  (8, 'Almirante Brown', 'San Martín (SJ)'),
  (9, 'San Martín (F)', 'Chacarita Jrs'),
  (10, 'Colón', 'Cipolletti'),
  (11, 'Atl Rafaela', 'Ciudad de Bolivar'),
  (12, 'Atlanta', 'Estudiantes Bs.As'),
  (13, 'Midland', 'Estudiantes (RC)'),
  (14, 'San Telmo', 'Gimnasia y Tiro'),
  (15, 'Colegiales', 'Los Andes'),
  (16, 'Def Belgrano', 'San Martín (T)'),
  (17, 'Maipú', 'Tristán Suárez')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 23;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 23 order by p.posicion;
