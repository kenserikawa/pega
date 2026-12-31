// La regla de la calle: de donde puedes acabar, puedes volver. Aquí se buscan los sitios que la rompen y se propone el arreglo.
// Se calcula una vez, al generar (datos/huecos.ts). Dónde cabe el cuerpo lo dice `libre`, el del juego: no hay otra copia de la verdad.
//  · Hueco: suelo donde se cabe y al que no se llega andando desde la calle (un patio de manzana). Se tapa: pasa a ser un tejado más.
//  · Tejado sin vuelta: uno al que se llega desde una entrada (escalera de incendios, alero) y del que no se baja vivo a la calle. Se le da una escalera de mano.
import C from 'clipper-lib';
import { dentro, r1 } from './plano.ts';
import { CASILLA } from './recintos.ts';
import type { Edificio, Punto, Zona } from './tipos.ts';

/** Lo que se le pide al juego: el detector no sabe de paredes ni de alturas. */
export type Juego = {
 /** ¿Cabe el cuerpo de pie en el suelo, en p? Sin rejas: un recinto vallado se sale trepando y no es un hueco. */
 cabe(p: Punto): boolean;
 /** La altura del tejado de un edificio. */
 tejado(e: Edificio): number;
 /** ¿Se baja vivo a `pie`, en la calle, desde el lado `k` del edificio, a `s` metros de su principio? Dejándose caer o por la cuerda. */
 baja(e: Edificio, k: number, s: number, pie: Punto): boolean;
};
/** Lo que se sube trepando de un tejado al de al lado, y desde cuántos metros mata una caída. */
export type Reglas = { sube: number; mata: number };

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

// ---------- la rejilla: dónde se cabe y qué queda separado de la calle ----------

/** Casillas de CASILLA m: −2, no se cabe; 0, la calle; de 1 en adelante, el hueco de ese número (de mayor a menor). */
export type Rejilla = { i0: number; j0: number; ancho: number; alto: number; grupo: Int32Array; huecos: number[][] };

const SIN_MIRAR = -1, PARED = -2, BLOQUE = 16;

/**
 * Rellena desde `calle` (un sitio de una calle de verdad) todo lo que se pisa dentro de la caja: lo que no se alcanza es hueco.
 * `macizos`: plantas en las que ya se sabe que no se cabe (las de los edificios), para no preguntar casilla a casilla.
 * `antes`: la rejilla del mismo sitio antes de añadirle paredes: donde no se cabía, sigue sin caberse.
 * `lejos`: ¿es seguro que no se cabe en ningún sitio a `radio` metros o menos de p? (Fuera del barrio, que es media rejilla.)
 */
export function rejillaDe(cabe: (p: Punto) => boolean, [[x0, z0], [x1, z1]]: [Punto, Punto], calle: Punto, { macizos = [], antes, lejos }: { macizos?: Punto[][]; antes?: Rejilla; lejos?: (p: Punto, radio: number) => boolean } = {}): Rejilla {
 const i0 = Math.floor(x0 / CASILLA), j0 = Math.floor(z0 / CASILLA), ancho = Math.ceil(x1 / CASILLA) - i0 + 1, alto = Math.ceil(z1 / CASILLA) - j0 + 1;
 const grupo = new Int32Array(ancho * alto).fill(SIN_MIRAR);
 if (antes) { if (antes.i0 !== i0 || antes.j0 !== j0 || antes.ancho !== ancho) throw new Error('huecos: la rejilla de antes es de otro sitio'); antes.grupo.forEach((g, k) => { if (g === PARED) grupo[k] = PARED; }); }
 // A bloques de BLOQUE × BLOQUE casillas, lo que queda lejos de todo.
 if (lejos) for (let j = 0; j < alto; j += BLOQUE) for (let i = 0; i < ancho; i += BLOQUE) {
  const medio = ((BLOQUE - 1) / 2) * CASILLA;
  if (lejos([(i0 + i) * CASILLA + medio, (j0 + j) * CASILLA + medio], medio * Math.SQRT2 + 0.01)) for (let b = j; b < Math.min(alto, j + BLOQUE); b++) grupo.fill(PARED, b * ancho + i, b * ancho + Math.min(ancho, i + BLOQUE));
 }
 // Cada planta, fila a fila: las casillas cuyo centro queda entre dos cruces de su borde están dentro (par-impar, como `dentro`).
 for (const r of macizos) {
  let a = Infinity, b = -Infinity;
  for (const p of r) { a = Math.min(a, p[1]); b = Math.max(b, p[1]); }
  for (let j = Math.max(0, Math.ceil(a / CASILLA) - j0); j <= Math.min(alto - 1, Math.floor(b / CASILLA) - j0); j++) {
   const z = (j0 + j) * CASILLA, cruces: number[] = [];
   for (let k = 0, q = r.length - 1; k < r.length; q = k++) if ((r[k][1] > z) !== (r[q][1] > z)) cruces.push(((r[q][0] - r[k][0]) * (z - r[k][1])) / (r[q][1] - r[k][1]) + r[k][0]);
   cruces.sort((u, v) => u - v);
   // Un pelo hacia dentro: en el borde mismo decide `cabe`.
   for (let k = 0; k + 1 < cruces.length; k += 2) for (let i = Math.max(0, Math.ceil((cruces[k] + 1e-6) / CASILLA) - i0); i <= Math.min(ancho - 1, Math.floor((cruces[k + 1] - 1e-6) / CASILLA) - i0); i++) grupo[j * ancho + i] = PARED;
  }
 }
 for (let j = 0; j < alto; j++) for (let i = 0; i < ancho; i++) if (grupo[j * ancho + i] === SIN_MIRAR && !cabe([(i0 + i) * CASILLA, (j0 + j) * CASILLA])) grupo[j * ancho + i] = PARED;
 const rellenar = (k0: number, n: number): number[] => {
  const l = [k0];
  grupo[k0] = n;
  for (let q = 0; q < l.length; q++) {
   const i = l[q] % ancho, j = (l[q] - i) / ancho;
   for (const [a, b] of N4) {
    const x = i + a, z = j + b, k = z * ancho + x;
    if (x >= 0 && z >= 0 && x < ancho && z < alto && grupo[k] === SIN_MIRAR) { grupo[k] = n; l.push(k); }
   }
  }
  return l;
 };
 const k0 = (Math.round(calle[1] / CASILLA) - j0) * ancho + Math.round(calle[0] / CASILLA) - i0;
 if (grupo[k0] !== SIN_MIRAR) throw new Error(`huecos: en ${calle} no se cabe, y de ahí tenía que salir la calle`);
 rellenar(k0, 0);
 const sueltos: number[][] = [];
 for (let k = 0; k < grupo.length; k++) if (grupo[k] === SIN_MIRAR) sueltos.push(rellenar(k, -3));
 // De mayor a menor; a igual tamaño, por donde empiezan: el número de cada uno no baila.
 sueltos.sort((a, b) => b.length - a.length || a[0] - b[0]);
 sueltos.forEach((l, n) => { for (const k of l) grupo[k] = n + 1; });
 return { i0, j0, ancho, alto, grupo, huecos: sueltos };
}

/** El centro de la casilla k. */
export const centroDe = (r: Rejilla, k: number): Punto => [(r.i0 + (k % r.ancho)) * CASILLA, (r.j0 + Math.floor(k / r.ancho)) * CASILLA];
/** El grupo de la casilla en que cae p; PARED fuera de la rejilla. */
export function grupoEn(r: Rejilla, p: Punto): number {
 const i = Math.round(p[0] / CASILLA) - r.i0, j = Math.round(p[1] / CASILLA) - r.j0;
 return i < 0 || j < 0 || i >= r.ancho || j >= r.alto ? PARED : r.grupo[j * r.ancho + i];
}
/** El de la casilla pisable más cercana a p, entre la suya y las ocho de alrededor: un sitio libre puede caer en una casilla que roza una pared. */
export function grupoJunto(r: Rejilla, p: Punto): number {
 const i = Math.round(p[0] / CASILLA) - r.i0, j = Math.round(p[1] / CASILLA) - r.j0;
 let cerca = Infinity, g = PARED;
 for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
  const x = i + a, z = j + b;
  if (x < 0 || z < 0 || x >= r.ancho || z >= r.alto) continue;
  const q = r.grupo[z * r.ancho + x], d = Math.hypot((r.i0 + x) * CASILLA - p[0], (r.j0 + z) * CASILLA - p[1]);
  if (q >= 0 && d < cerca) { cerca = d; g = q; }
 }
 return g;
}
/** El nombre de un hueco, para las excepciones: una casilla suya, la más cercana a su centro. Aguanta que cambien los números. */
export function claveDe(r: Rejilla, casillas: number[]): string {
 let x = 0, z = 0;
 for (const k of casillas) { const p = centroDe(r, k); x += p[0]; z += p[1]; }
 x /= casillas.length; z /= casillas.length;
 let mejor = casillas[0], cerca = Infinity;
 for (const k of casillas) { const p = centroDe(r, k), d = Math.hypot(p[0] - x, p[1] - z); if (d < cerca) { cerca = d; mejor = k; } }
 return centroDe(r, mejor).join(',');
}

// ---------- el contorno exacto de cada hueco ----------

const ESCALA = 1000;     // Clipper trabaja con enteros: milímetros
const CUERPO = 0.39;     // m: por donde no cabe alguien (0,4 m a cada lado) no se pasa
const RINCON = 1;        // m que crece cada hueco, hasta las paredes: tapa también los rincones en que no se cabe
const AREA_MINIMA = 0.2; // m²: menos es una astilla

type P = { X: number; Y: number };
type Rutas = P[][];
type Ex = { outer: P[]; holes: Rutas };
const ruta = (l: Punto[]): P[] => l.map(([x, z]) => ({ X: Math.round(x * ESCALA), Y: Math.round(z * ESCALA) }));
const derecha = (r: P[]): P[] => (C.Clipper.Orientation(r) ? r : r.reverse());
const { ctDifference: RESTA, ctIntersection: CORTE, ctUnion: SUMA } = C.ClipType, { pftNonZero: LLENO } = C.PolyFillType;

function operar(tipo: number, a: Rutas, b: Rutas): Ex[] {
 const c = new C.Clipper(), arbol = new C.PolyTree();
 c.AddPaths(a, C.PolyType.ptSubject, true);
 if (b.length) c.AddPaths(b, C.PolyType.ptClip, true);
 c.Execute(tipo, arbol, LLENO, LLENO);
 return C.JS.PolyTreeToExPolygons(arbol);
}
/** `redondo`: lo que de verdad queda a esa distancia (las esquinas, en arco); si no, en pico. */
function ensanchar(rutas: Rutas, metros: number, redondo = false): Rutas {
 const o = new C.ClipperOffset(2, 0.01 * ESCALA), r: Rutas = [];
 o.AddPaths(rutas, redondo ? C.JoinType.jtRound : C.JoinType.jtMiter, C.EndType.etClosedPolygon);
 o.Execute(r, metros * ESCALA);
 return r;
}
const rutasDe = (l: Ex[]): Rutas => l.flatMap(e => [e.outer, ...e.holes]);
const enEx = (p: P, e: Ex) => C.Clipper.PointInPolygon(p, e.outer) !== 0 && !e.holes.some(h => C.Clipper.PointInPolygon(p, h) === 1);
const cajaDe = (r: P[]) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of r) { x0 = Math.min(x0, p.X); y0 = Math.min(y0, p.Y); x1 = Math.max(x1, p.X); y1 = Math.max(y1, p.Y); } return { x0, y0, x1, y1 }; };

/** Un polígono con agujeros (un patio con una caseta en medio), en trozos sin ellos: se corta en vertical por el centro de cada agujero. */
function sinAgujeros(e: Ex): P[][] {
 if (!e.holes.length) return [e.outer];
 const c = cajaDe(e.outer), h = cajaDe(e.holes[0]), x = Math.round((h.x0 + h.x1) / 2), M = 10 * ESCALA;
 const mitad = (a: number, b: number): P[] => [{ X: a, Y: c.y0 - M }, { X: b, Y: c.y0 - M }, { X: b, Y: c.y1 + M }, { X: a, Y: c.y1 + M }];
 return [mitad(c.x0 - M, x), mitad(x, c.x1 + M)].flatMap(m => operar(CORTE, [e.outer, ...e.holes], [m]).flatMap(sinAgujeros));
}

/** En decímetros, como los edificios, y cerrado: el primer punto se repite al final. Vacío si se queda en nada. */
function anillo(r: P[]): Punto[] {
 const l = C.Clipper.CleanPolygon(r, 0.02 * ESCALA).map((p: P): Punto => [r1(p.X / ESCALA), r1(p.Y / ESCALA)]).filter((p: Punto, i: number, t: Punto[]) => { const q = t[(i + 1) % t.length]; return p[0] !== q[0] || p[1] !== q[1]; });
 return l.length > 2 && areaDe(l) >= AREA_MINIMA ? [...l, l[0]] : [];
}
export const areaDe = (r: Punto[]): number => Math.abs(r.reduce((s, [x, z], i) => { const [u, w] = r[(i + 1) % r.length]; return s + x * w - u * z; }, 0)) / 2;

/**
 * El suelo de cada hueco, hasta las fachadas que lo cierran: uno o más anillos sin agujeros por hueco, en el mismo orden que `r.huecos`.
 * Como el suelo privado de los recintos: el suelo libre se encoge lo que ocupa el cuerpo, que así no se escapa por las rendijas, y los
 * trozos que tienen dentro una casilla del hueco se vuelven a crecer hasta las paredes. Nunca pisa la calle ni otro hueco mayor.
 * Sin anillos se queda el que comparte suelo con otro mayor (los separaba un paso que la rejilla no ve: van juntos, `con` dice con cuál)
 * y el que lo comparte con la calle (`abierto`: hay un paso de 0,8 m justos que la rejilla no vio; no es un hueco).
 */
export function contornos(z: Pick<Zona, 'limite' | 'edificios'>, r: Rejilla, fuera: number): { anillos: Punto[][]; con?: number; abierto?: true }[] {
 const macizo = z.edificios.map(e => derecha(ruta(e.planta)));
 const borde = new C.ClipperOffset(2, 0.05 * ESCALA), limite: Rutas = [];
 borde.AddPaths([derecha(ruta(z.limite))], C.JoinType.jtRound, C.EndType.etClosedPolygon);
 borde.Execute(limite, (fuera + CUERPO) * ESCALA); // lo que se encoge luego: al borde del barrio se llega sin margen
 const trozos = operar(SUMA, ensanchar(rutasDe(operar(RESTA, limite, macizo)), -CUERPO, true), []);
 // La calle es el trozo en que cae una casilla suya; los demás, pequeños, se buscan por su caja. Y los edificios, igual: cada hueco solo mira los de alrededor.
 const semilla = (k: number) => ruta([centroDe(r, k)])[0];
 const k0 = r.grupo.indexOf(0, Math.floor(r.grupo.length / 2)), calle = trozos.findIndex(e => enEx(semilla(k0), e));
 const LADO = 20 * ESCALA, celdas = function* (c: ReturnType<typeof cajaDe>, m = 0) { for (let i = Math.floor((c.x0 - m) / LADO); i <= Math.floor((c.x1 + m) / LADO); i++) for (let j = Math.floor((c.y0 - m) / LADO); j <= Math.floor((c.y1 + m) / LADO); j++) yield `${i},${j}`; };
 const indice = (l: P[][], salvo = -1) => { const m = new Map<string, number[]>(); l.forEach((x, n) => { if (n !== salvo) for (const k of celdas(cajaDe(x))) (m.get(k) ?? m.set(k, []).get(k)!).push(n); }); return m; };
 const cajas = trozos.map(e => cajaDe(e.outer)), porCelda = indice(trozos.map(e => e.outer), calle), casas = indice(macizo);
 const trozoDe = (p: P): number => {
  for (const n of porCelda.get(`${Math.floor(p.X / LADO)},${Math.floor(p.Y / LADO)}`) ?? []) { const c = cajas[n]; if (p.X >= c.x0 && p.X <= c.x1 && p.Y >= c.y0 && p.Y <= c.y1 && enEx(p, trozos[n])) return n; }
  return calle >= 0 && enEx(p, trozos[calle]) ? calle : -2;
 };
 // Lo que es de la calle, casilla a casilla: el cuadro de cada una y algo más, que a su centro no se le arrime una pared a menos de lo que ocupa el cuerpo.
 const medio = (CASILLA / 2 + 0.17) * ESCALA, cuadro = ({ X, Y }: P): P[] => [{ X: X - medio, Y: Y - medio }, { X: X + medio, Y: Y - medio }, { X: X + medio, Y: Y + medio }, { X: X - medio, Y: Y + medio }];
 const amo = new Map<number, number>(), puestos: { caja: ReturnType<typeof cajaDe>; rutas: Rutas }[] = [];
 return r.huecos.map((casillas, n) => {
  const suyos = new Set(casillas.map(k => trozoDe(semilla(k))));
  suyos.delete(-2);
  if (suyos.has(calle)) return { anillos: [], abierto: true as const };
  const nuevos = [...suyos].filter(t => !amo.has(t));
  if (!nuevos.length) return { anillos: [], con: amo.get([...suyos][0])! };
  for (const t of nuevos) amo.set(t, n);
  const semillas = casillas.map(semilla), crecido = ensanchar(rutasDe(nuevos.map(t => trozos[t])), RINCON), c = cajaDe(crecido.flat());
  const cerca = new Set<number>();
  for (const k of celdas(c)) for (const e of casas.get(k) ?? []) cerca.add(e);
  const quita: Rutas = [...cerca].map(e => macizo[e]);
  const paso = CASILLA * ESCALA;
  for (let y = Math.floor(c.y0 / paso) * paso; y <= c.y1 + paso; y += paso) for (let x = Math.floor(c.x0 / paso) * paso; x <= c.x1 + paso; x += paso) if (grupoEn(r, [x / ESCALA, y / ESCALA]) === 0) quita.push(cuadro({ X: x, Y: y }));
  for (const p of puestos) if (p.caja.x0 <= c.x1 && p.caja.x1 >= c.x0 && p.caja.y0 <= c.y1 && p.caja.y1 >= c.y0) quita.push(...p.rutas);
  // Lo que crece puede asomar al otro lado de un muro fino: solo vale el trozo que tiene dentro una casilla del hueco.
  const piezas = operar(RESTA, crecido, quita).filter(e => semillas.some(p => enEx(p, e)));
  if (piezas.length) puestos.push({ caja: c, rutas: rutasDe(piezas) });
  return { anillos: piezas.flatMap(sinAgujeros).map(anillo).filter(a => a.length) };
 });
}

// ---------- los tejados: quién toca a quién y por dónde se baja ----------

const CADA = 0.5;                     // m entre los puntos de un lado que se miran
const PEGADOS = [0.05, 0.2, 0.38];    // m hacia fuera a los que se busca el tejado de al lado: una rendija de menos se pisa (GRIETA, en mundo.ts)
export const PIE = 0.45;              // m de la pared al pie: donde queda el cuerpo al bajar (FUERA, en vertical.ts)

/** Los tejados y lo que tienen alrededor: `junto`, los pegados a cada uno; `baja`, si de él se baja vivo a la calle (cayendo o por la cuerda); `patio`, los huecos a los que da. */
export type Tejados = { e: Edificio[]; alto: number[]; junto: Set<number>[]; baja: boolean[]; patio: Set<number>[] };

/** `cerca`: los edificios que pueden tener dentro a p. */
export function tejadosDe(edificios: Edificio[], cerca: (p: Punto) => Iterable<Edificio>, j: Juego, r: Rejilla): Tejados {
 const numero = new Map(edificios.map((e, n) => [e, n])), alto = edificios.map(e => j.tejado(e));
 const cajas = new Map(edificios.map(e => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of e.planta) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } return [e, [x0, z0, x1, z1]]; }));
 const tiene = (o: Edificio, p: Punto) => { const c = cajas.get(o); return !!c && p[0] >= c[0] && p[0] <= c[2] && p[1] >= c[1] && p[1] <= c[3] && dentro(p, o.planta); };
 const junto = edificios.map(() => new Set<number>()), patio = edificios.map(() => new Set<number>()), baja = edificios.map(() => false);
 edificios.forEach((e, n) => {
  const l = e.planta.length - 1;
  let area = 0;
  for (let k = 0; k < l; k++) area += e.planta[k][0] * e.planta[k + 1][1] - e.planta[k + 1][0] * e.planta[k][1];
  const sg = area >= 0 ? 1 : -1;
  for (let k = 0; k < l; k++) {
   const a = e.planta[k], b = e.planta[k + 1], largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
   if (!largo) continue;
   const u: Punto = [(b[0] - a[0]) / largo, (b[1] - a[1]) / largo], nx = sg * u[1], nz = -sg * u[0], pasos = Math.max(1, Math.round(largo / CADA));
   for (let q = 0; q < pasos; q++) {
    const s = ((q + 0.5) * largo) / pasos, en = (d: number): Punto => [a[0] + u[0] * s + nx * d, a[1] + u[1] * s + nz * d];
    let pegado = false;
    for (const d of PEGADOS) {
     const p = en(d);
     for (const o of cerca(p)) if (o !== e && tiene(o, p)) { junto[n].add(numero.get(o)!); pegado = true; }
     if (pegado) break;
    }
    if (pegado) continue;
    const pie = en(PIE);
    if (!j.cabe(pie)) continue;
    const g = grupoJunto(r, pie);
    if (g > 0) patio[n].add(g);
    else if (g === 0 && !baja[n] && j.baja(e, k, s, pie)) baja[n] = true;
   }
  }
 });
 return { e: edificios, alto, junto, baja, patio };
}

/** ¿Se pasa andando, trepando o dejándose caer del tejado `a` al `b`, pegados? Se trepa hasta `sube` y no se cae lo que mata. */
export const pasa = (t: Pick<Tejados, 'alto'>, a: number, b: number, { sube, mata }: Reglas): boolean => t.alto[b] - t.alto[a] <= sube && t.alto[a] - t.alto[b] < mata;

/** Un paso que no es de tejado pegado a tejado pegado: un alero, una escalera de mano, un puente. `vuelve`: se recorre en los dos sentidos. */
export type Paso = { de: number; a: number; vuelve?: boolean };

/** De cuáles se vuelve a la calle: los que bajan por sí mismos o tienen una escalera (`salidas`), y los que llegan a uno de esos. */
export function conVuelta(t: Tejados, reglas: Reglas, salidas: Iterable<number>, pasos: readonly Paso[] = []): Uint8Array {
 const vuelve = new Uint8Array(t.e.length), l: number[] = [], llega = t.e.map((): number[] => []);
 for (const { de, a, vuelve: dos } of pasos) { llega[a].push(de); if (dos) llega[de].push(a); }
 const poner = (n: number) => { if (!vuelve[n]) { vuelve[n] = 1; l.push(n); } };
 t.baja.forEach((b, n) => { if (b) poner(n); });
 for (const n of salidas) poner(n);
 for (let q = 0; q < l.length; q++) {
  const b = l[q];
  for (const a of t.junto[b]) if (pasa(t, a, b, reglas)) poner(a);
  for (const a of llega[b]) poner(a);
 }
 return vuelve;
}

/** A cuáles se llega jugando desde las `entradas` (lo alto de las escaleras de incendios). */
export function alcanzables(t: Tejados, reglas: Reglas, entradas: Iterable<number>, pasos: readonly Paso[] = []): Uint8Array {
 const llega = new Uint8Array(t.e.length), l: number[] = [], va = t.e.map((): number[] => []);
 for (const { de, a, vuelve } of pasos) { va[de].push(a); if (vuelve) va[a].push(de); }
 const poner = (n: number) => { if (!llega[n]) { llega[n] = 1; l.push(n); } };
 for (const n of entradas) poner(n);
 for (let q = 0; q < l.length; q++) {
  const a = l[q];
  for (const b of t.junto[a]) if (pasa(t, a, b, reglas)) poner(b);
  for (const b of va[a]) poner(b);
 }
 return llega;
}

/** Una escalera de mano: del tejado `de` al `a`, pegado y más alto, del que sí se vuelve. `sube`, en metros. */
export type Mano = { de: number; a: number; sube: number };

/**
 * Las escaleras de mano que faltan para que de todo tejado alcanzable se vuelva: una por tejado encerrado, la más corta de las que
 * llevan a uno con vuelta; y con cada una, se vuelve a mirar, porque saca también a los que llegan a ese tejado.
 * `sinArreglo`: los alcanzables que no tienen al lado ningún tejado con vuelta, ni después de poner las demás.
 */
export function escalerasDeMano(t: Tejados, reglas: Reglas, entradas: number[], salidas: number[], pasos: readonly Paso[] = [], vetados: ReadonlySet<number> = new Set()): { manos: Mano[]; sinArreglo: number[] } {
 const manos: Mano[] = [];
 for (;;) {
  const todos = [...pasos, ...manos.map(m => ({ de: m.de, a: m.a, vuelve: true }))];
  const llega = alcanzables(t, reglas, entradas, todos), vuelve = conVuelta(t, reglas, salidas, todos);
  let mejor: Mano | null = null;
  const malos: number[] = [];
  for (let n = 0; n < t.e.length; n++) if (llega[n] && !vuelve[n] && !vetados.has(n)) {
   malos.push(n);
   for (const b of t.junto[n]) {
    const sube = t.alto[b] - t.alto[n];
    if (vuelve[b] && sube > 0 && (!mejor || sube < mejor.sube || (sube === mejor.sube && n < mejor.de))) mejor = { de: n, a: b, sube };
   }
  }
  if (!mejor) return { manos, sinArreglo: malos };
  manos.push(mejor);
 }
}
