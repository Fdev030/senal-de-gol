-- Señal de Gol — Un celular recibe los avisos de todas las cuentas que lo usan (D-046)
-- Ejecutar a mano (primero en la base de pruebas). Va ANTES de la función avisos-push nueva y la página.
--
-- Problema (2026-12-09): el navegador tiene UNA sola suscripción de avisos, y la tabla solo dejaba una fila por
-- suscripción (endpoint único). Al entrar con otra cuenta en el mismo celular, la página la pasaba a esa cuenta, y al
-- cerrar sesión la borraba. El papá de Franco alterna entre el Admin VIP y LaPavota: LaPavota se quedó sin el aviso
-- "Ya podés pronosticar". Ahora puede haber una fila por cuenta con el mismo endpoint; la función manda una sola vez
-- por celular cuando el aviso es el mismo para todas sus cuentas.

begin;

alter table public.push_suscripciones drop constraint if exists push_suscripciones_endpoint_key;
alter table public.push_suscripciones add constraint push_suscripciones_endpoint_usuario_key unique (endpoint, usuario_id);

commit;

-- Verificación
select conname, pg_get_constraintdef(oid) from pg_constraint
 where conrelid = 'public.push_suscripciones'::regclass and contype = 'u';
