-- Señal de Gol — Primera Nacional 2027, fecha 8 (fin de semana del 03/04/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 8) then
    raise exception 'No existe la fecha 8 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 8) then
    raise exception 'La fecha 8 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'All Boys', 'Aldosivi'),
  (1, 'Arsenal Sarandí', 'Almirante Brown'),
  (2, 'Central Norte', 'Morón'),
  (3, 'Chaco For Ever', 'Mitre (SdE)'),
  (4, 'Excursionistas', 'Gimnasia (J)'),
  (5, 'Ferro', 'Almagro'),
  (6, 'Patronato', 'Agropecuario'),
  (7, 'Quilmes', 'Racing (CBA)'),
  (8, 'San Martín (SJ)', 'Temperley'),
  (9, 'Atl Rafaela', 'Colegiales'),
  (10, 'Chacarita Jrs', 'Gimnasia y Tiro'),
  (11, 'Cipolletti', 'Atlanta'),
  (12, 'Ciudad de Bolivar', 'Def Belgrano'),
  (13, 'Estudiantes Bs.As', 'San Telmo'),
  (14, 'Estudiantes (RC)', 'San Martín (F)'),
  (15, 'Los Andes', 'Colón'),
  (16, 'San Martín (T)', 'Maipú'),
  (17, 'Tristán Suárez', 'Midland')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 8;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 8 order by p.posicion;
