// La maqueta de la vista aérea: el barrio recortado con su forma, con canto, sobre una mesa azul. A pie de calle no se ve.
import * as THREE from 'three';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { simplificar } from '../../datos/lib/plano.ts';
import type { Materiales } from './estilo.ts';
import { geometriaCanto, geometriaPoligonos } from './geometria.ts';
import { CANTO, SOMBRA_MESA, SUELO } from './paleta.ts';
import type { Terreno } from './terreno.ts';

const LADO_LISO = 10; // m: el borde se simplifica para que el corte sea limpio
const MARGEN = 22;    // m del corte a lo que más sobresale (más que LADO_LISO, para que nada quede colgando)
const GRUESO = 80;    // m del canto, desde el punto más bajo del borde
const PICO = 1.6;     // una esquina no se aleja más que esto (en veces el margen): se corta en chaflán

/** La envolvente convexa de unos puntos, sin repetir el primero. */
function envolvente(puntos: Punto[]): Punto[] {
 const p = [...puntos].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
 const media = (l: Punto[]) => {
  const m: Punto[] = [];
  for (const q of l) {
   for (let n = m.length; n > 1 && (m[n - 1][0] - m[n - 2][0]) * (q[1] - m[n - 2][1]) - (m[n - 1][1] - m[n - 2][1]) * (q[0] - m[n - 2][0]) <= 0; n--) m.pop();
   m.push(q);
  }
  return m.slice(0, -1);
 };
 return [...media(p), ...media(p.reverse())];
}

/** El corte de la maqueta: una forma sencilla, sin entrantes, en la que caben el barrio y todos los edificios, también los de la acera de enfrente. */
export function contornoMaqueta(zona: Pick<Zona, 'limite' | 'edificios'>): Punto[] {
 const e = envolvente([...zona.limite, ...zona.edificios.flatMap(x => x.planta)]);
 const l = simplificar([...e, e[0]], LADO_LISO).slice(0, -1), n = l.length; // con área positiva: hacia fuera es (uz, −ux)
 const u = l.map((a, i): Punto => { const b = l[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; });
 return l.flatMap((a, i): Punto[] => {
  const x = u[(i + n - 1) % n], y = u[i], bx = x[1] + y[1], bz = -x[0] - y[0], k = 2 / (bx * bx + bz * bz); // la bisectriz de los dos lados, a MARGEN de ambos
  if (Math.hypot(bx, bz) * k <= PICO) return [[a[0] + bx * k * MARGEN, a[1] + bz * k * MARGEN]];
  return [[a[0] + (x[1] + x[0] * 0.5) * MARGEN, a[1] + (-x[0] + x[1] * 0.5) * MARGEN], [a[0] + (y[1] - y[0] * 0.5) * MARGEN, a[1] + (-y[0] - y[1] * 0.5) * MARGEN]];
 });
}

/**
 * El suelo se recorta con el stencil: primero se dibuja la tapa (el contorno, tendido sobre el terreno), que marca sus píxeles,
 * y el resto del suelo solo se pinta en los marcados. Así no hay que cortar su geometría ni cambian sus programas, y a pie de
 * calle, donde el suelo tiene que seguir más allá del borde, basta con no recortar.
 */
export class Maqueta {
 readonly raiz = new THREE.Group();
 private suelos: THREE.Material[];

 constructor(contorno: Punto[], terreno: Terreno, m: Materiales) {
  const fondo = Math.min(...contorno.map(p => terreno.cota(...p))) - GRUESO;
  const poner = (g: THREE.BufferGeometry, material: THREE.Material, orden: number) => {
   const x = new THREE.Mesh(g, material);
   x.renderOrder = orden;
   this.raiz.add(x);
   return x;
  };
  const sombra = poner(geometriaPoligonos([[contorno]]), new THREE.MeshBasicMaterial({ color: SOMBRA_MESA, depthWrite: false }), -3);
  sombra.position.set(-45, fondo, 60);
  poner(geometriaPoligonos([[contorno]], terreno), new THREE.MeshBasicMaterial({
   color: SUELO, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp,
  }), -2);
  poner(geometriaCanto(contorno, fondo, terreno), new THREE.MeshToonMaterial({ color: CANTO, gradientMap: m.suelo.gradientMap }), 0);
  this.suelos = [m.calzada, m.suelo, m.peatonal, m.privado, m.cebra];
  for (const x of this.suelos) { x.stencilRef = 1; x.stencilFunc = THREE.EqualStencilFunc; }
  this.raiz.visible = false;
 }

 ver(si: boolean) {
  this.raiz.visible = si;
  for (const x of this.suelos) x.stencilWrite = si;
 }

 destruir() {
  for (const x of this.raiz.children as THREE.Mesh[]) { x.geometry.dispose(); (x.material as THREE.Material).dispose(); }
 }
}
