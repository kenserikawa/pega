// El guardia de cada boca del metro: junto a los tornos no se mueve. Si te persiguen cerca de su boca sube, tapa la escalera y te agarra si
// te pones a su alcance; no se aleja de ella. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { crearJugador } from './fisica.ts';
import { enBoca, REBORDE } from './metro.ts';
import { alturaSuelo, moverCuerpo, type Mundo, sobreLaCalle } from './mundo.ts';
import { BOCAS_NOVICIADO, type Noviciado, PUESTOS } from './noviciado.ts';
import { type Agente, Persecucion } from './persecucion.ts';

const G = AJUSTES.guardia, PASO = 0.05, FUERA = 0.95, BAJA = 1.5, LLEGA = 0.15;
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
type Quien = { p: Punto; y?: number; caido: boolean };

export class Portero {
 agente: Agente;
 /** Segundos que llevas en el suelo; null si no te tiene. */
 detenido: number | null = null;
 puestos: Punto[] = [];
 private calle: Mundo;
 private abajo: Mundo;
 /** De su puesto a la acera, pasando por los dos extremos de la escalera. */
 private camino: Punto[];
 private largo: number;
 private s = 0;
 private caza: Persecucion | null = null;
 private suelo: Punto = [0, 0];
 private rumbo: number;

 constructor(n: Noviciado, calle: Mundo, k: number) {
  const b = BOCAS_NOVICIADO[k], pie = n.piezas.filter(q => q.id.startsWith('bajada-'))[k].planta, medio = (p: Punto, q: Punto): Punto => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  this.calle = calle; this.abajo = n.guardia;
  this.camino = [PUESTOS[k], medio(pie[0], pie[1]), enBoca(b, [0, b.largo / 2 - REBORDE]), enBoca(b, [0, b.largo / 2 - REBORDE + FUERA])];
  this.largo = this.camino.slice(1).reduce((l, p, i) => l + lejos(p, this.camino[i]), 0);
  this.rumbo = Math.atan2(this.camino[1][0] - PUESTOS[k][0], this.camino[1][1] - PUESTOS[k][1]);
  this.agente = { ...crearJugador(this.abajo, PUESTOS[k], this.rumbo), porra: 0, golpe: 0 };
 }

 /** Donde se planta, en la acera, delante de la escalera. */
 get salida(): Punto { return this.camino[3]; }
 /** Ya en la calle. */
 get arriba(): boolean { return this.s >= this.largo; }
 get teSigue(): boolean { return this.caza !== null; }
 /** En su puesto, sin nada que hacer. */
 get quieto(): boolean { return this.s === 0 && !this.caza; }

 private en(s: number): Punto {
  for (let i = 0; i + 1 < this.camino.length; i++) {
   const a = this.camino[i], b = this.camino[i + 1], l = lejos(a, b);
   if (s <= l || i + 2 === this.camino.length) { const k = Math.min(1, s / l); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
   s -= l;
  }
  return this.camino[3];
 }

 private poner(p: Punto, dt: number, mira: number | null) {
  const a = this.agente, v: Punto = [(p[0] - a.p[0]) / dt, (p[1] - a.p[1]) / dt], anda = Math.hypot(v[0], v[1]) > 0.2;
  const giro = (anda ? Math.atan2(v[0], v[1]) : mira ?? this.rumbo) - a.rumbo;
  this.agente = { ...a, p, v, y: alturaSuelo(this.arriba ? this.calle : this.abajo, p), rumbo: a.rumbo + Math.atan2(Math.sin(giro), Math.cos(giro)) * Math.min(1, 10 * dt), t: a.t + dt, golpe: Math.max(0, a.golpe - 4 * dt) };
 }

 /** El jugador ha muerto o ya no está: lo suelta. */
 abandonar(): void { this.caza = null; this.detenido = null; }

 /** `persiguen`: si van a por ti ahora mismo. */
 avanzar(dt: number, j: Quien, persiguen: boolean): 'atrapado' | 'echado' | null {
  for (let queda = Math.min(dt, 0.1); queda > 1e-9; queda -= PASO) { const r = this.paso(Math.min(PASO, queda), j, persiguen); if (r) return r; }
  return null;
 }

 private paso(dt: number, j: Quien, persiguen: boolean): 'atrapado' | 'echado' | null {
  if (this.caza) {
   this.detenido! += dt;
   this.caza.reducir(dt, this.suelo);
   this.agente = this.caza.agentes[0];
   if (this.detenido! < AJUSTES.detencion) return null;
   this.abandonar();
   return 'echado';
  }
  const a = this.agente, va = persiguen && lejos(j.p, this.salida) < G.cerca, mira = va ? Math.atan2(j.p[0] - a.p[0], j.p[1] - a.p[1]) : null;
  if (this.arriba && (va || lejos(a.p, this.salida) > LLEGA)) {
   // A por ti si te acercas, sin separarse de la escalera; si no, delante de ella.
   const d = lejos(j.p, this.salida), k = Math.min(1, G.radio / (d || 1)), meta: Punto = va && d < G.radio + 1.5 ? [this.salida[0] + (j.p[0] - this.salida[0]) * k, this.salida[1] + (j.p[1] - this.salida[1]) * k] : this.salida;
   const l = lejos(a.p, meta), f = l > 0.05 ? Math.min(1, ((va ? AJUSTES.policia.cansado : BAJA) * dt) / l) : 0;
   this.poner(moverCuerpo(this.calle, a.p, [(meta[0] - a.p[0]) * f, (meta[1] - a.p[1]) * f]), dt, mira);
  } else if (va || this.s > 0) {
   this.s = va ? Math.min(this.largo, this.s + G.sube * dt) : Math.max(0, this.s - BAJA * dt);
   this.poner(this.en(this.s), dt, mira);
  } else { this.poner(a.p, dt, null); }
  const cerca = va && this.arriba && lejos(this.agente.p, j.p) < 3;
  this.agente.porra = Math.max(0, Math.min(1, this.agente.porra + (cerca ? 5 : -4) * dt));
  if (!va || j.caido || !this.arriba || lejos(this.agente.p, j.p) >= G.alcance || sobreLaCalle(this.calle, j.p, j.y)) return null;
  this.caza = new Persecucion(this.calle, j.p, AJUSTES.policia, false);
  this.caza.desde(this.agente);
  this.suelo = [j.p[0], j.p[1]];
  this.detenido = 0;
  this.caza.reducir(0, this.suelo);
  this.puestos = this.caza.puestos ?? [];
  return 'atrapado';
 }
}
