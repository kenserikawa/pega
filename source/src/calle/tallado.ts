// Una pegatina en una escultura: se busca la superficie de verdad desde fuera, en su ángulo y a su altura, y el papel se amolda a ella.
// Cuentas sobre los triángulos de la malla, sin Three.js.
import type { Punto } from '../../datos/lib/tipos.ts';

type V3 = [number, number, number];
/** Una malla quieta: girada `rumbo` y con su origen en (p, y). */
export type Cuerpo = { pos: ArrayLike<number>; indice: ArrayLike<number>; p: Punto; y: number; rumbo: number };
/** Dónde y hacia dónde queda, en las medidas de la malla; `cerca`: los triángulos de alrededor. */
type Asiento = { punto: V3; n: V3; cerca: number[] };

const LEJOS = 3;            // m del eje desde donde se busca, hacia dentro
const ALREDEDOR = 0.16;     // m: lo que puede tocar el papel, girado
const ALTURAS = [0, ...Array.from({ length: 24 }, (_, i) => [-(i + 1) * 0.05, (i + 1) * 0.05]).flat()]; // si a su altura no hay nada, la más cercana
const LADO = 8;             // trozos por lado del papel
const VUELO = 0.08, HUECO = 0.045; // desde dónde se deja caer cada punto, y cuánto puede hundirse o asomar

const resta = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const punto = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unir = (a: V3, k: number, b: V3): V3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const unitario = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** La primera cara que mira al rayo, de las dadas (o de todas). */
function corte(c: Cuerpo, o: V3, d: V3, cuales?: number[]): { t: number; n: V3 } | null {
 let t = Infinity, n: V3 | null = null;
 const en = (i: number): V3 => { const k = c.indice[i] * 3; return [c.pos[k], c.pos[k + 1], c.pos[k + 2]]; };
 const total = cuales ? cuales.length : c.indice.length / 3;
 for (let j = 0; j < total; j++) {
  const i = (cuales ? cuales[j] : j) * 3, a = en(i), e = resta(en(i + 1), a), f = resta(en(i + 2), a), m = cruz(e, f), baja = -punto(d, m);
  if (baja <= 1e-14) continue;
  const w = resta(o, a), s = punto(w, m) / baja;
  if (s < 0 || s >= t) continue;
  const q = cruz(w, d), u = punto(f, q) / baja, v = -punto(e, q) / baja; // baricéntricas
  if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
  t = s; n = m;
 }
 return n && { t, n: unitario(n) };
}

function alrededor(c: Cuerpo, p: V3): number[] {
 const r: number[] = [];
 for (let i = 0; i < c.indice.length; i += 3) {
  let dentro = true;
  for (let e = 0; e < 3 && dentro; e++) {
   const a = c.pos[c.indice[i] * 3 + e], b = c.pos[c.indice[i + 1] * 3 + e], d = c.pos[c.indice[i + 2] * 3 + e];
   dentro = Math.min(a, b, d) <= p[e] + ALREDEDOR && Math.max(a, b, d) >= p[e] - ALREDEDOR;
  }
  if (dentro) r.push(i / 3);
 }
 return r;
}

/** A la derecha y hacia arriba del papel, visto de frente. */
function ejes(n: V3, fuera: V3): [V3, V3] {
 const d = unitario(cruz([0, 1, 0], Math.abs(n[1]) > 0.95 ? fuera : n));
 return [d, unitario(cruz(n, d))];
}

/** Dónde queda la pegatina guardada en (`u`, `v`) alrededor de `eje`, con el suelo a `pie`; null si por ahí no hay nada. */
export function asentar(c: Cuerpo, eje: Punto, pie: number, u: number, v: number): Asiento | null {
 const cs = Math.cos(c.rumbo), sn = Math.sin(c.rumbo), dx = eje[0] - c.p[0], dz = eje[1] - c.p[1], a = u - c.rumbo;
 const fuera: V3 = [Math.sin(a), 0, Math.cos(a)], dentro: V3 = [-fuera[0], 0, -fuera[2]], x = dx * cs - dz * sn, z = dx * sn + dz * cs;
 for (const k of ALTURAS) {
  if (v + k < 0.15) continue;
  const o: V3 = [x + fuera[0] * LEJOS, pie + v + k - c.y, z + fuera[2] * LEJOS], g = corte(c, o, dentro);
  if (!g || g.t > LEJOS + 0.5) continue;
  const centro = unir(o, g.t, dentro), cerca = alrededor(c, centro);
  // Hacia dónde mira la superficie en lo que ocupa el papel, no solo la cara del centro.
  const [d, h] = ejes(g.n, fuera);
  let n: V3 = g.n;
  for (const i of [-0.035, 0, 0.035]) for (const j of [-0.035, 0, 0.035]) {
   const s = corte(c, unir(unir(unir(centro, i, d), j, h), VUELO, g.n), [-g.n[0], -g.n[1], -g.n[2]], cerca);
   if (s && Math.abs(s.t - VUELO) < HUECO) n = unir(n, 1, s.n);
  }
  return { punto: centro, n: unitario(n), cerca };
 }
 return null;
}

export const alMundo = (c: Cuerpo, [x, y, z]: V3): V3 => { const s = Math.sin(c.rumbo), k = Math.cos(c.rumbo); return [c.p[0] + x * k + z * s, c.y + y, c.p[1] - x * s + z * k]; };

/** El papel de `lado` metros, girado `giro` y a `fuera` metros de la superficie, en el mundo. `uv`: u0, v0, u1, v1. */
export function amoldar(c: Cuerpo, a: Asiento, giro: number, lado: number, fuera: number, uv: [number, number, number, number]): { pos: number[]; nor: number[]; uv: number[]; indices: number[] } {
 const h = { pos: [] as number[], nor: [] as number[], uv: [] as number[], indices: [] as number[] };
 const [d, arriba] = ejes(a.n, a.n), cs = Math.cos(giro), sn = Math.sin(giro), abajo: V3 = [-a.n[0], -a.n[1], -a.n[2]];
 const s = Math.sin(c.rumbo), k = Math.cos(c.rumbo), n: V3 = [a.n[0] * k + a.n[2] * s, a.n[1], -a.n[0] * s + a.n[2] * k];
 for (let j = 0; j <= LADO; j++) for (let i = 0; i <= LADO; i++) {
  const x = (i / LADO - 0.5) * lado, y = (j / LADO - 0.5) * lado, base = unir(unir(a.punto, x * cs - y * sn, d), x * sn + y * cs, arriba);
  const g = corte(c, unir(base, VUELO, a.n), abajo, a.cerca), sube = g && Math.abs(g.t - VUELO) < HUECO ? VUELO - g.t : 0;
  h.pos.push(...alMundo(c, unir(base, sube + fuera, a.n)));
  h.nor.push(...n);
  h.uv.push(uv[0] + (i / LADO) * (uv[2] - uv[0]), uv[1] + (j / LADO) * (uv[3] - uv[1]));
 }
 for (let j = 0; j < LADO; j++) for (let i = 0; i < LADO; i++) { const q = j * (LADO + 1) + i, r = q + LADO + 1; h.indices.push(q, q + 1, r + 1, q, r + 1, r); }
 return h;
}
