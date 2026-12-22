-- Señal de Gol — Primera Nacional 2027, fecha 32 (fin de semana del 25/09/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 14 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 32) then
    raise exception 'No existe la fecha 32 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 32) then
    raise exception 'La fecha 32 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Temperley', 'Almagro'),
  (1, 'Excursionistas', 'Arsenal Sarandí'),
  (2, 'Gimnasia (J)', 'Central Norte'),
  (3, 'All Boys', 'Chaco For Ever'),
  (4, 'Agropecuario', 'Morón'),
  (5, 'Mitre (SdE)', 'Ferro'),
  (6, 'San Martín (SJ)', 'Patronato'),
  (7, 'Aldosivi', 'Quilmes'),
  (8, 'Almirante Brown', 'Racing (CBA)'),
  (9, 'San Telmo', 'Atl Rafaela'),
  (10, 'Estudiantes (RC)', 'Cipolletti'),
  (11, 'Colón', 'Ciudad de Bolivar'),
  (12, 'Atlanta', 'Colegiales'),
  (13, 'San Martín (F)', 'Def Belgrano'),
  (14, 'Midland', 'Maipú'),
  (15, 'Chacarita Jrs', 'Los Andes'),
  (16, 'Gimnasia y Tiro', 'San Martín (T)'),
  (17, 'Estudiantes Bs.As', 'Tristán Suárez')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 32;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 32 order by p.posicion;
