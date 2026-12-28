// Un policía ficticio en la escena: el muñeco del jugador con gorra y porra. Sin escudos ni nombres.
import * as THREE from 'three';
import { dosTonos } from './estilo.ts';
import type { Muneco } from './muneco.ts';
import type { Agente } from './persecucion.ts';
import { ABIERTOS } from './cuerpo.ts';
import { Animador, posePorra } from './poses.ts';

const UNIFORME = '#9db0ec';
/** El del vigilante de un recinto: que no se confunda con la policía. */
export const UNIFORME_VIGILANTE = '#c9a36a';
/** El eje en que la porra gira dentro de la mano (el del codo). */
const BISAGRA = new THREE.Vector3(0, Math.sin(ABIERTOS), Math.cos(ABIERTOS));

function pieza(en: THREE.Group, g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number]) {
 const x = new THREE.Mesh(g, m);
 x.position.set(...p);
 x.castShadow = true;
 en.add(x);
}

/** La porra, para colgarla del hueso de la mano derecha. */
export function crearPorra(m: THREE.Material): THREE.Group {
 const porra = new THREE.Group();
 porra.name = 'porra';
 pieza(porra, new THREE.CylinderGeometry(0.019, 0.024, 0.52, 10).rotateZ(-Math.PI / 2), m, [0.17, 0, 0]);
 pieza(porra, new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10).rotateZ(-Math.PI / 2), m, [0.03, 0, 0]);
 porra.position.set(0.02, -0.05, 0.045);
 return porra;
}
/** Al golpear, la porra se alarga con el brazo. */
export const girarPorra = (porra: THREE.Group, golpe: number) => { porra.quaternion.setFromAxisAngle(BISAGRA, -1.1 * golpe); };

export class Policia {
 readonly muneco: Muneco;
 private animador = new Animador();
 private cosas: THREE.Object3D[] = [];
 private porra: THREE.Group;
 private materiales: THREE.Material[] = [];

 constructor(jugador: Muneco, tinta: string, uniforme = UNIFORME) {
  const toon = (color: string) => { const m = new THREE.MeshToonMaterial({ color, gradientMap: dosTonos() }); this.materiales.push(m); return m; };
  this.muneco = jugador.gemelo(toon(uniforme));
  this.muneco.grupo.name = 'policia';
  const azul = toon(tinta), blanco = toon('#ffffff');
  // Las piezas se miden desde el hueso: la cabeza empieza a 1,47 m y su centro está 18 cm más arriba. Miran a +x.
  const gorra = new THREE.Group();
  gorra.name = 'gorra';
  pieza(gorra, new THREE.CylinderGeometry(0.112, 0.108, 0.05, 20), blanco, [0, 0, 0]);
  pieza(gorra, new THREE.CylinderGeometry(0.165, 0.118, 0.065, 20), azul, [-0.005, 0.057, 0]);
  pieza(gorra, new THREE.CylinderGeometry(0.1, 0.1, 0.014, 20).scale(0.95, 1, 1), azul, [0.07, -0.02, 0]);
  gorra.position.set(0.006, 0.232, 0);
  gorra.rotation.z = -0.08;
  this.muneco.hueso('cabeza').add(gorra);
  const porra = this.porra = crearPorra(azul);
  this.muneco.hueso('manoD').add(porra);
  this.cosas.push(gorra, porra);
 }

 get grupo(): THREE.Group { return this.muneco.grupo; }

 poner(a: Agente, dt: number): void {
  const pose = this.animador.avanzar({ velocidad: Math.hypot(a.v[0], a.v[1]), vy: a.vy, estado: a.estado, t: a.t }, dt);
  this.muneco.poner(posePorra(pose, a.porra, a.golpe));
  girarPorra(this.porra, a.golpe);
  this.muneco.colocar([a.p[0], a.y, a.p[1]], a.rumbo);
 }

 /** Pegado a la cámara se desvanece, para no tapar la vista. */
 opacidad(o: number): void {
  this.muneco.opacidad(o);
  for (const x of this.cosas) x.visible = o > 0.5;
 }

 dispose(): void {
  for (const c of this.cosas) c.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  this.muneco.dispose();
  for (const m of this.materiales) m.dispose();
 }
}
