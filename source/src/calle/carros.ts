// Lo que empuja la gente: el carrito de bebé (que lleva latas, no un bebé) y el carro del barrendero; y lo que llevan en la mano el barrendero y el turista.
// Las formas son de Figuras: se hacen una vez. El carro mira a +z; lo de la mano y la cabeza, como el resto de la gente, a +x.
import * as THREE from 'three';
import type { Atuendo, Figuras } from './figuras.ts';
import { AMARILLO, BLANCO, CANTO, CIELO, CRISTAL, NEGRO, TINTA } from './paleta.ts';
import type { Andar } from './poses.ts';
import type { Carro, Rol } from './transeuntes.ts';

type Piezas = [THREE.BufferGeometry, string][];
const caja = (x: number, y: number, z: number, en: [number, number, number]) => new THREE.BoxGeometry(x, y, z).translate(...en);
const rueda = (r: number, ancho: number, en: [number, number, number]) => new THREE.CylinderGeometry(r, r, ancho, 14).rotateZ(Math.PI / 2).translate(...en);
/** Una barra de `a` a `b`. */
function barra(a: [number, number, number], b: [number, number, number], r: number): THREE.BufferGeometry {
 const de = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(de), l = d.length();
 return new THREE.CylinderGeometry(r, r, l, 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
const VERDE = '#2fb457', VERDE_OSCURO = '#1d6b39', PAJA = '#f3e6b2';

/** El carrito: abierto y con dos latas asomando, para que se vea que no hay nadie dentro. */
const piezasCarrito = (): Piezas => {
 const r: Piezas = [];
 for (const x of [-0.24, 0.24]) {
  r.push([rueda(0.11, 0.05, [x, 0.11, 0.26]), NEGRO], [rueda(0.11, 0.05, [x, 0.11, -0.24]), NEGRO], [barra([x * 0.9, 0.12, 0.26], [x * 0.9, 0.98, -0.5], 0.015), CRISTAL], [barra([x * 0.9, 0.12, -0.24], [x * 0.9, 0.56, 0.1], 0.015), CRISTAL]);
  r.push([caja(0.03, 0.24, 0.66, [x * 0.84, 0.66, 0.02]), CIELO]);
 }
 r.push([barra([-0.22, 0.98, -0.5], [0.22, 0.98, -0.5], 0.022), NEGRO], [caja(0.4, 0.03, 0.66, [0, 0.55, 0.02]), TINTA], [caja(0.4, 0.24, 0.03, [0, 0.66, 0.34]), CIELO], [caja(0.4, 0.24, 0.03, [0, 0.66, -0.3]), CIELO], [caja(0.36, 0.1, 0.4, [0, 0.27, 0]), CANTO]);
 // La capota, a un lado del asiento y abierta hacia quien viene de frente.
 r.push([new THREE.SphereGeometry(0.22, 14, 8, 0, Math.PI, 0, Math.PI / 2).rotateY(Math.PI).scale(1, 1.25, 1.1).translate(0, 0.77, -0.06), TINTA]);
 for (const [x, z, c] of [[-0.08, 0.16, AMARILLO], [0.09, 0.2, '#f96358']] as const) r.push([new THREE.CylinderGeometry(0.05, 0.05, 0.24, 12).translate(x, 0.72, z), c], [new THREE.CylinderGeometry(0.022, 0.03, 0.05, 10).translate(x, 0.865, z), NEGRO]);
 return r;
};
/** El carro del barrendero: dos cubos sobre ruedas, con el asa hacia él. */
const piezasCarro = (): Piezas => {
 const r: Piezas = [[caja(0.56, 0.05, 0.82, [0, 0.24, 0]), CRISTAL], [barra([-0.24, 1, -0.5], [0.24, 1, -0.5], 0.022), NEGRO]];
 for (const x of [-0.27, 0.27]) r.push([rueda(0.17, 0.06, [x, 0.17, -0.22]), NEGRO], [rueda(0.08, 0.05, [x * 0.8, 0.08, 0.34]), NEGRO], [barra([x * 0.88, 0.24, -0.4], [x * 0.88, 1, -0.5], 0.018), CRISTAL]);
 for (const z of [-0.17, 0.2]) r.push([new THREE.CylinderGeometry(0.2, 0.17, 0.66, 14).translate(0, 0.6, z), z < 0 ? VERDE : BLANCO], [new THREE.CylinderGeometry(0.215, 0.215, 0.04, 14).translate(0, 0.94, z), NEGRO]);
 return r;
};

/** El cepillo de frotar la pared: palo y cerdas, desde el puño hacia delante. */
export const piezasCepillo = (): Piezas => [[new THREE.CylinderGeometry(0.014, 0.014, 0.75, 8).rotateZ(-Math.PI / 2).translate(0.2, 0, 0), CANTO], [caja(0.05, 0.1, 0.26, [0.59, 0, 0]), TINTA], [caja(0.05, 0.08, 0.24, [0.635, 0, 0]), BLANCO]];
/** La cámara de fotos, delante de la cara. */
export const piezasCamara = (): Piezas => [[caja(0.07, 0.1, 0.16, [0, 0, 0]), NEGRO], [new THREE.CylinderGeometry(0.038, 0.042, 0.08, 12).rotateZ(-Math.PI / 2).translate(0.07, -0.005, 0), CRISTAL], [caja(0.04, 0.035, 0.05, [0, 0.065, 0]), CANTO]];
/** Medido desde el hueso de la cabeza, como las de figuras.ts. */
export const piezasSombrero = (): Piezas => [[new THREE.CylinderGeometry(0.2, 0.21, 0.014, 18).translate(0, 0.235, 0), PAJA], [new THREE.CylinderGeometry(0.095, 0.113, 0.1, 16).translate(0, 0.285, 0), PAJA], [new THREE.CylinderGeometry(0.114, 0.116, 0.025, 16).translate(0, 0.25, 0), TINTA]];

/** Cómo se viste y cómo anda quien tiene un papel; lo que no se dice, lo de su figura. */
export const DE_ROL: Partial<Record<Rol, { atuendo?: Atuendo; cabeza?: string; andar?: Partial<Andar>; sinNada?: true }>> = {
 carrito: { andar: { manos: 'carro' }, sinNada: true },
 barrendero: { atuendo: { piel: '#b98a68', arriba: VERDE, manga: 1, abajo: VERDE_OSCURO, pernera: 1, zapato: NEGRO }, cabeza: 'gorra', andar: { manos: 'carro', zancada: 0.84, brazos: 0 }, sinNada: true },
 turista: { atuendo: { piel: '#f0d6bd', arriba: '#f96358', manga: 0.4, abajo: PAJA, pernera: 0.46, zapato: BLANCO }, cabeza: 'corto', andar: { zancada: 0.9 }, sinNada: true },
};

/** Los dos carros en la escena: nunca hay más de uno de cada. */
export class DibujoCarros {
 readonly grupo = new THREE.Group();
 private mallas: Record<'carrito' | 'barrendero', THREE.Mesh>;
 constructor(f: Figuras) {
  const malla = (nombre: string, hacer: () => Piezas) => { const m = new THREE.Mesh(f.suelta(nombre, hacer), f.cosas); m.name = nombre; m.castShadow = true; m.receiveShadow = true; m.visible = false; m.rotation.order = 'YXZ'; this.grupo.add(m); return m; };
  this.mallas = { carrito: malla('carrito', piezasCarrito), barrendero: malla('carro', piezasCarro) };
  this.grupo.name = 'carros';
 }
 /** Los que se ven ahora. */
 poner(l: readonly { rol: 'carrito' | 'barrendero'; carro: Carro }[]): void {
  for (const rol of ['carrito', 'barrendero'] as const) {
   const m = this.mallas[rol], c = l.find(x => x.rol === rol)?.carro;
   if (!(m.visible = !!c)) continue;
   // Volcado, de costado: gira sobre las ruedas de un lado.
   const k = c!.vuelca, a = (k * Math.PI) / 2.1;
   m.rotation.set(0, c!.rumbo, a);
   m.position.set(c!.p[0], c!.y + 0.24 * Math.sin(a), c!.p[1]);
  }
 }
 get todas(): THREE.Object3D[] { return Object.values(this.mallas); }
}
