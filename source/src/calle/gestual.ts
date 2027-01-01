// El gesto de la rueda que lleva puesto un muñeco, el propio o el de otro: entra, se mantiene y, al quitarlo, se va sin tirones.
// Pone el cuerpo (poseEmote) y, al señalar y al chocar la mano, lleva la derecha a su punto (Muneco.alcanzar).
import { type Emote, manoChoque, PALMA, puntoSenalado, type Vec3 } from './emotes.ts';
import { sinMovimiento } from './movimiento.ts';
import { mezclarPoses, type Pose, poseEmote } from './poses.ts';

const SALE = 0.22;            // s que tarda en irse
const MANO = 0.32;            // s que tarda el brazo en llegar a su punto
const SIGUE = 0.2;            // s en que la mano sigue a donde se señala: lo de los demás llega a saltos
const UNE = 0.16;             // s en que la mano va a la del otro, o vuelve
const suave = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
const corto = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const hacia = (x: number, meta: number, s: number, dt: number) => x + (meta - x) * (1 - Math.exp(-dt / s));

/** Un gesto puesto: `t`, segundos con él; `peso`, de 1 a 0 mientras se va; `juntos` y `une`, los del choque. */
type Puesto = { cual: Emote; t: number; peso: number; juntos: number | null; une: number; socio: Vec3 | null };
/** Lo de fuera en cada fotograma: a dónde se señala (rad, desde el rumbo del cuerpo) y los pies de con quien se choca. */
export type ConGesto = { mira?: { giro: number; alto: number } | null; socio?: Vec3 | null };
type ConMano = { alcanzar(punto: Vec3, peso: number, rumbo: number, muneca?: number): void };

const conMano = (c: Emote) => c === 'senala' || c === 'choque';

export class Gestual {
 private actual: Puesto | null = null;
 /** El que se está yendo. */
 private antes: Puesto | null = null;
 private giro = 0;
 private alto = 0;
 private apunta = false;

 get emote(): Emote | null { return this.actual?.cual ?? null; }
 /** Segundos con el de ahora. */
 get t(): number { return this.actual?.t ?? 0; }
 /** Tiene la mano con la de otro. */
 get chocando(): boolean { return this.actual?.cual === 'choque' && !!this.actual.socio; }
 /** Hace falta seguir dibujando. */
 get vivo(): boolean { return !!this.antes || (!!this.actual && !sinMovimiento()); }

 /** Pone un gesto, o lo quita con null. El mismo que ya está, no hace nada. */
 poner(cual: Emote | null): void {
  if (cual === this.emote) return;
  this.antes = this.actual && !sinMovimiento() ? this.actual : null;
  this.actual = cual && { cual, t: 0, peso: 1, juntos: null, une: 0, socio: null };
  if (cual !== 'senala') this.apunta = false;
 }

 avanzar(dt: number, con: ConGesto = {}): void {
  const a = this.actual, b = this.antes, quieto = sinMovimiento();
  if (b) { b.t += dt; if (b.juntos !== null) b.juntos += dt; b.peso -= dt / SALE; if (b.peso <= 0) this.antes = null; }
  if (!a) return;
  a.t += dt;
  if (a.cual === 'senala' && con.mira) {
   const { giro, alto } = con.mira, ya = this.apunta && !quieto;
   this.giro = ya ? this.giro + corto(giro - this.giro) * (1 - Math.exp(-dt / SIGUE)) : giro;
   this.alto = ya ? hacia(this.alto, alto, SIGUE, dt) : alto;
   this.apunta = true;
  }
  if (a.cual === 'choque') {
   const s = con.socio ?? null;
   if (s) { a.juntos = a.socio && a.juntos !== null ? a.juntos + dt : 0; a.socio = s; a.une = quieto ? 1 : Math.min(1, a.une + dt / UNE); }
   // Se ha ido: la mano vuelve a ofrecerse, y la próxima vez se empieza de cero.
   else if (a.socio) { a.une = quieto ? 0 : a.une - dt / UNE; if (a.juntos !== null) a.juntos += dt; if (a.une <= 0) { a.une = 0; a.socio = null; a.juntos = null; } }
  }
 }

 private de(p: Pose, x: Puesto, quieto?: boolean): Pose {
  return poseEmote(p, x.cual, x.t, { giro: this.giro, alto: this.alto, juntos: x.juntos, une: x.une, ...(quieto !== undefined && { quieto }) });
 }

 /** La postura con el gesto encima de la que se trae. */
 pose(p: Pose): Pose {
  const b = this.antes;
  // El que se va, como estaba, desvaneciéndose; el nuevo entra por encima.
  const r = b ? mezclarPoses(p, this.de(p, b, false), suave(b.peso)) : p;
  return this.actual ? this.de(r, this.actual) : r;
 }

 /** Lleva la mano derecha a donde toca, si el gesto lo pide. Después de poner y colocar al muñeco. */
 mano(m: ConMano, pies: Vec3, rumbo: number): void {
  const a = this.actual, x = a && conMano(a.cual) ? a : this.antes && conMano(this.antes.cual) ? this.antes : null;
  if (!x) return;
  const quieto = sinMovimiento(), peso = (quieto ? 1 : suave(x.t / MANO)) * suave(x.peso);
  if (x.cual === 'senala') {
   // Llega pasándose un poco hacia arriba y se asienta; después, apenas respira.
   const sobra = quieto ? 0 : 0.16 * Math.exp(-5 * x.t) * Math.sin(9 * x.t) + 0.006 * Math.sin(1.9 * x.t);
   m.alcanzar(puntoSenalado(pies, rumbo, this.giro, this.alto + sobra), peso, rumbo);
  } else m.alcanzar(manoChoque(pies, rumbo, x.socio, x.t, x.juntos ?? 0, x.une, quieto), peso, rumbo, PALMA.dobla);
 }
}
