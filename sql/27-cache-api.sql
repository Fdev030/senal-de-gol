-- Señal de Gol — Caché del proxy de RapidAPI (función partidos-api)
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas).
--
-- La función partidos-api guarda acá cada respuesta de API-Football durante 10 minutos, para no gastar cuota
-- si el VIP pide la misma ronda varias veces. Solo la usa la función (service role): sin políticas, nadie más la ve.

begin;

create table if not exists public.api_cache (
  clave text primary key,          -- "fixtures:<liga>:<temporada>:<ronda>"
  respuesta jsonb not null,
  creado_en timestamptz not null default now()
);
alter table public.api_cache enable row level security;
revoke all on public.api_cache from anon, authenticated;

commit;

-- Verificación: tiene que decir true.
select relrowsecurity from pg_class where oid = 'public.api_cache'::regclass;
