-- Si la cuenta ya ha hecho los pasos obligatorios del tutorial: sin ellos, la web no la deja pasar a la calle compartida.
-- Va antes que la web, que ya lee esta columna; la web de antes sigue valiendo con esto puesto.
-- Las cuentas que ya existen se dan por hechas: nacen con true, y solo las nuevas con false.
alter table public.perfiles add column tutorial boolean not null default true;
alter table public.perfiles alter column tutorial set default false;
-- Lo apunta cada cual en lo suyo. El servidor no lo mira: saltárselo no da ninguna ventaja.
grant update (tutorial) on public.perfiles to authenticated;
