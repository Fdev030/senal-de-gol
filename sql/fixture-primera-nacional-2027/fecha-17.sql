-- Señal de Gol — Primera Nacional 2027, fecha 17 (fin de semana del 05/06/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 17) then
    raise exception 'No existe la fecha 17 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 17) then
    raise exception 'La fecha 17 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Agropecuario', 'Almirante Brown'),
  (1, 'Aldosivi', 'Morón'),
  (2, 'All Boys', 'Almagro'),
  (3, 'Arsenal Sarandí', 'Ferro'),
  (4, 'Excursionistas', 'Central Norte'),
  (5, 'Gimnasia (J)', 'Racing (CBA)'),
  (6, 'Patronato', 'Chaco For Ever'),
  (7, 'San Martín (SJ)', 'Quilmes'),
  (8, 'Temperley', 'Mitre (SdE)'),
  (9, 'Atlanta', 'Midland'),
  (10, 'Chacarita Jrs', 'Def Belgrano'),
  (11, 'Cipolletti', 'Los Andes'),
  (12, 'Estudiantes Bs.As', 'Atl Rafaela'),
  (13, 'Estudiantes (RC)', 'San Martín (T)'),
  (14, 'Gimnasia y Tiro', 'Colegiales'),
  (15, 'San Martín (F)', 'Colón'),
  (16, 'San Telmo', 'Maipú'),
  (17, 'Tristán Suárez', 'Ciudad de Bolivar')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 17;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 17 order by p.posicion;
