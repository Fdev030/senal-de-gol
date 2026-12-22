-- Señal de Gol — Primera Nacional 2027, fecha 24 (fin de semana del 31/07/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 6 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 24) then
    raise exception 'No existe la fecha 24 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 24) then
    raise exception 'La fecha 24 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'San Martín (SJ)', 'Agropecuario'),
  (1, 'Ferro', 'Aldosivi'),
  (2, 'Central Norte', 'Almagro'),
  (3, 'Patronato', 'Almirante Brown'),
  (4, 'Quilmes', 'Morón'),
  (5, 'All Boys', 'Gimnasia (J)'),
  (6, 'Arsenal Sarandí', 'Mitre (SdE)'),
  (7, 'Chaco For Ever', 'Racing (CBA)'),
  (8, 'Excursionistas', 'Temperley'),
  (9, 'Estudiantes (RC)', 'Atlanta'),
  (10, 'San Martín (T)', 'Colegiales'),
  (11, 'Tristán Suárez', 'Colón'),
  (12, 'Atl Rafaela', 'Def Belgrano'),
  (13, 'Los Andes', 'Maipú'),
  (14, 'Ciudad de Bolivar', 'Gimnasia y Tiro'),
  (15, 'Cipolletti', 'Midland'),
  (16, 'Estudiantes Bs.As', 'San Martín (F)'),
  (17, 'Chacarita Jrs', 'San Telmo')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 24;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 24 order by p.posicion;
