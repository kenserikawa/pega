// Un transeúnte en la escena: el cuerpo de todos, con su talla, su ropa, su cabeza, lo que lleva y su manera de andar (figuras.ts).
// No construye nada suyo. Si es policía secreta, saca la porra.
import * as THREE from 'three';
import { DE_ROL, piezasCamara, piezasCepillo, piezasSombrero } from './carros.ts';
import { ANDARES, CABEZAS, type Figura, figuraDe, type Figuras, figurasDe } from './figuras.ts';
import { cambiarForma, type Muneco } from './muneco.ts';
import { AJUSTES } from './ajustes.ts';
import { CRISTAL } from './paleta.ts';
import type { Agente } from './persecucion.ts';
import { girarPorra, piezasPorra, SITIO_PORRA } from './policia.ts';
import { esEmote } from './emotes.ts';
import { type Andar, type Pose, Animador, mezclarPoses, poseAturdido, poseAsomado, poseFoto, poseFrota, poseEmote, poseOpina, posePorra, poseSubida, poseTelefono, poseTrepar } from './poses.ts';
import { Destello, Marca, type Signo } from './signos.ts';
import type { Rol, Transeunte } from './transeuntes.ts';
import type { Alrededor } from './trapo.ts';
import { Tumbado } from './tumbado.ts';
import { posturaSubida } from './vertical.ts';

const CALLA_S = 1.5, CORRE_S = 2; // lo que duran el «…» de quien pasa de ti y la «!» del secreta
/** Lo que lleva uno que pasea, o la porra y el golpe si es el secreta. */
type Como = Omit<Transeunte, 'id' | 'animo' | 'nota' | 'telefono' | 'dicho'> & Partial<Transeunte & Agente>;

/** Lo que te contesta: uno de los gestos de la rueda o de los de opinar; 'nada', sigue como iba. */
const poseGesto = (p: Pose, cual: NonNullable<Transeunte['gesto']>['cual'], t: number): Pose => (cual === 'nada' ? p : esEmote(cual) ? poseEmote(p, cual, t) : poseOpina(p, cual, t, AJUSTES.publico.dura));

export class Peaton {
 readonly muneco: Muneco;
 numero: number;
 figura: Figura;
 private figuras: Figuras;
 private animador: Animador;
 /** Lo que lleva encima: se quita con él cuando se desvanece. */
 private cosas: THREE.Object3D[] = [];
 private marca: Marca;
 private antes: string | undefined;
 private desde = 0;
 /** Sin «…»: ya dijo lo que pensaba, o no te había visto. */
 private callado = false;
 /** Lo que se lee sobre su cabeza. */
 signo: Signo | null = null;
 private pelo: THREE.Mesh;
 private lleva: THREE.Mesh;
 private movil: THREE.Mesh;
 private porra: THREE.Mesh;
 /** Lo de su papel: el cepillo del barrendero, y el sombrero, la cámara y el flash del turista. */
 private cepillo: THREE.Mesh;
 private sombrero: THREE.Mesh;
 private camaraFotos: THREE.Mesh;
 private destello = new Destello();
 private rol: Rol | undefined;
 private andar: Andar;
 /** Su material mientras se desvanece pegado a la cámara: se hace la primera vez que pasa. */
 private fundido: THREE.MeshToonMaterial | null = null;

 private caida = new Tumbado();
 /** Lo confuso que se le ve (de 0 a 1) y su reloj, para tambalearse. */
 private mareo = 0;
 private reloj = 0;

 constructor(jugador: Muneco, numero: number) {
  this.numero = numero;
  const f = this.figuras = figurasDe(jugador), x = this.figura = figuraDe(numero);
  this.muneco = jugador.gemelo(f.material, f.vestido(x.atuendo));
  this.muneco.grupo.name = 'peaton';
  this.animador = new Animador(ANDARES[x.andar]);
  const poner = (hueso: string, g: THREE.BufferGeometry, sombra = true) => {
   const m = new THREE.Mesh(g, f.cosas);
   m.castShadow = sombra;
   this.muneco.hueso(hueso).add(m); this.cosas.push(m);
   return m;
  };
  this.pelo = poner('cabeza', f.cabeza(x.cabeza, x.pelo), false);
  this.lleva = poner('pecho', this.pelo.geometry); // vestirDe le pone la suya, o la esconde si no lleva nada
  this.movil = poner('manoD', f.suelta('movil', () => [[new THREE.BoxGeometry(0.02, 0.14, 0.07).translate(0.03, -0.05, 0.045), CRISTAL]]));
  this.movil.name = 'movil';
  this.porra = poner('manoD', f.suelta('porra', piezasPorra));
  this.porra.name = 'porra';
  this.porra.position.set(...SITIO_PORRA);
  this.cepillo = poner('manoD', f.suelta('cepillo', piezasCepillo));
  this.sombrero = poner('cabeza', f.suelta('sombrero', piezasSombrero));
  this.camaraFotos = poner('cabeza', f.suelta('camaraFotos', piezasCamara));
  this.cepillo.visible = this.sombrero.visible = this.camaraFotos.visible = false;
  this.muneco.hueso('cabeza').add(this.destello.malla);
  this.andar = ANDARES[x.andar];
  this.marca = new Marca();
  this.muneco.grupo.add(this.marca.grupo);
  this.vestirDe(x);
 }

 /** Se pone la talla, la ropa, la cabeza y lo que lleva `x`. Todo es de Figuras: no se hace nada, solo se cambia lo que se usa. */
 private vestirDe(x: Figura): void {
  const f = this.figuras, suyo = this.rol && DE_ROL[this.rol], lleva = suyo?.sinNada ? null : f.complemento(x.complemento);
  this.muneco.medir(x.talla, x.ancho);
  this.muneco.cambiarMalla(suyo?.atuendo ? f.ropa(`rol:${this.rol}`, () => suyo.atuendo!) : f.vestido(x.atuendo));
  cambiarForma(this.pelo, f.cabeza(suyo?.cabeza ? CABEZAS.findIndex(c => c.nombre === suyo.cabeza) : x.cabeza, x.pelo));
  this.sombrero.visible = this.camaraFotos.visible = this.rol === 'turista';
  // Quien empuja un carro no anda a la vez con la bolsa o el móvil.
  this.andar = { ...ANDARES[x.andar], ...(suyo?.sinNada && { manos: 'sueltas', codo: 18, nuca: 0 }), ...suyo?.andar } as Andar;
  this.lleva.visible = !!lleva;
  if (lleva) { cambiarForma(this.lleva, lleva.geometria); this.muneco.hueso(lleva.hueso).add(this.lleva); }
  this.marca.grupo.position.y = 1.95 * x.talla;
 }

 /** La figura pasa a ser la de otro, sin nada de lo que hacía el anterior. */
 estrenar(numero: number, rol?: Rol): void {
  const otro = rol !== this.rol;
  this.rol = rol;
  if (numero !== this.numero || otro) this.vestirDe(this.figura = figuraDe(numero));
  this.numero = numero;
  this.animador = new Animador(this.andar);
  this.antes = undefined;
  this.desde = 0;
  this.callado = false;
  this.signo = null;
  this.caida.soltar();
  this.mareo = 0;
  this.marca.olvidar();
 }

 get grupo(): THREE.Group { return this.muneco.grupo; }

 /** Dónde está su cuerpo, si ha caído con física. */
 get cuerpo(): Tumbado['cuerpo'] { return this.caida.cuerpo; }

 /** `con`: lo que hay alrededor, si al caer inconsciente lo hace con física. */
 poner(a: Como, dt: number, camara: THREE.Camera, anima = true, con?: Alrededor): void {
  const porra = a.porra ?? 0, golpe = a.golpe ?? 0, telefono = a.telefono ?? 0;
  // El paso va a la medida del cuerpo: el mismo trecho son más pasos para quien es más bajo.
  const pose = this.animador.avanzar({ velocidad: Math.hypot(a.v[0], a.v[1]) / this.muneco.fondo, vy: a.vy, estado: a.estado, t: a.t }, dt);
  const sube = a.sube && posturaSubida(a.sube), hace = sube ? poseSubida(pose, sube) : a.trepa !== undefined ? poseTrepar(pose, a.trepa) : a.porra === undefined ? poseTelefono(a.asoma ? poseAsomado(pose, a.asoma.t, a.asoma.chilla) : a.foto !== undefined ? poseFoto(pose, a.foto, AJUSTES.turista.dura) : a.frota !== undefined ? poseFrota(pose, a.frota) : a.gesto ? poseGesto(pose, a.gesto.cual, a.gesto.t) : a.dicho ? poseOpina(pose, a.dicho.que, a.dicho.t, AJUSTES.publico.dura) : pose, telefono) : posePorra(pose, porra, golpe);
  const caido = a.animo === 'caido' || !!a.tirado;
  if (caido) this.caida.poner(this.muneco, a, pose, dt, con);
  else {
   this.caida.soltar();
   this.reloj += dt;
   this.mareo = a.aturdido ? Math.min(1, this.mareo + 5 * dt) : Math.max(0, this.mareo - 3 * dt);
   this.muneco.poner(this.mareo > 0 ? mezclarPoses(hace, poseAturdido(hace, this.reloj), this.mareo) : hace);
   this.muneco.colocar([a.p[0], a.y, a.p[1]], a.rumbo);
  }
  girarPorra(this.porra, golpe);
  this.porra.visible = a.porra !== undefined && !sube;
  this.movil.visible = telefono > 0.3;
  this.cepillo.visible = a.frota !== undefined;
  // La cámara, colgada del cuello o en la cara.
  const { flash, destello, dura } = AJUSTES.turista, foto = a.foto ?? -1, alta = foto > 0.25 && foto < dura - 0.25;
  this.camaraFotos.position.set(alta ? 0.15 : 0.16, alta ? 0.185 : -0.22, 0);
  this.destello.poner(foto >= flash && foto < flash + destello, camara);
  const ahora = a.porra !== undefined ? 'secreta' : a.animo;
  if (ahora !== this.antes) this.callado = this.antes === 'va' || this.antes === 'mira' || this.antes === 'opina';
  this.desde = ahora === this.antes ? this.desde + dt : 0;
  this.antes = ahora;
  this.signo = caido ? (a.levanta === undefined ? 'mareo' : null) : ahora === 'visto' || (ahora === 'secreta' && this.desde < CORRE_S) ? '!' : ahora === 'llama' ? 'telefono' : ahora === 'confuso' ? 'mareo'
   : ahora === 'pasa' && !this.callado && this.desde < CALLA_S ? '…' : ahora === 'pasea' && (a.nota ?? 0) > 0.1 ? '?' : null;
  // Sobre la cabeza; de quien está en el suelo, encima del cuerpo, esté como esté girado.
  if (caido) this.marca.grupo.position.set(0, 0.7, 0).applyQuaternion(this.grupo.quaternion.clone().invert()); else this.marca.grupo.position.set(0, 1.95 * this.figura.talla, 0);
  this.marca.poner(this.signo, dt, camara, this.grupo, anima);
 }

 /** Pegado a la cámara se desvanece, y con él lo que lleva. Después de `poner`. */
 opacidad(o: number): void {
  // Entero lleva el material de todos; desvaneciéndose, uno suyo (el mismo programa: no hay que compilar nada).
  if (o < 1) this.fundido ??= this.figuras.material.clone();
  this.muneco.vestir(o < 1 ? this.fundido! : this.figuras.material);
  this.muneco.opacidad(o);
  if (this.vestido !== o > 0.5) { this.vestido = o > 0.5; for (const x of this.cosas) x.traverse(y => { if (y instanceof THREE.Mesh && y.name !== 'reflejo') y.layers.set(this.vestido ? 0 : 31); }); }
 }
 private vestido = true;

 /** Las formas y el material son de todos (Figuras): solo suelta sus huesos y, si lo tuvo, su material de desvanecerse. */
 dispose(): void {
  this.marca.dispose();
  this.destello.dispose();
  this.muneco.dispose();
  this.fundido?.dispose();
 }
}
