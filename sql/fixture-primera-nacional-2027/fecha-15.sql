-- Señal de Gol — Primera Nacional 2027, fecha 15 (fin de semana del 22/05/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 15) then
    raise exception 'No existe la fecha 15 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 15) then
    raise exception 'La fecha 15 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Agropecuario', 'Racing (CBA)'),
  (1, 'Aldosivi', 'Central Norte'),
  (2, 'All Boys', 'Quilmes'),
  (3, 'Almirante Brown', 'Mitre (SdE)'),
  (4, 'Excursionistas', 'Chaco For Ever'),
  (5, 'Gimnasia (J)', 'Almagro'),
  (6, 'Patronato', 'Ferro'),
  (7, 'San Martín (SJ)', 'Arsenal Sarandí'),
  (8, 'Temperley', 'Morón'),
  (9, 'Atlanta', 'Maipú'),
  (10, 'Chacarita Jrs', 'San Martín (T)'),
  (11, 'Cipolletti', 'Ciudad de Bolivar'),
  (12, 'Estudiantes Bs.As', 'Los Andes'),
  (13, 'Estudiantes (RC)', 'Tristán Suárez'),
  (14, 'Gimnasia y Tiro', 'Atl Rafaela'),
  (15, 'Midland', 'Colón'),
  (16, 'San Martín (F)', 'Colegiales'),
  (17, 'San Telmo', 'Def Belgrano')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 15;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 15 order by p.posicion;
