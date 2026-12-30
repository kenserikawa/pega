// Geometría de la ciudad a partir del fichero de zona: edificios, acera, bordillos, cebras y suelo.
// Metros locales: x este, z sur, y arriba. Todo sale sin índice, con posición y normal.
import * as THREE from 'three';
import type { Edificio, Pegable, Poligono, Punto } from '../../datos/lib/tipos.ts';
import { BORDILLO, caja } from '../../datos/lib/plano.ts';
import { abierto, areaConSigno } from './formas.ts';
import { LLANO, type Terreno, hundido, partir, tender, tenderPoligono, tenderRectangulo } from './terreno.ts';

export { BORDILLO, abierto, areaConSigno };

type V3 = [number, number, number];

export function claveTrozo(p: Punto, lado: number): string {
 return `${Math.floor(p[0] / lado)},${Math.floor(p[1] / lado)}`;
}

export function agrupar<T>(items: T[], punto: (t: T) => Punto, lado: number): Map<string, T[]> {
 const grupos = new Map<string, T[]>();
 for (const t of items) {
  const k = claveTrozo(punto(t), lado);
  const g = grupos.get(k);
  if (g) g.push(t); else grupos.set(k, [t]);
 }
 return grupos;
}

/**
 * Acumula triángulos y les da el orden que hace que su cara mire hacia la normal.
 * Escribe directamente en arrays tipados que crecen al doble: sin arrays temporales por triángulo.
 */
export class Malla {
 private pos = new Float32Array(3 * 1024);
 private nor = new Float32Array(3 * 1024);
 private n = 0;
 private sitio(extra: number) {
  if (this.n + extra <= this.pos.length) return;
  let c = this.pos.length * 2;
  while (c < this.n + extra) c *= 2;
  const p = new Float32Array(c), q = new Float32Array(c);
  p.set(this.pos.subarray(0, this.n)); q.set(this.nor.subarray(0, this.n));
  this.pos = p; this.nor = q;
 }
 private vertice(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
  const k = this.n;
  this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z;
  this.nor[k] = nx; this.nor[k + 1] = ny; this.nor[k + 2] = nz;
  this.n = k + 3;
 }
 /** Triángulo a-b-c con normal n, en números sueltos (sin arrays por vértice). */
 triXYZ(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, nx: number, ny: number, nz: number) {
  const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
  const px = uy * vz - uz * vy, py = uz * vx - ux * vz, pz = ux * vy - uy * vx;
  this.sitio(9);
  this.vertice(ax, ay, az, nx, ny, nz);
  if (px * nx + py * ny + pz * nz >= 0) { this.vertice(bx, by, bz, nx, ny, nz); this.vertice(cx, cy, cz, nx, ny, nz); }
  else { this.vertice(cx, cy, cz, nx, ny, nz); this.vertice(bx, by, bz, nx, ny, nz); }
 }
 tri(a: V3, b: V3, c: V3, n: V3) { this.triXYZ(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], n[0], n[1], n[2]); }
 /** Pone triángulos del suelo ya cortados, a `y` m de la acera. La normal es siempre vertical: el tono no cambia con la cuesta. */
 ponerSuelo(t: Terreno, y = 0) {
  return (p: Punto, q: Punto, r: Punto) => this.triXYZ(p[0], y + t.cota(p[0], p[1]), p[1], q[0], y + t.cota(q[0], q[1]), q[1], r[0], y + t.cota(r[0], r[1]), r[1], 0, 1, 0);
 }
 /** Cuadrilátero a-b-c-d (en orden alrededor) como dos triángulos. */
 quad(a: V3, b: V3, c: V3, d: V3, n: V3) { this.tri(a, b, c, n); this.tri(a, c, d, n); }
 geometria(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos.slice(0, this.n), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor.slice(0, this.n), 3));
  return g;
 }
}

/** Paredes con la normal hacia fuera (desde un poco por debajo del suelo) y tejado plano, sea cual sea el sentido de giro de la planta. */
export function geometriaEdificios(edificios: Edificio[], t: Terreno = LLANO): THREE.BufferGeometry {
 const m = new Malla();
 for (const e of edificios) {
  const anillo = abierto(e.planta);
  if (anillo.length < 3) continue;
  const s = areaConSigno(anillo) >= 0 ? 1 : -1;
  const h = t.base(e) + e.altura;
  for (let i = 0; i < anillo.length; i++) {
   const a = anillo[i], b = anillo[(i + 1) % anillo.length];
   const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
   if (!l) continue;
   const nx = (s * dz) / l, nz = (-s * dx) / l;
   // Pared a(suelo)-b(suelo)-b(tejado)-a(tejado), como quad(): dos triángulos a-b-c y a-c-d.
   const baja = t.llano ? 0 : hundido(t, a, b), ya = t.cota(a[0], a[1]) - baja, yb = t.cota(b[0], b[1]) - baja;
   m.triXYZ(a[0], ya, a[1], b[0], yb, b[1], b[0], h, b[1], nx, 0, nz);
   m.triXYZ(a[0], ya, a[1], b[0], h, b[1], a[0], h, a[1], nx, 0, nz);
  }
  const caras = THREE.ShapeUtils.triangulateShape(anillo.map(([x, z]) => new THREE.Vector2(x, z)), []);
  for (const [i, j, k] of caras) m.triXYZ(anillo[i][0], h, anillo[i][1], anillo[j][0], h, anillo[j][1], anillo[k][0], h, anillo[k][1], 0, 1, 0);
 }
 return m.geometria();
}

/** Lo que da un generador al acabar, sin repartir el trabajo. */
function deGolpe<T>(g: Generator<void, T, void>): T {
 for (;;) { const r = g.next(); if (r.done) return r.value; }
}

/** Polígonos con huecos a ras de acera: la propia acera y las calles peatonales. Cede de vez en cuando. */
export function* pasosPoligonos(poligonos: Poligono[], t: Terreno = LLANO): Generator<void, THREE.BufferGeometry, void> {
 const m = new Malla(), poner = m.ponerSuelo(t);
 for (const p of poligonos) {
  const [contorno, ...huecos] = p.map(r => r.map(([x, z]) => new THREE.Vector2(x, z)));
  const caras = THREE.ShapeUtils.triangulateShape(contorno, huecos), v = p.flat();
  yield* tenderPoligono(t, p, caras.map(([i, j, k]) => [v[i], v[j], v[k]]), poner);
 }
 return m.geometria();
}
export const geometriaPoligonos = (poligonos: Poligono[], t: Terreno = LLANO): THREE.BufferGeometry => deGolpe(pasosPoligonos(poligonos, t));

/** Un polígono convexo cortado por la recta a-b: lo que queda del lado `lado` (1 o −1). Cada vértice, x, y, z. */
function cortar(poli: V3[], a: Punto, b: Punto, lado: number): V3[] {
 const d = (p: V3) => lado * ((b[0] - a[0]) * (p[2] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])), r: V3[] = [];
 poli.forEach((p, i) => {
  const q = poli[(i + 1) % poli.length], dp = d(p), dq = d(q);
  if (dp >= 0) r.push(p);
  if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) { const k = dp / (dp - dq); r.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]); }
 });
 return r.length < 3 ? [] : r;
}

/** El suelo `g` (sin índice) con unos huecos convexos abiertos: lo de dentro se quita y lo de fuera queda a su altura. Si no toca ninguno, el mismo; si no, libera el que recibe. */
export function perforar(g: THREE.BufferGeometry, huecos: readonly Punto[][]): THREE.BufferGeometry {
 const pos = g.getAttribute('position').array, nor = g.getAttribute('normal').array, cajas = huecos.map(h => caja(h, 0)), tocan: number[] = [];
 for (let i = 0; i < pos.length; i += 9) {
  const x0 = Math.min(pos[i], pos[i + 3], pos[i + 6]), x1 = Math.max(pos[i], pos[i + 3], pos[i + 6]), z0 = Math.min(pos[i + 2], pos[i + 5], pos[i + 8]), z1 = Math.max(pos[i + 2], pos[i + 5], pos[i + 8]);
  if (cajas.some(([a, b]) => x0 < b[0] && x1 > a[0] && z0 < b[1] && z1 > a[1])) tocan.push(i);
 }
 if (!tocan.length) return g;
 const m = new Malla();
 for (const i of tocan) {
  let trozos: V3[][] = [[0, 3, 6].map((k): V3 => [pos[i + k], pos[i + k + 1], pos[i + k + 2]])];
  for (const h of huecos) {
   const s = areaConSigno(h) >= 0 ? 1 : -1;
   trozos = trozos.flatMap(t => {
    const fuera: V3[][] = [];
    let dentro = t;
    for (let k = 0; k < h.length && dentro.length; k++) {
     const a = h[k], b = h[(k + 1) % h.length], x = cortar(dentro, a, b, -s);
     if (x.length) fuera.push(x);
     dentro = cortar(dentro, a, b, s);
    }
    return dentro.length ? fuera : [t]; // si no lo pisa, entero
   });
  }
  for (const t of trozos) for (let k = 1; k + 1 < t.length; k++) m.tri(t[0], t[k], t[k + 1], [nor[i], nor[i + 1], nor[i + 2]]);
 }
 const nuevos = m.geometria(), r = new THREE.BufferGeometry(), quita = new Set(tocan);
 for (const n of ['position', 'normal']) {
  const de = g.getAttribute(n).array, mas = nuevos.getAttribute(n).array, a = new Float32Array(de.length - tocan.length * 9 + mas.length);
  let o = 0, desde = 0;
  for (let i = 0; i <= de.length; i += 9) if (i === de.length || quita.has(i)) { a.set((de as Float32Array).subarray(desde, i), o); o += i - desde; desde = i + 9; }
  a.set(mas, o);
  r.setAttribute(n, new THREE.BufferAttribute(a, 3));
 }
 g.dispose();
 return r;
}

/** Los bordillos: una pared por arista de la acera, de la calzada a la acera, que mira a la calzada (fuera del polígono). */
export function geometriaBordillos(aceras: Poligono[], t: Terreno = LLANO): THREE.BufferGeometry {
 const m = new Malla(), y = -BORDILLO;
 for (const p of aceras)
  p.forEach((r, k) => {
   const s = (areaConSigno(r) >= 0 ? 1 : -1) * (k ? -1 : 1); // en los huecos, la calzada queda dentro del anillo
   for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (!l) continue;
    const n: V3 = [(s * dz) / l, 0, (-s * dx) / l], puntos = partir(t, a, b);
    for (let k = 0; k + 1 < puntos.length; k++) {
     const [p, q] = [puntos[k], puntos[k + 1]], hp = t.cota(p[0], p[1]), hq = t.cota(q[0], q[1]);
     m.quad([p[0], hp + y, p[1]], [q[0], hq + y, q[1]], [q[0], hq, q[1]], [p[0], hp, p[1]], n);
    }
   }
  });
 return m.geometria();
}

/** El canto de la maqueta: una pared por el contorno, del terreno a la altura `fondo`, que mira hacia fuera. */
export function geometriaCanto(contorno: Punto[], fondo: number, t: Terreno = LLANO): THREE.BufferGeometry {
 const m = new Malla(), s = areaConSigno(contorno) >= 0 ? 1 : -1;
 contorno.forEach((a, i) => {
  const b = contorno[(i + 1) % contorno.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
  if (!l) return;
  const n: V3 = [(s * dz) / l, 0, (-s * dx) / l], puntos = partir(t, a, b);
  for (let k = 0; k + 1 < puntos.length; k++) {
   const p = puntos[k], q = puntos[k + 1];
   m.quad([p[0], fondo, p[1]], [q[0], fondo, q[1]], [q[0], t.cota(q[0], q[1]), q[1]], [p[0], t.cota(p[0], p[1]), p[1]], n);
  }
 });
 return m.geometria();
}

/** Vértices sin repetir (misma posición y misma normal, bit a bit) y los triángulos que los usan. */
class Indexada {
 private datos = new Float32Array(6 * 256);
 private bits = new Uint32Array(this.datos.buffer);
 private indices = new Uint32Array(3 * 512);
 private tabla = new Int32Array(1024).fill(-1); // dispersión abierta: siempre a menos de la mitad
 private vertices = 0;
 private n = 0;
 private hueco(k: number): number {
  const b = this.bits;
  let h = 0;
  for (let i = k; i < k + 6; i++) h = Math.imul(h ^ b[i], 0x9e3779b1) ^ (h >>> 15);
  return (h ^ (h >>> 13)) & (this.tabla.length - 1);
 }
 private crecer() {
  const d = new Float32Array(this.datos.length * 2);
  d.set(this.datos);
  this.datos = d; this.bits = new Uint32Array(d.buffer);
 }
 vertice(pos: ArrayLike<number>, nor: ArrayLike<number>, i: number) {
  const k = 6 * this.vertices;
  if (k + 6 > this.datos.length) this.crecer();
  const d = this.datos;
  // «+ 0» convierte −0 en 0: son el mismo punto.
  for (let c = 0; c < 3; c++) { d[k + c] = pos[i + c] + 0; d[k + 3 + c] = nor[i + c] + 0; }
  const b = this.bits, m = this.tabla.length - 1;
  let h = this.hueco(k), v: number;
  while ((v = this.tabla[h]) >= 0) {
   const q = 6 * v;
   if (b[q] === b[k] && b[q + 1] === b[k + 1] && b[q + 2] === b[k + 2] && b[q + 3] === b[k + 3] && b[q + 4] === b[k + 4] && b[q + 5] === b[k + 5]) break;
   h = (h + 1) & m;
  }
  if (v < 0) {
   this.tabla[h] = v = this.vertices++;
   if (this.vertices * 2 > this.tabla.length) this.rehacer();
  }
  if (this.n === this.indices.length) { const t = new Uint32Array(this.n * 2); t.set(this.indices); this.indices = t; }
  this.indices[this.n++] = v;
 }
 private rehacer() {
  this.tabla = new Int32Array(this.tabla.length * 2).fill(-1);
  const m = this.tabla.length - 1;
  for (let v = 0; v < this.vertices; v++) { let h = this.hueco(6 * v); while (this.tabla[h] >= 0) h = (h + 1) & m; this.tabla[h] = v; }
 }
 geometria(): THREE.BufferGeometry {
  const pos = new Float32Array(3 * this.vertices), nor = new Float32Array(3 * this.vertices), d = this.datos;
  for (let v = 0; v < this.vertices; v++) for (let c = 0; c < 3; c++) { pos[3 * v + c] = d[6 * v + c]; nor[3 * v + c] = d[6 * v + 3 + c]; }
  const g = new THREE.BufferGeometry(), usados = this.indices.subarray(0, this.n);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(new THREE.BufferAttribute(this.vertices <= 65535 ? Uint16Array.from(usados) : usados.slice(), 1));
  return g;
 }
}

/**
 * Los mismos triángulos, repartidos en celdas de `lado` metros por su centro y sin repetir vértices. El suelo es una rejilla
 * en la que cada vértice sale en seis triángulos y a pie de calle casi todo queda detrás: así la GPU calcula unas diez veces
 * menos vértices, y la imagen es la misma. Cede de vez en cuando. Libera las geometrías que recibe.
 */
export function* trocear(partes: THREE.BufferGeometry[], lado: number): Generator<void, THREE.BufferGeometry[], void> {
 const celdas = new Map<string, Indexada>();
 let n = 0;
 for (const g of partes) {
  const pos = g.getAttribute('position').array, nor = g.getAttribute('normal').array;
  let clave = '', celda: Indexada | undefined, ci = NaN, cj = NaN;
  for (let i = 0; i < pos.length; i += 9) {
   const u = Math.floor((pos[i] + pos[i + 3] + pos[i + 6]) / 3 / lado), v = Math.floor((pos[i + 2] + pos[i + 5] + pos[i + 8]) / 3 / lado);
   if (u !== ci || v !== cj) {
    ci = u; cj = v; clave = `${u},${v}`;
    celda = celdas.get(clave);
    if (!celda) celdas.set(clave, celda = new Indexada());
   }
   for (let k = i; k < i + 9; k += 3) celda!.vertice(pos, nor, k);
   if (++n % 15000 === 0) yield;
  }
  g.dispose();
 }
 yield;
 return [...celdas.values()].map(c => c.geometria());
}

const FRANJA = 0.5, MARGEN_CEBRA = 0.6;
/** Lo que mide cada franja de una cebra en el sentido de la marcha. */
export const LARGO_FRANJA = 2.6;

/** Un paso de cebra: de `desde` hacia `u`, de poste a poste. */
export type Paso = { centro: Punto; u: Punto; desde: Punto; largo: number };
/** Dos pasos casi en el mismo sitio y sentido: dibujados los dos, sus franjas harían un enrejado. */
const sePisan = (a: Paso, b: Paso) =>
 Math.hypot(a.centro[0] - b.centro[0], a.centro[1] - b.centro[1]) < LARGO_FRANJA && Math.abs(a.u[0] * b.u[0] + a.u[1] * b.u[1]) > Math.SQRT1_2;

/** Los pasos entre los dos postes de peatones (p1 y p2) de cada nodo semaforizado. */
export function pasosDeCebra(pegables: Pegable[]): Paso[] {
 const pasos: Paso[] = [], porId = new Map(pegables.map(p => [p.id, p]));
 for (const p1 of pegables) {
  const nodo = /^semaforo:osm(\d+)-p1$/.exec(p1.id)?.[1];
  const p2 = nodo && porId.get(`semaforo:osm${nodo}-p2`);
  if (!p2) continue;
  const dx = p2.p[0] - p1.p[0], dz = p2.p[1] - p1.p[1], L = Math.hypot(dx, dz);
  if (L < 2 * MARGEN_CEBRA) continue;
  const paso: Paso = { centro: [(p1.p[0] + p2.p[0]) / 2, (p1.p[1] + p2.p[1]) / 2], u: [dx / L, dz / L], desde: p1.p, largo: L };
  if (!pasos.some(x => sePisan(x, paso))) pasos.push(paso);
 }
 return pasos;
}

/**
 * Las cebras. Van sobre la calzada, 14 cm por debajo de la acera (que tapa lo que caiga en una isla), salvo las de una calle
 * peatonal, que no pisan calzada y van a ras.
 */
export function ponerCebras(m: Malla, pegables: Pegable[], enCalzada: (p: Punto) => boolean = () => false, t: Terreno = LLANO): void {
 const bajo = m.ponerSuelo(t, -BORDILLO), aRas = m.ponerSuelo(t);
 for (const { u, desde, largo } of pasosDeCebra(pegables)) {
  const w: Punto = [-u[1], u[0]], franjas: Punto[] = [];
  for (let k = MARGEN_CEBRA; k <= largo - MARGEN_CEBRA + 1e-9; k += 1) franjas.push([desde[0] + u[0] * k, desde[1] + u[1] * k]);
  const poner = franjas.some(enCalzada) ? bajo : aRas;
  for (const [cx, cz] of franjas) {
   const a = (su: number, sw: number): Punto => [cx + u[0] * su * FRANJA / 2 + w[0] * sw * LARGO_FRANJA / 2, cz + u[1] * su * FRANJA / 2 + w[1] * sw * LARGO_FRANJA / 2];
   tender(t, a(-1, -1), a(1, -1), a(1, 1), poner);
   tender(t, a(-1, -1), a(1, 1), a(-1, 1), poner);
  }
 }
}
export function geometriaCebras(pegables: Pegable[], enCalzada?: (p: Punto) => boolean, t?: Terreno): THREE.BufferGeometry {
 const m = new Malla();
 ponerCebras(m, pegables, enCalzada, t);
 return m.geometria();
}

/** Rectángulo de suelo que cubre la caja del límite más 90 m. */
export function* pasosSuelo(limite: Punto[], t: Terreno = LLANO): Generator<void, THREE.BufferGeometry, void> {
 const m = new Malla();
 yield* tenderRectangulo(t, ...caja(limite, 90), m.ponerSuelo(t));
 return m.geometria();
}
export const geometriaSuelo = (limite: Punto[], t: Terreno = LLANO): THREE.BufferGeometry => deGolpe(pasosSuelo(limite, t));
