// El recorrido de un jugador, tal como viaja: seis enteros por muestra. Lo comprueban igual el servidor y los navegadores.
// Sin DOM ni Three.js.
import { EMOTES } from '../calle/emotes.ts';

export const GESTOS = ['pie', 'agachado', 'aire', 'trepa', 'pinta', 'pega', 'bici', 'suelo', 'banana', 'pina', 'escalera', 'colgado', ...EMOTES] as const; // banana y pina, los patinetes; detrás, los ocho de la rueda. Los nuevos, siempre al final
export type Gesto = typeof GESTOS[number];
/** `t`: ms del reloj de quien la manda. En metros y radianes. El gesto dura hasta la muestra siguiente. */
export type Muestra = { t: number; x: number; y: number; z: number; rumbo: number; gesto: Gesto };
/** Por muestra: ms, tres veces cm, milirradianes y el número del gesto. */
export type Tramo = number[];

export const POR_MUESTRA = 6, MAX_MUESTRAS = 120;
const MAX_CM = 1_000_000, MAX_RUMBO = 3142;

/** Una muestra de cualquier cosa que se mueve, con lo que hace. */
export type Con<N extends string> = { t: number; x: number; y: number; z: number; rumbo: number; gesto: N };

export function escribirMuestras<N extends string>(m: readonly Con<N>[], nombres: readonly N[]): Tramo {
 const cm = (x: number) => Math.round(x * 100);
 // + 0: sin él, -0 no sería igual al volver de JSON
 return m.flatMap(q => [Math.round(q.t), cm(q.x), cm(q.y), cm(q.z), Math.round(Math.atan2(Math.sin(q.rumbo), Math.cos(q.rumbo)) * 1000), nombres.indexOf(q.gesto)].map(x => x + 0));
}

/** null si algo no cuadra: un recorrido vale entero o no vale. */
export function leerMuestras<N extends string>(x: unknown, nombres: readonly N[]): Con<N>[] | null {
 if (!Array.isArray(x) || !x.length || x.length % POR_MUESTRA || x.length > MAX_MUESTRAS * POR_MUESTRA || !x.every(Number.isSafeInteger)) return null;
 const r: Con<N>[] = [];
 for (let i = 0; i < x.length; i += POR_MUESTRA) {
  const [t, a, b, c, rumbo, g] = x.slice(i, i + POR_MUESTRA) as number[];
  if (t < 0 || (r.length && t <= r[r.length - 1].t) || [a, b, c].some(v => Math.abs(v) > MAX_CM) || Math.abs(rumbo) > MAX_RUMBO || !(g in nombres)) return null;
  r.push({ t, x: a / 100, y: b / 100, z: c / 100, rumbo: rumbo / 1000, gesto: nombres[g] });
 }
 return r;
}

export const escribirRuta = (m: readonly Muestra[]): Tramo => escribirMuestras(m, GESTOS);
export const leerRuta = (x: unknown): Muestra[] | null => leerMuestras(x, GESTOS);
