-- Señal de Gol — Primera Nacional 2027, fecha 25 (fin de semana del 07/08/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- OJO: es la interzonal. Falta confirmar quién es local en cada cruce: revisarlo antes de correrlo.
-- Segunda rueda: los partidos de la fecha 7 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 25) then
    raise exception 'No existe la fecha 25 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 25) then
    raise exception 'La fecha 25 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Almagro', 'Chacarita Jrs'),
  (1, 'Morón', 'Estudiantes Bs.As'),
  (2, 'Def Belgrano', 'All Boys'),
  (3, 'Colegiales', 'Excursionistas'),
  (4, 'Atlanta', 'Ferro'),
  (5, 'Temperley', 'Los Andes'),
  (6, 'Tristán Suárez', 'Almirante Brown'),
  (7, 'Agropecuario', 'Ciudad de Bolivar'),
  (8, 'Estudiantes (RC)', 'Racing (CBA)'),
  (9, 'San Telmo', 'Quilmes'),
  (10, 'Gimnasia y Tiro', 'Central Norte'),
  (11, 'San Martín (F)', 'Chaco For Ever'),
  (12, 'San Martín (SJ)', 'Maipú'),
  (13, 'San Martín (T)', 'Gimnasia (J)'),
  (14, 'Arsenal Sarandí', 'Midland'),
  (15, 'Patronato', 'Colón'),
  (16, 'Aldosivi', 'Atl Rafaela'),
  (17, 'Cipolletti', 'Mitre (SdE)')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 25;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 25 order by p.posicion;
