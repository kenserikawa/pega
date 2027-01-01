// Los demás jugadores: muñecos iguales que el propio, con su mochila de las latas. Solo se ven: ni
// chocan, ni los notan la policía, el tráfico o la gente de este navegador.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { type Bici, type Clase, esPatinete, medidasDe } from './bici.ts';
import { Puesto } from './atuendo.ts';
import { esEmote, type Vec3, YO } from './emotes.ts';
import { COMPLEMENTOS, figurasDe } from './figuras.ts';
import { Gestual } from './gestual.ts';
import type { Muneco } from './muneco.ts';
import type { Nombre } from './nombres.ts';
import { CANTO, TINTA } from './paleta.ts';
import { Animador, mezclarPoses, poseBici, poseColgado, poseEscalera, poseEscalones, posePatinete, poseTrepar } from './poses.ts';
import type { Visto } from './red/reproductor.ts';
import { Balanceo, ESTILO_BICI } from './rodar.ts';

const { lejos: LEJOS, maximo: MAXIMO } = AJUSTES.ajenos;
const MOCHILA = COMPLEMENTOS.findIndex(c => c.nombre === 'mochila');
const TREPAR_S = 1.6, PEDALADA_M = 6;        // lo que se tarda en saltar una reja, y los metros de cada vuelta de pedales
const EN_ZIGZAG = 0.8;                       // m/s por el suelo desde los que quien sube va por unos peldaños, y no por una vertical
const CORONILLA = 0.29, SOBRE = 0.08, SIGUE = 8; // m del hueso de la cabeza a lo más alto, y de ahí al nombre; y lo deprisa que la sigue (1/s)
const BRAZO = { delante: 0.5, alto: 1.35 };  // m: por donde anda la mano de quien pinta o pega

/** A quién se dibuja: los más cercanos, de cerca a lejos. */
export function elegir(vistos: readonly Visto[], yo: Punto): Visto[] {
 const d = (v: Visto) => Math.hypot(v.x - yo[0], v.z - yo[1]);
 return vistos.filter(v => d(v) <= LEJOS).sort((a, b) => d(a) - d(b)).slice(0, MAXIMO);
}

/** En qué va: de las bicis no se sabe la clase, y salen como las de BiciMAD. */
const claseDe = (v: Visto): Clase | null => (v.gesto === 'bici' ? 'bicimad' : v.gesto === 'banana' || v.gesto === 'pina' ? v.gesto : null);

class Ajeno {
 readonly muneco: Muneco;
 private material: THREE.MeshToonMaterial;
 private animador = new Animador();
 private spray: THREE.Mesh;
 private cosas: THREE.Mesh[] = [];
 private puesto: Puesto;
 private fundido: THREE.MeshToonMaterial | null = null;
 private vestido = true;
 private antes: Visto | null = null;
 /** Del hueso de la cabeza a lo más alto, con lo que lleve encima (m). */
 private copa = CORONILLA;
 /** De los pies al nombre (m): sigue a la cabeza sin botar con cada paso. null: aún no se sabe. */
 private alto: number | null = null;
 private opaco = 1;
 /** Segundos con el gesto de ahora. */
 private t = 0;
 private pedal = 0;
 private balanceo: Balanceo | null = null;
 /** El gesto de la rueda que tenga puesto. */
 private gestual = new Gestual();

 constructor(jugador: Muneco, material: THREE.MeshToonMaterial) {
  const f = figurasDe(jugador);
  this.material = material;
  this.muneco = jugador.gemelo(material);
  this.muneco.grupo.name = 'ajeno';
  const poner = (hueso: string, g: THREE.BufferGeometry) => {
   const m = new THREE.Mesh(g, f.cosas);
   m.castShadow = true;
   this.muneco.hueso(hueso).add(m);
   this.cosas.push(m);
   return m;
  };
  poner('pecho', f.complemento(MOCHILA)!.geometria);
  this.puesto = new Puesto(this.muneco, f, f.cosas, false);
  this.spray = poner('manoD', f.suelta('spray', () => [
   [new THREE.CylinderGeometry(0.032, 0.032, 0.15, 12).translate(0, -0.07, 0), TINTA],
   [new THREE.CylinderGeometry(0.018, 0.024, 0.035, 10).translate(0, 0.02, 0), CANTO],
  ]));
 }

 /** El mismo muñeco para otra persona. */
 estrenar(): void {
  this.animador = new Animador();
  this.antes = null;
  this.t = this.pedal = 0;
  this.balanceo = this.alto = null;
  this.gestual = new Gestual();
 }

 /** `socio`: los pies de con quien choca la mano, si choca con alguien. */
 poner(v: Visto, dt: number, socio: Vec3 | null = null): void {
  const { antes, muneco } = this, clase = claseDe(v), bici = clase !== null;
  if (this.puesto.poner(v.aspecto ?? '')) {
   this.vestido = true; // lo nuevo sale en la capa de siempre
   this.copa = CORONILLA;
   for (const m of this.puesto.mallas) if (m.parent === muneco.hueso('cabeza')) { m.geometry.computeBoundingBox(); this.copa = Math.max(this.copa, m.geometry.boundingBox!.max.y); }
  }
  this.t = antes?.gesto === v.gesto ? this.t + dt : 0;
  const vy = antes && dt > 0 ? (v.y - antes.y) / dt : 0;
  this.antes = v;
  const pose = this.animador.avanzar({ velocidad: bici ? 0 : v.velocidad, vy, estado: v.gesto === 'aire' ? 'aire' : 'suelo', t: this.t, agachado: v.gesto === 'agachado' }, dt);
  if (bici) this.pedal = (this.pedal + (v.velocidad * dt * 2 * Math.PI) / PEDALADA_M) % (2 * Math.PI);
  if (clase) { const { delante, detras, radio } = medidasDe(clase); (this.balanceo ??= new Balanceo(ESTILO_BICI)).avanzar({ p: [v.x, v.z], rumbo: v.rumbo, velocidad: v.velocidad }, () => v.y, [delante, detras], radio, dt); } else this.balanceo = null;
  const giro = this.balanceo?.giro ?? 0;
  // El gesto de la rueda, con el tiempo que ya lleva; al cambiar a otra cosa se va poco a poco.
  this.gestual.poner(esEmote(v.gesto) ? v.gesto : null);
  this.gestual.avanzar(dt, { mira: v.mira ? { giro: v.mira[0] / 1000, alto: v.mira[1] / 1000 } : null, socio });
  muneco.poner(clase ? (esPatinete(clase) ? posePatinete(giro) : poseBici(this.pedal, 0, giro)) : v.gesto === 'trepa' ? poseTrepar(pose, Math.min(1, this.t / TREPAR_S)) : v.gesto === 'escalera' ? mezclarPoses(poseEscalera(pose, v.y, Math.min(1, this.t / 0.3)), poseEscalones(pose, v.y, Math.min(1, this.t / 0.3)), Math.min(1, v.velocidad / EN_ZIGZAG)) : v.gesto === 'colgado' ? poseColgado(pose, v.y, Math.min(1, this.t / 0.3)) : this.gestual.pose(pose));
  muneco.colocar([v.x, v.y, v.z], v.rumbo, v.gesto === 'suelo' ? 1 : 0);
  if (this.balanceo) muneco.grupo.rotation.x = this.balanceo.ladeo;
  this.seguirCabeza(v, dt);
  this.spray.visible = v.gesto === 'pinta';
  if (v.gesto !== 'pinta' && v.gesto !== 'pega') { if (!clase && v.gesto !== 'suelo') this.gestual.mano(muneco, [v.x, v.y, v.z], v.rumbo); return; }
  const s = Math.sin(v.rumbo), c = Math.cos(v.rumbo), lado = 0.28 * Math.sin(this.t * 2.3), alto = BRAZO.alto + 0.18 * Math.sin(this.t * 1.7);
  muneco.alcanzar([v.x + s * BRAZO.delante - c * lado, v.y + alto, v.z + c * BRAZO.delante + s * lado], Math.min(1, this.t / 0.3), v.rumbo);
 }

 private seguirCabeza(v: Visto, dt: number): void {
  const cabeza = this.muneco.hueso('cabeza');
  cabeza.updateWorldMatrix(true, false);
  const meta = cabeza.matrixWorld.elements[13] - v.y + this.copa + SOBRE;
  this.alto = this.alto === null ? meta : this.alto + (meta - this.alto) * Math.min(1, SIGUE * dt);
 }

 /** Su nombre y dónde va; null si no se le ve o no se sabe. */
 get nombre(): Nombre | null {
  const v = this.antes;
  return v?.apodo && this.alto !== null && this.muneco.grupo.visible && this.opaco > 0 ? { quien: v.quien, apodo: v.apodo, p: [v.x, v.y + this.alto, v.z], opaco: this.opaco } : null;
 }

 /** La que lleva, para dibujarla con las demás bicis. */
 get bici(): Bici | null {
  const v = this.antes, clase = v && claseDe(v), b = this.balanceo;
  return v && clase && b && this.muneco.grupo.visible ? { p: [v.x, v.z], rumbo: v.rumbo, clase, va: { ladeo: b.ladeo, giro: b.giro, vueltas: b.vueltas, pedal: this.pedal } } : null;
 }

 /** Pegado a la cámara se desvanece, con lo que lleva. Entero, lleva el material de todos. */
 opacidad(o: number): void {
  this.opaco = o;
  if (o < 1) this.fundido ??= this.material.clone();
  this.muneco.vestir(o < 1 ? this.fundido! : this.material);
  this.muneco.opacidad(o);
  if (this.vestido === o > 0.5) return;
  this.vestido = o > 0.5;
  for (const x of [...this.cosas, ...this.puesto.mallas]) x.layers.set(this.vestido ? 0 : 31);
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

 private material: THREE.MeshToonMaterial;

 /** `material`: el del muñeco propio. Aquí se usa una copia, porque el suyo se desvanece con él. */
 constructor(jugador: Muneco, material: THREE.MeshToonMaterial) {
  this.jugador = jugador;
  this.material = material.clone();
  this.material.opacity = 1;
 }

 /** `socios`: con quién choca la mano cada cual (emotes.ts); el número YO es uno mismo, que está en `pies`. */
 poner(vistos: readonly Visto[], yo: Punto, dt: number, mirada: Mirada, socios: ReadonlyMap<number, number> = new Map(), pies: Vec3 = [yo[0], 0, yo[1]]): void {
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
    if (x) x.estrenar();
    else if (nuevos-- > 0) this.grupo.add((x = new Ajeno(this.jugador, this.material)).muneco.grupo);
    else continue;
    this.puestos.set(v.quien, x);
   }
   const a = { p: [v.x, v.z] as Punto, y: v.y };
   if (!mirada.ve(v.quien, a)) { x.muneco.grupo.visible = false; continue; }
   const con = socios.get(v.quien), otro = con === undefined ? undefined : vistos.find(q => q.quien === con);
   x.poner(v, dt, con === YO ? pies : otro ? [otro.x, otro.y, otro.z] : null);
   x.opacidad(mirada.opaco(a));
  }
 }

 get munecos(): Muneco[] { return [...this.puestos.values()].map(x => x.muneco); }
 get bicis(): Bici[] { return [...this.puestos.values()].flatMap(x => x.bici ?? []); }
 get nombres(): Nombre[] { return [...this.puestos.values()].flatMap(x => x.nombre ?? []); }
 esconder(): void { for (const x of this.munecos) x.grupo.visible = false; }
 dispose(): void { for (const x of [...this.puestos.values(), ...this.libres]) x.dispose(); this.material.dispose(); }
}
