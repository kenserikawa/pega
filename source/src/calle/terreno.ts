// El terreno: la altura de la acera en cada punto. Es una malla de caras triangulares de CARA m; todo el suelo se corta por
// sus aristas (tender, partir), así que lo que se dibuja y lo que pisan los pies coinciden exactamente.
import type { Edificio, Punto, Relieve, Zona } from '../../datos/lib/tipos.ts';

const CARA = 10;
// La de compacto.ts, copiada para que la calle 3D no comparta un trozo con el paquete principal (hay un test que las compara).
export const ALTURA_PLANTA = 3.2;
/**
 * Exageración vertical del relieve: 1 es el real. Multiplica todas las alturas del terreno, y con ellas todo lo que se apoya
 * en él; los edificios, la gente y los bordillos no cambian de tamaño.
 */
export const REALCE = 1;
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

const entre = (v: number, max: number) => Math.max(0, Math.min(max, v));

/** Pesos de la B-spline cúbica uniforme, para los ficheros con puntos cada 20 m: curva suave, sin quiebros entre ellos. */
const pesos = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t ** 2 + 4) / 6, (-3 * t ** 3 + 3 * t ** 2 + 3 * t + 1) / 6, t ** 3 / 6];

/** Las alturas de los vértices de las caras a partir de una rejilla más ancha (ficheros de antes): primero a lo ancho y luego a lo largo. */
function curvar(r: Relieve, i0: number, j0: number, nx: number, nz: number): Float64Array {
 const filas = r.cotas.length / r.columnas, h = new Float64Array(nx * nz), ancho = new Float64Array(nx * filas);
 const punto = (i: number, j: number) => r.cotas[j * r.columnas + entre(i, r.columnas - 1)];
 for (let i = 0; i < nx; i++) {
  const u = ((i0 + i) * CARA - r.x0) / r.paso, a = Math.floor(u), p = pesos(u - a);
  for (let j = 0; j < filas; j++) ancho[j * nx + i] = p[0] * punto(a - 1, j) + p[1] * punto(a, j) + p[2] * punto(a + 1, j) + p[3] * punto(a + 2, j);
 }
 for (let j = 0; j < nz; j++) {
  const v = ((j0 + j) * CARA - r.z0) / r.paso, b = Math.floor(v), p = pesos(v - b), f = [-1, 0, 1, 2].map(k => entre(b + k, filas - 1) * nx);
  for (let i = 0; i < nx; i++) h[j * nx + i] = p[0] * ancho[f[0] + i] + p[1] * ancho[f[1] + i] + p[2] * ancho[f[2] + i] + p[3] * ancho[f[3] + i];
 }
 return h;
}

export function crearTerreno(r: Relieve | undefined, edificios: Edificio[] = [], realce = REALCE): Terreno {
 if (!r) return LLANO;
 const filas = r.cotas.length / r.columnas;
 // Los vértices de las caras, en múltiplos de CARA para que las aristas caigan siempre en el mismo sitio.
 const i0 = Math.floor(r.x0 / CARA), j0 = Math.floor(r.z0 / CARA);
 const nx = Math.ceil((r.x0 + (r.columnas - 1) * r.paso) / CARA) - i0 + 1, nz = Math.ceil((r.z0 + (filas - 1) * r.paso) / CARA) - j0 + 1;
 // Lo normal es que el fichero traiga un punto por vértice, ya ajustado a las calles (datos/lib/relieve.ts): se usa tal cual.
 const exacto = r.paso === CARA && r.x0 === i0 * CARA && r.z0 === j0 * CARA;
 const h = Float64Array.from(exacto ? r.cotas : curvar(r, i0, j0, nx, nz), c => (c / 100) * realce);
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
   const p = e.planta[i];
   a = Math.max(a, cota(p[0], p[1])); // el final de cada pared es el principio de la siguiente
   if (enUnaCara(p, e.planta[i + 1])) continue;
   const q = partir(t, p, e.planta[i + 1]);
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

const hechos = new WeakMap<object, Terreno>();
/** El terreno de la zona, calculado una sola vez. */
export function terrenoDe(z: Pick<Zona, 'relieve' | 'edificios'>): Terreno {
 let t = hechos.get(z);
 if (!t) { t = crearTerreno(z.relieve, z.edificios); hechos.set(z, t); }
 return t;
}

// Las caras se nombran con un número: celda (i, j) y mitad (este: la de x − z mayor).
const MITAD = 4096;
const clave = (i: number, j: number, este: boolean) => ((i + MITAD) * 2 * MITAD + j + MITAD) * 2 + (este ? 1 : 0);

/** Llama a f con cada cara del terreno que puede tocar un polígono convexo (alguna de más, en las esquinas). */
function carasDe(poli: Punto[], f: (i: number, j: number, este: boolean) => void) {
 let zMin = Infinity, zMax = -Infinity;
 for (const p of poli) { zMin = Math.min(zMin, p[1]); zMax = Math.max(zMax, p[1]); }
 const j1 = Math.floor(zMax / CARA);
 for (let j = Math.floor(zMin / CARA); j <= j1; j++) {
  // Lo que ocupa a lo ancho en la franja de esta fila.
  const z0 = j * CARA, z1 = z0 + CARA;
  let x0 = Infinity, x1 = -Infinity;
  const lado = (p: Punto, q: Punto) => {
   const dz = q[1] - p[1];
   let s0 = 0, s1 = 1;
   if (dz) { const u = (z0 - p[1]) / dz, v = (z1 - p[1]) / dz; s0 = Math.max(0, Math.min(u, v)); s1 = Math.min(1, Math.max(u, v)); }
   else if (p[1] < z0 || p[1] > z1) return;
   if (s0 > s1) return;
   const u = p[0] + (q[0] - p[0]) * s0, v = p[0] + (q[0] - p[0]) * s1;
   x0 = Math.min(x0, u, v); x1 = Math.max(x1, u, v);
  };
  for (let k = 0; k < poli.length; k++) lado(poli[k], poli[k + 1 === poli.length ? 0 : k + 1]);
  for (let i = Math.floor(x0 / CARA - 1e-9); i <= Math.floor(x1 / CARA + 1e-9); i++) { f(i, j, true); f(i, j, false); }
 }
}

/** Corta un polígono convexo por la recta u·x + v·z = w y deja el lado donde u·x + v·z ≥ w. */
function recortar(p: Punto[], u: number, v: number, w: number): Punto[] {
 const r: Punto[] = [];
 for (let i = 0; i < p.length; i++) {
  const a = p[i], b = p[i + 1 === p.length ? 0 : i + 1], da = u * a[0] + v * a[1] - w, db = u * b[0] + v * b[1] - w;
  if (da >= 0) r.push(a);
  if ((da > 0 && db < 0) || (da < 0 && db > 0)) { const s = da / (da - db); r.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]); }
 }
 return r;
}

type Poner = (a: Punto, b: Punto, c: Punto) => void;
/** Pone, en triángulos, lo que cae de un polígono convexo en una cara. */
function ponerEnCara(poli: Punto[], i: number, j: number, este: boolean, poner: Poner) {
 const x = i * CARA, z = j * CARA;
 let p = este ? recortar(poli, -1, 0, -x - CARA) : recortar(poli, 1, 0, x);
 if (p.length > 2) p = este ? recortar(p, 0, 1, z) : recortar(p, 0, -1, -z - CARA);
 if (p.length > 2) p = este ? recortar(p, 1, -1, x - z) : recortar(p, -1, 1, z - x);
 for (let k = 1; k + 1 < p.length; k++) {
  const o = p[0], q = p[k], r = p[k + 1];
  if (Math.abs((q[0] - o[0]) * (r[1] - o[1]) - (q[1] - o[1]) * (r[0] - o[0])) > 1e-9) poner(o, q, r);
 }
}

/** Corta un triángulo del plano por las aristas del terreno y da cada trozo como triángulos. En llano, el mismo triángulo. */
export function tender(t: Terreno, a: Punto, b: Punto, c: Punto, poner: Poner) {
 if (t.llano) { poner(a, b, c); return; }
 tenderConvexo(t, [a, b, c], poner);
}
/** Lo mismo con un polígono convexo: una tira larga sale con la mitad de triángulos que cortando sus dos mitades por separado. */
export function tenderConvexo(t: Terreno, poli: Punto[], poner: Poner) {
 if (t.llano) { for (let k = 1; k + 1 < poli.length; k++) poner(poli[0], poli[k], poli[k + 1]); return; }
 carasDe(poli, (i, j, este) => ponerEnCara(poli, i, j, este, poner));
}

/** ¿Queda el segmento a–b en una sola cara? Es lo normal en una pared, y son decenas de miles. */
const enUnaCara = (a: Punto, b: Punto) => Math.floor(a[0] / CARA) === Math.floor(b[0] / CARA) && Math.floor(a[1] / CARA) === Math.floor(b[1] / CARA)
 && Math.floor((a[0] - a[1]) / CARA) === Math.floor((b[0] - b[1]) / CARA);

/** Los puntos donde el segmento a–b cruza las aristas del terreno, con sus extremos y en orden. En llano, solo a y b. */
export function partir(t: Terreno, a: Punto, b: Punto): Punto[] {
 if (t.llano) return [a, b];
 const cortes: number[] = [];
 const cruces = (u: number, v: number) => {
  const mayor = Math.max(u, v);
  for (let k = Math.floor(Math.min(u, v) / CARA) + 1; k * CARA < mayor; k++) { const s = (k * CARA - u) / (v - u); if (s > 1e-9 && s < 1 - 1e-9) cortes.push(s); }
 };
 cruces(a[0], b[0]); cruces(a[1], b[1]); cruces(a[0] - a[1], b[0] - b[1]);
 if (!cortes.length) return [a, b];
 const dentro = cortes.sort((x, y) => x - y).filter((s, i, l) => !i || s - l[i - 1] > 1e-9);
 return [a, ...dentro.map((s): Punto => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]), b];
}

/** Cuánto baja una pared a–b por debajo de la recta entre sus dos pies para que no asome por debajo donde la cuesta se hunde. */
export function hundido(t: Terreno, a: Punto, b: Punto): number {
 if (enUnaCara(a, b)) return FALDON;
 const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ha = t.cota(...a), hb = t.cota(...b);
 return FALDON + partir(t, a, b).reduce((m, p) => Math.max(m, ha + ((hb - ha) * Math.hypot(p[0] - a[0], p[1] - a[1])) / l - t.cota(...p)), 0);
}

type Triangulo = [Punto, Punto, Punto];
const ponerEntera = (i: number, j: number, este: boolean, poner: Poner) => {
 const x = i * CARA, z = j * CARA;
 poner([x, z], [x + CARA, z + CARA], este ? [x + CARA, z] : [x, z + CARA]);
};
/** ¿Está (x, z) en el triángulo, bordes incluidos? */
function enTriangulo(x: number, z: number, [a, b, c]: Triangulo): boolean {
 const u = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]), v = (c[0] - b[0]) * (z - b[1]) - (c[1] - b[1]) * (x - b[0]), w = (a[0] - c[0]) * (z - c[1]) - (a[1] - c[1]) * (x - c[0]);
 return (u >= -1e-9 && v >= -1e-9 && w >= -1e-9) || (u <= 1e-9 && v <= 1e-9 && w <= 1e-9);
}

/**
 * Tiende un polígono ya triangulado. Solo se cortan las caras del terreno que toca su contorno; las demás van enteras
 * si su centro cae dentro. Son menos triángulos y mucho menos trabajo que cortar cada triángulo, que suelen ser largos y
 * finos. Cede de vez en cuando para repartir el trabajo.
 */
export function* tenderPoligono(t: Terreno, anillos: Punto[][], triangulos: Triangulo[], poner: Poner): Generator<void, void, void> {
 if (t.llano) { for (const x of triangulos) poner(...x); return; }
 const borde = new Set<number>(), enteras = new Set<number>();
 for (const r of anillos) for (let k = 0; k < r.length; k++) {
  const q = partir(t, r[k], r[k + 1 === r.length ? 0 : k + 1]);
  for (let m = 0; m + 1 < q.length; m++) {
   const x = (q[m][0] + q[m + 1][0]) / 2, z = (q[m][1] + q[m + 1][1]) / 2, i = Math.floor(x / CARA), j = Math.floor(z / CARA);
   borde.add(clave(i, j, x - i * CARA >= z - j * CARA));
  }
 }
 let n = 0;
 for (const x of triangulos) {
  carasDe(x, (i, j, este) => {
   n++;
   const k = clave(i, j, este);
   if (borde.has(k)) ponerEnCara(x, i, j, este, poner);
   else if (!enteras.has(k) && enTriangulo((i + (este ? 2 : 1) / 3) * CARA, (j + (este ? 1 : 2) / 3) * CARA, x)) { enteras.add(k); ponerEntera(i, j, este, poner); }
  });
  if (n > 8000) { n = 0; yield; }
 }
}

/** Las caras del terreno (cortadas en el borde) que cubren un rectángulo. */
export function* tenderRectangulo(t: Terreno, [x0, z0]: Punto, [x1, z1]: Punto, poner: Poner): Generator<void, void, void> {
 const no: Punto = [x0, z0], ne: Punto = [x1, z0], se: Punto = [x1, z1], so: Punto = [x0, z1];
 if (t.llano) { poner(no, ne, se); poner(no, se, so); return; }
 for (let j = Math.floor(z0 / CARA); j * CARA < z1; j++) {
  for (let i = Math.floor(x0 / CARA); i * CARA < x1; i++) {
   const dentro = i * CARA >= x0 && (i + 1) * CARA <= x1 && j * CARA >= z0 && (j + 1) * CARA <= z1;
   for (const este of [true, false])
    if (dentro) ponerEntera(i, j, este, poner);
    else { ponerEnCara([no, ne, se], i, j, este, poner); ponerEnCara([no, se, so], i, j, este, poner); }
  }
  if (j % 40 === 0) yield;
 }
}
