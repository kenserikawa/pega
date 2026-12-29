// A los demás se les ve por detrás, recorriendo el camino que hicieron de verdad: nada se adivina.
import type { Muestra } from '../../comun/recorrido.ts';

/** Alguien en un momento. `velocidad`: m/s por el suelo. */
export type Visto = Muestra & { quien: number; velocidad: number };
/** `entra`: empieza un tramo que no sigue al anterior, así que hasta ahí no se camina. */
type Guardada = Muestra & { entra: boolean };
type Otro = {
 muestras: Guardada[];
 /** Lo que hay que sumar a su reloj para tener el de aquí, según el mensaje que menos ha tardado. */
 desfase: number;
 /** Por dónde va, en su reloj: nunca hacia atrás. */
 va: number;
 seFue: boolean;
};

const SEGUIDO = 1;           // m: si un tramo empieza más lejos de donde acabó el anterior, es otro camino
const VELOCIDAD_MAX = 15;    // m/s: nadie va tan deprisa
const RELOJ_ROTO = 5000;     // ms: tanta diferencia no es un mensaje lento, es que un reloj se ha parado
const AJUSTE = 0.25;         // lo que cambia el retraso por cada segundo que pasa

const distancia = (a: Muestra, b: Muestra) => Math.hypot(b.x - a.x, b.z - a.z);

export class Reproductor {
 /** Cuánto por detrás se les ve (ms). Al cambiarlo se llega poco a poco. */
 retraso = 2300;
 private real: number | null = null;
 private ultima = 0;
 private otros = new Map<number, Otro>();

 recibir(quien: number, m: readonly Muestra[], ahora: number): void {
  const fin = m.at(-1);
  if (!fin) return;
  const desfase = ahora - fin.t;
  let o = this.otros.get(quien);
  if (!o || desfase - o.desfase > RELOJ_ROTO) this.otros.set(quien, o = { muestras: [], desfase, va: -Infinity, seFue: false });
  o.desfase = Math.min(o.desfase, desfase);
  o.seFue = false;
  const antes = o.muestras.at(-1), entra = !!antes && distancia(antes, m[0]) > SEGUIDO;
  let primera = true;
  for (const q of m) {
   const a = o.muestras.at(-1);
   if (a && q.t <= a.t) continue; // ya se tenía
   o.muestras.push({ ...q, entra: (primera && entra) || (!!a && distancia(a, q) / ((q.t - a.t) / 1000) > VELOCIDAD_MAX) });
   primera = false;
  }
 }

 sefue(quien: number): void {
  const o = this.otros.get(quien);
  if (o) o.seFue = true;
 }

 vaciar(): void { this.otros.clear(); }

 /** Las muestras que se guardan, de todos. */
 get guardadas(): number { return [...this.otros.values()].reduce((n, o) => n + o.muestras.length, 0); }

 en(ahora: number): Visto[] {
  const paso = Math.max(0, ahora - this.ultima) * AJUSTE, falta = this.real === null ? 0 : this.retraso - this.real;
  this.real = this.real === null ? this.retraso : this.real + Math.max(-paso, Math.min(paso, falta));
  this.ultima = ahora;
  const r: Visto[] = [];
  for (const [quien, o] of this.otros) {
   const t = o.va = Math.max(o.va, ahora - this.real - o.desfase), l = o.muestras;
   if (o.seFue && t >= l[l.length - 1].t) { this.otros.delete(quien); continue; }
   while (l.length > 1 && l[1].t <= t) l.shift();
   const a = l[0], b = l[1];
   if (!b || b.entra || t <= a.t) { r.push({ ...sin(a), quien, velocidad: 0 }); continue; }
   const s = (b.t - a.t) / 1000, k = (t - a.t) / (b.t - a.t), de = (x: number, y: number) => x + (y - x) * k;
   const vuelta = Math.atan2(Math.sin(b.rumbo - a.rumbo), Math.cos(b.rumbo - a.rumbo));
   r.push({ quien, t, x: de(a.x, b.x), y: de(a.y, b.y), z: de(a.z, b.z), rumbo: a.rumbo + vuelta * k, gesto: a.gesto, velocidad: distancia(a, b) / s });
  }
  return r;
 }
}

const sin = ({ entra: _, ...m }: Guardada): Muestra => m;
