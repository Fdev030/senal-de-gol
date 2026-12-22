-- Señal de Gol — Primera Nacional 2027, fecha 20 (fin de semana del 03/07/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 2 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 20) then
    raise exception 'No existe la fecha 20 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 20) then
    raise exception 'La fecha 20 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Gimnasia (J)', 'Agropecuario'),
  (1, 'Patronato', 'Almagro'),
  (2, 'Aldosivi', 'Almirante Brown'),
  (3, 'Arsenal Sarandí', 'Central Norte'),
  (4, 'San Martín (SJ)', 'Morón'),
  (5, 'All Boys', 'Mitre (SdE)'),
  (6, 'Chaco For Ever', 'Quilmes'),
  (7, 'Excursionistas', 'Racing (CBA)'),
  (8, 'Ferro', 'Temperley'),
  (9, 'San Telmo', 'Atlanta'),
  (10, 'Tristán Suárez', 'Atl Rafaela'),
  (11, 'Estudiantes (RC)', 'Colegiales'),
  (12, 'Chacarita Jrs', 'Colón'),
  (13, 'Cipolletti', 'Def Belgrano'),
  (14, 'Estudiantes Bs.As', 'Maipú'),
  (15, 'Gimnasia y Tiro', 'Midland'),
  (16, 'Ciudad de Bolivar', 'San Martín (F)'),
  (17, 'Los Andes', 'San Martín (T)')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 20;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 20 order by p.posicion;
