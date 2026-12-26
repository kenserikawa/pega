// Ratón, dedo y teclado: mirar y andar a pie de calle; girar, acercar y bajar desde el aire.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import type { Escena } from './escena.ts';
import { ANDAR, CORRER, velocidadIr } from './andar.ts';
import { mover, puntoDeAcera, rumboHacia } from './mundo.ts';

const GRADO = Math.PI / 180;
const MIRAR = 0.25 * GRADO;          // por píxel arrastrado
const CABECEO_MAX = 80 * GRADO;
const GIRAR_TECLA = 90 * GRADO;      // rad/s con ← y →
const TOQUE = { px: 8, ms: 300 };
const ZOOM = { min: 0.5, max: 1.6 };

type Puntero = { x: number; y: number; x0: number; y0: number; t0: number };

export class Controles {
 /** Se llama la primera vez que alguien mira, anda o toca (para ocultar la pista). */
 alInteractuar: (() => void) | null = null;
 /** Avisos breves para el visitante (por ejemplo, al tocar un sitio sin calle). */
 alAvisar: ((texto: string) => void) | null = null;
 private punteros = new Map<number, Puntero>();
 private pellizco = 0;
 private teclas = new Set<string>();
 private corre = false;
 private destino: Punto | null = null;
 private velocidad = ANDAR;          // m/s del viaje hasta el punto tocado
 private raf = 0;
 private ultimo = 0;
 private rayo = new THREE.Raycaster();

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
  if (this.escena.volando) return;
  try { this.lienzo.setPointerCapture(e.pointerId); } catch { /* puntero sintético o ya suelto: se arrastra igual dentro del lienzo */ }
  this.punteros.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
  this.pellizco = this.distanciaPellizco();
  this.destino = null;
 };

 private mueve = (e: PointerEvent) => {
  const p = this.punteros.get(e.pointerId);
  if (!p || this.escena.volando) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (this.punteros.size === 2 && this.escena.modo === 'aire') {
   const d = this.distanciaPellizco();
   if (this.pellizco > 0 && d > 0) this.acercar(this.pellizco / d);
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
  if (!p || this.punteros.size > 0 || this.escena.volando) return;
  if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < TOQUE.px && performance.now() - p.t0 < TOQUE.ms) this.toque(e.clientX, e.clientY);
 };

 private cancela = (e: PointerEvent) => { this.punteros.delete(e.pointerId); this.pellizco = this.distanciaPellizco(); };

 private distanciaPellizco(): number {
  if (this.punteros.size !== 2) return 0;
  const [a, b] = [...this.punteros.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
 }

 private rueda = (e: WheelEvent) => {
  if (this.escena.modo !== 'aire' || this.escena.volando) return;
  e.preventDefault();
  this.acercar(Math.exp(e.deltaY * 0.001));
 };

 private acercar(factor: number) {
  const a = this.escena.aireActual;
  a.zoom = Math.max(ZOOM.min, Math.min(ZOOM.max, a.zoom * factor));
  this.interaccion();
  this.escena.aerea();
 }

 /** Qué hay bajo el dedo: el primer impacto contra el suelo, las calles o los edificios. */
 private impacto(x: number, y: number): THREE.Intersection | null {
  const r = this.lienzo.getBoundingClientRect();
  const ndc = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  this.rayo.setFromCamera(ndc, this.escena.camara);
  return this.rayo.intersectObjects(this.escena.grafico.ciudad, false)[0] ?? null;
 }

 private toque(x: number, y: number) {
  const i = this.impacto(x, y);
  if (!i) return;
  this.interaccion();
  const punto: Punto = [i.point.x, i.point.z];
  if (this.escena.modo === 'aire') {
   // Desde el aire vale tocar un tejado: se baja a la acera más cercana desde la que se llega a una calle.
   const p = puntoDeAcera(this.escena.mundo(), punto);
   if (!p) { this.alAvisar?.('Ahí no hay calle: toca una calle para bajar.'); return; }
   const rumbo = Math.hypot(p[0] - punto[0], p[1] - punto[1]) > 1 ? rumboHacia(p, punto) : this.escena.rumboCamara();
   this.escena.bajarA({ p, rumbo });
   return;
  }
  // A pie de calle solo se anda hacia el suelo (normal hacia arriba y a ras de tierra), no hacia una fachada.
  const n = i.face?.normal;
  if (!n || n.y <= 0.9 || i.point.y > 1) return;
  const c = this.escena.calleActual;
  this.velocidad = velocidadIr(Math.hypot(punto[0] - c.p[0], punto[1] - c.p[1]));
  this.destino = punto;
  this.arrancar();
 }

 // ---------- teclado ----------

 private tecla = (e: KeyboardEvent) => {
  if (e.ctrlKey || e.metaKey || e.altKey || this.escena.modo !== 'calle' || this.escena.volando) return;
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
  if (this.escena.modo !== 'calle' || this.escena.volando) { this.teclas.clear(); this.destino = null; return; }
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
   const dx = this.destino[0] - c.p[0], dz = this.destino[1] - c.p[1], l = Math.hypot(dx, dz);
   const s = Math.min(l, this.velocidad * dt);
   if (l < 0.05) this.destino = null; else delta = [(dx / l) * s, (dz / l) * s];
  }
  if (delta) {
   const p = mover(this.escena.mundo(), c.p, delta);
   if (Math.hypot(p[0] - c.p[0], p[1] - c.p[1]) < 1e-4) this.destino = null; // chocó: se para
   c.p = p;
  }
  this.escena.colocarCamaraCalle();
  if (this.teclas.size || this.destino) this.raf = requestAnimationFrame(this.paso);
 };
}
