-- Señal de Gol — Copa Argentina 2027: carga UNA TANDA de los 32avos (sorteo del 2026-12-22). Antes hay que correr sql/67.
-- Los 32avos se juegan repartidos entre enero y marzo, y el aviso "Ya podés pronosticar" sale una vez por fecha, cuando todos
-- sus partidos tienen horario. Por eso va una fecha por tanda, a medida que se programan (como el Apertura, fecha por fecha).
--
-- CÓMO SE USA: cuando se confirmen días y horarios, cambiar solo la lista de abajo (número de cruce y horario de Argentina)
-- y correr todo. Hace lo demás solo: crea la fecha "32avos · Tanda N", carga los partidos con su horario y pone el cierre a
-- la hora del primero. Conviene que cada tanda sea de pocos días seguidos, porque todos sus partidos cierran juntos.
-- Si falta un horario, ya pasó o el cruce ya estaba cargado, se detiene sin tocar nada.

begin;
create temp table tanda (nro int primary key, horario timestamp) on commit drop;
insert into tanda (nro, horario) values
  -- ▼▼▼ CAMBIAR ACÁ. Ejemplo: (17, '2027-01-20 21:10'),   La última línea va sin coma. ▼▼▼
  (17, null);
  -- ▲▲▲ HASTA ACÁ ▲▲▲

create temp table cruces (nro int primary key, local text, visitante text) on commit drop;
insert into cruces (nro, local, visitante) values
  (1, 'San Lorenzo', 'Kimberley'),
  (2, 'Instituto (CBA)', 'Morón'),
  (3, 'Vélez Sarsfield', 'San Martín (F)'),
  (4, 'Rosario Central', 'Douglas Haig'),
  (5, 'Lanus', 'Olimpo'),
  (6, 'Defensa y Justicia', 'Colón'),
  (7, 'Dep Riestra', 'Gimnasia (J)'),
  (8, 'Platense', 'Berazategui'),
  (9, 'Racing Club', 'Cipolletti'),
  (10, 'Gimnasia (M)', 'Midland'),
  (11, 'Sarmiento', 'Maipú'),
  (12, 'Gimnasia (LP)', 'Excursionistas'),
  (13, 'Belgrano (CBA)', 'Sacachispas'),
  (14, 'Unión', 'Temperley'),
  (15, 'Central Córdoba', 'Camioneros'),
  (16, 'River Plate', 'Sol de América (F)'),
  (17, 'Boca Juniors', 'Atenas Río Cuarto'),
  (18, 'Atl Tucumán', 'Ciudad de Bolivar'),
  (19, 'Godoy Cruz', 'Colegiales'),
  (20, 'Talleres (CBA)', 'Luján'),
  (21, 'Estudiantes (LP)', 'Arsenal Sarandí'),
  (22, 'Aldosivi', 'Almirante Brown'),
  (23, 'Ind Rivadavia', 'Tristán Suárez'),
  (24, 'Independiente', 'Defensores (VR)'),
  (25, 'Argentinos Juniors', 'Sp Italiano'),
  (26, 'Barracas Central', 'Atlanta'),
  (27, 'Dep Madryn', 'Gimnasia y Tiro'),
  (28, 'Banfield', 'Talleres (RE)'),
  (29, 'Newells', 'Cañuelas'),
  (30, 'Tigre', 'Alvarado'),
  (31, 'Estudiantes (RC)', 'Ferro'),
  (32, 'Huracan', 'Gimnasia (C)');

do $$
declare v_torneo uuid; v_fecha uuid; v_numero int; v_tanda int; v_mal text;
begin
  select id into v_torneo from torneos where clave = 'copa_arg';
  if v_torneo is null then raise exception 'No existe el torneo copa_arg'; end if;

  if exists (select 1 from tanda where horario is null) then
    raise exception 'Falta poner los horarios en la lista de arriba: no se cargó nada';
  end if;
  if exists (select 1 from tanda where horario at time zone 'America/Argentina/Buenos_Aires' <= now()) then
    raise exception 'Hay un horario que ya pasó (revisar el año): no se cargó nada';
  end if;
  if exists (select 1 from tanda where nro not between 1 and 32) then
    raise exception 'Los cruces van del 1 al 32: no se cargó nada';
  end if;
  select string_agg(c.local || ' - ' || c.visitante, ', ') into v_mal
  from tanda x join cruces c on c.nro = x.nro
  where exists (select 1 from partidos p join fechas f on f.id = p.fecha_id
                where f.torneo_id = v_torneo and p.equipo_local = c.local and p.equipo_visitante = c.visitante);
  if v_mal is not null then raise exception 'Ya estaba cargado: %. No se cargó nada', v_mal; end if;

  -- La fecha que sigue a la última con partidos.
  select coalesce(max(f.numero), 0) + 1 into v_numero
  from fechas f where f.torneo_id = v_torneo and exists (select 1 from partidos p where p.fecha_id = f.id);
  select count(*) + 1 into v_tanda
  from fechas f where f.torneo_id = v_torneo and f.nombre like '32avos · Tanda %'
    and exists (select 1 from partidos p where p.fecha_id = f.id);

  select id into v_fecha from fechas where torneo_id = v_torneo and numero = v_numero;
  if v_fecha is null then
    insert into fechas (torneo_id, numero) values (v_torneo, v_numero) returning id into v_fecha;
  end if;

  update fechas set nombre = '32avos · Tanda ' || v_tanda,
    deadline = (select min(horario) at time zone 'America/Argentina/Buenos_Aires' from tanda)
  where id = v_fecha;
  delete from avisos_enviados where clave in ('nueva:' || v_fecha, 'cierre:' || v_fecha);

  insert into partidos (fecha_id, posicion, equipo_local, equipo_visitante, horario)
  select v_fecha, row_number() over (order by x.horario, x.nro) - 1, c.local, c.visitante,
         x.horario at time zone 'America/Argentina/Buenos_Aires'
  from tanda x join cruces c on c.nro = x.nro;

  update torneos set total_fechas = v_numero where id = v_torneo;
end $$;
commit;

-- Muestra todo lo cargado de la copa, con el horario y el cierre en hora de Argentina.
select f.numero, f.nombre, p.equipo_local, p.equipo_visitante,
  to_char(p.horario at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI') as horario,
  to_char(f.deadline at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI') as cierre
from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id
where t.clave = 'copa_arg' order by f.numero, p.posicion;
