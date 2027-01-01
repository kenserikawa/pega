// A los demás se les ve por detrás, recorriendo el camino que hicieron de verdad: nada se adivina. Con ellos va la policía que
// llevan encima, con el mismo reloj.
import type { Fase, Hace, Ocupa, Policia } from '../../comun/policia.ts';
import type { Con, Gesto, Muestra } from '../../comun/recorrido.ts';

/** Un policía o un vehículo en un momento. `velocidad`: m/s por el suelo. */
export type PistaVista<N extends string> = Omit<Con<N>, 't'> & { id: number; velocidad: number };
export type PoliciaVista = { fase: Fase; secreta: boolean; polis: PistaVista<Hace>[]; vehiculos: (PistaVista<Ocupa> & { clase: 'coche' | 'moto' })[] };
/** Alguien en un momento. `velocidad`: m/s por el suelo. `policia`: la que tiene encima. */
/** `aspecto`: lo que lleva puesto (comun/aspecto.ts). `apodo`: su nombre, si se sabe. `mira`: a dónde señalaba en lo último que llegó, [giro, alto] en milirradianes. */
export type Visto = Muestra & { quien: number; velocidad: number; policia?: PoliciaVista; aspecto?: string; apodo?: string; mira?: [number, number] };
/** `entra`: empieza un tramo que no sigue al anterior, así que hasta ahí no se camina. */
type Guardada<N extends string> = Con<N> & { entra: boolean };
/** `acaba`: su dueño ya no la cuenta, y se quita al llegar al final. */
type Pista<N extends string> = { muestras: Guardada<N>[]; acaba: boolean; clase?: 'coche' | 'moto' };
type Otro = {
 muestras: Guardada<Gesto>[];
 /** Lo que hay que sumar a su reloj para tener el de aquí, según el mensaje que menos ha tardado. */
 desfase: number;
 /** Por dónde va, en su reloj: nunca hacia atrás. */
 va: number;
 seFue: boolean;
 /** Cada cuánto dice que manda (s); null si no lo dice. */
 cada: number | null;
 /** Cuánto por detrás se le ve ahora (ms); null si aún no se le ha visto. */
 retraso: number | null;
 polis: Map<number, Pista<Hace>>;
 vehiculos: Map<number, Pista<Ocupa>>;
 /** Desde cuándo está en cada fase, en su reloj. */
 fases: { t: number; fase: Fase; secreta: boolean }[];
 /** A dónde señalaba en el último mensaje que lo decía. */
 mira?: [number, number];
};

const SEGUIDO = 1;           // m: si un tramo empieza más lejos de donde acabó el anterior, es otro camino
const VELOCIDAD_MAX = 15;    // m/s: nadie va tan deprisa
const RELOJ_ROTO = 5000;     // ms: tanta diferencia no es un mensaje lento, es que un reloj se ha parado
const CALLA = 3000;          // ms de más sin saber de quien huye para dejar de ver su policía
const AJUSTE = 0.25;         // lo que cambia el retraso por cada segundo que pasa

/** Lo que puede tardar en llegar un mensaje (ms). */
export const MARGEN = 300;

const distancia = (a: Con<string>, b: Con<string>) => Math.hypot(b.x - a.x, b.z - a.z);

/** Lo que se le ve por detrás a quien manda cada `cada` segundos (ms). */
export const retrasoDe = (cada: number): number => (cada || 2) * 1000 + MARGEN;

function meter<N extends string>(l: Guardada<N>[], m: readonly Con<N>[]): void {
 const antes = l.at(-1), entra = !!antes && distancia(antes, m[0]) > SEGUIDO;
 let primera = true;
 for (const q of m) {
  const a = l.at(-1);
  if (a && q.t <= a.t) continue; // ya se tenía
  l.push({ ...q, entra: (primera && entra) || (!!a && distancia(a, q) / ((q.t - a.t) / 1000) > VELOCIDAD_MAX) });
  primera = false;
 }
}

/** Dónde estaba en `t`. Olvida lo ya pasado. */
function mirar<N extends string>(l: Guardada<N>[], t: number): Con<N> & { velocidad: number } {
 while (l.length > 1 && l[1].t <= t) l.shift();
 const a = l[0], b = l[1];
 if (!b || b.entra || t < a.t) return { ...sin(a), velocidad: 0 };
 const s = (b.t - a.t) / 1000, k = (t - a.t) / (b.t - a.t), de = (x: number, y: number) => x + (y - x) * k;
 const vuelta = Math.atan2(Math.sin(b.rumbo - a.rumbo), Math.cos(b.rumbo - a.rumbo));
 return { t, x: de(a.x, b.x), y: de(a.y, b.y), z: de(a.z, b.z), rumbo: a.rumbo + vuelta * k, gesto: a.gesto, velocidad: distancia(a, b) / s };
}

/** Las que cuenta el último mensaje siguen; las demás se acaban. */
function apuntar<N extends string>(pistas: Map<number, Pista<N>>, llegan: readonly { id: number; muestras: Con<N>[]; clase?: 'coche' | 'moto' }[]): void {
 for (const p of pistas.values()) p.acaba = true;
 for (const { id, muestras, clase } of llegan) {
  let p = pistas.get(id);
  if (!p || p.clase !== clase) pistas.set(id, p = { muestras: [], acaba: false, clase });
  p.acaba = false;
  meter(p.muestras, muestras);
 }
}

/** Las que se ven en `t`. Las acabadas se quitan. */
function verPistas<N extends string>(pistas: Map<number, Pista<N>>, t: number): (PistaVista<N> & { clase?: 'coche' | 'moto' })[] {
 const r: (PistaVista<N> & { clase?: 'coche' | 'moto' })[] = [];
 for (const [id, p] of pistas) {
  if (p.acaba && t >= p.muestras[p.muestras.length - 1].t) { pistas.delete(id); continue; }
  if (t < p.muestras[0].t) continue; // aún no ha aparecido
  const { t: _, ...v } = mirar(p.muestras, t);
  r.push({ ...v, id, ...(p.clase && { clase: p.clase }) });
 }
 return r;
}

export class Reproductor {
 /** Cuánto por detrás se ve a quien no dice cada cuánto manda (ms). */
 retraso = 2000 + MARGEN;
 private ultima = 0;
 private otros = new Map<number, Otro>();

 recibir(quien: number, m: readonly Muestra[], ahora: number, mas: { cada?: number; policia?: Policia | null; mira?: [number, number] } = {}): void {
  const fin = m.at(-1);
  if (!fin) return;
  const desfase = ahora - fin.t;
  let o = this.otros.get(quien);
  if (!o || desfase - o.desfase > RELOJ_ROTO) this.otros.set(quien, o = { muestras: [], desfase, va: -Infinity, seFue: false, cada: null, retraso: null, polis: new Map(), vehiculos: new Map(), fases: [] });
  o.desfase = Math.min(o.desfase, desfase);
  o.seFue = false;
  o.cada = mas.cada ?? null;
  if (mas.mira) o.mira = mas.mira;
  // Quieto y visto ya hasta el final: verlo con menos retraso no se nota.
  const antes = o.muestras.at(-1);
  if (antes && o.retraso !== null && o.va >= antes.t && distancia(antes, m[0]) <= SEGUIDO) o.retraso = Math.min(o.retraso, this.meta(o));
  meter(o.muestras, m);
  const { policia } = mas;
  apuntar(o.polis, policia?.polis ?? []);
  apuntar(o.vehiculos, policia?.vehiculos ?? []);
  if (policia) o.fases.push({ t: m[0].t, fase: policia.fase, secreta: policia.secreta });
 }

 sefue(quien: number): void {
  const o = this.otros.get(quien);
  if (o) o.seFue = true;
 }

 vaciar(): void { this.otros.clear(); }

 /** Las muestras que se guardan, de todos y de su policía. */
 get guardadas(): number {
  let n = 0;
  for (const o of this.otros.values()) { n += o.muestras.length + o.fases.length; for (const p of [...o.polis.values(), ...o.vehiculos.values()]) n += p.muestras.length; }
  return n;
 }

 private meta(o: Otro): number { return o.cada === null ? this.retraso : retrasoDe(o.cada); }

 /** Cuánto por detrás se le ve ahora (ms). */
 retrasoDe(quien: number): number { return this.otros.get(quien)?.retraso ?? this.retraso; }

 en(ahora: number): Visto[] {
  const paso = Math.max(0, ahora - this.ultima) * AJUSTE;
  this.ultima = ahora;
  const r: Visto[] = [];
  for (const [quien, o] of this.otros) {
   // se llega poco a poco
   const meta = this.meta(o), falta = o.retraso === null ? 0 : meta - o.retraso;
   o.retraso = o.retraso === null ? meta : o.retraso + Math.max(-paso, Math.min(paso, falta));
   const t = o.va = Math.max(o.va, ahora - o.retraso - o.desfase);
   if (o.seFue && t >= o.muestras[o.muestras.length - 1].t) { this.otros.delete(quien); continue; }
   const v: Visto = { ...mirar(o.muestras, t), quien };
   if (o.mira) v.mira = o.mira;
   // Con policía se manda siempre, también quieto: si calla es que se le ha bloqueado el móvil o no tiene cobertura.
   if (o.cada !== null && t > o.muestras[o.muestras.length - 1].t + o.cada * 1000 + CALLA) { o.polis.clear(); o.vehiculos.clear(); }
   const polis = verPistas(o.polis, t), vehiculos = verPistas(o.vehiculos, t) as PoliciaVista['vehiculos'];
   while (o.fases.length > 1 && o.fases[1].t <= t) o.fases.shift();
   if (polis.length || vehiculos.length) v.policia = { fase: o.fases[0].fase, secreta: o.fases[0].secreta, polis, vehiculos };
   r.push(v);
  }
  return r;
 }
}

const sin = <N extends string>({ entra: _, ...m }: Guardada<N>): Con<N> => m as Con<N>;
