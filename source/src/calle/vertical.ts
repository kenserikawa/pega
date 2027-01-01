// Jugar en alto: hasta dónde se cae sin matarse, qué bordes avisan y por cuáles no se puede caer. Cuentas puras, sin escena.
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { dentro } from '../../datos/lib/plano.ts';
import { AJUSTES } from './ajustes.ts';
import { ALTURA_SALTO, CORRER, DESPEGUE, GRAVEDAD, type Jugador } from './fisica.ts';
import { type Alero, aleroBajo, alturaPiso, alturaSuelo, altoAlero, apartar, clave, cruzaValla, edificioBajo, edificiosAlrededor, edificiosCerca, enTejado, estorbo, libre, moverCuerpo, type Mundo, puntosDeAcera, recintoEn, salidaDe, sitioDePie, sobreCalzada, sobreLaCalle } from './mundo.ts';
import type { Mano } from './huecos.ts';
import { altoDePared, franjasDe, lados, MARGEN, pieDe, susTramos, type Tramo } from './pared.ts';
import { buscarAndando } from './patrulla.ts';
import type { Alrededor } from './trapo.ts';
import { avance, DE_FRENTE, LADOS, PEGADO, suave, type Trepada } from './trepar.ts';

const V = AJUSTES.vertical;
const FUERA = 0.45;          // m del borde al pie de la pared: algo más que el radio del cuerpo
const CUADRO = 0.5;          // m: el paso con que busca buscarAndando
const A_MANO = 1;            // m del borde a donde se cabe de pie: si está más lejos es un hueco estrecho, y por ahí no se cae
const CADA = 0.25;           // m entre los puntos de un borde que se miran
const JUSTO = 0.05;          // m que puede asomar el cuerpo por fuera del borde y seguir arriba
const CUERPO = 0.4;          // m: lo que ocupa a cada lado (el RADIO de mundo.ts)
const HOLGADO = 0.3;         // m que pide el pie de la cuerda a un banco, un árbol o el murete de una boca

/** ¿Mata una caída de tantos metros? */
export const mortal = (metros: number): boolean => metros >= V.caidaMortal;
/** Los metros de una caída, al milímetro: que el redondeo no salve una de 9,6 justos. */
export const metrosCaidos = (de: number, a: number): number => Math.round((de - a) * 1000) / 1000;

/** El lado k de la planta de `e`: hacia dónde va, hacia dónde queda la calle (unitarios) y lo que mide. */
function ladoDe(e: Edificio, k: number): { a: Punto; b: Punto; u: Punto; n: Punto; l: number } {
 const a = e.planta[k], b = e.planta[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
 const u: Punto = l ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l] : [1, 0], medio: Punto = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
 const hacia = dentro([medio[0] + u[1] * 0.01, medio[1] - u[0] * 0.01], e.planta) ? -1 : 1;
 return { a, b, u, n: [u[1] * hacia, -u[0] * hacia], l };
}
const enLado = (p: Punto, a: Punto, u: Punto, l: number) => Math.max(0, Math.min(l, (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]));

/** ¿Se mata quien sale de un tejado a la altura `piso` por `q`, hacia `n`? Una repisa estrecha no lo para: cuenta lo que haya más allá. Lo que está al mismo nivel no es una repisa: es el mismo tejado. */
function matan(m: Mundo, q: Punto, n: Punto, piso: number): boolean {
 for (let t = FUERA; ; t = Math.min(t + CADA, V.repisa - 0.01)) {
  const o: Punto = [q[0] + n[0] * t, q[1] + n[1] * t], cae = metrosCaidos(piso, alturaPiso(m, o, Infinity));
  if (cae < -V.apoyo) return false; // una pared
  if (mortal(cae)) return true;
  if ((t === FUERA && cae <= V.apoyo) || t >= V.repisa - 0.01) return false;
 }
}

/** Un trozo de borde. `alto`: la altura en cada punta, si no es la del tejado (la de un alero va con la cuesta). `punta`: donde dobla la esquina, en la punta de un alero, de la pared hacia fuera. */
export type Borde = { a: Punto; b: Punto; alto?: [number, number]; punta?: Borde };
/** Estando en un tejado o en un alero, el borde más cercano a menos de `aviso` metros con una caída mortal al otro lado. */
export function bordeCerca(m: Mundo, p: Punto, y: number): Borde | null {
 const x = aleroBajo(m, p, y);
 if (x && x.alto === alturaPiso(m, p, y)) {
  const { alero: { tramo: t, s0, s1 }, s } = x, de = Math.max(s0, s - V.aviso), a = Math.min(s1, s + V.aviso);
  // Y la punta más cercana, si siguiendo recto por donde se va no hay tejado: ahí hay que girar hacia dentro.
  const hacia = s1 - s < s - s0 ? 1 : -1, fin = hacia > 0 ? s1 : s0, fuera = Math.max(0.05, (p[0] - t.a[0]) * t.normal[0] + (p[1] - t.a[1]) * t.normal[1]);
  const recto: Punto = [((t.b[0] - t.a[0]) / t.largo) * hacia, ((t.b[1] - t.a[1]) / t.largo) * hacia], y1 = altoAlero(m, x.alero, fin);
  const punta: Borde | null = Math.abs(fin - s) < V.aviso && matan(m, enTramo(t, fin, fuera), recto, y1) ? { a: enTramo(t, fin, 0), b: enTramo(t, fin, V.alero), alto: [y1, y1] } : null;
  if (!matan(m, enTramo(t, s, V.alero), t.normal, x.alto)) return punta;
  return { a: enTramo(t, de, V.alero), b: enTramo(t, a, V.alero), alto: [altoAlero(m, x.alero, de), altoAlero(m, x.alero, a)], ...(punta && { punta }) };
 }
 if (!edificioBajo(m, p, y)) return null;
 const piso = alturaPiso(m, p, y);
 let mejor: { a: Punto; b: Punto } | null = null, cerca = V.aviso;
 for (const e of edificiosAlrededor(m, p, V.aviso)) {
  if (Math.abs(m.terreno.base(e) + e.altura - piso) > V.apoyo) continue;
  for (let k = 0; k + 1 < e.planta.length; k++) {
   const a = e.planta[k], b = e.planta[k + 1];
   if (Math.min(a[0], b[0]) > p[0] + cerca || Math.max(a[0], b[0]) < p[0] - cerca || Math.min(a[1], b[1]) > p[1] + cerca || Math.max(a[1], b[1]) < p[1] - cerca) continue;
   const { u, n, l } = ladoDe(e, k), s0 = enLado(p, a, u, l);
   // Lo más cercano puede taparlo el edificio de al lado y asomar el borde un poco más allá.
   for (let s = s0 - Math.floor(V.aviso / CADA) * CADA; s <= s0 + V.aviso; s += CADA) {
    const q: Punto = [a[0] + u[0] * s, a[1] + u[1] * s], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (s < 0 || s > l || d >= cerca) continue;
    if (matan(m, q, n, piso)) { mejor = { a, b }; cerca = d; }
   }
  }
 }
 return mejor;
}

/** Lo ya sabido, por mundo y cuadro de medio metro: todo un patio se contesta de una vez, porque buscarle la salida cuesta. */
const sabidas = new WeakMap<Mundo, Map<number, boolean>>();
/** De lado a lado de una pared hay más de lo que mide un cuadro en diagonal: no mezcla un patio con la calle. */
const cuadro = (p: Punto) => clave(Math.round(p[0] / CUADRO), Math.round(p[1] / CUADRO));

/** ¿Se llega andando a una acera desde p, a pie de calle? De un patio cerrado, no; de un recinto con rejas, sí: se trepan. Sin tope de metros: un «no» vale para todo lo visitado. */
export function conSalida(m: Mundo, p: Punto): boolean {
 const g = pasosSalida(m, p), r = g.next();
 if (r.done) return r.value;
 if (aTrozos) throw new Falta(g);
 return acabar(g);
}
/** Todo de una vez. */
function acabar<T>(g: Generator<void, T>): T {
 let r = g.next();
 while (!r.done) r = g.next();
 return r.value;
}
/** Una salida que pide más de un trozo, a medio buscar. */
class Falta { g: Generator<void, boolean>; constructor(g: Generator<void, boolean>) { this.g = g; } }
let aTrozos = false;
/** Hace `f`; si dentro hay que buscar una salida larga, lo deja, la busca a trozos y repite `f`, que ya se la encuentra sabida. `f` tiene que poder repetirse. */
function* porPartes<T>(f: () => T): Generator<void, T> {
 for (;;) {
  let falta: Falta;
  aTrozos = true;
  try { return f(); } catch (x) { if (!(x instanceof Falta)) throw x; falta = x; } finally { aTrozos = false; }
  yield;
  yield* falta.g;
 }
}
/** Lo mismo, a trozos de unos milisegundos. */
function* pasosSalida(m: Mundo, p: Punto): Generator<void, boolean> {
 const de = sitioDePie(m, p); // pegado a una pared no se cabe: se empieza donde quedaría el cuerpo
 if (!libre(m, de) || Math.hypot(de[0] - p[0], de[1] - p[1]) > A_MANO) return false;
 let sabe = sabidas.get(m);
 if (!sabe) sabidas.set(m, sabe = new Map());
 const ya = sabe.get(cuadro(de)), vistos: Punto[] = [];
 if (ya !== undefined) return ya;
 // De un recinto ya se sabe por dónde queda la calle: se busca hacia allí.
 const calle = salidaDe(m, de), falta = (q: Punto) => (calle ? Math.hypot(q[0] - calle[0], q[1] - calle[1]) : 0);
 const g = buscarAndando(m, de, Infinity, q => { vistos.push(q); return sabe.get(cuadro(q)) ?? !puntosDeAcera(m, q, 0).next().done; }, falta, q => libre(m, q, false));
 let r = g.next();
 while (!r.done) { yield; r = g.next(); }
 for (const q of vistos) sabe.set(cuadro(q), !!r.value);
 return !!r.value;
}

/** Como moverCuerpo a la altura `y`, pero de un tejado o un alero no se pasa a un sitio sin salida: se anda a lo largo del borde. */
export function moverEnAlto(m: Mundo, desde: Punto, delta: Punto, y: number): Punto {
 const p = moverCuerpo(m, desde, delta, y), x = aleroBajo(m, desde, y), e = x ? null : edificioBajo(m, desde, y);
 if ((!x && !e) || enTejado(m, p, y) || conSalida(m, p)) return p;
 let u: Punto = [0, 0], cerca = Infinity;
 if (x) { const { a, b, largo } = x.alero.tramo; u = [(b[0] - a[0]) / largo, (b[1] - a[1]) / largo]; }
 else if (e) for (let k = 0; k + 1 < e.planta.length; k++) {
  const l = ladoDe(e, k), s = enLado(p, l.a, l.u, l.l), d = Math.hypot(l.a[0] + l.u[0] * s - p[0], l.a[1] + l.u[1] * s - p[1]);
  if (d < cerca) { u = l.u; cerca = d; }
 }
 const largo = delta[0] * u[0] + delta[1] * u[1], q = moverCuerpo(m, desde, [u[0] * largo, u[1] * largo], y);
 return enTejado(m, q, y) ? q : [desde[0], desde[1]];
}

/** Lo que le hace una caída de tantos metros: nada, dejarlo cojo o matarlo. */
export const alCaer = (metros: number): 'cojo' | 'muerto' | null => (mortal(metros) ? 'muerto' : metros >= V.cojea ? 'cojo' : null);

/** Lo de `alCaer` para quien acaba de aterrizar. Solo cuentan los vuelos que empiezan en lo alto: saltando en la calle, cuesta abajo, también se cae un trecho. */
export const porCaida = (j: { caida?: number; deAlto?: boolean }): 'cojo' | 'muerto' | null => (j.caida === undefined || !j.deAlto ? null : alCaer(j.caida));

/** Por encima de la calle, donde no hay coches, gente, rejas ni bicis: en un tejado, o cayendo de él hasta que toca el suelo. */
export const enLoAlto = (m: Mundo, j: { p: Punto; y: number; cima?: number }): boolean => sobreLaCalle(m, j.p, j.cima ?? j.y);

/** Cayendo de lo alto y, si nada cambia, a matarse: ya no lo salva que lo cojan. */
export const caidaMortalEnCurso = (m: Mundo, j: { p: Punto; y: number; cima?: number; deAlto?: boolean; estado: Jugador['estado'] }): boolean =>
 j.estado === 'aire' && !!j.deAlto && !m.techo && mortal(metrosCaidos(Math.max(j.cima ?? j.y, j.y), alturaPiso(m, j.p, j.y)));

/** En el aire por encima de la calle: hasta tocar suelo no se empieza a pintar, a pegar ni a subir a la vista aérea, que librarían de la caída. Un salto en la calle no cuenta. */
export const enPlenaCaida = (m: Mundo, j: { p: Punto; y: number; cima?: number; estado: Jugador['estado'] }): boolean => j.estado === 'aire' && enLoAlto(m, j);

/** Adónde se manda a la patrulla si te han visto en `p`: ahí, a esa altura; o a la salida del recinto, que está en la calle. */
export function dondeLlamar(m: Mundo, p: Punto, y?: number): { p: Punto; y?: number } {
 const s = salidaDe(m, p);
 return s ? { p: s, y: alturaSuelo(m, s) } : { p, y };
}

/** Con qué choca el cuerpo de quien se ha caído de un tejado, con los pies ahora a la altura `y()`: también con los tejados a los que llega. */
export const dondeCaerEnAlto = (m: Mundo, y: () => number): Alrededor => ({
 suelo: (x, z) => alturaPiso(m, [x, z], y()),
 apartar: (antes, p, radio) => apartar(m, antes, p, radio, y()),
});

/** La altura del borde a–b para unos pies en `y`: la del tejado que llega más arriba a uno u otro lado, que no tape la línea. */
export function alturaBorde(m: Mundo, { a, b }: { a: Punto; b: Punto }, y: number): number {
 const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, n: Punto = [((b[1] - a[1]) / l) * 0.05, ((a[0] - b[0]) / l) * 0.05];
 return Math.max(alturaPiso(m, [x + n[0], z + n[1]], y), alturaPiso(m, [x - n[0], z - n[1]], y));
}

// ---------- bordes que se trepan y aleros ----------

/** Trepando un borde; `sube`: los metros que hay hasta el tejado de arriba. */
export type Escalada = Trepada & { sube: number };

/** De `a` a `b`, ¿todo lo que se pisa está entre esas dos alturas? Ni un hueco ni algo más alto en medio. */
export function seguido(m: Mundo, a: Punto, b: Punto, min: number, max: number): boolean {
 const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1));
 for (let k = 0; k <= n; k++) { const h = alturaPiso(m, [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], Infinity); if (h < min - V.apoyo || h > max + V.apoyo) return false; }
 return true;
}
/** Estando en un tejado o en un alero, el tejado pegado que se tiene de frente y a mano, si es más alto que un escalón y no más que `vertical.borde`; el más cercano. */
export function bordeDelante(m: Mundo, p: Punto, y: number, rumbo: number): Escalada | null {
 if (!enTejado(m, p, y)) return null;
 const piso = alturaPiso(m, p, y);
 let mejor: Escalada | null = null, cerca = AJUSTES.sigilo.alcance;
 for (const e of edificiosAlrededor(m, p, cerca)) {
  const alto = m.terreno.base(e) + e.altura, sube = metrosCaidos(alto, piso);
  if (sube <= V.apoyo || sube > V.borde) continue;
  for (let i = 0; i + 1 < e.planta.length; i++) {
   const { a, u, n, l } = ladoDe(e, i), s = enLado(p, a, u, l), en = (k: number, fuera: number): Punto => [a[0] + u[0] * k + n[0] * fuera, a[1] + u[1] * k + n[1] * fuera];
   const pared = en(s, 0), d = Math.hypot(pared[0] - p[0], pared[1] - p[1]), fuera = (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1];
   if (d > cerca || fuera <= 0 || -(Math.sin(rumbo) * n[0] + Math.cos(rumbo) * n[1]) < DE_FRENTE) continue;
   const cabe = (q: Punto, h: number) => libre(m, q, true, h) && Math.abs(alturaPiso(m, q, h) - h) <= V.apoyo;
   const sale = (k: number): Escalada | null => {
    const hasta = en(k, -PEGADO);
    if (k < 0 || k > l || !cabe(hasta, alto) || alturaPiso(m, hasta, alto) !== alto) return null;
    // Pegado a la pared; en un alero no hay tanto sitio, y a veces solo se puede desde donde se está.
    const de = [en(k, PEGADO), en(k, fuera), p].find(q => cabe(q, piso) && seguido(m, p, q, piso, piso) && seguido(m, q, hasta, piso, alto));
    return de ? { desde: [p[0], p[1]], de: [de[0], de[1]], a: hasta, rumbo: Math.atan2(-n[0], -n[1]), t: 0, sube } : null;
   };
   for (const x of LADOS) { const r = sale(s + x); if (r) { mejor = r; cerca = d; break; } }
  }
 }
 return mejor;
}

/** Avanza `dt` y dice dónde están los pies: como en una reja, pero al otro lado se queda arriba. */
export function pasoBorde(m: Mundo, x: Escalada, dt: number): { p: Punto; y: number; acaba: boolean } {
 x.t += dt;
 const k = avance(x), arriba = alturaPiso(m, x.a, Infinity);
 if (k >= 1 - 1e-9) return { p: x.a, y: arriba, acaba: true };
 const va = (a: Punto, b: Punto, t: number): Punto => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
 return { p: va(va(x.desde, x.de, suave(k / 0.14)), x.a, suave((k - 0.46) / 0.26)), y: arriba - x.sube * (1 - suave((k - 0.1) / 0.42)), acaba: false };
}

/** Los aleros de los ajustes cuyo tramo esté entre los que se dan, alargados por las dos puntas para que lleguen a los tejados de al lado. */
export function ponerAleros(m: Mundo, tramos: readonly Tramo[], lista = V.aleros): void {
 m.aleros = lista.flatMap(({ edificio, tramo, s0, s1, y }) => { const t = tramos.find(x => x.edificio === edificio && x.indice === tramo); return t ? { tramo: t, s0: s0 - V.alero, s1: s1 + V.alero, y } : []; });
}
/** Los tejados a los que da un alero por sus puntas. */
const enPuntas = (m: Mundo, x: Alero): Edificio[] => [x.s0, x.s1].flatMap(s => { const e = edificioBajo(m, enTramo(x.tramo, s, -PEGADO), altoAlero(m, x, s) + V.borde - V.apoyo); return e ?? []; });

// ---------- pintar por niveles ----------

/** En cuántos niveles, uno por planta desde el de la calle, cabe entera bajo el tejado la zona de pintar más pequeña, a `s` metros del principio del tramo. */
export const nivelesDe = (t: Tramo, s: number): number =>
 Math.max(0, Math.floor((altoDePared(t, s) - AJUSTES.zona.abajo - AJUSTES.zona.alto) / V.planta + 1e-9) + 1);

// ---------- rapel ----------

/**
 * Colgado de una cuerda a `s` metros del principio del tramo. `arriba`: donde se vuelve a estar en el tejado. `y`: los pies.
 * `nivel`: el último en que se ha parado, contado como los de la zona de pintar; `nivelesDe(tramo, s)` es ya el tejado. `va`: al que se mueve.
 */
export type Rapel = { tramo: Tramo; s: number; arriba: Punto; nivel: number; y: number; va: number | null };

const BORDE_S = 0.5;         // s de donde se está en el tejado a la cuerda, y otro tanto al volver

/** El punto del suelo bajo la cuerda. */
const bajo = (t: Tramo, s: number): Punto => enTramo(t, s, FUERA);
/** La altura de los pies en el nivel `k`: una planta por nivel desde el pie de la pared, y arriba del todo, el tejado. */
export const altoNivel = (t: Tramo, s: number, k: number): number => pieDe(t, s) + (k < nivelesDe(t, s) ? k * V.planta : altoDePared(t, s));

/**
 * El borde al que anclarse: estando en un tejado y asomado a él, el más cercano a mano sobre una fachada con sitio para algún nivel,
 * sin escalera ni alero en la cuerda, y con suelo libre al pie desde el que se llegue a la calle.
 */
export function anclajeAMano(m: Mundo, p: Punto, y: number, rumbo: number): { tramo: Tramo; s: number } | null {
 if (m.techo || aleroBajo(m, p, y) || !edificioBajo(m, p, y)) return null;
 const piso = alturaPiso(m, p, y);
 if (Math.abs(y - piso) > V.apoyo) return null;
 let mejor: { tramo: Tramo; s: number } | null = null, cerca = AJUSTES.sigilo.alcance;
 for (const e of edificiosAlrededor(m, p, cerca)) {
  if (Math.abs(m.terreno.base(e) + e.altura - piso) > V.apoyo) continue;
  for (const t of susTramos(e, m.terreno)) {
   const { a, b, largo, normal: n } = t, x = p[0] - a[0], z = p[1] - a[1];
   if (largo < AJUSTES.zona.ancho + 2 * MARGEN || x * n[0] + z * n[1] > JUSTO || Math.sin(rumbo) * n[0] + Math.cos(rumbo) * n[1] < DE_FRENTE) continue;
   // La cuerda, apartada de las esquinas: al pie tiene que caber el cuerpo.
   const s = Math.max(FUERA, Math.min(largo - FUERA, (x * (b[0] - a[0]) + z * (b[1] - a[1])) / largo)), borde = enTramo(t, s, 0);
   const d = Math.hypot(borde[0] - p[0], borde[1] - p[1]);
   if (d > cerca || !nivelesDe(t, s)) continue;
   if (franjasDe(m, t).some(([a, b]) => s > a && s < b)) continue;
   const pie = bajo(t, s), arriba = enTramo(t, s, -PIE_ESCALERA);
   // Un alero en la cuerda o que roce el cuerpo (sale menos que él: se mira junto a la pared).
   if ([-CUERPO, 0, CUERPO].some(d => aleroBajo(m, enTramo(t, s + d, V.alero / 2), Infinity))) continue;
   if (!libre(m, arriba, true, piso) || !seguido(m, p, arriba, piso, piso)) continue;
   if (!libre(m, pie) || recintoEn(m, pie) !== null || estorbo(m, pie, HOLGADO) || !conSalida(m, pie)) continue;
   mejor = { tramo: t, s }; cerca = d;
  }
 }
 return mejor;
}

/** Recién anclado, en el nivel más alto en el que se pinta. */
export function colgar(m: Mundo, { tramo, s }: { tramo: Tramo; s: number }): Rapel {
 const nivel = nivelesDe(tramo, s) - 1;
 return { tramo, s, arriba: enTramo(tramo, s, -PIE_ESCALERA), nivel, y: altoNivel(tramo, s, nivel), va: null };
}

/** Avanza `dt`. Quieto en un nivel, `orden` (1 sube, −1 baja) elige el siguiente; en marcha no se mira hasta llegar. */
export function pasoRapel(r: Rapel, orden: -1 | 0 | 1, dt: number): Rapel {
 const va = r.va ?? Math.max(0, Math.min(nivelesDe(r.tramo, r.s), r.nivel + orden));
 if (va === r.nivel && r.va === null) return r;
 const meta = altoNivel(r.tramo, r.s, va), anda = V.rapel * dt;
 if (Math.abs(meta - r.y) <= anda + 1e-9) return { ...r, nivel: va, y: meta, va: null };
 return { ...r, y: r.y + Math.sign(meta - r.y) * anda, va };
}

/** Las rayas de los niveles de una cuerda, a la altura de los pies en cada uno; la de abajo, algo separada del suelo, que ahí la cruzaría la línea del pie de la fachada. `actual`: la del último en que se ha parado. */
export type MarcaNivel = { nivel: number; y: number; actual: boolean };
export const marcasNivel = ({ tramo, s, nivel }: Rapel): MarcaNivel[] =>
 Array.from({ length: nivelesDe(tramo, s) }, (_, k) => ({ nivel: k, y: altoNivel(tramo, s, k) + (k ? 0 : V.marcas.pie), actual: k === nivel }));
/** De qué `s` a qué `s` van, desde la cuerda hacia fuera: a la derecha según se mira la pared o, si ahí se acaba la fachada o hay una escalera, a la izquierda. */
export function ladoMarcas(m: Mundo, { tramo: t, s }: { tramo: Tramo; s: number }): [number, number] {
 const { aparte, largo, mas } = V.marcas, derecha = Math.sign((t.b[0] - t.a[0]) * t.normal[1] - (t.b[1] - t.a[1]) * t.normal[0]) || 1, franjas = franjasDe(m, t);
 // Con sitio para la más larga.
 const fin = (l: number) => s + l * (aparte + largo + mas), cabe = (l: number) => fin(l) >= 0 && fin(l) <= t.largo;
 const pisa = (l: number) => franjas.some(([a, b]) => Math.min(s, fin(l)) < b && Math.max(s, fin(l)) > a);
 const libres = [derecha, -derecha].filter(cabe), l = libres.find(x => !pisa(x)) ?? libres[0] ?? derecha;
 return [s + l * aparte, s + l * (aparte + largo)];
}

/** Arriba del todo y parado: ya en el tejado. */
const enCima = (r: Rapel) => r.va === null && r.nivel >= nivelesDe(r.tramo, r.s);
/** Dónde está el cuerpo. */
export const pieRapel = (r: Rapel): { p: Punto; y: number } => ({ p: enCima(r) ? r.arriba : bajo(r.tramo, r.s), y: r.y });

/**
 * Suelta la cuerda: dónde queda el cuerpo y los metros que va a caer. La caída se cuenta desde el pie de la pared, como los niveles,
 * e `y` es el suelo de debajo más la caída: así el vuelo mide lo mismo también en cuesta. Si `caida` > 0 se entra en el aire desde
 * lo alto: quien llame tiene que fijar `deAlto` (fisica.ts).
 */
export function soltar(m: Mundo, r: Rapel): { p: Punto; y: number; caida: number } {
 if (enCima(r)) return { p: r.arriba, y: r.y, caida: 0 };
 const p = bajo(r.tramo, r.s), metros = metrosCaidos(r.y, pieDe(r.tramo, r.s)), caida = metros > V.apoyo ? metros : 0;
 return { p, y: alturaSuelo(m, p) + caida, caida };
}

/** El que se descuelga: la cuerda, dónde estaba en el tejado y cuánto lleva pasado el borde, de 0 (en el tejado) a 1 (en la cuerda). */
export type Colgado = { r: Rapel; de: Punto; borde: number };
/** Echa la cuerda: de donde está al nivel más alto. */
export function engancharse(m: Mundo, a: { tramo: Tramo; s: number }, p: Punto): Colgado {
 const r = colgar(m, a), n = r.nivel + 1;
 return { r: { ...r, nivel: n, y: altoNivel(a.tramo, a.s, n), va: n - 1 }, de: [p[0], p[1]], borde: 0 };
}
/** Avanza `dt`: primero pasa el borde y luego va por niveles. `acaba`: vuelve a estar de pie en el tejado. */
export function pasoColgado(x: Colgado, orden: -1 | 0 | 1, dt: number): { x: Colgado; acaba: boolean } {
 if (enCima(x.r)) { const borde = Math.max(0, x.borde - dt / BORDE_S); return { x: { ...x, borde }, acaba: borde <= 0 }; }
 if (x.borde < 1) return { x: { ...x, borde: Math.min(1, x.borde + dt / BORDE_S) }, acaba: false };
 return { x: { ...x, r: pasoRapel(x.r, orden, dt) }, acaba: false };
}
export function cuerpoColgado({ r, de, borde }: Colgado): { p: Punto; y: number } {
 const a = bajo(r.tramo, r.s), k = suave(borde), q = enCima(r) ? r.arriba : de;
 return { p: k >= 1 ? a : [q[0] + (a[0] - q[0]) * k, q[1] + (a[1] - q[1]) * k], y: r.y };
}
/** Los metros de la acera a los pies; al pasar el borde, ya los del nivel más alto. */
export const altoDeColgado = ({ r: { tramo: t, s, y } }: Colgado): number => Math.min(y, altoNivel(t, s, nivelesDe(t, s) - 1)) - pieDe(t, s);
/** Quieto en un nivel, que es donde se pinta. */
export const paradoEnNivel = ({ r, borde }: Colgado): boolean => borde >= 1 && r.va === null && !enCima(r);
/** Lo que hace la tecla de trepar: en el nivel de la calle, soltarse; en el más alto, subir al tejado; en los demás, nada. */
export const teclaCuerda = (x: Colgado): 'suelta' | 'sube' | null => (!paradoEnNivel(x) ? null : x.r.nivel === 0 ? 'suelta' : x.r.nivel === nivelesDe(x.r.tramo, x.r.s) - 1 ? 'sube' : null);
/** Hacia dónde manda ir: adelante es arriba, mire a donde mire la cámara. */
export function ordenCuerda(dir: Punto, rumbo: number): -1 | 0 | 1 { const v = dir[0] * Math.sin(rumbo) + dir[1] * Math.cos(rumbo); return v > 0.5 ? 1 : v < -0.5 ? -1 : 0; }
/** Dónde lo cogen y dónde queda si lo cogen: de lo alto lo suben al tejado, junto al anclaje; con los pies a mano desde la calle, en ella; `ata`, el tejado, desde donde entonces también lo cogen. */
export function dondeLoCogen(m: Mundo, { r }: Colgado): { p: Punto; y: number; arriba: boolean; ata: { p: Punto; y: number } } {
 const arriba = r.y - pieDe(r.tramo, r.s) >= V.alcanceAlto, p = arriba ? r.arriba : bajo(r.tramo, r.s);
 const ata = { p: r.arriba, y: alturaPiso(m, r.arriba, Infinity) };
 return { p, y: arriba ? ata.y : alturaSuelo(m, p), arriba, ata };
}

/** Por qué no se puede pegar o, con `pintar`, pintar: entre dos niveles, trepando, cayendo, con alguien detrás o en la vía. Colgado y quieto en un nivel se pinta. */
export function queImpide(e: { trepando: string | null; colgado: unknown; enPlenaCaida: boolean; perseguido: boolean; enVia: boolean }, pintar: boolean): 'niveles' | 'trepa' | 'aire' | 'sigue' | 'via' | null {
 if (e.trepando && !(pintar && e.colgado)) return pintar && e.trepando === 'cuerda' ? 'niveles' : 'trepa';
 return e.enPlenaCaida ? 'aire' : e.perseguido ? 'sigue' : e.enVia ? 'via' : null;
}

// ---------- seguir donde se dejó ----------

/** Lo que se guarda de quien está en alto: en una escalera, su pie; colgado, el tejado junto al anclaje; trepando a otro tejado, de donde viene; cayendo, lo que tiene debajo. Sin `y`, en la calle. */
export function dondeGuardar(m: Mundo, j: { p: Punto; y: number; estado: Jugador['estado'] }, x: { subida?: Subida | null; colgado?: Colgado | null; escalada?: Escalada | null } = {}): { p: Punto; y?: number } {
 if (x.subida) { const { pie, yPie } = x.subida.e; return enTejado(m, pie, yPie) ? { p: pie, y: yPie } : { p: pie }; } // el pie de una de mano está en un tejado
 if (x.colgado) { const p = x.colgado.r.arriba; return { p, y: alturaPiso(m, p, Infinity) }; }
 const p = x.escalada ? x.escalada.desde : j.p, y = alturaPiso(m, p, j.y + (x.escalada ? V.apoyo : 0));
 if (sobreLaCalle(m, p, y)) return { p: sitioDePie(m, p, y), y };
 return { p: sobreLaCalle(m, p, j.y) ? sitioDePie(m, p) : p };
}
/** La altura a la que se sigue: la guardada, si ahí sigue habiendo dónde estar de pie; undefined, a pie de calle. */
export function dondeSeguir(m: Mundo, p: Punto, y?: number): number | undefined {
 if (y === undefined || m.techo) return undefined;
 const piso = alturaPiso(m, p, y);
 return Math.abs(piso - y) < V.apoyo && sobreLaCalle(m, p, piso) && libre(m, p, true, piso) ? piso : undefined;
}
// ---------- que nadie se quede encerrado ----------

const CERCANA = 40, LEJOS = 1000; // m a los que se busca una acera: a palmos, y hasta más allá del barrio entero

/** A pie de calle, donde se deja a quien estaba en p: donde se quepa y con salida, lo más cerca que se pueda; si no hay, junto a `cruce`. */
export const sitioConSalida = (m: Mundo, p: Punto, cruce: Punto): Punto => acabar(pasosSitio(m, p, cruce));
function* pasosSitio(m: Mundo, p: Punto, cruce: Punto): Generator<void, Punto> {
 const q = sitioDePie(m, p);
 if (libre(m, q) && (yield* pasosSalida(m, q))) return q;
 // Cerca, a palmos y cualquier sitio que no sea la calzada: puntosDeAcera pide una calle con nombre al lado y mira pocas direcciones.
 for (let r = CUADRO; r <= CERCANA; r += CUADRO) for (let k = 0, n = Math.ceil((2 * Math.PI * r) / CUADRO); k < n; k++) {
  const a: Punto = [p[0] + Math.sin((k / n) * 2 * Math.PI) * r, p[1] + Math.cos((k / n) * 2 * Math.PI) * r];
  if (libre(m, a) && !sobreCalzada(m, a) && recintoEn(m, a) === null && !estorbo(m, a, HOLGADO) && (yield* pasosSalida(m, a))) return a;
  if (!(k % 16)) yield;
 }
 for (const a of puntosDeAcera(m, p, LEJOS)) { if (yield* pasosSalida(m, a)) return a; yield; }
 return sitioDePie(m, cruce);
}

/** Lo ya sabido de los tejados sin escalera, por cuadro y altura. */
const arribaSabidas = new WeakMap<Mundo, Map<string, boolean>>();
const VUELTA = Array.from({ length: 16 }, (_, k): Punto => [Math.sin((k * Math.PI) / 8), Math.cos((k * Math.PI) / 8)]);
/** Dónde cae vivo quien se tira a la carrera desde p hacia `u`, saltando o no; null si choca, si no llega a caer o si se mata. */
function vuelo(m: Mundo, p: Punto, y: number, u: Punto, salta: boolean): { p: Punto; y: number } | null {
 const vy = salta ? DESPEGUE : 0, cima = y + (salta ? ALTURA_SALTO : 0);
 for (let d = CADA, antes = y; ; d += CADA) {
  const q: Punto = [p[0] + u[0] * d, p[1] + u[1] * d], t = d / CORRER, h = y + vy * t - (GRAVEDAD * t * t) / 2, piso = alturaPiso(m, q, Math.max(h, antes));
  if (mortal(metrosCaidos(cima, Math.max(h, piso))) || !libre(m, q, true, Math.max(h, piso))) return null;
  if (h <= piso) return y - piso > V.apoyo || salta ? { p: q, y: piso } : null;
  antes = h;
 }
}
/**
 * ¿Se baja vivo del tejado o del alero en el que están esos pies? Por una escalera, por la cuerda o dejándose caer, ahí o en otro al que se llegue andando, trepando o cayendo. A trozos: la primera vez puede costar segundos.
 * `soloCuerda`: si se llega andando y trepando, sin caer, a un borde del que colgarse; las escaleras no cuentan.
 */
export function* pasosArriba(m: Mundo, p: Punto, y: number, soloCuerda = false): Generator<void, boolean> {
 const porEscalera = (q: Punto, h: number) => !soloCuerda && escalerasA(m, q, h).length > 0;
 if (porEscalera(p, y)) return true;
 // Lo de la cuerda no se guarda: se mira una vez por persecución.
 let sabe = soloCuerda ? new Map<string, boolean>() : arribaSabidas.get(m);
 if (!sabe) arribaSabidas.set(m, sabe = new Map());
 const llave = (q: Punto, h: number) => `${Math.round(q[0] / CUADRO)},${Math.round(q[1] / CUADRO)},${Math.round(h)}`;
 const ya = sabe.get(llave(p, y));
 if (ya !== undefined) return ya;
 const vistos = new Map([[llave(p, y), { p, y }]]), va = (q: Punto, h: number) => { const k = llave(q, h); if (!vistos.has(k)) vistos.set(k, { p: q, y: h }); };
 // La cuerda se ata en un borde: lo primero, hasta donde se llega en línea recta. Casi siempre basta, y no hay que mirar el tejado entero.
 if (soloCuerda) for (const u of VUELTA) {
  let q = p;
  for (let d = CUADRO; ; d += CUADRO) { const o: Punto = [p[0] + u[0] * d, p[1] + u[1] * d]; if (!libre(m, o, true, y) || Math.abs(alturaPiso(m, o, y) - y) > V.apoyo) break; q = o; }
  va(q, y);
  yield;
 }
 let sale = false;
 for (const x of vistos.values()) {
  if (sabe.get(llave(x.p, x.y)) || porEscalera(x.p, x.y)) { sale = true; break; }
  // Por una escalera de mano, al tejado de arriba o al de abajo.
  if (!soloCuerda) for (const e of m.manos ?? []) for (const [de, yDe, a, yA] of [[e.pie, e.yPie, e.arriba, e.yArriba], [e.arriba, e.yArriba, e.pie, e.yPie]] as const)
   if (Math.abs(yDe - x.y) <= V.apoyo && Math.hypot(de[0] - x.p[0], de[1] - x.p[1]) <= AJUSTES.sigilo.alcance) va(a, yA);
  // Por un alero, a lo largo: es más estrecho que un paso.
  const t = aleroBajo(m, x.p, x.y)?.alero.tramo, largo: Punto[] = t ? [1, -1].map(k => [((t.b[0] - t.a[0]) / t.largo) * k, ((t.b[1] - t.a[1]) / t.largo) * k]) : [];
  const hacia = (u: Punto): boolean => {
   const en = (d: number): Punto => [x.p[0] + u[0] * d, x.p[1] + u[1] * d], cabe = (q: Punto, h: number) => libre(m, q, true, h);
   const q = en(CUADRO), h = alturaPiso(m, q, x.y);
   if (Math.abs(h - x.y) <= V.apoyo && cabe(q, h)) { va(q, h); return false; }
   // Donde se pasa justo, el cuerpo resbala por la pared.
   for (const d of [CUADRO, 2]) { const r = moverEnAlto(m, x.p, [u[0] * d, u[1] * d], x.y), hr = alturaPiso(m, r, x.y); if (Math.abs(hr - x.y) <= V.apoyo) va(r, hr); }
   const rumbo = Math.atan2(u[0], u[1]), b = bordeDelante(m, x.p, x.y, rumbo);
   if (b) va(b.a, alturaPiso(m, b.a, Infinity));
   if (anclajeAMano(m, x.p, x.y, rumbo)) return true;
   if (soloCuerda) return false;
   // Cayendo, donde quepa el cuerpo al otro lado del borde.
   for (const d of [CUADRO, 2 * CUADRO, 3 * CUADRO]) {
    const o = en(d), alto = alturaPiso(m, o, x.y);
    if (alturaPiso(m, o, Infinity) > x.y + V.apoyo) break;
    if (alto >= x.y - V.apoyo || mortal(metrosCaidos(x.y, alto)) || !cabe(o, alto)) continue;
    if (enTejado(m, o, alto)) va(o, alto); else if (conSalida(m, o)) return true;
    break;
   }
   // Y a la carrera, que llega más lejos. Por un alero no se corre ni se salta.
   if (!t) for (const salta of [false, true]) {
    const c = vuelo(m, x.p, x.y, u, salta);
    if (c && enTejado(m, c.p, c.y)) va(c.p, c.y); else if (c && conSalida(m, c.p)) return true;
   }
   return false;
  };
  for (const u of [...VUELTA, ...largo]) { if (sale = yield* porPartes(() => hacia(u))) break; yield; }
  if (sale) break;
 }
 // Un «no» vale para todo lo visto; un «sí», solo para donde se empezó: de lo que cayó más abajo no se vuelve.
 if (sale) sabe.set(llave(p, y), true); else for (const k of vistos.keys()) sabe.set(k, false);
 return sale;
}

const RENDIJA = 6;           // m a los que se busca la boca de una rendija
/** conSalida va por cuadros y no ve las rendijas por las que el cuerpo pasa resbalando: ¿se llega desde p, moviéndose de verdad, a un sitio con salida? */
function* seEscurre(m: Mundo, p: Punto): Generator<void, boolean> {
 const vistos = new Map([['0,0', p]]);
 for (const a of vistos.values()) for (const u of VUELTA) {
  const q = moverCuerpo(m, a, [u[0] * CUADRO, u[1] * CUADRO]), dx = q[0] - p[0], dz = q[1] - p[1], k = `${Math.round(dx / CADA)},${Math.round(dz / CADA)}`;
  if (vistos.has(k) || Math.hypot(dx, dz) > RENDIJA) continue;
  if (libre(m, q) && (yield* pasosSalida(m, q))) return true;
  vistos.set(k, q);
  yield;
 }
 return false;
}

const ENCAJA = 0.15;         // m que puede morder una pared el cuerpo de quien se arrima a ella: al primer paso se aparta
/** Si quien está de pie en p, con los pies a la altura `y`, no cabe ahí o no tiene por dónde salir, dónde ponerlo; null si está bien. En el metro no se mira. */
export const desatascar = (m: Mundo, p: Punto, y: number, cruce: Punto): Sitio | null => acabar(pasosDesatascar(m, p, y, cruce));
export type Sitio = { p: Punto; y: number };
/** Lo mismo, a trozos cortos: en un tejado sin escalera la búsqueda entera congelaría el juego. */
export function* pasosDesatascar(m: Mundo, p: Punto, y: number, cruce: Punto): Generator<void, Sitio | null> {
 if (m.techo) return null;
 const arriba = enTejado(m, p, y), pies = arriba ? y : undefined, cabe = (q: Punto) => libre(m, q, true, pies);
 let q = p;
 if (!cabe(p)) q = sitioDePie(m, p, pies);
 if (cabe(q) && (arriba ? enTejado(m, q, y) && (yield* pasosArriba(m, q, y)) : (yield* pasosSalida(m, q)) || (yield* seEscurre(m, q)))) return Math.hypot(q[0] - p[0], q[1] - p[1]) <= ENCAJA ? null : { p: q, y: arriba ? alturaPiso(m, q, y) : alturaSuelo(m, q) };
 const a = yield* pasosSitio(m, p, cruce);
 return { p: a, y: alturaSuelo(m, a) };
}

// ---------- escaleras de incendios ----------

/** `zigzag`: de incendios, con un rellano por planta y tramos que van y vuelven. `vertical`: de gato, recta y pegada a la pared. */
export type TipoEscalera = keyof typeof V.anchoEscalera;
/** `s`: a cuántos metros del principio del tramo está su centro. `pie` y `arriba`: dónde se está antes de subir y de bajar. `rumbo`: de cara a la pared. `cortada`: la tiene la policía del helicóptero y al jugador no se le ofrece. */
export type Escalera = { tipo: TipoEscalera; tramo: Tramo; s: number; pie: Punto; arriba: Punto; yPie: number; yArriba: number; rumbo: number; cortada?: boolean };
/** Subiendo o bajando por ella; `t`: los segundos que lleva. */
export type Subida = { e: Escalera; sube: boolean; t: number };

/** m de la pared al pie y, hacia dentro, a donde se está arriba. */
export const PIE_ESCALERA = 0.6;
/**
 * Por dónde va el cuerpo, en metros. En la vertical, `recta`: a cuánto de la pared. En zigzag, `lado`: cuánto se aparta del centro en las puntas de
 * cada tramo de peldaños; `carriles`: a cuánto de la pared, uno para los que suben hacia un lado y otro para los que vuelven, que así no se pisan.
 */
export const EN_ESCALERA = { recta: 0.42, lado: 0.95, carriles: [0.27, 0.75] };
const ENTRAR_S = 0.5;        // s de la acera al primer peldaño, y otro tanto del último al tejado

/** A `s` metros del principio del tramo y a `fuera` de la pared (negativo, hacia dentro). */
export const enTramo = (t: Tramo, s: number, fuera: number): Punto =>
 [t.a[0] + ((t.b[0] - t.a[0]) / t.largo) * s + t.normal[0] * fuera, t.a[1] + ((t.b[1] - t.a[1]) / t.largo) * s + t.normal[1] * fuera];

/** La del tramo `t` a `s` metros de su principio; null si su edificio no está en este mundo. */
export function crearEscalera(m: Mundo, t: Tramo, s: number, tipo: TipoEscalera = 'zigzag'): Escalera | null {
 const e = edificiosCerca(m, t.a).find(x => x.id === t.edificio);
 if (!e) return null;
 const pie = enTramo(t, s, PIE_ESCALERA), arriba = enTramo(t, s, -PIE_ESCALERA);
 return { tipo, tramo: t, s, pie, arriba, yPie: alturaSuelo(m, pie), yArriba: m.terreno.base(e) + e.altura, rumbo: Math.atan2(-t.normal[0], -t.normal[1]) };
}

/** Las de los ajustes cuyo tramo esté entre los que se dan. */
export function ponerEscaleras(m: Mundo, tramos: readonly Tramo[]): void {
 m.escaleras = V.escaleras.flatMap(({ edificio, tramo, s, tipo }) => { const t = tramos.find(x => x.edificio === edificio && x.indice === tramo); return (t && crearEscalera(m, t, s, tipo)) ?? []; });
}

/**
 * Las escaleras de mano de la lista (huecos.ts) que tienen sitio en este mundo: apoyadas en el tejado de abajo y contra la pared del edificio de al lado, hasta su tejado.
 * No van con las de incendios: la policía no las usa ni las espera abajo, y el helicóptero no las corta. `edificios`: los del barrio, con sus tapas.
 */
export function ponerManos(m: Mundo, manos: readonly Mano[], edificios: readonly Edificio[]): void {
 m.manos = manos.flatMap(x => {
  const e = edificios.find(q => q.id === x.edificio), t = e && lados(e, m.terreno).find(q => q.indice === x.tramo);
  if (!e || !t) return [];
  const pie = enTramo(t, x.s, PIE_ESCALERA), arriba = enTramo(t, x.s, -PIE_ESCALERA), yArriba = m.terreno.base(e) + e.altura, yPie = alturaPiso(m, pie, yArriba - V.apoyo);
  // Tiene que salir de un tejado y subir: desde la calle se sube por las de incendios.
  return enTejado(m, pie, yPie) && yArriba - yPie > V.apoyo && libre(m, pie, true, yPie) ? [{ tipo: 'vertical' as const, tramo: t, s: x.s, pie, arriba, yPie, yArriba, rumbo: Math.atan2(-t.normal[0], -t.normal[1]) }] : [];
 });
}

/** La escalera que se tiene de frente y a mano: desde el pie se sube, y desde arriba, mirando hacia fuera, se baja. */
export function escaleraAMano(m: Mundo, p: Punto, y: number, rumbo: number): { e: Escalera; sube: boolean } | null {
 for (const e of [...(m.escaleras ?? []), ...(m.manos ?? [])]) if (!e.cortada) for (const sube of [true, false]) {
  const q = sube ? e.pie : e.arriba, mira = Math.cos(rumbo - e.rumbo) * (sube ? 1 : -1);
  if (Math.hypot(q[0] - p[0], q[1] - p[1]) > AJUSTES.sigilo.alcance || Math.abs(y - (sube ? e.yPie : e.yArriba)) > V.apoyo || mira < DE_FRENTE) continue;
  if (!sube || !cruzaValla(m, p, q)) return { e, sube };
 }
 return null;
}

/** Media vuelta a media escalera, sin moverse del sitio. */
export function darMediaVuelta(x: Subida): void { x.t = (x.e.yArriba - x.e.yPie) / V.sube - x.t; x.sube = !x.sube; }

/** La escalera en la que están esos pies, ni en el pie ni ya en el tejado. */
export function enEscalera(m: Mundo, p: Punto, y: number): Escalera | null {
 for (const e of m.escaleras ?? []) {
  const sale = e.tipo === 'zigzag' ? V.rellano.fondo : PIE_ESCALERA, { a, b, largo, normal: n } = e.tramo, x = p[0] - a[0], z = p[1] - a[1], fuera = x * n[0] + z * n[1];
  if (y > e.yPie + V.apoyo && y < e.yArriba - 1e-6 && fuera > -PIE_ESCALERA && fuera < sale + V.apoyo && Math.abs((x * (b[0] - a[0]) + z * (b[1] - a[1])) / largo - e.s) < V.anchoEscalera[e.tipo] / 2) return e;
 }
 return null;
}

const islas = new WeakMap<Escalera, Set<Edificio>>();
/** Los tejados a los que se va y de los que se vuelve a pie desde lo alto de una escalera, trepando bordes y sin contar los aleros: hasta donde llega la policía. */
export function islaDe(m: Mundo, e: Escalera): Set<Edificio> {
 let isla = islas.get(e);
 if (!isla) islas.set(e, (isla = recorrerIsla(m, [edificioBajo(m, e.arriba, e.yArriba) ?? []].flat())));
 return isla;
}
/** La de donde están esos pies, sea o no lo alto de una escalera; por un alero, las de los tejados a los que da. En la calle, vacía. */
export function islaEn(m: Mundo, p: Punto, y: number): Set<Edificio> {
 const x = aleroBajo(m, p, y), e = x ? null : edificioBajo(m, p, y);
 return recorrerIsla(m, x ? enPuntas(m, x.alero) : e ? [e] : []);
}
function recorrerIsla(m: Mundo, desde: readonly Edificio[]): Set<Edificio> {
 const isla = new Set(desde), alto = (x: Edificio) => m.terreno.base(x) + x.altura;
 for (const x of isla) for (let k = 0; k + 1 < x.planta.length; k++) {
  const { a, u, n, l } = ladoDe(x, k), de = alto(x);
  for (let s = Math.min(CUADRO, l) / 2; s < l; s += CUADRO) {
   const en = (fuera: number): Punto => [a[0] + u[0] * s + n[0] * fuera, a[1] + u[1] * s + n[1] * fuera], otro = edificioBajo(m, en(PEGADO), Infinity);
   if (!otro || isla.has(otro) || Math.abs(alto(otro) - de) > V.borde) continue;
   const baja = alto(otro) < de, abajo = en(baja ? PEGADO : -PEGADO), piso = Math.min(de, alto(otro));
   if (!libre(m, abajo, true, piso)) continue;
   if (Math.abs(alto(otro) - de) <= V.apoyo ? libre(m, en(baja ? -PEGADO : PEGADO), true, Math.max(de, alto(otro))) : bordeDelante(m, abajo, piso, baja ? Math.atan2(-n[0], -n[1]) : Math.atan2(n[0], n[1]))) isla.add(otro);
  }
 }
 return isla;
}

/** Las escaleras por las que se llega a donde están esos pies: la que pisan o las de la isla de su tejado. Por un alero, las de los tejados a los que da. */
export function escalerasA(m: Mundo, p: Punto, y: number): Escalera[] {
 const en = enEscalera(m, p, y);
 if (en) return [en];
 const x = aleroBajo(m, p, y), e = x ? null : edificioBajo(m, p, y), de = x ? enPuntas(m, x.alero) : e ? [e] : [];
 return de.length ? (m.escaleras ?? []).filter(q => de.some(t => islaDe(m, q).has(t))) : [];
}

/** A cuántos metros del pie están los rellanos de una escalera en zigzag de `alto` metros: uno por planta contando desde el tejado, y el de abajo, donde deje pasar a la gente por la acera. */
export function alturasRellano(alto: number): number[] {
 const n = Math.max(1, Math.round(alto / V.planta)), l = Array.from({ length: n }, (_, k) => alto - (n - 1 - k) * V.planta);
 if (n > 1) l[0] = Math.max(l[0], V.rellano.minimo);
 return l;
}

/** Un punto del recorrido: a lo largo de la pared desde el centro, a cuánto de ella, a cuánto del pie, y a qué segundo de la subida. */
type Paso = { x: number; fuera: number; alto: number; t: number };
const recorridos = new WeakMap<Escalera, Paso[]>();
/** Por dónde se sube, de la acera al tejado. La escalera entera, a `vertical.sube` metros de altura por segundo, contando el paso de la acera a ella y de ella al tejado; en medio se va siempre igual de deprisa. */
function recorridoDe(e: Escalera): Paso[] {
 const ya = recorridos.get(e);
 if (ya) return ya;
 const metros = e.yArriba - e.yPie, { recta, lado, carriles } = EN_ESCALERA, en = (x: number, fuera: number, alto: number): Paso => ({ x, fuera, alto, t: 0 });
 const rellanos = alturasRellano(metros);
 const peldanos = e.tipo === 'vertical' ? [en(0, recta, 0), en(0, recta, metros)]
  : rellanos.flatMap((alto, k) => { const x = k % 2 ? -lado : lado, c = carriles[k % 2]; return [en(-x, c, k ? rellanos[k - 1] : 0), en(x, c, alto), ...(k === rellanos.length - 1 ? [en(x, 0, alto)] : [])]; }); // del último se sale de frente al tejado, sin cruzar el hueco
 const largos = peldanos.slice(1).map((q, k) => Math.hypot(q.x - peldanos[k].x, q.fuera - peldanos[k].fuera, q.alto - peldanos[k].alto)), total = largos.reduce((a, b) => a + b);
 const dura = metros / V.sube, r = [en(0, PIE_ESCALERA, 0), ...peldanos, { ...en(0, -PIE_ESCALERA, metros), t: dura }];
 let va = 0;
 peldanos.forEach((q, k) => { q.t = ENTRAR_S + (dura - 2 * ENTRAR_S) * (va / total); va += largos[k] ?? 0; });
 recorridos.set(e, r);
 return r;
}

/** Lo que dura entera, y de ella, desde abajo, por dónde va: el punto, entre cuáles está, y `entra` y `sale` (de 0 a 1), lo que lleva de los pasos de abajo y de arriba. */
function porDonde({ e, sube, t }: Subida): { dura: number; en: Paso; de: Paso; a: Paso; entra: number; sale: number } {
 const l = recorridoDe(e), dura = l[l.length - 1].t, desde = Math.max(0, Math.min(dura, sube ? t : dura - t)), u = (x: number) => Math.max(0, Math.min(1, x));
 let i = 1;
 while (i < l.length - 1 && desde >= l[i].t) i++;
 const de = l[i - 1], a = l[i], k = u((desde - de.t) / (a.t - de.t)), va = (c: 'x' | 'fuera' | 'alto') => de[c] + (a[c] - de[c]) * k;
 return { dura, en: { x: va('x'), fuera: va('fuera'), alto: va('alto'), t: desde }, de, a, entra: u(desde / ENTRAR_S), sale: u(1 - (dura - desde) / ENTRAR_S) };
}

/** Avanza `dt` y dice dónde están los pies. */
export function pasoSubida(x: Subida, dt: number): { p: Punto; y: number; acaba: boolean } {
 x.t += dt;
 const { e, sube } = x, { dura, en } = porDonde(x);
 if (x.t >= dura - 1e-9) return { p: sube ? e.arriba : e.pie, y: sube ? e.yArriba : e.yPie, acaba: true };
 return { p: enTramo(e.tramo, e.s + en.x, en.fuera), y: e.yPie + en.alto, acaba: false };
}

/** Cómo va el cuerpo: hacia dónde mira (en zigzag, a donde va; en la vertical, de cara a los peldaños, también bajando), a cuántos metros del pie está y cuánto está ya en ellos, de 0 a 1. */
export type Postura = { tipo: TipoEscalera; rumbo: number; alto: number; agarra: number };
export function posturaSubida(x: Subida): Postura {
 const { e, sube } = x, { en, de, a, entra, sale } = porDonde(x), agarra = Math.min(entra, 1 - sale), { tipo, tramo: { a: p, b: q, largo, normal: n } } = e;
 if (tipo === 'vertical') return { tipo, rumbo: e.rumbo + (agarra === 1 || sube || sale ? 0 : Math.PI), alto: en.alto, agarra };
 const s = sube ? 1 : -1, x1 = (a.x - de.x) * s, z1 = (a.fuera - de.fuera) * s;
 return { tipo, rumbo: Math.atan2(((q[0] - p[0]) / largo) * x1 + n[0] * z1, ((q[1] - p[1]) / largo) * x1 + n[1] * z1), alto: en.alto, agarra };
}

/**
 * Busca de antemano, a trozos cortos, la salida de la calle o el patio que hay bajo cada borde de los tejados a los que se llega desde las escaleras:
 * la primera búsqueda de un sitio puede tardar décimas de segundo, y sería justo al asomarse. Cuenta los tejados pegados y los que une un alero, sin mirar si algo corta el paso: sobra alguno.
 */
export function* calentarSalidas(m: Mundo): Generator<void> {
 const tejados = new Set((m.escaleras ?? []).flatMap(e => edificioBajo(m, e.arriba, e.yArriba) ?? []));
 const aleros = (m.aleros ?? []).map(x => ({ x, da: enPuntas(m, x) }));
 for (const e of m.escaleras ?? []) { islaDe(m, e); yield; }
 for (const e of tejados) for (let k = 0; k + 1 < e.planta.length; k++) {
  if (!k) for (const { x, da } of aleros) if (da.includes(e)) {
   da.forEach(otro => tejados.add(otro));
   for (let s = x.s0; s < x.s1; s += CUADRO) yield* pasosSalida(m, enTramo(x.tramo, s, FUERA));
  }
  const { a, u, n, l } = ladoDe(e, k), alto = m.terreno.base(e) + e.altura;
  for (let s = Math.min(CUADRO, l) / 2; s < l; s += CUADRO) {
   const q: Punto = [a[0] + u[0] * s + n[0] * FUERA, a[1] + u[1] * s + n[1] * FUERA], otro = edificioBajo(m, q, Infinity);
   if (!otro) yield* pasosSalida(m, q);
   else { const cae = metrosCaidos(alto, m.terreno.base(otro) + otro.altura); if (cae >= -V.borde && !mortal(cae)) tejados.add(otro); }
  }
  yield;
 }
}
