-- Señal de Gol — Primera Nacional 2027, fecha 9 (fin de semana del 10/04/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 9) then
    raise exception 'No existe la fecha 9 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 9) then
    raise exception 'La fecha 9 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Agropecuario', 'Arsenal Sarandí'),
  (1, 'Aldosivi', 'Excursionistas'),
  (2, 'All Boys', 'Ferro'),
  (3, 'Almirante Brown', 'Chaco For Ever'),
  (4, 'Morón', 'Almagro'),
  (5, 'Gimnasia (J)', 'San Martín (SJ)'),
  (6, 'Mitre (SdE)', 'Quilmes'),
  (7, 'Racing (CBA)', 'Central Norte'),
  (8, 'Temperley', 'Patronato'),
  (9, 'Atlanta', 'Tristán Suárez'),
  (10, 'Chacarita Jrs', 'Ciudad de Bolivar'),
  (11, 'Colegiales', 'Def Belgrano'),
  (12, 'Colón', 'San Martín (T)'),
  (13, 'Maipú', 'Atl Rafaela'),
  (14, 'Gimnasia y Tiro', 'Estudiantes Bs.As'),
  (15, 'Midland', 'Los Andes'),
  (16, 'San Martín (F)', 'Cipolletti'),
  (17, 'San Telmo', 'Estudiantes (RC)')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 9;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 9 order by p.posicion;
