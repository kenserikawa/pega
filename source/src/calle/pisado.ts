// Una pieza a medias en la calle compartida, entre lo que pintan los demás: qué se ve de ella y si tiene otra encima. Cuentas puras.
import { type Pieza, medidas, type Trazo } from './graffiti.ts';
import { pieDe, type Tramo } from './pared.ts';

/** Una pieza empezada: la suya, las que se han abierto encima de lo que otro puso (`capas`) y los ids, recortados, de los trazos propios (`mios`). */
export type Empezada = { id: string; capas?: string[]; mios?: string[] };
/** `ajeno`: tapa, pero no cuenta. */
export type TrazoVisto = Trazo & { ajeno?: true };
/** `visto`: todo lo que hay desde que se empezó, en orden y en los milímetros de la pieza. `mio`: solo lo propio. `tapada`: hay algo de otra pieza por encima de todo lo suyo. */
export type Vista = { visto: TrazoVisto[]; mio: Trazo[]; tapada: boolean };

/** Con cuántas letras de un id se reconoce un trazo propio: enteros, 400 no cabrían con el boceto. */
const LETRAS = 10;
export const recortado = (id: string): string => id.slice(0, LETRAS);
export const suyas = (x: Empezada): string[] => [x.id, ...x.capas ?? []];

/** Dónde está el centro de algo en su pared, en metros, mirándola de frente: a la derecha y hacia arriba. `s` crece hacia un lado o hacia el otro según la planta, y en cuesta el pie sube. */
export function deFrente(t: Tramo, s: number, y: number): [number, number] {
 const derecha = (t.b[0] - t.a[0]) * t.normal[1] - (t.b[1] - t.a[1]) * t.normal[0];
 return [derecha < 0 ? -s : s, pieDe(t, s) + y];
}

/** `piezas`: en el orden en que se ven, la de encima al final. `donde`: como `deFrente`. null si no está ninguna de las suyas. */
export function loQueSeVe(x: Empezada, piezas: Pieza[], donde: (p: Pieza) => [number, number] = p => [p.s, p.y]): Vista | null {
 const ids = new Set(suyas(x)), mios = new Set(x.mios), desde = piezas.findIndex(p => ids.has(p.id));
 if (desde < 0) return null;
 const base = piezas[desde], { ancho, alto } = medidas(base), [x0, y0] = donde(base), v: Vista = { visto: [], mio: [], tapada: false };
 for (const p of piezas.slice(desde)) {
  if (p.edificio !== base.edificio || p.tramo !== base.tramo) continue;
  const m = medidas(p), propia = ids.has(p.id), [px, py] = donde(p), dx = Math.round((px - x0) * 1000), dy = Math.round((py - y0) * 1000);
  if (Math.abs(dx) >= (ancho + m.ancho) * 500 || Math.abs(dy) >= (alto + m.alto) * 500) continue;
  let toca = false;
  for (const t of p.trazos) {
   const puntos = dx || dy ? t.puntos.map((c, i) => c + (i % 2 ? dy : dx)) : t.puntos;
   if (!propia && !cae(puntos, ancho * 500 + t.grosor / 2, alto * 500 + t.grosor / 2)) continue;
   toca = true;
   if (propia && mios.has(recortado(t.id ?? ''))) { v.visto.push(t); v.mio.push(t); } else v.visto.push({ ...t, puntos, ajeno: true });
  }
  if (propia) v.tapada = false; else if (toca) v.tapada = true;
 }
 return v;
}

/** Si el trazo pasa por la pieza (o por muy cerca): las cajas se tocan. */
function cae(puntos: number[], x: number, y: number): boolean {
 let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
 for (let i = 0; i < puntos.length; i += 2) { x0 = Math.min(x0, puntos[i]); x1 = Math.max(x1, puntos[i]); y0 = Math.min(y0, puntos[i + 1]); y1 = Math.max(y1, puntos[i + 1]); }
 return x0 < x && x1 > -x && y0 < y && y1 > -y;
}

/** Lo mismo mientras no cambie lo que se ve: para no medir otra vez lo ya medido. */
export const huella = (v: Vista): string => v.visto.map(t => (t.ajeno ? '-' : '') + t.id).join();
