// El cuerpo sin fuerzas tras un golpe: puntos con peso unidos por varillas, que chocan con el suelo, las paredes y los coches. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { BRAZO, HUESOS, MUSLO, PIERNA } from './cuerpo.ts';
import { type Casco, dentroDelCasco, type EnMarcha } from './atropello.ts';
import { GRAVEDAD } from './fisica.ts';

export type V3 = [number, number, number];
/** Cada punto, con su peso (kg) y su radio (m). `vientre`, delante del tronco, le da fondo: así se sabe hacia dónde mira. */
const PUNTOS = {
 cabeza: [5, 0.11], cuello: [6, 0.07], hombroI: [8, 0.07], hombroD: [8, 0.07], vientre: [10, 0.07], caderaI: [9, 0.1], caderaD: [9, 0.1],
 codoI: [2, 0.045], codoD: [2, 0.045], manoI: [1.2, 0.04], manoD: [1.2, 0.04],
 rodillaI: [5, 0.06], rodillaD: [5, 0.06], pieI: [3, 0.055], pieD: [3, 0.055],
} as const;
export type Nombre = keyof typeof PUNTOS;
export type Puntos = Record<Nombre, V3>;
export const NOMBRES = Object.keys(PUNTOS) as Nombre[];
const N = NOMBRES.length, INVERSA = NOMBRES.map(n => 1 / PUNTOS[n][0]), RADIO = NOMBRES.map(n => PUNTOS[n][1]);
const I = Object.fromEntries(NOMBRES.map((n, i) => [n, i])) as Record<Nombre, number>;

/** De pie: de dónde salen los largos de las varillas. */
const MUNECA = 0.25, hueso = (n: string) => HUESOS.find(h => h.nombre === n)!.p;
const TRONCO: [Nombre, V3][] = [
 ['cuello', [0, 1.43, 0]], ['hombroI', hueso('brazoI')], ['hombroD', hueso('brazoD')], ['vientre', [0.12, 1.15, 0]], ['caderaI', hueso('musloI')], ['caderaD', hueso('musloD')],
];
const CABEZA = 0.18;
type Varilla = [number, number, number];
const VARILLAS: Varilla[] = [
 ...TRONCO.flatMap(([a, p], i) => TRONCO.slice(i + 1).map(([b, q]): Varilla => [I[a], I[b], Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])])),
 [I.cabeza, I.cuello, CABEZA],
 ...(['I', 'D'] as const).flatMap((l): Varilla[] => [
  [I[`hombro${l}`], I[`codo${l}`], BRAZO], [I[`codo${l}`], I[`mano${l}`], MUNECA], [I[`cadera${l}`], I[`rodilla${l}`], MUSLO], [I[`rodilla${l}`], I[`pie${l}`], PIERNA],
 ]),
];
/** Lo que no se puede juntar más: ni las piernas se cruzan, ni la rodilla entra en el pecho, ni las articulaciones se pliegan del todo. */
const HOLGURAS: Varilla[] = [
 [I.rodillaI, I.rodillaD, 0.13], [I.pieI, I.pieD, 0.12], [I.rodillaI, I.pieD, 0.12], [I.rodillaD, I.pieI, 0.12], [I.cabeza, I.vientre, 0.36], [I.cabeza, I.manoI, 0.14], [I.cabeza, I.manoD, 0.14],
 ...(['I', 'D'] as const).flatMap((l): Varilla[] => [
  [I.cabeza, I[`hombro${l}`], 0.2], [I.cabeza, I[`cadera${l}`], 0.62],
  [I[`cadera${l}`], I[`pie${l}`], 0.34], [I[`hombro${l}`], I[`mano${l}`], 0.2], [I[`hombro${l}`], I[`rodilla${l}`], 0.34], [I.vientre, I[`rodilla${l}`], 0.24],
  [I[`codo${l}`], I.vientre, 0.17], [I[`mano${l}`], I.vientre, 0.13], [I[`mano${l}`], I[`cadera${l}`], 0.13],
 ]),
];
/** Ni se puede alejar más: el muslo hacia atrás (unos 27°) y las piernas abiertas. */
const TOPES: Varilla[] = [[I.vientre, I.rodillaI, 0.715], [I.vientre, I.rodillaD, 0.715], [I.rodillaI, I.rodillaD, 0.7]];
/** Lo que se dobla: los tres puntos, y si la punta de en medio sale hacia delante (1) o hacia atrás (−1). */
const BISAGRAS = (['I', 'D'] as const).flatMap(l => [[I[`cadera${l}`], I[`rodilla${l}`], I[`pie${l}`], 1], [I[`hombro${l}`], I[`codo${l}`], I[`mano${l}`], -1]]);

const PASO = 1 / 240, VUELTAS = 8;
const ROCE_SUELO = 0.75, ROCE_COCHE = 0.35;   // coeficientes de rozamiento
const TENSION = 1.1;                          // 1/s: lo que se frena cada parte respecto al conjunto (los músculos y la ropa)
const MAXIMA = 28;                            // m/s
const QUIETO = 0.22, QUIETO_S = 0.35;

/** Un coche: su forma, a qué altura está y cuánto sube por metro hacia delante. */
export type EnElSuelo = EnMarcha & { casco: Casco; y: number; sube?: number };
/** `suelo`: su altura en (x, z). `apartar`: saca a una parte de radio r de paredes y postes. Los coches, donde acaban este fotograma. */
export type Alrededor = {
 suelo: (x: number, z: number) => number;
 apartar?: (antes: Punto, p: Punto, r: number) => Punto;
 coches?: EnElSuelo[];
};

const resta = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const punto = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unitario = (a: V3): V3 => { const l = largoDe(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// Math.hypot es muy lento, y esto se hace miles de veces por fotograma.
const largoDe = (a: V3) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
const lejos = (a: V3, b: V3) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); };

/** Los ejes del tronco: hacia dónde mira, hacia la cabeza y a su derecha. */
export function ejes(p: Puntos): { frente: V3; arriba: V3; derecha: V3 } {
 const alto: V3 = [0, 1, 2].map(k => p.hombroI[k] + p.hombroD[k] - p.caderaI[k] - p.caderaD[k]) as V3, arriba = unitario(alto);
 const lado: V3 = [0, 1, 2].map(k => p.hombroD[k] - p.hombroI[k] + p.caderaD[k] - p.caderaI[k]) as V3;
 const frente = unitario(cruz(arriba, lado));
 return { frente, arriba, derecha: cruz(frente, arriba) };
}

export class Trapo {
 private x: V3[];
 private antes: V3[];
 private suelos: number[] = [];
 private calma = 0;
 private resto = 0;
 /** Segundos desde el golpe. */
 t = 0;

 /** `v`: la velocidad que ya llevaba el cuerpo (m/s). El golpe lo da el coche al avanzar. */
 constructor(p: Puntos, v: V3) {
  this.x = NOMBRES.map(n => [...p[n]] as V3);
  this.antes = this.x.map(q => [q[0] - v[0] * PASO, q[1] - v[1] * PASO, q[2] - v[2] * PASO]);
 }

 get puntos(): Puntos { return Object.fromEntries(NOMBRES.map((n, i) => [n, this.x[i]])) as Puntos; }
 /** El centro de la cadera. */
 get centro(): V3 { const a = this.x[I.caderaI], b = this.x[I.caderaD]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; }
 get quieto(): boolean { return this.calma >= QUIETO_S; }
 /** La mayor velocidad de sus partes, en m/s. */
 get rapidez(): number { return Math.max(...this.x.map((p, i) => lejos(p, this.antes[i]) / PASO)); }

 avanzar(dt: number, a: Alrededor): void {
  this.t += dt;
  this.resto += Math.min(dt, 0.1);
  const n = Math.floor(this.resto / PASO + 1e-9);
  this.resto -= n * PASO;
  if (!n) return;
  this.suelos = this.x.map(p => a.suelo(p[0], p[2]));
  for (let k = 0; k < n; k++) this.paso(a, (n - 1 - k) * PASO);
  this.calma = this.rapidez < QUIETO ? this.calma + n * PASO : 0;
 }

 /** `falta`: segundos hasta el final del fotograma, para saber por dónde va cada coche. */
 private paso(a: Alrededor, falta: number) {
  const { x, antes } = this, masa = x.reduce((s, _, i) => s + 1 / INVERSA[i], 0), media: V3 = [0, 0, 0];
  for (let i = 0; i < N; i++) for (const e of [0, 1, 2]) media[e] += (x[i][e] - antes[i][e]) / INVERSA[i] / masa;
  const freno = 1 - TENSION * PASO, inicio: V3[] = [];
  for (let i = 0; i < N; i++) {
   const p = x[i], d = [0, 1, 2].map(e => media[e] + (p[e] - antes[i][e] - media[e]) * freno) as V3, l = largoDe(d), tope = l > MAXIMA * PASO ? (MAXIMA * PASO) / l : 1;
   inicio.push([p[0], p[1], p[2]]);
   for (const e of [0, 1, 2]) p[e] += d[e] * tope;
   p[1] -= GRAVEDAD * PASO * PASO;
  }
  this.antes = inicio;
  const { derecha } = ejes(this.puntos);
  for (let k = 0; k < VUELTAS; k++) {
   this.articular(derecha);
   for (const [i, j, l] of VARILLAS) this.separar(i, j, l, 0);
   for (const [i, j, l] of HOLGURAS) this.separar(i, j, l, 1);
   for (const [i, j, l] of TOPES) this.separar(i, j, l, -1);
   for (const c of a.coches ?? []) this.contraCoche(c, falta);
   for (let i = 0; i < N; i++) this.contraSuelo(i);
   if (a.apartar && k % 4 === 3) for (let i = 0; i < N; i++) this.contraPared(i, a.apartar);
  }
 }

 /** Los pone a `l` metros; con `solo` = 1, si están más cerca, y con −1, si están más lejos. */
 private separar(i: number, j: number, l: number, solo: number) {
  const a = this.x[i], b = this.x[j], d = lejos(a, b);
  if (d < 1e-6 || (l - d) * solo < 0) return;
  const f = (d - l) / d / (INVERSA[i] + INVERSA[j]);
  const fi = f * INVERSA[i], fj = f * INVERSA[j], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
  a[0] += x * fi; a[1] += y * fi; a[2] += z * fi;
  b[0] -= x * fj; b[1] -= y * fj; b[2] -= z * fj;
 }

 /** Rodillas y codos doblan solo hacia su lado. Lo que se le da a uno se les quita a los otros dos: si no, el cuerpo se empujaría a sí mismo. */
 private articular(derecha: V3) {
  const { x } = this;
  for (const [a, b, c, hacia] of BISAGRAS) {
   const largo = resta(x[c], x[a]), l = largoDe(largo) || 1, dir = cruz(derecha, [largo[0] / l, largo[1] / l, largo[2] / l]), m = largoDe(dir);
   if (m < 0.4) continue;
   const u: V3 = [(dir[0] / m) * hacia, (dir[1] / m) * hacia, (dir[2] / m) * hacia], ab = resta(x[b], x[a]), dobla = punto(ab, u);
   if (dobla >= 0.004) continue;
   const t = Math.max(0, Math.min(1, punto(ab, largo) / (l * l))), f = (0.5 * (0.004 - dobla)) / (INVERSA[b] + (1 - t) ** 2 * INVERSA[a] + t * t * INVERSA[c]);
   for (const e of [0, 1, 2]) { x[b][e] += u[e] * f * INVERSA[b]; x[a][e] -= u[e] * f * (1 - t) * INVERSA[a]; x[c][e] -= u[e] * f * t * INVERSA[c]; }
  }
 }

 private contraSuelo(i: number) {
  const p = this.x[i], hondo = this.suelos[i] + RADIO[i] - p[1];
  if (hondo <= 0) return;
  p[1] += hondo;
  this.rozar(i, [0, 1, 0], hondo * ROCE_SUELO, [0, 0, 0]);
 }

 private contraPared(i: number, apartar: NonNullable<Alrededor['apartar']>) {
  const p = this.x[i], a = this.antes[i], q = apartar([a[0], a[2]], [p[0], p[2]], RADIO[i]), dx = q[0] - p[0], dz = q[1] - p[2], d = Math.hypot(dx, dz);
  if (d < 1e-6) return;
  p[0] = q[0]; p[2] = q[1];
  this.rozar(i, [dx / d, 0, dz / d], d * ROCE_SUELO, [0, 0, 0]);
 }

 private contraCoche(c: EnElSuelo, falta: number) {
  const s = Math.sin(c.rumbo), k = Math.cos(c.rumbo), cx = c.p[0] - s * c.velocidad * falta, cz = c.p[1] - k * c.velocidad * falta;
  for (let i = 0; i < N; i++) {
   const p = this.x[i], dx = p[0] - cx, dz = p[2] - cz;
   if (dx * dx + dz * dz > 7) continue;
   const frente = s * dx + k * dz, g = dentroDelCasco(c.casco, k * dx - s * dz, p[1] - c.y - (c.sube ?? 0) * frente, frente, RADIO[i]);
   if (!g) continue;
   const n: V3 = [k * g.n[0] + s * g.n[2], g.n[1], k * g.n[2] - s * g.n[0]];
   for (const e of [0, 1, 2]) p[e] += n[e] * g.hondo;
   this.rozar(i, n, g.hondo * ROCE_COCHE, [s * c.velocidad * PASO, 0, k * c.velocidad * PASO]);
  }
 }

 /** Rozamiento: lo que resbala respecto a lo que toca se frena, como mucho `max` metros en este paso. */
 private rozar(i: number, n: V3, max: number, suyo: V3) {
  const p = this.x[i], a = this.antes[i], d: V3 = [p[0] - a[0] - suyo[0], p[1] - a[1] - suyo[1], p[2] - a[2] - suyo[2]], h = punto(d, n);
  const t: V3 = [d[0] - n[0] * h, d[1] - n[1] * h, d[2] - n[2] * h], l = largoDe(t);
  if (l < 1e-9) return;
  const f = Math.min(1, max / l);
  p[0] -= t[0] * f; p[1] -= t[1] * f; p[2] -= t[2] * f;
 }
}
