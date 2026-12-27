// Qué pared toca: la que se propone para el póster y la zona donde se pinta. Así nadie tiene que adivinar dónde se puede.
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import type { Pieza } from './graffiti.ts';
import { conSitioDetras, type Encuadre } from './camara.ts';
import { type Mundo, puntosDeAcera, vistaLibre } from './mundo.ts';
import { ALCANCE, aLaVista, enMundo, MARGEN, type Sitio, sitioTocado, type Tramo, tramos } from './pared.ts';
import { buscarAndando, primerAvistamiento, type Ruta } from './patrulla.ts';

const CADA = 0.25;          // cada cuánto se prueba a lo largo de una pared
const ALTURA_POSTER = 1.5;  // a la altura de los ojos, más o menos
const ANDANDO_MAX = 40;
/** A qué distancia de la pared se está al pintar. */
export const FRENTE = 1.2;
const CELDA_MUNDO = 20;     // la rejilla de mundo.ts

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

type Toque = { t: Tramo; s: number; p: Punto; metros: number };

const tramosDe = new WeakMap<Edificio, Tramo[]>();
function susTramos(e: Edificio): Tramo[] {
 let r = tramosDe.get(e);
 if (!r) tramosDe.set(e, r = tramos(e));
 return r;
}

/** Los puntos de pared a 4 m o menos que se tienen delante, sin nada en medio, del más cercano al más lejano. */
function* aMano(m: Mundo, desde: Punto): Generator<Toque> {
 const edificios = new Set<Edificio>(), c = (v: number) => Math.floor(v / CELDA_MUNDO);
 for (let i = c(desde[0] - ALCANCE); i <= c(desde[0] + ALCANCE); i++)
  for (let j = c(desde[1] - ALCANCE); j <= c(desde[1] + ALCANCE); j++)
   for (const e of m.celdas.get(`${i},${j}`)?.edificios ?? []) edificios.add(e);
 const toques: Toque[] = [];
 for (const e of edificios) for (const t of susTramos(e)) {
  const vx = desde[0] - t.a[0], vz = desde[1] - t.a[1];
  const fuera = vx * t.normal[0] + vz * t.normal[1];
  if (fuera <= 0 || fuera > ALCANCE) continue;
  const ux = (t.b[0] - t.a[0]) / t.largo, uz = (t.b[1] - t.a[1]) / t.largo, s0 = vx * ux + vz * uz;
  const medio = Math.sqrt(ALCANCE * ALCANCE - fuera * fuera);
  const probar = (s: number) => { const p: Punto = [t.a[0] + ux * s, t.a[1] + uz * s]; toques.push({ t, s, p, metros: lejos(desde, p) }); };
  if (s0 > 0 && s0 < t.largo) probar(s0);
  for (let k = Math.max(0, Math.ceil((s0 - medio) / CADA)); k * CADA <= Math.min(t.largo, s0 + medio); k++) probar(k * CADA);
 }
 toques.sort((a, b) => a.metros - b.metros);
 for (const x of toques) {
  const delante: Punto = [x.p[0] + x.t.normal[0] * 0.1, x.p[1] + x.t.normal[1] * 0.1], d = lejos(desde, delante);
  if (vistaLibre(m, desde, delante, d) === d) yield x;
 }
}

function posterAMano(m: Mundo, desde: Punto): { sitio: Sitio; metros: number } | null {
 for (const x of aMano(m, desde)) {
  const sitio = sitioTocado(m, desde, [x.p[0], ALTURA_POSTER, x.p[1]], x.t.normal);
  if (!sitio || typeof sitio === 'string') continue;
  // Al no caber donde se tocó, se corre a lo largo de la pared: que siga estando a mano.
  const { a, b, largo } = sitio.tramo, k = sitio.s / largo;
  const metros = lejos(desde, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
  if (metros <= ALCANCE) return { sitio, metros };
 }
 return null;
}

/**
 * Dónde pegar el póster: la pared más cercana a 4 m o menos (`camino` null) o la primera a la que se llega andando, con el
 * camino hasta tenerla a mano; `metros`, lo que falta. null si no hay ninguna a 40 m.
 */
export function paredParaPoster(m: Mundo, desde: Punto): { sitio: Sitio; metros: number; camino: Punto[] | null } | null {
 const aqui = posterAMano(m, desde);
 if (aqui) return { ...aqui, camino: null };
 let hallada: { sitio: Sitio } | null = null;
 const g = buscarAndando(m, desde, ANDANDO_MAX, p => !!(hallada = posterAMano(m, p)));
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

/** Qué zonas ve la patrulla en cada ruta: no cambia, y mirarlo cuesta lo suyo. */
const visibles = new WeakMap<Ruta, Map<string, boolean>>();

export type NoPintar = 'fuera' | 'lejos' | 'no-cabe' | 'sin-patrulla';

/**
 * La zona de 2 × 1,5 m donde se pintaría desde aquí, o por qué no se puede: fuera de la esquina, sin pared a mano, sin
 * sitio, o en una pared que la patrulla no ve (no habría nada que decidir). Si pisaría una pieza, se retoma esa.
 */
export function zonaParaPintar(m: Mundo, r: Ruta, cruce: Punto, desde: Punto, piezas: Pieza[]): { sitio: Sitio; pieza: Pieza | null } | NoPintar {
 if (lejos(desde, cruce) > AJUSTES.esquina.radio) return 'fuera';
 const { ancho, alto, abajo } = AJUSTES.zona, hueco = ancho / 2 + MARGEN, y = abajo + alto / 2;
 let seVe = visibles.get(r);
 if (!seVe) visibles.set(r, seVe = new Map());
 let motivo: NoPintar = 'lejos';
 for (const x of aMano(m, desde)) {
  if (motivo === 'lejos') motivo = 'no-cabe';
  if (x.t.largo < 2 * hueco || x.t.altura < abajo + alto) continue;
  const vista = aLaVista(m, x.t, x.s, 2 * hueco);
  if (!vista || vista[1] - vista[0] < 2 * hueco - 1e-9) continue;
  const s = Math.min(vista[1] - hueco, Math.max(vista[0] + hueco, x.s));
  // Se mira donde se pinta, no donde se está ahora: la misma zona vale o no vale siempre. De metro en metro, que basta.
  const k = `${x.t.edificio}:${x.t.indice}:${Math.round(s)}`, c = enMundo(x.t, Math.min(x.t.largo - hueco, Math.max(hueco, Math.round(s))), y, FRENTE).centro;
  let visible = seVe.get(k);
  if (visible === undefined) seVe.set(k, visible = primerAvistamiento(m, r, [c[0], c[2]], 3) !== null);
  if (!visible) { motivo = 'sin-patrulla'; continue; }
  const pieza = piezas.find(p => p.edificio === x.t.edificio && p.tramo === x.t.indice && Math.abs(p.s - s) < ancho) ?? null;
  return { sitio: pieza ? { tramo: x.t, s: pieza.s, y: pieza.y } : { tramo: x.t, s, y }, pieza };
 }
 return motivo;
}
