// La policía que persigue a un jugador, tal como viaja con su recorrido: el coche o las motos y cada policía, con sus muestras.
// Sin DOM ni Three.js.
import { type Con, escribirMuestras, leerMuestras, type Tramo } from './recorrido.ts';

/** `aviso`: viene. `vuelta`: lo dejan y se van. */
export const FASES = ['aviso', 'persecucion', 'detenido', 'vuelta'] as const;
export type Fase = typeof FASES[number];
/** Lo que hace un policía. `tirado`: inconsciente en el suelo; `levanta`: poniéndose en pie. */
export const HACE = ['corre', 'porra', 'golpea', 'aturdido', 'tirado', 'trepa', 'moto', 'levanta'] as const;
export type Hace = typeof HACE[number];
/** Ni corre, ni ve, ni coge a nadie. */
export const fueraDeSi = (h: Hace): boolean => h === 'aturdido' || h === 'tirado' || h === 'levanta';
/** Un vehículo, con sus policías dentro (o encima) o vacío. */
export const OCUPA = ['con', 'sin'] as const;
export type Ocupa = typeof OCUPA[number];

/** `id`: de un policía, su número al azar; de un vehículo, 0 o, la segunda moto, 1. */
export type Pista<N extends string> = { id: number; muestras: Con<N>[] };
export type Vehiculo = Pista<Ocupa> & { clase: 'coche' | 'moto' };
/** Con las dos listas vacías: ya no queda nadie. */
export type Policia = { fase: Fase; secreta: boolean; polis: Pista<Hace>[]; vehiculos: Vehiculo[] };
/** `f`: la fase; `s`: si es secreta; `p`: los policías; `v`: de cada vehículo, su id, su clase (0, coche; 1, moto) y su tramo. */
export type PoliciaViaja = { f: number; s: 0 | 1; p: [number, Tramo][]; v: [number, 0 | 1, Tramo][] };

/** Los policías que caben, y los vehículos. */
export const MAX_POLIS = 2;

/** Los números al azar que dicen quién es cada cual. */
export const esNumero = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 2 ** 32;

export const escribirPolicia = (p: Policia): PoliciaViaja => ({
 f: FASES.indexOf(p.fase), s: p.secreta ? 1 : 0,
 p: p.polis.map(x => [x.id, escribirMuestras(x.muestras, HACE)]),
 v: p.vehiculos.map(x => [x.id, x.clase === 'moto' ? 1 : 0, escribirMuestras(x.muestras, OCUPA)]),
});

/** null si algo no cuadra. */
export function leerPolicia(x: unknown): Policia | null {
 if (typeof x !== 'object' || !x) return null;
 const { f, s, p, v } = x as Record<string, unknown>;
 if (!Number.isInteger(f) || !((f as number) in FASES) || (s !== 0 && s !== 1) || !Array.isArray(p) || !Array.isArray(v) || p.length > MAX_POLIS || v.length > MAX_POLIS) return null;
 const polis: Pista<Hace>[] = [], vehiculos: Vehiculo[] = [];
 for (const y of p) {
  const muestras = Array.isArray(y) ? leerMuestras(y[1], HACE) : null;
  if (!muestras || !esNumero(y[0]) || polis.some(o => o.id === y[0])) return null;
  polis.push({ id: y[0], muestras });
 }
 for (const y of v) {
  const muestras = Array.isArray(y) ? leerMuestras(y[2], OCUPA) : null;
  if (!muestras || (y[0] !== 0 && y[0] !== 1) || (y[1] !== 0 && y[1] !== 1) || vehiculos.some(o => o.id === y[0])) return null;
  vehiculos.push({ id: y[0], clase: y[1] ? 'moto' : 'coche', muestras });
 }
 return { fase: FASES[f as number], secreta: s === 1, polis, vehiculos };
}
