// Un transeúnte en la escena: el muñeco del jugador, con otro tono y algo encima. Si es policía secreta, saca la porra.
import * as THREE from 'three';
import { dosTonos } from './estilo.ts';
import type { Muneco } from './muneco.ts';
import { AJUSTES } from './ajustes.ts';
import type { Agente } from './persecucion.ts';
import { crearPorra, girarPorra } from './policia.ts';
import { Animador, poseOpina, posePorra, poseTelefono } from './poses.ts';
import { Marca, type Signo } from './signos.ts';
import type { Transeunte } from './transeuntes.ts';

const TONOS = ['#f0d6bd', '#cfe6d6', '#e8d3ee', '#f3e6b2', '#f2cfcf', '#d5ecee'];
const CALLA_S = 1.5, CORRE_S = 2; // lo que duran el «…» de quien pasa de ti y la «!» del secreta
/** Lo que lleva uno que pasea, o la porra y el golpe si es el secreta. */
type Como = Omit<Transeunte, 'id' | 'animo' | 'nota' | 'telefono' | 'dicho'> & Partial<Transeunte & Agente>;

export class Peaton {
 readonly muneco: Muneco;
 readonly numero: number;
 private animador = new Animador();
 private materiales: THREE.Material[] = [];
 private cosas: THREE.Object3D[] = [];
 private marca = new Marca();
 private antes: string | undefined;
 private desde = 0;
 /** Sin «…»: ya dijo lo que pensaba, o no te había visto. */
 private callado = false;
 /** Lo que se lee sobre su cabeza. */
 signo: Signo | null = null;
 private movil: THREE.Mesh;
 private porra: THREE.Group;

 constructor(jugador: Muneco, numero: number, tinta: string) {
  this.numero = numero;
  const toon = (color: string) => { const m = new THREE.MeshToonMaterial({ color, gradientMap: dosTonos() }); this.materiales.push(m); return m; };
  this.muneco = jugador.gemelo(toon(TONOS[numero % TONOS.length]));
  this.muneco.grupo.name = 'peaton';
  const azul = toon(tinta);
  const poner = (hueso: string, g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number]) => {
   const x = new THREE.Mesh(g, m);
   x.position.set(...p); x.castShadow = true;
   this.muneco.hueso(hueso).add(x); this.cosas.push(x);
   return x;
  };
  // Medidas desde cada hueso; miran a +x. Mochila, gorro o bolso, para distinguirlos de lejos.
  if (numero % 3 === 0) poner('pecho', new THREE.BoxGeometry(0.15, 0.34, 0.26), azul, [-0.17, 0.02, 0]);
  if (numero % 3 === 1) poner('cabeza', new THREE.SphereGeometry(0.112, 18, 8, 0, 2 * Math.PI, 0, Math.PI / 2), azul, [0.004, 0.195, 0]);
  if (numero % 3 === 2) poner('pelvis', new THREE.BoxGeometry(0.26, 0.2, 0.09), azul, [0.02, -0.02, -0.2]);
  this.movil = poner('manoD', new THREE.BoxGeometry(0.02, 0.14, 0.07), azul, [0.03, -0.05, 0.045]);
  this.movil.name = 'movil';
  this.porra = crearPorra(azul);
  this.muneco.hueso('manoD').add(this.porra);
  this.muneco.grupo.add(this.marca.grupo);
  this.cosas.push(this.porra);
 }

 get grupo(): THREE.Group { return this.muneco.grupo; }

 poner(a: Como, dt: number, camara: THREE.Camera, anima = true): void {
  const porra = a.porra ?? 0, golpe = a.golpe ?? 0, telefono = a.telefono ?? 0;
  const pose = this.animador.avanzar({ velocidad: Math.hypot(a.v[0], a.v[1]), vy: a.vy, estado: a.estado, t: a.t }, dt);
  this.muneco.poner(a.porra === undefined ? poseTelefono(a.dicho ? poseOpina(pose, a.dicho.que, a.dicho.t, AJUSTES.publico.dura) : pose, telefono) : posePorra(pose, porra, golpe));
  this.muneco.colocar([a.p[0], a.y, a.p[1]], a.rumbo);
  girarPorra(this.porra, golpe);
  this.porra.visible = a.porra !== undefined;
  this.movil.visible = telefono > 0.3;
  const ahora = a.porra !== undefined ? 'secreta' : a.animo;
  if (ahora !== this.antes) this.callado = this.antes === 'va' || this.antes === 'mira' || this.antes === 'opina';
  this.desde = ahora === this.antes ? this.desde + dt : 0;
  this.antes = ahora;
  this.signo = ahora === 'visto' || (ahora === 'secreta' && this.desde < CORRE_S) ? '!' : ahora === 'llama' ? 'telefono'
   : ahora === 'pasa' && !this.callado && this.desde < CALLA_S ? '…' : ahora === 'pasea' && (a.nota ?? 0) > 0.1 ? '?' : null;
  this.marca.poner(this.signo, dt, camara, this.grupo, anima);
 }

 /** Pegado a la cámara se desvanece, y con él lo que lleva. Después de `poner`. */
 opacidad(o: number): void {
  this.muneco.opacidad(o);
  if (this.vestido !== o > 0.5) { this.vestido = o > 0.5; for (const x of this.cosas) x.traverse(y => { if (y instanceof THREE.Mesh && y.name !== 'reflejo') y.layers.set(this.vestido ? 0 : 31); }); }
 }
 private vestido = true;

 dispose(): void {
  for (const c of this.cosas) c.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  this.marca.dispose();
  this.muneco.dispose();
  for (const m of this.materiales) m.dispose();
 }
}
