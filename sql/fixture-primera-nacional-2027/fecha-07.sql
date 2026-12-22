-- Señal de Gol — Primera Nacional 2027, fecha 7 (fin de semana del 27/03/2027, a confirmar). docs/fixture-primera-nacional-2027.md
-- OJO: es la interzonal. Falta confirmar quién es local en cada cruce: revisarlo antes de correrlo.
-- Correrlo cuando estén los horarios (antes, una sola vez, sql/68). Después, en el panel del VIP: cierre y horario de cada partido.
-- El aviso "Ya podés pronosticar" sale cuando todos los partidos tienen horario (y 15 minutos después de cargarlos).
-- Si la fecha ya tiene partidos, se detiene sin tocar nada.

begin;
do $$
begin
  if not exists (select 1 from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b' and f.numero = 7) then
    raise exception 'No existe la fecha 7 de la Primera Nacional: correr antes sql/68';
  end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
             where t.clave = 'nacional_b' and f.numero = 7) then
    raise exception 'La fecha 7 ya tiene partidos: no se cargó nada';
  end if;
end $$;

insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante)
select f.id, x.posicion, x.local, x.visitante
from (values
  (0, 'Chacarita Jrs', 'Almagro'),
  (1, 'Estudiantes Bs.As', 'Morón'),
  (2, 'All Boys', 'Def Belgrano'),
  (3, 'Excursionistas', 'Colegiales'),
  (4, 'Ferro', 'Atlanta'),
  (5, 'Los Andes', 'Temperley'),
  (6, 'Almirante Brown', 'Tristán Suárez'),
  (7, 'Ciudad de Bolivar', 'Agropecuario'),
  (8, 'Racing (CBA)', 'Estudiantes (RC)'),
  (9, 'Quilmes', 'San Telmo'),
  (10, 'Central Norte', 'Gimnasia y Tiro'),
  (11, 'Chaco For Ever', 'San Martín (F)'),
  (12, 'Maipú', 'San Martín (SJ)'),
  (13, 'Gimnasia (J)', 'San Martín (T)'),
  (14, 'Midland', 'Arsenal Sarandí'),
  (15, 'Colón', 'Patronato'),
  (16, 'Atl Rafaela', 'Aldosivi'),
  (17, 'Mitre (SdE)', 'Cipolletti')
) as x(posicion, local, visitante)
join torneos t on t.clave = 'nacional_b'
join fechas f on f.torneo_id = t.id and f.numero = 7;
commit;

-- Tiene que mostrar 18 partidos.
select p.posicion + 1 as nro, p.equipo_local, p.equipo_visitante
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and f.numero = 7 order by p.posicion;
