// Geometría de la ciudad a partir del fichero de zona: edificios, acera, bordillos, cebras y suelo.
// Metros locales: x este, z sur, y arriba. Todo sale sin índice, con posición y normal.
import * as THREE from 'three';
import type { Edificio, Pegable, Poligono, Punto } from '../../datos/lib/tipos.ts';
import { BORDILLO, caja } from '../../datos/lib/plano.ts';

export { BORDILLO };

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
class Malla {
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
 /** Cuadrilátero a-b-c-d (en orden alrededor) como dos triángulos. */
 quad(a: V3, b: V3, c: V3, d: V3, n: V3) { this.tri(a, b, c, n); this.tri(a, c, d, n); }
 geometria(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos.slice(0, this.n), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor.slice(0, this.n), 3));
  return g;
 }
}

const ARRIBA: V3 = [0, 1, 0];

/** Quita el vértice que repite el primero (las plantas vienen cerradas). */
export function abierto(planta: Punto[]): Punto[] {
 const n = planta.length;
 return n > 1 && planta[0][0] === planta[n - 1][0] && planta[0][1] === planta[n - 1][1] ? planta.slice(0, -1) : planta.slice();
}

export function areaConSigno(anillo: Punto[]): number {
 let a = 0;
 for (let i = 0; i < anillo.length; i++) {
  const [x0, z0] = anillo[i], [x1, z1] = anillo[(i + 1) % anillo.length];
  a += x0 * z1 - x1 * z0;
 }
 return a / 2;
}

/** Paredes con la normal hacia fuera y tejado plano, sea cual sea el sentido de giro de la planta. */
export function geometriaEdificios(edificios: Edificio[]): THREE.BufferGeometry {
 const m = new Malla();
 for (const e of edificios) {
  const anillo = abierto(e.planta);
  if (anillo.length < 3) continue;
  const s = areaConSigno(anillo) >= 0 ? 1 : -1;
  const h = e.altura;
  for (let i = 0; i < anillo.length; i++) {
   const a = anillo[i], b = anillo[(i + 1) % anillo.length];
   const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
   if (!l) continue;
   const nx = (s * dz) / l, nz = (-s * dx) / l;
   // Pared a(suelo)-b(suelo)-b(tejado)-a(tejado), como quad(): dos triángulos a-b-c y a-c-d.
   m.triXYZ(a[0], 0, a[1], b[0], 0, b[1], b[0], h, b[1], nx, 0, nz);
   m.triXYZ(a[0], 0, a[1], b[0], h, b[1], a[0], h, a[1], nx, 0, nz);
  }
  const caras = THREE.ShapeUtils.triangulateShape(anillo.map(([x, z]) => new THREE.Vector2(x, z)), []);
  for (const [i, j, k] of caras) m.triXYZ(anillo[i][0], h, anillo[i][1], anillo[j][0], h, anillo[j][1], anillo[k][0], h, anillo[k][1], 0, 1, 0);
 }
 return m.geometria();
}

/** Polígonos con huecos a ras de acera (y = 0): la propia acera y las calles peatonales. */
export function geometriaPoligonos(poligonos: Poligono[]): THREE.BufferGeometry {
 const m = new Malla();
 for (const p of poligonos) {
  const [contorno, ...huecos] = p.map(r => r.map(([x, z]) => new THREE.Vector2(x, z)));
  const caras = THREE.ShapeUtils.triangulateShape(contorno, huecos), v = p.flat();
  for (const [i, j, k] of caras) m.triXYZ(v[i][0], 0, v[i][1], v[j][0], 0, v[j][1], v[k][0], 0, v[k][1], 0, 1, 0);
 }
 return m.geometria();
}

/** Los bordillos: una pared por arista de la acera, de la calzada a la acera, que mira a la calzada (fuera del polígono). */
export function geometriaBordillos(aceras: Poligono[]): THREE.BufferGeometry {
 const m = new Malla(), y = -BORDILLO;
 for (const p of aceras)
  p.forEach((r, k) => {
   const s = (areaConSigno(r) >= 0 ? 1 : -1) * (k ? -1 : 1); // en los huecos, la calzada queda dentro del anillo
   for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (!l) continue;
    m.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]], [(s * dz) / l, 0, (-s * dx) / l]);
   }
  });
 return m.geometria();
}

const FRANJA = 0.5, LARGO_FRANJA = 2.6, MARGEN_CEBRA = 0.6;

type Paso = { centro: Punto; u: Punto };
/** Dos pasos casi en el mismo sitio y sentido: dibujados los dos, sus franjas harían un enrejado. */
const sePisan = (a: Paso, b: Paso) =>
 Math.hypot(a.centro[0] - b.centro[0], a.centro[1] - b.centro[1]) < LARGO_FRANJA && Math.abs(a.u[0] * b.u[0] + a.u[1] * b.u[1]) > Math.SQRT1_2;

/**
 * Cebras entre los dos postes de peatones (p1 y p2) de cada nodo semaforizado. Van sobre la calzada, 14 cm por debajo de la
 * acera (que tapa lo que caiga en una isla), salvo las de una calle peatonal, que no pisan calzada y van a ras.
 */
export function geometriaCebras(pegables: Pegable[], enCalzada: (p: Punto) => boolean = () => false): THREE.BufferGeometry {
 const m = new Malla(), pasos: Paso[] = [];
 const porId = new Map(pegables.map(p => [p.id, p]));
 for (const p1 of pegables) {
  const nodo = /^semaforo:osm(\d+)-p1$/.exec(p1.id)?.[1];
  const p2 = nodo && porId.get(`semaforo:osm${nodo}-p2`);
  if (!p2) continue;
  const dx = p2.p[0] - p1.p[0], dz = p2.p[1] - p1.p[1], L = Math.hypot(dx, dz);
  if (L < 2 * MARGEN_CEBRA) continue;
  const u: Punto = [dx / L, dz / L], w: Punto = [-u[1], u[0]];
  const paso: Paso = { centro: [(p1.p[0] + p2.p[0]) / 2, (p1.p[1] + p2.p[1]) / 2], u };
  if (pasos.some(x => sePisan(x, paso))) continue;
  pasos.push(paso);
  const franjas: Punto[] = [];
  for (let k = MARGEN_CEBRA; k <= L - MARGEN_CEBRA + 1e-9; k += 1) franjas.push([p1.p[0] + u[0] * k, p1.p[1] + u[1] * k]);
  const y = franjas.some(enCalzada) ? -BORDILLO : 0;
  for (const [cx, cz] of franjas) {
   const a = (su: number, sw: number): V3 => [cx + u[0] * su * FRANJA / 2 + w[0] * sw * LARGO_FRANJA / 2, y, cz + u[1] * su * FRANJA / 2 + w[1] * sw * LARGO_FRANJA / 2];
   m.quad(a(-1, -1), a(1, -1), a(1, 1), a(-1, 1), ARRIBA);
  }
 }
 return m.geometria();
}

/** Rectángulo de suelo que cubre la caja del límite más 90 m. */
export function geometriaSuelo(limite: Punto[]): THREE.BufferGeometry {
 const [[x0, z0], [x1, z1]] = caja(limite, 90);
 const m = new Malla();
 m.quad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], ARRIBA);
 return m.geometria();
}
