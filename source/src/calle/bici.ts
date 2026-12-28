// Las bicis que hay por el barrio: amarillas, como todo lo que se puede usar. Todas a la vez en tres dibujos: cuadros, ruedas y pedales.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { dosTonos } from './estilo.ts';
import { unirColor } from './figuras.ts';
import { libre, type Mundo } from './mundo.ts';
import { AMARILLO, NEGRO } from './paleta.ts';
import { BICI } from './poses.ts';

/** `tirada`: en el suelo, de lado, tras un golpe. */
export type Bici = { p: Punto; rumbo: number; tirada?: boolean };
/** Lo que cambia en la que se lleva: lo tumbada que va, la cuesta, y las vueltas de sus ruedas y sus pedales. */
export type Montada = { cual: number; ladeo: number; cuesta: number; vueltas: number; pedal: number };

const VISTA = 140;                    // m: más lejos no se dibujan
const PATA = 0.12;                    // rad que se vence sobre la pata de cabra
type V3 = [number, number, number];
/** Un tubo de a a b. */
export function tubo(a: V3, b: V3, r: number): THREE.BufferGeometry {
 const de = new THREE.Vector3(...a), va = new THREE.Vector3(...b).sub(de), l = va.length();
 return new THREE.CylinderGeometry(r, r, l, 8).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), va.normalize())).translate(...a);
}
const { radio: R, delante: D, detras: T, eje: [EZ, EY], biela: B, manillar: [MZ, MY], sillin: S } = BICI;

function cuadro(): THREE.BufferGeometry {
 const pipa: V3 = [0, 0.86, MZ - 0.02], bajo: V3 = [0, 0.7, MZ + 0.03], caja: V3 = [0, EY, EZ], silla: V3 = [0, S - 0.12, -0.05], y = 0.016;
 const lado = (x: number): [THREE.BufferGeometry, string][] => [
  [tubo([x, EY, EZ - 0.02], [x * 1.4, R, -T], 0.011), AMARILLO], [tubo([x * 0.6, S - 0.2, -0.03], [x * 1.4, R, -T], 0.01), AMARILLO],
  [tubo([x * 0.9, 0.68, MZ + 0.035], [x * 1.2, R, D], 0.014), AMARILLO],
  [tubo([x * 1.2, MY, MZ - 0.02], [x * 6.4, MY, MZ - 0.05], 0.013), NEGRO], [tubo([x * 4.2, MY, MZ - 0.04], [x * 6.8, MY, MZ - 0.055], 0.02), NEGRO],
 ];
 return unirColor([
  [tubo(caja, silla, y), AMARILLO], [tubo(caja, bajo, 0.02), AMARILLO], [tubo([0, S - 0.2, -0.03], pipa, y), AMARILLO], [tubo(bajo, [0, MY, MZ - 0.03], 0.018), AMARILLO],
  ...lado(0.04), ...lado(-0.04),
  [new THREE.BoxGeometry(0.15, 0.05, 0.25).translate(0, S - 0.09, -0.06), NEGRO],
  // El cesto, delante: de lejos dice que es una bici de la calle y no un trasto.
  [new THREE.BoxGeometry(0.3, 0.2, 0.22).translate(0, MY - 0.13, MZ + 0.17), NEGRO],
 ]);
}
/** La pata de cabra: solo en las que están paradas. */
const pata = () => unirColor([[tubo([0.05, EY, 0.02], [0.17, 0.02, -0.06], 0.009), NEGRO]]);
const rueda = () => unirColor([
 [new THREE.TorusGeometry(R - 0.02, 0.02, 6, 24).rotateY(Math.PI / 2), NEGRO],
 [new THREE.CylinderGeometry(0.03, 0.03, 0.07, 8).rotateZ(Math.PI / 2), NEGRO],
 ...[0, 1, 2, 3].map((k): [THREE.BufferGeometry, string] => [new THREE.CylinderGeometry(0.004, 0.004, 2 * R - 0.05, 4).rotateX((k * Math.PI) / 4), NEGRO]),
]);
const pedales = () => unirColor([
 [new THREE.CylinderGeometry(0.075, 0.075, 0.012, 14).rotateZ(Math.PI / 2).translate(-0.05, 0, 0), NEGRO],
 ...[1, -1].flatMap((s): [THREE.BufferGeometry, string][] => [[tubo([s * 0.06, 0, 0], [s * 0.07, 0, s * B], 0.012), NEGRO], [new THREE.BoxGeometry(0.09, 0.02, 0.08).translate(s * 0.115, 0, s * B), NEGRO]]),
]);

export class Bicis {
 readonly grupo = new THREE.Group();
 private material = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: dosTonos() });
 private cuadros: THREE.InstancedMesh; private ruedas: THREE.InstancedMesh; private pedales: THREE.InstancedMesh; private patas: THREE.InstancedMesh;

 constructor(cuantas: number) {
  this.grupo.name = 'bicis';
  const malla = (g: THREE.BufferGeometry, n: number, nombre: string) => {
   const x = new THREE.InstancedMesh(g, this.material, n);
   x.name = nombre; x.castShadow = true; x.frustumCulled = false; x.count = 0;
   this.grupo.add(x);
   return x;
  };
  this.cuadros = malla(cuadro(), cuantas, 'cuadros'); this.ruedas = malla(rueda(), cuantas * 2, 'ruedas'); this.pedales = malla(pedales(), cuantas, 'pedales'); this.patas = malla(pata(), cuantas, 'patas');
 }

 /** Las que hay cerca de `yo`, sobre el suelo (`alto`). */
 poner(bicis: readonly Bici[], yo: Punto, alto: (p: Punto) => number, montada: Montada | null): void {
  const base = new THREE.Matrix4(), m = new THREE.Matrix4(), l = new THREE.Matrix4(), e = new THREE.Euler();
  let n = 0, quietas = 0;
  bicis.forEach((b, i) => {
   if (Math.hypot(b.p[0] - yo[0], b.p[1] - yo[1]) > VISTA) return;
   const x = montada?.cual === i ? montada : null, s = Math.sin(b.rumbo), c = Math.cos(b.rumbo);
   const cuesta = x ? x.cuesta : Math.atan2(alto([b.p[0] + s * D, b.p[1] + c * D]) - alto([b.p[0] - s * T, b.p[1] - c * T]), D + T);
   base.makeRotationFromEuler(e.set(-cuesta, b.rumbo, x ? x.ladeo : b.tirada ? -1.42 : -PATA, 'YXZ')).setPosition(b.p[0], alto(b.p) + (b.tirada ? 0.08 : 0), b.p[1]);
   this.cuadros.setMatrixAt(n, base);
   if (!x && !b.tirada) this.patas.setMatrixAt(quietas++, base);
   this.pedales.setMatrixAt(n, m.multiplyMatrices(base, l.makeRotationX(x?.pedal ?? 0.4).setPosition(0, EY, EZ)));
   for (const [k, z] of [[0, D], [1, -T]]) this.ruedas.setMatrixAt(2 * n + k, m.multiplyMatrices(base, l.makeRotationX(x?.vueltas ?? i).setPosition(0, R, z)));
   n++;
  });
  this.cuadros.count = this.pedales.count = n; this.ruedas.count = 2 * n; this.patas.count = quietas;
  for (const x of [this.cuadros, this.ruedas, this.pedales, this.patas]) { x.visible = x.count > 0; x.instanceMatrix.needsUpdate = true; }
 }

 dispose(): void {
  for (const x of [this.cuadros, this.ruedas, this.pedales, this.patas]) { x.geometry.dispose(); x.dispose(); }
  this.material.dispose();
 }
}

/** La bici que se tiene a mano; null si no hay ninguna. */
export function biciCerca(bicis: readonly Bici[], p: Punto): number | null {
 let r: number | null = null, d = AJUSTES.bici.alcance;
 bicis.forEach((b, i) => { const x = Math.hypot(b.p[0] - p[0], b.p[1] - p[1]); if (x <= d) { d = x; r = i; } });
 return r;
}
/** Un sitio libre a un lado de `p` yendo hacia `rumbo`: dónde se pone el pie al bajar, o dónde cae la bici. El mismo `p`, si no hay. */
export function alLado(m: Mundo, p: Punto, rumbo: number, metros = 0.6): Punto {
 for (const s of [1, -1]) {
  const q = (d: number): Punto => [p[0] + Math.cos(rumbo) * s * d, p[1] - Math.sin(rumbo) * s * d];
  // También a medio camino: que no quede al otro lado de una reja.
  if (libre(m, q(metros)) && libre(m, q(metros / 2))) return q(metros);
 }
 return [p[0], p[1]];
}
