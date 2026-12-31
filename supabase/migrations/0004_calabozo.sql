-- El calabozo: tres detenciones en el día (el de Madrid) jugando online y no se vuelve a la calle hasta la medianoche de allí.
-- Va antes que el servidor y que la web: los dos leen ya estas columnas. La web de antes sigue valiendo con esto puesto.

alter table public.perfiles
 add column detenciones_dia date,
 add column detenciones int not null default 0 check (detenciones >= 0),
 add column castigado_hasta timestamptz;
-- Sin `grant update`: solo las cambia la función de abajo. Leerlas ya entra en el `select` de la tabla.

-- La misma llamada de siempre al perder la racha, que ahora dice por qué. Sin `detenido` (la web de antes, o te ha matado un coche) solo
-- se pierde la racha. Se quita la de antes porque, con las dos, la llamada sin datos no sabría a cuál ir.
drop function public.racha_perdida();
create function public.racha_perdida(detenido boolean default false) returns void language sql security definer set search_path = '' as $$
 with hoy as (select (now() at time zone 'Europe/Madrid')::date as dia),
 van as (
  select p.id, hoy.dia, case when p.detenciones_dia = hoy.dia then p.detenciones else 0 end + 1 as cuantas
  from public.perfiles p, hoy where p.id = (select auth.uid()) for update of p
 )
 update public.perfiles p set
  racha = 0,
  detenciones_dia = case when detenido then van.dia else p.detenciones_dia end,
  detenciones = case when detenido then van.cuantas else p.detenciones end,
  castigado_hasta = case when detenido and van.cuantas >= 3 then (van.dia + 1)::timestamp at time zone 'Europe/Madrid' else p.castigado_hasta end
 from van where p.id = van.id;
$$;
revoke all on function public.racha_perdida(boolean) from public, anon;
grant execute on function public.racha_perdida(boolean) to authenticated;
