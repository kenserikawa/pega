// El muñeco en la escena: la malla con su esqueleto, puesta en una postura y en un sitio.
import * as THREE from 'three';
import { ABIERTOS, HUESOS, pasosCuerpo } from './cuerpo.ts';
import type { Pose } from './poses.ts';
import { CAPA_TRAZOS } from './trazos.ts';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const LADOS = [['I', -1], ['D', 1]] as const;
const paso = new THREE.Quaternion();

/** Encadena giros alrededor de unos ejes: girar(q, X, a, Y, b) = X(a) · Y(b). */
function girar(q: THREE.Quaternion, ...giros: (THREE.Vector3 | number)[]) {
 q.identity();
 for (let i = 0; i < giros.length; i += 2) q.multiply(paso.setFromAxisAngle(giros[i] as THREE.Vector3, giros[i + 1] as number));
}

export class Muneco {
 readonly grupo = new THREE.Group();
 private malla: THREE.SkinnedMesh;
 private huesos = new Map<string, THREE.Bone>();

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

 /** Con los pies en `pies`, mirando a `rumbo` (el cuerpo se modela mirando a +x). */
 colocar(pies: [number, number, number], rumbo: number): void {
  this.grupo.position.set(...pies);
  this.grupo.rotation.y = rumbo - Math.PI / 2;
 }

 /** De 1 (entero) a 0 (no se dibuja). A medias va en la capa de los trazos, que no entra en la pasada de contornos. */
 opacidad(o: number): void {
  this.grupo.visible = o > 0;
  (this.malla.material as THREE.MeshToonMaterial).opacity = o;
  this.malla.layers.set(o < 1 ? CAPA_TRAZOS : 0);
 }

 dispose(): void { this.malla.geometry.dispose(); this.malla.skeleton.dispose(); }
}
