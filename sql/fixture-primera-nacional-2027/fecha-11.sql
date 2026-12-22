-- Señal de Gol — Primera Nacional 2027, fecha 11 (fin de semana del 24/04/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 11) then
    raise exception 'No existe la fecha 11 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 11) then
    raise exception 'La fecha 11 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Agropecuario', 'Quilmes'),
  (1, 'Aldosivi', 'Patronato'),
  (2, 'All Boys', 'San Martín (SJ)'),
  (3, 'Almirante Brown', 'Central Norte'),
  (4, 'Excursionistas', 'Ferro'),
  (5, 'Gimnasia (J)', 'Arsenal Sarandí'),
  (6, 'Mitre (SdE)', 'Almagro'),
  (7, 'Racing (CBA)', 'Morón'),
  (8, 'Temperley', 'Chaco For Ever'),
  (9, 'Atlanta', 'San Martín (T)'),
  (10, 'Chacarita Jrs', 'Estudiantes (RC)'),
  (11, 'Colón', 'Def Belgrano'),
  (12, 'Maipú', 'Colegiales'),
  (13, 'Estudiantes Bs.As', 'Ciudad de Bolivar'),
  (14, 'Gimnasia y Tiro', 'Cipolletti'),
  (15, 'Midland', 'Atl Rafaela'),
  (16, 'San Martín (F)', 'Los Andes'),
  (17, 'San Telmo', 'Tristán Suárez')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 11;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 11 order by p.posicion;
