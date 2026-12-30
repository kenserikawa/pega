// El velocímetro de las bicis de BiciMAD y de los patinetes: qué número sale y qué segmentos se encienden. Cuentas puras; lo dibuja Velocimetro.tsx.
import type { Punto } from '../../datos/lib/tipos.ts';

/** La velocidad `v` (m/s), en km/h y sin decimales. */
export const kmh = (v: Punto): number => Math.round(Math.hypot(v[0], v[1]) * 3.6);

/** a: arriba; b y c: a la derecha, arriba y abajo; d: abajo; e y f: a la izquierda, abajo y arriba; g: en medio. */
export const SEGMENTOS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const;
const CIFRAS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];

/** Los segmentos encendidos de las dos cifras de `n`; la primera, apagada si es un cero. */
export function cifras(n: number): [string, string] {
 const x = Math.max(0, Math.min(99, n)), d = Math.floor(x / 10);
 return [d ? CIFRAS[d] : '', CIFRAS[x % 10]];
}
