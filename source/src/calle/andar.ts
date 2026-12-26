import type { Punto } from '../../datos/lib/tipos.ts';
import { type Mundo, mover } from './mundo.ts';

// Velocidades a pie de calle. Más deprisa que una persona real: el barrio se recorre explorando, no paseando.
export const ANDAR = 4, CORRER = 10;  // m/s; CORRER con Mayúsculas
export const IR_SEGUNDOS = 2;         // al tocar el suelo se llega en unos 2 s, esté cerca o lejos

/** Velocidad del viaje hasta un punto tocado a `distancia` metros: llega en IR_SEGUNDOS, nunca más despacio que andando. */
export function velocidadIr(distancia: number): number {
 return Math.max(ANDAR, distancia / IR_SEGUNDOS);
}

/**
 * Un fotograma del viaje hasta `destino` a `velocidad` m/s. `sigue` es false al llegar o al chocar:
 * si una pared o el borde del barrio frenan el paso (avanza menos del 90 % de lo previsto), el viaje se para
 * en vez de resbalar a lo largo del obstáculo, que a estas velocidades llevaría lejos de lo tocado.
 */
export function pasoIr(m: Mundo, desde: Punto, destino: Punto, velocidad: number, dt: number): { p: Punto; sigue: boolean } {
 const dx = destino[0] - desde[0], dz = destino[1] - desde[1], l = Math.hypot(dx, dz);
 if (l < 0.05) return { p: desde, sigue: false };
 const s = Math.min(l, velocidad * dt);
 const p = mover(m, desde, [(dx / l) * s, (dz / l) * s]);
 const choca = Math.hypot(p[0] - desde[0], p[1] - desde[1]) < 0.9 * s;
 return { p, sigue: !choca && l - s >= 0.05 };
}
