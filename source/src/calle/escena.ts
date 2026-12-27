// La escena 3D en el navegador: renderer, luces, cámara aérea o a pie de calle y dibujo bajo demanda.
import * as THREE from 'three';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import type { Poster } from './guardado.ts';
import { caja } from '../../datos/lib/plano.ts';
import { type Aire, type Barrio, type Caja, centroDeCaja, limitarCentro, reencuadrar, zoomMinimo } from './aire.ts';
import { type Atlas, crearAtlas, disenoCara } from './caras.ts';
import { Contornos, type Materiales, aplicarTema, crearMateriales, encenderLuces } from './estilo.ts';
import { type Grafico, type TrozoObjetos, type TrozoTrazos, crearGrafico, distanciaACaja, masCercanoPendiente, montarObjetos, pasosCiudad, poseAerea, prepararTrazos } from './grafico.ts';
import { estadoLuces, proximoCambio } from './luces.ts';
import { type Mundo, alturaSuelo, crearMundo } from './mundo.ts';
import { Posteres, hojaDeLienzo } from './posteres.ts';
import { type NombreTema, PAPEL, TEMAS } from './temas.ts';
import { crearTrazos } from './trazos.ts';

export type Pose = { p: Punto; rumbo: number };
export type Modo = 'aire' | 'calle';

export const OJOS = 1.65;
const FOV = 65;
const VISTA_OBJETOS = 150;
const CALLE = { near: 0.2, far: 600, nieblaCerca: 150, nieblaLejos: 450 };
const AIRE = { near: 5, far: 6000, niebla: 1e5 };
/** De dónde viene el sol, respecto al punto que ilumina. */
const SOL = [-55, 75, -62] as const;
const SOMBRA = { lado: 60, mapa: 2048, redondeo: 10 };
/** Trabajo por tarea (ms): al montar la ciudad y en segundo plano, para que la pantalla no se congele. */
const MONTAJE_MS = 40, FONDO_MS = 12, ESPERA_FONDO_MS = 100;
/** A pie de calle se dejan hechos los trazos hasta esta distancia, un poco más allá de lo que se ve. */
const TRAZOS_PREVIOS = VISTA_OBJETOS + 100;
const ceder = () => new Promise<void>(r => setTimeout(r, 0));
/** Mide f con la User Timing API («estrato:<nombre>»), para verlo en las herramientas de rendimiento y en medir.mjs. */
function medido<T>(nombre: string, f: () => T): T {
 const t = performance.now();
 try { return f(); } finally { try { performance.measure(`estrato:${nombre}`, { start: t }); } catch { /* navegador sin opciones en measure */ } }
}

const suave = (t: number) => t * t * (3 - 2 * t);

export class Escena {
 readonly renderer: THREE.WebGLRenderer;
 readonly escena = new THREE.Scene();
 readonly camara = new THREE.PerspectiveCamera(FOV, 1, AIRE.near, AIRE.far);
 readonly grafico: Grafico;
 readonly materiales: Materiales;
 /** Los pósters pegados: solo se ven a pie de calle, a 150 m o menos. */
 readonly posteres: Posteres;
 modo: Modo = 'aire';
 /** Posición a pie de calle: punto, rumbo (hacia dónde mira) y cabeceo (arriba/abajo). */
 calleActual = { p: [0, 0] as Punto, rumbo: 0, cabeceo: 0 };
 /** Vista aérea: giro alrededor de `centro` (rad), zoom relativo a la vista inicial y punto del suelo que se mira. */
 aireActual: Aire = { giro: 0, zoom: 1, centro: [0, 0] };
 /** La caja del barrio (su centro es el de la vista inicial). */
 readonly cajaZona: Caja;
 /** La caja y el contorno del barrio: la vista aérea nunca mira fuera de él. */
 readonly barrio: Barrio;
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
 private atlas: Atlas;
 private mundoHecho: Mundo | null = null;
 private montada = false;
 private distanciaPrevia = 0;
 private dibujada = false;
 private destruida = false;
 /** Dónde se va a estar a pie de calle (destino del vuelo o la posición actual): lo de alrededor se prepara antes. */
 private foco: Punto | null = null;
 private fondo: ReturnType<typeof setTimeout> | undefined;
 /** Calentar la calle: compilar sus programas (en paralelo si se puede) y estrenarlos con ensayos de 1 × 1 píxel. */
 private calentado: 'no' | 'compilando' | 'sombra' | 'color' | 'normales' | 'hecho' = 'no';
 /** Bajada pedida que espera a que esté listo lo que se verá al llegar (así el vuelo y el aterrizaje no se atascan). */
 private bajada: { pose: Pose; ms: number } | null = null;

 constructor(private lienzo: HTMLCanvasElement, private zona: Zona, tema: NombreTema) {
  this.cajaZona = caja(zona.limite, 0);
  this.barrio = { caja: this.cajaZona, limite: zona.limite };
  this.aireActual.centro = centroDeCaja(this.cajaZona);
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
  // Ya desde el aire: sin colocar, el sol cae en vertical, las paredes quedan justo entre los dos tonos y parpadean.
  this.colocarSol(...this.aireActual.centro);

  const disenos = zona.pegables.flatMap(p => (p.tipo === 'senal' ? p.placas.map(q => disenoCara(q.codigo, q.descripcion)) : []));
  this.atlas = crearAtlas(disenos);
  this.materiales = crearMateriales(tema, this.atlas);
  this.grafico = crearGrafico(zona);
  this.escena.add(this.grafico.raiz);
  const raizPosteres = new THREE.Group();
  raizPosteres.name = 'posteres';
  this.escena.add(raizPosteres);
  this.posteres = new Posteres(raizPosteres, zona.edificios, TEMAS[tema].tinta, hojaDeLienzo, () => this.pedirDibujo());
  this.contornos = new Contornos(TEMAS[tema].tinta);

  // Tras perder el contexto (móvil en segundo plano, GPU reiniciada) Three lo recupera solo, pero hay que volver a dibujar.
  lienzo.addEventListener('webglcontextrestored', this.alRestaurar);
  this.observador = new ResizeObserver(() => this.ajustarTamano());
  this.observador.observe(lienzo);
  this.ajustarTamano();
  this.programarLuces();
  this.aerea();
 }

 // ---------- montaje ----------

 /**
  * Monta la ciudad que se ve desde el aire en tareas cortas (la pantalla no se congela) y dibuja la vista aérea.
  * Los objetos, los trazos, el mundo y los programas de la calle se preparan después, en segundo plano.
  */
 async montar(): Promise<void> {
  const pasos = pasosCiudad(this.grafico, this.zona, this.materiales);
  const t = performance.now();
  for (let hecho = false; !hecho;) {
   await ceder();
   if (this.destruida) return;
   const t0 = performance.now();
   while (!(hecho = !!pasos.next().done) && performance.now() - t0 < MONTAJE_MS);
  }
  try { performance.measure('estrato:montar', { start: t }); } catch { /* sin opciones en measure */ }
  this.montada = true;
  this.pedirDibujo(); // el segundo plano empieza tras el primer fotograma: antes, que se vea la ciudad
 }

 /** El mundo de choques y aceras: se crea la primera vez que hace falta (o antes, en segundo plano). */
 mundo(): Mundo {
  return this.mundoHecho ??= medido('mundo', () => crearMundo(this.zona));
 }

 /** A la altura de los ojos sobre la acera o, 14 cm más abajo, sobre la calzada. */
 private alturaOjos(p: Punto): number {
  return OJOS + alturaSuelo(this.mundo(), p);
 }

 private trazos(): TrozoTrazos[] {
  return this.grafico.trazos ?? medido('fachadas', () => prepararTrazos(this.grafico, this.zona));
 }

 private seVe(t: { caja: [Punto, Punto] }): boolean {
  return this.modo === 'calle' && distanciaACaja(this.calleActual.p, t.caja) <= VISTA_OBJETOS;
 }

 private montarTrozo(t: TrozoObjetos) {
  const ver = this.seVe(t);
  for (const x of medido('objetos', () => montarObjetos(this.grafico, t, this.materiales, this.atlas))) x.visible = ver;
 }

 private crearTrazosDe(t: TrozoTrazos) {
  t.objeto = medido('trazos', () => crearTrazos(t.fachadas, this.materiales.trazos));
  t.objeto.visible = this.seVe(t);
  this.grafico.raiz.add(t.objeto);
 }

 private programarFondo() {
  if (this.fondo === undefined && this.dibujada && !this.destruida) this.fondo = setTimeout(this.trabajarFondo, 0);
 }

 private trabajarFondo = () => {
  this.fondo = undefined;
  const t0 = performance.now();
  let queda = true;
  do queda = this.unTrabajoDeFondo(); while (queda && performance.now() - t0 < FONDO_MS);
  this.intentarBajar();
  if (queda) this.programarFondo();
 };

 /** Hace un trabajo pendiente, del más al menos urgente. Devuelve false si no queda ninguno. */
 private unTrabajoDeFondo(): boolean {
  const g = this.grafico, foco = this.foco;
  if (foco) {
   // Lo que se verá al llegar (o al seguir andando): objetos a la vista y trazos un poco más allá.
   const o = masCercanoPendiente(g.objetos, foco, t => !t.mallas, VISTA_OBJETOS);
   if (o) { this.montarTrozo(o); return true; }
   const t = masCercanoPendiente(this.trazos(), foco, t => !t.objeto, this.modo === 'calle' ? TRAZOS_PREVIOS : VISTA_OBJETOS);
   if (t) { this.crearTrazosDe(t); return true; }
  }
  if (!this.mundoHecho) { this.mundo(); return true; }
  const cerca = foco ?? this.centro();
  if (this.calentado !== 'hecho' && this.pasoDeCalentar(cerca)) return true;
  const o = masCercanoPendiente(g.objetos, cerca, t => !t.mallas);
  if (o) { this.montarTrozo(o); return true; }
  return false; // si aún se está compilando, al acabar se vuelve a programar
 }

 /** Lo que se mira desde el aire (el centro del barrio si no se ha acercado): lo primero que se prepara sin foco. */
 private centro(): Punto {
  return [this.aireActual.centro[0], this.aireActual.centro[1]];
 }

 /**
  * Un paso para tener listos los programas de la calle antes de bajar (si no, el aterrizaje se atasca compilándolos):
  * un trozo de objetos y uno de trazos cerca de donde se bajará, compilar y ensayar. Devuelve false si está esperando.
  */
 private pasoDeCalentar(cerca: Punto): boolean {
  const g = this.grafico;
  const o = masCercanoPendiente(g.objetos, cerca, () => true);
  if (o && !o.mallas) { this.montarTrozo(o); return true; }
  if (!g.trazos) { this.trazos(); return true; }
  const t = masCercanoPendiente(g.trazos, cerca, () => true);
  if (t && !t.objeto) { this.crearTrazosDe(t); return true; }
  if (this.calentado === 'no') {
   this.calentado = 'compilando';
   // Si la compilación en paralelo no acaba (o falla), se sigue igual a los 3 s: el ensayo compila lo que falte.
   const listo = () => { if (this.calentado === 'compilando') { this.calentado = 'sombra'; this.programarFondo(); } };
   setTimeout(listo, 3000);
   try { this.conSombra(() => this.contornos.compilar(this.renderer, this.escena, this.camara)).then(listo, listo); }
   catch { listo(); }
   return true;
  }
  if (this.calentado === 'compilando' || this.calentado === 'hecho') return false;
  // Tres ensayos en tareas separadas (sombra, color y normales), con los objetos y trazos de cerca a la vista.
  const pasada = this.calentado;
  this.calentado = pasada === 'sombra' ? 'color' : pasada === 'color' ? 'normales' : 'hecho';
  const ocultos = [...(o?.mallas ?? []), ...(t?.objeto ? [t.objeto] : [])].filter(x => !x.visible);
  for (const x of ocultos) x.visible = true;
  const sombra = this.renderer.shadowMap.needsUpdate;
  this.renderer.shadowMap.needsUpdate = pasada === 'sombra';
  try { this.conSombra(() => medido(`ensayo-${pasada}`, () => this.contornos.ensayar(this.renderer, this.escena, this.camara, pasada))); }
  catch (e) { this.calentado = 'hecho'; console.warn('No se pudo preparar la calle de antemano', e); } // se compilará al llegar, como antes
  finally {
   for (const x of ocultos) x.visible = false;
   this.renderer.shadowMap.needsUpdate = sombra;
  }
  return true;
 }

 /** ¿Está hecho lo que se verá al llegar a p (objetos, trazos y programas de la calle)? */
 private listoEn(p: Punto): boolean {
  return this.calentado === 'hecho'
   && !masCercanoPendiente(this.grafico.objetos, p, t => !t.mallas, VISTA_OBJETOS)
   && !!this.grafico.trazos && !masCercanoPendiente(this.grafico.trazos, p, t => !t.objeto, VISTA_OBJETOS);
 }

 private intentarBajar() {
  const b = this.bajada;
  if (!b || !this.listoEn(b.pose.p)) return;
  this.bajada = null;
  const destino = new THREE.Object3D();
  destino.position.set(b.pose.p[0], this.alturaOjos(b.pose.p), b.pose.p[1]);
  destino.rotation.set(0, b.pose.rumbo + Math.PI, 0, 'YXZ');
  this.volar(destino.position, destino.quaternion, b.ms, () => this.calle(b.pose));
 }

 /** Hace f con el sol proyectando sombra, como en la calle. */
 private conSombra<T>(f: () => T): T {
  const antes = this.sol.castShadow;
  this.sol.castShadow = true;
  try { return f(); } finally { this.sol.castShadow = antes; }
 }

 // ---------- modos ----------

 /** De dónde mira la cámara en la vista inicial de todo el barrio, respecto al punto mirado (según la forma de la pantalla). */
 private desplazamientoAereo(): THREE.Vector3 {
  const { posicion, mira } = poseAerea(this.zona.limite, FOV, this.camara.aspect || 1);
  return new THREE.Vector3(...posicion).sub(new THREE.Vector3(...mira));
 }

 /** Distancia de la cámara al barrio en la vista inicial: con ella se calcula hasta dónde se puede acercar. */
 distanciaAerea(): number {
  return this.desplazamientoAereo().length();
 }

 private poseAereaActual(): { posicion: THREE.Vector3; mira: THREE.Vector3 } {
  const { giro, zoom, centro } = this.aireActual;
  const m = new THREE.Vector3(centro[0], 0, centro[1]);
  const offset = this.desplazamientoAereo().multiplyScalar(zoom).applyAxisAngle(new THREE.Vector3(0, 1, 0), giro);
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
  this.bajada = null;
  this.calleActual = { p: [...pose.p] as Punto, rumbo: pose.rumbo, cabeceo };
  this.ponerModo('calle');
  this.colocarCamaraCalle();
 }

 /**
  * Baja volando desde donde esté la cámara hasta la pose dada. Si lo que se verá al llegar aún no está hecho,
  * el vuelo espera a que lo esté (se hace en segundo plano): así ni el vuelo ni el aterrizaje se atascan.
  */
 bajarA(pose: Pose, ms = 2500) {
  this.foco = [...pose.p] as Punto;
  this.bajada = { pose: { p: [...pose.p] as Punto, rumbo: pose.rumbo }, ms };
  this.intentarBajar();
  if (this.bajada) this.programarFondo();
 }

 /** Sube volando a la vista aérea. */
 subir(ms = 1500) {
  this.bajada = null;
  if (this.modo === 'calle') this.ultimaCalle = { p: [...this.calleActual.p] as Punto, rumbo: this.calleActual.rumbo };
  // Con la vista acercada, sube encima de donde estás; sin acercar, a la vista de todo el barrio.
  const a = this.aireActual;
  if (a.zoom < 1) a.centro = limitarCentro(this.calleActual.p, a.zoom, zoomMinimo(this.distanciaAerea()), this.barrio);
  const { posicion, mira } = this.poseAereaActual();
  const destino = new THREE.Object3D();
  destino.position.copy(posicion);
  destino.lookAt(mira);
  this.ponerModo('aire');
  this.volar(destino.position, destino.quaternion, ms, () => this.aerea());
 }

 /** Pega un póster con la animación de la cola (sin ella con «reducir movimiento»: aparece ya pegado y seco). */
 pegarPoster(p: Poster, firma: string) {
  this.posteres.pegar(p, firma, !matchMedia('(prefers-reduced-motion: reduce)').matches);
  this.pedirDibujo();
 }

 /** Se está pegando un póster: no se anda ni se pega otro (mirar sí). */
 get pegando(): boolean { return this.posteres.bloquea; }

 /** Hay un vuelo en marcha (bajando o subiendo): los controles esperan. */
 get volando(): boolean { return this.animacion !== null || this.bajada !== null; }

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
  for (const x of this.grafico.aristas) x.visible = !enCalle;
  this.materiales.edificio.polygonOffset = !enCalle; // las paredes, un píxel por detrás de sus aristas
  this.sol.castShadow = enCalle;
  this.niebla.near = enCalle ? CALLE.nieblaCerca : AIRE.niebla;
  this.niebla.far = enCalle ? CALLE.nieblaLejos : AIRE.niebla * 2;
  if (!enCalle) {
   for (const o of this.grafico.objetos) for (const x of o.mallas ?? []) x.visible = false;
   for (const t of this.grafico.trazos ?? []) if (t.objeto) t.objeto.visible = false;
   this.posteres.ver(null);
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
  this.camara.position.set(p[0], this.alturaOjos(p), p[1]);
  this.camara.rotation.set(cabeceo, rumbo + Math.PI, 0, 'YXZ');
  this.ajustarProfundidad();
  const cx = Math.round(p[0] / SOMBRA.redondeo) * SOMBRA.redondeo, cz = Math.round(p[1] / SOMBRA.redondeo) * SOMBRA.redondeo;
  this.colocarSol(cx, cz);
  this.actualizarVisibles();
  this.pedirDibujo();
 }

 /** El sol, siempre con la misma inclinación, apuntando a (x, z). */
 private colocarSol(x: number, z: number) {
  this.sol.target.position.set(x, 0, z);
  this.sol.position.set(x + SOL[0], SOL[1], z + SOL[2]);
  this.sol.target.updateMatrixWorld();
 }

 /** Muestra lo que queda a la vista y oculta lo demás. Lo que se ve y aún no estaba hecho se hace ya. */
 private actualizarVisibles() {
  this.foco = [...this.calleActual.p] as Punto;
  for (const o of this.grafico.objetos) {
   const ver = this.seVe(o);
   if (ver && !o.mallas) this.montarTrozo(o);
   for (const x of o.mallas ?? []) x.visible = ver;
  }
  for (const t of this.trazos()) {
   const ver = this.seVe(t);
   if (ver && !t.objeto) this.crearTrazosDe(t);
   if (t.objeto) t.objeto.visible = ver;
  }
  this.posteres.ver(this.modo === 'calle' ? this.calleActual.p : null);
  this.programarFondo();
 }

 // ---------- aspecto ----------

 ponerTema(t: NombreTema) {
  aplicarTema(this.materiales, t, { ambiente: this.ambiente, contornos: this.contornos });
  this.posteres.ponerTinta(TEMAS[t].tinta);
  this.pedirDibujo();
 }

 private ajustarTamano() {
  const w = this.lienzo.clientWidth || 1, h = this.lienzo.clientHeight || 1;
  this.renderer.setSize(w, h, false);
  this.camara.aspect = w / h;
  this.camara.updateProjectionMatrix();
  // La vista inicial depende de la forma de la pantalla: girar el móvil acercado no debe acercar ni alejar.
  const d = this.distanciaAerea();
  if (this.distanciaPrevia) this.aireActual = reencuadrar(this.aireActual, this.distanciaPrevia, d, this.barrio);
  this.distanciaPrevia = d;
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
  if (this.montada && !this.raf) this.raf = requestAnimationFrame(this.fotograma);
 }

 private fotograma = (ahora: number) => {
  this.raf = 0;
  if (this.animacion && this.animacion(ahora)) this.pedirDibujo();
  if (this.posteres.animar(ahora)) this.pedirDibujo();
  const t0 = performance.now();
  this.renderer.info.reset();
  this.renderer.shadowMap.needsUpdate = this.modo === 'calle';
  this.contornos.render(this.renderer, this.escena, this.camara, this.modo === 'aire');
  this.alDibujar?.(performance.now() - t0, this.renderer.info.render.calls);
  // El segundo plano empieza un poco después del primer fotograma, para que la página pinte antes sus botones.
  if (!this.dibujada) { this.dibujada = true; this.fondo = setTimeout(() => { this.fondo = undefined; this.programarFondo(); }, ESPERA_FONDO_MS); }
 };

 destruir() {
  this.destruida = true;
  cancelAnimationFrame(this.raf);
  clearTimeout(this.temporizador);
  clearTimeout(this.fondo);
  this.observador.disconnect();
  this.lienzo.removeEventListener('webglcontextrestored', this.alRestaurar);
  this.posteres.destruir();
  this.escena.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  for (const m of Object.values(this.materiales)) m.dispose();
  this.contornos.dispose();
  this.renderer.dispose();
 }
}
