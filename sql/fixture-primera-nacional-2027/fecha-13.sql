-- Señal de Gol — Primera Nacional 2027, fecha 13 (fin de semana del 08/05/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 13) then
    raise exception 'No existe la fecha 13 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 13) then
    raise exception 'La fecha 13 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Agropecuario', 'Almagro'),
  (1, 'Aldosivi', 'Chaco For Ever'),
  (2, 'All Boys', 'Arsenal Sarandí'),
  (3, 'Almirante Brown', 'Morón'),
  (4, 'Excursionistas', 'Patronato'),
  (5, 'Gimnasia (J)', 'Quilmes'),
  (6, 'Mitre (SdE)', 'Racing (CBA)'),
  (7, 'San Martín (SJ)', 'Ferro'),
  (8, 'Temperley', 'Central Norte'),
  (9, 'Atlanta', 'Def Belgrano'),
  (10, 'Chacarita Jrs', 'Tristán Suárez'),
  (11, 'Colón', 'Maipú'),
  (12, 'Estudiantes Bs.As', 'Cipolletti'),
  (13, 'Estudiantes (RC)', 'Ciudad de Bolivar'),
  (14, 'Gimnasia y Tiro', 'Los Andes'),
  (15, 'Midland', 'Colegiales'),
  (16, 'San Martín (F)', 'Atl Rafaela'),
  (17, 'San Telmo', 'San Martín (T)')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 13;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 13 order by p.posicion;
