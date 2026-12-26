import proj4 from 'proj4';
import type { Punto, Rumbo, Utm } from './tipos.ts';

const UTM30 = '+proj=utm +zone=30 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs';
const EPS = 1e-6;

/** Redondea a 1 decimal y convierte −0 en 0 (para que el JSON y las comparaciones sean estables). */
export const r1 = (v: number): number => Math.round(v * 10) / 10 || 0;

export function lonLatAUtm(lon: number, lat: number): Utm {
 const [e, n] = proj4('EPSG:4326', UTM30, [lon, lat]);
 return [e, n];
}

export function aLocal(u: Utm, origen: Utm): Punto {
 return [r1(u[0] - origen[0]), r1(-(u[1] - origen[1]))];
}

/** Punto dentro de polígono (par-impar). Sirve con el polígono cerrado o sin cerrar. */
export function dentro(p: Punto, poligono: Punto[]): boolean {
 let d = false;
 for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
  const [xi, zi] = poligono[i], [xj, zj] = poligono[j];
  if ((zi > p[1]) !== (zj > p[1]) && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) d = !d;
 }
 return d;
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

const igual = (a: Punto, b: Punto) => Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS;

/**
 * Une tramos desordenados (alguno puede venir invertido) en un anillo cerrado.
 * Resultado canónico: empieza en el punto menor (x, luego z) y con área con signo positiva en (x, z).
 */
export function anillo(tramos: Punto[][]): Punto[] {
 const pendientes = tramos.filter(t => t.length > 1).map(t => t.slice());
 if (!pendientes.length) throw new Error('El límite del barrio no cierra');
 const r = pendientes.shift()!;
 while (pendientes.length) {
  const fin = r[r.length - 1];
  const i = pendientes.findIndex(t => igual(t[0], fin) || igual(t[t.length - 1], fin));
  if (i < 0) throw new Error('El límite del barrio no cierra');
  const t = pendientes.splice(i, 1)[0];
  if (!igual(t[0], fin)) t.reverse();
  r.push(...t.slice(1));
 }
 if (!igual(r[0], r[r.length - 1]) || r.length < 4) throw new Error('El límite del barrio no cierra');
 r.pop();
 let k = 0;
 for (let i = 1; i < r.length; i++) if (r[i][0] < r[k][0] || (r[i][0] === r[k][0] && r[i][1] < r[k][1])) k = i;
 let a = r.slice(k).concat(r.slice(0, k));
 let area = 0;
 for (let i = 0; i < a.length; i++) { const [x0, z0] = a[i], [x1, z1] = a[(i + 1) % a.length]; area += x0 * z1 - x1 * z0; }
 if (area < 0) a = [a[0], ...a.slice(1).reverse()];
 return [...a, a[0]];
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
