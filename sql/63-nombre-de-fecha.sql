-- Señal de Gol — Nombre propio para una fecha (D-064): "Octavos", "Playoffs", "Final"...
-- Vacío = se muestra como siempre ("Fecha 17"). Lo edita solo el Admin VIP (las políticas de fechas ya lo limitan).
-- Ejecutar ANTES de publicar la página nueva. No cambia datos.

begin;
alter table public.fechas add column if not exists nombre text;
alter table public.fechas drop constraint if exists fechas_nombre_largo;
alter table public.fechas add constraint fechas_nombre_largo check (nombre is null or char_length(btrim(nombre)) between 1 and 30);
commit;
