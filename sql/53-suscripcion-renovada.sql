-- Señal de Gol — Suscripción de avisos renovada por el navegador (D-049)
-- Ejecutar a mano (primero en la base de pruebas). Va ANTES de la función avisos-push nueva.
--
-- El navegador a veces cambia la suscripción de avisos del celular (endpoint nuevo) y la vieja deja de andar. El
-- service worker se entera (evento pushsubscriptionchange) y le pide a la función que pase las cuentas de la vieja a
-- la nueva (tipo "renovar"). Si antes de eso salió un aviso, la vieja rebota (404/410) y la función la borraba: la
-- renovación ya no la encontraba. Ahora, al borrarla, la guarda acá 30 días para poder renovarla igual.
-- Solo la usa la función (service role).

begin;

create table if not exists public.push_vencidas (
  endpoint text not null,
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  vencida_en timestamptz not null default now(),
  primary key (endpoint, usuario_id)
);
alter table public.push_vencidas enable row level security;
revoke all on public.push_vencidas from anon, authenticated;

commit;

-- Verificación
select count(*) as vencidas_guardadas from public.push_vencidas;
