// Los recintos que cierran las vallas: qué suelo queda detrás de ellas. Se calcula una vez, al generar (datos/recintos.ts).
import { distanciaASegmento } from './plano.ts';
import type { Punto } from './tipos.ts';

export type Valla = [Punto, Punto];
/**
 * Un sitio al que solo se entra saltando una valla, en casillas de CASILLA m: la primera fila es `z0` y cada fila lleva pares [hueco, largo] desde `x0`.
 * `salidas`: por cada valla que lo cierra, un sitio al otro lado.
 */
export type Recinto = { x0: number; z0: number; filas: number[][]; salidas: Punto[]; m2: number };

export const CASILLA = 0.5; // m
const MINIMO = 20;           // m² desde los que cuenta como recinto

const lado = (a: Punto, b: Punto, p: Punto) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
/** ¿Se cortan los segmentos a–b y c–d? */
export const cruzan = (a: Punto, b: Punto, c: Punto, d: Punto): boolean => lado(a, b, c) * lado(a, b, d) <= 0 && lado(c, d, a) * lado(c, d, b) <= 0
 && Math.max(a[0], b[0]) >= Math.min(c[0], d[0]) && Math.max(c[0], d[0]) >= Math.min(a[0], b[0]) && Math.max(a[1], b[1]) >= Math.min(c[1], d[1]) && Math.max(c[1], d[1]) >= Math.min(a[1], b[1]);

/** En qué recinto está p; null si en ninguno. */
export function recintoDe(rs: Recinto[], p: Punto): number | null {
 const i = Math.round(p[0] / CASILLA), j = Math.round(p[1] / CASILLA);
 for (let k = 0; k < rs.length; k++) {
  const { x0, z0, filas } = rs[k], fila = filas[j - z0];
  if (!fila) continue;
  for (let x = x0, n = 0; n < fila.length && x <= i; n += 2) { x += fila[n]; if (i >= x && i < x + fila[n + 1]) return k; x += fila[n + 1]; }
 }
 return null;
}

const N = 1 << 14, clave = (i: number, j: number) => (i + N / 2) * N + j + N / 2;
const casilla = (k: number): [number, number] => [Math.floor(k / N) - N / 2, (k % N) - N / 2];
const centro = (k: number): Punto => { const [i, j] = casilla(k); return [i * CASILLA, j * CASILLA]; };
const VECINAS = [N, -N, 1, -1], ALREDEDOR = [...VECINAS, N + 1, N - 1, 1 - N, -N - 1];

/** Lo que solo se alcanza desde `desde` (la calle) cruzando una valla, por zonas, de mayor a menor. */
export function calcularRecintos(vallas: Valla[], pisable: (p: Punto) => boolean, desde: Punto): Recinto[] {
 const cerca = new Map<number, Valla[]>(), libres = new Map<number, boolean>(), junto: { k: number; v: Valla }[] = [];
 for (const v of vallas) {
  const [[ax, az], [bx, bz]] = v, c = (x: number) => x / CASILLA;
  for (let i = Math.floor(c(Math.min(ax, bx))) - 3; i <= Math.ceil(c(Math.max(ax, bx))) + 3; i++)
   for (let j = Math.floor(c(Math.min(az, bz))) - 3; j <= Math.ceil(c(Math.max(az, bz))) + 3; j++) {
    const k = clave(i, j);
    if (distanciaASegmento(centro(k), v[0], v[1]) > 3 * CASILLA) continue;
    const l = cerca.get(k);
    if (l) l.push(v); else cerca.set(k, [v]);
    junto.push({ k, v });
   }
 }
 const libre = (k: number) => { let l = libres.get(k); if (l === undefined) libres.set(k, l = pisable(centro(k))); return l; };
 const pasa = (a: number, b: number) => !cerca.get(a)?.some(v => cruzan(centro(a), centro(b), v[0], v[1]));
 const rellenar = (k0: number) => {
  const r = new Set([k0]);
  for (const k of r) for (const d of VECINAS) if (!r.has(k + d) && libre(k + d) && pasa(k, k + d)) r.add(k + d);
  return r;
 };
 const fuera = rellenar(clave(Math.round(desde[0] / CASILLA), Math.round(desde[1] / CASILLA)));
 const zonas: Set<number>[] = [];
 for (const { k } of junto) if (libre(k) && !fuera.has(k) && !zonas.some(z => z.has(k))) zonas.push(rellenar(k));
 return zonas.filter(z => z.size * CASILLA ** 2 >= MINIMO).sort((a, b) => b.size - a.size).map(z => {
  const m2 = Math.round(z.size * CASILLA ** 2), suyas = new Set(junto.filter(x => z.has(x.k)).map(x => x.v)), salidas: Punto[] = [];
  for (const v of suyas) {
   const medio: Punto = [(v[0][0] + v[1][0]) / 2, (v[0][1] + v[1][1]) / 2], i0 = Math.round(medio[0] / CASILLA), j0 = Math.round(medio[1] / CASILLA);
   let mejor: Punto | null = null, d0 = Infinity;
   for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
    const k = clave(i0 + i, j0 + j), p = centro(k), d = Math.hypot(p[0] - medio[0], p[1] - medio[1]);
    if (d < d0 && fuera.has(k) && vallas.every(w => distanciaASegmento(p, w[0], w[1]) >= 1)) { mejor = p; d0 = d; }
   }
   if (mejor) salidas.push(mejor);
  }
  // Un borde más, para quien está libre pero cuya casilla roza una pared.
  for (const k of [...z]) for (const d of ALREDEDOR) if (!libre(k + d) && pasa(k, k + d)) z.add(k + d);
  return { ...enFilas(z), salidas, m2 };
 });
}

function enFilas(z: Set<number>): Pick<Recinto, 'x0' | 'z0' | 'filas'> {
 const porFila = new Map<number, number[]>();
 let x0 = Infinity, z0 = Infinity, z1 = -Infinity;
 for (const k of z) { const [i, j] = casilla(k), f = porFila.get(j); if (f) f.push(i); else porFila.set(j, [i]); x0 = Math.min(x0, i); z0 = Math.min(z0, j); z1 = Math.max(z1, j); }
 const filas = Array.from({ length: z1 - z0 + 1 }, (_, n) => {
  const r: number[] = [];
  let x = x0;
  for (const i of (porFila.get(z0 + n) ?? []).sort((a, b) => a - b)) {
   if (r.length && i === x) r[r.length - 1]++; else r.push(i - x, 1);
   x = i + 1;
  }
  return r;
 });
 return { x0, z0, filas };
}
