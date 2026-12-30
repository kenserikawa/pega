// Jugar en alto: hasta dónde se cae sin matarse, qué bordes avisan y por cuáles no se puede caer. Cuentas puras, sin escena.
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { dentro } from '../../datos/lib/plano.ts';
import { AJUSTES } from './ajustes.ts';
import type { Jugador } from './fisica.ts';
import { alturaPiso, alturaSuelo, apartar, clave, edificioBajo, edificiosAlrededor, libre, moverCuerpo, type Mundo, puntosDeAcera, salidaDe, sitioDePie, sobreLaCalle } from './mundo.ts';
import { buscarAndando } from './patrulla.ts';
import type { Alrededor } from './trapo.ts';

const V = AJUSTES.vertical;
const FUERA = 0.45;          // m del borde al pie de la pared: algo más que el radio del cuerpo
const CUADRO = 0.5;          // m: el paso con que busca buscarAndando
const A_MANO = 1;            // m del borde a donde se cabe de pie: si está más lejos es un hueco estrecho, y por ahí no se cae
const CADA = 0.25;           // m entre los puntos de un borde que se miran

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

/** Estando en un tejado, el borde más cercano a menos de `aviso` metros con una caída mortal al otro lado. */
export function bordeCerca(m: Mundo, p: Punto, y: number): { a: Punto; b: Punto } | null {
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
 while (!r.done) r = g.next();
 for (const q of vistos) sabe.set(cuadro(q), !!r.value);
 return !!r.value;
}

/** Como moverCuerpo a la altura `y`, pero del tejado no se pasa a un sitio sin salida: se anda a lo largo del borde. */
export function moverEnAlto(m: Mundo, desde: Punto, delta: Punto, y: number): Punto {
 const p = moverCuerpo(m, desde, delta, y), e = edificioBajo(m, desde, y);
 if (!e || edificioBajo(m, p, y) || conSalida(m, p)) return p;
 let u: Punto = [0, 0], cerca = Infinity;
 for (let k = 0; k + 1 < e.planta.length; k++) {
  const x = ladoDe(e, k), s = enLado(p, x.a, x.u, x.l), d = Math.hypot(x.a[0] + x.u[0] * s - p[0], x.a[1] + x.u[1] * s - p[1]);
  if (d < cerca) { u = x.u; cerca = d; }
 }
 const largo = delta[0] * u[0] + delta[1] * u[1], q = moverCuerpo(m, desde, [u[0] * largo, u[1] * largo], y);
 return edificioBajo(m, q, y) ? q : [desde[0], desde[1]];
}

/** Lo que le hace una caída de tantos metros: nada, dejarlo cojo o matarlo. */
export const alCaer = (metros: number): 'cojo' | 'muerto' | null => (mortal(metros) ? 'muerto' : metros >= V.cojea ? 'cojo' : null);

/** Lo de `alCaer` para quien acaba de aterrizar. Solo cuentan los vuelos que empiezan en lo alto: saltando en la calle, cuesta abajo, también se cae un trecho. */
export const porCaida = (j: { caida?: number; deAlto?: boolean }): 'cojo' | 'muerto' | null => (j.caida === undefined || !j.deAlto ? null : alCaer(j.caida));

/** Por encima de la calle, donde no hay coches, gente, rejas ni bicis: en un tejado, o cayendo de él hasta que toca el suelo. */
export const enLoAlto = (m: Mundo, j: { p: Punto; y: number; cima?: number }): boolean => sobreLaCalle(m, j.p, j.cima ?? j.y);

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
