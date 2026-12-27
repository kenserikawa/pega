// El relieve del terreno: del modelo digital del IGN (rejilla ASC de 5 m) a los puntos que se guardan en la zona.
import { caja } from './plano.ts';
import type { Punto, Relieve, Utm } from './tipos.ts';

const PASO = 20;        // m entre puntos guardados
const SIGMA = 20;       // el IGN sirve metros enteros: sin suavizar, una cuesta sería una escalera
const MARGEN = 90;      // lo que cubre el suelo alrededor del límite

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

/** Altura suavizada en un punto UTM: media con pesos gaussianos hasta 3 sigmas. */
function suavizada(r: Rejilla, [e, n]: Utm): number {
 const c = (e - r.e0) / r.celda - 0.5, f = r.filas - 0.5 - (n - r.n0) / r.celda, k = Math.ceil((3 * SIGMA) / r.celda);
 let suma = 0, pesos = 0;
 for (let j = Math.floor(f) - k; j <= Math.ceil(f) + k; j++)
  for (let i = Math.floor(c) - k; i <= Math.ceil(c) + k; i++) {
   if (i < 0 || j < 0 || i >= r.columnas || j >= r.filas) throw new Error('La rejilla del terreno no cubre toda la zona.');
   const p = Math.exp((-((i - c) ** 2 + (j - f) ** 2) * r.celda ** 2) / (2 * SIGMA ** 2));
   suma += p * r.alturas[j * r.columnas + i];
   pesos += p;
  }
 return suma / pesos;
}

export function calcularRelieve(r: Rejilla, origen: Utm, limite: Punto[]): Relieve {
 const [[ax, az], [bx, bz]] = caja(limite, MARGEN);
 const x0 = Math.floor(ax / PASO) * PASO, z0 = Math.floor(az / PASO) * PASO;
 const columnas = Math.ceil((bx - x0) / PASO) + 1, filas = Math.ceil((bz - z0) / PASO) + 1;
 const h: number[] = [];
 for (let j = 0; j < filas; j++) for (let i = 0; i < columnas; i++) h.push(suavizada(r, [origen[0] + x0 + i * PASO, origen[1] - z0 - j * PASO]));
 const nivel = Math.round(h.reduce((a, b) => a + b, 0) / h.length);
 return { x0, z0, paso: PASO, columnas, nivel, cotas: h.map(v => Math.round((v - nivel) * 100) || 0) };
}
