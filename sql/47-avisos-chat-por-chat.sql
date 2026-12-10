-- Señal de Gol — Avisos del chat, chat por chat (D-041)
-- Ejecutar a mano (primero en la base de pruebas). Va ANTES de la función avisos-push nueva y la página.
--
-- "💬 Mensajes del chat" sigue siendo el interruptor general (avisos_preferencias.chat). Con él prendido, cada usuario
-- puede apagar chats sueltos: chats_apagados guarda 'general' (el chat general) o el id de cada grupo silenciado.
-- Vacío = todos prendidos. Las menciones no se ven afectadas (tienen su propio interruptor).

begin;

alter table public.avisos_preferencias
  add column if not exists chats_apagados text[] not null default '{}';

commit;

-- Verificación
select column_name, data_type, column_default from information_schema.columns
 where table_name = 'avisos_preferencias' order by ordinal_position;
