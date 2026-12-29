// Dónde se puede pegar una pegatina en señales, farolas y semáforos. Solo cuentas, sin Three.js:
// las alturas son sobre el pie del objeto; el terreno solo hace falta para saber qué se toca.
import type { Farola, Pegable, Punto, Semaforo, Senal } from '../../datos/lib/tipos.ts';
import { COCHES, FAROLA, PEATONES, PLACA, POSTE_SENAL, PULSADOR, SEMAFORO, contorno, disponerPlacas } from './formas.ts';
import { GIRO_PEGATINA } from './guardado.ts';
import { cruzaValla, type Mundo, vistaLibre } from './mundo.ts';
import { ALCANCE } from './pared.ts';
import type { Escultura } from './soportes.ts';
import { conTam, type ConTam, ladoPegatina, type Tam } from './tamano.ts';
import type { Terreno } from './terreno.ts';

export { GIRO_PEGATINA };
export const LADO_PEGATINA = 0.1, V_MIN = 0.3, V_MAX = 2.5;

/** En lo que se pega sin ser pared. */
export type Objeto = Pegable | Escultura;
/** Lo que hay que descontar de la distancia a su eje. */
const bulto = (o: Objeto) => (o.tipo === 'escultura' ? o.r : 0);

type Comun = { objeto: string; parte: string; cara: number };
/** `y0`, `y1`: metros sobre el pie. `tapas`: cajas que ocultan un trozo del poste, hacia `rumbo`. */
export type Cilindro = Comun & { tipo: 'cilindro'; eje: Punto; r: number; y0: number; y1: number; tapas: { rumbo: number; y0: number; y1: number }[] };
/** `centro`: x, metros sobre el pie, z. `borde`: contorno convexo en metros desde el centro. `poste`: medio ancho del poste que asoma por detrás, o 0. */
export type Plana = Comun & { tipo: 'plana'; centro: [number, number, number]; normal: Punto; borde: [number, number][]; poste: number };
export type Superficie = Cilindro | Plana;
/** `u`: en un cilindro, ángulo atan2(x, z) en ejes del mundo; en una plana, metros a la derecha del centro mirándola de frente. `v`: sobre el pie en un cilindro; desde el centro en una plana. */
export type SitioObjeto = { superficie: Superficie; u: number; v: number; giro: number } & ConTam;

const dir = (r: number): Punto => [Math.sin(r), Math.cos(r)];
const aFuera = ([x, z]: Punto, r: number, d: number): Punto => [x + dir(r)[0] * d, z + dir(r)[1] * d];
/** Hacia dónde mira la botonera del pulsador. */
const botonera = (s: Semaforo) => s.peatones ?? s.coches ?? 0;
const cilindro = (objeto: string, parte: string, eje: Punto, r: number, y0: number, y1: number, tapas: Cilindro['tapas'] = []): Cilindro =>
 ({ tipo: 'cilindro', objeto, parte, cara: 0, eje, r, y0, y1, tapas });
const rectangulo = (ancho: number, alto: number): [number, number][] =>
 [[-ancho / 2, -alto / 2], [ancho / 2, -alto / 2], [ancho / 2, alto / 2], [-ancho / 2, alto / 2]];

function deSenal(s: Senal): Superficie[] {
 const [x, z] = s.p, f = dir(s.rumbo), placas = disponerPlacas(s), baja = placas[placas.length - 1];
 const lista: Superficie[] = [];
 if (s.soporte === 'poste' && baja) lista.push(cilindro(s.id, 'poste', s.p, POSTE_SENAL, 0, baja.y - baja.diseno.alto / 2));
 placas.forEach(({ y, diseno }, i) => {
  // todos los contornos son simétricos: por detrás sirve el mismo sin reflejar
  const comun = { tipo: 'plana' as const, objeto: s.id, parte: `placa:${i}`, borde: contorno(diseno) };
  lista.push({ ...comun, cara: 0, centro: [x + f[0] * PLACA.cara, y, z + f[1] * PLACA.cara], normal: f, poste: 0 });
  if (s.soporte === 'poste')
   lista.push({ ...comun, cara: 1, centro: [x + f[0] * PLACA.separacion, y, z + f[1] * PLACA.separacion], normal: [-f[0], -f[1]], poste: POSTE_SENAL });
 });
 return lista;
}

const deFarola = (o: Farola): Superficie[] => [
 cilindro(o.id, 'base', o.p, FAROLA.rBase, 0, FAROLA.base),
 cilindro(o.id, 'columna', o.p, FAROLA.rColumna, FAROLA.base, FAROLA.columna),
];

/** Caras de una caja: 0 frente, 1 derecha, 2 izquierda (mirando el frente desde fuera). */
function caraDeCaja(objeto: string, parte: string, cara: number, [ancho, alto, fondo]: number[], [x, z]: Punto, y: number, rumbo: number): Plana {
 const f = dir(rumbo);
 const normal: Punto = cara === 0 ? f : cara === 1 ? [f[1], -f[0]] : [-f[1], f[0]];
 const d = (cara === 0 ? fondo : ancho) / 2;
 return { tipo: 'plana', objeto, parte, cara, centro: [x + normal[0] * d, y, z + normal[1] * d], normal, borde: rectangulo(cara === 0 ? ancho : fondo, alto), poste: 0 };
}

function deSemaforo(s: Semaforo): Superficie[] {
 const tapa = (rumbo: number, y: number, alto: number) => ({ rumbo, y0: y - alto / 2, y1: y + alto / 2 });
 const tapas: Cilindro['tapas'] = [];
 if (s.coches !== null) tapas.push(tapa(s.coches, COCHES.y, COCHES.caja[1]));
 if (s.peatones !== null) tapas.push(tapa(s.peatones, PEATONES.y, PEATONES.caja[1]));
 if (s.pulsador) tapas.push(tapa(botonera(s), PULSADOR.y, PULSADOR.caja[1]));
 const lista: Superficie[] = [cilindro(s.id, 'poste', s.p, SEMAFORO.r, 0, SEMAFORO.alto, tapas)];
 // la caja de coches no se pega, y la de peatones solo por los lados: delante van las lentes
 if (s.peatones !== null)
  for (const cara of [1, 2]) lista.push(caraDeCaja(s.id, 'peatones', cara, PEATONES.caja, aFuera(s.p, s.peatones, PEATONES.fuera), PEATONES.y, s.peatones));
 // los lados del pulsador son más estrechos que la pegatina girada
 if (s.pulsador) lista.push(caraDeCaja(s.id, 'pulsador', 0, PULSADOR.caja, aFuera(s.p, botonera(s), PULSADOR.fuera), PULSADOR.y, botonera(s)));
 return lista;
}

export function superficies(o: Objeto): Superficie[] {
 if (o.tipo === 'escultura') return [cilindro(o.id, 'escultura', o.p, o.r, o.y0, o.y1)];
 return o.tipo === 'senal' ? deSenal(o) : o.tipo === 'farola' ? deFarola(o) : deSemaforo(o);
}

/** Medio ancho (y medio alto) de la pegatina girada. */
const medio = (giro: number, tam: Tam) => (ladoPegatina({ tam }) / 2) * (Math.cos(giro) + Math.abs(Math.sin(giro)));
const acotar = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

/** Las cuatro esquinas de la pegatina girada, en metros de la cara (en un cilindro, x es el arco u · r). */
export function esquinas(s: SitioObjeto): [number, number][] {
 const x = s.superficie.tipo === 'cilindro' ? s.u * s.superficie.r : s.u;
 const l = ladoPegatina(s) / 2, c = Math.cos(s.giro) * l, n = Math.sin(s.giro) * l;
 return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => [x + a * c - b * n, s.v + a * n + b * c]);
}

/** Si el punto está dentro (o en el filo) de un contorno convexo, recorrido en cualquier sentido. */
export function dentroDe(borde: [number, number][], x: number, y: number): boolean {
 let izquierda = false, derecha = false;
 for (const [i, [ax, ay]] of borde.entries()) {
  const [bx, by] = borde[(i + 1) % borde.length];
  const lado = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  if (lado > 1e-12) izquierda = true;
  if (lado < -1e-12) derecha = true;
 }
 return !(izquierda && derecha);
}

function encajarCilindro(s: Cilindro, u: number, v: number, giro: number, tam: Tam): SitioObjeto | null {
 const m = medio(giro, tam), min = Math.max(V_MIN, s.y0 + m), max = Math.min(V_MAX, s.y1 - m);
 if (min > max) return null;
 const estorban = s.tapas.filter(t => Math.abs(Math.atan2(Math.sin(u - t.rumbo), Math.cos(u - t.rumbo))) < 1.2 + ladoPegatina({ tam }) / 2 / s.r);
 const libre = (y: number) => y >= min && y <= max && estorban.every(t => y + m <= t.y0 + 1e-9 || y - m >= t.y1 - 1e-9);
 const tocado = acotar(v, min, max);
 const sitios = [tocado, ...estorban.flatMap(t => [t.y0 - m, t.y1 + m])].filter(libre);
 if (!sitios.length) return null;
 return { superficie: s, u, v: sitios.reduce((a, b) => Math.abs(b - tocado) < Math.abs(a - tocado) ? b : a), giro, ...conTam(tam) };
}

/** Entre qué alturas de su centro cabe la pegatina en (u, ·): el contorno es convexo y antihorario, así que es un solo tramo (vacío si min > max). */
function alturas(s: Plana, u: number, giro: number, tam: Tam): [min: number, max: number] {
 let min = -Infinity, max = Infinity;
 const esq = esquinas({ superficie: s, u, v: 0, giro, tam });
 for (const [i, [ax, ay]] of s.borde.entries()) {
  const [bx, by] = s.borde[(i + 1) % s.borde.length], dx = bx - ax;
  for (const [x, y] of esq) {
   const lado = dx * (y - ay) - (by - ay) * (x - ax); // con la pegatina en v: lado + dx · v ≥ 0
   if (dx > 0) min = Math.max(min, -lado / dx);
   else if (dx < 0) max = Math.min(max, -lado / dx);
   else if (lado < -1e-12) return [Infinity, -Infinity];
  }
 }
 return [min, max];
}

function encajarPlana(s: Plana, u: number, v: number, giro: number, tam: Tam): SitioObjeto | null {
 const m = medio(giro, tam), min = V_MIN - s.centro[1], max = V_MAX - s.centro[1];
 // por detrás, con poste, la pegatina va a un lado o al otro de él
 const franja = s.poste ? s.poste + m : 0, lado = u < 0 ? -1 : 1;
 const u1 = franja && Math.abs(u) < franja ? lado * franja : u, v1 = acotar(v, min, max);
 const u0 = lado * franja;
 let v0 = acotar(0, min, max);
 const sitio = (t: number): SitioObjeto => ({ superficie: s, u: u0 + t * (u1 - u0), v: v0 + t * (v1 - v0), giro, ...conTam(tam) });
 const cabe = (t: number) => esquinas(sitio(t)).every(([x, y]) => dentroDe(s.borde, x, y));
 if (cabe(1)) return sitio(1);
 if (!cabe(0)) {
  // en un triángulo, junto al poste solo hay hueco hacia el lado ancho: se parte de la altura que cabe más cerca de la tocada
  const [abajo, arriba] = alturas(s, u0, giro, tam), desde = Math.max(min, abajo), hasta = Math.min(max, arriba);
  if (desde > hasta) return null;
  v0 = acotar(v1, desde, hasta);
  if (!cabe(0)) return null;
 }
 let si = 0, no = 1;
 for (let i = 0; i < 20; i++) {
  const t = (si + no) / 2;
  if (cabe(t)) si = t; else no = t;
 }
 return sitio(si);
}

/** El sitio más cercano al tocado en el que la pegatina cabe entera, o null si no hay. */
export function encajar(s: Superficie, u: number, v: number, giro: number, tam?: Tam): SitioObjeto | null {
 return s.tipo === 'cilindro' ? encajarCilindro(s, u, v, giro, tam) : encajarPlana(s, u, v, giro, tam);
}

/** El centro (con la y sobre el pie, no la del mundo) y la normal, a `fuera` metros de la superficie. */
export function puntoDe(s: SitioObjeto, fuera: number): { centro: [number, number, number]; normal: Punto } {
 const p = s.superficie;
 if (p.tipo === 'cilindro') {
  const normal = dir(s.u), d = p.r + fuera;
  return { centro: [p.eje[0] + normal[0] * d, s.v, p.eje[1] + normal[1] * d], normal };
 }
 const [nx, nz] = p.normal, [x, y, z] = p.centro; // la derecha, mirando la cara de frente, es [nz, −nx]
 return { centro: [x + nz * s.u + nx * fuera, y + s.v, z - nx * s.u + nz * fuera], normal: p.normal };
}

// ---------- tocar ----------

/** `dir`, unitario. */
export type Rayo = { origen: [number, number, number]; dir: [number, number, number] };
export type Impacto = { sitio: SitioObjeto; distancia: number };
/** Lo que se ha tocado, antes de encajar la pegatina. `metros`: en horizontal, desde donde se está. `frente`: si se ha rozado un poste, el ángulo de su lado que mira a quien toca. */
export type Tocada = { superficie: Superficie; u: number; v: number; distancia: number; metros: number; frente?: number };
type Punteria = { u: number; v: number; distancia: number; angulo: number; frente?: number };

const TOCABLES = 60;        // m: más lejos no se mira
const RADIO_OBJETO = 0.6;   // nada de un objeto queda más lejos de su eje (la placa más ancha mide 1 m)
const VISIBLE = 75 * Math.PI / 180; // más hacia el canto, la pegatina se ve aplastada
const POSTE_BAJO = 1.2;     // m: con el centro más abajo, las placas de encima la tapan
const A_MANO = { metros: 2, angulo: 35 * Math.PI / 180, altura: 1.5 };

/** Lo que no deja tocar lo de detrás: el contorno de `frente`, con `fondo` metros de grueso. */
type Tapon = { frente: Plana; fondo: number };
function tapones(o: Pegable): Tapon[] {
 if (o.tipo === 'farola') return [];
 if (o.tipo === 'senal') return deSenal(o).flatMap(s => (s.tipo === 'plana' && s.cara === 0 ? [{ frente: s, fondo: PLACA.cara - PLACA.separacion }] : []));
 const caja = (parte: string, { caja, y, fuera }: { caja: number[]; y: number; fuera: number }, rumbo: number): Tapon =>
  ({ frente: caraDeCaja(o.id, parte, 0, caja, aFuera(o.p, rumbo, fuera), y, rumbo), fondo: caja[2] });
 return [
  ...(o.coches !== null ? [caja('coches', COCHES, o.coches)] : []),
  ...(o.peatones !== null ? [caja('peatones', PEATONES, o.peatones)] : []),
  ...(o.pulsador ? [caja('pulsador', PULSADOR, botonera(o))] : []),
 ];
}

type V3 = [number, number, number];
/** El rayo en los ejes de una cara: a su derecha, hacia arriba y hacia fuera, desde su centro. */
function enCara({ centro: [x, y, z], normal: [nx, nz] }: Plana, { origen: o, dir: d }: Rayo): { o: V3; d: V3 } {
 const px = o[0] - x, pz = o[2] - z;
 return { o: [px * nz - pz * nx, o[1] - y, px * nx + pz * nz], d: [d[0] * nz - d[2] * nx, d[1], d[0] * nx + d[2] * nz] };
}

/** A qué distancia entra el rayo en un sólido convexo, dado por sus lados [a, b]: dentro, a + b · t ≥ 0. null si no entra (o si sale de dentro). */
function entrada(lados: [a: number, b: number][]): number | null {
 let t0 = -Infinity, t1 = Infinity;
 for (const [a, b] of lados) {
  if (b > 0) t0 = Math.max(t0, -a / b);
  else if (b < 0) t1 = Math.min(t1, -a / b);
  else if (a < 0) return null;
 }
 return t0 > 0 && t0 <= t1 ? t0 : null;
}

function entradaTapon({ frente, fondo }: Tapon, rayo: Rayo): number | null {
 const { o, d } = enCara(frente, rayo), lados: [number, number][] = [[-o[2], -d[2]], [o[2] + fondo, d[2]]];
 for (const [i, [ax, ay]] of frente.borde.entries()) {
  const [bx, by] = frente.borde[(i + 1) % frente.borde.length], ex = bx - ax, ey = by - ay;
  lados.push([ex * (o[1] - ay) - ey * (o[0] - ax), ex * d[1] - ey * d[0]]);
 }
 return entrada(lados);
}

function apuntarCilindro(s: Cilindro, { origen: o, dir: d }: Rayo): Punteria | null {
 const px = o[0] - s.eje[0], pz = o[2] - s.eje[1];
 const a = d[0] * d[0] + d[2] * d[2], b = px * d[0] + pz * d[2], c = px * px + pz * pz - s.r * s.r;
 if (c <= 0) return null; // la cámara está encima del poste
 const en = (t: number, angulo: number): Punteria => ({ u: Math.atan2(px + d[0] * t, pz + d[2] * t), v: acotar(o[1] + d[1] * t, s.y0, s.y1), distancia: t, angulo });
 const disc = b * b - a * c;
 if (disc >= 0 && a > 0) {
  const raiz = Math.sqrt(disc), t = entrada([[(b + raiz) / a, 1], [(raiz - b) / a, -1], [o[1] - s.y0, d[1]], [s.y1 - o[1], -d[1]]]);
  if (t !== null) return en(t, 0);
 }
 // la distancia a un sólido convexo a lo largo del rayo solo tiene un mínimo
 const lejos = (t: number) => {
  const y = o[1] + d[1] * t;
  return Math.hypot(Math.max(0, Math.hypot(px + d[0] * t, pz + d[2] * t) - s.r), Math.max(0, s.y0 - y, y - s.y1));
 };
 let t0 = 0, t1 = 2 * TOCABLES;
 for (let i = 0; i < 60; i++) {
  const x = t0 + (t1 - t0) / 3, y = t1 - (t1 - t0) / 3;
  if (lejos(x) < lejos(y)) t1 = y; else t0 = x;
 }
 const angulo = lejos(t0) / t0;
 return { ...en(t0, angulo), ...(angulo > 0 ? { frente: Math.atan2(px, pz) } : {}) };
}

/**
 * Al rozar un poste se toca justo su canto, y media pegatina quedaría por detrás. Se corre hacia quien toca hasta que su esquina
 * de fuera, con el giro, queda a VISIBLE o menos de `frente`; en un poste tan fino que ni centrada cabe ahí, se centra.
 */
function sinCanto(u: number, frente: number, r: number, giro: number, tam: Tam): number {
 const hueco = Math.max(0, VISIBLE - medio(giro, tam) / r);
 return frente + acotar(Math.atan2(Math.sin(u - frente), Math.cos(u - frente)), -hueco, hueco);
}

function apuntarPlana(s: Plana, rayo: Rayo): Punteria | null {
 const { o, d } = enCara(s, rayo);
 if (o[2] <= 0) return null; // mira hacia el otro lado
 const t = -o[2] / d[2], u = o[0] + d[0] * t, v = o[1] + d[1] * t;
 if (t > 0 && Number.isFinite(t) && dentroDe(s.borde, u, v)) return { u, v, distancia: t, angulo: 0 };
 let mejor: Punteria | null = null;
 for (const [i, [ax, ay]] of s.borde.entries()) {
  // el punto del lado más cercano al rayo
  const [bx, by] = s.borde[(i + 1) % s.borde.length], ex = bx - ax, ey = by - ay;
  const wx = ax - o[0], wy = ay - o[1], de = d[0] * ex + d[1] * ey, dw = d[0] * wx + d[1] * wy - d[2] * o[2];
  const den = ex * ex + ey * ey - de * de, k = den > 1e-12 ? acotar((de * dw - (ex * wx + ey * wy)) / den, 0, 1) : 0;
  const distancia = dw + de * k;
  if (distancia <= 0) continue;
  const x = ax + ex * k, y = ay + ey * k;
  const angulo = Math.hypot(o[0] + d[0] * distancia - x, o[1] + d[1] * distancia - y, o[2] + d[2] * distancia) / distancia;
  if (!mejor || angulo < mejor.angulo) mejor = { u: x, v: y, distancia, angulo };
 }
 return mejor;
}

/**
 * La superficie que se ha tocado: de las acertadas de lleno, la más cercana; si no hay, la que se falla por menos ángulo, hasta
 * `radianes`. Lo que quede detrás de un edificio (`tope`) o de una caja o una placa acertada de lleno no cuenta.
 */
export function superficieTocada(pegables: Pegable[], terreno: Terreno, rayo: Rayo, radianes: number, tope: number, desde: Punto): Tocada | null {
 const { origen: o, dir: d } = rayo, h = d[0] * d[0] + d[2] * d[2], candidatas: (Punteria & { superficie: Superficie })[] = [];
 let tapa = tope;
 for (const x of pegables) {
  const [px, pz] = x.p;
  if (Math.hypot(px - desde[0], pz - desde[1]) > TOCABLES) continue;
  // lo que pasa lejos del rayo, visto desde arriba, se descarta sin mirar sus caras
  const t = h > 0 ? Math.max(0, ((px - o[0]) * d[0] + (pz - o[2]) * d[2]) / h) : 0;
  if (Math.hypot(o[0] + d[0] * t - px, o[2] + d[2] * t - pz) > RADIO_OBJETO + radianes * TOCABLES) continue;
  const suyo: Rayo = { origen: [o[0], o[1] - terreno.cota(px, pz), o[2]], dir: d };
  for (const s of tapones(x)) tapa = Math.min(tapa, entradaTapon(s, suyo) ?? Infinity);
  for (const s of superficies(x)) {
   const p = s.tipo === 'cilindro' ? apuntarCilindro(s, suyo) : apuntarPlana(s, suyo);
   if (p && p.angulo <= radianes) candidatas.push({ ...p, superficie: s });
  }
 }
 let mejor: (typeof candidatas)[number] | null = null;
 for (const c of candidatas) {
  if (c.distancia > tapa + 1e-6) continue; // las caras que se pegan están en sus propias cajas y placas
  if (!mejor || c.angulo < mejor.angulo || (c.angulo === mejor.angulo && c.distancia < mejor.distancia)) mejor = c;
 }
 if (!mejor) return null;
 const { superficie, u, v, distancia, frente } = mejor, { centro } = puntoDe({ superficie, u, v, giro: 0 }, 0);
 return { superficie, u, v, distancia, frente, metros: Math.hypot(centro[0] - desde[0], centro[2] - desde[1]) };
}

/** Si desde `desde` se ve la pegatina, sin un edificio en medio. Se mira hasta su cara, no hasta el pie del objeto: una señal de pared tiene su fachada a 5 cm por detrás. */
export function aLaVista(m: Mundo, desde: Punto, sitio: SitioObjeto): boolean {
 const { centro } = puntoDe(sitio, 0), cara: Punto = [centro[0], centro[2]], d = Math.hypot(cara[0] - desde[0], cara[1] - desde[1]);
 return vistaLibre(m, desde, cara, d) === d;
}

/** ¿Hay una reja entre `desde` y la pegatina? Se ve, pero no se llega. */
export function trasReja(m: Mundo, desde: Punto, sitio: SitioObjeto): boolean {
 const { centro } = puntoDe(sitio, 0.02);
 return cruzaValla(m, desde, [centro[0], centro[2]]);
}

/** Dónde queda la pegatina al tocar. `radianes`: lo que ocupan 24 px. `tope`: a qué distancia tapa un edificio (Infinity si no hay). 'tapada': la cámara lo ve, pero desde `desde` hay un edificio en medio. */
export function objetoTocado(m: Mundo, pegables: Pegable[], rayo: Rayo, radianes: number, tope: number, desde: Punto, giro: number, tam?: Tam): Impacto | 'lejos' | 'no-cabe' | 'tapada' | 'reja' | null {
 const t = superficieTocada(pegables, m.terreno, rayo, radianes, tope, desde);
 if (!t) return null;
 if (t.metros > ALCANCE) return 'lejos';
 const s = t.superficie, u = s.tipo === 'cilindro' && t.frente !== undefined ? sinCanto(t.u, t.frente, s.r, giro, tam) : t.u;
 const sitio = encajar(s, u, t.v, giro, tam);
 if (!sitio) return 'no-cabe';
 if (!aLaVista(m, desde, sitio)) return 'tapada';
 return trasReja(m, desde, sitio) ? 'reja' : { sitio, distancia: t.distancia };
}

/**
 * Los sitios de un objeto que se proponen a quien está en `desde`, por orden: el poste, del lado de quien mira, o una cara que se
 * vea. En una señal cuyo poste solo admite la pegatina por debajo de POSTE_BAJO va antes la cara de una placa, si está a
 * ALCANCE y se mira a VISIBLE o menos.
 */
function sitiosAMano(o: Objeto, desde: Punto, giro: number, tam: Tam): SitioObjeto[] {
 const caras = superficies(o), alto = (s: SitioObjeto) => puntoDe(s, 0).centro[1], altura = (s: SitioObjeto) => Math.abs(alto(s) - A_MANO.altura);
 const mejor = (sitios: (SitioObjeto | null)[]) => sitios.reduce((a, b) => (!a || (b && altura(b) < altura(a)) ? b : a), null);
 const u = Math.atan2(desde[0] - o.p[0], desde[1] - o.p[1]);
 const poste = mejor(caras.map(s => (s.tipo === 'cilindro' ? encajar(s, u, A_MANO.altura, giro, tam) : null)));
 const bajo = poste && o.tipo === 'senal' && alto(poste) < POSTE_BAJO;
 if (poste && !bajo) return [poste];
 const cara = mejor(caras.map(s => {
  if (s.tipo !== 'plana' || (desde[0] - s.centro[0]) * s.normal[0] + (desde[1] - s.centro[2]) * s.normal[1] <= 0) return null;
  const sitio = encajar(s, 0, 0, giro, tam);
  if (!sitio || !bajo) return sitio;
  const { centro: c } = puntoDe(sitio, 0), dx = desde[0] - c[0], dz = desde[1] - c[2], d = Math.hypot(dx, dz);
  return d <= ALCANCE && dx * s.normal[0] + dz * s.normal[1] >= d * Math.cos(VISIBLE) ? sitio : null;
 }));
 return [cara, poste].filter(s => s !== null);
}

/** Lo que se propone sin tocar nada: un objeto a 2 m o menos y a 35° o menos de donde se mira; sin `rumbo`, el más cercano a ALCANCE o menos. */
export function objetoAMano(m: Mundo, pegables: readonly Objeto[], desde: Punto, rumbo: number | null, giro: number, tam?: Tam): SitioObjeto | null {
 const cercanos: { o: Objeto; metros: number }[] = [];
 for (const o of pegables) {
  const dx = o.p[0] - desde[0], dz = o.p[1] - desde[1], metros = Math.max(0, Math.hypot(dx, dz) - bulto(o));
  if (metros > (rumbo === null ? ALCANCE : A_MANO.metros)) continue;
  const giro = rumbo === null ? 0 : Math.atan2(dx, dz) - rumbo;
  if (Math.abs(Math.atan2(Math.sin(giro), Math.cos(giro))) <= A_MANO.angulo) cercanos.push({ o, metros });
 }
 for (const { o } of cercanos.sort((a, b) => a.metros - b.metros)) {
  const sitio = sitiosAMano(o, desde, giro, tam).find(s => aLaVista(m, desde, s) && !trasReja(m, desde, s));
  if (sitio) return sitio;
 }
 return null;
}
