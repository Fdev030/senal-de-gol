-- Señal de Gol — Primera Nacional 2027, fecha 16 (fin de semana del 29/05/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 16) then
    raise exception 'No existe la fecha 16 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 16) then
    raise exception 'La fecha 16 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Almagro', 'Aldosivi'),
  (1, 'Arsenal Sarandí', 'Patronato'),
  (2, 'Central Norte', 'All Boys'),
  (3, 'Chaco For Ever', 'San Martín (SJ)'),
  (4, 'Morón', 'Gimnasia (J)'),
  (5, 'Ferro', 'Almirante Brown'),
  (6, 'Mitre (SdE)', 'Agropecuario'),
  (7, 'Quilmes', 'Excursionistas'),
  (8, 'Racing (CBA)', 'Temperley'),
  (9, 'Atl Rafaela', 'Chacarita Jrs'),
  (10, 'Ciudad de Bolivar', 'Midland'),
  (11, 'Colegiales', 'San Telmo'),
  (12, 'Colón', 'Atlanta'),
  (13, 'Def Belgrano', 'Gimnasia y Tiro'),
  (14, 'Maipú', 'San Martín (F)'),
  (15, 'Los Andes', 'Estudiantes (RC)'),
  (16, 'San Martín (T)', 'Estudiantes Bs.As'),
  (17, 'Tristán Suárez', 'Cipolletti')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 16;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 16 order by p.posicion;
