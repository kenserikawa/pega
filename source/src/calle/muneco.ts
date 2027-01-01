// El muñeco en la escena: la malla con su esqueleto, puesta en una postura y en un sitio.
import * as THREE from 'three';
import { doblar, type Vec3 } from './brazo.ts';
import { ABIERTOS, HUESOS, pasosCuerpo, PUNTA } from './cuerpo.ts';
import type { Pose } from './poses.ts';
import { COLOR_REFLEJO, Reflejo } from './reflejos.ts';
import { ejes, type Puntos } from './trapo.ts';
import { CAPA_TRAZOS } from './trazos.ts';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const LADOS = [['I', -1], ['D', 1]] as const;
const paso = new THREE.Quaternion(), recta = new THREE.Quaternion();
const GROSOR = 0.22; // m del eje del cuerpo al suelo, echado de lado
// Cada brazo tal como se modela: hacia dónde va y el eje en que se dobla el codo.
const deshacer = (s: number) => { const abajo = new THREE.Vector3(0, -Math.cos(ABIERTOS), s * Math.sin(ABIERTOS)), bisagra = new THREE.Vector3(0, s * Math.sin(ABIERTOS), Math.cos(ABIERTOS)); return new THREE.Matrix4().makeBasis(abajo, bisagra, abajo.clone().cross(bisagra)).transpose(); };
const DESHACER = { I: deshacer(-1), D: deshacer(1) };
/** El giro (en el mundo) que lleva el hueso modelado a la dirección u, con la bisagra en `eje`. */
const orientar = (u: THREE.Vector3, eje: THREE.Vector3, l: 'I' | 'D') => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, eje, u.clone().cross(eje)).multiply(DESHACER[l]));
const PUNO = 0.045, AGARRE = { sube: 0.5, delante: 0.12, fuera: 0.05 }; // m de la muñeca al centro del puño, y del hombro a donde agarra la cuerda

/** Encadena giros alrededor de unos ejes: girar(q, X, a, Y, b) = X(a) · Y(b). */
function girar(q: THREE.Quaternion, ...giros: (THREE.Vector3 | number)[]) {
 q.identity();
 for (let i = 0; i < giros.length; i += 2) q.multiply(paso.setFromAxisAngle(giros[i] as THREE.Vector3, giros[i + 1] as number));
}

/** Los puntos del trapo que no son el origen de un hueso: de qué hueso cuelgan y dónde. */
const SUELTOS = { cabeza: ['cabeza', [0.01, 0.14, 0]], cuello: ['pecho', [0, 0.23, 0]], vientre: ['lumbar', [0.12, 0.11, 0]] } as const;
const DE_LADO = { hombro: 'brazo', codo: 'ante', mano: 'mano', cadera: 'muslo', rodilla: 'pierna', pie: 'pie' } as const;
/** El giro que lleva los ejes (u, w) en que se modela un hueso a la dirección y la bisagra que se quieren. */
const base = (u: THREE.Vector3, w: THREE.Vector3) => { const e = w.clone().addScaledVector(u, -w.dot(u)).normalize(); return new THREE.Matrix4().makeBasis(u, e, u.clone().cross(e)); };
const llevar = (u0: THREE.Vector3, w0: THREE.Vector3, u: THREE.Vector3, w: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(base(u, w).multiply(base(u0, w0).transpose()));
/** Cómo está el cuerpo en un momento: el giro de cada hueso, y la pelvis en el mundo. */
export type Foto = { giros: Map<string, THREE.Quaternion>; p: THREE.Vector3; q: THREE.Quaternion };

/** Cambia la forma de una malla y la de su reflejo, si ya lo tiene. */
export function cambiarForma(m: THREE.Mesh, g: THREE.BufferGeometry): void {
 m.geometry = g;
 for (const x of m.children) if (x.name === 'reflejo') (x as THREE.Mesh).geometry = g;
}

/** Coloca algo que cuelga del puño izquierdo (va en el hueso manoI): de pie y agarrado a `alto` m de su base. Los brazos se modelan abiertos. */
export function enLaManoI(m: THREE.Object3D, alto: number): void {
 m.rotation.set(ABIERTOS, 0, 0);
 m.position.set(0, -Math.cos(ABIERTOS) * (PUNO + alto), -Math.sin(ABIERTOS) * (PUNO + alto));
}

export class Muneco {
 readonly grupo = new THREE.Group();
 private malla: THREE.SkinnedMesh;
 /** La malla sin ropa, la de todos: de ella salen los gemelos y las vestidas, lleve lo que lleve este. */
 private lisa: THREE.BufferGeometry;
 private huesos = new Map<string, THREE.Bone>();
 private espejo: Reflejo | null = null;
 /** La malla es de otro (un gemelo): al soltarlo no se suelta. */
 private prestada: boolean;
 /** La altura del hombro sobre el pecho, sin encogerlos. */
 private hombro = 0;

 /** La malla se genera en tareas cortas. El material es suyo: se vuelve transparente cuando la cámara se le acerca. */
 static *crear(material: THREE.MeshToonMaterial): Generator<void, Muneco> {
  const lisa = yield* pasosCuerpo();
  return new Muneco(lisa, material, false, lisa);
 }

 private constructor(geometria: THREE.BufferGeometry, material: THREE.MeshToonMaterial, prestada: boolean, lisa: THREE.BufferGeometry) {
  this.grupo.name = 'muneco';
  this.prestada = prestada;
  this.lisa = lisa;
  // Todos los cuerpos llevan el color en los vértices (la ropa de la gente): el del muñeco, blanco, deja el de su material. Así comparten programa.
  if (!geometria.getAttribute('color')) geometria.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(geometria.getAttribute('position').count * 3).fill(255), 3, true));
  material.vertexColors = true;
  // Escondido no se calculan sus huesos: hay varias figuras esperando a que aparezca alguien.
  const g = this.grupo;
  g.updateMatrixWorld = forzar => { if (g.visible || forzar) THREE.Group.prototype.updateMatrixWorld.call(g, forzar); };
  // Siempre «transparente»: así desvanecerlo no obliga a compilar otro programa en ese momento.
  material.transparent = true;
  this.malla = new THREE.SkinnedMesh(geometria, material);
  this.malla.castShadow = this.malla.receiveShadow = true;
  this.malla.frustumCulled = false; // su caja no sigue a los huesos
  for (const { nombre } of HUESOS) this.huesos.set(nombre, Object.assign(new THREE.Bone(), { name: nombre }));
  for (const { nombre, padre, p } of HUESOS) {
   const h = this.hueso(nombre), origen = HUESOS.find(x => x.nombre === padre)?.p ?? [0, 0, 0];
   h.position.set(p[0] - origen[0], p[1] - origen[1], p[2] - origen[2]);
   (padre ? this.hueso(padre) : this.malla).add(h);
  }
  this.hombro = this.hueso('brazoD').position.y;
  this.malla.updateMatrixWorld(true);
  this.malla.bind(new THREE.Skeleton(HUESOS.map(h => this.hueso(h.nombre))));
  this.grupo.add(this.malla);
 }

 /** Otro con la malla lisa (o `vestida`, la misma con otros colores), pero con sus propios huesos y su material. No hereda la ropa de este. */
 gemelo(material: THREE.MeshToonMaterial, vestida: THREE.BufferGeometry = this.lisa): Muneco { return new Muneco(vestida, material, true, this.lisa); }

 /** La misma malla con otros colores; su reflejo la sigue. */
 cambiarMalla(vestida: THREE.BufferGeometry): void { if (this.malla.geometry !== vestida) cambiarForma(this.malla, vestida); }

 /** La malla de todos, sin ropa: de ella salen las vestidas. */
 get geometria(): THREE.BufferGeometry { return this.lisa; }
 /** La que lleva ahora: la lisa o una vestida. */
 get puesta(): THREE.BufferGeometry { return this.malla.geometry; }

 /** Más alto o más bajo (`talla`) y más o menos corpulento (`ancho`) que el muñeco de 1,75 m. Lo que cuelga de sus huesos crece con él. */
 medir(talla: number, ancho = 1): void { this.malla.scale.set(talla * ancho, talla, talla * ancho); }
 /** Cuánto mide de alto respecto al muñeco, y de largo (hacia delante): a su medida van el paso y lo que lleva sobre la cabeza. */
 get talla(): number { return this.malla.scale.y; }
 get fondo(): number { return this.malla.scale.x; }

 /** El material del cuerpo: el de todos mientras está entero, y uno suyo mientras se desvanece. */
 vestir(material: THREE.MeshToonMaterial): void { this.malla.material = material; }

 hueso(nombre: string): THREE.Bone {
  const h = this.huesos.get(nombre);
  if (!h) throw new Error(`El muñeco no tiene «${nombre}».`);
  return h;
 }

 poner(p: Pose): void {
  const q = (n: string) => this.hueso(n).quaternion;
  this.hueso('pelvis').position.set(p.avance, p.cadera, p.lado);
  // La inclinación hacia delante y los giros se reparten por la espalda; la cabeza los deshace para mirar al frente.
  girar(q('pelvis'), Y, p.pelvis, X, p.ladeo, Z, -p.tronco * 0.25);
  girar(q('lumbar'), Y, (p.torso - p.pelvis) * 0.45, X, -p.ladeo * 0.6, Z, -p.tronco * 0.35);
  girar(q('pecho'), Y, (p.torso - p.pelvis) * 0.55, X, -p.ladeo * 0.4, Z, -p.tronco * 0.4);
  girar(q('cabeza'), Y, p.cabeza - p.torso, X, p.oreja, Z, p.tronco * 0.75 + p.nuca);
  for (const [l, s] of LADOS) {
   const muslo = p[`muslo${l}`], rodilla = p[`rodilla${l}`], brazo = p[`brazo${l}`], abre = s * ABIERTOS;
   // Las piernas deshacen el giro de la pelvis: van rectas hacia delante.
   girar(q('muslo' + l), Z, p.tronco * 0.25, X, -p.ladeo - s * p[`separa${l}`], Y, -p.pelvis, Z, muslo);
   girar(q('pierna' + l), Z, rodilla);
   girar(q('pie' + l), Z, p[`pie${l}`] - muslo - rodilla);
   // El brazo se modela abierto: primero se baja (abre) y después se lleva adelante; al adelantarlo se cierra un poco hacia el centro.
   girar(q('brazo' + l), Z, p.tronco + brazo, X, -s * p[`abre${l}`], Y, s * (0.12 + Math.max(0, brazo) * 0.35 + p[`rota${l}`]), X, abre);
   this.hueso('brazo' + l).position.y = this.hombro + p.hombros;
   girar(q('ante' + l), X, -abre, Z, p[`codo${l}`], X, abre);
   girar(q('mano' + l), X, -abre, Y, p[`gira${l}`], X, -s * p[`palma${l}`], Z, 0.12, X, abre);
  }
 }

 /** La punta de la mano derecha, en el mundo. */
 punta(v: THREE.Vector3): THREE.Vector3 {
  const mano = this.hueso('manoD');
  mano.updateWorldMatrix(true, false);
  return v.set(...PUNTA).applyMatrix4(mano.matrixWorld);
 }

 /** El centro de un puño, respecto al grupo (los pies, mirando a +x). Con las matrices ya al día. */
 puno(l: 'I' | 'D', v: THREE.Vector3): THREE.Vector3 {
  return this.grupo.worldToLocal(v.set(0, -Math.cos(ABIERTOS) * PUNO, (l === 'I' ? -1 : 1) * Math.sin(ABIERTOS) * PUNO).applyMatrix4(this.hueso('mano' + l).matrixWorld));
 }

 /** Lleva la mano derecha a un punto del mundo; `peso`, de 0 (el brazo de la postura) a 1. Después de poner y colocar. `muneca`: lo que se dobla hacia atrás, para dar la palma (rad). */
 alcanzar(punto: Vec3, peso: number, rumbo: number, muneca = 0): void {
  const s = Math.sin(rumbo), c = Math.cos(rumbo);
  // El codo cae hacia abajo, algo a la derecha (−c, s) y atrás.
  this.llevarMano('D', punto, peso, [-c * 0.55 - s * 0.25, -1, s * 0.55 - c * 0.25], muneca);
 }

 /** Levanta la mano izquierda a la cuerda, por encima del hombro y algo hacia la pared, y dice por dónde la agarra. `peso`, como en `alcanzar`. */
 agarrarCabo(peso: number, rumbo: number): Vec3 {
  const h = this.hueso('brazoI'), mano = this.hueso('manoI'), s = Math.sin(rumbo), c = Math.cos(rumbo), { sube, delante, fuera } = AGARRE;
  h.updateWorldMatrix(true, false);
  const { x, y, z } = h.getWorldPosition(new THREE.Vector3());
  // El codo, hacia fuera (c, −s) y hacia la pared.
  this.llevarMano('I', [x + s * delante + c * fuera, y + sube, z + c * delante - s * fuera], peso, [c * 0.9 + s * 0.4, 0, -s * 0.9 + c * 0.4]);
  mano.updateWorldMatrix(true, false);
  return new THREE.Vector3(0, -Math.cos(ABIERTOS) * PUNO, -Math.sin(ABIERTOS) * PUNO).applyMatrix4(mano.matrixWorld).toArray();
 }

 /** Lleva una mano a un punto del mundo, con el codo doblado hacia `haciaDonde`. */
 private llevarMano(l: 'I' | 'D', punto: Vec3, peso: number, haciaDonde: Vec3, muneca = 0): void {
  if (peso <= 0) return;
  const brazo = this.hueso('brazo' + l), ante = this.hueso('ante' + l), mano = this.hueso('mano' + l);
  brazo.updateWorldMatrix(true, false);
  const h = brazo.getWorldPosition(new THREE.Vector3()), r = doblar([h.x, h.y, h.z], punto, haciaDonde);
  const codo = new THREE.Vector3(...r.codo), eje = new THREE.Vector3(...r.eje);
  const alto = orientar(codo.clone().sub(h).normalize(), eje, l), bajo = orientar(new THREE.Vector3(...r.punta).sub(codo).normalize(), eje, l);
  const tronco = brazo.parent!.getWorldQuaternion(new THREE.Quaternion());
  brazo.quaternion.slerp(tronco.invert().multiply(alto), peso);
  ante.quaternion.slerp(alto.invert().multiply(bajo), peso);
  if (muneca) girar(recta, X, l === 'I' ? ABIERTOS : -ABIERTOS, Z, muneca, X, l === 'I' ? -ABIERTOS : ABIERTOS); else recta.identity();
  mano.quaternion.slerp(recta, peso);
 }

 /** Con los pies en `pies`, mirando a `rumbo` (el cuerpo se modela mirando a +x). `tumbado`: de 0 (de pie) a 1 (echado sobre el lado derecho). */
 colocar(pies: [number, number, number], rumbo: number, tumbado = 0): void {
  const y = rumbo - Math.PI / 2, vuelco = (tumbado * Math.PI) / 2, cadera = this.hueso('pelvis').position.y * this.malla.scale.y * Math.sin(vuelco);
  // Al volcarse, la cadera se queda sobre los pies y el costado encima del suelo.
  this.grupo.position.set(pies[0] - Math.sin(y) * cadera, pies[1] + GROSOR * Math.sin(vuelco), pies[2] - Math.cos(y) * cadera);
  this.grupo.rotation.set(vuelco, y, 0, 'YXZ');
 }

 /** Dónde está ahora, en el mundo, cada punto con el que el cuerpo cae. */
 puntos(): Puntos {
  this.grupo.updateMatrixWorld(true);
  const r = {} as Puntos, en = (h: string, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(this.hueso(h).matrixWorld).toArray();
  for (const [n, [h, p]] of Object.entries(SUELTOS)) r[n as keyof typeof SUELTOS] = en(h, ...(p as unknown as Vec3));
  for (const [n, h] of Object.entries(DE_LADO)) for (const l of ['I', 'D'] as const) r[`${n as keyof typeof DE_LADO}${l}`] = en(h + l, 0, 0, 0);
  return r;
 }

 /** Pone los huesos por donde van los puntos del cuerpo caído. */
 trapo(p: Puntos): void {
  const v = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]), e = ejes(p), derecha = v(e.derecha), arriba = v(e.arriba), giros = new Map<string, THREE.Quaternion>();
  const tronco = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(e.frente), arriba, derecha));
  for (const n of ['pelvis', 'lumbar', 'pecho']) giros.set(n, tronco);
  giros.set('cabeza', llevar(Y, Z, v(p.cabeza).sub(v(p.cuello)).normalize(), derecha));
  const abajo = Y.clone().negate();
  for (const [l, s] of LADOS) {
   const tramo = (a: keyof Puntos, b: keyof Puntos) => v(p[b]).sub(v(p[a])).normalize();
   const muslo = tramo(`cadera${l}`, `rodilla${l}`), pierna = tramo(`rodilla${l}`, `pie${l}`), brazo = tramo(`hombro${l}`, `codo${l}`), ante = tramo(`codo${l}`, `mano${l}`);
   // La bisagra sale de cómo está doblado el miembro; casi recto, del tronco.
   const bisagra = (a: THREE.Vector3, b: THREE.Vector3) => { const c = a.clone().cross(b), k = c.length(); return c.multiplyScalar(k > 1e-6 ? 1 / k : 0).multiplyScalar(Math.min(1, k * 3)).addScaledVector(derecha, 1.001 - Math.min(1, k * 3)); };
   const rodilla = bisagra(pierna, muslo), codo = bisagra(brazo, ante);
   giros.set('muslo' + l, llevar(abajo, Z, muslo, rodilla));
   giros.set('pierna' + l, llevar(abajo, Z, pierna, rodilla));
   giros.set('pie' + l, giros.get('pierna' + l)!.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, -0.6)));
   const u0 = new THREE.Vector3(0, -Math.cos(ABIERTOS), s * Math.sin(ABIERTOS)), w0 = new THREE.Vector3(0, s * Math.sin(ABIERTOS), Math.cos(ABIERTOS));
   giros.set('brazo' + l, llevar(u0, w0, brazo, codo));
   giros.set('ante' + l, llevar(u0, w0, ante, codo));
   giros.set('mano' + l, giros.get('ante' + l)!);
  }
  const cadera = v(p.caderaI).add(v(p.caderaD)).multiplyScalar(0.5);
  this.grupo.position.copy(cadera);
  this.grupo.quaternion.identity();
  this.hueso('pelvis').position.set(0, 0, 0);
  for (const { nombre, padre } of HUESOS) this.hueso(nombre).quaternion.copy(padre ? giros.get(padre)!.clone().invert().multiply(giros.get(nombre)!) : giros.get(nombre)!);
 }

 foto(): Foto {
  this.grupo.updateMatrixWorld(true);
  const pelvis = this.hueso('pelvis');
  return { giros: new Map([...this.huesos].map(([n, h]) => [n, h.quaternion.clone()])), p: pelvis.getWorldPosition(new THREE.Vector3()), q: pelvis.getWorldQuaternion(new THREE.Quaternion()) };
 }

 /** Entre cómo estaba en `f` (k = 0) y cómo está puesto ahora (k = 1). Después de poner y colocar. */
 mezclar(f: Foto, k: number): void {
  if (k >= 1) return;
  const a = this.foto(), pelvis = this.hueso('pelvis');
  for (const [n, h] of this.huesos) if (n !== 'pelvis') h.quaternion.slerpQuaternions(f.giros.get(n)!, a.giros.get(n)!, k);
  pelvis.position.copy(this.grupo.worldToLocal(f.p.clone().lerp(a.p, k)));
  pelvis.quaternion.copy(this.grupo.quaternion.clone().invert().multiply(f.q.clone().slerp(a.q, k)));
 }

 private puesto: { m: THREE.Mesh; deja: () => number }[] = [];
 /** Algo que lleva encima y se desvanece con él (su material, que ha de ser solo suyo, tiene que ser transparente). `deja`: su propia opacidad, si no va siempre entero. */
 llevar(hueso: string, m: THREE.Mesh, deja = () => 1): void { this.hueso(hueso).add(m); this.puesto.push({ m, deja }); }
 /** Deja de llevarlo. */
 soltar(m: THREE.Mesh): void { m.removeFromParent(); this.puesto = this.puesto.filter(x => x.m !== m); }

 /** De 1 (entero) a 0 (no se dibuja). A medias va en la capa de los trazos, que no entra en la pasada de contornos; con `silueta`, el contorno se queda. */
 opacidad(o: number, silueta = false): void {
  this.grupo.visible = o > 0;
  (this.malla.material as THREE.MeshToonMaterial).opacity = o;
  this.malla.layers.set(o < 1 && !silueta ? CAPA_TRAZOS : 0);
  for (const { m, deja } of this.puesto) {
   const d = deja();
   (m.material as THREE.MeshToonMaterial).opacity = o * d;
   if (d < 1) m.layers.set(CAPA_TRAZOS); else m.layers.mask = this.malla.layers.mask;
  }
 }

 /** Su reflejo en los escaparates. Se hace la primera vez que se pide, con lo que lleve encima en ese momento. */
 get reflejo(): Reflejo { return this.espejo ??= new Reflejo(this.malla, COLOR_REFLEJO); }

 dispose(): void { this.espejo?.dispose(); if (!this.prestada) this.lisa.dispose(); this.malla.skeleton.dispose(); }
}
