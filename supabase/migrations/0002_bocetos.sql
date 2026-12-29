-- El cuaderno de bocetos de cada cuenta y sus piezas a medias en la calle compartida. Cada cual lee solo lo suyo, y se escribe por
-- funciones: así, aunque dos aparatos escriban a la vez, de cada hoja queda la última y lo cerrado no se vuelve a abrir.
create table public.cuadernos (
 cuenta uuid primary key references auth.users on delete cascade,
 -- [{ trazos, cambiada }]: source/src/calle/cuaderno.ts. Lo comprueba el navegador al leerlo; aquí, solo que no crezca
 hojas jsonb not null check (jsonb_typeof(hojas) = 'array' and octet_length(hojas::text) <= 131072)
);

create table public.intentos (
 cuenta uuid not null references auth.users on delete cascade,
 id text not null check (id ~ '^-?[0-9]{1,4},-?[0-9]{1,4}:g[A-Za-z0-9_-]{22}$'),
 -- la pieza a medias, tal como la guarda el navegador (pendientes.ts); cerrada, nada
 datos text check (octet_length(datos) <= 32768),
 -- cuándo se pintó por última vez, en ms: de dos versiones, vale la más nueva
 pintada bigint not null default 0,
 cerrada timestamptz,
 primary key (cuenta, id),
 constraint cerrada_sin_datos check ((cerrada is null) = (datos is not null))
);

alter table public.cuadernos enable row level security;
alter table public.intentos enable row level security;
create policy "cada cual lee lo suyo" on public.cuadernos for select to authenticated using ((select auth.uid()) = cuenta);
create policy "cada cual lee lo suyo" on public.intentos for select to authenticated using ((select auth.uid()) = cuenta);
revoke all on public.cuadernos, public.intentos from anon, authenticated;
grant select on public.cuadernos, public.intentos to authenticated;

-- Junta estas hojas con las guardadas y devuelve cómo quedan: de cada una, la que se cambió más tarde. Un reloj adelantado no gana
-- para siempre: lo de mañana cuenta como de ahora.
create function public.cuaderno_guardar(nuevas jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare yo uuid := (select auth.uid()); ahora numeric := floor(extract(epoch from now()) * 1000); habia jsonb; quedan jsonb;
begin
 if yo is null then raise exception 'sin sesión'; end if;
 if jsonb_typeof(nuevas) is distinct from 'array' or jsonb_array_length(nuevas) > 8
  or exists (select 1 from jsonb_array_elements(nuevas) h where jsonb_typeof(h) <> 'object' or jsonb_typeof(h->'trazos') is distinct from 'array' or jsonb_typeof(h->'cambiada') is distinct from 'number')
 then raise exception 'no es un cuaderno' using errcode = '22023'; end if;
 insert into public.cuadernos (cuenta, hojas) values (yo, '[]') on conflict do nothing;
 select c.hojas into habia from public.cuadernos c where c.cuenta = yo for update;
 select coalesce(jsonb_agg(case when v is null or (n->>'cambiada')::numeric > (v->>'cambiada')::numeric then n else v end order by k), '[]') into quedan from (
  select k, habia->k as v, case when nuevas->k is null then null else
   jsonb_build_object('trazos', nuevas->k->'trazos', 'cambiada', greatest(0, least(ahora, (nuevas->k->>'cambiada')::numeric))) end as n
  from generate_series(0, greatest(jsonb_array_length(habia), jsonb_array_length(nuevas)) - 1) k
 ) x;
 update public.cuadernos c set hojas = quedan where c.cuenta = yo and c.hojas is distinct from quedan;
 return quedan;
end $$;

-- Guarda una pieza a medias. 'abierta', guardada (o ya había una más nueva); 'cerrada', ya no está a medias; 'lleno', no caben más.
create function public.intento_guardar(cual text, que text, cuando bigint) returns text language plpgsql security definer set search_path = '' as $$
declare yo uuid := (select auth.uid()); hay public.intentos;
begin
 if yo is null then raise exception 'sin sesión'; end if;
 if que is null then raise exception 'sin datos' using errcode = '22023'; end if;
 -- de una en una por cuenta: si no, dos a la vez se saltarían el tope
 perform pg_advisory_xact_lock(hashtextextended('intentos:' || yo::text, 0));
 select * into hay from public.intentos i where i.cuenta = yo and i.id = cual;
 if hay.cerrada is not null then return 'cerrada'; end if;
 if hay.id is null and (select count(*) from public.intentos i where i.cuenta = yo and i.cerrada is null) >= 20 then return 'lleno'; end if;
 insert into public.intentos (cuenta, id, datos, pintada) values (yo, cual, que, cuando)
  on conflict (cuenta, id) do update set datos = excluded.datos, pintada = excluded.pintada where public.intentos.pintada <= excluded.pintada;
 return 'abierta';
end $$;

-- Terminada, dejada, borrada o limpiada: ya no se abre más, tampoco en otro aparato. Devuelve si la ha cerrado esta llamada: solo
-- entonces cuenta. Se recuerda 90 días, y como mucho las 2.000 últimas.
create function public.intento_cerrar(cual text) returns boolean language plpgsql security definer set search_path = '' as $$
declare yo uuid := (select auth.uid()); estaba timestamptz;
begin
 if yo is null then raise exception 'sin sesión'; end if;
 perform pg_advisory_xact_lock(hashtextextended('intentos:' || yo::text, 0));
 select i.cerrada into estaba from public.intentos i where i.cuenta = yo and i.id = cual;
 if estaba is not null then return false; end if;
 insert into public.intentos (cuenta, id, cerrada) values (yo, cual, now())
  on conflict (cuenta, id) do update set datos = null, cerrada = now();
 delete from public.intentos i where i.cuenta = yo and i.cerrada is not null and (i.cerrada < now() - interval '90 days'
  or i.id in (select j.id from public.intentos j where j.cuenta = yo and j.cerrada is not null order by j.cerrada desc, j.id offset 2000));
 return true;
end $$;

revoke all on function public.cuaderno_guardar(jsonb), public.intento_guardar(text, text, bigint), public.intento_cerrar(text) from public, anon;
grant execute on function public.cuaderno_guardar(jsonb), public.intento_guardar(text, text, bigint), public.intento_cerrar(text) to authenticated;
