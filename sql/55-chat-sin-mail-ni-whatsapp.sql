-- Señal de Gol — Chat sin mail ni WhatsApp por mensaje (D-051)
-- Ejecutar a mano en producción (la base de pruebas nunca tuvo este webhook).
--
-- Desde D-004 (2026-11-18) cada mensaje del chat disparaba el Database Webhook "aviso_chat", que llamaba a la función
-- aviso-chat: un mail por EmailJS y un WhatsApp por CallMeBot al papá de Franco. EmailJS gratis manda 200 mails por mes
-- y es la misma cuenta que recupera contraseñas: con el lanzamiento se agotaría y nadie podría recuperar la clave.
-- El papá de Franco decidió el 2026-12-12 quedarse solo con los avisos al celular (trigger aviso_push_chat, que no se toca).
-- Para volver atrás: crear de nuevo el webhook en Database → Webhooks (INSERT en comentarios → función aviso-chat, con el
-- header x-webhook-secret de esa función).

begin;
drop trigger if exists aviso_chat on public.comentarios;
commit;

-- Verificación: tienen que quedar chat_control y aviso_push_chat.
select tgname from pg_trigger where tgrelid = 'public.comentarios'::regclass and not tgisinternal order by tgname;
