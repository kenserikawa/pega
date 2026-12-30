// Trepar una reja: por dónde se pasa y dónde está el cuerpo en cada momento. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { alturaSuelo, cruzaValla, libre, type Mundo, pegadoAPoste, RADIO_POSTE, vallasCerca } from './mundo.ts';

/** De un lado al otro de una reja. `desde`: donde estaba al empezar; `de`, pegado a ella; `t`: segundos que lleva. */
export type Trepada = { desde: Punto; de: Punto; a: Punto; rumbo: number; t: number };

export const PEGADO = 0.45;                  // m de la reja al cuerpo, a cada lado: algo más que el radio con que choca
export const LADOS = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9]; // m a lo largo, por si justo enfrente hay una pared o un poste
export const DE_FRENTE = Math.cos((60 * Math.PI) / 180);
const SUBE = 1.75;                    // m que suben los pies; encogido, libran los 2 de la reja

export const suave = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
const cabe = (m: Mundo, p: Punto) => libre(m, p) && !pegadoAPoste(m, p, RADIO_POSTE);

/** La reja que se tiene delante y a mano, si se puede pasar al otro lado; la más cercana. */
export function vallaDelante(m: Mundo, p: Punto, rumbo: number): Trepada | null {
 let mejor: Trepada | null = null, cerca = AJUSTES.sigilo.alcance;
 for (const { a, b } of vallasCerca(m, p)) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: Punto = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const t = Math.max(0, Math.min(l, (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1])), d = Math.hypot(a[0] + u[0] * t - p[0], a[1] + u[1] * t - p[1]);
  if (d > cerca) continue;
  // `n`: hacia el otro lado.
  const s = Math.sign(-u[1] * (p[0] - a[0]) + u[0] * (p[1] - a[1])) || 1, n: Punto = [u[1] * s, -u[0] * s];
  if (Math.sin(rumbo) * n[0] + Math.cos(rumbo) * n[1] < DE_FRENTE) continue;
  for (const x of LADOS) {
   const k = t + x, en = (f: number): Punto => [a[0] + u[0] * k + n[0] * f, a[1] + u[1] * k + n[1] * f];
   if (k < 0 || k > l || !cabe(m, en(-PEGADO)) || !cabe(m, en(PEGADO)) || cruzaValla(m, p, en(-PEGADO))) continue;
   mejor = { desde: [p[0], p[1]], de: en(-PEGADO), a: en(PEGADO), rumbo: Math.atan2(n[0], n[1]), t: 0 };
   cerca = d;
   break;
  }
 }
 return mejor;
}

/** De 0 a 1, cuánto lleva. */
export const avance = (x: Trepada): number => Math.min(1, x.t / AJUSTES.sigilo.trepar);

/** Avanza `dt` y dice dónde están los pies: se arrima, sube, pasa por encima y se deja caer. */
export function pasoTrepar(m: Mundo, x: Trepada, dt: number): { p: Punto; y: number; acaba: boolean } {
 x.t += dt;
 const k = avance(x);
 if (k >= 1 - 1e-9) return { p: x.a, y: alturaSuelo(m, x.a), acaba: true };
 const arrima = suave(k / 0.14), pasa = suave((k - 0.46) / 0.26), entre = (a: Punto, b: Punto, t: number): Punto => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
 const y0 = alturaSuelo(m, x.de), y1 = alturaSuelo(m, x.a), c = Math.max(0, Math.min(1, (k - 0.64) / 0.26));
 return { p: entre(entre(x.desde, x.de, arrima), x.a, pasa), y: y0 + (y1 - y0) * pasa + (m.sube ?? SUBE) * suave((k - 0.1) / 0.42) * (1 - c * c), acaba: false };
}
