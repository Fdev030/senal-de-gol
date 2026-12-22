-- Señal de Gol — Primera Nacional 2027, fecha 18 (fin de semana del 12/06/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 18) then
    raise exception 'No existe la fecha 18 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 18) then
    raise exception 'La fecha 18 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Almagro', 'Excursionistas'),
  (1, 'Almirante Brown', 'Temperley'),
  (2, 'Central Norte', 'San Martín (SJ)'),
  (3, 'Chaco For Ever', 'Arsenal Sarandí'),
  (4, 'Morón', 'All Boys'),
  (5, 'Ferro', 'Agropecuario'),
  (6, 'Mitre (SdE)', 'Gimnasia (J)'),
  (7, 'Quilmes', 'Patronato'),
  (8, 'Racing (CBA)', 'Aldosivi'),
  (9, 'Atl Rafaela', 'Estudiantes (RC)'),
  (10, 'Ciudad de Bolivar', 'Atlanta'),
  (11, 'Colegiales', 'Chacarita Jrs'),
  (12, 'Colón', 'San Telmo'),
  (13, 'Def Belgrano', 'Estudiantes Bs.As'),
  (14, 'Maipú', 'Gimnasia y Tiro'),
  (15, 'Los Andes', 'Tristán Suárez'),
  (16, 'Midland', 'San Martín (F)'),
  (17, 'San Martín (T)', 'Cipolletti')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 18;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 18 order by p.posicion;
