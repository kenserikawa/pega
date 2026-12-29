// Lo de cada cuenta que guarda Supabase: el apodo, si ha pagado, lo que lleva puesto y su racha. Cada llamada va con el token
// de la sesión, y la base solo deja leer y cambiar lo propio (supabase/migrations).
import { aspectoLimpio } from '../comun/aspecto.ts';

export type Perfil = { apodo: string | null; pago: boolean; aspecto: string; racha: number; record: number };
export type Puesto = { puesto: number; apodo: string; record: number; yo: boolean };
export type Base = {
 url: string; clave: string;
 /** El de la sesión; null si no la hay. */
 token: () => Promise<string | null>;
 traer: (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
};
/** Por qué no vale un apodo: `forma`, no cumple; `cogido`, ya lo tiene otro; `fallo`, no se ha podido guardar. */
export type NoApodo = 'forma' | 'cogido' | 'fallo';

export const APODO = /^[A-Za-z0-9_]{3,16}$/;
const esCuenta = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0;

function leerPerfil(x: unknown): Perfil | null {
 const p = x as Partial<Record<keyof Perfil, unknown>> | null;
 if (!p || typeof p !== 'object') return null;
 return { apodo: typeof p.apodo === 'string' && APODO.test(p.apodo) ? p.apodo : null, pago: p.pago === true, aspecto: aspectoLimpio(p.aspecto), racha: esCuenta(p.racha) ? p.racha : 0, record: esCuenta(p.record) ? p.record : 0 };
}

export class Perfiles {
 private b: Base;
 constructor(b: Base) { this.b = { ...b, url: b.url.replace(/\/+$/, '') }; }

 /** null si no hay sesión o no se ha podido leer. */
 async leer(): Promise<Perfil | null> {
  const r = await this.llamar('GET', 'perfiles?select=apodo,pago,aspecto,racha,record');
  return r?.ok ? leerPerfil((await r.json() as unknown[])[0]) : null;
 }

 /** null si se ha guardado. */
 async ponerApodo(id: string, apodo: string): Promise<NoApodo | null> {
  if (!APODO.test(apodo)) return 'forma';
  const r = await this.llamar('PATCH', `perfiles?id=eq.${id}`, { apodo });
  return r?.ok ? null : r?.status === 409 ? 'cogido' : r?.status === 400 ? 'forma' : 'fallo';
 }

 /** Si se ha guardado: sin haber pagado, la base no lo admite. */
 async ponerAspecto(id: string, aspecto: string): Promise<boolean> {
  return (await this.llamar('PATCH', `perfiles?id=eq.${id}`, { aspecto: aspectoLimpio(aspecto) }))?.ok ?? false;
 }

 /** Una pieza más sin que te pillen. Devuelve cómo queda; null si no se ha podido apuntar. */
 async pieza(): Promise<{ racha: number; record: number } | null> {
  const r = await this.llamar('POST', 'rpc/racha_pieza', {});
  const x = r?.ok ? (await r.json() as { racha?: unknown; record?: unknown }[])[0] : null;
  return x && esCuenta(x.racha) && esCuenta(x.record) ? { racha: x.racha, record: x.record } : null;
 }

 /** Te han pillado. */
 async perdida(): Promise<void> { await this.llamar('POST', 'rpc/racha_perdida', {}); }

 /** Los mejores y, si no está entre ellos, uno mismo; vacío si no se ha podido leer. */
 async marcador(): Promise<Puesto[]> {
  const r = await this.llamar('POST', 'rpc/marcador', {});
  const filas = r?.ok ? await r.json() : [];
  return (Array.isArray(filas) ? filas : []).flatMap((x: Partial<Record<keyof Puesto, unknown>>) =>
   esCuenta(x.puesto) && typeof x.apodo === 'string' && APODO.test(x.apodo) && esCuenta(x.record) ? [{ puesto: x.puesto, apodo: x.apodo, record: x.record, yo: x.yo === true }] : []);
 }

 /** null si no hay sesión o no hay red: nada de esto puede parar el juego. */
 private async llamar(method: string, ruta: string, cuerpo?: unknown) {
  try {
   const token = await this.b.token();
   if (!token) return null;
   return await this.b.traer(`${this.b.url}/rest/v1/${ruta}`, { method, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    headers: { apikey: this.b.clave, authorization: `Bearer ${token}`, 'content-type': 'application/json' } });
  } catch { return null; }
 }
}
