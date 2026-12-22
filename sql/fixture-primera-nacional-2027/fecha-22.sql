-- Señal de Gol — Primera Nacional 2027, fecha 22 (fin de semana del 17/07/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 4 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 22) then
    raise exception 'No existe la fecha 22 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 22) then
    raise exception 'La fecha 22 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'All Boys', 'Agropecuario'),
  (1, 'Chaco For Ever', 'Almagro'),
  (2, 'Excursionistas', 'Almirante Brown'),
  (3, 'Quilmes', 'Central Norte'),
  (4, 'Arsenal Sarandí', 'Morón'),
  (5, 'Ferro', 'Gimnasia (J)'),
  (6, 'San Martín (SJ)', 'Mitre (SdE)'),
  (7, 'Patronato', 'Racing (CBA)'),
  (8, 'Aldosivi', 'Temperley'),
  (9, 'Chacarita Jrs', 'Atlanta'),
  (10, 'San Martín (T)', 'Atl Rafaela'),
  (11, 'Tristán Suárez', 'Colegiales'),
  (12, 'Estudiantes (RC)', 'Colón'),
  (13, 'Los Andes', 'Def Belgrano'),
  (14, 'Cipolletti', 'Maipú'),
  (15, 'Estudiantes Bs.As', 'Midland'),
  (16, 'Gimnasia y Tiro', 'San Martín (F)'),
  (17, 'Ciudad de Bolivar', 'San Telmo')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 22;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 22 order by p.posicion;
