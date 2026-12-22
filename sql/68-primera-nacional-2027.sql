-- Señal de Gol — Prepara la Primera Nacional 2027 (sorteo del 2026-12-22). Se corre UNA vez, antes de cargar la fecha 1.
-- Deja el torneo en 36 fechas (18 por rueda; la 7 y la 25 son las interzonales). No carga partidos: van fecha por fecha con
-- sql/fixture-primera-nacional-2027/fecha-01.sql a fecha-36.sql. La final y el Reducido se agregan cuando lleguen.
-- Saca el partido suelto "Chacarita - CA Atlanta" que quedó en la fecha 1, solo si sigue sin horario, resultado ni pronósticos.
-- Si después de eso el torneo todavía tiene partidos, se detiene sin tocar nada. Se puede correr dos veces.

begin;
delete from partidos p
using fechas f join torneos t on t.id = f.torneo_id
where p.fecha_id = f.id and t.clave = 'nacional_b' and f.numero = 1
  and p.equipo_local = 'Chacarita' and p.equipo_visitante = 'CA Atlanta'
  and p.horario is null and p.goles_local is null and p.goles_visitante is null
  and not exists (select 1 from pronosticos q where q.partido_id = p.id);

do $$
begin
  if not exists (select 1 from torneos where clave = 'nacional_b') then raise exception 'No existe el torneo nacional_b'; end if;
  if exists (select 1 from partidos p join fechas f on f.id = p.fecha_id join torneos t on t.id = f.torneo_id where t.clave = 'nacional_b') then
    raise exception 'La Primera Nacional ya tiene partidos: no se tocó nada';
  end if;
end $$;

insert into fechas (torneo_id, numero)
select t.id, n from torneos t cross join generate_series(1, 36) n
where t.clave = 'nacional_b' and not exists (select 1 from fechas f where f.torneo_id = t.id and f.numero = n);

update fechas f set deadline = null,
  nombre = case when f.numero in (7, 25) then 'Fecha ' || f.numero || ' · Interzonal' end
from torneos t where t.clave = 'nacional_b' and f.torneo_id = t.id;

-- Avisos marcados la temporada pasada: si no se borran, no sale el "Ya podés pronosticar" (ver sql/67).
delete from avisos_enviados a
using fechas f join torneos t on t.id = f.torneo_id
where t.clave = 'nacional_b' and a.clave in ('nueva:' || f.id, 'cierre:' || f.id);

update torneos set total_fechas = 36 where clave = 'nacional_b';
commit;

-- Tiene que decir: total_fechas 36, fechas 36, partidos 0, avisos_viejos 0.
select t.total_fechas,
  (select count(*) from fechas f where f.torneo_id = t.id) as fechas,
  (select count(*) from partidos p join fechas f on f.id = p.fecha_id where f.torneo_id = t.id) as partidos,
  (select count(*) from avisos_enviados a join fechas f on a.clave = 'nueva:' || f.id where f.torneo_id = t.id) as avisos_viejos
from torneos t where t.clave = 'nacional_b';
