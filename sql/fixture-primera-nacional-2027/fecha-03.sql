-- Señal de Gol — Primera Nacional 2027, fecha 3 (fin de semana del 27/02/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 3) then
    raise exception 'No existe la fecha 3 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 3) then
    raise exception 'La fecha 3 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Aldosivi', 'Agropecuario'),
  (1, 'All Boys', 'Almirante Brown'),
  (2, 'Arsenal Sarandí', 'Almagro'),
  (3, 'Chaco For Ever', 'Central Norte'),
  (4, 'Excursionistas', 'Mitre (SdE)'),
  (5, 'Ferro', 'Quilmes'),
  (6, 'Gimnasia (J)', 'Temperley'),
  (7, 'Patronato', 'Morón'),
  (8, 'San Martín (SJ)', 'Racing (CBA)'),
  (9, 'Chacarita Jrs', 'Midland'),
  (10, 'Cipolletti', 'Colegiales'),
  (11, 'Ciudad de Bolivar', 'San Martín (T)'),
  (12, 'Estudiantes Bs.As', 'Colón'),
  (13, 'Estudiantes (RC)', 'Maipú'),
  (14, 'Gimnasia y Tiro', 'Atlanta'),
  (15, 'Los Andes', 'Atl Rafaela'),
  (16, 'San Telmo', 'San Martín (F)'),
  (17, 'Tristán Suárez', 'Def Belgrano')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 3;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 3 order by p.posicion;
