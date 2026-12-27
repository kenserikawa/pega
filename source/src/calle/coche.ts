// El coche de la patrulla ficticia: cajas con el estilo de tinta de la ciudad, una franja y dos luces. Sin escudos ni nombres.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { BORDILLO } from '../../datos/lib/plano.ts';
import { dosTonos } from './estilo.ts';

const RADIO_RUEDA = 0.32;
const PARPADEO = 250;                       // ms por lado
const ENCENDIDA = '#ff5a36', APAGADA = '#f3d9d2';

export class Coche {
 readonly grupo = new THREE.Group();
 private luces: THREE.MeshBasicMaterial[] = [];
 private tinta: THREE.MeshBasicMaterial;
 private blanco = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: dosTonos() });

 constructor(tinta: string) {
  this.grupo.name = 'patrulla';
  this.tinta = new THREE.MeshBasicMaterial({ color: tinta });
  // Mira hacia +z, con el suelo en y = 0.
  this.pieza('cuerpo', new THREE.BoxGeometry(1.8, 0.62, 4.3), this.blanco, [0, 0.65, 0]);
  this.pieza('cabina', new THREE.BoxGeometry(1.6, 0.52, 2.2), this.blanco, [0, 1.22, -0.25]);
  this.pieza('franja', new THREE.BoxGeometry(1.83, 0.14, 4.0), this.tinta, [0, 0.72, 0]);
  this.pieza('cristal', new THREE.BoxGeometry(1.63, 0.3, 1.9), this.tinta, [0, 1.24, -0.25]);
  const rueda = new THREE.CylinderGeometry(RADIO_RUEDA, RADIO_RUEDA, 0.22, 14).rotateZ(Math.PI / 2);
  for (const x of [-0.82, 0.82]) for (const z of [-1.35, 1.35]) this.pieza('rueda', rueda, this.tinta, [x, RADIO_RUEDA, z]);
  for (const [nombre, x] of [['luzI', 0.38], ['luzD', -0.38]] as const) {
   const m = new THREE.MeshBasicMaterial({ color: APAGADA });
   this.luces.push(m);
   this.pieza(nombre, new THREE.BoxGeometry(0.66, 0.2, 0.32), m, [x, 1.58, -0.2]);
  }
 }

 /** Lo coloca en la calzada; `ahora` en ms, para las luces (con `parpadea` a false, las dos encendidas y fijas). */
 poner(e: { p: Punto; rumbo: number }, ahora: number, parpadea: boolean): void {
  this.grupo.position.set(e.p[0], -BORDILLO, e.p[1]);
  this.grupo.rotation.y = e.rumbo;
  const cual = Math.floor(ahora / PARPADEO) % 2;
  this.luces.forEach((m, k) => m.color.set(!parpadea || k === cual ? ENCENDIDA : APAGADA));
 }

 ponerTinta(tinta: string): void { this.tinta.color.set(tinta); }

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
