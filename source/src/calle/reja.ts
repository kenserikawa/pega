// Las rejas que cierran los recintos: barrotes y dos travesaños, siguiendo la cuesta.
import * as THREE from 'three';
import type { Valla } from '../../datos/lib/recintos.ts';
import type { Terreno } from '../../datos/lib/terreno.ts';
import { AJUSTES } from './ajustes.ts';

const CADA = 0.2, TRAMO = 1;          // m entre barrotes y de cada trozo de travesaño
const BARROTE = 0.011, POSTE = 0.03, TRAVESANO = 0.018; // m del centro al borde
const HUNDE = 0.12;                   // m bajo el suelo, para que en cuesta no quede hueco
const TRAVESANOS = [0.18, AJUSTES.sigilo.reja - 0.15];
const POSTE_CADA = 12;                // barrotes de poste a poste

/** Una sola malla con todas las vallas dadas. */
export function geometriaRejas(vallas: Valla[], t: Terreno): THREE.BufferGeometry {
 const p: number[] = [], indice: number[] = [];
 for (const [a, b] of vallas) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
  const x = (d: number, s: number) => a[0] + ux * d - uz * s, z = (d: number, s: number) => a[1] + uz * d + ux * s, cota = (d: number) => t.cota(x(d, 0), z(d, 0));
  // Las cuatro caras entre dos anillos de cuatro puntos.
  const caras = (anillos: [number, number, number][][]) => {
   const i = p.length / 3;
   for (const q of anillos.flat()) p.push(...q);
   for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; indice.push(i + k, i + m, i + 4 + k, i + m, i + 4 + m, i + 4 + k); }
  };
  const n = Math.max(1, Math.round(l / CADA));
  for (let k = 0; k <= n; k++) {
   const d = (l * k) / n, r = k === n || k % POSTE_CADA === 0 ? POSTE : BARROTE, y = cota(d);
   caras([y - HUNDE, y + AJUSTES.sigilo.reja].map(h => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([e, s]): [number, number, number] => [x(d + e, s), h, z(d + e, s)])));
  }
  const m = Math.max(1, Math.ceil(l / TRAMO)), r = TRAVESANO;
  for (let k = 0; k < m; k++) for (const h of TRAVESANOS)
   caras([(l * k) / m, (l * (k + 1)) / m].map(d => { const y = cota(d) + h; return [[-r, -r], [-r, r], [r, r], [r, -r]].map(([s, e]): [number, number, number] => [x(d, s), y + e, z(d, s)]); }));
 }
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
 g.setIndex(indice);
 return g;
}
