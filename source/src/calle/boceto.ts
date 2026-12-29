// Cuánto se parece lo pintado a su boceto: los dos se pasan a una rejilla de cuadraditos y se compara el color que se ve en cada uno.
// Da igual el orden, la boquilla y la dirección del relleno, y un color equivocado se arregla pintando encima. Cuentas puras.
import { AJUSTES } from './ajustes.ts';
import type { Trazo } from './graffiti.ts';
import { metrosDePieza } from './obra.ts';

const { celda: CELDA, columnas: W, filas: H, margen: MARGEN } = AJUSTES.boceto;
/** `celdas`, por filas de arriba abajo: 0, sin pintar; k, del color `colores[k - 1]`. */
export type Rejilla = { colores: string[]; celdas: Uint8Array };
/** `valor`, de 0 a 1. `cubierto` y `total`: cuadraditos del boceto. `fuera`: los pintados donde no toca. */
export type Acierto = { valor: number; cubierto: number; fuera: number[]; total: number };

/** El centro de un cuadradito, en mm desde el de la hoja: x a la derecha, y hacia arriba. */
export const centroDeCelda = (i: number): [number, number] => [((i % W) - (W - 1) / 2) * CELDA, ((H - 1) / 2 - Math.floor(i / W)) * CELDA];

/** Las motas y los chorretones no cuentan: solo por donde pasa la boquilla. `ajeno`: lo ha pintado otro, y solo tapa. */
export function rejillaDe(trazos: (Trazo & { ajeno?: true })[]): Rejilla {
 const colores: string[] = [], celdas = new Uint8Array(W * H);
 for (const { color, grosor, puntos, ajeno } of trazos) {
  let k = ajeno ? 0 : colores.indexOf(color) + 1;
  if (!k && !ajeno) { if (colores.length === 255) continue; k = colores.push(color); }
  const r = Math.max(grosor, CELDA) / 2, r2 = r * r;
  for (let i = 0; i + 1 < puntos.length; i += 2) {
   if (i + 3 >= puntos.length && i) break; // el último punto ya es el final de un tramo
   const x0 = puntos[i], y0 = puntos[i + 1], dx = (puntos[i + 2] ?? x0) - x0, dy = (puntos[i + 3] ?? y0) - y0, l2 = dx * dx + dy * dy;
   const col = (x: number) => x / CELDA + (W - 1) / 2, fila = (y: number) => (H - 1) / 2 - y / CELDA;
   const f0 = Math.max(0, Math.ceil(fila(Math.max(y0, y0 + dy) + r))), f1 = Math.min(H - 1, Math.floor(fila(Math.min(y0, y0 + dy) - r)));
   for (let f = f0; f <= f1; f++) {
    const y = ((H - 1) / 2 - f) * CELDA - y0;
    // de cada fila, solo el trozo del tramo que le queda a mano: en diagonal ahorra casi todo
    const a = dy ? Math.max(0, Math.min(1, (y - r) / dy)) : 0, b = dy ? Math.max(0, Math.min(1, (y + r) / dy)) : 1, xa = x0 + dx * a, xb = x0 + dx * b;
    const c1 = Math.min(W - 1, Math.floor(col(Math.max(xa, xb) + r)));
    for (let c = Math.max(0, Math.ceil(col(Math.min(xa, xb) - r))); c <= c1; c++) {
     const x = (c - (W - 1) / 2) * CELDA - x0, u = l2 ? Math.max(0, Math.min(1, (x * dx + y * dy) / l2)) : 0;
     if ((x - dx * u) ** 2 + (y - dy * u) ** 2 <= r2) celdas[f * W + c] = k;
    }
   }
  }
 }
 return { colores, celdas };
}

/** Si en `r` hay algo que `vale` a MARGEN cuadraditos o menos del `i`. */
function cerca({ celdas }: Rejilla, i: number, vale: (v: number) => boolean): boolean {
 const c = i % W, f = Math.floor(i / W);
 for (let y = Math.max(0, f - MARGEN); y <= Math.min(H - 1, f + MARGEN); y++)
  for (let x = Math.max(0, c - MARGEN); x <= Math.min(W - 1, c + MARGEN); x++) if (vale(celdas[y * W + x])) return true;
 return false;
}

/** `mio`: lo pintado sin lo que otros le han puesto encima. Con ello se mide lo que se sale: tapar lo que sobra no puede subir el acierto. */
export function acierto(boceto: Rejilla, pintado: Rejilla, mio: Rejilla = pintado): Acierto {
 const { perdon, resta } = AJUSTES.boceto, fuera: number[] = [];
 // el número que tiene en la otra rejilla cada color; -1, ninguno
 const pasa = (de: Rejilla, a: Rejilla) => [0, ...de.colores.map(c => a.colores.indexOf(c) + 1 || -1)];
 const enPintado = pasa(boceto, pintado), enBoceto = pasa(mio, boceto);
 let total = 0, cubierto = 0, libres = 0, manchados = 0;
 for (let i = 0; i < W * H; i++) {
  const b = boceto.celdas[i], p = mio.celdas[i];
  if (b) { total++; if (cerca(pintado, i, v => v === enPintado[b])) cubierto++; }
  else if (!cerca(boceto, i, v => v > 0)) { libres++; if (cerca(mio, i, v => v > 0)) manchados++; }
  if (p && !cerca(boceto, i, v => v === enBoceto[p])) fuera.push(i);
 }
 if (!total) return { valor: 0, cubierto, fuera, total };
 // La segunda resta, la parte del hueco manchada, es para los bocetos grandes: sin ella bastaría rellenar la pared. Se mide con el mismo margen
 // que lo cubierto: si no, un zigzag de líneas sueltas cubriría mucho y mancharía poco.
 const quita = resta * Math.max(0, fuera.length / total - perdon, libres ? manchados / libres : 0);
 return { valor: Math.max(0, Math.min(1, cubierto / total - quita)), cubierto, fuera, total };
}

export const terminada = (a: Acierto): boolean => a.valor >= AJUSTES.boceto.termina;

/** Lo que le falta (o le sobra) a una hoja para poder pintarla; null, nada. */
export function faltaEnHoja(trazos: Trazo[]): 'vacia' | 'corta' | 'pequena' | 'larga' | null {
 const { metros, ocupa, trazos: tope, bytes } = AJUSTES.boceto;
 if (!trazos.length) return 'vacia';
 if (trazos.length > tope || JSON.stringify(trazos).length > bytes) return 'larga';
 if (metrosDePieza({ trazos }) < metros) return 'corta';
 return rejillaDe(trazos).celdas.reduce((n, v) => n + (v ? 1 : 0), 0) < ocupa * W * H ? 'pequena' : null;
}
