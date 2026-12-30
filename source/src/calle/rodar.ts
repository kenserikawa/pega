// Ir sobre dos ruedas, en bici o en moto: se avanza hacia donde apunta y se gira poco a poco, menos cuanto más deprisa. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import type { Jugador } from './fisica.ts';
import { alturaSuelo, type Mundo, moverCuerpo } from './mundo.ts';

export type Rodada = { acelera: number; frena: number; rueda: number; gira: number; agarre: number; /** m: la curva más cerrada, con el manillar a tope. Sin él, gira en el sitio. */ radio?: number };
const EMPUJANDO = 2.2;                // rad/s: casi parado se la vuelve con los pies en el suelo
const MARCHA_ATRAS = 2;               // rad: pidiendo ir hacia atrás de donde apunta, primero frena
const corto = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Un fotograma: hacia `dir` (unitario, o [0, 0]: se deja ir) a `velocidad` m/s como mucho. */
export function pasoRodar(m: Mundo, j: Jugador, dir: Punto, velocidad: number, r: Rodada, dt: number): Jugador {
 const quiere = dir[0] !== 0 || dir[1] !== 0, d = quiere ? corto(Math.atan2(dir[0], dir[1]) - j.rumbo) : 0;
 let v = Math.hypot(j.v[0], j.v[1]);
 // En las curvas afloja; hacia atrás frena hasta casi parar y entonces se da la vuelta.
 const meta = quiere ? (Math.abs(d) > MARCHA_ATRAS ? 1 : velocidad * Math.max(0.3, Math.cos(d))) : 0;
 const a = meta > v ? r.acelera : quiere ? r.frena : r.rueda;
 v += Math.max(-a * dt, Math.min(a * dt, meta - v));
 const giro = Math.min(r.gira, r.agarre / Math.max(1, v), r.radio ? Math.max(EMPUJANDO, v / r.radio) : Infinity) * dt, rumbo = j.rumbo + Math.max(-giro, Math.min(giro, d));
 const u: Punto = [Math.sin(rumbo), Math.cos(rumbo)], p = moverCuerpo(m, j.p, [u[0] * v * dt, u[1] * v * dt]);
 // Contra una pared se lleva la velocidad con la que de verdad avanza.
 if (dt > 0) v = Math.max(0, Math.min(v, ((p[0] - j.p[0]) * u[0] + (p[1] - j.p[1]) * u[1]) / dt));
 if (!quiere && v < 0.05) v = 0;
 return { ...j, p, y: alturaSuelo(m, p), v: [u[0] * v, u[1] * v], vy: 0, rumbo, estado: 'suelo', t: j.t + dt, bufer: 0 };
}

/** `ladea`: cuánto se tumba de lo que pediría la curva, y `tope`, como mucho (rad). */
export type Estilo = { ladea: number; tope: number };
/** Una bici gira con el manillar y apenas se inclina. */
export const ESTILO_BICI: Estilo = { ladea: 0.35, tope: 0.2 };
const MANILLAR = 0.6, SE_NOTA = 1.8;  // rad como mucho, y cuánto más se gira de lo justo, para que se vea yendo deprisa
/** La cuesta que hay bajo las dos ruedas. */
export function cuestaEn(p: Punto, rumbo: number, alto: (p: Punto) => number, ejes: readonly [number, number]): number {
 const s = Math.sin(rumbo), c = Math.cos(rumbo);
 return Math.max(-0.4, Math.min(0.4, Math.atan2(alto([p[0] + s * ejes[0], p[1] + c * ejes[0]]) - alto([p[0] - s * ejes[1], p[1] - c * ejes[1]]), ejes[0] + ejes[1])));
}

/** Cómo se ve rodar: lo que se tumba en las curvas (positivo, a la derecha), lo que gira el manillar (positivo, a la izquierda), lo que sube la cuesta y las vueltas que llevan las ruedas. */
export class Balanceo {
 private estilo: Estilo;
 constructor(estilo: Estilo = { ladea: 1, tope: 0.55 }) { this.estilo = estilo; }
 giro = 0; ladeo = 0; cuesta = 0; vueltas = 0;
 private antes: number | null = null;
 /** `alto`: la altura del suelo en un punto; `ejes`: m del centro a cada rueda, delante y detrás. */
 avanzar(e: { p: Punto; rumbo: number; velocidad: number }, alto: (p: Punto) => number, ejes: readonly [number, number], radio: number, dt: number): this {
  const cuesta = cuestaEn(e.p, e.rumbo, alto, ejes), { ladea, tope } = this.estilo;
  if (dt > 0) {
   const w = this.antes === null ? 0 : corto(e.rumbo - this.antes) / dt, k = 1 - Math.exp(-dt / 0.12);
   this.ladeo += (Math.max(-tope, Math.min(tope, -Math.atan((e.velocidad * w) / 9.8) * ladea)) - this.ladeo) * k;
   this.giro += (Math.max(-MANILLAR, Math.min(MANILLAR, Math.atan(((ejes[0] + ejes[1]) * w) / Math.max(1, e.velocidad)) * SE_NOTA)) - this.giro) * k;
   this.cuesta = this.antes === null ? cuesta : this.cuesta + (cuesta - this.cuesta) * k;
   this.vueltas = (this.vueltas + (e.velocidad * dt) / radio) % (2 * Math.PI);
  }
  this.antes = e.rumbo;
  return this;
 }
}
export const RODADAS = { bici: AJUSTES.bici.rodada, patinete: AJUSTES.patinete.rodada, moto: AJUSTES.moto.rodada };
