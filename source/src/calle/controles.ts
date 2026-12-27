// Ratón, dedo y teclado: mirar, andar y saltar a pie de calle (y pegar pósters); girar, acercar y bajar desde el aire.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import type { Escena } from './escena.ts';
import { acercarHacia } from './aire.ts';
import { CABECEO } from './camara.ts';
import { Entrada, queHaceElClic } from './entrada.ts';
import { QUIETO } from './fisica.ts';
import { bajadaHacia } from './mundo.ts';
import { ALCANCE, type Sitio, sitioTocado } from './pared.ts';

const GRADO = Math.PI / 180;
const MIRAR = 0.25 * GRADO;          // por píxel arrastrado
const MIRAR_CAPTURADO = 0.12 * GRADO; // por píxel con el ratón capturado
const GIRAR_TECLA = 90 * GRADO;      // rad/s con ← y →
const TOQUE = { px: 8, ms: 300 };
/** Tras soltar el ratón con Esc, el navegador no deja capturarlo otra vez durante algo más de un segundo: no es una negativa. */
const RECIEN_SUELTO_MS = 2000;

type Puntero = { x: number; y: number; x0: number; y0: number; t0: number };

export class Controles {
 /** Se llama la primera vez que alguien mira, anda o toca (para ocultar la pista). */
 alInteractuar: (() => void) | null = null;
 /** Avisos breves para el visitante (por ejemplo, al tocar un sitio sin calle). */
 alAvisar: ((texto: string) => void) | null = null;
 /** Modo pegar: un toque en una pared cercana lleva allí la vista previa del póster (arrastrar, mirar). */
 modoPegar = false;
 /** Con el Paint abierto: ni las teclas ni los punteros hacen nada. */
 pausado = false;
 alElegirPared: ((s: Sitio) => void) | null = null;
 /** Un toque fuera del modo pegar: el id del póster tocado, o null si no se tocó ninguno. */
 alTocarPoster: ((id: string | null) => void) | null = null;
 /** El ratón se ha capturado (true) o soltado (false). */
 alCapturar: ((si: boolean) => void) | null = null;
 private punteros = new Map<number, Puntero>();
 private pellizco = 0;
 private entrada = new Entrada();
 private capturado = false;
 private capturaNegada = false;
 private pidiendoCaptura: { x: number; y: number } | null = null;
 private soltadoEn = -Infinity;
 private rayo = new THREE.Raycaster();
 private suelo = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

 constructor(private escena: Escena, private lienzo: HTMLCanvasElement) {
  lienzo.addEventListener('pointerdown', this.abajo);
  lienzo.addEventListener('pointermove', this.mueve);
  lienzo.addEventListener('pointerup', this.arriba);
  lienzo.addEventListener('pointercancel', this.cancela);
  lienzo.addEventListener('wheel', this.rueda, { passive: false });
  addEventListener('keydown', this.tecla);
  addEventListener('keyup', this.suelta);
  addEventListener('blur', this.sueltaTodo);
  document.addEventListener('visibilitychange', this.sueltaTodo);
  document.addEventListener('pointerlockchange', this.cambiaCaptura);
  document.addEventListener('pointerlockerror', this.fallaCaptura);
  escena.alPaso = this.paso;
 }

 destruir() {
  this.soltarRaton();
  this.escena.alPaso = null;
  this.lienzo.removeEventListener('pointerdown', this.abajo);
  this.lienzo.removeEventListener('pointermove', this.mueve);
  this.lienzo.removeEventListener('pointerup', this.arriba);
  this.lienzo.removeEventListener('pointercancel', this.cancela);
  this.lienzo.removeEventListener('wheel', this.rueda);
  removeEventListener('keydown', this.tecla);
  removeEventListener('keyup', this.suelta);
  removeEventListener('blur', this.sueltaTodo);
  document.removeEventListener('visibilitychange', this.sueltaTodo);
  document.removeEventListener('pointerlockchange', this.cambiaCaptura);
  document.removeEventListener('pointerlockerror', this.fallaCaptura);
 }

 private interaccion() { const f = this.alInteractuar; this.alInteractuar = null; f?.(); }

 // ---------- punteros ----------

 private abajo = (e: PointerEvent) => {
  if (this.escena.volando || this.pausado || (e.pointerType === 'mouse' && e.button !== 0)) return;
  try { this.lienzo.setPointerCapture(e.pointerId); } catch { /* puntero sintético, ya suelto o ratón capturado: funciona igual */ }
  this.punteros.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: e.timeStamp });
  this.pellizco = this.distanciaPellizco();
 };

 private mueve = (e: PointerEvent) => {
  if (this.escena.volando || this.pausado) return;
  if (this.capturado) { this.mirar(-e.movementX * MIRAR_CAPTURADO, -e.movementY * MIRAR_CAPTURADO); return; }
  const p = this.punteros.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (this.punteros.size === 2 && this.escena.modo === 'aire') {
   const d = this.distanciaPellizco();
   const [a, b] = [...this.punteros.values()];
   if (this.pellizco > 0 && d > 0) this.acercar(this.pellizco / d, (a.x + b.x) / 2, (a.y + b.y) / 2);
   this.pellizco = d;
   return;
  }
  if (this.punteros.size !== 1 || Math.hypot(p.x - p.x0, p.y - p.y0) < TOQUE.px) return;
  // Se arrastra el mundo: hacia la derecha la vista gira a la izquierda; hacia abajo, mira arriba.
  if (this.escena.modo === 'calle') this.mirar(dx * MIRAR, dy * MIRAR);
  else {
   this.interaccion();
   this.escena.aireActual.giro -= dx * MIRAR;
   this.escena.aerea();
  }
 };

 /** Gira la cámara alrededor del muñeco. */
 private mirar(rumbo: number, cabeceo: number) {
  if (this.escena.modo !== 'calle') return;
  this.interaccion();
  const c = this.escena.calleActual;
  this.escena.dejarDeMirar();
  c.rumbo += rumbo;
  c.cabeceo = Math.max(CABECEO.min, Math.min(CABECEO.max, c.cabeceo + cabeceo));
  this.escena.despertar();
 }

 private arriba = (e: PointerEvent) => {
  const p = this.punteros.get(e.pointerId);
  this.punteros.delete(e.pointerId);
  this.pellizco = this.distanciaPellizco();
  if (!p || this.punteros.size > 0 || this.escena.volando || this.pausado) return;
  if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) >= TOQUE.px || e.timeStamp - p.t0 >= TOQUE.ms) return;
  if (this.capturado) {
   const r = this.lienzo.getBoundingClientRect();
   this.toque(r.left + r.width / 2, r.top + r.height / 2);
  } else if (this.escena.modo === 'calle' && queHaceElClic({ tactil: e.pointerType !== 'mouse', capturado: false, capturaNegada: this.capturaNegada, modoPegar: this.modoPegar }) === 'capturar') this.capturar(e.clientX, e.clientY);
  else this.toque(e.clientX, e.clientY);
 };

 private cancela = (e: PointerEvent) => { this.punteros.delete(e.pointerId); this.pellizco = this.distanciaPellizco(); };

 private distanciaPellizco(): number {
  if (this.punteros.size !== 2) return 0;
  const [a, b] = [...this.punteros.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
 }

 private rueda = (e: WheelEvent) => {
  if (this.escena.modo !== 'aire' || this.escena.volando || this.pausado) return;
  e.preventDefault();
  this.acercar(Math.exp(e.deltaY * 0.001), e.clientX, e.clientY);
 };

 // ---------- ratón capturado ----------

 private capturar(x: number, y: number) {
  this.interaccion();
  this.pidiendoCaptura = { x, y };
  // Según el navegador, el fallo llega por la promesa, por pointerlockerror o por los dos.
  try { (this.lienzo.requestPointerLock() as Promise<void> | undefined)?.catch?.(this.fallaCaptura); } catch { this.fallaCaptura(); }
 }

 /** El navegador no deja capturar el ratón: ese clic vale como toque, y los siguientes también (salvo si se acaba de soltar). */
 private fallaCaptura = () => {
  const p = this.pidiendoCaptura;
  if (!p) return;
  this.pidiendoCaptura = null;
  if (performance.now() - this.soltadoEn > RECIEN_SUELTO_MS) this.capturaNegada = true;
  if (this.escena.modo === 'calle' && !this.escena.volando && !this.pausado) this.toque(p.x, p.y);
 };

 private cambiaCaptura = () => {
  const si = document.pointerLockElement === this.lienzo;
  this.pidiendoCaptura = null;
  if (si === this.capturado) return;
  this.capturado = si;
  this.punteros.clear();
  if (!si) { this.soltadoEn = performance.now(); this.entrada.soltar(); }
  this.alCapturar?.(si);
  // Llegó tarde: mientras se concedía se abrió el Paint o se subió.
  if (si && (this.pausado || this.escena.modo !== 'calle')) this.soltarRaton();
 };

 soltarRaton() { if (document.pointerLockElement === this.lienzo) document.exitPointerLock(); }

 // ---------- tocar ----------

 /** Acerca o aleja hacia el punto del suelo bajo (x, y): el ratón o el punto medio entre los dos dedos. */
 private acercar(factor: number, x: number, y: number) {
  const e = this.escena;
  e.aireActual = acercarHacia(e.aireActual, factor, this.puntoDelSuelo(x, y), e.barrio, e.distanciaAerea());
  this.interaccion();
  e.aerea();
 }

 /** Dónde corta el suelo (y = 0) el rayo que sale de la cámara por (x, y); null si apunta al cielo. */
 private puntoDelSuelo(x: number, y: number): Punto | null {
  this.lanzarRayo(x, y);
  const p = this.rayo.ray.intersectPlane(this.suelo, new THREE.Vector3());
  return p ? [p.x, p.z] : null;
 }

 private lanzarRayo(x: number, y: number) {
  const r = this.lienzo.getBoundingClientRect();
  this.escena.camara.updateMatrixWorld(); // por si la cámara giró en este mismo fotograma (arrastrar y rueda a la vez)
  this.rayo.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.escena.camara);
 }

 /** Qué hay bajo el dedo: el primer impacto contra el suelo, las calles o los edificios (el muñeco no estorba). */
 private impacto(x: number, y: number): THREE.Intersection | null {
  this.lanzarRayo(x, y);
  return this.rayo.intersectObjects(this.escena.grafico.ciudad, false)[0] ?? null;
 }

 private toque(x: number, y: number) {
  const i = this.impacto(x, y);
  if (!i) return;
  this.interaccion();
  if (this.escena.modo === 'aire') {
   // Desde el aire vale tocar un tejado: se baja a la acera más cercana desde la que se llega a una calle.
   const pose = bajadaHacia(this.escena.mundo(), [i.point.x, i.point.z], this.escena.rumboCamara());
   if (!pose) { this.alAvisar?.('Ahí no hay calle: toca una calle para bajar.'); return; }
   this.escena.bajarA(pose);
   return;
  }
  // Mientras se pega un póster no se pega otro ni se elige ninguno (mirar sí).
  if (this.escena.pegando) return;
  if (this.modoPegar) {
   // Una pared: vertical y por encima de la acera (la cara del bordillo también es vertical, pero queda por debajo).
   const n = i.face?.normal;
   if (!n || Math.abs(n.y) >= 0.1 || i.point.y < -1e-4) return;
   const r = sitioTocado(this.escena.mundo(), this.escena.calleActual.p, [i.point.x, i.point.y, i.point.z], [n.x, n.z]);
   if (r === 'lejos') this.alAvisar?.(`Estás a ${Math.ceil(Math.hypot(i.point.x - this.escena.calleActual.p[0], i.point.z - this.escena.calleActual.p[1]))} m: acércate a ${ALCANCE} m o menos.`);
   else if (r === 'tapada') this.alAvisar?.('Esa pared la tapa otro edificio.');
   else if (r === 'no-cabe') this.alAvisar?.('Aquí no cabe el póster.');
   else if (r) this.alElegirPared?.(r);
   return;
  }
  // El rayo ya está lanzado: un póster delante de la pared tocada (o casi en ella) se elige.
  const tocado = this.escena.posteres.tocado(this.rayo);
  this.alTocarPoster?.(tocado && tocado.distancia <= i.distance + 0.05 ? tocado.id : null);
 }

 // ---------- moverse ----------

 private tecla = (e: KeyboardEvent) => {
  if (e.ctrlKey || e.metaKey || e.altKey || this.escena.modo !== 'calle' || this.escena.volando || this.pausado) return;
  const t = e.target instanceof Element ? e.target : null;
  if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  // Espacio salta, salvo sobre un botón al que se ha llegado con el teclado: ahí lo pulsa.
  if (e.key === ' ' && t?.matches('button:focus-visible, a:focus-visible')) return;
  if (!this.entrada.tecla(e.key.length === 1 ? e.key.toLowerCase() : e.key, true, e.shiftKey)) return;
  e.preventDefault();
  this.interaccion();
  this.escena.despertar();
 };

 private suelta = (e: KeyboardEvent) => { this.entrada.tecla(e.key.length === 1 ? e.key.toLowerCase() : e.key, false, e.shiftKey); };
 private sueltaTodo = () => { this.entrada.soltar(); };

 /** El joystick de la pantalla táctil, de −1 a 1 (`y`, hacia delante). */
 joystick(x: number, y: number) {
  this.entrada.joystick(x, y);
  if (!x && !y) return;
  this.interaccion();
  this.escena.despertar();
 }

 saltar() { this.entrada.saltar(); this.interaccion(); this.escena.despertar(); }

 /** Un fotograma a pie de calle. Mientras se pega un póster (o con el Paint abierto) no se anda, pero quien esté en el aire cae. */
 private paso = (dt: number): boolean => {
  if (this.escena.modo !== 'calle' || this.escena.volando) { this.entrada.soltar(); return false; }
  const c = this.escena.calleActual;
  if (!this.pausado) c.rumbo += this.entrada.giro * GIRAR_TECLA * dt;
  const orden = this.entrada.orden(c.rumbo);
  const sigue = this.escena.avanzarCalle(this.escena.pegando || this.pausado ? QUIETO : orden, dt);
  return sigue || this.entrada.activa;
 };
}
