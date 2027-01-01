-- Quién lleva el juego: puede leer los perfiles de todos, para la página de moderación (README, «Moderación»). Solo leer, y en `perfiles` no
-- hay correos. Quién es se apunta a mano, en el panel de Supabase:
--   insert into public.administradores (id) select id from auth.users where email = '…';
-- Va después de publicar la web que pide su perfil por el id (source/src/cuenta/perfil.ts): la de antes cogía la primera fila que le
-- dejaran leer, y a quien administra le saldría el perfil de otro.
create table public.administradores (id uuid primary key references auth.users on delete cascade);
-- sin políticas ni permisos: por la API no la lee ni la cambia nadie
alter table public.administradores enable row level security;
revoke all on public.administradores from anon, authenticated;

create function public.es_admin() returns boolean language sql stable security definer set search_path = '' as $$
 select exists (select 1 from public.administradores a where a.id = (select auth.uid()));
$$;
revoke all on function public.es_admin() from public, anon;
grant execute on function public.es_admin() to authenticated;

-- Se suma a «cada cual lee lo suyo». Con `select`, se mira una vez por consulta y no una por fila.
create policy "los administradores leen todos los perfiles" on public.perfiles for select to authenticated using ((select public.es_admin()));
