// Por dónde se puede andar: no dentro de los edificios, ni pegado a sus paredes, ni lejos del barrio.
import type { Edificio, Poligono, Punto, Zona } from '../../datos/lib/tipos.ts';
import { BORDILLO, angulo, caja, dentro, distanciaASegmento } from '../../datos/lib/plano.ts';
import { cruzan, type Recinto, recintoDe, type Valla } from '../../datos/lib/recintos.ts';
import { AJUSTES } from './ajustes.ts';
import { type Terreno, terrenoDe } from './terreno.ts';
import type { Tramo } from './pared.ts';
import type { Escalera } from './vertical.ts';

const CELDA = 20;
const FRANJA = 2;            // m de z de cada franja de bordillos: finas, porque la altura del suelo se pregunta muchas veces por fotograma
const RADIO = 0.4;           // distancia mínima a una pared (más que las esquinas del plano cercano de la cámara)
export const RADIO_POSTE = 0.35; // medio cuerpo y el grosor del poste
const HOMBRO = 0.23;          // en un alero se va arrimado a la pared: más que lo que se aparta la cámara
const DOBLA = 0.1;           // m antes del alero en que ya se arrima
const JUNTA = 0.05;           // m que el alero se mete en la fachada: que no quede una raya sin suelo entre él y el tejado de al lado
const GROSOR_POSTE = 0.07;   // lo que RADIO_POSTE cuenta de poste: ante un obstáculo, en su lugar va el radio del obstáculo
const PASO_CUERPO = 0.25;    // menos que RADIO: nunca se cruza una pared de un paso
export const FUERA_LIMITE = 25;     // se puede salir hasta 25 m del límite
const PASO = 0.5;            // los movimientos largos se parten en pasos de 0,5 m
const ACERA = { anillo: 0.5, maximo: 40, angulos: 24 };
const JUNTO_A_CALLE = 6;      // para bajar, a 6 m o menos del borde de una calle y con paso libre hasta ella
const JUNTO_A_VALLA = 1;      // para trepar, se miran las que quedan a 1 m
const POSTE = 2;              // la pose de un cruce queda a 2 m o más de cualquier poste
const JUNTO_A_POSTE = 1;      // al bajar, a 1 m o más de un poste (las islas pequeñas solo tienen sitio para él)
const GRIETA = 0.2;           // m a cada lado: entre dos casas pegadas el catastro deja rendijas de hasta 15 cm, que se pisan
const PISADA = { radio: 0.35, puntos: 24 }; // la altura de los ojos es la media de este círculo: el bordillo se sube en 0,7 m
export const OJOS = 1.6;             // m de los pies a los ojos
const VISTA = { paso: 0.5, maximo: 60, minimo: 8, rMin: 6, rMax: 25 }; // minimo: al bajar, una pared más cerca tapa la vista

type Segmento = { a: Punto; b: Punto; r: number };
/** `escalon`: cuánto puede quedar `alto` por encima de los pies sin pararlos (el borde de un tejado se sube andando; una pared suelta, no). */
type Pared = Segmento & { alto: number; escalon: number };
/** Algo redondo de la vida de la calle (el tronco de un árbol, una papelera) con lo que choca el cuerpo: `r`, su radio en metros. */
export type Obstaculo = { p: Punto; r: number };
/**
 * `cajas`: x0, z0, x1, z1 de cada edificio, en el mismo orden, para descartarlo sin recorrer su planta.
 * `vallas`: paran el cuerpo como una pared, pero se ve a través.
 */
type Celda = { edificios: Edificio[]; cajas: number[]; paredes: Pared[]; calles: Segmento[]; postes: Punto[]; vallas: Segmento[]; obstaculos?: Obstaculo[] };
/** El suelo con acera: su caja y las aristas de los bordillos, repartidas en franjas de FRANJA m de z. */
type Suelo = { caja: [Punto, Punto]; franjas: Map<number, [Punto, Punto][]> };
/** `dentro`, `techo` y `sube`, solo bajo tierra: fuera de ahí no hay suelo que pisar, hasta qué altura se cabe, y los metros que suben los pies al pasar una valla (los tornos son más bajos que las rejas). `gente`: por dónde anda, sin aceras. `peligro`: ahí no se salta ahora (viene un tren). `ocupa`: lo que se mueve y tapa el paso y la cámara (los trenes). `escaleras` y `aleros`: las de incendios y las cornisas por las que se pasa, solo en la calle. `zona`: de la que sale, para buscar sitios en ella (cosasCalle.ts). */
export type Mundo = { celdas: Map<number, Celda>; limite: Punto[]; suelo: Suelo | null; terreno: Terreno; recintos: Recinto[]; dentro?: (p: Punto) => boolean; techo?: (p: Punto) => number; sube?: number; ocupa?: (p: Punto, r: number) => boolean; gente?: Paseo; peligro?: (p: Punto) => boolean; escaleras?: Escalera[]; /** Las escaleras de mano que van de un tejado a otro más alto (huecos.ts): solo para el jugador. */ manos?: Escalera[]; aleros?: Alero[]; zona?: Zona };

/** Una cornisa: una franja de `vertical.alero` metros hacia fuera de la fachada, de `s0` a `s1` a lo largo del tramo. `y`: sobre el pie de la pared, así que se inclina con la calle. */
export type Alero = { tramo: Tramo; s0: number; s1: number; y: number };

/** Dónde está y por dónde pasea la gente cuando no hay aceras: los sitios en que puede aparecer, cuánta hay y qué suelo le vale. */
export type Paseo = { sitios: readonly Punto[]; cuantos: number; vale: (p: Punto) => boolean };
/** Una pared con su propio suelo (las de la estación). `caras`: cuántos de sus lados, desde el primero, admiten pintura; los demás solo tapan. */
export type Pared3 = Edificio & { terreno?: Terreno; caras?: number };

/** Un número y no un texto: se pregunta cientos de veces por fotograma. */
export const clave = (i: number, j: number) => (i + 0x8000) * 0x10000 + j + 0x8000;
/** Con esto se descartan casi todas las paredes de la celda sin calcular su distancia (con un pelo de más, por el redondeo). */
const fueraDeCaja = (p: Punto, a: Punto, b: Punto, r: number) => {
 const [x, z] = p, m = r + 1e-6;
 return (a[0] < b[0] ? x < a[0] - m || x > b[0] + m : x < b[0] - m || x > a[0] + m) || (a[1] < b[1] ? z < a[1] - m || z > b[1] + m : z < b[1] - m || z > a[1] + m);
};
const rozaPared = (p: Punto, s: Segmento, r: number) => !fueraDeCaja(p, s.a, s.b, r) && distanciaASegmento(p, s.a, s.b) < r;
/** ¿Está p dentro del edificio k de la celda? */
const enPlanta = (c: Celda, k: number, p: Punto) => {
 const b = c.cajas, i = 4 * k;
 return p[0] >= b[i] - 1e-6 && p[1] >= b[i + 1] - 1e-6 && p[0] <= b[i + 2] + 1e-6 && p[1] <= b[i + 3] + 1e-6 && dentro(p, c.edificios[k].planta);
};

/** A qué altura está el tejado de `e`. */
export const tejado = (m: Mundo, e: Edificio) => m.terreno.base(e) + e.altura;
/** La altura de los pies con la que se miran tejados y paredes: sin `y`, o bajo tierra, ninguno queda por debajo. */
const piesA = (m: Mundo, y?: number) => (y === undefined || m.techo ? -Infinity : y);
/** ¿Van los pies por encima de rejas, postes y obstáculos de la calle? (Primero la cota sin bordillo, que cuesta mucho menos.) */
export function sobreLaCalle(m: Mundo, p: Punto, y?: number): boolean {
 const pies = piesA(m, y), { vistaAlta } = AJUSTES.vertical;
 return pies > -Infinity && pies - m.terreno.cota(p[0], p[1]) + BORDILLO > vistaAlta && pies - alturaSuelo(m, p) > vistaAlta;
}

/** A cuántos metros del principio del tramo está p, y a cuántos de la pared hacia fuera. */
function respecto({ a, b, largo, normal: n }: Tramo, p: Punto): { s: number; fuera: number } {
 const x = p[0] - a[0], z = p[1] - a[1];
 return { s: (x * (b[0] - a[0]) + z * (b[1] - a[1])) / largo, fuera: x * n[0] + z * n[1] };
}
/** La altura del alero a `s` metros del principio del tramo. */
export const altoAlero = (m: Mundo, { tramo: { a, b, largo }, y }: Alero, s: number): number => m.terreno.cota(a[0] + ((b[0] - a[0]) * s) / largo, a[1] + ((b[1] - a[1]) * s) / largo) + y;
/** El alero más alto justo bajo p que no les quede a los pies por encima de un escalón. */
export function aleroBajo(m: Mundo, p: Punto, y?: number): { alero: Alero; s: number; alto: number } | null {
 const pies = piesA(m, y);
 let r: { alero: Alero; s: number; alto: number } | null = null;
 if (m.aleros && pies > -Infinity) for (const alero of m.aleros) {
  const { s, fuera } = respecto(alero.tramo, p);
  if (s < alero.s0 || s > alero.s1 || fuera < -JUNTA || fuera > AJUSTES.vertical.alero) continue;
  const alto = altoAlero(m, alero, s);
  if (alto <= pies + AJUSTES.vertical.apoyo && alto > (r?.alto ?? -Infinity)) r = { alero, s, alto };
 }
 return r;
}
/** Lo que se aparta el cuerpo de las paredes: en un alero, y al doblar la esquina para entrar en él (desde un poco antes, o lo pararía la pared del alto), va arrimado. */
function radioEn(m: Mundo, p: Punto, pies: number): number {
 const { alero: ancho, apoyo } = AJUSTES.vertical;
 if (m.aleros && pies > -Infinity) for (const x of m.aleros) {
  const { s, fuera } = respecto(x.tramo, p);
  if (s >= x.s0 - DOBLA && s <= x.s1 + DOBLA && Math.abs(fuera) <= ancho && altoAlero(m, x, s) <= pies + apoyo) return HOMBRO;
 }
 return RADIO;
}

function enCeldas(m: Map<number, Celda>, [x0, z0]: Punto, [x1, z1]: Punto, poner: (c: Celda) => void) {
 for (let i = Math.floor(x0 / CELDA); i <= Math.floor(x1 / CELDA); i++)
  for (let j = Math.floor(z0 / CELDA); j <= Math.floor(z1 / CELDA); j++) {
   const k = clave(i, j);
   let c = m.get(k);
   if (!c) { c = { edificios: [], cajas: [], paredes: [], calles: [], postes: [], vallas: [] }; m.set(k, c); }
   poner(c);
  }
}

const cajaSegmento = (a: Punto, b: Punto, r: number): [Punto, Punto] =>
 [[Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r], [Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r]];

function crearSuelo(aceras: Poligono[]): Suelo | null {
 if (!aceras.length) return null;
 const franjas: Suelo['franjas'] = new Map();
 for (const r of aceras.flat())
  r.forEach((a, i) => {
   const b = r[(i + 1) % r.length];
   for (let k = Math.floor(Math.min(a[1], b[1]) / FRANJA); k <= Math.floor(Math.max(a[1], b[1]) / FRANJA); k++) {
    const f = franjas.get(k);
    if (f) f.push([a, b]); else franjas.set(k, [[a, b]]);
   }
  });
 return { caja: caja(aceras.flatMap(p => p[0]), 0), franjas };
}

/** `muros`: lo que es pared sin ser casa (las bases de los monumentos). */
export function crearMundo(zona: Zona, vallas: Valla[] = [], recintos: Recinto[] = [], muros: readonly Edificio[] = []): Mundo {
 const celdas = new Map<number, Celda>(), terreno = terrenoDe(zona);
 for (const e of [...zona.edificios, ...muros]) {
  const alto = terreno.base(e) + e.altura;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of e.planta) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  enCeldas(celdas, [x0, z0], [x1, z1], c => { c.edificios.push(e); c.cajas.push(x0, z0, x1, z1); });
  for (let i = 0; i + 1 < e.planta.length; i++) {
   const s = { a: e.planta[i], b: e.planta[i + 1], r: RADIO, alto, escalon: AJUSTES.vertical.apoyo };
   enCeldas(celdas, ...cajaSegmento(s.a, s.b, RADIO), c => c.paredes.push(s));
  }
 }
 for (const c of zona.calles)
  for (let i = 0; i + 1 < c.eje.length; i++) {
   const s = { a: c.eje[i], b: c.eje[i + 1], r: c.ancho / 2 };
   enCeldas(celdas, ...cajaSegmento(s.a, s.b, s.r + JUNTO_A_CALLE), x => x.calles.push(s));
  }
 for (const x of zona.pegables) enCeldas(celdas, ...cajaSegmento(x.p, x.p, POSTE), c => c.postes.push(x.p));
 for (const [a, b] of vallas) enCeldas(celdas, ...cajaSegmento(a, b, JUNTO_A_VALLA), c => c.vallas.push({ a, b, r: RADIO }));
 return { celdas, limite: zona.limite, suelo: crearSuelo(zona.aceras), terreno, recintos, zona };
}

/** Lo que tapa la vista y, si tiene caras, donde se pinta. No para el cuerpo: para eso, ponerParedes. */
export function ponerEdificios(m: Mundo, l: readonly Edificio[]): void {
 for (const e of l) { const c = caja(e.planta, 0); enCeldas(m.celdas, c[0], c[1], x => { x.edificios.push(e); x.cajas.push(c[0][0], c[0][1], c[1][0], c[1][1]); }); }
}

/** Paredes sueltas, sin edificio detrás. `alto`: por encima pasa la cámara. */
export function ponerParedes(m: Mundo, l: readonly { a: Punto; b: Punto; alto: number }[]): void {
 for (const { a, b, alto } of l) enCeldas(m.celdas, ...cajaSegmento(a, b, RADIO), c => c.paredes.push({ a, b, r: RADIO, alto, escalon: 0 }));
}

const celdaDe = (m: Mundo, p: Punto) => m.celdas.get(clave(Math.floor(p[0] / CELDA), Math.floor(p[1] / CELDA)));

/** Los edificios de las celdas que tocan la caja de p ± 0,1 m, sin repetir (un punto en el borde de una celda mira las dos). */
export function edificiosCerca(m: Mundo, p: Punto): Edificio[] { return [...edificiosAlrededor(m, p, 0.1)]; }

/** Los edificios de las celdas que tocan el cuadrado de p ± `radio` metros, sin repetir. */
export function edificiosAlrededor(m: Mundo, p: Punto, radio: number): Set<Edificio> {
 const vistos = new Set<Edificio>(), celda = (x: number) => Math.floor(x / CELDA);
 for (let i = celda(p[0] - radio); i <= celda(p[0] + radio); i++)
  for (let j = celda(p[1] - radio); j <= celda(p[1] + radio); j++)
   for (const e of m.celdas.get(clave(i, j))?.edificios ?? []) vistos.add(e);
 return vistos;
}

export function cercaDelLimite(m: Mundo, p: Punto): boolean {
 if (dentro(p, m.limite)) return true;
 for (let i = 0; i + 1 < m.limite.length; i++) if (distanciaASegmento(p, m.limite[i], m.limite[i + 1]) <= FUERA_LIMITE) return true;
 return false;
}

/** Fuera de los edificios, a 0,4 m o más de toda pared y dentro del límite (o a menos de 25 m de él). Sin `rejas`, como si no las hubiera: para quien las trepa. Con `y`, la altura de los pies, tampoco estorban los edificios y paredes que quedan debajo, ni las rejas desde bien alto; y en un alero se cabe arrimado a la pared. */
export function libre(m: Mundo, p: Punto, rejas = true, y?: number): boolean {
 if ((m.dentro && !m.dentro(p)) || m.ocupa?.(p, 0.27)) return false;
 const c = celdaDe(m, p), pies = piesA(m, y), radio = radioEn(m, p, pies);
 if (c) {
  for (let k = 0; k < c.edificios.length; k++) if (enPlanta(c, k, p) && tejado(m, c.edificios[k]) > pies + AJUSTES.vertical.apoyo) return false;
  for (const s of c.paredes) if (s.alto > pies + s.escalon && rozaPared(p, s, radio)) return false;
  if (rejas && c.vallas.length && !sobreLaCalle(m, p, y)) for (const s of c.vallas) if (rozaPared(p, s, RADIO)) return false;
 }
 return cercaDelLimite(m, p);
}

/** ¿Hay una valla entre a y b? Para distancias cortas: mira las celdas de la caja que forman. */
export function cruzaValla(m: Mundo, a: Punto, b: Punto): boolean {
 const [[x0, z0], [x1, z1]] = cajaSegmento(a, b, 0);
 for (let i = Math.floor(x0 / CELDA); i <= Math.floor(x1 / CELDA); i++)
  for (let j = Math.floor(z0 / CELDA); j <= Math.floor(z1 / CELDA); j++)
   if (m.celdas.get(clave(i, j))?.vallas.some(v => cruzan(a, b, v.a, v.b))) return true;
 return false;
}

/** Las vallas a 1 m o menos de p, y alguna más. */
export const vallasCerca = (m: Mundo, p: Punto): readonly { a: Punto; b: Punto }[] => celdaDe(m, p)?.vallas ?? [];

/** El recinto cerrado con vallas en que está p; null si está en la calle. */
export const recintoEn = (m: Mundo, p: Punto): number | null => recintoDe(m.recintos, p);

/** Dentro de un recinto, el sitio de fuera más cercano de los que tiene al otro lado de sus vallas; null si p no está en ninguno. */
export function salidaDe(m: Mundo, p: Punto): Punto | null {
 const k = recintoEn(m, p);
 if (k === null) return null;
 const d = (q: Punto) => Math.hypot(q[0] - p[0], q[1] - p[1]);
 return m.recintos[k].salidas.reduce((a, b) => (d(b) < d(a) ? b : a));
}

/** El mismo mundo, solo con los edificios y paredes a `radio` m o menos de p (en caja): para preguntar muchas veces por un sitio pequeño. */
export function alrededor(m: Mundo, p: Punto, radio: number): Mundo {
 const x0 = p[0] - radio, z0 = p[1] - radio, x1 = p[0] + radio, z1 = p[1] + radio, celdas: Mundo['celdas'] = new Map();
 for (let i = Math.floor(x0 / CELDA); i <= Math.floor(x1 / CELDA); i++)
  for (let j = Math.floor(z0 / CELDA); j <= Math.floor(z1 / CELDA); j++) {
   const k = clave(i, j), c = m.celdas.get(k);
   if (!c) continue;
   const edificios: Edificio[] = [], cajas: number[] = [], b = c.cajas;
   for (let n = 0; n < c.edificios.length; n++) {
    const q = 4 * n;
    if (b[q] <= x1 && b[q + 2] >= x0 && b[q + 1] <= z1 && b[q + 3] >= z0) { edificios.push(c.edificios[n]); cajas.push(b[q], b[q + 1], b[q + 2], b[q + 3]); }
   }
   celdas.set(k, { ...c, edificios, cajas, paredes: c.paredes.filter(({ a, b }) => Math.min(a[0], b[0]) <= x1 && Math.max(a[0], b[0]) >= x0 && Math.min(a[1], b[1]) <= z1 && Math.max(a[1], b[1]) >= z0) });
  }
 return { ...m, celdas };
}

/** ¿Cabe la cámara en p a la altura y? Fuera de todo edificio más alto que ella y a `margen` m o más de sus paredes. */
export function cabeCamara(m: Mundo, p: Punto, y: number, margen: number): boolean {
 if ((m.techo && y > m.techo(p) - margen) || m.ocupa?.(p, margen)) return false;
 const c = celdaDe(m, p);
 if (!c) return true;
 for (let k = 0; k < c.edificios.length; k++) if (enPlanta(c, k, p) && tejado(m, c.edificios[k]) > y) return false;
 for (const s of c.paredes) if (s.alto > y && rozaPared(p, s, margen)) return false;
 return true;
}

/** Sobre la calzada: en el suelo del barrio pero fuera de toda acera e isla (par-impar con las aristas de su franja). */
export function sobreCalzada(m: Mundo, [x, z]: Punto): boolean {
 if (!m.suelo) return false;
 const [[x0, z0], [x1, z1]] = m.suelo.caja;
 if (x < x0 || x > x1 || z < z0 || z > z1) return false;
 let acera = false;
 for (const [a, b] of m.suelo.franjas.get(Math.floor(z / FRANJA)) ?? [])
  if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) acera = !acera;
 return !acera;
}

/** Cuánto queda el suelo por debajo de la acera: 0,14 m en la calzada, nada en aceras y peatonales, y una rampa corta al cruzar el bordillo. */
export function hondoEn(m: Mundo, p: Punto): number {
 let n = 0;
 for (let k = 0; k < PISADA.puntos; k++) {
  const a = ((k + 0.5) / PISADA.puntos) * 2 * Math.PI;
  if (sobreCalzada(m, [p[0] + Math.cos(a) * PISADA.radio, p[1] + Math.sin(a) * PISADA.radio])) n++;
 }
 return (BORDILLO * n) / PISADA.puntos;
}

/** Altura del suelo bajo los pies. */
export const alturaSuelo = (m: Mundo, p: Punto): number => m.terreno.cota(p[0], p[1]) - hondoEn(m, p);

/** El del tejado más alto justo bajo p que no les quede a los pies por encima de un escalón. */
function tejadoEn(m: Mundo, p: Punto, pies: number): Edificio | null {
 const c = celdaDe(m, p);
 let alto = -Infinity, e: Edificio | null = null;
 if (c) for (let k = 0; k < c.edificios.length; k++) {
  if (!enPlanta(c, k, p)) continue;
  const t = tejado(m, c.edificios[k]);
  if (t > alto && t <= pies + AJUSTES.vertical.apoyo) { alto = t; e = c.edificios[k]; }
 }
 return e;
}

/** El edificio cuyo tejado pisan unos pies a la altura `y`; null si no hay ninguno. En la rendija entre dos, el más bajo. */
export function edificioBajo(m: Mundo, p: Punto, y: number): Edificio | null {
 const pies = piesA(m, y);
 if (pies === -Infinity) return null;
 const e = tejadoEn(m, p, pies);
 if (e || !sobreLaCalle(m, p, y)) return e;
 for (let k = 0; k < 4; k++) {
  const x = Math.cos((k * Math.PI) / 4) * GRIETA, z = Math.sin((k * Math.PI) / 4) * GRIETA, q: Punto = [p[0] + x, p[1] + z], r: Punto = [p[0] - x, p[1] - z];
  const a = tejadoEn(m, q, pies), b = tejadoEn(m, r, pies);
  if (a && b) return tejado(m, a) < tejado(m, b) ? a : b;
  // El otro lado puede ser la pared de uno más alto: la rendija sigue siendo del bajo.
  if ((a && tejadoEn(m, r, Infinity)) || (b && tejadoEn(m, q, Infinity))) return a ?? b;
 }
 return null;
}

/** ¿Pisan esos pies un tejado o un alero? */
export const enTejado = (m: Mundo, p: Punto, y: number): boolean => !!aleroBajo(m, p, y) || !!edificioBajo(m, p, y);

/** Lo que pisan unos pies a la altura `y`: el tejado de `edificioBajo` o el alero, lo más alto; si no hay, el suelo. */
export function alturaPiso(m: Mundo, p: Punto, y: number): number {
 const e = edificioBajo(m, p, y), x = aleroBajo(m, p, y);
 return e || x ? Math.max(e ? tejado(m, e) : -Infinity, x?.alto ?? -Infinity) : alturaSuelo(m, p);
}

/** Avanza en pasos de 0,5 m como mucho; si choca, prueba solo en x y luego solo en z (se desliza por la pared). */
export function mover(m: Mundo, desde: Punto, delta: Punto): Punto {
 const n = Math.max(1, Math.ceil(Math.hypot(delta[0], delta[1]) / PASO));
 const dx = delta[0] / n, dz = delta[1] / n;
 let p: Punto = [desde[0], desde[1]];
 for (let i = 0; i < n; i++) {
  const intentos: Punto[] = [[p[0] + dx, p[1] + dz], [p[0] + dx, p[1]], [p[0], p[1] + dz]];
  const siguiente = intentos.find(q => (q[0] !== p[0] || q[1] !== p[1]) && libre(m, q));
  if (!siguiente) break;
  p = siguiente;
 }
 return p;
}

/** El punto del segmento a–b más cercano a p. */
function proyectar(p: Punto, a: Punto, b: Punto): Punto {
 const vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz;
 const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2)) : 0;
 return [a[0] + vx * t, a[1] + vz * t];
}

/** Saca p de los postes y de las paredes que pisa, hasta quedar justo a su radio. Con `y`, no de las paredes que quedan por debajo de los pies, ni de lo que hay en la calle desde bien alto. */
function empujar(m: Mundo, p: Punto, pared = RADIO, poste = RADIO_POSTE, y?: number): Punto {
 const pies = piesA(m, y);
 let q = p;
 for (let vez = 0; vez < 4; vez++) {
  const c = celdaDe(m, q), alto = sobreLaCalle(m, q, y), cuerpo = Math.min(pared, radioEn(m, q, pies));
  let tocado = false;
  const fuera = (de: Punto, radio: number) => {
   const dx = q[0] - de[0], dz = q[1] - de[1], d = Math.hypot(dx, dz);
   if (d >= radio) return;
   tocado = true;
   const r = radio + 1e-6; // un pelo más, para que el redondeo no lo deje dentro
   q = d > 1e-9 ? [de[0] + (dx / d) * r, de[1] + (dz / d) * r] : [de[0] + r, de[1]];
  };
  for (const s of c?.paredes ?? []) if (s.alto > pies + s.escalon && !fueraDeCaja(q, s.a, s.b, cuerpo)) fuera(proyectar(q, s.a, s.b), cuerpo);
  if (!alto) {
   for (const s of c?.vallas ?? []) if (!fueraDeCaja(q, s.a, s.b, pared)) fuera(proyectar(q, s.a, s.b), pared);
   for (const x of c?.postes ?? []) fuera(x, poste);
   for (const o of c?.obstaculos ?? []) fuera(o.p, o.r + poste - GROSOR_POSTE);
  }
  if (!tocado) break;
 }
 return q;
}

/** Una parte del cuerpo, de `radio` m, que iba de `antes` a `p`: fuera de paredes y postes, y sin colarse en un edificio. Con `y`, la altura de los pies, por encima de los más bajos sí pasa. */
export function apartar(m: Mundo, antes: Punto, p: Punto, radio: number, y?: number): Punto {
 const q = empujar(m, p, radio, radio + 0.06, y), pies = y === undefined ? y : y + AJUSTES.vertical.apoyo;
 return enEdificio(m, q, pies) && !enEdificio(m, antes, pies) ? antes : q;
}
/** El sitio más cercano a p donde cabe de pie el jugador. Con `y`, la altura de los pies, en un tejado. */
export function sitioDePie(m: Mundo, p: Punto, y?: number): Punto {
 const alto = y !== undefined && sobreLaCalle(m, p, y), cerca = empujar(m, p, RADIO, RADIO_POSTE, y);
 const vale = (q: Punto) => libre(m, q, true, y) && (alto ? enTejado(m, q, y!) : !pegadoAPoste(m, q, RADIO_POSTE) && !cruzaValla(m, p, q));
 if (vale(cerca)) return cerca;
 for (let r = 0.25; r <= 6; r += 0.25) for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, q: Punto = [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r]; if (vale(q)) return q; }
 return p;
}

/**
 * Mueve el cuerpo del jugador: como mover, pero también choca con los postes y se desliza a lo largo de cualquier pared
 * o alrededor del poste (mover solo prueba en x y en z, y en una fachada torcida avanza a tirones). Con `y`, la altura de los pies, anda por encima de los edificios más bajos.
 */
export function moverCuerpo(m: Mundo, desde: Punto, delta: Punto, y?: number): Punto {
 const n = Math.max(1, Math.ceil(Math.hypot(delta[0], delta[1]) / PASO_CUERPO));
 // Un obstáculo junto a una pared (una mesa de terraza): el empujón de uno mete en la otra, y el paso de reserva no puede
 // entonces colarse a través del obstáculo. Quien ya está dentro (le ha llegado encima) sí puede andar para salir.
 const dentro = (q: Punto) => estorbo(m, q, RADIO_POSTE - GROSOR_POSTE);
 let p: Punto = [desde[0], desde[1]];
 const vale = (q: Punto) => libre(m, q, true, y) && (sobreLaCalle(m, q, y) || (!pegadoAPoste(m, q, RADIO_POSTE) && (!dentro(q) || dentro(p))));
 for (let i = 0; i < n; i++) {
  // En el borde del barrio (o en un rincón) el empujón no basta: como mover, se prueba solo en x y luego solo en z.
  const dx = delta[0] / n, dz = delta[1] / n;
  const q = empujar(m, [p[0] + dx, p[1] + dz], RADIO, RADIO_POSTE, y);
  const siguiente = vale(q) ? q : ([[p[0] + dx, p[1]], [p[0], p[1] + dz]] as Punto[]).find(r => (r[0] !== p[0] || r[1] !== p[1]) && vale(r));
  if (!siguiente) break;
  p = siguiente;
 }
 return p;
}

/** Junto a una calle: a 6 m o menos de su borde y con paso libre en línea recta hasta su eje (no un patio ni detrás de un muro). */
function juntoACalle(m: Mundo, p: Punto): boolean {
 for (const s of celdaDe(m, p)?.calles ?? []) {
  const q = proyectar(p, s.a, s.b), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (d > s.r + JUNTO_A_CALLE) continue;
  // Paso libre hasta el eje mismo: la franja de una calle puede invadir un patio si su ancho es una estimación.
  let paso = libre(m, q);
  for (let k = PASO / 2; k < d && paso; k += PASO / 2) paso = libre(m, [p[0] + ((q[0] - p[0]) / d) * k, p[1] + ((q[1] - p[1]) / d) * k]);
  if (paso) return true;
 }
 return false;
}

/**
 * El punto de acera más cercano a p desde el que se puede llegar a una calle: libre, fuera de la calzada,
 * a 1 m o más de un poste, sin nada encima y junto a una calle.
 * Busca en anillos de 0,5 m hasta 40 m. Si no hay ninguno (un patio cerrado, muy fuera de la zona), null: ahí no se baja.
 */
export function puntoDeAcera(m: Mundo, p: Punto): Punto | null {
 for (const q of puntosDeAcera(m, p, ACERA.maximo)) return q;
 return null;
}

/** Los puntos de acera como los de puntoDeAcera hasta `maximo` metros, del más cercano al más lejano. */
export function* puntosDeAcera(m: Mundo, p: Punto, maximo: number): Generator<Punto> {
 const vale = (q: Punto) => libre(m, q) && !sobreCalzada(m, q) && !pegadoAPoste(m, q, JUNTO_A_POSTE) && juntoACalle(m, q) && recintoEn(m, q) === null && !estorbo(m, q, 0.3);
 if (vale(p)) yield [p[0], p[1]];
 for (let r = ACERA.anillo; r <= maximo + 1e-9; r += ACERA.anillo)
  for (let k = 0; k < ACERA.angulos; k++) {
   const a = (k / ACERA.angulos) * 2 * Math.PI;
   const q: Punto = [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r];
   if (vale(q)) yield q;
  }
}

/** Con `y`, solo los edificios cuyo tejado queda por encima. */
function enEdificio(m: Mundo, p: Punto, y?: number): boolean {
 const c = celdaDe(m, p);
 if (c) for (let k = 0; k < c.edificios.length; k++) if (enPlanta(c, k, p) && (y === undefined || tejado(m, c.edificios[k]) > y)) return true;
 return false;
}

/** Cuántos metros se ve desde `desde` en dirección a `hacia` antes de topar con un edificio (como mucho `max`). */
export function vistaLibre(m: Mundo, desde: Punto, hacia: Punto, max = VISTA.maximo): number {
 const dx = hacia[0] - desde[0], dz = hacia[1] - desde[1], l = Math.hypot(dx, dz);
 if (l === 0) return 0;
 for (let d = VISTA.paso; d <= max; d += VISTA.paso)
  if (enEdificio(m, [desde[0] + (dx / l) * d, desde[1] + (dz / l) * d])) return d - VISTA.paso;
 return max;
}

/** Como vistaLibre, pero un edificio solo tapa si su tejado pasa de la línea entre los ojos de los dos. `yDesde`, `yHacia`: la altura de los pies. */
export function vistaLibreAlta(m: Mundo, desde: Punto, yDesde: number, hacia: Punto, yHacia: number, max = VISTA.maximo): number {
 if (m.techo) return vistaLibre(m, desde, hacia, max);
 const dx = hacia[0] - desde[0], dz = hacia[1] - desde[1], l = Math.hypot(dx, dz);
 if (l === 0) return 0;
 const paso = l < VISTA.paso ? l / 32 : VISTA.paso; // casi en la misma vertical: el borde del tejado puede estar en medio
 for (let d = paso; d <= max; d += paso)
  if (enEdificio(m, [desde[0] + (dx / l) * d, desde[1] + (dz / l) * d], yDesde + OJOS + ((yHacia - yDesde) / l) * d)) return d - paso;
 return max;
}

/**
 * El ancho de fachada a fachada de la calle más cercana a p (la mediana de tres cortes, para que un cruce no cuente como
 * calle anchísima), hasta 40 m; 0 si no hay ninguna a mano.
 */
export function anchoCalle(m: Mundo, p: Punto): number {
 let mejor: { q: Punto; u: Punto; d: number } | null = null;
 for (const s of celdaDe(m, p)?.calles ?? []) {
  const q = proyectar(p, s.a, s.b), d = Math.hypot(q[0] - p[0], q[1] - p[1]), l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
  if (l > 0 && (!mejor || d < mejor.d)) mejor = { q, u: [(s.b[0] - s.a[0]) / l, (s.b[1] - s.a[1]) / l], d };
 }
 if (!mejor) return 0;
 const { q, u } = mejor;
 return [-7, 0, 7].map(k => {
  const c: Punto = [q[0] + u[0] * k, q[1] + u[1] * k];
  return vistaLibre(m, c, [c[0] - u[1], c[1] + u[0]], 20) + vistaLibre(m, c, [c[0] + u[1], c[1] - u[0]], 20);
 }).sort((a, b) => a - b)[1];
}

export const pegadoAPoste = (m: Mundo, p: Punto, radio = POSTE) => !!celdaDe(m, p)?.postes.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < radio);

/** Cuántos de `focos` caben en el encuadre (a ≤ `semi` rad de la línea p→c) y no los tapa un edificio. */
function focosVisibles(m: Mundo, p: Punto, c: Punto, focos: Punto[], semi: number): number {
 const vx = c[0] - p[0], vz = c[1] - p[1];
 let n = 0;
 for (const f of focos) {
  const fx = f[0] - p[0], fz = f[1] - p[1], d = Math.hypot(fx, fz);
  if (d > VISTA.maximo || Math.abs(Math.atan2(vx * fz - vz * fx, vx * fx + vz * fz)) > semi) continue;
  if (vistaLibre(m, p, f, d) >= d - VISTA.paso) n++;
 }
 return n;
}

/**
 * Dónde ponerse para ver un cruce: un punto de acera a 6–25 m, a 2 m o más de cualquier poste, desde el que se ve el cruce.
 * Gana el que deja ver más `focos` (sus semáforos) dentro de un encuadre de ±`semi` rad;
 * a igualdad, el que ve más lejos más allá del cruce (mirando a lo largo de una calle, no a una fachada);
 * y a igualdad, el más cercano. Si no hay ninguno, la acera más cercana (y si tampoco, el propio cruce).
 * `ojo` dice desde dónde se mira estando en p (la cámara va detrás del muñeco); null si ahí la cámara no cabe.
 */
export function poseCruce(m: Mundo, cruce: Punto, focos: Punto[] = [], semi = Math.PI, ojo: (p: Punto, rumbo: number) => Punto | null = p => p): { p: Punto; rumbo: number } {
 let mejor: Punto | null = null, mejorNota = -Infinity;
 for (let r = VISTA.rMin; r <= VISTA.rMax; r++)
  for (let k = 0; k < ACERA.angulos; k++) {
   const a = (k / ACERA.angulos) * 2 * Math.PI;
   const p: Punto = [cruce[0] + Math.cos(a) * r, cruce[1] + Math.sin(a) * r];
   if (!libre(m, p) || sobreCalzada(m, p) || pegadoAPoste(m, p) || recintoEn(m, p) !== null) continue;
   const mas = vistaLibre(m, p, cruce, r + VISTA.maximo) - r;
   if (mas < 0) continue; // el cruce queda tapado
   const o = ojo(p, rumboHacia(p, cruce));
   if (!o) continue;
   // La cámara mira en la dirección del cruce, en paralelo a la línea desde p.
   const nota = focosVisibles(m, o, [o[0] + cruce[0] - p[0], o[1] + cruce[1] - p[1]], focos, semi) * 1000 + mas;
   if (nota > mejorNota) { mejor = p; mejorNota = nota; }
  }
 const p = mejor ?? puntoDeAcera(m, cruce) ?? [cruce[0], cruce[1]];
 return { p, rumbo: Math.hypot(p[0] - cruce[0], p[1] - cruce[1]) > 0.5 ? rumboHacia(p, cruce) : 0 };
}

/**
 * Dónde bajar desde el aire al tocar `punto` (una calle, un tejado…): a la acera más cercana, mirando hacia el punto;
 * si el punto ya es acera, ahí mismo con `rumbo`. Si así se quedaría ante una pared (lo normal al tocar un tejado: el
 * punto está detrás de la fachada), mira a lo largo de la calle. null si no hay acera a mano.
 */
export function bajadaHacia(m: Mundo, punto: Punto, rumbo: number): { p: Punto; rumbo: number } | null {
 const p = puntoDeAcera(m, punto);
 if (!p) return null;
 const r = Math.hypot(p[0] - punto[0], p[1] - punto[1]) > 1 ? rumboHacia(p, punto) : rumbo;
 const delante = vistaLibre(m, p, [p[0] + Math.sin(r), p[1] + Math.cos(r)], VISTA.minimo);
 return delante < VISTA.minimo ? bajadaALaCalle(m, p, rumbo) : { p, rumbo: r };
}

const RUMBOS = 72; // cada 5°: a lo largo de una calle torcida, un rayo de 15° de error ya choca con la fachada

/**
 * Dónde bajar con «Bajar a la calle» y la vista acercada: a la acera más cercana a lo que se mira, mirando a lo largo de
 * la calle. Lo mirado suele caer dentro de una manzana, y mirar hacia allí dejaría ante una pared a un metro. Entre las
 * direcciones que ven casi tan lejos como la mejor (el 80 %), la más parecida a `rumbo` (el de la vista aérea).
 * null si no hay acera a mano.
 */
export function bajadaALaCalle(m: Mundo, punto: Punto, rumbo: number): { p: Punto; rumbo: number } | null {
 const p = puntoDeAcera(m, punto);
 if (!p) return null;
 const vistas = Array.from({ length: RUMBOS }, (_, k) => {
  const a = angulo(Math.sin((k / RUMBOS) * 2 * Math.PI), Math.cos((k / RUMBOS) * 2 * Math.PI));
  return { a, v: vistaLibre(m, p, [p[0] + Math.sin(a), p[1] + Math.cos(a)]) };
 });
 const mejor = Math.max(...vistas.map(x => x.v));
 const giro = (a: number) => Math.abs(Math.atan2(Math.sin(a - rumbo), Math.cos(a - rumbo)));
 const elegida = vistas.filter(x => x.v >= 0.8 * mejor).reduce((x, y) => (giro(y.a) < giro(x.a) ? y : x));
 return { p, rumbo: elegida.a };
}

export function rumboHacia(desde: Punto, hasta: Punto): number {
 return angulo(hasta[0] - desde[0], hasta[1] - desde[1]);
}

/**
 * Añade al mundo lo que estorba el paso sin ser poste: el cuerpo lo rodea (empujar), pero no cuenta para pegar pósteres ni para
 * elegir dónde se baja a la calle. Puede llegar con el juego en marcha: quien quede dentro sale al primer paso.
 */
export function ponerObstaculos(m: Mundo, lista: Obstaculo[]): void {
 // En todas las celdas desde las que un cuerpo puede tocarlo: empujar solo mira la celda en la que está el cuerpo.
 for (const o of lista) { const r = o.r + 0.5; enCeldas(m.celdas, [o.p[0] - r, o.p[1] - r], [o.p[0] + r, o.p[1] + r], c => (c.obstaculos ??= []).push(o)); }
}

/** ¿Hay un obstáculo a menos de `holgura` m de p (de su borde)? Para quien elige por dónde andar: chocar, se choca en moverCuerpo. */
export function estorbo(m: Mundo, p: Punto, holgura: number): boolean {
 return !!celdaDe(m, p)?.obstaculos?.some(o => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < o.r + holgura);
}
