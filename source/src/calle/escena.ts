// La escena 3D en el navegador: renderer, luces, cámara aérea o a pie de calle y dibujo bajo demanda.
import * as THREE from 'three';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { crearAtlas, disenoCara } from './caras.ts';
import { Contornos, type Materiales, aplicarTema, crearMateriales, encenderLuces } from './estilo.ts';
import { type Grafico, construirGrafico, distanciaACaja, poseAerea } from './grafico.ts';
import { estadoLuces, proximoCambio } from './luces.ts';
import { type NombreTema, PAPEL, TEMAS } from './temas.ts';
import { crearTrazos } from './trazos.ts';

export type Pose = { p: Punto; rumbo: number };
export type Modo = 'aire' | 'calle';

export const OJOS = 1.65;
const FOV = 65;
const VISTA_OBJETOS = 150;
const CALLE = { near: 0.2, far: 600, nieblaCerca: 150, nieblaLejos: 450 };
const AIRE = { near: 5, far: 6000, niebla: 1e5 };
const SOMBRA = { lado: 60, mapa: 2048, redondeo: 10 };

const suave = (t: number) => t * t * (3 - 2 * t);

export class Escena {
 readonly renderer: THREE.WebGLRenderer;
 readonly escena = new THREE.Scene();
 readonly camara = new THREE.PerspectiveCamera(FOV, 1, AIRE.near, AIRE.far);
 readonly grafico: Grafico;
 readonly materiales: Materiales;
 modo: Modo = 'aire';
 /** Posición a pie de calle: punto, rumbo (hacia dónde mira) y cabeceo (arriba/abajo). */
 calleActual = { p: [0, 0] as Punto, rumbo: 0, cabeceo: 0 };
 /** Vista aérea: giro alrededor del centro (rad) y factor de distancia. */
 aireActual = { giro: 0, zoom: 1 };
 /** La última posición a pie de calle (al subir se guarda para volver a ella). */
 ultimaCalle: Pose | null = null;
 alCambiarModo: ((m: Modo) => void) | null = null;
 alDibujar: ((ms: number, dibujos: number) => void) | null = null;

 private contornos: Contornos;
 private ambiente: THREE.AmbientLight;
 private sol: THREE.DirectionalLight;
 private niebla = new THREE.Fog(PAPEL, AIRE.niebla, AIRE.niebla * 2);
 private raf = 0;
 private animacion: ((ahora: number) => boolean) | null = null;
 private temporizador: ReturnType<typeof setTimeout> | undefined;
 private observador: ResizeObserver;

 constructor(private lienzo: HTMLCanvasElement, private zona: Zona, tema: NombreTema) {
  this.renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
  this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  this.renderer.toneMapping = THREE.NoToneMapping;
  this.renderer.shadowMap.enabled = true;
  this.renderer.shadowMap.type = THREE.PCFShadowMap;
  this.renderer.shadowMap.autoUpdate = false;
  this.renderer.info.autoReset = false; // los contornos hacen tres pasadas por fotograma: se cuentan juntas

  this.escena.background = new THREE.Color(PAPEL);
  this.escena.fog = this.niebla;
  this.ambiente = new THREE.AmbientLight(TEMAS[tema].sombra, Math.PI);
  this.sol = new THREE.DirectionalLight('#ffffff', 0.55 * Math.PI);
  this.sol.shadow.mapSize.set(SOMBRA.mapa, SOMBRA.mapa);
  this.sol.shadow.bias = -0.0003;
  this.sol.shadow.normalBias = 0.025;
  const sc = this.sol.shadow.camera;
  sc.left = sc.bottom = -SOMBRA.lado; sc.right = sc.top = SOMBRA.lado; sc.near = 1; sc.far = 300;
  this.escena.add(this.ambiente, this.sol, this.sol.target);

  const disenos = zona.pegables.flatMap(p => (p.tipo === 'senal' ? p.placas.map(q => disenoCara(q.codigo, q.descripcion)) : []));
  const atlas = crearAtlas(disenos);
  this.materiales = crearMateriales(tema, atlas);
  this.grafico = construirGrafico(zona, this.materiales, atlas);
  this.escena.add(this.grafico.raiz);
  this.contornos = new Contornos(TEMAS[tema].tinta);

  // Tras perder el contexto (móvil en segundo plano, GPU reiniciada) Three lo recupera solo, pero hay que volver a dibujar.
  lienzo.addEventListener('webglcontextrestored', this.alRestaurar);
  this.observador = new ResizeObserver(() => this.ajustarTamano());
  this.observador.observe(lienzo);
  this.ajustarTamano();
  this.programarLuces();
  this.aerea();
 }

 // ---------- modos ----------

 private poseAereaActual(): { posicion: THREE.Vector3; mira: THREE.Vector3 } {
  const { posicion, mira } = poseAerea(this.zona.limite, FOV, this.camara.aspect || 1);
  const m = new THREE.Vector3(...mira);
  const offset = new THREE.Vector3(...posicion).sub(m).multiplyScalar(this.aireActual.zoom).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.aireActual.giro);
  return { posicion: m.clone().add(offset), mira: m };
 }

 /** Vista aérea de toda la zona, sin objetos ni trazos. */
 aerea() {
  this.animacion = null;
  this.ponerModo('aire');
  const { posicion, mira } = this.poseAereaActual();
  this.camara.position.copy(posicion);
  this.camara.lookAt(mira);
  this.ajustarProfundidad();
  this.pedirDibujo();
 }

 /** A pie de calle en la pose dada, a la altura de los ojos. */
 calle(pose: Pose, cabeceo = 0) {
  this.animacion = null;
  this.calleActual = { p: [...pose.p] as Punto, rumbo: pose.rumbo, cabeceo };
  this.ponerModo('calle');
  this.colocarCamaraCalle();
 }

 /** Baja volando desde donde esté la cámara hasta la pose dada. */
 bajarA(pose: Pose, ms = 2500) {
  const destino = new THREE.Object3D();
  destino.position.set(pose.p[0], OJOS, pose.p[1]);
  destino.rotation.set(0, pose.rumbo + Math.PI, 0, 'YXZ');
  this.volar(destino.position, destino.quaternion, ms, () => this.calle(pose));
 }

 /** Sube volando a la vista aérea. */
 subir(ms = 1500) {
  if (this.modo === 'calle') this.ultimaCalle = { p: [...this.calleActual.p] as Punto, rumbo: this.calleActual.rumbo };
  const { posicion, mira } = this.poseAereaActual();
  const destino = new THREE.Object3D();
  destino.position.copy(posicion);
  destino.lookAt(mira);
  this.ponerModo('aire');
  this.volar(destino.position, destino.quaternion, ms, () => this.aerea());
 }

 /** Hay un vuelo en marcha (bajando o subiendo): los controles esperan. */
 get volando(): boolean { return this.animacion !== null; }

 /** Media apertura horizontal de la cámara (rad): en un móvil en vertical, unos 16°. */
 semiAnchoVista(): number {
  return Math.atan(Math.tan((this.camara.fov * Math.PI) / 360) * this.camara.aspect);
 }

 /** Hacia dónde mira la cámara en horizontal, como rumbo. */
 rumboCamara(): number {
  const d = this.camara.getWorldDirection(new THREE.Vector3());
  return Math.atan2(d.x, d.z);
 }

 private volar(posicion: THREE.Vector3, giro: THREE.Quaternion, ms: number, alFinal: () => void) {
  const p0 = this.camara.position.clone(), q0 = this.camara.quaternion.clone();
  const p1 = posicion.clone(), q1 = giro.clone();
  let inicio = -1;
  // Con «reducir movimiento» en el sistema se llega sin animación.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 0;
  this.ponerModo('aire');
  this.animacion = ahora => {
   if (inicio < 0) inicio = ahora;
   const t = ms > 0 ? Math.min(1, (ahora - inicio) / ms) : 1, s = suave(t);
   this.camara.position.lerpVectors(p0, p1, s);
   this.camara.quaternion.slerpQuaternions(q0, q1, s);
   this.ajustarProfundidad();
   if (t >= 1) { this.animacion = null; alFinal(); return false; }
   return true;
  };
  this.pedirDibujo();
 }

 private ponerModo(m: Modo) {
  if (this.modo !== m) { this.modo = m; this.alCambiarModo?.(m); }
  const enCalle = m === 'calle';
  this.sol.castShadow = enCalle;
  this.niebla.near = enCalle ? CALLE.nieblaCerca : AIRE.niebla;
  this.niebla.far = enCalle ? CALLE.nieblaLejos : AIRE.niebla * 2;
  if (!enCalle) {
   for (const o of this.grafico.objetos) for (const x of o.mallas) x.visible = false;
   for (const t of this.grafico.trazos) if (t.objeto) t.objeto.visible = false;
  }
 }

 /** near y far según la altura: en el aire lejos, en la calle cerca (para la precisión de los contornos). */
 private ajustarProfundidad() {
  const h = this.camara.position.y;
  if (this.modo === 'calle') { this.camara.near = CALLE.near; this.camara.far = CALLE.far; }
  else { this.camara.near = Math.min(AIRE.near, Math.max(CALLE.near, h * 0.01)); this.camara.far = Math.min(AIRE.far, Math.max(CALLE.far, CALLE.far + h * 2.5)); }
  this.camara.updateProjectionMatrix();
 }

 /** Coloca la cámara en calleActual y actualiza sombras y trozos visibles. Lo usan también los controles. */
 colocarCamaraCalle() {
  const { p, rumbo, cabeceo } = this.calleActual;
  this.camara.position.set(p[0], OJOS, p[1]);
  this.camara.rotation.set(cabeceo, rumbo + Math.PI, 0, 'YXZ');
  this.ajustarProfundidad();
  const cx = Math.round(p[0] / SOMBRA.redondeo) * SOMBRA.redondeo, cz = Math.round(p[1] / SOMBRA.redondeo) * SOMBRA.redondeo;
  this.sol.target.position.set(cx, 0, cz);
  this.sol.position.set(cx - 55, 75, cz - 62);
  this.sol.target.updateMatrixWorld();
  this.actualizarVisibles();
  this.pedirDibujo();
 }

 private actualizarVisibles() {
  const p = this.calleActual.p;
  for (const o of this.grafico.objetos) {
   const ver = distanciaACaja(p, o.caja) <= VISTA_OBJETOS;
   for (const x of o.mallas) x.visible = ver;
  }
  for (const t of this.grafico.trazos) {
   const ver = distanciaACaja(p, t.caja) <= VISTA_OBJETOS;
   if (ver && !t.objeto) { t.objeto = crearTrazos(t.fachadas, this.materiales.trazos); this.grafico.raiz.add(t.objeto); }
   if (t.objeto) t.objeto.visible = ver;
  }
 }

 // ---------- aspecto ----------

 ponerTema(t: NombreTema) {
  aplicarTema(this.materiales, t, { ambiente: this.ambiente, contornos: this.contornos });
  this.pedirDibujo();
 }

 private ajustarTamano() {
  const w = this.lienzo.clientWidth || 1, h = this.lienzo.clientHeight || 1;
  this.renderer.setSize(w, h, false);
  this.camara.aspect = w / h;
  this.camara.updateProjectionMatrix();
  if (this.modo === 'aire' && !this.animacion) this.aerea();
  else this.pedirDibujo();
 }

 private programarLuces() {
  const s = performance.now() / 1000;
  encenderLuces(this.materiales, estadoLuces(s));
  if (this.modo === 'calle') this.pedirDibujo();
  this.temporizador = setTimeout(() => this.programarLuces(), proximoCambio(s) * 1000 + 20);
 }

 // ---------- dibujo ----------

 private alRestaurar = () => {
  if (this.modo === 'calle' && !this.animacion) this.colocarCamaraCalle();
  else this.pedirDibujo();
 };

 pedirDibujo() {
  if (!this.raf) this.raf = requestAnimationFrame(this.fotograma);
 }

 private fotograma = (ahora: number) => {
  this.raf = 0;
  if (this.animacion && this.animacion(ahora)) this.pedirDibujo();
  const t0 = performance.now();
  this.renderer.info.reset();
  this.renderer.shadowMap.needsUpdate = this.modo === 'calle';
  this.contornos.render(this.renderer, this.escena, this.camara, this.modo === 'aire');
  this.alDibujar?.(performance.now() - t0, this.renderer.info.render.calls);
 };

 destruir() {
  cancelAnimationFrame(this.raf);
  clearTimeout(this.temporizador);
  this.observador.disconnect();
  this.lienzo.removeEventListener('webglcontextrestored', this.alRestaurar);
  this.escena.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  for (const m of Object.values(this.materiales)) m.dispose();
  this.contornos.dispose();
  this.renderer.dispose();
 }
}
