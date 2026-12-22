-- Señal de Gol — Copa América como torneo (D-068, 2026-12-22).
-- Próxima edición: Estados Unidos, del 9/6 al 9/7/2028, con 16 selecciones (10 de CONMEBOL y 6 de Concacaf).
-- 6 fases: grupos 1, 2 y 3, cuartos, semis y final. Visible para todos, como el Mundial.
-- Ícono: 🏆 al crearlo; el logo (subido por Franco el 22/12) va con:
--   update torneos set icono = 'https://res.cloudinary.com/cdupojuy/image/upload/v1797909249/CA_pyqs3l.png' where clave = 'copa_america';
-- No toca datos de otros torneos. Se puede correr dos veces (no duplica).

begin;
insert into torneos (clave, nombre, icono, total_fechas, label_fecha, orden, visible)
select 'copa_america', 'Copa América', '🏆', 6, 'Fase', 12, true
where not exists (select 1 from torneos where clave = 'copa_america');
commit;

select clave, nombre, icono, total_fechas, label_fecha, orden, visible from torneos where clave = 'copa_america';
