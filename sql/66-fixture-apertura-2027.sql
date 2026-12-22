-- Señal de Gol — Prepara el Torneo Apertura 2027 (sorteo del 2026-12-22). Se corre UNA vez, antes de cargar la fecha 1.
-- Deja el torneo en 19 fechas: 15 + octavos, cuartos, semifinales y final. No carga partidos.
-- Los partidos van fecha por fecha con sql/fixture-apertura-2027/fecha-01.sql a fecha-15.sql (Franco, 2026-12-22), para que
-- no queden abiertas fechas sin cierre. Necesita sql/63 (nombre de fecha). Se puede correr dos veces.

begin;
insert into fechas (torneo_id, numero)
select t.id, n from torneos t cross join generate_series(1, 19) n
where t.clave = 'apertura' and not exists (select 1 from fechas f where f.torneo_id = t.id and f.numero = n);

update fechas f set nombre = x.nombre
from torneos t, (values (16, 'Octavos'), (17, 'Cuartos'), (18, 'Semifinales'), (19, 'Final')) as x(numero, nombre)
where t.clave = 'apertura' and f.torneo_id = t.id and f.numero = x.numero;

update torneos set total_fechas = 19 where clave = 'apertura';
commit;

-- Tiene que mostrar 19 filas.
select f.numero, f.nombre from fechas f join torneos t on t.id = f.torneo_id where t.clave = 'apertura' order by f.numero;
