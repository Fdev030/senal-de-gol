-- Señal de Gol — Primera Nacional 2027, fecha 36 (fin de semana del 30/10/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Segunda rueda: los partidos de la fecha 18 con la localía invertida.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 36) then
    raise exception 'No existe la fecha 36 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 36) then
    raise exception 'La fecha 36 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Excursionistas', 'Almagro'),
  (1, 'Temperley', 'Almirante Brown'),
  (2, 'San Martín (SJ)', 'Central Norte'),
  (3, 'Arsenal Sarandí', 'Chaco For Ever'),
  (4, 'All Boys', 'Morón'),
  (5, 'Agropecuario', 'Ferro'),
  (6, 'Gimnasia (J)', 'Mitre (SdE)'),
  (7, 'Patronato', 'Quilmes'),
  (8, 'Aldosivi', 'Racing (CBA)'),
  (9, 'Estudiantes (RC)', 'Atl Rafaela'),
  (10, 'Atlanta', 'Ciudad de Bolivar'),
  (11, 'Chacarita Jrs', 'Colegiales'),
  (12, 'San Telmo', 'Colón'),
  (13, 'Estudiantes Bs.As', 'Def Belgrano'),
  (14, 'Gimnasia y Tiro', 'Maipú'),
  (15, 'Tristán Suárez', 'Los Andes'),
  (16, 'San Martín (F)', 'Midland'),
  (17, 'Cipolletti', 'San Martín (T)')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 36;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 36 order by p.posicion;
