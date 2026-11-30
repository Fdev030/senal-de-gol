-- Señal de Gol — Estado del perfil de jugador
-- Ejecutar a mano en Supabase → SQL Editor (primero en la base de pruebas), ANTES de publicar la página nueva
-- (la página lee usuarios.estado al iniciar sesión).
--
-- Frase corta que cada uno escribe en Mi Perfil y se ve en su tarjeta de jugador. Hasta 60 caracteres.
-- La edita su dueño (política usuarios_editar); el VIP la puede borrar con borrar_estado().

begin;

alter table public.usuarios add column if not exists estado text not null default '';
alter table public.usuarios drop constraint if exists estado_largo;
alter table public.usuarios add constraint estado_largo check (char_length(estado) <= 60);
grant select (estado) on public.usuarios to authenticated;
grant update (estado) on public.usuarios to authenticated;

create or replace function public.borrar_estado(u uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not es_admin() then raise exception 'Solo el Admin VIP'; end if;
  update usuarios set estado = '' where id = u;
end;
$$;
revoke execute on function public.borrar_estado(uuid) from public, anon;
grant execute on function public.borrar_estado(uuid) to authenticated;

commit;

-- Verificación: tiene que dar 1.
select count(*) from information_schema.columns where table_name = 'usuarios' and column_name = 'estado';
