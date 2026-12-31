// Un trazo de spray: el chorro que se difumina, las motas que salpican y los chorretones, según la boquilla (y el del
// extintor, que no es un spray grande: salpica en un cono mucho más ancho, chorrea más y deja el borde sucio). Cuentas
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
 /** Solo el chorro del extintor: las manchas sueltas del borde (x, y, radio), más flojas que las motas. */
 salpicado?: { alfa: number; motas: [number, number, number][] };
};

const CUBRE = 0.985; // lo que tapa el centro con todas las pasadas
const TROZO = 12;                 // mm entre dos puntos del recorrido redondeado
const PASO = 10;                  // mm de recorrido por cada tirada de motas
const ESQUINA = Math.cos((55 * Math.PI) / 180); // giros más cerrados se quedan en pico
const BAJA = 0.3;                 // lo que baja un chorretón por cada mm que se sigue pintando
const SALPICA_BORDE = 1 / 3;      // de cada tirada y cada lado, cuántas veces cae una mancha en el borde del chorro
const ALFA_BORDE = 0.45;          // lo que tapan esas manchas

const SALTO = 1;                  // el chorro que sigue a otro empieza a estos radios de donde acabó: con menos se nota el disco, con más se estrecha

/** La boquilla de un trazo: la de grosor más parecido (los guardados con otros grosores también valen). */
export const boquillaDe = (grosor: number): Boquilla => AJUSTES.boquillas.reduce((a, b) => (Math.abs(b.grosor - grosor) < Math.abs(a.grosor - grosor) ? b : a));

/**
 * Lo que distingue un chorro de otro, según su grosor: `motas` por cada 100 mm y hasta dónde salpican (`salpica`, en radios, desde
 * 0,9); `chorreo`, chorretones por metro, con su `largo` al terminar (sin el medio radio que se suma) y su `ancho`, en mm, sacados
 * de un número de 0 a 1; y `sucio`, cuánto se desvían del borde, en radios, las manchas que lo salpican (0, borde limpio).
 */
function perfil(grosor: number) {
 const b = boquillaDe(grosor);
 if (grosor < AJUSTES.extintor.grosor) return { ...b, largo: (u: number) => 60 + 190 * u ** 1.5, ancho: (u: number) => 10 + 6 * u, sucio: 0 };
 return {
  ...b, motas: b.motas * 2, salpica: 2.5 * (0.9 + b.salpica) - 0.9, chorreo: 1000 / 350, sucio: 0.4,
  largo: (u: number) => 150 + 450 * u - grosor / 4, ancho: (u: number) => 12 + 18 * u,
 };
}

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

/** El recorrido sin sus primeros `mm`; si es más corto, solo su último punto. */
function sinPrincipio(l: number[], mm: number): number[] {
 let i = 0;
 for (; i + 3 < l.length; i += 2) {
  const [x, y, a, b] = l.slice(i, i + 4), tramo = Math.hypot(a - x, b - y);
  if (tramo > mm) return [x + ((a - x) * mm) / tramo, y + ((b - y) * mm) / tramo, ...l.slice(i + 2)];
  mm -= tramo;
 }
 return l.slice(-2);
}

/**
 * `sigue`: es un chorro cortado que continúa el anterior. Los dos acaban en redondo y sus bordes flojos, pisados, harían un disco más denso
 * en la unión: por eso empieza algo más adelante y no salpica la vuelta de su principio.
 */
export function rociar(t: Trazo, sigue = false): Spray {
 const b = perfil(t.grosor), linea = suavizar(t.puntos), radio = t.grosor / 2;
 const alfa = 1 - (1 - CUBRE) ** (1 / b.pasadas);
 const pasadas = Array.from({ length: b.pasadas }, (_, i) => ({ ancho: t.grosor * (1 + b.difuso * (0.5 - i / (b.pasadas - 1))), alfa }));
 const semilla = Math.imul(Math.round(t.puntos[0]) + 7919, 73856093) ^ Math.imul(Math.round(t.puntos[1]) + 104729, 19349663);
 const motas: Spray['motas'] = [], brotes: { x: number; y: number; d: number; largo: number; ancho: number }[] = [];
 // El borde sucio es salpicadura suelta alrededor del de la pasada más ancha, a distancias muy distintas y saltándose tiradas:
 // unas manchas seguidas harían un contorno más oscuro que lo de dentro.
 const sucias: Spray['motas'] = [];
 const borde = Math.max(...pasadas.map(p => p.ancho)) / 2;
 const mancha = (az: () => number, x: number, y: number, ux: number, uy: number) => {
  if (az() >= SALPICA_BORDE) return;
  // Corrida también a lo largo, para que no se note cada cuánto caen.
  const d = borde + radio * b.sucio * (2 * az() - 1), a = PASO * (2 * az() - 1);
  sucias.push([x + ux * d - uy * a, y + uy * d + ux * a, 3 + 7 * az() ** 2]);
 };
 /** La vuelta del borde en un extremo del trazo, que mira hacia (ux, uy). */
 const punta = (k: number, x: number, y: number, ux: number, uy: number) => {
  const az = tirada(semilla, k), n = Math.ceil((Math.PI * borde) / PASO);
  for (let i = 0; i <= n; i++) { const g = Math.PI * (i / n - 0.5), c = Math.cos(g), s = Math.sin(g); mancha(az, x, y, ux * c - uy * s, ux * s + uy * c); }
 };
 /** Hacia dónde va el trazo en el tramo que empieza en el punto i; si es uno solo, a la derecha. */
 const rumbo = (i: number): [number, number] => {
  const x = (linea[i + 2] ?? linea[i] + 1) - linea[i], y = (linea[i + 3] ?? linea[i + 1]) - linea[i + 1], l = Math.hypot(x, y);
  return l ? [x / l, y / l] : [1, 0];
 };
 const paso = (k: number, x: number, y: number, [ux, uy]: [number, number]) => {
  const az = tirada(semilla, k), cuantas = b.motas * (PASO / 100);
  for (let i = Math.floor(cuantas + az()); i > 0; i--) {
   // Muchas pegadas al borde y pocas lejos; las de lejos, más pequeñas.
   const g = az() * 2 * Math.PI, lejos = az() ** 1.6, d = radio * (0.9 + b.salpica * lejos);
   motas.push([x + Math.cos(g) * d, y + Math.sin(g) * d, (1.5 + 3.6 * az() ** 4) * (1 - 0.35 * lejos)]);
  }
  if (az() < b.chorreo * (PASO / 1000)) brotes.push({ x: x + (az() - 0.5) * radio, y: y - radio * 0.5, d: k * PASO, largo: b.largo(az()), ancho: b.ancho(az()) });
  if (b.sucio) { mancha(az, x, y, -uy, ux); mancha(az, x, y, uy, -ux); }
 };
 const [ix, iy] = rumbo(0);
 if (b.sucio && !sigue) punta(-2, linea[0], linea[1], -ix, -iy);
 paso(0, linea[0], linea[1], [ix, iy]);
 let hecho = 0, k = 1;
 for (let i = 0; i + 3 < linea.length; i += 2) {
  const [x, y, x2, y2] = linea.slice(i, i + 4), l = Math.hypot(x2 - x, y2 - y);
  for (; l && k * PASO <= hecho + l; k++) { const u = (k * PASO - hecho) / l; paso(k, x + (x2 - x) * u, y + (y2 - y) * u, rumbo(i)); }
  hecho += l;
 }
 // La punta del final va con el trazo: se recalcula al alargarlo, y por eso es lo último.
 if (b.sucio) {
  const n = linea.length;
  punta(-3, linea[n - 2], linea[n - 1], ...(n > 2 ? rumbo(n - 4) : [ix, iy] as [number, number]));
 }
 // Los chorretones van bajando mientras se sigue pintando.
 const chorretones = brotes.map(c => [c.x, c.y, Math.min(c.largo, (hecho - c.d) * BAJA) + radio * 0.5, c.ancho] as Spray['chorretones'][number]);
 return { linea: sigue && b.sucio ? sinPrincipio(linea, radio * SALTO) : linea, pasadas, motas, chorretones, ...(b.sucio && { salpicado: { alfa: ALFA_BORDE, motas: sucias } }) };
}
