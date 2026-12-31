// Un policía ficticio en la escena: el muñeco del jugador con gorra y porra. Sin escudos ni nombres.
// La gorra y la porra se hacen una vez y son de todos (Figuras).
import * as THREE from 'three';
import { dosTonos } from './estilo.ts';
import type { Muneco } from './muneco.ts';
import type { Agente } from './persecucion.ts';
import { ABIERTOS } from './cuerpo.ts';
import { CRISTAL, TINTA } from './paleta.ts';
import { figurasDe } from './figuras.ts';
import type { Alrededor } from './trapo.ts';
import { Tumbado } from './tumbado.ts';
import { Animador, mezclarPoses, poseAturdido, poseColgado, poseMoto, posePorra, poseSubida, poseTrepar } from './poses.ts';
import { posturaSubida } from './vertical.ts';

const UNIFORME = '#9db0ec';
/** El del vigilante de un recinto: que no se confunda con la policía. */
export const UNIFORME_VIGILANTE = '#c9a36a';
/** El del guardia del metro: de negro y con chaleco. No es el amarillo vivo de lo que se puede tocar en el juego. */
export const UNIFORME_GUARDIA = '#34343f';
const piezasChaleco = (): [THREE.BufferGeometry, string][] => {
 const aro = (r: number, alto: number, y: number, color: string): [THREE.BufferGeometry, string] => [new THREE.CylinderGeometry(r, r * 1.02, alto, 16).scale(1, 1, 1.22).translate(0, y, 0), color];
 return [aro(0.126, 0.36, -0.03, '#c08a1e'), aro(0.129, 0.035, -0.02, '#ffffff'), aro(0.129, 0.035, -0.12, '#ffffff')];
};
/** El eje en que la porra gira dentro de la mano (el del codo). */
const BISAGRA = new THREE.Vector3(0, Math.sin(ABIERTOS), Math.cos(ABIERTOS));

/** La porra, en una pieza, y dónde va dentro de la mano derecha. */
export const piezasPorra = (): [THREE.BufferGeometry, string][] => [
 [new THREE.CylinderGeometry(0.019, 0.024, 0.52, 10).rotateZ(-Math.PI / 2).translate(0.17, 0, 0), TINTA],
 [new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10).rotateZ(-Math.PI / 2).translate(0.03, 0, 0), TINTA],
];
export const SITIO_PORRA = [0.02, -0.05, 0.045] as const;
/** La gorra de plato, en una pieza: la banda blanca, el plato y la visera. Se mide desde el hueso de la cabeza (a 1,47 m) y mira a +x. */
const piezasGorra = (): [THREE.BufferGeometry, string][] => {
 const en = (g: THREE.BufferGeometry, y: number, x = 0) => g.translate(x, y, 0).rotateZ(-0.08).translate(0.006, 0.232, 0);
 return [
  [en(new THREE.CylinderGeometry(0.112, 0.108, 0.05, 20), 0), '#ffffff'],
  [en(new THREE.CylinderGeometry(0.165, 0.118, 0.065, 20), 0.057, -0.005), TINTA],
  [en(new THREE.CylinderGeometry(0.1, 0.1, 0.014, 20).scale(0.95, 1, 1), -0.02, 0.07), TINTA],
 ];
};
/** El casco de quien viene en moto, en el sitio de la gorra. */
const piezasCasco = (): [THREE.BufferGeometry, string][] => [
 [new THREE.SphereGeometry(0.135, 18, 12, 0, 2 * Math.PI, 0, Math.PI * 0.72).rotateZ(0.25).translate(-0.004, 0.185, 0), '#ffffff'],
 [new THREE.SphereGeometry(0.139, 14, 6, Math.PI * 0.68, Math.PI * 0.64, Math.PI * 0.36, Math.PI * 0.2).translate(-0.004, 0.185, 0), CRISTAL],
 [new THREE.TorusGeometry(0.137, 0.008, 5, 20, Math.PI).rotateY(0).translate(-0.004, 0.187, 0), TINTA],
];
const A_LOMOS = poseMoto();
/** Al golpear, la porra se alarga con el brazo. */
export const girarPorra = (porra: THREE.Object3D, golpe: number) => { porra.quaternion.setFromAxisAngle(BISAGRA, -1.1 * golpe); };

export class Policia {
 readonly muneco: Muneco;
 private animador = new Animador();
 /** Lo aturdido que se le ve (de 0 a 1) y su reloj, para tambalearse. */
 private mareo = 0;
 private reloj = 0;
 private caida = new Tumbado();
 private cosas: THREE.Object3D[] = [];
 private porra: THREE.Mesh;
 private gorra: THREE.Mesh;
 private casco: THREE.Mesh;
 private motorista = false;
 private monta = 0;
 private uniforme: THREE.MeshToonMaterial;

 constructor(jugador: Muneco, color = UNIFORME) {
  const f = figurasDe(jugador);
  this.uniforme = new THREE.MeshToonMaterial({ color, gradientMap: dosTonos() });
  this.muneco = jugador.gemelo(this.uniforme);
  this.muneco.grupo.name = 'policia';
  // La gorra y la porra son las mismas para todos los policías, cada una un solo dibujo.
  const gorra = this.gorra = new THREE.Mesh(f.suelta('gorra', piezasGorra), f.cosas), casco = this.casco = new THREE.Mesh(f.suelta('casco', piezasCasco), f.cosas);
  casco.name = 'casco'; casco.visible = false;
  gorra.name = 'gorra';
  const porra = this.porra = new THREE.Mesh(f.suelta('porra', piezasPorra), f.cosas);
  porra.name = 'porra';
  porra.position.set(...SITIO_PORRA);
  gorra.castShadow = casco.castShadow = porra.castShadow = true;
  this.muneco.hueso('cabeza').add(gorra, casco);
  this.muneco.hueso('manoD').add(porra);
  this.cosas.push(gorra, casco, porra);
  if (color === UNIFORME_GUARDIA) {
   const chaleco = new THREE.Mesh(f.suelta('chaleco', piezasChaleco), f.cosas);
   chaleco.name = 'chaleco'; chaleco.castShadow = true;
   this.muneco.hueso('pecho').add(chaleco);
   this.cosas.push(chaleco);
  }
 }

 get grupo(): THREE.Group { return this.muneco.grupo; }

 /** Dónde está su cuerpo, si ha caído con física. */
 get cuerpo(): Tumbado['cuerpo'] { return this.caida.cuerpo; }

 /** `moto`: lo que se tumba y lo que sube la suya, si va en ella. `con`: lo que hay alrededor, si al caer lo hace con física. */
 poner(a: Agente, dt: number, moto: { ladeo: number; cuesta: number } | null = null, con?: Alrededor): void {
  this.motorista = !!a.moto;
  this.monta = moto ? Math.min(1, this.monta + 5 * dt) : Math.max(0, this.monta - 5 * dt);
  const pose = this.animador.avanzar({ velocidad: moto ? 0 : Math.hypot(a.v[0], a.v[1]), vy: a.vy, estado: a.estado, t: a.t }, dt);
  this.mareo = a.aturdido ? Math.min(1, this.mareo + 5 * dt) : Math.max(0, this.mareo - 3 * dt);
  this.reloj += dt;
  const sube = a.sube && posturaSubida(a.sube), de = a.cabo !== undefined ? poseColgado(pose, a.y, 1) : sube ? poseSubida(pose, sube) : a.trepa !== undefined ? poseTrepar(pose, a.trepa) : posePorra(pose, a.porra, a.golpe);
  if (a.tirado) { this.caida.poner(this.muneco, a, pose, dt, con); girarPorra(this.porra, 0); this.gorra.visible = !this.motorista; this.casco.visible = this.motorista; this.porra.visible = true; return; }
  this.caida.soltar();
  this.muneco.poner(mezclarPoses(this.mareo > 0 ? mezclarPoses(de, poseAturdido(de, this.reloj), this.mareo) : de, A_LOMOS, this.monta));
  girarPorra(this.porra, a.golpe);
  this.muneco.colocar([a.p[0], a.y, a.p[1]], a.rumbo);
  if (moto) { this.grupo.rotation.x = moto.ladeo; this.grupo.rotation.z = moto.cuesta; }
  this.gorra.visible = !this.motorista; this.casco.visible = this.motorista; this.porra.visible = this.monta < 0.5 && !sube && a.cabo === undefined; // en una escalera o por la cuerda, guardada
 }

 /** Pegado a la cámara se desvanece, para no tapar la vista. */
 opacidad(o: number): void {
  this.muneco.opacidad(o);
  if (o <= 0.5) for (const x of this.cosas) x.visible = false;
 }

 dispose(): void {
  this.muneco.dispose();
  this.uniforme.dispose();
 }
}
