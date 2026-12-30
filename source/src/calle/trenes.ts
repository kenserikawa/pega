// Los trenes de Noviciado: uno por vía. Salen del túnel frenando, abren puertas, esperan y se van. Cuentas puras, sin escena; los dibuja tren.ts.
import type { Punto } from '../../datos/lib/tipos.ts';
import type { Casco } from './atropello.ts';
import { libre, type Mundo, sitioDePie } from './mundo.ts';
import type { Alrededor, EnElSuelo } from './trapo.ts';
import { NAVE, type Noviciado, TUBO } from './noviciado.ts';

/** `eje`: m del centro de cada vía al de la nave. `alto`, sobre el andén. `puertas`: dónde van en cada coche, y `puerta`, lo que mide de ancho. */
export const TREN = { coches: 4, coche: 14, junta: 0.5, medio: 1.3, eje: 1.45, alto: 2.35, puertas: [-4.5, 0, 4.5], puerta: 1.4 };
export const LARGO = TREN.coches * TREN.coche + (TREN.coches - 1) * TREN.junta;
/** Del centro del tren al de cada coche. */
export const COCHES = Array.from({ length: TREN.coches }, (_, k) => (k - (TREN.coches - 1) / 2) * (TREN.coche + TREN.junta));
const PUERTAS = COCHES.flatMap(c => TREN.puertas.map(p => c + p));

const RAPIDO = 14, FRENA = 1.2, ARRANCA = 1, URGENCIA = 5;   // m/s y m/s²
const SITIO = 2.2;                                           // m entre el morro y el muro para que quepa alguien tirado
const PARADO = 16, ABRE = 1.2, ENTRE = 24;                   // s
const MITAD = (NAVE.z0 + NAVE.z1) / 2;
/** De la parada a donde ya no asoma: detrás del fondo del túnel. */
export const LEJOS = (NAVE.z1 - NAVE.z0) / 2 + TUBO.largo + LARGO / 2 + 1;
const CUERPO = 0.27, VE = 17;                                // m: medio cuerpo, y a cuánto ve el conductor antes de arrancar: hasta el fondo de la vía

/** `sentido`: hacia +z (1) o −z (−1). `s`: m de su centro a la parada, en su sentido. `puertas`: de 0, cerradas, a 1. */
export type Tren = { id: number; sentido: 1 | -1; x: number; s: number; v: number; fase: 'fuera' | 'entra' | 'parado' | 'sale'; t: number; puertas: number };
/** `enVia`: está abajo, entre los andenes. `caido`: tirado o levantándose. */
export type EnVia = { p: Punto; enVia: boolean; caido: boolean };

export const centroDe = (t: Tren): Punto => [t.x, MITAD + t.sentido * t.s];
export const rumboDe = (t: Tren): number => (t.sentido > 0 ? 0 : Math.PI);
const MORRO = 1.9;
const CASCO: Casco = [{ perfil: [[MORRO, -0.5], [MORRO, 3.4], [-MORRO, 3.4], [-MORRO, -0.5]], ancho: TREN.medio }];
/** Lo que empuja al cuerpo caído: solo el morro, porque trapo.ts no mira más allá de lo que mide un coche. */
export const morroDe = (t: Tren, via: number): EnElSuelo => ({ casco: CASCO, p: [t.x, centroDe(t)[1] + t.sentido * (LARGO / 2 - MORRO)], rumbo: rumboDe(t), velocidad: t.v, y: via });

/** Dónde deja cada puerta, en el andén de su lado, a quien se baja. */
export const bajadasDe = (t: Tren): Punto[] => PUERTAS.map(z => [NAVE.x + t.sentido * (NAVE.via + 0.55), centroDe(t)[1] + t.sentido * z]);

/** m de su centro a p a lo largo, hacia delante. */
const delante = (t: Tren, p: Punto) => (p[1] - MITAD) * t.sentido - t.s;
// Solo entre los andenes: por el túnel, el tren pasa por debajo de los vestíbulos.
const enSuVia = (t: Tren, p: Punto, r: number) => p[1] > NAVE.z0 && p[1] < NAVE.z1 && Math.abs(p[0] - t.x) < TREN.medio + r;
const pisa = (t: Tren, p: Punto, r: number) => t.fase !== 'fuera' && enSuVia(t, p, r) && Math.abs(delante(t, p)) < LARGO / 2 + r;

export class Trenes {
 /** Por la izquierda: junto al andén del oeste, los que van al norte. */
 readonly lista: Tren[] = [
  { id: -2, sentido: -1, x: NAVE.x - TREN.eje, s: -LEJOS, v: 0, fase: 'fuera', t: ENTRE - 6, puertas: 0 },
  { id: -3, sentido: 1, x: NAVE.x + TREN.eje, s: -LEJOS, v: 0, fase: 'fuera', t: ENTRE - 26, puertas: 0 },
 ];

 /** ¿Hay un tren en p, a menos de `r`? */
 ocupa = (p: Punto, r: number): boolean => this.lista.some(t => pisa(t, p, r));

 /** Un fotograma. Devuelve los que acaban de abrir (`abre`) o de empezar a cerrar (`cierra`). */
 avanzar(dt: number, j: EnVia): { tren: Tren; que: 'abre' | 'cierra' }[] {
  const pasa: { tren: Tren; que: 'abre' | 'cierra' }[] = [];
  for (const t of this.lista) {
   t.t += dt;
   const suya = j.enVia && enSuVia(t, j.p, CUERPO), d = delante(t, j.p) - LARGO / 2;
   // A quien está tirado, en la vía que sea, no lo remata: frena. Y no arranca con alguien delante.
   const quieto = (j.enVia && j.caido && d > -LARGO) || (suya && t.v < 0.1 && t.fase !== 'fuera' && d > -1 && d < VE);
   if (t.fase === 'fuera') { if (t.t >= ENTRE && !(j.enVia && j.caido)) { t.fase = 'entra'; t.s = -LEJOS; t.v = RAPIDO; t.t = 0; } } else if (t.fase === 'parado') {
    const abiertas = t.puertas > 0;
    t.puertas = Math.max(0, Math.min(1, Math.min(t.t - 0.5, PARADO - t.t) / ABRE));
    if (!abiertas && t.puertas > 0 && t.t < PARADO / 2) pasa.push({ tren: t, que: 'abre' });
    if (t.t >= PARADO - ABRE && t.t - dt < PARADO - ABRE) pasa.push({ tren: t, que: 'cierra' });
    if (t.t >= PARADO + 0.6 && !quieto) { t.fase = 'sale'; t.t = 0; t.puertas = 0; }
   } else if (quieto) {
    // Con el muro detrás del caído no hay adonde empujarlo: ahí se para en seco.
    const falta = (NAVE.z1 - NAVE.z0) / 2 - t.s - LARGO / 2;
    t.v = j.caido && d > -2 && falta < SITIO && falta > -1 ? 0 : Math.max(0, t.v - URGENCIA * dt);
    t.s += t.v * dt;
   } else if (t.fase === 'entra') {
    t.v = Math.min(RAPIDO, t.v + ARRANCA * dt, Math.sqrt(2 * FRENA * Math.max(0, -t.s)) + 0.02);
    t.s = Math.min(0, t.s + t.v * dt);
    if (t.s > -0.005) { t.s = 0; t.v = 0; t.fase = 'parado'; t.t = 0; }
   } else {
    t.v = Math.min(RAPIDO, t.v + ARRANCA * dt);
    t.s += t.v * dt;
    if (t.s >= LEJOS) { t.fase = 'fuera'; t.v = 0; t.t = 0; }
   }
  }
  return pasa;
 }

 /** El tren que se le ha echado encima a quien está en la vía. */
 pilla(p: Punto): Tren | null { return this.lista.find(t => pisa(t, p, CUERPO)) ?? null; }

 /** ¿Llegará un tren a p, o seguirá encima, antes de `s` segundos? */
 viene(p: Punto, s: number): boolean {
  return this.lista.some(t => { const d = delante(t, p) - LARGO / 2; return t.fase !== 'fuera' && enSuVia(t, p, CUERPO) && d > -LARGO - CUERPO && d < t.v * s + (t.fase === 'sale' ? (ARRANCA * s * s) / 2 : 0) + 1; });
 }

 /** El tren con una puerta abierta a mano desde el andén. */
 paraSubir(p: Punto): Tren | null {
  return this.lista.find(t => {
   const lado = (p[0] - NAVE.x) * t.sentido;
   return t.fase === 'parado' && t.puertas > 0.9 && lado > NAVE.via && lado < NAVE.via + 1.7 && PUERTAS.some(z => Math.abs(delante(t, p) - z) < 1.1);
  }) ?? null;
 }

 /** Lo fuerte que se oye desde p, de 0 a 1. */
 ruido(p: Punto): number {
  return Math.min(1, this.lista.reduce((n, t) => {
   if (t.fase === 'fuera') return n;
   const c = centroDe(t), lejos = Math.hypot(p[0] - c[0], Math.max(0, Math.abs(p[1] - c[1]) - LARGO / 2));
   return n + (t.v / RAPIDO) / (1 + (lejos / 14) ** 2);
  }, 0));
 }
}

/** Con lo que choca el cuerpo caído en la vía: su suelo, los dos bordes y los dos muros. No sale de ahí: ni por el túnel ni encima del andén. */
export function caidaEnVia(n: Noviciado): Alrededor {
 const { x, via, z0, z1 } = NAVE, entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
 return { suelo: () => n.y.via, apartar: (_, [a, b], r) => [entre(a, x - via + r, x + via - r), entre(b, z0 + r, z1 - r)] };
}

/** Donde ponerse en pie en la vía sin un tren encima; si no cabe, en el andén de ese lado. */
export function aSalvo(n: Noviciado, p: Punto): Punto {
 const m: Mundo = n.mundo, q = sitioDePie(m, p);
 if (libre(m, q)) return q;
 const s = p[0] < NAVE.x ? -1 : 1;
 return sitioDePie(m, [NAVE.x + s * (NAVE.via + 0.6), Math.max(NAVE.z0 + 1, Math.min(NAVE.z1 - 1, p[1]))]);
}

/** Desde dónde se mira a quien ha atropellado ese tren: el andén de su lado, por delante de él. */
export function vistaDelAnden(n: Noviciado, t: Tren, p: Punto, y: number): { ojo: [number, number, number]; mira: [number, number, number] } {
 const s = Math.sign(t.x - NAVE.x);
 return { ojo: [NAVE.x + s * 4.4, n.y.anden + 2.2, Math.max(NAVE.z0 + 0.6, Math.min(NAVE.z1 - 0.6, p[1] + t.sentido * 4.2))], mira: [p[0], y + 0.5, p[1]] };
}
