// La pared donde se pega un póster: cada lado de la planta de un edificio es un tramo plano de fachada.
// El póster se guarda relativo a su tramo (edificio, lado, distancia desde el principio y altura).
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { dentro, distanciaASegmento } from '../../datos/lib/plano.ts';
import { AJUSTES } from './ajustes.ts';
import { abierto, areaConSigno } from './formas.ts';
import { esTapa } from './huecos.ts';
import { cruzaValla, edificiosAlrededor, edificiosCerca, type Mundo, type Pared3, tejado } from './mundo.ts';
import type { Rayo } from './superficies.ts';
import { conTam, type ConTam, ladoPoster, type Tam } from './tamano.ts';
import { LLANO, type Terreno } from './terreno.ts';

export const LADO = 0.6;          // el póster mediano, de 60 × 60 cm (los otros, en tamano.ts)
export const MARGEN = 0.05;       // hasta la esquina del tramo
export const ABAJO = 0.5;         // el póster entero entre 0,5 y 2,5 m del suelo
export const ARRIBA = 2.5;
export const ALCANCE = 4;         // en horizontal, desde donde se está
export const SEPARACION = 0.06;   // por fuera de los trazos de la fachada: a 3 cm y de 4,5 cm de grueso, de lado llegan a 5,25 cm
export const CAPA = 0.002;        // cada póster solapado, un poco más fuera
const TOQUE = 0.05;               // el toque cae a 5 cm o menos de la recta de la pared
const MISMA_CARA = 0.99;          // y la cara tocada mira hacia donde mira el tramo
// Delante de la pared se mira a 1 cm (la pared tapada) y donde va el papel, con sus capas de solape (el catastro tiene
// partes finas separadas de la pared por una rendija: a 1 cm no hay nada y a 6 cm sí).
const FONDOS = [0.01, SEPARACION, SEPARACION + 0.02];
const PASO_VISTA = 0.02;          // se mira cada 2 cm a lo largo del tramo (el margen de 5 cm cubre el error)

export type Tramo = { edificio: string; indice: number; a: Punto; b: Punto; normal: Punto; largo: number; altura: number;
 /** Con relieve: la acera al pie de la pared no está a 0. */
 terreno?: Terreno;
 /** Y el tejado, en la escena: se cuenta desde lo más alto que pisa el edificio, no desde cada punto de la acera. */
 techo?: number };
/** `s`, a lo largo del tramo; `y`, sobre la acera en ese punto. */
export type Sitio = { tramo: Tramo; s: number; y: number } & Partial<Medidas> & ConTam;
/** Lo que mide la zona donde se pinta, en metros. */
export type Medidas = { ancho: number; alto: number };

/**
 * Un tramo por lado de la planta; la normal hacia fuera, como en geometriaEdificios. Los lados de largo 0 se saltan sin descontar el índice.
 * La tapa de un patio no tiene fachada: ni se pega, ni se pinta, ni se cuelga nadie de ella (para apoyarle una escalera de mano, `lados`).
 */
export const tramos = (e: Edificio, terreno: Terreno = LLANO): Tramo[] => (esTapa(e.id) ? [] : lados(e, terreno));

/** Los lados de cualquier planta, también la de una tapa. */
export function lados(e: Edificio, terreno: Terreno = LLANO): Tramo[] {
 const anillo = abierto(e.planta), { terreno: suyo = terreno, caras = anillo.length } = e as Pared3;
 if (anillo.length < 3) return [];
 const sg = areaConSigno(anillo) >= 0 ? 1 : -1;
 const r: Tramo[] = [];
 for (let i = 0; i < Math.min(caras, anillo.length); i++) {
  const a = anillo[i], b = anillo[(i + 1) % anillo.length];
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
  if (!l) continue;
  // + 0 convierte el -0 en 0.
  r.push({ edificio: e.id, indice: i, a, b, normal: [(sg * dz) / l + 0, (-sg * dx) / l + 0], largo: l, altura: e.altura, ...(!suyo.llano && { terreno: suyo, techo: suyo.base(e) + e.altura }) });
 }
 return r;
}

/**
 * Entre qué alturas va el centro. El pequeño se queda en las del mediano: con menos, una pestaña con la versión anterior daría por
 * roto todo lo guardado, no solo ese póster.
 */
export function alturasPoster(lado: number): [min: number, max: number] {
 const medio = Math.max(lado, LADO) / 2;
 return [ABAJO + medio, ARRIBA - medio];
}

const tramosDe = new WeakMap<Terreno, WeakMap<Edificio, Tramo[]>>();
/** Los de siempre de ese edificio, sin volver a hacerlos. */
export function susTramos(e: Edificio, terreno: Terreno): Tramo[] {
 let suyos = tramosDe.get(terreno);
 if (!suyos) tramosDe.set(terreno, suyos = new WeakMap());
 let r = suyos.get(e);
 if (!r) suyos.set(e, r = tramos(e, terreno));
 return r;
}

/** Corre el centro hasta que el póster quepa entero en el tramo y entre ABAJO y ARRIBA; null si el tramo es demasiado estrecho. */
export function colocar(t: Tramo, s: number, y: number, lado = LADO): { s: number; y: number } | null {
 if (t.largo < lado + 2 * MARGEN) return null;
 const sMin = lado / 2 + MARGEN, sMax = t.largo - sMin, [yMin, yMax] = alturasPoster(lado);
 return { s: Math.min(sMax, Math.max(sMin, s)), y: Math.min(yMax, Math.max(yMin, y)) };
}

/**
 * Lo que queda a la vista del tramo alrededor de s, como mucho `hasta` metros a cada lado: en el catastro muchas paredes
 * quedan tapadas en parte por un edificio vecino que sale por delante. null si en s ya está tapada. Con `y`, desde esa altura: lo que no llega a ella no tapa.
 */
export function aLaVista(m: Mundo, t: Tramo, s: number, hasta: number, y?: number): [number, number] | null {
 const ux = (t.b[0] - t.a[0]) / t.largo, uz = (t.b[1] - t.a[1]) / t.largo;
 const tapado = (d: number) => FONDOS.some(f => {
  const p: Punto = [t.a[0] + ux * d + t.normal[0] * f, t.a[1] + uz * d + t.normal[1] * f];
  return edificiosCerca(m, p).some(e => (y === undefined || tejado(m, e) > y) && dentro(p, e.planta));
 });
 if (tapado(s)) return null;
 let izq = s, der = s;
 while (izq > 0 && s - izq < hasta) { const d = Math.max(0, izq - PASO_VISTA); if (tapado(d)) break; izq = d; }
 while (der < t.largo && der - s < hasta) { const d = Math.min(t.largo, der + PASO_VISTA); if (tapado(d)) break; der = d; }
 return [izq, der];
}

/** De dónde a dónde ocupan la fachada las escaleras de incendios de ese tramo. */
export const franjasDe = (m: Mundo, t: Tramo): [number, number][] =>
 (m.escaleras ?? []).filter(e => e.tramo.edificio === t.edificio && e.tramo.indice === t.indice).map(e => { const medio = AJUSTES.vertical.anchoEscalera[e.tipo] / 2; return [e.s - medio, e.s + medio]; });
/** Como aLaVista, pero sin el trozo de las escaleras: lo que queda a un lado. Justo delante de una, el lado con más sitio. */
export function aLaVistaSinEscaleras(m: Mundo, t: Tramo, s: number, hasta: number, y?: number): [number, number] | null {
 const franjas = franjasDe(m, t), vista = aLaVista(m, t, s, hasta + Math.max(0, ...franjas.map(([a, b]) => b - a)), y);
 if (vista) for (const [izq, der] of franjas) {
  const alla = s > izq && s < der ? vista[1] - der > izq - vista[0] : izq < s;
  if (alla) vista[0] = Math.max(vista[0], der); else vista[1] = Math.min(vista[1], izq);
 }
 return vista;
}

/** Dónde da un rayo: a cuántos metros, el punto y hacia dónde mira la cara. */
export type Golpe = { distancia: number; punto: [number, number, number]; normal: Punto };
const PAREDES_CERCA = 12; // m: lo que alcanza a haber entre la cámara y un sitio a ALCANCE del muñeco

/**
 * La primera pared que da al rayo, solo entre los edificios de alrededor de `desde`: lo mismo que lanzarlo contra la ciudad
 * entera, pero tan barato que se puede hacer en cada fotograma. Una pared por debajo de la acera es que antes estaba el suelo.
 */
export function paredEnRayo(m: Mundo, desde: Punto, { origen: o, dir: d }: Rayo, vale: (edificio: string) => boolean = () => true): Golpe | null {
 let mejor: Golpe | null = null;
 for (const e of edificiosAlrededor(m, desde, PAREDES_CERCA)) if (vale(e.id))
  for (const { a, b, normal, altura } of tramos(e)) {
   const baja = d[0] * normal[0] + d[2] * normal[1];
   if (baja >= 0) continue; // de espaldas o de canto
   const t = ((a[0] - o[0]) * normal[0] + (a[1] - o[2]) * normal[1]) / baja;
   if (t <= 0 || (mejor && t >= mejor.distancia)) continue;
   const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t, dx = b[0] - a[0], dz = b[1] - a[1];
   const k = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz);
   if (k < 0 || k > 1 || y > altura + ((e as Pared3).terreno ?? m.terreno).cota(x, z)) continue;
   mejor = { distancia: t, punto: [x, y, z], normal };
  }
 return mejor;
}

/** Qué pared se ha tocado y dónde queda el póster; 'lejos' a más de ALCANCE; 'no-cabe' si la pared es estrecha; 'tapada' si otro edificio no deja sitio; null si no es una pared. */
export function sitioTocado(m: Mundo, desde: Punto, punto: [number, number, number], normal: Punto, tam?: Tam): Sitio | 'lejos' | 'no-cabe' | 'tapada' | 'reja' | null {
 const p: Punto = [punto[0], punto[2]], lado = ladoPoster({ tam });
 let mejor: Tramo | null = null, dMejor = TOQUE;
 for (const e of edificiosCerca(m, p))
  for (const t of tramos(e, m.terreno)) {
   if (t.normal[0] * normal[0] + t.normal[1] * normal[1] <= MISMA_CARA) continue;
   const d = distanciaASegmento(p, t.a, t.b);
   if (d <= dMejor) { dMejor = d; mejor = t; }
  }
 if (!mejor) return null;
 if (Math.hypot(desde[0] - p[0], desde[1] - p[1]) > ALCANCE) return 'lejos';
 if (cruzaValla(m, desde, [p[0] + mejor.normal[0] * 0.02, p[1] + mejor.normal[1] * 0.02])) return 'reja';
 const ux = (mejor.b[0] - mejor.a[0]) / mejor.largo, uz = (mejor.b[1] - mejor.a[1]) / mejor.largo;
 const s = Math.min(mejor.largo, Math.max(0, (p[0] - mejor.a[0]) * ux + (p[1] - mejor.a[1]) * uz));
 if (mejor.largo < lado + 2 * MARGEN) return 'no-cabe';
 // Se corre hasta quedar entero en lo que se ve de la pared (con el mismo margen que en las esquinas del tramo).
 const vista = aLaVistaSinEscaleras(m, mejor, s, lado + 2 * MARGEN), hueco = lado / 2 + MARGEN;
 if (!vista || vista[1] - vista[0] < 2 * hueco - 1e-9) return 'tapada';
 const c = colocar(mejor, Math.min(vista[1] - hueco, Math.max(vista[0] + hueco, s)), punto[1] - (mejor.terreno ?? m.terreno).cota(p[0], p[1]), lado);
 return c ? { tramo: mejor, ...c, ...conTam(tam) } : 'no-cabe';
}

export function tramoDe(edificios: Map<string, Edificio>, edificio: string, indice: number, terreno: Terreno = LLANO): Tramo | null {
 const e = edificios.get(edificio);
 return (e && tramos(e, terreno).find(t => t.indice === indice)) || null;
}

/** La altura de la acera al pie de la pared, a `s` m del principio del tramo. */
export const pieDe = (t: Tramo, s: number): number =>
 t.terreno ? t.terreno.cota(t.a[0] + ((t.b[0] - t.a[0]) / t.largo) * s, t.a[1] + ((t.b[1] - t.a[1]) / t.largo) * s) : 0;

/** Lo que hay de la acera al tejado a `s` m del principio del tramo: en cuesta, algo más que `altura` donde la acera baja. */
export const altoDePared = (t: Tramo, s: number): number => (t.techo === undefined ? t.altura : t.techo - pieDe(t, s));

/** El centro del póster en la escena, a `fuera` metros de la pared. */
export function enMundo(t: Tramo, s: number, y: number, fuera: number): { centro: [number, number, number]; normal: Punto } {
 const ux = (t.b[0] - t.a[0]) / t.largo, uz = (t.b[1] - t.a[1]) / t.largo;
 return {
  centro: [t.a[0] + ux * s + t.normal[0] * fuera, pieDe(t, s) + y, t.a[1] + uz * s + t.normal[1] * fuera],
  normal: t.normal,
 };
}
