// Subirse y bajarse de una bici o un patinete: se arrima andando, la endereza y pasa la pierna; al bajar, al revés y la deja en su pata. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { type Clase, esPatinete, PATA, PUESTA } from './bici.ts';

export const FUERA = 0.42;            // m del centro a donde se tienen los pies al lado de ella
const ARRIMARSE = 4;                  // m/s
const SUBE = { bici: 0.7, patinete: 0.45 }, BAJA = { bici: 0.5, patinete: 0.35 };
const corto = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const suave = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
const entre = (a: Punto, b: Punto, k: number): Punto => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** `lado`: 1, a la izquierda de la bici; -1, a la derecha. `anda`: segundos que tarda en arrimarse. `de`, `junto` y `centro`: dónde está, dónde se pone y dónde va sentado. */
export type Montar = { cual: number; clase: Clase; baja: boolean; lado: 1 | -1; t: number; anda: number; dura: number; de: Punto; junto: Punto; centro: Punto; rumbo: [number, number]; bici: { rumbo: [number, number]; ladeo: number } };
/** `k`: de 0 (de pie, al lado) a 1 (encima). `velocidad`: a la que anda al arrimarse. */
export type EnMontar = { p: Punto; rumbo: number; k: number; velocidad: number; bici: { rumbo: number; ladeo: number; giro: number }; acaba: boolean };

const ladoDe = (centro: Punto, junto: Punto, rumbo: number): 1 | -1 => ((junto[0] - centro[0]) * Math.cos(rumbo) - (junto[1] - centro[1]) * Math.sin(rumbo) < 0 ? -1 : 1);
const tipo = (c: Clase) => (esPatinete(c) ? 'patinete' : 'bici');

/** `rumbo`: a dónde mira quien se sube; `hacia`: a dónde quedará mirando la bici. */
export function subida(x: { cual: number; clase: Clase; de: Punto; rumbo: number; centro: Punto; junto: Punto; bici: { rumbo: number; ladeo: number }; hacia: number }): Montar {
 const d = Math.hypot(x.junto[0] - x.de[0], x.junto[1] - x.de[1]);
 return { cual: x.cual, clase: x.clase, baja: false, lado: ladoDe(x.centro, x.junto, x.hacia), t: 0, anda: Math.max(0.15, d / ARRIMARSE), dura: SUBE[tipo(x.clase)], de: x.de, junto: x.junto, centro: x.centro,
  rumbo: [x.rumbo, x.rumbo + corto(x.hacia - x.rumbo)], bici: { rumbo: [x.bici.rumbo, x.bici.rumbo + corto(x.hacia - x.bici.rumbo)], ladeo: x.bici.ladeo } };
}
export function bajada(x: { cual: number; clase: Clase; centro: Punto; junto: Punto; rumbo: number }): Montar {
 return { cual: x.cual, clase: x.clase, baja: true, lado: ladoDe(x.centro, x.junto, x.rumbo), t: 0, anda: 0, dura: BAJA[tipo(x.clase)], de: x.junto, junto: x.junto, centro: x.centro, rumbo: [x.rumbo, x.rumbo], bici: { rumbo: [x.rumbo, x.rumbo], ladeo: -PATA } };
}

export function avanzarMontar(x: Montar, dt: number): EnMontar {
 x.t = Math.min(x.anda + x.dura, x.t + dt);
 const va = x.anda ? Math.min(1, x.t / x.anda) : 1, u = Math.max(0, Math.min(1, (x.t - x.anda) / x.dura)), k = x.baja ? 1 - u : u, s = suave(va);
 // El cuerpo se pasa al centro a mitad del movimiento, con el pie de apoyo aún en el suelo.
 const p = va < 1 ? entre(x.de, x.junto, va) : entre(x.junto, x.centro, encima(k)), derecha = x.baja ? suave(k * 2) : s;
 return {
  p, k, velocidad: va < 1 ? Math.hypot(x.junto[0] - x.de[0], x.junto[1] - x.de[1]) / x.anda : 0, acaba: x.t >= x.anda + x.dura - 1e-9,
  rumbo: x.rumbo[0] + (x.rumbo[1] - x.rumbo[0]) * s,
  bici: { rumbo: x.bici.rumbo[0] + (x.bici.rumbo[1] - x.bici.rumbo[0]) * s, ladeo: x.bici.ladeo * (1 - derecha), giro: PUESTA * (1 - derecha) },
 };
}
/** Lo que se ha pasado el cuerpo al centro, de 0 a 1. */
export const encima = (k: number): number => suave((k - 0.25) / 0.5);
