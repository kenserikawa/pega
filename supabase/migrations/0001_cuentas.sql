-- Las cuentas de Paint & Run: un perfil por cuenta, con su apodo, si ha pagado, lo que lleva puesto el muñeco y su racha.
-- Cada cual lee y cambia solo lo suyo, y de lo suyo, solo el apodo y el aspecto. El marcador y la racha van por funciones.
create extension if not exists citext with schema extensions;

create table public.perfiles (
 id uuid primary key references auth.users on delete cascade,
 -- hasta que lo elige no puede entrar en la calle compartida
 apodo extensions.citext unique check (apodo::text ~ '^[A-Za-z0-9_]{3,16}$'),
 -- solo lo cambia quien cobra: desde la web no se puede
 pago boolean not null default false,
 -- lo que lleva puesto (source/src/comun/aspecto.ts); vacío, nada
 aspecto text not null default '' check (aspecto ~ '^[0-9a-z]{0,8}$'),
 -- piezas seguidas sin que le pillen jugando con sesión, y la mejor
 racha integer not null default 0 check (racha >= 0),
 record integer not null default 0,
 pieza_en timestamptz,
 creado timestamptz not null default now(),
 constraint record_al_menos_la_racha check (record >= racha),
 constraint aspecto_solo_de_pago check (pago or aspecto = '')
);
create index perfiles_record on public.perfiles (record desc) where apodo is not null and record > 0;

alter table public.perfiles enable row level security;
create policy "cada cual lee lo suyo" on public.perfiles for select to authenticated using ((select auth.uid()) = id);
create policy "cada cual cambia lo suyo" on public.perfiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
revoke all on public.perfiles from anon, authenticated;
grant select on public.perfiles to authenticated;
grant update (apodo, aspecto) on public.perfiles to authenticated;

-- El perfil nace con la cuenta.
create function public.perfil_nuevo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.perfiles (id) values (new.id) on conflict do nothing;
 return new;
end $$;
revoke all on function public.perfil_nuevo() from public, anon, authenticated;
create trigger perfil_nuevo after insert on auth.users for each row execute function public.perfil_nuevo();

-- Una pieza más en la racha. La cuenta la lleva la base, de una en una y con 10 s entre dos: no se puede mandar un número.
-- Si es demasiado pronto no cambia nada y devuelve lo que había.
create function public.racha_pieza() returns table (racha integer, record integer) language plpgsql security definer set search_path = '' as $$
declare yo uuid := (select auth.uid());
begin
 if yo is null then raise exception 'sin sesión'; end if;
 update public.perfiles p set racha = p.racha + 1, record = greatest(p.record, p.racha + 1), pieza_en = now()
  where p.id = yo and p.apodo is not null and (p.pieza_en is null or now() - p.pieza_en >= interval '10 seconds');
 return query select p.racha, p.record from public.perfiles p where p.id = yo;
end $$;

-- Le han pillado: la racha a cero; el récord se queda.
create function public.racha_perdida() returns void language sql security definer set search_path = '' as $$
 update public.perfiles set racha = 0 where id = (select auth.uid());
$$;

-- Los 20 mejores y, si no está entre ellos, quien pregunta. Solo apodo y récord: ni correo ni id.
create function public.marcador() returns table (puesto bigint, apodo text, record integer, yo boolean) language sql stable security definer set search_path = '' as $$
 with orden as (
  select p.id, p.apodo::text as apodo, p.record, rank() over (order by p.record desc) as puesto, row_number() over (order by p.record desc, p.creado) as fila
  from public.perfiles p where p.apodo is not null and p.record > 0
 )
 select o.puesto, o.apodo, o.record, o.id = (select auth.uid()) from orden o
 where o.fila <= 20 or o.id = (select auth.uid()) order by o.fila;
$$;

revoke all on function public.racha_pieza(), public.racha_perdida(), public.marcador() from public, anon;
grant execute on function public.racha_pieza(), public.racha_perdida(), public.marcador() to authenticated;
