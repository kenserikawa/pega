// El relieve del terreno: del modelo digital (rejilla ASC) a los vértices de las caras que se guardan en la zona.
import { caja, dentro, distanciaASegmento } from './plano.ts';
import type { Edificio, Punto, Relieve, Utm } from './tipos.ts';

const PASO = 10;        // m entre puntos guardados: los vértices de las caras de terreno.ts (CARA), así no se pierde nada al dibujar
const MARGEN = 90;      // lo que cubre el suelo alrededor del límite
const DENTRO = 0.002;   // lo que cuenta una celda bajo un edificio frente a una de la calle
const RADIO = 6;        // m: un hoyo más estrecho que esto no es la calle
const HOYO = { hondo: 0.5, area: 500 }; // m y m²: más pequeño que esto, un hoyo cerrado es una escalera o una rampa, no la calle
const SUAVE = 0.05;     // peso de las segundas diferencias: lo justo para que el ruido no quiebre las caras
const PISABLE = 40;     // m fuera del límite hasta donde se cuida la altura (se puede andar hasta 25 m, y una cara mide 10)
const FINO = 5, BASTO = 20; // cm a los que se redondea, dentro y fuera de ahí: menos que el error de la fuente, y el fichero pesa bastante menos

/** Rejilla de alturas (m) por filas, de norte a sur. (`e0`, `n0`) es la esquina inferior izquierda. */
export type Rejilla = { columnas: number; filas: number; e0: number; n0: number; celda: number; alturas: number[] };

/** Lee la rejilla ASC, venga sola o dentro de la respuesta multipart del servicio. */
export function leerAsc(texto: string): Rejilla {
 const campo = (n: string) => {
  const v = new RegExp(`^${n}\\s+(-?[\\d.]+)\\s*$`, 'mi').exec(texto)?.[1];
  if (v === undefined) throw new Error(`La rejilla del terreno no trae ${n}.`);
  return Number(v);
 };
 const columnas = campo('ncols'), filas = campo('nrows'), e0 = campo('xllcorner'), n0 = campo('yllcorner'), celda = campo('cellsize');
 const lineas = texto.split(/\r?\n/), i0 = lineas.findIndex(l => /^cellsize/i.test(l)) + 1;
 const esNodata = /^nodata_value/i.test(lineas[i0]);
 const alturas = lineas.slice(i0 + (esNodata ? 1 : 0), i0 + (esNodata ? 1 : 0) + filas).flatMap(l => l.trim().split(/\s+/).map(Number));
 if (alturas.length !== columnas * filas || !alturas.every(h => h > 0 && h < 4000)) throw new Error('La rejilla del terreno está incompleta o tiene alturas imposibles.');
 return { columnas, filas, e0, n0, celda, alturas };
}

/**
 * Lo que cuenta cada celda de la rejilla: 1 en la calle y DENTRO donde hay un edificio. Bajo los edificios la fuente no tiene
 * medidas (une con triángulos lo que hay alrededor) y sus escalones no deben llegar a la calle.
 */
function pesosDe(r: Rejilla, origen: Utm, edificios: Pick<Edificio, 'planta'>[]): Float64Array {
 const w = new Float64Array(r.columnas * r.filas).fill(1);
 for (const { planta } of edificios) {
  const [[ax, az], [bx, bz]] = caja(planta, 0), col = (x: number) => (origen[0] + x - r.e0) / r.celda - 0.5, fil = (z: number) => r.filas - 0.5 - (origen[1] - z - r.n0) / r.celda;
  for (let j = Math.max(0, Math.ceil(fil(az))); j <= Math.min(r.filas - 1, Math.floor(fil(bz))); j++)
   for (let i = Math.max(0, Math.ceil(col(ax))); i <= Math.min(r.columnas - 1, Math.floor(col(bx))); i++)
    if (dentro([r.e0 + (i + 0.5) * r.celda - origen[0], origen[1] - r.n0 - (r.filas - 0.5 - j) * r.celda], planta)) w[j * r.columnas + i] = DENTRO;
 }
 return w;
}

/**
 * Rellena los hoyos cerrados y pequeños (bocas de metro, rampas de garaje): donde el agua no saldría. Se inunda desde los bordes
 * de la rejilla, siempre por el punto más bajo; cada celda queda, como poco, a la altura por la que se llegó a ella.
 */
function sinHoyos(r: Rejilla): Rejilla {
 const { columnas: c, filas: f, alturas } = r, cm = (k: number) => Math.round(alturas[k] * 100);
 const min = alturas.reduce((m, h) => Math.min(m, h), Infinity), cubos: number[][] = [], nivel = new Float64Array(c * f).fill(-1);
 const llegar = (k: number, desde: number) => { nivel[k] = Math.max(desde, cm(k)); (cubos[nivel[k] - Math.round(min * 100)] ??= []).push(k); };
 const vecinas = (k: number) => [k % c ? k - 1 : -1, (k + 1) % c ? k + 1 : -1, k - c, k + c].filter(q => q >= 0 && q < c * f);
 for (let k = 0; k < c * f; k++) if (k < c || k >= c * (f - 1) || k % c === 0 || (k + 1) % c === 0) llegar(k, 0);
 for (let n = 0; n < cubos.length; n++) for (let k; (k = cubos[n]?.pop()) !== undefined;) for (const q of vecinas(k)) if (nivel[q] < 0) llegar(q, nivel[k]);
 const h = alturas.slice(), visto = new Set<number>();
 for (let k = 0; k < h.length; k++) {
  if (visto.has(k) || nivel[k] <= cm(k)) continue;
  const hoyo = [k];
  let hondo = 0;
  visto.add(k);
  for (let i = 0; i < hoyo.length; i++) {
   hondo = Math.max(hondo, nivel[hoyo[i]] - cm(hoyo[i]));
   for (const q of vecinas(hoyo[i])) if (!visto.has(q) && nivel[q] > cm(q)) { visto.add(q); hoyo.push(q); }
  }
  if (hondo >= HOYO.hondo * 100 && hoyo.length * r.celda ** 2 <= HOYO.area) for (const q of hoyo) h[q] = nivel[q] / 100;
 }
 return { ...r, alturas: h };
}

/** Quita los puntos sueltos mal medidos: la mediana de las celdas de calle a RADIO m o menos. */
function sinPicos(r: Rejilla, w: Float64Array): Float64Array {
 const k = Math.floor(RADIO / r.celda), h = Float64Array.from(r.alturas), cerca: number[] = [];
 for (let j = k; j < r.filas - k; j++) for (let i = k; i < r.columnas - k; i++) {
  const c = j * r.columnas + i;
  if (w[c] !== 1) continue;
  cerca.length = 0;
  for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) {
   const q = c + b * r.columnas + a;
   // Por parejas opuestas: así una cuesta que acaba en una fachada no se desvía hacia el lado que sí se ve.
   if ((a * a + b * b) * r.celda ** 2 <= RADIO ** 2 && w[q] === 1 && w[2 * c - q] === 1) cerca.push(r.alturas[q]);
  }
  cerca.sort((x, y) => x - y);
  h[c] = (cerca[(cerca.length - 1) >> 1] + cerca[cerca.length >> 1]) / 2;
 }
 return h;
}

/**
 * Las alturas de los vértices de las caras que mejor se ajustan (mínimos cuadrados) a la rejilla. Con las calles más estrechas
 * que una cara, casi todos los vértices caen bajo un edificio: tomar la altura en el vértice metería en la calle la de la manzana.
 */
export function calcularRelieve(fuente: Rejilla, origen: Utm, limite: Punto[], edificios: Pick<Edificio, 'planta'>[] = []): Relieve {
 const [[ax, az], [bx, bz]] = caja(limite, MARGEN);
 const x0 = Math.floor(ax / PASO) * PASO, z0 = Math.floor(az / PASO) * PASO;
 const columnas = Math.ceil((bx - x0) / PASO) + 1, filas = Math.ceil((bz - z0) / PASO) + 1, n = columnas * filas;
 const e0 = origen[0] + x0, n1 = origen[1] - z0; // la esquina noroeste
 if (e0 < fuente.e0 || n1 > fuente.n0 + fuente.filas * fuente.celda || e0 + (columnas - 1) * PASO > fuente.e0 + fuente.columnas * fuente.celda || n1 - (filas - 1) * PASO < fuente.n0) throw new Error('La rejilla del terreno no cubre toda la zona.');
 const r = sinHoyos(fuente), w = pesosDe(r, origen, edificios), alturas = sinPicos(r, w);
 // Cada celda pide que la cara que la cubre pase por su altura: tres vértices con sus pesos, los mismos que usa cota() en terreno.ts.
 const v: number[] = [], p: number[] = [], pide: number[] = [], cuenta: number[] = [];
 for (let j = 0; j < r.filas; j++) for (let i = 0; i < r.columnas; i++) {
  const a = (r.e0 + (i + 0.5) * r.celda - e0) / PASO, b = (n1 - r.n0 - (r.filas - 0.5 - j) * r.celda) / PASO, ci = Math.floor(a), cj = Math.floor(b);
  if (ci < 0 || cj < 0 || ci >= columnas - 1 || cj >= filas - 1) continue;
  const da = a - ci, db = b - cj, k = cj * columnas + ci, c = j * r.columnas + i;
  if (da >= db) { v.push(k, k + 1, k + columnas + 1); p.push(1 - da, da - db, db); } else { v.push(k, k + columnas, k + columnas + 1); p.push(1 - db, db - da, da); }
  pide.push(alturas[c]); cuenta.push(w[c]);
 }
 const nivel = Math.round(pide.reduce((s, h) => s + h, 0) / pide.length), peso = SUAVE * (PASO / r.celda) ** 2;
 // La matriz del ajuste por un vector: las celdas y, para que las caras sigan la curva, las segundas diferencias a lo ancho y a lo largo.
 const por = (h: Float64Array) => {
  const s = new Float64Array(n);
  for (let c = 0, q = 0; c < cuenta.length; c++, q += 3) {
   const t = cuenta[c] * (p[q] * h[v[q]] + p[q + 1] * h[v[q + 1]] + p[q + 2] * h[v[q + 2]]);
   s[v[q]] += t * p[q]; s[v[q + 1]] += t * p[q + 1]; s[v[q + 2]] += t * p[q + 2];
  }
  const curva = (k: number, d: number) => { const t = peso * (h[k - d] - 2 * h[k] + h[k + d]); s[k - d] += t; s[k] -= 2 * t; s[k + d] += t; };
  for (let j = 0; j < filas; j++) for (let i = 0; i < columnas; i++) {
   const k = j * columnas + i;
   if (i && i < columnas - 1) curva(k, 1);
   if (j && j < filas - 1) curva(k, columnas);
  }
  return s;
 };
 // Gradiente conjugado, hasta que ninguna corrección se note en los centímetros que se guardan.
 const h = new Float64Array(n), resto = new Float64Array(n);
 for (let c = 0, q = 0; c < cuenta.length; c++, q += 3) for (let k = 0; k < 3; k++) resto[v[q + k]] += cuenta[c] * p[q + k] * (pide[c] - nivel);
 let d = resto.slice(), rr = resto.reduce((s, x) => s + x * x, 0);
 for (const fin = rr * 1e-16; rr > fin;) {
  const ad = por(d), al = rr / ad.reduce((s, x, k) => s + x * d[k], 0);
  for (let k = 0; k < n; k++) { h[k] += al * d[k]; resto[k] -= al * ad[k]; }
  const nuevo = resto.reduce((s, x) => s + x * x, 0);
  d = d.map((x, k) => resto[k] + (nuevo / rr) * x);
  rr = nuevo;
 }
 const cerca = (q: Punto) => dentro(q, limite) || limite.some((a, i) => distanciaASegmento(q, a, limite[(i + 1) % limite.length]) <= PISABLE);
 const cotas = Array.from(h, (x, k) => { const a = cerca([x0 + (k % columnas) * PASO, z0 + Math.floor(k / columnas) * PASO]) ? FINO : BASTO; return Math.round((x * 100) / a) * a || 0; });
 return { x0, z0, paso: PASO, columnas, nivel, cotas };
}
