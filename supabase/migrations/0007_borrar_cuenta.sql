-- Borrar una cuenta entera desde el panel (README, «Moderación»): con ella se van su perfil, su cuaderno, sus intentos y sus sesiones, que
-- cuelgan de auth.users. Lo pintado está en el servidor del juego, que lo borra antes de llamar aquí.
-- `firma`: con lo que se firma lo que pinta (servidor/src/cuenta.ts y `hash`), que es lo único que el panel sabe de ella.
-- Solo quien administra, y nunca a otra persona que administre. Falso si ya no está.
create function public.cuenta_borrar(firma text) returns boolean language plpgsql security definer set search_path = '' as $$
declare cual uuid;
begin
 if not public.es_admin() then raise exception 'Solo quien administra' using errcode = '42501'; end if;
 select u.id into cual from auth.users u where encode(sha256(convert_to('u:' || u.id::text, 'UTF8')), 'hex') = firma;
 if cual is null then return false; end if;
 if exists (select 1 from public.administradores a where a.id = cual) then raise exception 'Es quien administra' using errcode = '42501'; end if;
 delete from auth.users u where u.id = cual;
 return true;
end;
$$;
revoke all on function public.cuenta_borrar(text) from public, anon;
grant execute on function public.cuenta_borrar(text) to authenticated;
