// Los gatos: de tarde en tarde uno cruza la calle de acera a acera, mira, se sienta un momento y se va. Si te le acercas, se aparta.
// Aquí, solo lo que hacen (sin three.js): los dibuja bichos.ts. Ni chocan ni se les puede atropellar: los coches no los ven, y ellos no salen con uno cerca.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { alturaSuelo, estorbo, libre, type Mundo, puntosDeAcera, sobreCalzada } from './mundo.ts';

/** `y`: la altura del suelo bajo él. `v`: a cuánto va (m/s). `t`: segundos en su estado. `fase`: por dónde va su paso, en radianes. */
export type Gato = { id: number; p: Punto; y: number; rumbo: number; v: number; estado: 'cruza' | 'mira' | 'se-sienta' | 'se-va'; t: number; fase: number };
/** `meta`: la otra acera, mientras no haya cruzado. `dura`: lo que le queda de lo que hace. `corre`: huye de ti o de un coche. */
type Suyo = Gato & { meta: Punto | null; dura: number; corre: boolean; piensa: number };

const { gatos: A } = AJUSTES;
const PASO = 0.25;            // m entre dos puntos al mirar si se puede cruzar
const BORDILLO = [3, 0.6];    // m: hasta dónde puede quedar la calzada, y lo que se mete en la otra acera
const DESISTE = 15;           // s esperando a que no pasen coches
const HOLGURA = 0.3;          // m a los postes y los bancos
const PIENSA = 0.25;          // s entre dos miradas a por dónde seguir
const VUELTA = 2 * Math.PI;

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const hacia = (a: Punto, b: Punto) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const a = (p: Punto, rumbo: number, d: number): Punto => [p[0] + Math.sin(rumbo) * d, p[1] + Math.cos(rumbo) * d];

/** Lo que va de `p` al tramo de `q` a `r`. */
function alTramo(p: Punto, q: Punto, r: Punto): number {
 const dx = r[0] - q[0], dz = r[1] - q[1], l2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((p[0] - q[0]) * dx + (p[1] - q[1]) * dz) / l2));
 return Math.hypot(p[0] - q[0] - dx * k, p[1] - q[1] - dz * k);
}

/** ¿Es acera, y sin nada plantado en ella? */
export const aceraDeBicho = (m: Mundo, p: Punto, holgura = HOLGURA): boolean => libre(m, p) && !sobreCalzada(m, p) && !estorbo(m, p, holgura);

/** La otra acera, cruzando en línea recta desde `de` hacia `rumbo`; null si no hay calzada en medio, no hay acera enfrente o algo estorba. */
export function otraAcera(m: Mundo, de: Punto, rumbo: number): Punto | null {
 if (!aceraDeBicho(m, de)) return null;
 let calzada = 0;
 for (let d = PASO; d <= A.ancho; d += PASO) {
  const q = a(de, rumbo, d);
  if (!libre(m, q) || estorbo(m, q, HOLGURA)) return null;
  if (sobreCalzada(m, q)) { calzada += PASO; continue; }
  if (!calzada) { if (d > BORDILLO[0]) return null; continue; }
  const fin = a(de, rumbo, d + BORDILLO[1]);
  return calzada >= A.calzada && aceraDeBicho(m, fin) ? fin : null;
 }
 return null;
}

export class Gatos {
 private m: Mundo;
 private azar: () => number;
 private lista: Suyo[] = [];
 private serie = 0;
 /** Segundos hasta el siguiente. */
 falta: number;

 constructor(m: Mundo, azar: () => number = Math.random) { this.m = m; this.azar = azar; this.falta = this.entre(A.cada); }
 private entre([x, y]: readonly [number, number]) { return x + this.azar() * (y - x); }

 get gatos(): readonly Gato[] { return this.lista; }

 /** Un fotograma. `yo`: dónde estás. `seVe`: si se vería aparecer uno en p. `coches`: dónde hay uno. */
 avanzar(dt: number, yo: Punto, seVe: (p: Punto) => boolean, coches: readonly { p: Punto }[] = []): readonly Gato[] {
  this.falta -= dt;
  if (this.falta <= 0 && this.lista.length < A.aLaVez) this.falta = this.nacer(yo, seVe) ? this.entre(A.cada) : 1;
  this.lista = this.lista.filter(g => { this.uno(g, dt, yo, coches); return !(g.estado === 'se-va' && g.t > 2 && !seVe(g.p)) && lejos(g.p, yo) < A.lejos * 1.6; });
  return this.lista;
 }

 private pasa(g: Suyo, estado: Gato['estado'], dura = 0) { g.estado = estado; g.t = 0; g.dura = dura; }

 private uno(g: Suyo, dt: number, yo: Punto, coches: readonly { p: Punto }[]) {
  g.t += dt;
  const cerca = lejos(g.p, yo) < A.aparta;
  if (g.estado === 'cruza') {
   if (cerca || coches.some(c => lejos(c.p, g.p) < A.coche / 2)) g.corre = true;
   const v = g.corre ? A.corre : A.paso, queda = lejos(g.p, g.meta!);
   g.rumbo = hacia(g.p, g.meta!);
   this.mueve(g, queda <= v * dt ? g.meta! : a(g.p, g.rumbo, v * dt), v, dt);
   if (queda <= v * dt) { g.meta = null; if (cerca) this.huir(g, yo); else this.pasa(g, 'mira', this.entre(A.mira)); }
   return;
  }
  if (cerca && !(g.estado === 'se-va' && g.corre)) { this.huir(g, yo); return; }
  if (g.estado === 'mira' || g.estado === 'se-sienta') {
   g.v = 0;
   if (g.t < g.dura) return;
   if (g.estado === 'se-sienta') { g.corre = false; g.piensa = 0; this.pasa(g, 'se-va'); } else if (!g.meta) this.pasa(g, 'se-sienta', this.entre(A.sienta));
   else if (!coches.some(c => alTramo(c.p, g.p, g.meta!) < A.coche)) this.pasa(g, 'cruza');
   else if (g.t > DESISTE) { g.meta = null; g.piensa = 0; this.pasa(g, 'se-va'); }
   return;
  }
  // Se va por la acera, sin volver a pisar la calzada.
  if ((g.piensa -= dt) <= 0) {
   g.piensa = PIENSA;
   const r = this.porDonde(g, g.corre && lejos(g.p, yo) < A.aparta * 2 ? hacia(yo, g.p) : g.rumbo);
   if (r !== null) g.rumbo = r;
  }
  const v = g.corre && g.t < 2.5 ? A.corre : A.paso, q = a(g.p, g.rumbo, v * dt);
  if (aceraDeBicho(this.m, q, 0.1)) this.mueve(g, q, v, dt); else { g.v = 0; g.piensa = 0; g.rumbo += 0.6; }
 }

 private huir(g: Suyo, yo: Punto) { g.meta = null; g.corre = true; g.piensa = 0; g.rumbo = hacia(yo, g.p); this.pasa(g, 'se-va'); }
 private mueve(g: Suyo, p: Punto, v: number, dt: number) { g.p = p; g.y = alturaSuelo(this.m, p); g.v = v; g.fase = (g.fase + (v * dt * VUELTA) / A.zancada) % (VUELTA * 100); }

 /** El rumbo más parecido a `quiere` con acera por delante. */
 private porDonde(g: Suyo, quiere: number): number | null {
  for (let k = 0; k < 16; k++) {
   const r = quiere + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 8;
   if ([0.4, 0.8, 1.2].every(d => aceraDeBicho(this.m, a(g.p, r, d), 0.15))) return r;
  }
  return null;
 }

 private nacer(yo: Punto, seVe: (p: Punto) => boolean): boolean {
  for (let k = 0; k < 6; k++) {
   const g = this.azar() * VUELTA, d = A.cerca + this.azar() * (A.lejos - A.cerca), q = puntosDeAcera(this.m, a(yo, g, d), 4).next().value as Punto | undefined;
   if (!q || lejos(q, yo) < A.cerca || seVe(q)) continue;
   const r = this.azar() * VUELTA;
   for (let i = 0; i < 12; i++) if (this.poner(q, r + (i * VUELTA) / 12)) return true;
  }
  return false;
 }

 /** Pone uno en `p` que cruzará hacia `rumbo`. false si por ahí no se puede cruzar. */
 poner(p: Punto, rumbo: number): boolean {
  const meta = otraAcera(this.m, p, rumbo);
  if (!meta) return false;
  this.lista.push({ id: ++this.serie, p: [p[0], p[1]], y: alturaSuelo(this.m, p), rumbo, v: 0, estado: 'mira', t: 0, fase: 0, meta, dura: this.entre(A.mira), corre: false, piensa: 0 });
  return true;
 }

 vaciar(): void { this.lista = []; }
}
