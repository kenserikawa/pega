// Hacer de cebo: si pintas a la vista de la policía que persigue a otro, uno de los suyos va a por ti. Aquí, cuándo se pide y a quién. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import type { Hace } from '../comun/policia.ts';
import { AJUSTES } from './ajustes.ts';
import type { Visto } from './red/reproductor.ts';

/** El policía `poli` de los que persiguen a `quien`. */
export type Pide = { quien: number; poli: number };
const { ve: VE, retraso: RETRASO, repite: REPITE, espera: ESPERA, descansa: DESCANSA } = AJUSTES.cebo;
const EN_ALTO = AJUSTES.vertical.apoyo; // m sobre la calle
const CORREN: readonly Hace[] = ['corre', 'porra', 'golpea'];

/**
 * El más cercano que te ve pintar y se puede separar: a pie, de uniforme, en condiciones y sin ser el último. A quien está en alto (en una escalera o una azotea) no se le pide: su dueño diría que no.
 * `ve`: si se ve ese punto. `suelo`: la altura de la calle ahí.
 * `retrasoDe`: cuánto por detrás se ve a cada uno (ms); con más del debido, daría un salto al cambiar de manos.
 */
export function quienMeVe(yo: Punto, vistos: readonly Visto[], ve: (p: Punto) => boolean, suelo: (p: Punto) => number, retrasoDe: (quien: number) => number, vetado: (quien: number) => boolean): Pide | null {
 let r: Pide | null = null, cerca: number = VE;
 for (const { quien, policia: x } of vistos) {
  if (x?.fase !== 'persecucion' || x.secreta || x.polis.length < 2 || x.vehiculos.some(v => v.clase === 'moto') || vetado(quien) || retrasoDe(quien) > RETRASO) continue;
  for (const p of x.polis) {
   const d = Math.hypot(p.x - yo[0], p.z - yo[1]);
   if (d > cerca || !CORREN.includes(p.gesto) || p.y - suelo([p.x, p.z]) > EN_ALTO || !ve([p.x, p.z])) continue;
   r = { quien, poli: p.id };
   cerca = d;
  }
 }
 return r;
}

export class Cebo {
 private pedido: (Pide & { t: number }) | null = null;
 private pausa = 0;
 /** A quién no se le pide, porque no contesta (su web es de antes), y por cuántos segundos. */
 private callan = new Map<number, number>();
 /** Los que se han dejado de esperar. */
 private tarde = new Set<number>();

 /** `puedo`: pintando y sin nadie encima. Devuelve a quién pedírselo ahora. */
 avanzar(dt: number, puedo: boolean, meVe: () => Pide | null): Pide | null {
  for (const [q, s] of this.callan) if (s > dt) this.callan.set(q, s - dt); else this.callan.delete(q);
  this.pausa = Math.max(0, this.pausa - dt);
  const x = this.pedido;
  if (x) {
   if ((x.t += dt) < ESPERA) return null;
   this.callan.set(x.quien, DESCANSA);
   this.tarde.add(x.poli);
   this.pedido = null;
  }
  const r = puedo && this.pausa <= 1e-9 ? meVe() : null;
  if (r) this.pedido = { ...r, t: 0 };
  return r;
 }

 /** Se ha pedido uno y aún no han contestado. */
 get esperando(): boolean { return !!this.pedido; }
 vetado(quien: number): boolean { return this.callan.has(quien); }

 /** `mio`: va a por ti. `tarde`: lo han dado cuando ya no se esperaba. null: que no, o no es lo pedido. */
 contesta(de: number, poli: number, si: boolean): 'mio' | 'tarde' | null {
  const x = this.pedido;
  if (x?.quien !== de || x.poli !== poli) return this.tarde.delete(poli) && si ? 'tarde' : null;
  this.pedido = null;
  if (si) return 'mio';
  this.pausa = REPITE;
  return null;
 }

 /** Se ha cortado la conexión, o ya no se está en la calle. */
 vaciar(): void { this.pedido = null; this.tarde.clear(); this.callan.clear(); this.pausa = 0; }
}
