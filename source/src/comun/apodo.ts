// El apodo de cada cuenta, que es su nombre en el juego. La misma forma la exige la base (supabase/migrations/0001_cuentas.sql).
export const APODO = /^[A-Za-z0-9_]{3,16}$/;
export const esApodo = (x: unknown): x is string => typeof x === 'string' && APODO.test(x);
