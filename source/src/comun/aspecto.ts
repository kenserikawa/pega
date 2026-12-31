// Lo que lleva puesto el muñeco. Solo cambia el dibujo: ni choca, ni tapa, ni da ventaja. Lo comparten la web y el servidor; qué hay
// está en comun/skins.ts y cómo se dibuja cada cosa, en calle/atuendo.ts. El 0 de cada parte es «nada».
import { type Parte, PARTES, SKINS } from './skins.ts';

export { type Parte, PARTES };
/** El número de cada parte en su lista. */
export type Aspecto = Record<Parte, number>;

export const SIN_ASPECTO: Aspecto = Object.freeze(Object.fromEntries(PARTES.map(p => [p, 0])) as Aspecto);
const DIGITOS = '0123456789abcdefghijklmnopqrstuvwxyz';
/** Las partes que había cuando el aspecto eran tres letras: lo guardado así se sigue leyendo. */
const DE_ANTES = 3;

/**
 * Vacío si no lleva nada: es lo que se guarda y lo que viaja. Una letra por parte; si de las partes nuevas no lleva nada, solo las tres
 * de antes, como se escribía: lo ya guardado no cambia, y quien aún tenga la web anterior lo sigue entendiendo.
 */
export function escribirAspecto(a: Aspecto): string {
 const texto = PARTES.map(p => DIGITOS[a[p]] ?? '0').join('');
 return /^0+$/.test(texto) ? '' : /^0+$/.test(texto.slice(DE_ANTES)) ? texto.slice(0, DE_ANTES) : texto;
}

/** null si no se entiende o si lleva algo que no existe; vacío, nada puesto. Con tres letras (lo de antes), son las tres primeras partes y del resto, nada. */
export function leerAspecto(x: unknown): Aspecto | null {
 if (x === '') return { ...SIN_ASPECTO };
 if (typeof x !== 'string' || (x.length !== PARTES.length && x.length !== DE_ANTES)) return null;
 const a = { ...SIN_ASPECTO };
 for (const [i, p] of PARTES.entries()) {
  if (i >= x.length) break;
  const n = DIGITOS.indexOf(x[i]);
  if (n < 0 || n > SKINS[p].length) return null;
  a[p] = n;
 }
 return a;
}

/** Lo mismo, pero ya como texto bueno: vacío si no vale. */
export const aspectoLimpio = (x: unknown): string => { const a = leerAspecto(x); return a ? escribirAspecto(a) : ''; };
