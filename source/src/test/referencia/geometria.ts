// COPIA DE REFERENCIA (no se usa en la web): la geometría tal como era antes de la carga rápida, para comprobar que la nueva sale igual bit a bit.
// Geometría de la ciudad a partir del fichero de zona: edificios, calles, cebras y suelo.
// Metros locales: x este, z sur, y arriba. Todo sale sin índice, con posición y normal.
import * as THREE from 'three';
import type { Edificio, Punto } from '../../../datos/lib/tipos.ts';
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

/** Suelo (acera) que cubre la caja del límite más 90 m. */
export function geometriaSuelo(limite: Punto[]): THREE.BufferGeometry {
 const [[x0, z0], [x1, z1]] = caja(limite, 90);
 const m = new Malla();
 m.quad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], ARRIBA);
 return m.geometria();
}
