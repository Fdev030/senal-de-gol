-- Señal de Gol — Primera Nacional 2027, fecha 1 (fin de semana del 13/02/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 1) then
    raise exception 'No existe la fecha 1 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 1) then
    raise exception 'La fecha 1 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Aldosivi', 'Mitre (SdE)'),
  (1, 'All Boys', 'Racing (CBA)'),
  (2, 'Arsenal Sarandí', 'Quilmes'),
  (3, 'Excursionistas', 'Morón'),
  (4, 'Ferro', 'Chaco For Ever'),
  (5, 'Gimnasia (J)', 'Almirante Brown'),
  (6, 'Patronato', 'Central Norte'),
  (7, 'San Martín (SJ)', 'Almagro'),
  (8, 'Temperley', 'Agropecuario'),
  (9, 'Chacarita Jrs', 'Maipú'),
  (10, 'Cipolletti', 'Atl Rafaela'),
  (11, 'Ciudad de Bolivar', 'Los Andes'),
  (12, 'Estudiantes Bs.As', 'Colegiales'),
  (13, 'Estudiantes (RC)', 'Def Belgrano'),
  (14, 'Gimnasia y Tiro', 'Colón'),
  (15, 'San Martín (F)', 'Atlanta'),
  (16, 'San Telmo', 'Midland'),
  (17, 'Tristán Suárez', 'San Martín (T)')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 1;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 1 order by p.posicion;
