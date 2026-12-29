// Los demás jugadores, como muñecos: cada uno con la ropa de un color del spray y la mochila de las latas. Solo se ven: ni
// chocan, ni los notan la policía, el tráfico o la gente de este navegador.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import type { Bici } from './bici.ts';
import { ATUENDOS, COMPLEMENTOS, figuraDe, type Figuras, figurasDe } from './figuras.ts';
import { cambiarForma, type Muneco } from './muneco.ts';
import { CANTO, SPRAY, TINTA } from './paleta.ts';
import { Animador, BICI, poseBici, poseTrepar } from './poses.ts';
import type { Visto } from './red/reproductor.ts';

const { lejos: LEJOS, maximo: MAXIMO } = AJUSTES.ajenos;
const VIVOS = SPRAY.slice(2);                // ni el negro ni el crema, que los lleva cualquiera
const MOCHILA = COMPLEMENTOS.findIndex(c => c.nombre === 'mochila');
const TREPAR_S = 1.6, PEDALADA_M = 6;        // lo que se tarda en saltar una reja, y los metros de cada vuelta de pedales
const BRAZO = { delante: 0.5, alto: 1.35 };  // m: por donde anda la mano de quien pinta o pega

export const colorDe = (quien: number): string => VIVOS[quien % VIVOS.length];

/** A quién se dibuja: los más cercanos, de cerca a lejos. */
export function elegir(vistos: readonly Visto[], yo: Punto): Visto[] {
 const d = (v: Visto) => Math.hypot(v.x - yo[0], v.z - yo[1]);
 return vistos.filter(v => d(v) <= LEJOS).sort((a, b) => d(a) - d(b)).slice(0, MAXIMO);
}

/** El cuerpo de `quien`, con la prenda de arriba de su color. */
function trajeDe(f: Figuras, quien: number): THREE.BufferGeometry {
 const { piel } = ATUENDOS[figuraDe(quien).atuendo], arriba = colorDe(quien);
 return f.traje(arriba + piel, { piel, arriba, manga: 1, abajo: TINTA, pernera: 1, zapato: '#ffffff' });
}

class Ajeno {
 readonly muneco: Muneco;
 private figuras: Figuras;
 private animador = new Animador();
 private pelo: THREE.Mesh;
 private spray: THREE.Mesh;
 private cosas: THREE.Mesh[] = [];
 private fundido: THREE.MeshToonMaterial | null = null;
 private vestido = true;
 private antes: Visto | null = null;
 /** Segundos con el gesto de ahora. */
 private t = 0;
 private pedal = 0;

 constructor(jugador: Muneco, quien: number) {
  const f = this.figuras = figurasDe(jugador);
  this.muneco = jugador.gemelo(f.material, trajeDe(f, quien));
  this.muneco.grupo.name = 'ajeno';
  const poner = (hueso: string, g: THREE.BufferGeometry) => {
   const m = new THREE.Mesh(g, f.cosas);
   m.castShadow = true;
   this.muneco.hueso(hueso).add(m);
   this.cosas.push(m);
   return m;
  };
  const x = figuraDe(quien);
  this.pelo = poner('cabeza', f.cabeza(x.cabeza, x.pelo));
  poner('pecho', f.complemento(MOCHILA)!.geometria);
  this.spray = poner('manoD', f.suelta('spray', () => [
   [new THREE.CylinderGeometry(0.032, 0.032, 0.15, 12).translate(0, -0.07, 0), TINTA],
   [new THREE.CylinderGeometry(0.018, 0.024, 0.035, 10).translate(0, 0.02, 0), CANTO],
  ]));
  this.estrenar(quien);
 }

 /** El mismo muñeco para otra persona. */
 estrenar(quien: number): void {
  const f = this.figuras, x = figuraDe(quien);
  this.muneco.medir(x.talla, x.ancho);
  this.muneco.cambiarMalla(trajeDe(f, quien));
  cambiarForma(this.pelo, f.cabeza(x.cabeza, x.pelo));
  this.animador = new Animador();
  this.antes = null;
  this.t = this.pedal = 0;
 }

 poner(v: Visto, dt: number): void {
  const { antes, muneco } = this, bici = v.gesto === 'bici';
  this.t = antes?.gesto === v.gesto ? this.t + dt : 0;
  const vy = antes && dt > 0 ? (v.y - antes.y) / dt : 0;
  this.antes = v;
  const pose = this.animador.avanzar({ velocidad: bici ? 0 : v.velocidad / muneco.fondo, vy, estado: v.gesto === 'aire' ? 'aire' : 'suelo', t: this.t, agachado: v.gesto === 'agachado' }, dt);
  if (bici) this.pedal = (this.pedal + (v.velocidad * dt * 2 * Math.PI) / PEDALADA_M) % (2 * Math.PI);
  muneco.poner(bici ? poseBici(this.pedal, 0) : v.gesto === 'trepa' ? poseTrepar(pose, Math.min(1, this.t / TREPAR_S)) : pose);
  muneco.colocar([v.x, v.y, v.z], v.rumbo, v.gesto === 'suelo' ? 1 : 0);
  this.spray.visible = v.gesto === 'pinta';
  if (v.gesto !== 'pinta' && v.gesto !== 'pega') return;
  const s = Math.sin(v.rumbo), c = Math.cos(v.rumbo), lado = 0.28 * Math.sin(this.t * 2.3), alto = BRAZO.alto + 0.18 * Math.sin(this.t * 1.7);
  muneco.alcanzar([v.x + s * BRAZO.delante - c * lado, v.y + alto * muneco.talla, v.z + c * BRAZO.delante + s * lado], Math.min(1, this.t / 0.3), v.rumbo);
 }

 /** La que lleva, para dibujarla con las demás bicis. */
 get bici(): Bici | null {
  const v = this.antes;
  return v?.gesto === 'bici' && this.muneco.grupo.visible
   ? { p: [v.x, v.z], rumbo: v.rumbo, clase: 'bicimad', va: { ladeo: 0, vueltas: (this.pedal * PEDALADA_M) / (2 * Math.PI * BICI.radio), pedal: this.pedal } } : null;
 }

 /** Pegado a la cámara se desvanece, con lo que lleva. Entero, lleva el material de todos. */
 opacidad(o: number): void {
  if (o < 1) this.fundido ??= this.figuras.material.clone();
  this.muneco.vestir(o < 1 ? this.fundido! : this.figuras.material);
  this.muneco.opacidad(o);
  if (this.vestido === o > 0.5) return;
  this.vestido = o > 0.5;
  for (const x of this.cosas) x.layers.set(this.vestido ? 0 : 31);
 }

 dispose(): void {
  this.muneco.dispose();
  this.fundido?.dispose();
 }
}

/** `ve`: si sale en la pantalla. `opaco`: lo que se le ve según lo cerca que esté de la cámara. */
export type Mirada = { ve(quien: number, a: { p: Punto; y: number }): boolean; opaco(a: { p: Punto; y: number }): number; olvidar(quien: number): void };

export class Ajenos {
 readonly grupo = new THREE.Group();
 private jugador: Muneco;
 private puestos = new Map<number, Ajeno>();
 private libres: Ajeno[] = [];

 constructor(jugador: Muneco) { this.jugador = jugador; }

 poner(vistos: readonly Visto[], yo: Punto, dt: number, mirada: Mirada): void {
  const van = elegir(vistos, yo);
  for (const [quien, x] of this.puestos) {
   if (van.some(v => v.quien === quien)) continue;
   x.muneco.grupo.visible = false;
   this.puestos.delete(quien);
   this.libres.push(x);
   mirada.olvidar(quien);
  }
  let nuevos = 1; // de uno en uno, para no parar la imagen
  for (const v of van) {
   let x = this.puestos.get(v.quien);
   if (!x) {
    x = this.libres.pop();
    if (x) x.estrenar(v.quien);
    else if (nuevos-- > 0) this.grupo.add((x = new Ajeno(this.jugador, v.quien)).muneco.grupo);
    else continue;
    this.puestos.set(v.quien, x);
   }
   const a = { p: [v.x, v.z] as Punto, y: v.y };
   if (!mirada.ve(v.quien, a)) { x.muneco.grupo.visible = false; continue; }
   x.poner(v, dt);
   x.opacidad(mirada.opaco(a));
  }
 }

 get munecos(): Muneco[] { return [...this.puestos.values()].map(x => x.muneco); }
 get bicis(): Bici[] { return [...this.puestos.values()].flatMap(x => x.bici ?? []); }
 esconder(): void { for (const x of this.munecos) x.grupo.visible = false; }
 dispose(): void { for (const x of [...this.puestos.values(), ...this.libres]) x.dispose(); }
}
