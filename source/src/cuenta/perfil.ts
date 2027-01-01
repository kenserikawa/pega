// Lo de cada cuenta que guarda Supabase: el apodo, si ha pagado, lo que lleva puesto y su racha. Cada llamada va con el token
// de la sesión, y la base solo deja leer y cambiar lo propio (supabase/migrations).
import type { CalabozoDeCuenta } from '../calle/calabozo.ts';
import { APODO } from '../comun/apodo.ts';
import { aspectoLimpio } from '../comun/aspecto.ts';
import { crewActiva } from '../comun/crews.ts';
import { type Base, llamar } from './base.ts';

/** `crew`: null si no ha elegido, o si la suya ya no está en juego. `tutorial`: ya ha hecho lo básico, en cualquier aparato. `calabozo`: las detenciones jugando online, de cualquier aparato. */
export type Perfil = { apodo: string | null; pago: boolean; aspecto: string; racha: number; record: number; crew: string | null; tutorial: boolean; calabozo: CalabozoDeCuenta };
export type Puesto = { puesto: number; apodo: string; record: number; yo: boolean };
/** Por qué no vale un apodo: `forma`, no cumple; `cogido`, ya lo tiene otro; `fallo`, no se ha podido guardar. */
export type NoApodo = 'forma' | 'cogido' | 'fallo';

const esCuenta = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0;

function leerPerfil(x: unknown): Perfil | null {
 const p = x as Partial<Record<keyof Perfil | 'detenciones_dia' | 'detenciones' | 'castigado_hasta', unknown>> | null;
 if (!p || typeof p !== 'object') return null;
 const hasta = typeof p.castigado_hasta === 'string' ? Date.parse(p.castigado_hasta) : NaN;
 return { apodo: typeof p.apodo === 'string' && APODO.test(p.apodo) ? p.apodo : null, pago: p.pago === true, aspecto: aspectoLimpio(p.aspecto), racha: esCuenta(p.racha) ? p.racha : 0, record: esCuenta(p.record) ? p.record : 0, crew: crewActiva(p.crew)?.id ?? null, tutorial: p.tutorial !== false,
  calabozo: { dia: typeof p.detenciones_dia === 'string' ? p.detenciones_dia : null, detenciones: esCuenta(p.detenciones) ? p.detenciones : 0, hasta: Number.isNaN(hasta) ? null : hasta } };
}

export class Perfiles {
 private b: Base;
 constructor(b: Base) { this.b = b; }

 /** null si no hay sesión o no se ha podido leer. Con el id: a quien administra, la base le deja leer los de todos. */
 async leer(id: string): Promise<Perfil | null> {
  const r = await this.llamar('GET', `perfiles?id=eq.${id}&select=apodo,pago,aspecto,racha,record,crew,tutorial,detenciones_dia,detenciones,castigado_hasta`);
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

 /** Si se ha guardado. */
 async ponerCrew(id: string, crew: string): Promise<boolean> {
  return !!crewActiva(crew) && ((await this.llamar('PATCH', `perfiles?id=eq.${id}`, { crew }))?.ok ?? false);
 }

 /** Ya ha hecho los pasos obligatorios del tutorial. Si se ha guardado. */
 async tutorialHecho(id: string): Promise<boolean> { return (await this.llamar('PATCH', `perfiles?id=eq.${id}`, { tutorial: true }))?.ok ?? false; }

 /** Cuánta gente tiene cada una; vacío si no se ha podido leer. */
 async crews(): Promise<Record<string, number>> {
  const r = await this.llamar('POST', 'rpc/crews_gente', {}), filas = r?.ok ? await r.json() : [];
  return Object.fromEntries((Array.isArray(filas) ? filas : []).flatMap((x: { crew?: unknown; gente?: unknown }) => (crewActiva(x.crew) && esCuenta(x.gente) ? [[x.crew, x.gente]] : [])));
 }

 /** Una pieza más sin que te pillen. Devuelve cómo queda; null si no se ha podido apuntar. */
 async pieza(): Promise<{ racha: number; record: number } | null> {
  const r = await this.llamar('POST', 'rpc/racha_pieza', {});
  const x = r?.ok ? (await r.json() as { racha?: unknown; record?: unknown }[])[0] : null;
  return x && esCuenta(x.racha) && esCuenta(x.record) ? { racha: x.racha, record: x.record } : null;
 }

 /** Se ha perdido la racha. `detenido`: porque te han cogido; si te ha matado un coche, no cuenta como detención. */
 async perdida(detenido: boolean): Promise<void> { await this.llamar('POST', 'rpc/racha_perdida', { detenido }); }

 /** Los mejores y, si no está entre ellos, uno mismo; vacío si no se ha podido leer. */
 async marcador(): Promise<Puesto[]> {
  const r = await this.llamar('POST', 'rpc/marcador', {});
  const filas = r?.ok ? await r.json() : [];
  return (Array.isArray(filas) ? filas : []).flatMap((x: Partial<Record<keyof Puesto, unknown>>) =>
   esCuenta(x.puesto) && typeof x.apodo === 'string' && APODO.test(x.apodo) && esCuenta(x.record) ? [{ puesto: x.puesto, apodo: x.apodo, record: x.record, yo: x.yo === true }] : []);
 }

 private llamar(method: string, ruta: string, cuerpo?: unknown) { return llamar(this.b, method, ruta, cuerpo); }
}
