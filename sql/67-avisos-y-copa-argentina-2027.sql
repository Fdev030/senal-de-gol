-- Señal de Gol — Arregla los avisos de las fechas reusadas y prepara la Copa Argentina 2027. Se corre UNA vez.
-- 1. avisos_enviados guarda "nueva:<fecha>" y "cierre:<fecha>" para no repetir avisos. Al reusar una fecha de la temporada
--    pasada, la marca vieja impide que salga el aviso nuevo (pasaba con la fecha 1 del Apertura). Se borran solo las marcas
--    anteriores a todos los partidos que tiene hoy la fecha; las de fechas con partidos ya avisados no se tocan.
-- 2. La Copa Argentina tenía en la fase 1 un cierre de junio de 2026 (los partidos nacerían cerrados). Se limpia y queda en
--    1 fase; cada tanda de sql/copa-argentina-2027/ agrega la suya. Si la copa ya tiene partidos, no se toca.
-- No carga partidos. Se puede correr dos veces.

begin;
delete from avisos_enviados a
using fechas f join torneos t on t.id = f.torneo_id
where t.clave in ('apertura', 'copa_arg', 'nacional_b')
  and a.clave in ('nueva:' || f.id, 'cierre:' || f.id)
  and not exists (select 1 from partidos p where p.fecha_id = f.id and p.created_at <= a.creado_en);

update fechas f set deadline = null, nombre = null
from torneos t
where t.clave = 'copa_arg' and f.torneo_id = t.id
  and not exists (select 1 from partidos p join fechas g on g.id = p.fecha_id where g.torneo_id = t.id);

update torneos t set total_fechas = 1
where t.clave = 'copa_arg'
  and not exists (select 1 from partidos p join fechas g on g.id = p.fecha_id where g.torneo_id = t.id);
commit;

-- Tiene que decir: total_fechas 1, partidos 0, cierres_viejos 0, y avisos_fecha1_apertura 0.
select t.total_fechas,
  (select count(*) from partidos p join fechas f on f.id = p.fecha_id where f.torneo_id = t.id) as partidos,
  (select count(*) from fechas f where f.torneo_id = t.id and f.deadline is not null) as cierres_viejos,
  (select count(*) from avisos_enviados a join fechas f on a.clave = 'nueva:' || f.id join torneos x on x.id = f.torneo_id
   where x.clave = 'apertura' and f.numero = 1) as avisos_fecha1_apertura
from torneos t where t.clave = 'copa_arg';
