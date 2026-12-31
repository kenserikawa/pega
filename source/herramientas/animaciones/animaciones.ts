// Montar y cargar el extintor, en bucle: el muñeco, las posturas, lo que lleva en las manos, la luz y los contornos son los del juego.
import * as THREE from 'three';
import { AJUSTES } from '../../src/calle/ajustes.ts';
import { DETRAS } from '../../src/calle/camara.ts';
import { Contornos, dosTonos, SOL } from '../../src/calle/estilo.ts';
import type { Labor } from '../../src/calle/extintor.ts';
import { formaExtintor } from '../../src/calle/extintorForma.ts';
import { Figuras } from '../../src/calle/figuras.ts';
import { avanceVisto, ManosExtintor, rumboLabor, SalidaLabor } from '../../src/calle/manosExtintor.ts';
import { Muneco } from '../../src/calle/muneco.ts';
import { COLORES, PAPEL, SOMBRA, TINTA } from '../../src/calle/paleta.ts';
import { poseLabor, type Pose, poseReposo } from '../../src/calle/poses.ts';

const PAUSA = 0.7, DE_PIE = poseReposo(9), { montaje, recarga } = AJUSTES.extintor;
// Cuánto gira la cámara alrededor de él desde la del juego; ya trabajando está casi de perfil a ella, enseñando la derecha.
const VISTAS = [['por detrás, como en el juego', 0], ['de frente', (80 * Math.PI) / 180], ['de lado', (170 * Math.PI) / 180]] as const;

class Animacion {
 readonly que: Labor['que'];
 k = 0;
 private t = 0;
 private dura: number;
 /** Se va a cancelar al llegar a la mitad; y la salida, una vez cancelada. */
 private cancela = false;
 private salida: SalidaLabor | null = null;
 private ultima: { pose: Pose; rumbo: number } = { pose: DE_PIE, rumbo: 0 };
 private lienzo: HTMLCanvasElement;
 private barra: HTMLInputElement;
 private dice: HTMLOutputElement;
 private renderer: THREE.WebGLRenderer;
 private escena = new THREE.Scene();
 private camara = new THREE.PerspectiveCamera(65, 1, 0.1, 100);
 private contornos = new Contornos(TINTA);
 private muneco: Muneco;
 private manos: ManosExtintor;

 constructor(que: Labor['que'], dura: number) {
  this.que = que; this.dura = dura;
  this.lienzo = document.getElementById(que) as HTMLCanvasElement;
  this.barra = this.lienzo.parentElement!.querySelector('input')!; this.dice = this.lienzo.parentElement!.querySelector('output')!;
  this.barra.oninput = () => { pausar(true); this.salida = null; this.cancela = false; this.t = +this.barra.value * this.dura; dibujar(0); };
  this.renderer = new THREE.WebGLRenderer({ canvas: this.lienzo });
  this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
  this.escena.background = new THREE.Color(PAPEL);
  const sol = new THREE.DirectionalLight('#ffffff', 0.55 * Math.PI), c = sol.shadow.camera;
  sol.position.set(...SOL); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.025;
  c.left = c.bottom = -4; c.right = c.top = 4; c.near = 1; c.far = 300;
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ color: '#f2f4fa', gradientMap: dosTonos() }));
  suelo.receiveShadow = true;
  this.escena.add(new THREE.AmbientLight(SOMBRA, Math.PI), sol, suelo);

  const g = Muneco.crear(new THREE.MeshToonMaterial({ color: '#e2e2e2', gradientMap: dosTonos() }));
  let r = g.next(); while (!r.done) r = g.next();
  this.muneco = r.value;
  const f = new Figuras(this.muneco.geometria), cosa = (forma: THREE.BufferGeometry) => Object.assign(new THREE.Mesh(forma, Object.assign(f.cosas.clone(), { transparent: true })), { castShadow: true });
  this.muneco.llevar('pecho', cosa(f.complemento(1)!.geometria)); // la mochila
  const extintor = cosa(formaExtintor(false));
  this.muneco.llevar('pelvis', extintor);
  this.escena.add(this.muneco.grupo);
  this.manos = new ManosExtintor(this.muneco, extintor);
 }

 /** Se ve desde un poco antes de la mitad, para que se note de dónde viene. */
 cancelar(): void { this.salida = null; this.cancela = true; this.t = 0.35 * this.dura; }

 dibujar(dt: number, giro: number, quieto: boolean): void {
  this.t = (this.t + dt) % (this.dura + PAUSA);
  if (this.cancela && this.t >= this.dura / 2) {
   this.cancela = false; this.t = this.dura; // y ya no hay nada hecho: descansa y vuelve a empezar
   if (!quieto) this.salida = new SalidaLabor(this.ultima.pose, this.ultima.rumbo);
  }
  if (this.salida && !this.salida.avanzar(dt)) this.salida = null;
  const hecho = Math.min(1, this.t / this.dura), k = this.k = hecho < 1 ? avanceVisto(hecho, quieto) : 1;
  if (dt) this.barra.value = String(hecho);
  this.dice.textContent = `${Math.round(hecho * 100)} %`;
  let pose = poseLabor(DE_PIE, this.que, k), rumbo = rumboLabor(k, 0, 0);
  if (this.salida) { pose = this.salida.pose(pose); rumbo = this.salida.rumbo(rumbo); }
  this.ultima = { pose, rumbo };
  this.muneco.poner(pose);
  this.muneco.colocar([0, 0, 0], rumbo);
  this.manos.poner(this.que, k, 1, COLORES[3]);

  const { clientWidth: w, clientHeight: h } = this.lienzo;
  this.renderer.setPixelRatio(Math.min(2, devicePixelRatio)); this.renderer.setSize(w, h, false);
  // La del juego en tercera persona (camara.ts), sin paredes con las que topar: detrás, a su derecha y mirando al frente.
  const s = Math.sin(giro), c = Math.cos(giro), cam = this.camara;
  const lado = giro ? 0 : DETRAS.lado, cerca = giro ? 2.8 : DETRAS.distancia, alto = giro ? 1.2 : DETRAS.altura;
  cam.position.set(-c * lado - s * cerca, alto, s * lado - c * cerca);
  cam.rotation.set(giro ? -0.1 : 0, giro + Math.PI, 0, 'YXZ');
  cam.aspect = w / h; cam.updateProjectionMatrix();
  this.contornos.render(this.renderer, this.escena, cam, false);
 }
}

const boton = (id: string) => document.getElementById(id) as HTMLButtonElement, quieto = document.getElementById('quieto') as HTMLInputElement;
let parado = false, vista = 0, antes = performance.now();
const pausar = (si: boolean) => { parado = si; boton('pausa').textContent = si ? 'Seguir' : 'Pausa'; };
const animaciones = [new Animacion('montar', montaje), new Animacion('recargar', recarga)];
const dibujar = (dt: number) => { for (const a of animaciones) a.dibujar(dt, VISTAS[vista][1], quieto.checked); };
boton('pausa').onclick = () => pausar(!parado);
boton('cancelar').onclick = () => { pausar(false); for (const a of animaciones) a.cancelar(); };
boton('vista').onclick = () => { vista = (vista + 1) % VISTAS.length; boton('vista').textContent = `Vista: ${VISTAS[vista][0]}`; };
requestAnimationFrame(function sigue(ahora) { dibujar(parado ? 0 : Math.min(0.1, Math.max(0, (ahora - antes) / 1000))); antes = ahora; requestAnimationFrame(sigue); });
