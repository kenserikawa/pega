// La pared donde se pega un póster: cada lado de la planta de un edificio es un tramo plano de fachada.
// El póster se guarda relativo a su tramo (edificio, lado, distancia desde el principio y altura).
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { distanciaASegmento } from '../../datos/lib/plano.ts';
import { abierto, areaConSigno } from './geometria.ts';
import { edificiosCerca, type Mundo } from './mundo.ts';

export const LADO = 0.6;          // póster de 60 × 60 cm
export const MARGEN = 0.05;       // hasta la esquina del tramo
export const ABAJO = 0.5;         // el póster entero entre 0,5 y 2,5 m del suelo
export const ARRIBA = 2.5;
export const ALCANCE = 4;         // en horizontal, desde donde se está
export const SEPARACION = 0.035;  // por fuera de los trazos de la fachada, que van a 3 cm
export const CAPA = 0.002;        // cada póster solapado, un poco más fuera
const TOQUE = 0.05;               // el toque cae a 5 cm o menos de la recta de la pared
const MISMA_CARA = 0.99;          // y la cara tocada mira hacia donde mira el tramo

export type Tramo = { edificio: string; indice: number; a: Punto; b: Punto; normal: Punto; largo: number; altura: number };
export type Sitio = { tramo: Tramo; s: number; y: number };

/** Un tramo por lado de la planta; la normal hacia fuera, como en geometriaEdificios. Los lados de largo 0 se saltan sin descontar el índice. */
export function tramos(e: Edificio): Tramo[] {
 const anillo = abierto(e.planta);
 if (anillo.length < 3) return [];
 const sg = areaConSigno(anillo) >= 0 ? 1 : -1;
 const r: Tramo[] = [];
 for (let i = 0; i < anillo.length; i++) {
  const a = anillo[i], b = anillo[(i + 1) % anillo.length];
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
  if (!l) continue;
  // + 0 convierte el -0 en 0.
  r.push({ edificio: e.id, indice: i, a, b, normal: [(sg * dz) / l + 0, (-sg * dx) / l + 0], largo: l, altura: e.altura });
 }
 return r;
}

/** Corre el centro hasta que el póster quepa entero en el tramo y entre ABAJO y ARRIBA; null si el tramo es demasiado estrecho. */
export function colocar(t: Tramo, s: number, y: number): { s: number; y: number } | null {
 if (t.largo < LADO + 2 * MARGEN) return null;
 const sMin = LADO / 2 + MARGEN, sMax = t.largo - sMin;
 const yMin = ABAJO + LADO / 2, yMax = ARRIBA - LADO / 2;
 return { s: Math.min(sMax, Math.max(sMin, s)), y: Math.min(yMax, Math.max(yMin, y)) };
}

/** Qué pared se ha tocado y dónde queda el póster; 'lejos' a más de ALCANCE; 'no-cabe' si el tramo es estrecho; null si no es una pared. */
export function sitioTocado(m: Mundo, desde: Punto, punto: [number, number, number], normal: Punto): Sitio | 'lejos' | 'no-cabe' | null {
 const p: Punto = [punto[0], punto[2]];
 let mejor: Tramo | null = null, dMejor = TOQUE;
 for (const e of edificiosCerca(m, p))
  for (const t of tramos(e)) {
   if (t.normal[0] * normal[0] + t.normal[1] * normal[1] <= MISMA_CARA) continue;
   const d = distanciaASegmento(p, t.a, t.b);
   if (d <= dMejor) { dMejor = d; mejor = t; }
  }
 if (!mejor) return null;
 if (Math.hypot(desde[0] - p[0], desde[1] - p[1]) > ALCANCE) return 'lejos';
 const ux = (mejor.b[0] - mejor.a[0]) / mejor.largo, uz = (mejor.b[1] - mejor.a[1]) / mejor.largo;
 const c = colocar(mejor, (p[0] - mejor.a[0]) * ux + (p[1] - mejor.a[1]) * uz, punto[1]);
 return c ? { tramo: mejor, ...c } : 'no-cabe';
}

export function tramoDe(edificios: Map<string, Edificio>, edificio: string, indice: number): Tramo | null {
 const e = edificios.get(edificio);
 return (e && tramos(e).find(t => t.indice === indice)) || null;
}

/** El centro del póster en la escena, a `fuera` metros de la pared. */
export function enMundo(t: Tramo, s: number, y: number, fuera: number): { centro: [number, number, number]; normal: Punto } {
 const ux = (t.b[0] - t.a[0]) / t.largo, uz = (t.b[1] - t.a[1]) / t.largo;
 return {
  centro: [t.a[0] + ux * s + t.normal[0] * fuera, y, t.a[1] + uz * s + t.normal[1] * fuera],
  normal: t.normal,
 };
}
