// El vecino del balcón: está asomado a un balcón de verdad de la fachada y, si pintas justo debajo, chilla y avisa a la gente; si sigues, llama a la policía.
// Ni baja ni se mueve de ahí. Aquí, cuál es su balcón y lo que hace, sin three.js; lo dibuja balcon.ts.
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { parcela, PLANTAS_ALTA, vanosDe } from './casas.ts';
import { libre, type Mundo, sobreCalzada } from './mundo.ts';
import type { Dicho } from './opiniones.ts';
import { ALTO_BAJO, ALTO_PLANTA, fachadasACalle } from './trazos.ts';

/** `p`: al pie de la pared, bajo el centro del balcón; `y`: la altura de la losa. */
export type Balcon = { p: Punto; normal: Punto; y: number };
export type Vecino = { estado: 'asomado' | 'mira' | 'grita' | 'llama'; t: number; /** Hacia dónde mira. */ rumbo: number; telefono: number; dicho: Dicho | null };
/** Lo que pasa en la calle: dónde estás y, si estás pintando, al pie de qué punto de la pared. `atento`: aún no hay policía. */
export type Debajo = { p: Punto; pintas: { p: Punto; normal: Punto } | null; atento: boolean };

const { vecino: V } = AJUSTES;
export const GRITOS: readonly string[] = ['¡Eh, tú! ¡Que te estoy viendo!', '¡Oye! ¡Esa pared no es tuya!', '¡Que hay uno pintando aquí abajo!', '¡Deja la pared en paz!', '¡Que llamo a la policía!'];
const GIRA = 5, CUELLO = 1.2; // rad/s, y lo que se vuelve como mucho: no da la espalda a la barandilla
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const corto = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** El balcón más cercano a AJUSTES.vecino.junto: de la primera planta, sobre una pared en la que se puede pintar y con acera debajo. null si no hay ninguno. */
export function balconDelVecino(zona: Pick<Zona, 'edificios' | 'calles' | 'vados'>, m: Mundo): Balcon | null {
 const cerca = (p: Punto) => lejos(p, V.junto) < V.busca, aMano = new Set(zona.edificios.filter(e => e.planta.some(cerca)).map(e => parcela(e.id)));
 let mejor: Balcon | null = null, d = V.busca;
 // Parcelas enteras: los portales se reparten entre todas las fachadas de la casa, y de ellos salen los vanos.
 for (const f of fachadasACalle(zona.edificios.filter(e => aMano.has(parcela(e.id))), zona.calles, m.terreno, zona.vados)) {
  if ((f.casa.hueco !== 'balcon' && f.casa.hueco !== 'mixto') || f.plantas < 3 || f.plantas >= PLANTAS_ALTA) continue;
  const l = lejos(f.a, f.b), u: Punto = [(f.b[0] - f.a[0]) / l, (f.b[1] - f.a[1]) / l], base = f.cuesta?.base ?? 0, en = (s: number, fuera: number): Punto => [f.a[0] + u[0] * s + f.normal[0] * fuera, f.a[1] + u[1] * s + f.normal[1] * fuera];
  for (const v of vanosDe(f)) {
   const p = en(v.centro, 0);
   if (lejos(p, V.junto) >= d || v.bajo === 'portal' || v.bajo === 'garaje' || v.centro < 2 || v.centro > l - 2) continue;
   if (![-1, 0, 1].every(s => [0.6, 1.2, 1.8].every(x => { const q = en(v.centro + s, x); return libre(m, q) && !sobreCalzada(m, q); }))) continue;
   const suelo = Math.max(...[-1.1, 1.1].map(s => m.terreno.cota(...en(v.centro + s, 0))));
   let planta = 1;
   while (base + (planta - 1) * ALTO_PLANTA >= suelo + ALTO_BAJO) planta--;
   d = lejos(p, V.junto);
   mejor = { p, normal: f.normal, y: base + planta * ALTO_PLANTA + 0.08 };
  }
 }
 return mejor;
}

/** ¿Lo que pintas está justo debajo? En su misma pared y a menos de `cerca` metros. */
export const debajo = (b: Balcon, x: NonNullable<Debajo['pintas']>): boolean => lejos(b.p, x.p) < V.cerca && b.normal[0] * x.normal[0] + b.normal[1] * x.normal[1] > 0.8;

export class DelBalcon {
 readonly balcon: Balcon;
 private azar: () => number;
 private x: Vecino;
 private grito = -1;
 /** Lo que llevas pintado desde que te vio, lo que hace que lo dejaste y lo que le queda de no volver a asomarse por ti. */
 private lleva = 0; private para = 0; private descansa = 0;

 constructor(b: Balcon, azar: () => number = Math.random) { this.balcon = b; this.azar = azar; this.x = { estado: 'asomado', t: 0, rumbo: Math.atan2(b.normal[0], b.normal[1]), telefono: 0, dicho: null }; }
 get vecino(): Readonly<Vecino> { return this.x; }

 /** Un fotograma. `grita`: avisa a la gente de alrededor; `llama`: ha avisado a la policía. */
 avanzar(dt: number, j: Debajo): ('grita' | 'llama')[] {
  const x = this.x, pinta = !!j.pintas && debajo(this.balcon, j.pintas), pasa = (e: Vecino['estado']) => { x.estado = e; x.t = 0; }, r: ('grita' | 'llama')[] = [];
  x.t += dt;
  this.descansa = Math.max(0, this.descansa - dt);
  this.para = pinta ? 0 : this.para + dt;
  if (x.dicho && (x.dicho = { ...x.dicho, t: x.dicho.t + dt }).t >= AJUSTES.publico.dura) x.dicho = null;
  if (!j.atento) { if (x.estado !== 'asomado') pasa('asomado'); } // ya viene la policía
  else if (x.estado === 'asomado') { if (pinta && !this.descansa) { this.lleva = 0; pasa('mira'); } }
  else if (this.para > V.olvida && x.estado !== 'llama') pasa('asomado');
  else {
   if (pinta) this.lleva += dt;
   if (x.estado === 'mira' && this.lleva >= V.tarda) {
    pasa('grita');
    this.grito = this.grito < 0 ? Math.floor(this.azar() * GRITOS.length) % GRITOS.length : (this.grito + 1) % GRITOS.length;
    x.dicho = { que: 'mal', frase: GRITOS[this.grito], t: 0 };
    r.push('grita');
   } else if (x.estado === 'grita' && this.lleva >= V.tarda + V.margen) pasa('llama');
   else if (x.estado === 'llama' && x.t >= AJUSTES.gente.llamar) { this.descansa = V.descansa; pasa('asomado'); r.push('llama'); }
  }
  const alFrente = Math.atan2(this.balcon.normal[0], this.balcon.normal[1]), quiere = x.estado === 'asomado' ? 0 : Math.max(-CUELLO, Math.min(CUELLO, corto(Math.atan2(j.p[0] - this.balcon.p[0], j.p[1] - this.balcon.p[1]) - alFrente)));
  const falta = corto(alFrente + quiere - x.rumbo);
  x.rumbo += Math.max(-GIRA * dt, Math.min(GIRA * dt, falta));
  x.telefono = Math.max(0, Math.min(1, x.telefono + (x.estado === 'llama' ? 4 : -4) * dt));
  return r;
 }
}
