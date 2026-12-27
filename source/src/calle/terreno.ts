// El terreno: la altura de la acera en cada punto. Es una malla de caras triangulares de CARA m; todo el suelo se corta por
// sus aristas (tender, partir), así que lo que se dibuja y lo que pisan los pies coinciden exactamente.
import { ALTURA_PLANTA } from '../../datos/lib/compacto.ts';
import type { Edificio, Punto, Relieve, Zona } from '../../datos/lib/tipos.ts';

const CARA = 10;
/** Lo que las paredes bajan, al menos, por debajo del suelo. */
const FALDON = 0.1;

export type Terreno = {
 llano: boolean;
 /** Altura de la acera en (x, z). La calzada va BORDILLO m por debajo. */
 cota(x: number, z: number): number;
 /**
  * Desde dónde se cuentan las plantas de un edificio: el suelo más alto que pisa cualquiera de las partes de su referencia del
  * Catastro (los tejados enrasados lo siguen estando); si esta parte queda más de una planta por debajo, baja plantas enteras.
  */
 base(e: Edificio): number;
};

export const LLANO: Terreno = { llano: true, cota: () => 0, base: () => 0 };

/** Las partes de un edificio del Catastro comparten referencia: «catastro:<referencia>_part3». */
const referencia = (id: string) => id.replace(/_part\d+$/, '');

/** Pesos de la B-spline cúbica uniforme: curva suave, sin quiebros de pendiente entre los puntos guardados. */
const pesos = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t ** 2 + 4) / 6, (-3 * t ** 3 + 3 * t ** 2 + 3 * t + 1) / 6, t ** 3 / 6];

export function crearTerreno(r: Relieve | undefined, edificios: Edificio[] = []): Terreno {
 if (!r) return LLANO;
 const filas = r.cotas.length / r.columnas, entre = (v: number, max: number) => Math.max(0, Math.min(max, v));
 const punto = (i: number, j: number) => r.cotas[j * r.columnas + entre(i, r.columnas - 1)] / 100;
 // Los vértices de las caras, en múltiplos de CARA para que las aristas caigan siempre en el mismo sitio.
 const i0 = Math.floor(r.x0 / CARA), j0 = Math.floor(r.z0 / CARA);
 const nx = Math.ceil((r.x0 + (r.columnas - 1) * r.paso) / CARA) - i0 + 1, nz = Math.ceil((r.z0 + (filas - 1) * r.paso) / CARA) - j0 + 1;
 const h = new Float64Array(nx * nz);
 // Primero a lo ancho y luego a lo largo: la B-spline es separable.
 const ancho = new Float64Array(nx * filas);
 for (let i = 0; i < nx; i++) {
  const u = ((i0 + i) * CARA - r.x0) / r.paso, a = Math.floor(u), p = pesos(u - a);
  for (let j = 0; j < filas; j++) ancho[j * nx + i] = p[0] * punto(a - 1, j) + p[1] * punto(a, j) + p[2] * punto(a + 1, j) + p[3] * punto(a + 2, j);
 }
 for (let j = 0; j < nz; j++) {
  const v = ((j0 + j) * CARA - r.z0) / r.paso, b = Math.floor(v), p = pesos(v - b), f = [-1, 0, 1, 2].map(k => entre(b + k, filas - 1) * nx);
  for (let i = 0; i < nx; i++) h[j * nx + i] = p[0] * ancho[f[0] + i] + p[1] * ancho[f[1] + i] + p[2] * ancho[f[2] + i] + p[3] * ancho[f[3] + i];
 }
 const cota = (x: number, z: number) => {
  const u = entre(x / CARA - i0, nx - 1), v = entre(z / CARA - j0, nz - 1);
  const i = Math.min(nx - 2, Math.floor(u)), j = Math.min(nz - 2, Math.floor(v)), du = u - i, dv = v - j, k = j * nx + i;
  // La diagonal de cada celda va de su esquina noroeste a la sureste (x − z constante).
  return du >= dv ? h[k] + du * (h[k + 1] - h[k]) + dv * (h[k + nx + 1] - h[k + 1]) : h[k] + dv * (h[k + nx] - h[k]) + du * (h[k + nx + 1] - h[k + nx]);
 };
 const t: Terreno = { llano: false, cota, base: e => (bases ??= calcularBases()).get(e.id) ?? alta(e) };
 // A lo largo de cada pared, no solo en las esquinas: en medio puede haber un alto.
 const alta = (e: Edificio) => {
  let a = -Infinity;
  for (let i = 0; i + 1 < e.planta.length; i++) {
   const p = e.planta[i], q = partir(t, p, e.planta[i + 1]);
   a = Math.max(a, cota(p[0], p[1])); // el final de cada pared es el principio de la siguiente
   for (let k = 1; k + 1 < q.length; k++) a = Math.max(a, cota(q[k][0], q[k][1]));
  }
  return a;
 };
 // Tarda unas decenas de milisegundos: se calcula al montar el primer edificio, no al abrir la página.
 let bases: Map<string, number> | null = null;
 const calcularBases = () => {
  const altas = edificios.map(alta), grupos = new Map<string, number>();
  edificios.forEach((e, i) => { const k = referencia(e.id); grupos.set(k, Math.max(grupos.get(k) ?? -Infinity, altas[i])); });
  return new Map(edificios.map((e, i) => { const g = grupos.get(referencia(e.id))!; return [e.id, g - ALTURA_PLANTA * Math.floor((g - altas[i]) / ALTURA_PLANTA)]; }));
 };
 return t;
}

const hechos = new WeakMap<Zona, Terreno>();
/** El terreno de la zona, calculado una sola vez. */
export function terrenoDe(z: Zona): Terreno {
 let t = hechos.get(z);
 if (!t) { t = crearTerreno(z.relieve, z.edificios); hechos.set(z, t); }
 return t;
}

/** La parte de un polígono convexo donde signo · (eje(p) − c) ≥ 0. */
function recortar(p: Punto[], eje: (q: Punto) => number, c: number, signo: 1 | -1): Punto[] {
 const r: Punto[] = [];
 for (let i = 0; i < p.length; i++) {
  const a = p[i], b = p[(i + 1) % p.length], da = signo * (eje(a) - c), db = signo * (eje(b) - c);
  if (da >= 0) r.push(a);
  if ((da > 0 && db < 0) || (da < 0 && db > 0)) { const t = da / (da - db); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
 }
 return r;
}

const EJES: ((p: Punto) => number)[] = [p => p[0], p => p[1], p => p[0] - p[1]];

/** ¿Caben todos los puntos en la cara del terreno donde está p? */
function cara([x, z]: Punto, ...puntos: Punto[]): boolean {
 const x0 = Math.floor(x / CARA) * CARA, z0 = Math.floor(z / CARA) * CARA, s = x - x0 >= z - z0 ? 1 : -1;
 return puntos.every(p => p[0] >= x0 && p[0] <= x0 + CARA && p[1] >= z0 && p[1] <= z0 + CARA && s * (p[0] - x0 - (p[1] - z0)) >= 0);
}

/** Corta un triángulo del plano por las aristas del terreno y da cada trozo como triángulos. En llano, el mismo triángulo. */
export function tender(t: Terreno, a: Punto, b: Punto, c: Punto, poner: (a: Punto, b: Punto, c: Punto) => void) {
 if (t.llano) { poner(a, b, c); return; }
 if (cara([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3], a, b, c)) { poner(a, b, c); return; }
 let trozos: Punto[][] = [[a, b, c]];
 for (const eje of EJES)
  trozos = trozos.flatMap(p => {
   const v = p.map(eje), k0 = Math.floor(Math.min(...v) / CARA + 1e-9), k1 = Math.ceil(Math.max(...v) / CARA - 1e-9);
   if (k1 - k0 <= 1) return [p];
   const r: Punto[][] = [];
   let resto = p;
   for (let k = k0 + 1; k < k1; k++) { r.push(recortar(resto, eje, k * CARA, -1)); resto = recortar(resto, eje, k * CARA, 1); }
   r.push(resto);
   return r.filter(q => q.length > 2);
  });
 for (const p of trozos)
  for (let i = 1; i + 1 < p.length; i++) {
   const [o, q, r] = [p[0], p[i], p[i + 1]];
   if (Math.abs((q[0] - o[0]) * (r[1] - o[1]) - (q[1] - o[1]) * (r[0] - o[0])) > 1e-9) poner(o, q, r);
  }
}

/** Los puntos donde el segmento a–b cruza las aristas del terreno, con sus extremos y en orden. En llano, solo a y b. */
export function partir(t: Terreno, a: Punto, b: Punto): Punto[] {
 if (t.llano) return [a, b];
 const cortes: number[] = [];
 const cruces = (u: number, v: number) => {
  const mayor = Math.max(u, v);
  for (let k = Math.floor(Math.min(u, v) / CARA) + 1; k * CARA < mayor; k++) { const s = (k * CARA - u) / (v - u); if (s > 1e-9 && s < 1 - 1e-9) cortes.push(s); }
 };
 cruces(a[0], b[0]); cruces(a[1], b[1]); cruces(a[0] - a[1], b[0] - b[1]);
 if (!cortes.length) return [a, b]; // lo normal en una pared
 const dentro = cortes.sort((x, y) => x - y).filter((s, i, l) => !i || s - l[i - 1] > 1e-9);
 return [a, ...dentro.map((s): Punto => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]), b];
}

/** Cuánto baja una pared a–b por debajo de la recta entre sus dos pies para que no asome por debajo donde la cuesta se hunde. */
export function hundido(t: Terreno, a: Punto, b: Punto): number {
 const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ha = t.cota(...a), hb = t.cota(...b);
 return FALDON + partir(t, a, b).reduce((m, p) => Math.max(m, ha + ((hb - ha) * Math.hypot(p[0] - a[0], p[1] - a[1])) / l - t.cota(...p)), 0);
}

type Cara = [Punto, Punto, Punto];
/** La cara del terreno donde está p y su clave. */
function caraDe([x, z]: Punto): [string, () => Cara] {
 const i = Math.floor(x / CARA), j = Math.floor(z / CARA), este = x - i * CARA >= z - j * CARA;
 const p = (a: number, b: number): Punto => [(i + a) * CARA, (j + b) * CARA];
 return [`${i},${j},${este}`, () => [p(0, 0), p(1, 1), este ? p(1, 0) : p(0, 1)]];
}

/**
 * Tiende los triángulos de un polígono. Las caras del terreno que no toca su contorno van enteras, no en los trozos de
 * cada triángulo (salen largos y finos): son la mitad de triángulos. Cede de vez en cuando para repartir el trabajo.
 */
export function* tenderPoligono(t: Terreno, anillos: Punto[][], triangulos: Cara[], poner: (a: Punto, b: Punto, c: Punto) => void): Generator<void, void, void> {
 if (t.llano) { for (const x of triangulos) poner(...x); return; }
 const borde = new Set<string>(), enteras = new Set<string>();
 for (const r of anillos) r.forEach((a, k) => {
  const q = partir(t, a, r[(k + 1) % r.length]);
  for (let i = 0; i + 1 < q.length; i++) borde.add(caraDe([(q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2])[0]);
 });
 let n = 0;
 for (const x of triangulos) {
  tender(t, ...x, (a, b, c) => {
   n++;
   const [k, entera] = caraDe([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3]);
   if (borde.has(k)) poner(a, b, c);
   else if (!enteras.has(k)) { enteras.add(k); poner(...entera()); }
  });
  if (n > 5000) { n = 0; yield; }
 }
}

/** Las caras del terreno (cortadas en el borde) que cubren un rectángulo. */
export function* tenderRectangulo(t: Terreno, [x0, z0]: Punto, [x1, z1]: Punto, poner: (a: Punto, b: Punto, c: Punto) => void): Generator<void, void, void> {
 const cortes = (a: number, b: number) => [a, ...(t.llano ? [] : Array.from({ length: Math.ceil(b / CARA) - Math.floor(a / CARA) - 1 }, (_, k) => (Math.floor(a / CARA) + 1 + k) * CARA)), b];
 const xs = cortes(x0, x1), zs = cortes(z0, z1);
 for (let j = 0; j + 1 < zs.length; j++) {
  for (let i = 0; i + 1 < xs.length; i++) {
   const no: Punto = [xs[i], zs[j]], se: Punto = [xs[i + 1], zs[j + 1]];
   tender(t, no, [xs[i + 1], zs[j]], se, poner);
   tender(t, no, se, [xs[i], zs[j + 1]], poner);
  }
  if (j % 25 === 24) yield;
 }
}
