// Con qué proyecto de Supabase van las cuentas. Lo pone el build (build.mjs); sin ello no hay cuentas y el online va con ?online=1 y la clave.
declare const process: { env: { SUPABASE_URL?: string; SUPABASE_CLAVE?: string } };
export const SUPABASE_URL: string = process.env.SUPABASE_URL ?? '';
/** La clave publicable: es pública, y sin sesión no deja leer nada. */
export const SUPABASE_CLAVE: string = process.env.SUPABASE_CLAVE ?? '';
export const HAY_CUENTAS = SUPABASE_URL !== '' && SUPABASE_CLAVE !== '';
