-- Señal de Gol — Primera Nacional 2027, fecha 5 (fin de semana del 13/03/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 5) then
    raise exception 'No existe la fecha 5 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 5) then
    raise exception 'La fecha 5 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Aldosivi', 'Gimnasia (J)'),
  (1, 'All Boys', 'Temperley'),
  (2, 'Arsenal Sarandí', 'Racing (CBA)'),
  (3, 'Chaco For Ever', 'Morón'),
  (4, 'Excursionistas', 'Agropecuario'),
  (5, 'Ferro', 'Central Norte'),
  (6, 'Patronato', 'Mitre (SdE)'),
  (7, 'Quilmes', 'Almagro'),
  (8, 'San Martín (SJ)', 'Almirante Brown'),
  (9, 'Chacarita Jrs', 'San Martín (F)'),
  (10, 'Cipolletti', 'Colón'),
  (11, 'Ciudad de Bolivar', 'Atl Rafaela'),
  (12, 'Estudiantes Bs.As', 'Atlanta'),
  (13, 'Estudiantes (RC)', 'Midland'),
  (14, 'Gimnasia y Tiro', 'San Telmo'),
  (15, 'Los Andes', 'Colegiales'),
  (16, 'San Martín (T)', 'Def Belgrano'),
  (17, 'Tristán Suárez', 'Maipú')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 5;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 5 order by p.posicion;
