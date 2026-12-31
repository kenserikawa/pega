// El tubo por el que sale la pintura del extintor, con su manguera. Visto de lejos va en la mano derecha del muñeco; pintando por sus ojos se
// ve solo eso: una mano y el tubo, abajo a la derecha, apuntando a lo que se pinta. El chorro en el aire no se dibuja.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.ts';
import { unirColor } from './figuras.ts';
import { NEGRO, ROJO } from './paleta.ts';

const Y = new THREE.Vector3(0, 1, 0), COLA = -0.055, AGARRE = 0.02, PUNTA = 0.27, ROCE = 0.05; // ROCE: lo que queda del tubo a la pared
const cil = (r: number, r2: number, de: number, a: number, lados = 10) => new THREE.CylinderGeometry(r2, r, a - de, lados).translate(0, (de + a) / 2, 0);
/** Apunta a +y, con el agarre en el origen; +z es arriba. */
export const formaBoquilla = (): THREE.BufferGeometry => unirColor([[cil(0.016, 0.016, COLA, 0.15), NEGRO], [cil(0.023, 0.023, 0.1, 0.125), ROJO], [cil(0.019, 0.034, 0.15, 0.27), NEGRO]]);
/** La mano que la agarra y el antebrazo, del color del muñeco. */
export function formaMano(color: string): THREE.BufferGeometry {
 const dedo = (y: number, r: number) => new THREE.CapsuleGeometry(r, 0.036, 3, 8).rotateZ(Math.PI / 2 + 0.12).translate(-0.004, y, 0.021);
 const antebrazo = new THREE.CylinderGeometry(0.031, 0.043, 0.4, 10).translate(0, -0.2, 0).rotateX(0.62).rotateZ(0.2).translate(0.014, -0.02, -0.03);
 return unirColor([
  ...[[-0.03, 0.0115], [-0.008, 0.0125], [0.0155, 0.0125], [0.039, 0.012]].map(([y, r]): [THREE.BufferGeometry, string] => [dedo(y, r), color]),
  [new THREE.SphereGeometry(0.04, 12, 8).scale(0.95, 1.2, 0.72).translate(0.008, 0, -0.018), color],
  [new THREE.CapsuleGeometry(0.0125, 0.045, 3, 8).rotateZ(-0.25).translate(-0.03, 0.035, 0.004), color], // el pulgar, hacia delante
  [antebrazo, color],
 ]);
}

const ANILLOS = 14, LADOS = 7;
const p = new THREE.Vector3(), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), cola = new THREE.Vector3(), en = new THREE.Vector3(), sale = new THREE.Vector3(), arriba = new THREE.Vector3(), base = new THREE.Matrix4();

export class Boquilla {
 readonly grupo = new THREE.Group();
 readonly tubo: THREE.Mesh;
 readonly mano: THREE.Mesh;
 readonly manguera: THREE.Mesh;

 constructor(material: THREE.Material, piel: string) {
  this.tubo = new THREE.Mesh(formaBoquilla(), material);
  this.mano = new THREE.Mesh(formaMano(piel), material);
  const g = new THREE.BufferGeometry(), n = (ANILLOS + 1) * LADOS, indices: number[] = [], negro = new THREE.Color(NEGRO);
  for (let i = 0; i < ANILLOS; i++) for (let j = 0; j < LADOS; j++) { const k = i * LADOS + j, m = i * LADOS + (j + 1) % LADOS; indices.push(k, m, k + LADOS, m, m + LADOS, k + LADOS); }
  g.setIndex(indices);
  for (const x of ['position', 'normal']) g.setAttribute(x, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => negro.toArray()[i % 3]), 3));
  this.manguera = new THREE.Mesh(g, material);
  this.manguera.frustumCulled = false; // se rehace en cada fotograma
  this.grupo.name = 'boquilla'; this.tubo.name = 'tubo'; this.mano.name = 'manoVista'; this.manguera.name = 'manguera';
  this.grupo.add(this.tubo, this.mano, this.manguera);
  this.grupo.visible = false;
 }

 /** El tubo, agarrado en `en` y apuntando a `a`; `arriba`, hacia dónde queda el dorso de la mano. */
 private colocar(en: THREE.Vector3, haciaDonde: THREE.Vector3, arriba: THREE.Vector3, escala: number): void {
  t.copy(haciaDonde).sub(en).normalize();
  a.crossVectors(t, arriba).normalize(); b.crossVectors(a, t);
  this.tubo.quaternion.setFromRotationMatrix(base.makeBasis(a, t, b));
  this.tubo.position.copy(en); this.tubo.scale.setScalar(escala);
  this.mano.quaternion.copy(this.tubo.quaternion); this.mano.position.copy(en); this.mano.scale.setScalar(escala);
 }

 /** En la mano del muñeco (`puno`, su centro), con la manguera hasta el extintor (`sale`). Todo, en el mundo. `pared`: los metros del puño a la pared; si el tubo no cabe, encoge. */
 enSuMano(puno: THREE.Vector3, meta: THREE.Vector3, sale: THREE.Vector3, pared: number): void {
  this.colocar(puno, meta, Y, Math.max(0.35, Math.min(1.25, (pared - ROCE) / PUNTA)));
  this.tender(sale, 0.012, 0.35);
  this.mano.visible = false; this.tubo.castShadow = this.manguera.castShadow = true;
  this.grupo.visible = true;
 }

 /** Por sus ojos: pegada a la cámara, abajo a la derecha. `pared`: los metros de la cámara a la pared; `mece`, de −1 a 1. */
 anteLosOjos(camara: THREE.PerspectiveCamera, meta: THREE.Vector3, pared: number, mece: number): void {
  const { en: [x, y], fondo: f, escala, balanceo } = AJUSTES.extintor.mano, t = Math.tan((camara.fov * Math.PI) / 360), entera = escala * Math.min(1, 0.45 + camara.aspect * 0.4);
  // En una pantalla de pie todo es más estrecho: la mano, también, para no tapar el centro.
  // Con la pared encima, todo más pequeño y más cerca: en la pantalla se ve igual y no se mete en ella.
  const k = Math.min(1, (pared - ROCE) / (f * Math.hypot(1, x * t * camara.aspect, y * t) + PUNTA * entera)), s = entera * k, fondo = f * k, alto = t * fondo, ancho = alto * camara.aspect, q = camara.quaternion;
  en.set(x * ancho, y * alto + mece * balanceo * k, -fondo).applyQuaternion(q).add(camara.position);
  this.colocar(en, meta, arriba.set(0, 1, 0).applyQuaternion(q), s);
  sale.set(x * ancho - 0.09 * s, -1.6 * alto, -fondo * 0.95).applyQuaternion(q).add(camara.position);
  this.tender(sale, 0.013 * s, 0.11 * s);
  this.mano.visible = true; this.tubo.castShadow = this.manguera.castShadow = false;
  this.grupo.visible = true;
 }

 /** La manguera, de `sale` a la cola del tubo, con su curva: cuelga y entra en él por detrás. */
 private tender(sale: THREE.Vector3, r: number, cuelga: number): void {
  const s = this.tubo.scale.x, g = this.manguera.geometry;
  cola.set(0, (COLA + AGARRE) * s, 0).applyQuaternion(this.tubo.quaternion).add(this.tubo.position);
  t.set(0, 1, 0).applyQuaternion(this.tubo.quaternion);
  c2.copy(cola).addScaledVector(t, -cuelga); c2.y -= cuelga * 0.3;
  c1.copy(sale); c1.y += cuelga * 0.2;
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
  for (let i = 0; i <= ANILLOS; i++) {
   const k = i / ANILLOS, l = 1 - k;
   p.set(0, 0, 0).addScaledVector(sale, l * l * l).addScaledVector(c1, 3 * l * l * k).addScaledVector(c2, 3 * l * k * k).addScaledVector(cola, k * k * k);
   t.set(0, 0, 0).addScaledVector(b.copy(c1).sub(sale), l * l).addScaledVector(b.copy(c2).sub(c1), 2 * l * k).addScaledVector(b.copy(cola).sub(c2), k * k).normalize();
   a.set(t.z, 0, -t.x); if (a.lengthSq() < 1e-6) a.set(1, 0, 0); a.normalize(); b.crossVectors(t, a);
   for (let j = 0; j < LADOS; j++) {
    const w = (j / LADOS) * 2 * Math.PI, x = Math.cos(w), y = Math.sin(w), nx = a.x * x + b.x * y, ny = a.y * x + b.y * y, nz = a.z * x + b.z * y, m = i * LADOS + j;
    nor.setXYZ(m, nx, ny, nz); pos.setXYZ(m, p.x + nx * r, p.y + ny * r, p.z + nz * r);
   }
  }
  pos.needsUpdate = nor.needsUpdate = true;
 }

 quitar(): void { this.grupo.visible = false; }
 dispose(): void { this.grupo.removeFromParent(); for (const m of [this.tubo, this.mano, this.manguera]) m.geometry.dispose(); (this.tubo.material as THREE.Material).dispose(); }
}
