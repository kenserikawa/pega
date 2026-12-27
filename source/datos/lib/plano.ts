// Geometría plana en metros locales (x este, z sur). Sin proyección: la usa también la web.
import type { Poligono, Punto, Rumbo } from './tipos.ts';

/** Cuánto queda la calzada por debajo de la acera (m). La acera está en y = 0. */
export const BORDILLO = 0.14;

/** Redondea a 1 decimal y convierte −0 en 0 (para que el JSON y las comparaciones sean estables). */
export const r1 = (v: number): number => Math.round(v * 10) / 10 || 0;

/** Punto dentro de polígono (par-impar). Sirve con el polígono cerrado o sin cerrar. */
export function dentro(p: Punto, poligono: Punto[]): boolean {
 let d = false;
 for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
  const [xi, zi] = poligono[i], [xj, zj] = poligono[j];
  if ((zi > p[1]) !== (zj > p[1]) && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) d = !d;
 }
 return d;
}

/** Dentro del contorno y fuera de los huecos (par-impar sobre todos los anillos). */
export function dentroDePoligono(p: Punto, poligono: Poligono): boolean {
 return poligono.reduce((d, r) => (dentro(p, r) ? !d : d), false);
}

export function caja(poligono: Punto[], margen: number): [min: Punto, max: Punto] {
 let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
 for (const [x, z] of poligono) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
 return [[x0 - margen, z0 - margen], [x1 + margen, z1 + margen]];
}

export function distanciaASegmento(p: Punto, a: Punto, b: Punto): number {
 const dx = b[0] - a[0], dz = b[1] - a[1];
 const l2 = dx * dx + dz * dz;
 const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)) : 0;
 return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dz));
}

/** Douglas-Peucker que conserva el primer y el último punto. */
export function simplificar(linea: Punto[], tolerancia: number): Punto[] {
 if (linea.length < 3) return linea.slice();
 const quedar = new Array<boolean>(linea.length).fill(false);
 quedar[0] = quedar[linea.length - 1] = true;
 const pila: [number, number][] = [[0, linea.length - 1]];
 while (pila.length) {
  const [i, j] = pila.pop()!;
  let max = -1, k = -1;
  for (let m = i + 1; m < j; m++) {
   const d = distanciaASegmento(linea[m], linea[i], linea[j]);
   if (d > max) { max = d; k = m; }
  }
  if (k >= 0 && max > tolerancia) { quedar[k] = true; pila.push([i, k], [k, j]); }
 }
 return linea.filter((_, i) => quedar[i]);
}

/** Rumbo de la dirección (dx, dz), normalizado a (−π, π]; −0 pasa a 0 y −π a π. */
export function angulo(dx: number, dz: number): Rumbo {
 const a = Math.atan2(dx, dz);
 if (a <= -Math.PI) return Math.PI;
 return a === 0 ? 0 : a;
}

export function mismoAngulo(a: Rumbo, b: Rumbo): boolean {
 const d = a - b;
 return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 1e-9;
}

const enCaja = (p: Punto, [min, max]: [Punto, Punto]) => p[0] >= min[0] && p[0] <= max[0] && p[1] >= min[1] && p[1] <= max[1];

/** Liang-Barsky: el tramo [t0, t1] del segmento a→b que queda dentro de la caja, o null. */
function recorteSegmento(a: Punto, b: Punto, [min, max]: [Punto, Punto]): [number, number] | null {
 const d: Punto = [b[0] - a[0], b[1] - a[1]];
 let t0 = 0, t1 = 1;
 for (const [p, q] of [[-d[0], a[0] - min[0]], [d[0], max[0] - a[0]], [-d[1], a[1] - min[1]], [d[1], max[1] - a[1]]]) {
  if (p === 0) { if (q < 0) return null; continue; }
  const t = q / p;
  if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; }
  else { if (t < t0) return null; if (t < t1) t1 = t; }
 }
 return [t0, t1];
}

/** Los trozos de la polilínea que quedan dentro de la caja; los cortes con el borde se redondean a 1 decimal. */
export function recortarPolilinea(linea: Punto[], caja: [Punto, Punto]): Punto[][] {
 if (linea.length === 1) return enCaja(linea[0], caja) ? [[linea[0]]] : [];
 const trozos: Punto[][] = [];
 let actual: Punto[] = [];
 const en = (a: Punto, b: Punto, t: number): Punto => (t <= 0 ? a : t >= 1 ? b : [r1(a[0] + (b[0] - a[0]) * t), r1(a[1] + (b[1] - a[1]) * t)]);
 for (let i = 0; i + 1 < linea.length; i++) {
  const a = linea[i], b = linea[i + 1];
  const r = recorteSegmento(a, b, caja);
  if (!r) continue;
  if (!actual.length || r[0] > 0) { if (actual.length > 1) trozos.push(actual); actual = [en(a, b, r[0])]; }
  actual.push(en(a, b, r[1]));
  if (r[1] < 1) { trozos.push(actual); actual = []; }
 }
 if (actual.length > 1) trozos.push(actual);
 return trozos.filter(t => t.length > 1);
}
