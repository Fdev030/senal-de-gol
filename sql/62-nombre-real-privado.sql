-- Señal de Gol — El nombre real deja de poder leerse directo de la tabla usuarios (D-063)
-- Ejecutar a mano DESPUÉS de sql/61 y de publicar la página nueva: la página vieja leía esa columna.
-- Desde acá el nombre real sale solo por nombres_reales, tabla_posiciones y estado_fecha (dentro de un grupo).
-- Para volver atrás: grant select (nombre_real) on public.usuarios to authenticated;

revoke select (nombre_real) on public.usuarios from anon, authenticated;
