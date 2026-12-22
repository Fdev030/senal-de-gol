-- Señal de Gol — Primera Nacional 2027, fecha 30 (fin de semana del 11/09/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 12 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 30) then
    raise exception 'No existe la fecha 30 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 30) then
    raise exception 'La fecha 30 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Almirante Brown', 'Almagro'),
  (1, 'Aldosivi', 'Arsenal Sarandí'),
  (2, 'Agropecuario', 'Central Norte'),
  (3, 'Gimnasia (J)', 'Chaco For Ever'),
  (4, 'Mitre (SdE)', 'Morón'),
  (5, 'Racing (CBA)', 'Ferro'),
  (6, 'All Boys', 'Patronato'),
  (7, 'Temperley', 'Quilmes'),
  (8, 'Excursionistas', 'San Martín (SJ)'),
  (9, 'Atlanta', 'Atl Rafaela'),
  (10, 'Chacarita Jrs', 'Cipolletti'),
  (11, 'Maipú', 'Ciudad de Bolivar'),
  (12, 'Colón', 'Colegiales'),
  (13, 'Midland', 'Def Belgrano'),
  (14, 'Estudiantes Bs.As', 'Estudiantes (RC)'),
  (15, 'San Telmo', 'Los Andes'),
  (16, 'San Martín (F)', 'San Martín (T)'),
  (17, 'Gimnasia y Tiro', 'Tristán Suárez')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 30;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 30 order by p.posicion;
