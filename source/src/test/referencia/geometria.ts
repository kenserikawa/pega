// COPIA DE REFERENCIA (no se usa en la web): la geometría tal como era antes de la carga rápida, para comprobar que la nueva sale igual bit a bit.
// Geometría de la ciudad a partir del fichero de zona: edificios, calles, cebras y suelo.
// Metros locales: x este, z sur, y arriba. Todo sale sin índice, con posición y normal.
import * as THREE from 'three';
import type { Calle, Edificio, Pegable, Punto } from '../../../datos/lib/tipos.ts';
import { caja } from '../../../datos/lib/plano.ts';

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

/** Acumula triángulos y les da el orden que hace que su cara mire hacia la normal. */
class Malla {
 pos: number[] = [];
 nor: number[] = [];
 tri(a: V3, b: V3, c: V3, n: V3) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cruz = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const [p, q] = cruz[0] * n[0] + cruz[1] * n[1] + cruz[2] * n[2] >= 0 ? [b, c] : [c, b];
  this.pos.push(...a, ...p, ...q);
  this.nor.push(...n, ...n, ...n);
 }
 /** Cuadrilátero a-b-c-d (en orden alrededor) como dos triángulos. */
 quad(a: V3, b: V3, c: V3, d: V3, n: V3) { this.tri(a, b, c, n); this.tri(a, c, d, n); }
 geometria(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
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
   const n: V3 = [(s * dz) / l, 0, (-s * dx) / l];
   m.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], n);
  }
  const caras = THREE.ShapeUtils.triangulateShape(anillo.map(([x, z]) => new THREE.Vector2(x, z)), []);
  for (const [i, j, k] of caras) m.tri([anillo[i][0], h, anillo[i][1]], [anillo[j][0], h, anillo[j][1]], [anillo[k][0], h, anillo[k][1]], ARRIBA);
 }
 return m.geometria();
}

const LADOS_ESQUINA = 12;

/** Un rectángulo de `ancho` por tramo y un dodecágono de radio ancho/2 en cada vértice, en y = 0. */
export function geometriaCalles(calles: Calle[]): THREE.BufferGeometry {
 const m = new Malla();
 for (const c of calles) {
  const r = c.ancho / 2;
  for (let i = 0; i + 1 < c.eje.length; i++) {
   const a = c.eje[i], b = c.eje[i + 1];
   const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
   if (!l) continue;
   const px = (-dz / l) * r, pz = (dx / l) * r;
   m.quad([a[0] + px, 0, a[1] + pz], [b[0] + px, 0, b[1] + pz], [b[0] - px, 0, b[1] - pz], [a[0] - px, 0, a[1] - pz], ARRIBA);
  }
  for (const [x, z] of c.eje) {
   for (let k = 0; k < LADOS_ESQUINA; k++) {
    const a0 = (k / LADOS_ESQUINA) * 2 * Math.PI, a1 = ((k + 1) / LADOS_ESQUINA) * 2 * Math.PI;
    m.tri([x, 0, z], [x + Math.cos(a0) * r, 0, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, 0, z + Math.sin(a1) * r], ARRIBA);
   }
  }
 }
 return m.geometria();
}

const FRANJA = 0.5, LARGO_FRANJA = 2.6, MARGEN_CEBRA = 0.6;

/** Cebras entre los dos postes de peatones (p1 y p2) de cada nodo semaforizado. */
export function geometriaCebras(pegables: Pegable[]): THREE.BufferGeometry {
 const m = new Malla();
 const porId = new Map(pegables.map(p => [p.id, p]));
 for (const p1 of pegables) {
  const nodo = /^semaforo:osm(\d+)-p1$/.exec(p1.id)?.[1];
  const p2 = nodo && porId.get(`semaforo:osm${nodo}-p2`);
  if (!p2) continue;
  const dx = p2.p[0] - p1.p[0], dz = p2.p[1] - p1.p[1], L = Math.hypot(dx, dz);
  if (L < 2 * MARGEN_CEBRA) continue;
  const u: Punto = [dx / L, dz / L], w: Punto = [-u[1], u[0]];
  for (let k = MARGEN_CEBRA; k <= L - MARGEN_CEBRA + 1e-9; k += 1) {
   const cx = p1.p[0] + u[0] * k, cz = p1.p[1] + u[1] * k;
   const a = (su: number, sw: number): V3 => [cx + u[0] * su * FRANJA / 2 + w[0] * sw * LARGO_FRANJA / 2, 0, cz + u[1] * su * FRANJA / 2 + w[1] * sw * LARGO_FRANJA / 2];
   m.quad(a(-1, -1), a(1, -1), a(1, 1), a(-1, 1), ARRIBA);
  }
 }
 return m.geometria();
}

/** Suelo (acera) que cubre la caja del límite más 90 m. */
export function geometriaSuelo(limite: Punto[]): THREE.BufferGeometry {
 const [[x0, z0], [x1, z1]] = caja(limite, 90);
 const m = new Malla();
 m.quad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], ARRIBA);
 return m.geometria();
}
