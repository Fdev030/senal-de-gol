-- Señal de Gol — Primera Nacional 2027, fecha 34 (fin de semana del 09/10/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 16 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 34) then
    raise exception 'No existe la fecha 34 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 34) then
    raise exception 'La fecha 34 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Aldosivi', 'Almagro'),
  (1, 'Patronato', 'Arsenal Sarandí'),
  (2, 'All Boys', 'Central Norte'),
  (3, 'San Martín (SJ)', 'Chaco For Ever'),
  (4, 'Gimnasia (J)', 'Morón'),
  (5, 'Almirante Brown', 'Ferro'),
  (6, 'Agropecuario', 'Mitre (SdE)'),
  (7, 'Excursionistas', 'Quilmes'),
  (8, 'Temperley', 'Racing (CBA)'),
  (9, 'Chacarita Jrs', 'Atl Rafaela'),
  (10, 'Midland', 'Ciudad de Bolivar'),
  (11, 'San Telmo', 'Colegiales'),
  (12, 'Atlanta', 'Colón'),
  (13, 'Gimnasia y Tiro', 'Def Belgrano'),
  (14, 'San Martín (F)', 'Maipú'),
  (15, 'Estudiantes (RC)', 'Los Andes'),
  (16, 'Estudiantes Bs.As', 'San Martín (T)'),
  (17, 'Cipolletti', 'Tristán Suárez')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 34;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 34 order by p.posicion;
