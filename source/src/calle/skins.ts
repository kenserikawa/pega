// Cómo se ganan las skins: jugando, y con lo que ya está guardado (las piezas que han contado, la mejor racha y las obras cerradas). No se
// apunta ni se manda nada: si el récord sube, sube el escalón. Cuentas puras; las usan la vista y el armario, y se prueban solas.
import { aspectoLimpio } from '../comun/aspecto.ts';
import { type Parte, PARTES, type Rareza, SKINS, skinDe } from '../comun/skins.ts';
import { AJUSTES } from './ajustes.ts';
import { textos } from './idioma.ts';

const { skins: ESCALONES } = AJUSTES;
/** Lo hecho: las piezas que han contado, la mejor racha y las obras cerradas. */
export type Logros = { piezas: number; racha: number; obras: number };
export const SIN_LOGROS: Logros = Object.freeze({ piezas: 0, racha: 0, obras: 0 });
/** Lo comprado (`parte:n`). Hoy no se vende nada: es la puerta para el día que haya tienda. */
export const SIN_COMPRAR: readonly string[] = Object.freeze([]);

const cuenta = (x: unknown): number => (Number.isInteger(x) && (x as number) > 0 ? (x as number) : 0);
/** `record`: el local; `cuenta`: el de la cuenta, si hay. Vale el mayor. Lo que no sea un número, cero. */
export const logros = (x: { piezas?: unknown; record?: unknown; cuenta?: unknown; obras?: unknown }): Logros =>
 ({ piezas: cuenta(x.piezas), racha: Math.max(cuenta(x.record), cuenta(x.cuenta)), obras: cuenta(x.obras) });

/** Con la racha tal como esté guardada (rota o sin leer no da nada), el récord de la cuenta y las obras cerradas. */
export function logrosDe(racha: unknown, recordDeCuenta: unknown, obras: unknown): Logros {
 const r = (racha && typeof racha === 'object' ? racha : {}) as { record?: unknown; contadas?: unknown };
 return logros({ piezas: Array.isArray(r.contadas) ? r.contadas.length : 0, record: r.record, cuenta: recordDeCuenta, obras });
}

export const ganada = (rareza: Rareza, l: Logros): boolean => l[ESCALONES[rareza].de] >= ESCALONES[rareza].hace;
/** Si se puede poner la cosa `n` de una parte: «nada», siempre. */
export function tiene(parte: Parte, n: number, l: Logros, comprados: readonly string[] = SIN_COMPRAR): boolean {
 const s = skinDe(parte, n);
 return n === 0 || (!!s && (ganada(s.rareza, l) || comprados.includes(`${parte}:${n}`)));
}

/** Lo que falta para una rareza, como se lee en el armario: «Racha 4 de 10». */
export function falta(rareza: Rareza, l: Logros): string {
 const { de, hace } = ESCALONES[rareza];
 const { logro, falta } = textos().ropa;
 return falta(logro[de], Math.min(l[de], hace), hace);
}

/** Cómo se llama la cosa `n` de una parte. */
export const nombreSkin = (parte: Parte, n: number): string => (textos().ropa.skins[parte] as readonly string[])[n - 1];
/** Los nombres de lo que se gana al pasar de `antes` a `despues`, de menos a más raro. */
export function estrenos(antes: Logros, despues: Logros): string[] {
 const nuevas = (Object.keys(ESCALONES) as Rareza[]).filter(r => !ganada(r, antes) && ganada(r, despues));
 return nuevas.flatMap(r => PARTES.flatMap(p => SKINS[p].flatMap((s, i) => (s.rareza === r ? [nombreSkin(p, i + 1)] : []))));
}
/** El aviso de lo recién ganado; null si no hay nada. */
export function avisoEstreno(nombres: string[]): string | null {
 if (!nombres.length) return null;
 const [a, b, ...mas] = [...new Set(nombres)], { ropa: R } = textos();
 return !b ? R.estreno(a) : !mas.length ? R.estrenoDos(a, b) : R.estrenoMas(a, b, mas.length);
}

/** Lo puesto en este navegador (estrato.v2:<ruta>:puesto); vacío si no hay nada o no se entiende. */
export function leerPuesto(a: Pick<Storage, 'getItem'> | null, clave: string): string {
 try { return aspectoLimpio(a?.getItem(clave) ?? ''); } catch { return ''; }
}
/** false si no se ha podido guardar: sigue puesto hasta recargar. */
export function guardarPuesto(a: Pick<Storage, 'setItem'> | null, clave: string, texto: string): boolean {
 try { if (!a) return false; a.setItem(clave, aspectoLimpio(texto)); return true; } catch { return false; }
}
