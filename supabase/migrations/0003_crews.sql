-- La crew de cada cuenta en la calle compartida. Cada cual cambia solo la suya, como el apodo. Aquí solo se mira la forma: cuáles hay
-- lo dice source/src/comun/crews.ts, y si está en juego lo comprueba el servidor al entrar. Así, añadir una no toca la base.
alter table public.perfiles add column crew text check (crew ~ '^[a-z]{2,8}$');
create index perfiles_crew on public.perfiles (crew) where crew is not null;
grant update (crew) on public.perfiles to authenticated;

-- Cuánta gente tiene cada una, para elegir. Solo la cuenta: ni quién ni cuándo.
create function public.crews_gente() returns table (crew text, gente bigint) language sql stable security definer set search_path = '' as $$
 select p.crew, count(*) from public.perfiles p where p.crew is not null and p.apodo is not null group by p.crew;
$$;
revoke all on function public.crews_gente() from public, anon;
grant execute on function public.crews_gente() to authenticated;
