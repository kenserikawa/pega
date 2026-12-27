// Un trazo de spray: el chorro que se difumina, las motas que salpican y los chorretones, según la boquilla. Cuentas
// puras, en mm de la zona, y siempre iguales para el mismo trazo: se ve lo mismo al pintarlo que al recargar.
import { AJUSTES } from './ajustes.ts';
import type { Trazo } from './graffiti.ts';

export type Boquilla = (typeof AJUSTES.boquillas)[number];
export type Spray = {
 /** El recorrido, ya redondeado: x, y, x, y… */
 linea: number[];
 /** Pasadas sobre todo el recorrido, de la más ancha y floja a la que cubre el centro. */
 pasadas: { ancho: number; alfa: number }[];
 /** x, y y radio. */
 motas: [number, number, number][];
 /** x, y de donde sale, cuánto baja y su ancho. */
 chorretones: [number, number, number, number][];
};

const CUBRE = 0.985; // lo que tapa el centro con todas las pasadas
const TROZO = 12;                 // mm entre dos puntos del recorrido redondeado
const PASO = 10;                  // mm de recorrido por cada tirada de motas
const ESQUINA = Math.cos((55 * Math.PI) / 180); // giros más cerrados se quedan en pico
const BAJA = 0.3;                 // lo que baja un chorretón por cada mm que se sigue pintando

/** La boquilla de un trazo: la de grosor más parecido (los guardados con otros grosores también valen). */
export const boquillaDe = (grosor: number): Boquilla => AJUSTES.boquillas.reduce((a, b) => (Math.abs(b.grosor - grosor) < Math.abs(a.grosor - grosor) ? b : a));

/** Curva que pasa por todos los puntos; en las esquinas de verdad no redondea. */
export function suavizar(p: number[]): number[] {
 const n = p.length / 2;
 if (n < 3) return p.slice();
 const x = (i: number) => p[2 * i], y = (i: number) => p[2 * i + 1];
 const largo = (i: number) => Math.hypot(x(i + 1) - x(i), y(i + 1) - y(i));
 /** Hacia dónde va la curva al pasar por el punto i, o null si ahí hace esquina. */
 const rumbo = (i: number): [number, number] | null => {
  if (i === 0 || i === n - 1) return null;
  const a = largo(i - 1), b = largo(i);
  if (!a || !b) return null;
  const u = [(x(i) - x(i - 1)) / a, (y(i) - y(i - 1)) / a], v = [(x(i + 1) - x(i)) / b, (y(i + 1) - y(i)) / b];
  if (u[0] * v[0] + u[1] * v[1] < ESQUINA) return null;
  // El lado corto manda más, como en el círculo que pasa por los tres.
  const tx = u[0] * b + v[0] * a, ty = u[1] * b + v[1] * a, l = Math.hypot(tx, ty);
  return [tx / l, ty / l];
 };
 const r = [x(0), y(0)];
 for (let i = 0; i + 1 < n; i++) {
  const l = largo(i), a = rumbo(i), b = rumbo(i + 1), k = a || b ? Math.max(1, Math.ceil(l / TROZO)) : 1;
  const recto = [(x(i + 1) - x(i)) / (l || 1), (y(i + 1) - y(i)) / (l || 1)], [ax, ay] = a ?? recto, [bx, by] = b ?? recto;
  for (let j = 1; j <= k; j++) {
   const t = j / k, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = (t3 - 2 * t2 + t) * l, h2 = -2 * t3 + 3 * t2, h3 = (t3 - t2) * l;
   r.push(h0 * x(i) + h1 * ax + h2 * x(i + 1) + h3 * bx, h0 * y(i) + h1 * ay + h2 * y(i + 1) + h3 * by);
  }
 }
 return r;
}

/** Azar repetible que depende de la semilla y del número de tirada. */
function tirada(semilla: number, k: number) {
 let s = Math.imul(semilla ^ Math.imul(k + 1, 0x9e3779b1), 0x85ebca6b) | 0;
 return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function rociar(t: Trazo): Spray {
 const b = boquillaDe(t.grosor), linea = suavizar(t.puntos), radio = t.grosor / 2;
 const alfa = 1 - (1 - CUBRE) ** (1 / b.pasadas);
 const pasadas = Array.from({ length: b.pasadas }, (_, i) => ({ ancho: t.grosor * (1 + b.difuso * (0.5 - i / (b.pasadas - 1))), alfa }));
 const semilla = Math.imul(Math.round(t.puntos[0]) + 7919, 73856093) ^ Math.imul(Math.round(t.puntos[1]) + 104729, 19349663);
 const motas: Spray['motas'] = [], brotes: { x: number; y: number; d: number; largo: number; ancho: number }[] = [];
 const paso = (k: number, x: number, y: number) => {
  const az = tirada(semilla, k), cuantas = b.motas * (PASO / 100);
  for (let i = Math.floor(cuantas + az()); i > 0; i--) {
   // Muchas pegadas al borde y pocas lejos; las de lejos, más pequeñas.
   const g = az() * 2 * Math.PI, lejos = az() ** 1.6, d = radio * (0.9 + b.salpica * lejos);
   motas.push([x + Math.cos(g) * d, y + Math.sin(g) * d, (1.5 + 3.6 * az() ** 4) * (1 - 0.35 * lejos)]);
  }
  if (az() < b.chorreo * (PASO / 1000)) brotes.push({ x: x + (az() - 0.5) * radio, y: y - radio * 0.5, d: k * PASO, largo: 60 + 190 * az() ** 1.5, ancho: 10 + 6 * az() });
 };
 paso(0, linea[0], linea[1]);
 let hecho = 0, k = 1;
 for (let i = 0; i + 3 < linea.length; i += 2) {
  const [x, y, x2, y2] = linea.slice(i, i + 4), l = Math.hypot(x2 - x, y2 - y);
  for (; l && k * PASO <= hecho + l; k++) { const u = (k * PASO - hecho) / l; paso(k, x + (x2 - x) * u, y + (y2 - y) * u); }
  hecho += l;
 }
 // Los chorretones van bajando mientras se sigue pintando.
 const chorretones = brotes.map(c => [c.x, c.y, Math.min(c.largo, (hecho - c.d) * BAJA) + radio * 0.5, c.ancho] as Spray['chorretones'][number]);
 return { linea, pasadas, motas, chorretones };
}
