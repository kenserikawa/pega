// El coche de la patrulla ficticia: cajas con el estilo de tinta de la ciudad, una franja y dos luces. Sin escudos ni nombres.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { BORDILLO } from '../../datos/lib/plano.ts';
import { dosTonos } from './estilo.ts';
import { LLANO, type Terreno } from './terreno.ts';

const RADIO_RUEDA = 0.32;
const RUEDAS = { x: 0.82, z: 1.35 };        // del centro del coche a cada rueda
const PARPADEO = 250;                       // ms por lado
const ENCENDIDAS = ['#d3122c', '#1a3fd6'], APAGADA = '#e3e3ea'; // roja y azul

/** Cuánto queda por debajo de la acera el suelo de un sitio: BORDILLO en la calzada y 0 en una calle peatonal (hondoEn, en mundo.ts). */
export type Hondo = (p: Punto) => number;
export const EN_CALZADA: Hondo = () => BORDILLO;

/** Pone un coche en el suelo, inclinado como la cuesta: cada rueda, a la altura del terreno que pisa, y cada eje, a la del suelo de su sitio. */
export function asentar(grupo: THREE.Group, terreno: Terreno, e: { p: Punto; rumbo: number }, hondo: Hondo = EN_CALZADA): void {
 const s = Math.sin(e.rumbo), c = Math.cos(e.rumbo), { x, z } = RUEDAS;
 const alto = (lado: number, frente: number) => terreno.cota(e.p[0] + c * lado + s * frente, e.p[1] - s * lado + c * frente);
 const baja = (frente: number) => hondo([e.p[0] + s * frente, e.p[1] + c * frente]), delante = baja(z), detras = baja(-z);
 const [di, dd, ti, td] = [alto(x, z) - delante, alto(-x, z) - delante, alto(x, -z) - detras, alto(-x, -z) - detras];
 const frente = new THREE.Vector3(s, (di + dd - ti - td) / (4 * z), c), lado = new THREE.Vector3(c, (di + ti - dd - td) / (4 * x), -s);
 const arriba = frente.clone().cross(lado).normalize();
 frente.normalize();
 grupo.position.set(e.p[0], (di + dd + ti + td) / 4, e.p[1]);
 grupo.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(lado.crossVectors(arriba, frente), arriba, frente));
}

export class Coche {
 readonly grupo = new THREE.Group();
 private luces: THREE.MeshBasicMaterial[] = [];
 private tinta: THREE.MeshBasicMaterial;
 private blanco = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: dosTonos() });

 private terreno: Terreno;
 private hondo: Hondo;

 constructor(tinta: string, terreno: Terreno = LLANO, hondo: Hondo = EN_CALZADA) {
  this.terreno = terreno;
  this.hondo = hondo;
  this.grupo.name = 'patrulla';
  this.tinta = new THREE.MeshBasicMaterial({ color: tinta });
  // Mira hacia +z, con el suelo en y = 0.
  this.pieza('cuerpo', new THREE.BoxGeometry(1.8, 0.62, 4.3), this.blanco, [0, 0.65, 0]);
  this.pieza('cabina', new THREE.BoxGeometry(1.6, 0.52, 2.2), this.blanco, [0, 1.22, -0.25]);
  this.pieza('franja', new THREE.BoxGeometry(1.83, 0.14, 4.0), this.tinta, [0, 0.72, 0]);
  this.pieza('cristal', new THREE.BoxGeometry(1.63, 0.3, 1.9), this.tinta, [0, 1.24, -0.25]);
  const rueda = new THREE.CylinderGeometry(RADIO_RUEDA, RADIO_RUEDA, 0.22, 14).rotateZ(Math.PI / 2);
  for (const x of [-RUEDAS.x, RUEDAS.x]) for (const z of [-RUEDAS.z, RUEDAS.z]) this.pieza('rueda', rueda, this.tinta, [x, RADIO_RUEDA, z]);
  for (const [nombre, x] of [['luzI', 0.38], ['luzD', -0.38]] as const) {
   const m = new THREE.MeshBasicMaterial({ color: APAGADA });
   this.luces.push(m);
   this.pieza(nombre, new THREE.BoxGeometry(0.66, 0.2, 0.32), m, [x, 1.58, -0.2]);
  }
 }

 /** Lo coloca en el suelo, inclinado como la cuesta; `ahora` en ms, para las luces (con `parpadea` a false, las dos encendidas y fijas). */
 poner(e: { p: Punto; rumbo: number }, ahora: number, parpadea: boolean): void {
  asentar(this.grupo, this.terreno, e, this.hondo);
  const cual = Math.floor(ahora / PARPADEO) % 2;
  this.luces.forEach((m, k) => m.color.set(!parpadea || k === cual ? ENCENDIDAS[k] : APAGADA));
 }

 dispose(): void {
  this.grupo.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  for (const m of [this.blanco, this.tinta, ...this.luces]) m.dispose();
 }

 private pieza(nombre: string, g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number]) {
  const x = new THREE.Mesh(g, m);
  x.name = nombre;
  x.position.set(...p);
  x.castShadow = true;
  this.grupo.add(x);
 }
}
