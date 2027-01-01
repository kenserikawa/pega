// Qué pared toca: la que se propone para el póster y la zona donde se pinta. Así nadie tiene que adivinar dónde se puede.
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { esAlta, seSolapanEnAlto, medidas, type Pieza } from './graffiti.ts';
import { alcanza } from './extintor.ts';
import { conSitioDetras, type Encuadre } from './camara.ts';
import { alturaPiso, cabeCamara, clave, cruzaValla, edificiosAlrededor, estorbo, libre, type Mundo, OJOS, pegadoAPoste, puntosDeAcera, RADIO_POSTE, sobreCalzada, tejado, vistaLibre, vistaLibreAlta } from './mundo.ts';
import { ALCANCE, aLaVistaSinEscaleras, altoDePared, enMundo, franjasDe, MARGEN, type Medidas, pieDe, type Sitio, sitioTocado, susTramos, type Tramo } from './pared.ts';
import { puntoDe, type Rayo, type SitioObjeto } from './superficies.ts';
import { esMuro } from './soportes.ts';
import type { Tam } from './tamano.ts';
import { buscarAndando } from './patrulla.ts';
import { nivelesDe, seguido } from './vertical.ts';

const CADA = 0.25;          // cada cuánto se prueba a lo largo de una pared
const ALTURA_POSTER = 1.5;  // sobre la acera: a la altura de los ojos, más o menos
const ANDANDO_MAX = 40;
const A_LA_VISTA = 20;      // con el extintor, hasta aquí se dice que el chorro no llega; más allá, que se acerque
/** A qué distancia de la pared se está al pintar. */
export const FRENTE = 1.2;
const DE_LOS_PIES = 2.5;    // m: en un tejado, lo más lejos de los pies, hacia arriba o hacia abajo, que queda el centro de la zona
const CELDA_MUNDO = 20;     // la rejilla de mundo.ts

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

type Toque = { t: Tramo; s: number; p: Punto; metros: number };

/** A más de ALCANCE solo cuenta lo que se tiene delante: a menos de 45° de la mirada. */
const DELANTE = Math.cos(Math.PI / 4);

/**
 * Los puntos de pared a 4 m o menos (o a `alcance`) que se tienen delante, sin nada en medio, del más cercano al más lejano. Con `rumbo`,
 * primero los de la pared a la que se mira, desde donde se mira.
 */
function* aMano(m: Mundo, desde: Punto, rumbo?: number, alcance = ALCANCE): Generator<Toque> {
 const edificios = new Set<Edificio>(), c = (v: number) => Math.floor(v / CELDA_MUNDO);
 for (let i = c(desde[0] - alcance); i <= c(desde[0] + alcance); i++)
  for (let j = c(desde[1] - alcance); j <= c(desde[1] + alcance); j++)
   for (const e of m.celdas.get(clave(i, j))?.edificios ?? []) edificios.add(e);
 const toques: Toque[] = [];
 const ve: Punto | null = rumbo === undefined ? null : [Math.sin(rumbo), Math.cos(rumbo)];
 let mirada: { t: Tramo; p: Punto; d: number } | null = null;
 for (const e of edificios) for (const t of susTramos(e, m.terreno)) {
  const vx = desde[0] - t.a[0], vz = desde[1] - t.a[1];
  const fuera = vx * t.normal[0] + vz * t.normal[1];
  if (fuera <= 0 || fuera > alcance) continue;
  const ux = (t.b[0] - t.a[0]) / t.largo, uz = (t.b[1] - t.a[1]) / t.largo, s0 = vx * ux + vz * uz;
  const de = ve ? -(ve[0] * t.normal[0] + ve[1] * t.normal[1]) : 0;
  if (ve && de > 1e-6) {
   const d = fuera / de, s = s0 + (ve[0] * ux + ve[1] * uz) * d;
   if (s >= 0 && s <= t.largo && (!mirada || d < mirada.d)) mirada = { t, p: [t.a[0] + ux * s, t.a[1] + uz * s], d };
  }
  const medio = Math.sqrt(alcance * alcance - fuera * fuera);
  const probar = (s: number) => { const p: Punto = [t.a[0] + ux * s, t.a[1] + uz * s]; const metros = lejos(desde, p); if (metros <= ALCANCE || !ve || (p[0] - desde[0]) * ve[0] + (p[1] - desde[1]) * ve[1] > metros * DELANTE) toques.push({ t, s, p, metros }); };
  if (s0 > 0 && s0 < t.largo) probar(s0);
  for (let k = Math.max(0, Math.ceil((s0 - medio) / CADA)); k * CADA <= Math.min(t.largo, s0 + medio); k++) probar(k * CADA);
 }
 const orden = (x: Toque) => (mirada && x.t === mirada.t ? lejos(x.p, mirada.p) - 1000 : x.metros);
 toques.sort((a, b) => orden(a) - orden(b));
 for (const x of toques) {
  const delante: Punto = [x.p[0] + x.t.normal[0] * 0.1, x.p[1] + x.t.normal[1] * 0.1], d = lejos(desde, delante);
  if (vistaLibre(m, desde, delante, d) === d && !cruzaValla(m, desde, delante)) yield x;
 }
}

/**
 * Lo mismo estando en un tejado a la altura `y`: las paredes que suben por encima, a `alcance` o menos, y las que acaban en él, a FRENTE o
 * menos de su borde y estando a cualquiera de los dos lados. Solo tapa la vista lo que pasa de los ojos.
 */
function* aManoEnAlto(m: Mundo, desde: Punto, y: number, rumbo?: number, alcance = ALCANCE): Generator<Toque> {
 const toques: Toque[] = [], ve: Punto | null = rumbo === undefined ? null : [Math.sin(rumbo), Math.cos(rumbo)];
 let mirada: { t: Tramo; p: Punto; d: number } | null = null;
 for (const e of edificiosAlrededor(m, desde, alcance)) {
  const techo = tejado(m, e), sube = techo > y + AJUSTES.vertical.apoyo, hasta = sube ? alcance : FRENTE;
  if (techo <= y - 1) continue;
  for (const t of susTramos(e, m.terreno)) {
   const vx = desde[0] - t.a[0], vz = desde[1] - t.a[1], fuera = vx * t.normal[0] + vz * t.normal[1];
   if (Math.abs(fuera) > hasta || (sube && fuera <= 0)) continue;
   const ux = (t.b[0] - t.a[0]) / t.largo, uz = (t.b[1] - t.a[1]) / t.largo, s0 = vx * ux + vz * uz;
   const d = ve ? -fuera / (ve[0] * t.normal[0] + ve[1] * t.normal[1]) : -1;
   if (ve && d > 0 && d < Infinity) {
    const s = s0 + (ve[0] * ux + ve[1] * uz) * d;
    if (s >= 0 && s <= t.largo && (!mirada || d < mirada.d)) mirada = { t, p: [t.a[0] + ux * s, t.a[1] + uz * s], d };
   }
   const medio = Math.sqrt(hasta * hasta - fuera * fuera), probar = (s: number) => { const p: Punto = [t.a[0] + ux * s, t.a[1] + uz * s]; toques.push({ t, s, p, metros: lejos(desde, p) }); };
   if (s0 > 0 && s0 < t.largo) probar(s0);
   for (let k = Math.max(0, Math.ceil((s0 - medio) / CADA)); k * CADA <= Math.min(t.largo, s0 + medio); k++) probar(k * CADA);
  }
 }
 const orden = (x: Toque) => (mirada && x.t === mirada.t ? lejos(x.p, mirada.p) - 1000 : x.metros);
 toques.sort((a, b) => orden(a) - orden(b));
 for (const x of toques) {
  // A 10 cm de la pared, del lado del tejado que se pisa.
  const lado = altoDePared(x.t, x.s) + pieDe(x.t, x.s) > y + AJUSTES.vertical.apoyo ? 0.1 : -0.1, ante: Punto = [x.p[0] + x.t.normal[0] * lado, x.p[1] + x.t.normal[1] * lado], d = lejos(desde, ante);
  if (vistaLibreAlta(m, desde, y, ante, y, d) === d) yield x;
 }
}

/** ¿Hay una reja entre `desde` y la pared, ahí? */
function tras(m: Mundo, desde: Punto, sitio: Sitio): boolean {
 const { centro } = enMundo(sitio.tramo, sitio.s, sitio.y, 0.02);
 return cruzaValla(m, desde, [centro[0], centro[2]]);
}

export function posterAMano(m: Mundo, desde: Punto, tam?: Tam): { sitio: Sitio; metros: number } | null {
 for (const x of aMano(m, desde)) {
  const sitio = sitioTocado(m, desde, [x.p[0], (x.t.terreno ?? m.terreno).cota(...x.p) + ALTURA_POSTER, x.p[1]], x.t.normal, tam);
  if (!sitio || typeof sitio === 'string') continue;
  // Al no caber donde se tocó, se corre a lo largo de la pared: que siga estando a mano.
  const { a, b, largo } = sitio.tramo, k = sitio.s / largo;
  const metros = lejos(desde, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
  if (metros <= ALCANCE && !tras(m, desde, sitio)) return { sitio, metros };
 }
 return null;
}

/**
 * Dónde pegar el póster: la pared más cercana a 4 m o menos (`camino` null) o la primera a la que se llega andando, con el
 * camino hasta tenerla a mano; `metros`, lo que falta. null si no hay ninguna a 40 m.
 */
export function paredParaPoster(m: Mundo, desde: Punto, tam?: Tam): { sitio: Sitio; metros: number; camino: Punto[] | null } | null {
 const aqui = posterAMano(m, desde, tam);
 if (aqui) return { ...aqui, camino: null };
 let hallada: { sitio: Sitio } | null = null;
 const g = buscarAndando(m, desde, ANDANDO_MAX, p => !!(hallada = posterAMano(m, p, tam)));
 let paso = g.next();
 while (!paso.done) paso = g.next();
 return paso.value && hallada ? { sitio: (hallada as { sitio: Sitio }).sitio, metros: paso.value.metros, camino: paso.value.camino } : null;
}

/** La pose de llegada, corrida lo justo para tener una pared a mano y sitio para la cámara; si no hay dónde, la misma. */
export function conParedAMano(m: Mundo, pose: { p: Punto; rumbo: number }, e: Encuadre): { p: Punto; rumbo: number } {
 const fin = paredParaPoster(m, pose.p)?.camino?.at(-1);
 const sitios = function* () { yield pose.p; if (fin) yield fin; yield* puntosDeAcera(m, pose.p, 12); };
 for (const p of sitios()) {
  if (!posterAMano(m, p)) continue;
  const q = conSitioDetras(m, { p, rumbo: pose.rumbo }, e);
  if (posterAMano(m, q.p)) return q;
 }
 return pose;
}

/** A cuántos metros de la pared se planta la cámara: a `distancia` o, si ahí hay otro edificio, lo más lejos que quepa; null si no cabe ni a FRENTE. */
function sitioCamara(m: Mundo, sitio: Sitio, distancia: number): number | null {
 const { centro, normal: n } = enMundo(sitio.tramo, sitio.s, sitio.y, 0);
 for (let d = distancia; d > FRENTE; d -= 0.1) if (cabeCamara(m, [centro[0] + n[0] * d, centro[2] + n[1] * d], centro[1], 0.2)) return d;
 const d = Math.min(FRENTE, distancia);
 return cabeCamara(m, [centro[0] + n[0] * d, centro[2] + n[1] * d], centro[1], 0.2) ? d : null;
}

/** Un número de metros, al centímetro por debajo. */
const alCm = (x: number) => Math.floor(x * 100 + 1e-6) / 100;

export type NoPintar = 'lejos' | 'no-cabe' | 'sin-hueco';

/** ¿Pisa la pieza `p` algo de `ancho` × `alto` con el centro en (`s`, `y`)? Tocarse no es pisarse. */
const pisaPieza = (p: Pieza, s: number, y: number, ancho: number, alto: number) =>
 Math.abs(p.s - s) < (ancho + medidas(p).ancho) / 2 - 1e-6 && seSolapanEnAlto(p, y, alto - 2e-6);

/**
 * La zona donde se pintaría desde aquí (de 2 × 1,5 m a 3 × 1,9 m, lo que dé la pared y la cámara vea entero), o por qué no
 * se puede: sin pared a mano, sin sitio en ella o sin hueco delante para la cámara. `pide` dice a cuántos metros se planta
 * esta para cada tamaño. Con `rumbo`, manda la pared a la que se mira. Si pisaría una pieza, se retoma esa.
 * Una pieza alta, la del extintor, ni se retoma ni se pisa.
 * `fija`: siempre la mínima. `nivel`: cuántas plantas por encima de la calle; lo de los demás niveles ni se retoma ni estorba.
 * `enAlto`: la altura del tejado que se pisa. Manda sobre `nivel`, que se cuenta desde la acera y en cuesta cae lejos de los pies: en las paredes que
 * acaban en ese tejado, la planta de debajo del borde, contada desde arriba; en las que suben más, lo que queda delante. Sin salirse del tejado.
 */
export function zonaParaPintar(m: Mundo, desde: Punto, piezas: Pieza[], pide: (zona: Medidas) => number = () => FRENTE, rumbo?: number, fija = false, nivel = 0, enAlto?: number): { sitio: Sitio; pieza: Pieza | null } | NoPintar {
 const { alto, anchoMax, altoMax } = AJUSTES.zona, { planta, apoyo } = AJUSTES.vertical;
 /** Dónde empieza la zona, sobre la acera, a `s` metros del principio del tramo. */
 const abajoEn = (t: Tramo, s: number) => {
  if (enAlto === undefined) return AJUSTES.zona.abajo + nivel * planta;
  const pies = enAlto - pieDe(t, s), pared = altoDePared(t, s);
  return AJUSTES.zona.abajo + (pared > pies + apoyo ? pies : pared - planta);
 };
 const cabeEn = (t: Tramo, s: number) => (enAlto === undefined ? !nivel || nivel < nivelesDe(t, s) : abajoEn(t, s) >= AJUSTES.zona.abajo - 1e-9 && altoDePared(t, s) >= abajoEn(t, s) + alto);
 /** En un tejado, que la zona no quede lejos de los pies y haya dónde ponerse sin salirse de él. */
 const alcanzable = (q: Sitio) => enAlto === undefined || (Math.abs(pieDe(q.tramo, q.s) + q.y - enAlto) <= DE_LOS_PIES && pieEnTejado(m, q, desde, enAlto) !== null);
 let motivo: NoPintar = 'lejos';
 sitios: for (const x of enAlto === undefined ? aMano(m, desde, rumbo) : aManoEnAlto(m, desde, enAlto, rumbo)) {
  if (motivo === 'lejos') motivo = 'no-cabe';
  // La base de un monumento es más estrecha que una fachada: vale entera.
  const ancho = esMuro(x.t.edificio) && !fija ? Math.min(AJUSTES.zona.ancho, alCm(x.t.largo - 2 * MARGEN - 0.005)) : AJUSTES.zona.ancho, hueco = ancho / 2 + MARGEN;
  if (x.t.largo < 2 * hueco || (!nivel && enAlto === undefined && x.t.altura < abajoEn(x.t, x.s) + alto)) continue;
  // El trozo de fachada de una escalera de incendios no se pinta: la zona se queda a un lado.
  const franjas = franjasDe(m, x.t), pisa = (q: number, mide: number) => franjas.some(([a, b]) => q + mide / 2 > a + 1e-9 && q - mide / 2 < b - 1e-9);
  const vista = aLaVistaSinEscaleras(m, x.t, x.s, anchoMax + 2 * MARGEN, enAlto === undefined ? undefined : pieDe(x.t, x.s) + abajoEn(x.t, x.s));
  if (!vista) continue;
  if (vista[1] - vista[0] < 2 * hueco - 1e-9) continue;
  const s = Math.min(vista[1] - hueco, Math.max(vista[0] + hueco, x.s));
  if (!cabeEn(x.t, s)) continue;
  const y = abajoEn(x.t, s) + alto / 2;
  if (sitioCamara(m, { tramo: x.t, s, y }, FRENTE) === null) { motivo = 'sin-hueco'; continue; }
  // Una pieza anterior a la escalera que la pisa no se retoma ni quita sitio: lo nuevo va encima.
  const deAqui = piezas.filter(p => p.edificio === x.t.edificio && p.tramo === x.t.indice && !pisa(p.s, medidas(p).ancho));
  const altas = deAqui.filter(esAlta), suyas = deAqui.filter(p => !esAlta(p) && seSolapanEnAlto(p, y));
  let pieza: Pieza | null = null;
  for (const p of suyas) {
   if (Math.abs(p.s - s) >= (ancho + medidas(p).ancho) / 2) continue;
   if (!pieza || Math.abs(p.s - s) <= Math.abs(pieza.s - s)) pieza = p; // en el mismo sitio, la de encima
  }
  // Encima de una alta no se pinta, ni retomando lo que quedó debajo: se prueba más allá.
  const toca = pieza ? { s: pieza.s, y: pieza.y, ...medidas(pieza) } : { s, y, ancho, alto };
  if (altas.some(p => pisaPieza(p, toca.s, toca.y, toca.ancho, toca.alto))) { motivo = 'sin-hueco'; continue; }
  if (pieza || fija) {
   const sitio: Sitio = { tramo: x.t, ...toca };
   if (!alcanzable(sitio)) { motivo = 'sin-hueco'; continue; }
   return { sitio, pieza };
  }
  // La mínima cabe: crece hasta la máxima sin salirse de lo que se ve de la pared ni pisar las piezas de al lado.
  let [izq, der] = vista;
  for (const p of [...suyas, ...altas.filter(a => seSolapanEnAlto(a, y))]) {
   const medio = medidas(p).ancho / 2 - MARGEN;
   if (p.s < s) izq = Math.max(izq, p.s + medio); else der = Math.min(der, p.s - medio);
  }
  const suyo = Math.max(ancho, Math.min(anchoMax, alCm(der - izq - 2 * MARGEN)));
  // Y sin que la cámara, para verla entera, tenga que ponerse donde no cabe: si no, encoge hacia la mínima.
  for (let k = 10; k >= 0; k--) {
   const suAncho = alCm(ancho + ((suyo - ancho) * k) / 10), medio = suAncho / 2 + MARGEN, donde = Math.min(der - medio, Math.max(izq + medio, x.s));
   // En cuesta, correrse a un lado puede dejar el tejado más cerca.
   if (!cabeEn(x.t, donde)) { if (k) continue; continue sitios; }
   const abajo = abajoEn(x.t, donde);
   // Una alta que empiece por encima le pone techo.
   const encima = altas.filter(p => Math.abs(p.s - donde) < (suAncho + medidas(p).ancho) / 2 - 1e-6).map(p => p.y - medidas(p).alto / 2).filter(base => base >= abajo + alto - 1e-6);
   const suAlto = Math.max(alto, Math.min(altoMax, alCm(Math.min(nivel || enAlto !== undefined ? altoDePared(x.t, donde) : x.t.altura, ...encima) - abajo)));
   const mide = { ancho: suAncho, alto: alCm(alto + ((suAlto - alto) * k) / 10) }, sitio: Sitio = { tramo: x.t, s: donde, y: abajo + mide.alto / 2, ...mide };
   if (k && sitioCamara(m, sitio, pide(mide)) !== pide(mide)) continue;
   if (alcanzable(sitio)) return { sitio, pieza: null };
   if (!k) motivo = 'sin-hueco';
  }
 }
 return motivo;
}

/** El trozo de `en` (metros del tramo) al que llega el chorro desde ahí sin una reja ni una esquina en medio, siguiendo la pared a los dos lados de `s`. */
function aTiro(m: Mundo, desde: Punto, t: Tramo, s: number, en: readonly [number, number]): [number, number] {
 const [ux, uz] = [(t.b[0] - t.a[0]) / t.largo, (t.b[1] - t.a[1]) / t.largo];
 const llega = (q: number) => { const p: Punto = [t.a[0] + ux * q + t.normal[0] * 0.05, t.a[1] + uz * q + t.normal[1] * 0.05], d = lejos(desde, p); return !cruzaValla(m, desde, p) && vistaLibre(m, desde, p, d) === d; };
 const hasta = (fin: number) => { const signo = Math.sign(fin - s); let q = s; while (q !== fin) { const x = Math.abs(fin - q) <= 0.1 ? fin : q + signo * 0.1; if (!llega(x)) break; q = x; } return q; };
 return llega(s) ? [hasta(en[0]), hasta(en[1])] : [s, s];
}

/**
 * La zona alta, la del extintor, con el chorro cayendo a `impacto` metros sobre la acera: de 2 a 6 m de ancho y de 2,4 a 6 de
 * alto, bajo el alero y el alcance, a la altura del chorro. No tapa ni una pieza de lata (va al hueco libre, debajo o encima, o se
 * estrecha) ni otra alta; si el chorro da en una alta, se retoma esa. Lo que queda tras una reja o una esquina, vista desde donde se está, no entra. No mira la cámara. `'alto'`: el chorro no llega, por alta o por lejos.
 */
export function zonaParaExtintor(m: Mundo, desde: Punto, piezas: Pieza[], impacto: number, rumbo?: number): { sitio: Sitio; pieza: Pieza | null } | NoPintar | 'alto' {
 const { abajo: ABAJO, ancho: ANCHO } = AJUSTES.zona, { alcance, altoMin, altoMax, anchoMax } = AJUSTES.extintor;
 let motivo: NoPintar = 'lejos', hay = false;
 for (const x of aMano(m, desde, rumbo, alcance)) {
  hay = true;
  if (!alcanza(impacto)) return 'alto';
  if (motivo === 'lejos') motivo = 'no-cabe';
  const ancho = esMuro(x.t.edificio) ? Math.min(ANCHO, alCm(x.t.largo - 2 * MARGEN - 0.005)) : ANCHO, hueco = ancho / 2 + MARGEN;
  if (x.t.largo < 2 * hueco) continue;
  const franjas = franjasDe(m, x.t), pisa = (q: number, mide: number) => franjas.some(([a, b]) => q + mide / 2 > a + 1e-9 && q - mide / 2 < b - 1e-9);
  const entera = aLaVistaSinEscaleras(m, x.t, x.s, anchoMax + 2 * MARGEN);
  if (!entera || entera[1] - entera[0] < 2 * hueco - 1e-9) continue;
  const vista = aTiro(m, desde, x.t, Math.max(entera[0], Math.min(entera[1], x.s)), entera);
  if (vista[1] - vista[0] < 2 * hueco - 1e-9) { motivo = 'sin-hueco'; continue; }
  const s = Math.min(vista[1] - hueco, Math.max(vista[0] + hueco, x.s));
  const deAqui = piezas.filter(p => p.edificio === x.t.edificio && p.tramo === x.t.indice && !pisa(p.s, medidas(p).ancho));
  const altas = deAqui.filter(esAlta), bajas = deAqui.filter(p => !esAlta(p));
  let pieza: Pieza | null = null;
  for (const p of altas) {
   if (Math.abs(p.s - s) >= (ancho + medidas(p).ancho) / 2 || Math.abs(p.y - impacto) > medidas(p).alto / 2 + 1e-6) continue;
   if (!pieza || Math.abs(p.s - s) <= Math.abs(pieza.s - s)) pieza = p;
  }
  if (pieza) {
   // Se retoma entera o nada: si una reja o una esquina deja fuera una parte, desde aquí no se sigue.
   const borde = medidas(pieza).ancho / 2, suya = [pieza.s - borde, pieza.s + borde] as const, llega = aTiro(m, desde, x.t, pieza.s, suya);
   if (llega[0] !== suya[0] || llega[1] !== suya[1]) { motivo = 'sin-hueco'; continue; }
   return { sitio: { tramo: x.t, s: pieza.s, y: pieza.y, ...medidas(pieza) }, pieza };
  }
  // De la más ancha a la mínima, en diez pasos como la de la lata: la primera que cabe de alto sin pisar nada.
  const suyo = Math.max(ancho, Math.min(anchoMax, alCm(vista[1] - vista[0] - 2 * MARGEN)));
  for (let k = 10; k >= 0; k--) {
   const suAncho = alCm(ancho + ((suyo - ancho) * k) / 10), medio = suAncho / 2 + MARGEN, donde = Math.min(vista[1] - medio, Math.max(vista[0] + medio, x.s));
   const pared = altoDePared(x.t, donde), techo = Math.min(pared, alcance);
   // Cada pieza de lata de esta franja ocupa su trozo de altura: de los huecos que dejan y dan para la mínima, el del chorro o el más cercano.
   const ocupado = bajas.filter(p => Math.abs(p.s - donde) < (suAncho + medidas(p).ancho) / 2 - 1e-6)
    .map(p => [p.y - medidas(p).alto / 2, p.y + medidas(p).alto / 2]).sort((a, b) => a[0] - b[0]);
   let libre: [number, number] | null = null, falta = Infinity, desdeAqui = ABAJO;
   for (const [de, a] of [...ocupado, [techo, techo]]) {
    const hasta = Math.min(de, techo), lejosDe = Math.max(0, desdeAqui - impacto, impacto - hasta);
    if (alCm(hasta - desdeAqui) >= altoMin && lejosDe < falta - 1e-6) { libre = [desdeAqui, hasta]; falta = lejosDe; } // en empate, el de abajo
    desdeAqui = Math.max(desdeAqui, a);
   }
   if (!libre) { if (techo - ABAJO >= altoMin - 1e-6) motivo = 'sin-hueco'; continue; }
   const alto = alCm(Math.min(altoMax, libre[1] - libre[0]));
   const y = Math.min(libre[1] - alto, Math.max(libre[0], impacto - alto / 2)) + alto / 2;
   if (altas.some(p => pisaPieza(p, donde, y, suAncho, alto))) { motivo = 'sin-hueco'; continue; }
   return { sitio: { tramo: x.t, s: donde, y, ancho: suAncho, alto }, pieza: null };
  }
 }
 if (!hay && rumbo !== undefined && !aMano(m, desde, rumbo, A_LA_VISTA).next().done) return 'alto';
 return motivo;
}

/**
 * A qué altura sobre la acera daría el chorro: donde corta la mirada de la cámara (`ojo`) el plano de la pared que se tiene a mano. Si mira
 * más abajo que la zona, o no la mira, al pie de ella.
 */
export function impactoDe(m: Mundo, desde: Punto, { origen: o, dir: d }: Rayo, rumbo?: number): number {
 const { abajo } = AJUSTES.zona, x = aMano(m, desde, rumbo, AJUSTES.extintor.alcance).next().value as Toque | undefined;
 if (!x) return abajo;
 const { a, b, normal: n, largo } = x.t, va = -(d[0] * n[0] + d[2] * n[1]), k = ((o[0] - a[0]) * n[0] + (o[2] - a[1]) * n[1]) / va;
 if (va <= 1e-6 || k <= 0) return abajo;
 const s = ((o[0] + d[0] * k - a[0]) * (b[0] - a[0]) + (o[2] + d[2] * k - a[1]) * (b[1] - a[1])) / largo;
 return Math.max(abajo, o[1] + d[1] * k - pieDe(x.t, Math.max(0, Math.min(largo, s))));
}

/** Dónde se proyectaría un boceto: 2 × 1,5 m justos, porque va a su tamaño. `aMedias`: las piezas empezadas; si pisaría una, se retoma. Lo demás que haya en la pared se queda debajo. */
export const zonaParaBoceto = (m: Mundo, desde: Punto, aMedias: Pieza[], pide?: (zona: Medidas) => number, rumbo?: number, nivel = 0, enAlto?: number) => zonaParaPintar(m, desde, aMedias, pide, rumbo, true, nivel, enAlto);

// ---------- la cámara de pintar ----------

/** Dónde se planta el muñeco: a un lado de la zona (metros desde su borde, en los ajustes), para no taparla, y a un paso de la pared. */
const A_UN_LADO = AJUSTES.pintar.aparte, A_UN_PASO = 0.65, MEDIO_CUERPO = 0.25;
/** Hasta dónde llega la zona en la pantalla (de 0, el centro, a 1, el borde): arriba van los avisos y abajo los colores. */
const OCUPA = AJUSTES.pintar;
const RAD = Math.PI / 180;

/** Dónde queda la cámara respecto al centro de la zona, a `d` metros de él: [a la derecha, arriba, hacia fuera de la pared]. `lado`: 1, a la derecha; −1, a la izquierda; 0, de frente. */
export function camaraPintar(d: number, lado: number): [number, number, number] {
 const a = OCUPA.deLado * RAD * lado, b = OCUPA.deArriba * RAD * Math.abs(lado);
 return [d * Math.sin(a) * Math.cos(b), d * Math.sin(b), d * Math.cos(a) * Math.cos(b)];
}

/** Hasta dónde llegan en la pantalla las esquinas de la zona vista desde `camaraPintar(d, lado)` mirando a su centro: [a lo ancho, a lo alto], de 0 (el centro) a 1 (el borde). */
export function ocupaPintar(aspecto: number, fov: number, zona: Medidas, d: number, lado = 1): [number, number] {
 const c = camaraPintar(d, lado), alto = Math.tan((fov * Math.PI) / 360), ancho = alto * aspecto;
 // Los ejes de la cámara: hacia delante (al centro), a su derecha y arriba.
 const f = [-c[0] / d, -c[1] / d, -c[2] / d], lr = Math.hypot(f[2], f[0]), r = [-f[2] / lr, 0, f[0] / lr];
 const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
 let x = 0, y = 0;
 for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
  const v = [(sx * zona.ancho) / 2 - c[0], (sy * zona.alto) / 2 - c[1], -c[2]], z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
  x = Math.max(x, Math.abs(v[0] * r[0] + v[1] * r[1] + v[2] * r[2]) / (z * ancho));
  y = Math.max(y, Math.abs(v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (z * alto));
 }
 return [x, y];
}

/**
 * A cuántos metros del centro de la zona se pone la cámara para que quepa entera, con pared alrededor, vista algo de lado;
 * en una pantalla ancha, también el muñeco.
 */
export function distanciaPintar(aspecto: number, fov: number, zona: Medidas): number {
 const alto = Math.tan((fov * Math.PI) / 360), ancho = alto * aspecto;
 let d = Math.max(zona.ancho / 2 / (ancho * OCUPA.ancho), zona.alto / 2 / (alto * OCUPA.alto));
 // De lado, el borde cercano se ve más grande: se aleja lo justo (al centímetro) para que siga cabiendo.
 for (let k = 0; k < 400; k++) { const [x, y] = ocupaPintar(aspecto, fov, zona, d); if (x <= OCUPA.ancho && y <= OCUPA.alto) break; d += 0.01; }
 d = Math.ceil(d * 100 - 1e-6) / 100;
 return aspecto > 1.2 ? Math.max(d, A_UN_PASO + (zona.ancho / 2 + A_UN_LADO + MEDIO_CUERPO) / ancho) : d;
}

/** El primer sitio en que cabe el muñeco, mejor si no es dentro de un banco o un árbol; si ninguno, donde está. */
function dondeQuepa(m: Mundo, desde: Punto, sitios: Punto[], y?: number): Punto {
 const l = sitios.filter(p => libre(m, p, true, y) && !cruzaValla(m, desde, p));
 return l.find(p => !estorbo(m, p, 0.05)) ?? l[0] ?? [desde[0], desde[1]];
}

/** ¿Acaba esa pared en el tejado que se pisa a la altura `y`? Entonces se pinta desde encima, asomado. */
const acabaEn = (t: Tramo, s: number, y: number) => pieDe(t, s) + altoDePared(t, s) <= y + AJUSTES.vertical.apoyo;
const ASOMADO = [-0.35, -0.6]; // m de la pared, hacia dentro: al borde del tejado
/** Dónde se planta en el tejado a la altura `y` para pintar ahí: ante la pared o, si acaba en él, asomado al borde. null si no llega sin salirse de él. */
function pieEnTejado(m: Mundo, sitio: Sitio, desde: Punto, y: number): Punto | null {
 const { centro, normal: n } = enMundo(sitio.tramo, sitio.s, sitio.y, 0), borde = medidas(sitio).ancho / 2, l = borde + A_UN_LADO, asomado = acabaEn(sitio.tramo, sitio.s, y);
 for (const x of asomado ? [borde, 0, -borde] : [-l, -borde, l, borde, 0]) for (const z of asomado ? ASOMADO : [A_UN_PASO, 1, FRENTE]) {
  const p: Punto = [centro[0] + n[1] * x + n[0] * z, centro[2] - n[0] * x + n[1] * z];
  if (libre(m, p, true, y) && Math.abs(alturaPiso(m, p, y) - y) <= AJUSTES.vertical.apoyo && seguido(m, desde, p, y, y)) return p;
 }
 return null;
}

/** La cámara, a dónde mira (el centro de la zona) y dónde se planta el muñeco. `rumbo`: hacia donde mira él, de frente a la pared o, asomado a un tejado, hacia fuera. */
export type Puesto = { camara: [number, number, number]; mira: [number, number, number]; rumbo: number; pies: Punto };

/**
 * Desde dónde se pinta: la cámara, mirando al centro de la zona desde su derecha y algo por encima (la mano que pinta no queda detrás
 * del cuerpo); si ahí no cabe, desde la izquierda, y si tampoco, de frente y tan lejos como quepa. El muñeco, a la izquierda si cabe (pinta con la derecha).
 * `y`: la altura de sus pies, si está colgado (entonces no se sale de su pared) o, con `enTejado`, en un tejado (y no se sale de él).
 */
export function puestoParaPintar(m: Mundo, sitio: Sitio, desde: Punto, distancia: number, y?: number, enTejado = false): Puesto {
 const { centro, normal: n } = enMundo(sitio.tramo, sitio.s, sitio.y, 0);
 const en = (x: number, z: number): Punto => [centro[0] + n[1] * x + n[0] * z, centro[2] - n[0] * x + n[1] * z];
 const borde = medidas(sitio).ancho / 2, l = borde + A_UN_LADO, z = A_UN_PASO;
 const sitios = [en(-l, z), en(-l, 1), en(-borde, z), en(l, z), en(l, 1), en(borde, z), en(0, 0.8)];
 const { a, largo } = sitio.tramo, enS = (p: Punto) => Math.abs((p[0] - a[0]) * n[1] - (p[1] - a[1]) * n[0]), enSuPared = (p: Punto) => enS(p) > MEDIO_CUERPO && enS(p) < largo - MEDIO_CUERPO;
 // Entre los hierros de una escalera, no: en la calle, solo si no hay otro sitio.
 const franjas = franjasDe(m, sitio.tramo), entreHierros = (p: Punto) => franjas.some(([de, hasta]) => enS(p) > de - MEDIO_CUERPO && enS(p) < hasta + MEDIO_CUERPO), fuera = sitios.filter(p => !entreHierros(p));
 const alto = enTejado ? y : undefined, pies = alto !== undefined ? pieEnTejado(m, sitio, desde, alto) ?? [desde[0], desde[1]] as Punto : dondeQuepa(m, desde, y === undefined ? [...fuera, ...sitios.filter(entreHierros)] : fuera.filter(enSuPared), y);
 const rumbo = alto !== undefined && acabaEn(sitio.tramo, sitio.s, alto) ? Math.atan2(n[0], n[1]) : Math.atan2(-n[0], -n[1]), mira: [number, number, number] = [centro[0], centro[1], centro[2]];
 // En alto, lo que queda por debajo no tapa.
 const seVe = (c: Punto, yc: number, d: number) => (enTejado ? vistaLibreAlta(m, c, yc - OJOS, en(0, 0.1), centro[1] - OJOS, d) : vistaLibre(m, c, en(0, 0.1), d)) === d;
 for (const lado of [1, -1]) {
  const [x, y, z] = camaraPintar(distancia, lado), c = en(x, z);
  // Con sitio para ella y sin una esquina de por medio: se ve el centro de la zona.
  if (cabeCamara(m, c, centro[1] + y, 0.2) && sitioCamara(m, sitio, z) === z && seVe(c, centro[1] + y, Math.hypot(x, z - 0.1))) return { camara: [c[0], centro[1] + y, c[1]], mira, rumbo, pies };
 }
 const c = en(0, sitioCamara(m, sitio, distancia) ?? Math.min(FRENTE, distancia));
 return { camara: [c[0], centro[1], c[1]], mira, rumbo, pies };
}

// ---------- el puntero del extintor (la cámara, en lejos.ts) ----------

/** Hacia dónde se corre el encuadre con el puntero en (`x`, `y`) de la pantalla, de 0 a 1 desde arriba a la izquierda: [a la derecha, arriba]. */
export function enElBorde(x: number, y: number): [number, number] {
 const { borde } = AJUSTES.extintor, lado = (v: number) => (v < borde ? -1 : v > 1 - borde ? 1 : 0);
 return [lado(x), 0 - lado(y)];
}

/** Hasta qué altura de la pantalla (px desde arriba) se ve la pared en la columna `x`, con esos `paneles` por delante. */
export const libreHasta = (x: number, alto: number, paneles: { left: number; right: number; top: number }[]): number => Math.min(alto, ...paneles.filter(p => x >= p.left && x <= p.right).map(p => p.top));

const ROZA = 0.5; // m: con la cámara pegada a una reja, los barrotes también se le meten delante
/** ¿Se ve alguna reja entre la cámara y lo que se mira, `medio` metros a cada lado de `centro`? */
export function rejaDelante(m: Mundo, camara: Punto, centro: Punto, medio: number): boolean {
 const dx = centro[0] - camara[0], dz = centro[1] - camara[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
 const c: Punto = [camara[0] - ux * ROZA, camara[1] - uz * ROZA];
 return [-1, -0.5, 0, 0.5, 1].some(k => cruzaValla(m, c, [centro[0] + uz * medio * k, centro[1] - ux * medio * k]));
}

/** Al pintar: la mano le queda cómoda entre estos metros a la derecha del cuerpo, y él se mueve a esa velocidad como mucho. */
const COMODA = [0.05, 0.42], LATERAL = 3.5, LATERAL_S = 0.12;

/** Dónde se pone, a lo largo de la pared, para pintar en `mano` (metros a la derecha del centro, los dos): se mueve solo si no le queda a mano. */
export function pasoLateral(x: number, mano: number, dt: number): number {
 const meta = Math.max(mano - COMODA[1], Math.min(mano - COMODA[0], x)), falta = meta - x;
 if (Math.abs(falta) < 1e-3) return x;
 return x + Math.max(-LATERAL * dt, Math.min(LATERAL * dt, falta * (1 - Math.exp(-dt / LATERAL_S))));
}

/** Dónde se planta para pegar un póster: a un paso de la pared y a su izquierda si cabe, para no taparlo; si no cabe en ningún lado, donde está. */
export function puestoParaPegar(m: Mundo, sitio: Sitio, desde: Punto): Punto {
 const { centro, normal: n } = enMundo(sitio.tramo, sitio.s, sitio.y, 0);
 return dondeQuepa(m, desde, [[-0.5, 0.5], [-0.5, 0.65], [-0.25, 0.5], [0.5, 0.5], [0.5, 0.65], [0, 0.5], [0, 0.7]].map(([x, z]): Punto => [centro[0] + n[1] * x + n[0] * z, centro[2] - n[0] * x + n[1] * z]));
}

const A_UN_PASO_OBJETO = 0.55, VUELTA = Math.PI / 12;
const DE_FRENTE = 4; // vueltas: hasta 60° de la normal la mano llega sin rodear el poste

/**
 * Dónde se planta para pegar en un objeto, a 0,55 m de la superficie: lo más de frente que quepa. Hasta 60° se prefiere la acera
 * a la calzada; más allá ya da igual (de una placa, sin pasar detrás). Si nada vale, donde está.
 */
export function puestoParaObjeto(m: Mundo, s: SitioObjeto, de: Punto): Punto {
 const { centro, normal } = puntoDe(s, 0), p = s.superficie, r = Math.atan2(normal[0], normal[1]);
 const eje: Punto = p.tipo === 'cilindro' ? p.eje : [centro[0], centro[2]], d = A_UN_PASO_OBJETO + (p.tipo === 'cilindro' ? p.r : 0);
 let calzada: Punto | null = null;
 for (let k = 0; k <= (p.tipo === 'cilindro' ? 12 : 6); k++) {
  if (k > DE_FRENTE && calzada) return calzada;
  const lados = [k, -k].map((v): Punto => [eje[0] + Math.sin(r + v * VUELTA) * d, eje[1] + Math.cos(r + v * VUELTA) * d]);
  for (const q of lados.sort((a, b) => lejos(a, de) - lejos(b, de))) {
   if (!libre(m, q) || pegadoAPoste(m, q, RADIO_POSTE) || cruzaValla(m, de, q)) continue;
   if (k > DE_FRENTE || !sobreCalzada(m, q)) return q;
   calzada ??= q;
  }
 }
 return [de[0], de[1]];
}
