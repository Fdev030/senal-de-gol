-- Señal de Gol — Primera Nacional 2027, fecha 28 (fin de semana del 28/08/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 10 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 28) then
    raise exception 'No existe la fecha 28 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 28) then
    raise exception 'La fecha 28 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Racing (CBA)', 'Almagro'),
  (1, 'Temperley', 'Arsenal Sarandí'),
  (2, 'Mitre (SdE)', 'Central Norte'),
  (3, 'Agropecuario', 'Chaco For Ever'),
  (4, 'All Boys', 'Excursionistas'),
  (5, 'Morón', 'Ferro'),
  (6, 'Gimnasia (J)', 'Patronato'),
  (7, 'Almirante Brown', 'Quilmes'),
  (8, 'Aldosivi', 'San Martín (SJ)'),
  (9, 'Colón', 'Atl Rafaela'),
  (10, 'San Telmo', 'Cipolletti'),
  (11, 'Colegiales', 'Ciudad de Bolivar'),
  (12, 'Maipú', 'Def Belgrano'),
  (13, 'Chacarita Jrs', 'Estudiantes Bs.As'),
  (14, 'Gimnasia y Tiro', 'Estudiantes (RC)'),
  (15, 'Atlanta', 'Los Andes'),
  (16, 'Midland', 'San Martín (T)'),
  (17, 'San Martín (F)', 'Tristán Suárez')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 28;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 28 order by p.posicion;
