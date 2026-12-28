// El muñeco en la escena: la malla con su esqueleto, puesta en una postura y en un sitio.
import * as THREE from 'three';
import { doblar, type Vec3 } from './brazo.ts';
import { ABIERTOS, HUESOS, pasosCuerpo, PUNTA } from './cuerpo.ts';
import type { Pose } from './poses.ts';
import { COLOR_REFLEJO, Reflejo } from './reflejos.ts';
import { CAPA_TRAZOS } from './trazos.ts';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const LADOS = [['I', -1], ['D', 1]] as const;
const paso = new THREE.Quaternion();
const GROSOR = 0.22; // m del eje del cuerpo al suelo, echado de lado
// El brazo derecho tal como se modela: hacia dónde va y el eje en que se dobla el codo.
const ABAJO = new THREE.Vector3(0, -Math.cos(ABIERTOS), Math.sin(ABIERTOS)), BISAGRA = new THREE.Vector3(0, Math.sin(ABIERTOS), Math.cos(ABIERTOS));
const DESHACER = new THREE.Matrix4().makeBasis(ABAJO, BISAGRA, ABAJO.clone().cross(BISAGRA)).transpose();
/** El giro (en el mundo) que lleva el hueso modelado a la dirección u, con la bisagra en `eje`. */
const orientar = (u: THREE.Vector3, eje: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, eje, u.clone().cross(eje)).multiply(DESHACER));

/** Encadena giros alrededor de unos ejes: girar(q, X, a, Y, b) = X(a) · Y(b). */
function girar(q: THREE.Quaternion, ...giros: (THREE.Vector3 | number)[]) {
 q.identity();
 for (let i = 0; i < giros.length; i += 2) q.multiply(paso.setFromAxisAngle(giros[i] as THREE.Vector3, giros[i + 1] as number));
}

export class Muneco {
 readonly grupo = new THREE.Group();
 private malla: THREE.SkinnedMesh;
 private huesos = new Map<string, THREE.Bone>();
 private espejo: Reflejo | null = null;

 /** La malla se genera en tareas cortas. El material es suyo: se vuelve transparente cuando la cámara se le acerca. */
 static *crear(material: THREE.MeshToonMaterial): Generator<void, Muneco> {
  return new Muneco(yield* pasosCuerpo(), material);
 }

 private constructor(geometria: THREE.BufferGeometry, material: THREE.MeshToonMaterial) {
  this.grupo.name = 'muneco';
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
  this.malla.updateMatrixWorld(true);
  this.malla.bind(new THREE.Skeleton(HUESOS.map(h => this.hueso(h.nombre))));
  this.grupo.add(this.malla);
 }

 /** Otro con la misma malla, pero con sus propios huesos y su material. */
 gemelo(material: THREE.MeshToonMaterial): Muneco { return new Muneco(this.malla.geometry, material); }

 hueso(nombre: string): THREE.Bone {
  const h = this.huesos.get(nombre);
  if (!h) throw new Error(`El muñeco no tiene «${nombre}».`);
  return h;
 }

 poner(p: Pose): void {
  const q = (n: string) => this.hueso(n).quaternion;
  this.hueso('pelvis').position.y = p.cadera;
  // La inclinación hacia delante y los giros se reparten por la espalda; la cabeza los deshace para mirar al frente.
  girar(q('pelvis'), Y, p.pelvis, X, p.ladeo, Z, -p.tronco * 0.25);
  girar(q('lumbar'), Y, (p.torso - p.pelvis) * 0.45, X, -p.ladeo * 0.6, Z, -p.tronco * 0.35);
  girar(q('pecho'), Y, (p.torso - p.pelvis) * 0.55, X, -p.ladeo * 0.4, Z, -p.tronco * 0.4);
  girar(q('cabeza'), Y, p.cabeza - p.torso, Z, p.tronco * 0.75);
  for (const [l, s] of LADOS) {
   const muslo = p[`muslo${l}`], rodilla = p[`rodilla${l}`], brazo = p[`brazo${l}`], abre = s * ABIERTOS;
   // Las piernas deshacen el giro de la pelvis: van rectas hacia delante.
   girar(q('muslo' + l), Z, p.tronco * 0.25, X, -p.ladeo, Y, -p.pelvis, Z, muslo);
   girar(q('pierna' + l), Z, rodilla);
   girar(q('pie' + l), Z, p[`pie${l}`] - muslo - rodilla);
   // El brazo se modela abierto: primero se baja (abre) y después se lleva adelante; al adelantarlo se cierra un poco hacia el centro.
   girar(q('brazo' + l), Z, p.tronco + brazo, X, -s * p[`abre${l}`], Y, s * (0.12 + Math.max(0, brazo) * 0.35), X, abre);
   girar(q('ante' + l), X, -abre, Z, p[`codo${l}`], X, abre);
   girar(q('mano' + l), X, -abre, Z, 0.12, X, abre);
  }
 }

 /** La punta de la mano derecha, en el mundo. */
 punta(v: THREE.Vector3): THREE.Vector3 {
  const mano = this.hueso('manoD');
  mano.updateWorldMatrix(true, false);
  return v.set(...PUNTA).applyMatrix4(mano.matrixWorld);
 }

 /** Lleva la mano derecha a un punto del mundo; `peso`, de 0 (el brazo de la postura) a 1. Después de poner y colocar. */
 alcanzar(punto: Vec3, peso: number, rumbo: number): void {
  if (peso <= 0) return;
  const brazo = this.hueso('brazoD'), ante = this.hueso('anteD'), mano = this.hueso('manoD');
  brazo.updateWorldMatrix(true, false);
  const h = brazo.getWorldPosition(new THREE.Vector3()), s = Math.sin(rumbo), c = Math.cos(rumbo);
  // El codo cae hacia abajo, algo a la derecha (−c, s) y atrás.
  const r = doblar([h.x, h.y, h.z], punto, [-c * 0.55 - s * 0.25, -1, s * 0.55 - c * 0.25]);
  const codo = new THREE.Vector3(...r.codo), eje = new THREE.Vector3(...r.eje);
  const alto = orientar(codo.clone().sub(h).normalize(), eje), bajo = orientar(new THREE.Vector3(...r.punta).sub(codo).normalize(), eje);
  const tronco = brazo.parent!.getWorldQuaternion(new THREE.Quaternion());
  brazo.quaternion.slerp(tronco.invert().multiply(alto), peso);
  ante.quaternion.slerp(alto.invert().multiply(bajo), peso);
  mano.quaternion.slerp(paso.identity(), peso);
 }

 /** Con los pies en `pies`, mirando a `rumbo` (el cuerpo se modela mirando a +x). `tumbado`: de 0 (de pie) a 1 (echado sobre el lado derecho). */
 colocar(pies: [number, number, number], rumbo: number, tumbado = 0): void {
  const y = rumbo - Math.PI / 2, vuelco = (tumbado * Math.PI) / 2, cadera = this.hueso('pelvis').position.y * Math.sin(vuelco);
  // Al volcarse, la cadera se queda sobre los pies y el costado encima del suelo.
  this.grupo.position.set(pies[0] - Math.sin(y) * cadera, pies[1] + GROSOR * Math.sin(vuelco), pies[2] - Math.cos(y) * cadera);
  this.grupo.rotation.set(vuelco, y, 0, 'YXZ');
 }

 /** De 1 (entero) a 0 (no se dibuja). A medias va en la capa de los trazos, que no entra en la pasada de contornos; con `silueta`, el contorno se queda. */
 opacidad(o: number, silueta = false): void {
  this.grupo.visible = o > 0;
  (this.malla.material as THREE.MeshToonMaterial).opacity = o;
  this.malla.layers.set(o < 1 && !silueta ? CAPA_TRAZOS : 0);
 }

 /** Su reflejo en los escaparates. Se hace la primera vez que se pide, con lo que lleve encima en ese momento. */
 get reflejo(): Reflejo { return this.espejo ??= new Reflejo(this.malla, COLOR_REFLEJO); }

 dispose(): void { this.espejo?.dispose(); this.malla.geometry.dispose(); this.malla.skeleton.dispose(); }
}
