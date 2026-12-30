// La pintura de la calzada: el borde, las plazas de aparcamiento, el eje, las líneas de detención y las flechas. Las plazas van en
// las bandas de aparcamiento de OpenStreetMap, donde los coches aparcados. De lo demás no hay datos: sale de los ejes de las calles y de su ancho,
// que es de donde sale también la calzada (datos/lib/aceras.ts).
import { type Banda, repartir } from '../../datos/lib/bandas.ts';
import type { SueloPrivado } from '../../datos/lib/privado.ts';
import type { Valla } from '../../datos/lib/recintos.ts';
import type { Poligono, Punto, Semaforo, Zona } from '../../datos/lib/tipos.ts';
import { BORDILLO, caja, dentroDePoligono } from '../../datos/lib/plano.ts';
import { AJUSTES } from './ajustes.ts';
import { type Malla, type Paso, LARGO_FRANJA, pasosDeCebra } from './geometria.ts';
import { type Lado, type Red, crearRed } from './red.ts';
import { type Terreno, LLANO, tenderConvexo } from './terreno.ts';

/** Un trozo de una línea, en metros desde su principio. */
type Trozo = [desde: number, hasta: number];
/** Los lados seguidos de una calle, de cruce a cruce. `u`: hacia dónde va cada uno; `acum`: a cuántos metros empieza (y, al final, el largo). */
export type Tramo = { puntos: Punto[]; u: Punto[]; acum: number[]; largo: number; ancho: number; unico: boolean; lados: Lado[]; /** Los suyos y los que la continúan al otro lado del cruce. */ propios: Set<Lado> };
/** `trozos`: polígonos convexos. `aRas`: en una calle peatonal, a la altura de la acera. */
export type Raya = { tipo: 'borde' | 'plaza' | 'eje' | 'detencion' | 'flecha'; trozos: Punto[][]; aRas?: boolean };
export type Pintura = { rayas: Raya[]; tramos: Tramo[] };

const FRANJA = 4;          // m: para saber si un punto está dentro, las aristas van por franjas en z; para los cortes, por casillas
const CELDA = 6;
const MINIMO = 0.5;        // m: un trozo de raya más corto no se pinta
const SIGUE = 0.6;         // rad: la calle que sale de un cruce con menos giro que esto es la misma
const ARCO = 0.26;         // rad: en una curva, un trozo de raya por cada tanto
const JUNTO_A_CEBRA = 1.4; // m: ahí va la línea de detención, y no el eje
const CEBRA = 0.1;         // m entre las demás rayas y una cebra
const SUELO = 89;          // m más allá del límite (aceras.ts)
const ALREDEDOR = 14;      // m: ninguna calle más lejana llega a esta
const ENTRADA = 16;        // m del centro de un cruce a donde acaban sus calles

const derecha = (u: Punto): Punto => [-u[1], u[0]];
const mas = (p: Punto, u: Punto, k: number): Punto => [p[0] + u[0] * k, p[1] + u[1] * k];
const punto = (u: Punto, v: Punto) => u[0] * v[0] + u[1] * v[1];
const cruz = (u: Punto, v: Punto) => u[0] * v[1] - u[1] * v[0];
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const haciaB = ({ a, b, largo }: Lado): Punto => [(b[0] - a[0]) / largo, (b[1] - a[1]) / largo];
const clave = (p: Punto) => `${p[0]},${p[1]}`;

function apuntar<T>(m: Map<number, T[]>, k: number, x: T) { const l = m.get(k); if (l) l.push(x); else m.set(k, [x]); }
/** Las casillas de CELDA m por las que pasa un segmento (y alguna de más junto a los bordes). */
function celdasDe(a: Punto, b: Punto): number[] {
 const r: number[] = [], [p, q] = a[1] <= b[1] ? [a, b] : [b, a], dz = q[1] - p[1];
 for (let j = Math.floor(p[1] / CELDA); j <= Math.floor(q[1] / CELDA); j++) {
  const s0 = dz ? Math.max(0, (j * CELDA - p[1]) / dz) : 0, s1 = dz ? Math.min(1, ((j + 1) * CELDA - p[1]) / dz) : 1;
  const x0 = p[0] + (q[0] - p[0]) * s0, x1 = p[0] + (q[0] - p[0]) * s1;
  for (let i = Math.floor(Math.min(x0, x1) / CELDA - 1e-9); i <= Math.floor(Math.max(x0, x1) / CELDA + 1e-9); i++) r.push(i * 8192 + j);
 }
 return r;
}

/** Unos polígonos con huecos, preparados para preguntar muchas veces qué parte de una recta cae dentro. */
class Mancha {
 private franjas = new Map<number, [Punto, Punto][]>();
 private celdas = new Map<number, [Punto, Punto][]>();
 constructor(poligonos: Poligono[]) {
  for (const p of poligonos) for (const r of p) r.forEach((a, i) => {
   const b = r[(i + 1) % r.length];
   for (let k = Math.floor(Math.min(a[1], b[1]) / FRANJA); k <= Math.floor(Math.max(a[1], b[1]) / FRANJA); k++) { apuntar(this.franjas, k, [a, b]); }
   for (const k of celdasDe(a, b)) apuntar(this.celdas, k, [a, b]);
  });
 }
 dentro([x, z]: Punto): boolean {
  let d = false;
  for (const [a, b] of this.franjas.get(Math.floor(z / FRANJA)) ?? []) if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) d = !d;
  return d;
 }
 /** Lo que cae dentro de la recta que sale de `p` hacia `u` y mide `l`. */
 trozos(p: Punto, u: Punto, l: number): Trozo[] {
  const cortes = [0, l];
  for (const k of celdasDe(p, mas(p, u, l))) for (const [a, b] of this.celdas.get(k) ?? []) {
   const v: Punto = [b[0] - a[0], b[1] - a[1]], det = cruz(u, v);
   if (Math.abs(det) < 1e-9) continue;
   const w: Punto = [a[0] - p[0], a[1] - p[1]], s = cruz(w, v) / det, m = cruz(w, u) / det;
   if (s > 0 && s < l && m >= 0 && m <= 1) cortes.push(s);
  }
  cortes.sort((a, b) => a - b);
  return cortes.slice(1).map((b, i): Trozo => [cortes[i], b]).filter(([a, b]) => b - a > 1e-6 && this.dentro(mas(p, u, (a + b) / 2)));
 }
}

/** Lo que cae a menos de `r` de un lado: es convexo, así que sale un solo trozo. */
function cercaDeLado(p: Punto, u: Punto, l: number, o: Lado, r: number): Trozo | null {
 if (Math.min(o.a[0], o.b[0]) - r > Math.max(p[0], p[0] + u[0] * l) || Math.max(o.a[0], o.b[0]) + r < Math.min(p[0], p[0] + u[0] * l)
  || Math.min(o.a[1], o.b[1]) - r > Math.max(p[1], p[1] + u[1] * l) || Math.max(o.a[1], o.b[1]) + r < Math.min(p[1], p[1] + u[1] * l)) return null;
 let s0 = Infinity, s1 = -Infinity;
 for (const c of [o.a, o.b]) {
  const w: Punto = [c[0] - p[0], c[1] - p[1]], m = punto(w, u), h = r * r - (punto(w, w) - m * m);
  if (h > 0) { s0 = Math.min(s0, m - Math.sqrt(h)); s1 = Math.max(s1, m + Math.sqrt(h)); }
 }
 const v = haciaB(o), n = derecha(v), caja = enConvexo(p, u, l, [mas(o.a, n, r), mas(o.b, n, r), mas(o.b, n, -r), mas(o.a, n, -r)]);
 if (caja) { s0 = Math.min(s0, caja[0]); s1 = Math.max(s1, caja[1]); }
 s0 = Math.max(0, s0); s1 = Math.min(l, s1);
 return s1 > s0 ? [s0, s1] : null;
}

function enConvexo(p: Punto, u: Punto, l: number, poli: readonly Punto[]): Trozo | null {
 let s0 = 0, s1 = l;
 const giro = Math.sign(poli.reduce((s, a, i) => s + cruz(a, poli[(i + 1) % poli.length]), 0));
 for (let i = 0; i < poli.length; i++) {
  const a = poli[i], b = poli[(i + 1) % poli.length], v: Punto = [b[0] - a[0], b[1] - a[1]];
  const d = giro * cruz(v, [p[0] - a[0], p[1] - a[1]]), k = giro * cruz(v, u);
  if (Math.abs(k) < 1e-12) { if (d <= 0) return null; } else if (k > 0) s0 = Math.max(s0, -d / k); else s1 = Math.min(s1, -d / k);
 }
 return s1 > s0 ? [s0, s1] : null;
}

const dentroDeAlguno = (l: readonly (readonly Punto[])[], p: Punto, u: Punto, largo: number): Trozo[] => l.flatMap(c => { const x = enConvexo(p, u, largo, c); return x ? [x] : []; });

/** Lo que queda de 0 a `l` al quitar esos trozos. */
function resto(l: number, quita: Trozo[]): Trozo[] {
 const r: Trozo[] = [];
 let s = 0;
 for (const [a, b] of quita.sort((x, y) => x[0] - y[0])) { if (Math.min(a, l) > s) r.push([s, Math.min(a, l)]); s = Math.max(s, b); }
 if (s < l) r.push([s, l]);
 return r;
}

/** Une los lados seguidos de cada calle, de cruce a cruce. `vale`: por cuáles pasa la pintura. */
function tramosDe(red: Red, vale: (l: Lado) => boolean): Tramo[] {
 const hechos = new Set<Lado>(), r: Tramo[] = [];
 for (const l of red.lados) {
  if (hechos.has(l) || !vale(l)) continue;
  hechos.add(l);
  const puntos = [l.a, l.b], lados = [l];
  const seguir = (atras: boolean) => {
   for (;;) {
    const p = atras ? puntos[0] : puntos[puntos.length - 1], salen = red.desde.get(clave(p))!, s = salen.find(x => !hechos.has(x.lado));
    if (salen.length !== 2 || !s || !vale(s.lado) || s.lado.ancho !== l.ancho || s.lado.unico !== l.unico || (l.unico && (s.lado.a === s.hasta) !== atras)) return;
    hechos.add(s.lado);
    if (atras) { puntos.unshift(s.hasta); lados.unshift(s.lado); } else { puntos.push(s.hasta); lados.push(s.lado); }
   }
  };
  seguir(false); seguir(true);
  const u = lados.map((x, i): Punto => [(puntos[i + 1][0] - puntos[i][0]) / x.largo, (puntos[i + 1][1] - puntos[i][1]) / x.largo]), acum = [0];
  for (const x of lados) acum.push(acum[acum.length - 1] + x.largo);
  const propios = new Set(lados);
  // En cada punta, la calle que más de frente sigue.
  for (const [p, v] of [[puntos[0], mas([0, 0], u[0], -1)], [puntos[puntos.length - 1], u[u.length - 1]]] as const) {
   let mejor: Lado | null = null, giro = Math.cos(SIGUE);
   for (const s of red.desde.get(clave(p))!) if (!propios.has(s.lado) && !s.lado.peatonal) {
    const g = punto(v, [(s.hasta[0] - p[0]) / s.lado.largo, (s.hasta[1] - p[1]) / s.lado.largo]);
    if (g > giro) { giro = g; mejor = s.lado; }
   }
   if (mejor) propios.add(mejor);
  }
  r.push({ puntos, u, acum, largo: acum[acum.length - 1], ancho: l.ancho, unico: l.unico, lados, propios });
 }
 return r;
}

/** El punto a `s` metros de un tramo y a `d` a la derecha de su eje. */
function enTramo(t: Tramo, s: number, d: number): { p: Punto; u: Punto; lado: Lado } {
 let i = 0;
 while (i + 1 < t.u.length && t.acum[i + 1] <= s) i++;
 return { p: mas(mas(t.puntos[i], t.u[i], s - t.acum[i]), derecha(t.u[i]), d), u: t.u[i], lado: t.lados[i] };
}
const giroEn = (t: Tramo, i: number) => Math.atan2(cruz(t.u[i - 1], t.u[i]), punto(t.u[i - 1], t.u[i])); // > 0, a la derecha

/** Los puntos de una línea paralela al eje al pasar por la esquina `i`: por fuera, en arco; por dentro, donde se cortan. */
function esquina(t: Tramo, i: number, d: number): Punto[] {
 const g = giroEn(t, i), n = Math.max(1, Math.ceil(Math.abs(g) / ARCO)), base = Math.atan2(t.u[i - 1][1], t.u[i - 1][0]);
 return Array.from({ length: n + 1 }, (_, k) => {
  if (g * d > 0) { const m = derecha(t.u[i - 1]), o = derecha(t.u[i]), c = 1 + punto(m, o); return mas(t.puntos[i], [m[0] + o[0], m[1] + o[1]], d / c); }
  const a = base + (g * k) / n;
  return mas(t.puntos[i], [-Math.sin(a), Math.cos(a)], d);
 });
}

/** Una tira de `s0` a `s1`, entre `d0` y `d1` a la derecha del eje, que sigue las curvas. */
function tira(t: Tramo, s0: number, s1: number, d0: number, d1: number): Punto[][] {
 const lados = [d0, d1].map(d => {
  const l = [enTramo(t, s0, d).p];
  for (let i = 1; i < t.u.length; i++) if (t.acum[i] > s0 + 1e-6 && t.acum[i] < s1 - 1e-6) l.push(...esquina(t, i, d));
  // justo antes de `s1`: si cae en una esquina, con el rumbo de llegada
  return [...l, enTramo(t, s1 - 1e-7, d).p];
 });
 return lados[0].slice(1).map((_, k) => [lados[0][k], lados[0][k + 1], lados[1][k + 1], lados[1][k]]);
}

/** Toda la pintura de una zona, sin tender. Cede cada pocas calles. */
export function* calcularPintura(zona: Zona, vallas: Valla[] = [], privado: SueloPrivado | null = null, huecos: readonly Punto[][] = [], bandas: readonly Banda[] = []): Generator<void, Pintura, void> {
 const { borde, plaza, eje, detencion, flecha } = AJUSTES.calzada, rayas: Raya[] = [];
 if (!zona.aceras.length) return { rayas, tramos: [] };
 const red = crearRed(zona);
 yield;
 const aceras = new Mancha(zona.aceras), recintos = new Mancha(privado?.calzada ?? []), calzadas = red.lados.filter(l => !l.peatonal);
 const corta = (l: Lado, [a, b]: Valla) => cruz([l.b[0] - l.a[0], l.b[1] - l.a[1]], [a[0] - l.a[0], a[1] - l.a[1]]) * cruz([l.b[0] - l.a[0], l.b[1] - l.a[1]], [b[0] - l.a[0], b[1] - l.a[1]]) < 0
  && cruz([b[0] - a[0], b[1] - a[1]], [l.a[0] - a[0], l.a[1] - a[1]]) * cruz([b[0] - a[0], b[1] - a[1]], [l.b[0] - a[0], l.b[1] - a[1]]) < 0;
 const enMedio = (l: Lado): Punto => [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2];
 const tramos = tramosDe(red, l => !l.peatonal && !vallas.some(v => corta(l, v)) && !(privado?.calzada ?? []).some(p => dentroDePoligono(enMedio(l), p)));
 yield;

 const cebras = pasosDeCebra(zona.pegables);
 const deCebra = ({ centro, u, largo }: Paso, margen: number): Punto[] => { const w = derecha(u), a = largo / 2, b = LARGO_FRANJA / 2 + margen; return [[a, b], [a, -b], [-a, -b], [-a, b]].map(([i, j]) => mas(mas(centro, u, i), w, j)); };
 // Las calles siguen un poco más allá del suelo del barrio, y la calzada acaba con él.
 const [[x0, z0], [x1, z1]] = caja(zona.limite, SUELO), suelo: Punto[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
 const pisadas = new Map([CEBRA, JUNTO_A_CEBRA].map(m => [m, cebras.map(c => deCebra(c, m))]));
 // Las bandas de aparcamiento, que las demás rayas respetan; y desde el eje hasta el fondo de cada una, donde no va la raya de borde.
 const puestas = bandas.map(b => ({ ...b, r: repartir(b.contorno) })).filter(b => b.r.cuantas > 0);
 const deBanda = ({ a, u, n, largo, ancho }: ReturnType<typeof repartir>, d0 = 0, d1 = ancho): Punto[] => [mas(a, n, d0), mas(mas(a, u, largo), n, d0), mas(mas(a, u, largo), n, d1), mas(a, n, d1)];
 const ocupadas = puestas.filter(b => b.hondo).map(b => deBanda(b.r)), hastaElEje = puestas.filter(b => b.hondo).map(({ r, eje: e }) => {
  const d = punto([e[0] - r.a[0], e[1] - r.a[1]], r.n);
  return deBanda(r, Math.min(0, d), Math.max(r.ancho, d));
 });
 // Lo que hay cerca de cada lado: mirarlo siempre todo cuesta diez veces más.
 const alrededor = new Map<Lado, { calles: Lado[]; convexos: Map<number, (readonly Punto[])[]> }>(), cerca = (l: Lado) => {
  let r = alrededor.get(l);
  if (!r) {
   const x0 = Math.min(l.a[0], l.b[0]) - ALREDEDOR, x1 = Math.max(l.a[0], l.b[0]) + ALREDEDOR, z0 = Math.min(l.a[1], l.b[1]) - ALREDEDOR, z1 = Math.max(l.a[1], l.b[1]) + ALREDEDOR;
   const junto = (p: readonly Punto[]) => Math.max(...p.map(q => q[0])) > x0 && Math.min(...p.map(q => q[0])) < x1 && Math.max(...p.map(q => q[1])) > z0 && Math.min(...p.map(q => q[1])) < z1;
   r = { calles: calzadas.filter(({ a, b }) => Math.max(a[0], b[0]) > x0 && Math.min(a[0], b[0]) < x1 && Math.max(a[1], b[1]) > z0 && Math.min(a[1], b[1]) < z1),
    convexos: new Map([...pisadas].map(([m, c]) => [m, [...c, ...huecos, ...ocupadas].filter(junto)])) };
   alrededor.set(l, r);
  }
  return r;
 };
 /** Lo que no se puede pintar de una recta, que va por la calzada de `l0`. `radio`: a cuánto del eje de cada una de las otras calles hay que quedarse (0, da igual). */
 const vetado = (l0: Lado, p: Punto, u: Punto, l: number, margen: number, radio: (o: Lado) => number): Trozo[] => {
  const r = [...aceras.trozos(p, u, l), ...recintos.trozos(p, u, l)], { calles, convexos } = cerca(l0), hay = enConvexo(p, u, l, suelo);
  if (!hay) return [[0, l]];
  if (hay[0] > 0) r.push([0, hay[0]]);
  if (hay[1] < l) r.push([hay[1], l]);
  for (const c of convexos.get(margen)!) { const x = enConvexo(p, u, l, c); if (x) r.push(x); }
  for (const o of calles) { const k = radio(o), x = k > 0 ? cercaDeLado(p, u, l, o, k) : null; if (x) r.push(x); }
  return r;
 };
 /** Los trozos de un tramo por los que cabe una tira entre esas distancias al eje. Los que se tocan en una esquina, unidos. */
 const caben = (t: Tramo, ds: number[], margen: number, radio: (o: Lado, i: number) => number, menos: readonly Punto[][] = []): Trozo[] => {
  const r: Trozo[] = [];
  t.lados.forEach((l, i) => {
   const quita = ds.flatMap(d => {
    const p = mas(t.puntos[i], derecha(t.u[i]), d);
    return [...vetado(l, p, t.u[i], l.largo, margen, o => radio(o, i)), ...dentroDeAlguno(menos, p, t.u[i], l.largo)];
   });
   for (const [a, b] of resto(l.largo, quita)) {
    const x: Trozo = [a + t.acum[i], b + t.acum[i]], antes = r[r.length - 1];
    if (antes && i && a === 0 && Math.abs(antes[1] - t.acum[i]) < 1e-6 && ds.every(d => esquina(t, i, d).every(p => !aceras.dentro(p)))) antes[1] = x[1]; else r.push(x);
   }
  });
  return r;
 };

 let n = 0;
 for (const t of tramos) {
  if (++n % 6 === 0) yield;
  const medio = t.ancho / 2, cruza = (de: number) => (o: Lado) => (t.propios.has(o) ? 0 : o.ancho / 2 + de);

  // El borde, donde no hay plazas: su raya hace de borde. Al llegar a otra calle se corta donde empieza el suyo, y así dobla la esquina.
  const dentro = medio - borde.margen - borde.ancho;
  for (const lado of [1, -1]) for (const [a, b] of caben(t, [dentro * lado, (medio - borde.margen) * lado], CEBRA, (o, i) => (o === t.lados[i] ? 0 : o.ancho / 2 - borde.margen - borde.ancho - 0.02), hastaElEje))
   if (b - a > MINIMO) rayas.push({ tipo: 'borde', trozos: tira(t, a, b, dentro * lado, (medio - borde.margen) * lado) });

  // El eje: entre los dos sentidos o, en las muy anchas de uno solo, entre los dos carriles.
  if (!t.unico || t.ancho >= eje.dosCarriles) for (const [a, b] of caben(t, [-eje.ancho / 2, eje.ancho / 2], JUNTO_A_CEBRA, cruza(0))) {
   const paso = eje.trazo + eje.hueco, cuantas = Math.floor((b - a + eje.hueco) / paso), desde = (a + b - cuantas * paso + eje.hueco) / 2;
   for (let k = 0; k < cuantas; k++) rayas.push({ tipo: 'eje', trozos: tira(t, desde + k * paso, desde + k * paso + eje.trazo, -eje.ancho / 2, eje.ancho / 2) });
  }
 }
 yield;

 // Las plazas: la raya larga, del lado de los que circulan, y una entre cada dos. Se cortan en la isla de un poste, en una cebra o en una boca.
 const peatonales = new Mancha(zona.peatonales), estorban = [...pisadas.get(CEBRA)!, ...huecos];
 for (const { r, eje: e, hondo } of puestas) {
  const trozos: Punto[][] = [], g = plaza.raya, raya = (p: Punto, v: Punto, l: number, w: Punto) => {
   const quita = [0.002, g / 4, g / 2, (3 * g) / 4, g - 0.002].flatMap((d): Trozo[] => {
    const q = mas(p, w, d), fuera = hondo ? [...aceras.trozos(q, v, l), ...recintos.trozos(q, v, l)] : resto(l, peatonales.trozos(q, v, l));
    return [...fuera, ...dentroDeAlguno(estorban, q, v, l)];
   });
   for (const [i, j] of resto(l, quita)) if (j - i > MINIMO) trozos.push([mas(p, v, i), mas(p, v, j), mas(mas(p, v, j), w, g), mas(mas(p, v, i), w, g)]);
  };
  const ejeJuntoAa = punto([e[0] - r.a[0], e[1] - r.a[1]], r.n) < r.ancho / 2, s0 = Math.max(0, r.desde), s1 = Math.min(r.largo, r.desde + r.cuantas * r.paso);
  raya(mas(mas(r.a, r.u, s0), r.n, ejeJuntoAa ? 0 : r.ancho - g), r.u, s1 - s0, r.n);
  for (let k = 0; k <= r.cuantas; k++) raya(mas(r.a, r.u, Math.max(s0, Math.min(s1 - g, r.desde + k * r.paso - g / 2))), r.n, r.ancho, r.u);
  if (trozos.length) rayas.push({ tipo: 'plaza', trozos, aRas: !hondo });
 }
 yield;

 // Las líneas de detención, antes de cada cebra con semáforo de coches.
 const semaforos = zona.pegables.filter((s): s is Semaforo & { coches: number } => s.tipo === 'semaforo' && s.coches !== null), lineas: { tramo: Tramo; s: number; va: number }[] = [];
 for (const c of cebras) {
  let s: (typeof semaforos)[number] | null = null;
  for (const o of semaforos) if (lejos(o.p, c.centro) <= detencion.semaforo && (!s || lejos(o.p, c.centro) < lejos(s.p, c.centro))) s = o;
  const cual = s && calleEn(tramos, c.centro);
  if (!s || !cual) continue;
  // El semáforo mira a los coches que llegan.
  const { tramo: t, s: en } = cual, u = enTramo(t, en, 0).u, va = -Math.sign(punto(u, [Math.sin(s.coches), Math.cos(s.coches)]));
  if (Math.abs(punto(u, [Math.sin(s.coches), Math.cos(s.coches)])) < Math.SQRT1_2 || Math.abs(cruz(u, c.u)) < Math.SQRT1_2 || (t.unico && va < 0)) continue;
  const w = derecha(c.u), atras = -Math.sign(punto(w, u)) * va, eje0 = enTramo(t, en, 0).p, centro = mas(mas(c.centro, c.u, punto([eje0[0] - c.centro[0], eje0[1] - c.centro[1]], c.u)), w, atras * (LARGO_FRANJA / 2 + detencion.antes + detencion.ancho / 2));
  // A lo ancho: en doble sentido, la mitad derecha según se llega; en uno solo, entera, que se llega por toda ella.
  const x: Punto = punto(c.u, derecha(u)) * va > 0 ? c.u : [-c.u[0], -c.u[1]], desde = t.unico ? -dentroDe(t) : eje.ancho / 2, l = dentroDe(t) - desde, p = mas(centro, x, desde);
  const quita = [-0.5, 0, 0.5].flatMap(k => vetado(cual.lado, mas(p, w, k * detencion.ancho), x, l, CEBRA, o => (t.propios.has(o) ? 0 : o.ancho / 2)));
  const [a, b] = resto(l, quita).reduce((m, y) => (y[1] - y[0] > m[1] - m[0] ? y : m), [0, 0] as Trozo);
  if (b - a < 1) continue;
  const h = detencion.ancho / 2, [i, j] = [mas(p, x, a), mas(p, x, b)];
  rayas.push({ tipo: 'detencion', trozos: [[mas(i, w, h), mas(j, w, h), mas(j, w, -h), mas(i, w, -h)]] });
  lineas.push({ tramo: t, s: en - va * (LARGO_FRANJA / 2 + detencion.antes + detencion.ancho), va });
 }
 yield;

 // Las flechas: una por sentido en cada calle que entra en un cruce del Ayuntamiento.
 const flechas: { p: Punto; v: Punto }[] = [];
 for (const c of zona.cruces) for (const t of tramos) for (const fin of [true, false]) {
  const punta = t.puntos[fin ? t.puntos.length - 1 : 0];
  if (lejos(punta, c.p) > ENTRADA || (t.unico && !fin)) continue;
  for (const va of t.unico ? [1] : [1, -1]) {
   const hacia = fin ? 1 : -1, llega = va === hacia, d = t.unico ? (t.ancho >= eje.dosCarriles ? t.ancho / 4 : 0) : (va * t.ancho) / 4;
   const linea = llega ? lineas.filter(x => x.tramo === t && x.va === va).map(x => (fin ? t.largo - x.s : x.s)).filter(x => x >= 0 && x < 40).sort((x, y) => x - y)[0] : undefined;
   const boca = Math.max(0, ...red.desde.get(clave(punta))!.filter(o => !o.lado.peatonal && !t.propios.has(o.lado)).map(o => o.lado.ancho / 2));
   // `x`: a cuánto queda del cruce la parte más cercana de la flecha. Si no cabe, un poco más atrás.
   for (let x = (linea ?? boca) + flecha.antes, k = 0; k < 24 && x + flecha.largo < t.largo; k++, x += 0.5) {
    const cerca = fin ? t.largo - x : x, otra = cerca - hacia * flecha.largo, s0 = Math.min(cerca, otra), { p, u, lado } = enTramo(t, s0, d);
    if (t.acum.some(a => a > s0 && a < s0 + flecha.largo)) continue;
    if ([-0.5, 0, 0.5].some(m => vetado(lado, mas(p, derecha(u), m * flecha.ancho), u, flecha.largo, CEBRA, o => (t.propios.has(o) ? 0 : o.ancho / 2)).length)) continue;
    const v: Punto = [u[0] * va, u[1] * va], cola = va > 0 ? p : mas(p, u, flecha.largo);
    if (!flechas.some(o => lejos(o.p, cola) < 8 && punto(o.v, v) > 0.5)) { flechas.push({ p: cola, v }); rayas.push({ tipo: 'flecha', trozos: dibujarFlecha(cola, v) }); }
    break;
   }
  }
 }
 return { rayas, tramos };
}

const dentroDe = (t: Tramo) => t.ancho / 2 - AJUSTES.calzada.borde.margen - AJUSTES.calzada.borde.ancho;

/** El tramo por cuya calzada pasa `p`, y a qué altura. */
function calleEn(tramos: Tramo[], p: Punto): { tramo: Tramo; lado: Lado; s: number } | null {
 let r: { tramo: Tramo; lado: Lado; s: number } | null = null, mejor = Infinity;
 for (const tramo of tramos) tramo.u.forEach((u, i) => {
  const w: Punto = [p[0] - tramo.puntos[i][0], p[1] - tramo.puntos[i][1]], s = Math.max(0, Math.min(tramo.lados[i].largo, punto(w, u))), d = lejos(p, mas(tramo.puntos[i], u, s));
  if (d < Math.min(mejor, tramo.ancho / 2)) { mejor = d; r = { tramo, lado: tramo.lados[i], s: tramo.acum[i] + s }; }
 });
 return r;
}

/** Un palo y una punta, de `cola` hacia `v`. */
function dibujarFlecha(cola: Punto, v: Punto): Punto[][] {
 const { largo, ancho } = AJUSTES.calzada.flecha, n = derecha(v), en = (s: number, d: number) => mas(mas(cola, v, s), n, d), cuello = largo * 0.6, palo = ancho * 0.15;
 return [[en(0, -palo), en(cuello, -palo), en(cuello, palo), en(0, palo)], [en(cuello, -ancho / 2), en(largo, 0), en(cuello, ancho / 2)]];
}

/** Pone la pintura en `m`, tendida sobre el suelo. Cede cada pocas calles. */
export function* pasosPintura(m: Malla, zona: Zona, t: Terreno = LLANO, vallas: Valla[] = [], privado: SueloPrivado | null = null, huecos: readonly Punto[][] = [], bandas: readonly Banda[] = []): Generator<void, void, void> {
 const { rayas } = yield* calcularPintura(zona, vallas, privado, huecos, bandas), bajo = m.ponerSuelo(t, -BORDILLO), aRas = m.ponerSuelo(t);
 let n = 0;
 for (const r of rayas) { if (++n % 200 === 0) yield; for (const p of r.trozos) tenderConvexo(t, p, r.aRas ? aRas : bajo); }
}
