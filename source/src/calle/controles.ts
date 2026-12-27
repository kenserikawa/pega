// Ratón, dedo y teclado: mirar y andar a pie de calle (y pegar pósters); girar, acercar y bajar desde el aire.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import type { Escena } from './escena.ts';
import { acercarHacia } from './aire.ts';
import { ANDAR, CORRER, esSuelo, pasoIr, velocidadIr } from './andar.ts';
import { bajadaHacia, mover } from './mundo.ts';
import { type Sitio, sitioTocado } from './pared.ts';

const GRADO = Math.PI / 180;
const MIRAR = 0.25 * GRADO;          // por píxel arrastrado
const CABECEO_MAX = 80 * GRADO;
const GIRAR_TECLA = 90 * GRADO;      // rad/s con ← y →
const TOQUE = { px: 8, ms: 300 };

type Puntero = { x: number; y: number; x0: number; y0: number; t0: number };

export class Controles {
 /** Se llama la primera vez que alguien mira, anda o toca (para ocultar la pista). */
 alInteractuar: (() => void) | null = null;
 /** Avisos breves para el visitante (por ejemplo, al tocar un sitio sin calle). */
 alAvisar: ((texto: string) => void) | null = null;
 /** Modo pegar: un toque en una pared cercana pega el póster (el suelo sigue haciendo andar; arrastrar, mirar). */
 modoPegar = false;
 /** Con el Paint abierto: ni las teclas ni los punteros hacen nada. */
 pausado = false;
 alPegar: ((s: Sitio) => void) | null = null;
 /** Un toque fuera del modo pegar: el id del póster tocado, o null si no se tocó ninguno. */
 alTocarPoster: ((id: string | null) => void) | null = null;
 private punteros = new Map<number, Puntero>();
 private pellizco = 0;
 private teclas = new Set<string>();
 private corre = false;
 private destino: Punto | null = null;
 private velocidad = ANDAR;          // m/s del viaje hasta el punto tocado
 private raf = 0;
 private ultimo = 0;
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
  addEventListener('blur', this.olvidaTeclas);
 }

 destruir() {
  cancelAnimationFrame(this.raf);
  this.lienzo.removeEventListener('pointerdown', this.abajo);
  this.lienzo.removeEventListener('pointermove', this.mueve);
  this.lienzo.removeEventListener('pointerup', this.arriba);
  this.lienzo.removeEventListener('pointercancel', this.cancela);
  this.lienzo.removeEventListener('wheel', this.rueda);
  removeEventListener('keydown', this.tecla);
  removeEventListener('keyup', this.suelta);
  removeEventListener('blur', this.olvidaTeclas);
 }

 private interaccion() { const f = this.alInteractuar; this.alInteractuar = null; f?.(); }

 // ---------- punteros ----------

 private abajo = (e: PointerEvent) => {
  if (this.escena.volando || this.pausado) return;
  try { this.lienzo.setPointerCapture(e.pointerId); } catch { /* puntero sintético o ya suelto: se arrastra igual dentro del lienzo */ }
  this.punteros.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
  this.pellizco = this.distanciaPellizco();
  this.destino = null;
 };

 private mueve = (e: PointerEvent) => {
  const p = this.punteros.get(e.pointerId);
  if (!p || this.escena.volando || this.pausado) return;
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
  this.interaccion();
  if (this.escena.modo === 'calle') {
   // Se arrastra el mundo: hacia la derecha la vista gira a la izquierda; hacia abajo, mira arriba.
   const c = this.escena.calleActual;
   c.rumbo += dx * MIRAR;
   c.cabeceo = Math.max(-CABECEO_MAX, Math.min(CABECEO_MAX, c.cabeceo + dy * MIRAR));
   this.escena.colocarCamaraCalle();
  } else {
   this.escena.aireActual.giro -= dx * MIRAR;
   this.escena.aerea();
  }
 };

 private arriba = (e: PointerEvent) => {
  const p = this.punteros.get(e.pointerId);
  this.punteros.delete(e.pointerId);
  this.pellizco = this.distanciaPellizco();
  if (!p || this.punteros.size > 0 || this.escena.volando || this.pausado) return;
  if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < TOQUE.px && performance.now() - p.t0 < TOQUE.ms) this.toque(e.clientX, e.clientY);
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

 /** Qué hay bajo el dedo: el primer impacto contra el suelo, las calles o los edificios. */
 private impacto(x: number, y: number): THREE.Intersection | null {
  this.lanzarRayo(x, y);
  return this.rayo.intersectObjects(this.escena.grafico.ciudad, false)[0] ?? null;
 }

 private toque(x: number, y: number) {
  const i = this.impacto(x, y);
  if (!i) return;
  this.interaccion();
  const punto: Punto = [i.point.x, i.point.z];
  if (this.escena.modo === 'aire') {
   // Desde el aire vale tocar un tejado: se baja a la acera más cercana desde la que se llega a una calle.
   const pose = bajadaHacia(this.escena.mundo(), punto, this.escena.rumboCamara());
   if (!pose) { this.alAvisar?.('Ahí no hay calle: toca una calle para bajar.'); return; }
   this.escena.bajarA(pose);
   return;
  }
  // Mientras se pega un póster no se anda ni se pega otro (mirar sí).
  if (this.escena.pegando) return;
  const n = i.face?.normal, suelo = !!n && esSuelo(n.y, i.point.y);
  if (n && !suelo && Math.abs(n.y) < 0.1 && this.modoPegar) {
   const r = sitioTocado(this.escena.mundo(), this.escena.calleActual.p, [i.point.x, i.point.y, i.point.z], [n.x, n.z]);
   if (r === 'lejos') this.alAvisar?.('Acércate más a la pared.');
   else if (r === 'no-cabe') this.alAvisar?.('Aquí no cabe el póster.');
   else if (r) this.alPegar?.(r);
   return;
  }
  if (!this.modoPegar) {
   // El rayo ya está lanzado: un póster delante de la pared tocada (o casi en ella) se elige.
   const tocado = this.escena.posteres.tocado(this.rayo);
   if (tocado && tocado.distancia <= i.distance + 0.05) { this.alTocarPoster?.(tocado.id); return; }
   this.alTocarPoster?.(null);
  }
  // A pie de calle solo se anda hacia el suelo (bordillos incluidos), no hacia una fachada.
  if (!suelo) return;
  const c = this.escena.calleActual;
  this.velocidad = velocidadIr(Math.hypot(punto[0] - c.p[0], punto[1] - c.p[1]));
  this.destino = punto;
  this.arrancar();
 }

 // ---------- teclado ----------

 private tecla = (e: KeyboardEvent) => {
  if (e.ctrlKey || e.metaKey || e.altKey || this.escena.modo !== 'calle' || this.escena.volando || this.escena.pegando || this.pausado) return;
  const t = e.target as HTMLElement | null;
  if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (!['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) return;
  e.preventDefault();
  this.corre = e.shiftKey;
  this.teclas.add(k);
  this.destino = null;
  this.interaccion();
  this.arrancar();
 };

 private suelta = (e: KeyboardEvent) => { this.corre = e.shiftKey; this.teclas.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); };
 private olvidaTeclas = () => { this.teclas.clear(); };

 // ---------- andar ----------

 private arrancar() {
  if (this.raf) return;
  this.ultimo = performance.now();
  this.raf = requestAnimationFrame(this.paso);
 }

 private paso = (ahora: number) => {
  this.raf = 0;
  const dt = Math.min(0.1, Math.max(0, (ahora - this.ultimo) / 1000));
  this.ultimo = ahora;
  if (this.escena.modo !== 'calle' || this.escena.volando || this.escena.pegando || this.pausado) { this.teclas.clear(); this.destino = null; return; }
  const c = this.escena.calleActual;
  let delta: Punto | null = null;
  if (this.teclas.size) {
   const t = this.teclas, v = this.corre ? CORRER : ANDAR;
   const adelante = (t.has('w') || t.has('ArrowUp') ? 1 : 0) - (t.has('s') || t.has('ArrowDown') ? 1 : 0);
   const derecha = (t.has('d') ? 1 : 0) - (t.has('a') ? 1 : 0);
   c.rumbo += ((t.has('ArrowLeft') ? 1 : 0) - (t.has('ArrowRight') ? 1 : 0)) * GIRAR_TECLA * dt;
   const f: Punto = [Math.sin(c.rumbo), Math.cos(c.rumbo)], d: Punto = [-Math.cos(c.rumbo), Math.sin(c.rumbo)];
   let x = f[0] * adelante + d[0] * derecha, z = f[1] * adelante + d[1] * derecha;
   const l = Math.hypot(x, z);
   if (l > 0) { x = (x / l) * v * dt; z = (z / l) * v * dt; delta = [x, z]; }
  } else if (this.destino) {
   const r = pasoIr(this.escena.mundo(), c.p, this.destino, this.velocidad, dt);
   c.p = r.p;
   if (!r.sigue) this.destino = null;
  }
  if (delta) c.p = mover(this.escena.mundo(), c.p, delta);
  this.escena.colocarCamaraCalle();
  if (this.teclas.size || this.destino) this.raf = requestAnimationFrame(this.paso);
 };
}
