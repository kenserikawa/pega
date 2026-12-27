// La patrulla ficticia: por dónde pasa, qué ve y dónde se puede esconder uno. Cuentas puras, sin escena.
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { angulo } from '../../datos/lib/plano.ts';
import { AJUSTES } from './ajustes.ts';
import { libre, type Mundo, sobreCalzada, vistaLibre } from './mundo.ts';

/** El recorrido del coche. `cruce`: a cuántos metros del principio queda el cruce. */
export type Ruta = { puntos: Punto[]; largo: number; cruce: number };

const CALLE = 'Calle de San Bernardo';
const UNION = 0.1;          // dos ejes seguidos comparten extremo
const CELDA = 0.5;          // rejilla con la que se busca andando
const CEDER_CADA = 10;      // celdas miradas antes de ceder el turno (unos 3 ms en un ordenador)
const CAMINO_MAX = 80;

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function medir(puntos: Punto[]): number {
 let l = 0;
 for (let i = 0; i + 1 < puntos.length; i++) l += lejos(puntos[i], puntos[i + 1]);
 return l;
}

/** El punto de la línea más cercano a `p`, en metros desde su principio. */
function proyectado(puntos: Punto[], p: Punto): { d: number; distancia: number } {
 let mejor = { d: 0, distancia: Infinity }, antes = 0;
 for (let i = 0; i + 1 < puntos.length; i++) {
  const a = puntos[i], b = puntos[i + 1], l = lejos(a, b);
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l * l))) : 0;
  const distancia = lejos(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  if (distancia < mejor.distancia) mejor = { d: antes + l * t, distancia };
  antes += l;
 }
 return mejor;
}

/** San Bernardo, uniendo sus ejes por los extremos, hasta AJUSTES.ruta metros a cada lado del cruce. */
export function rutaPatrulla(zona: Zona, idCruce = AJUSTES.esquina.cruce): Ruta {
 const cruce = zona.cruces.find(c => c.id === idCruce)?.p;
 const ejes = zona.calles.filter(c => c.nombre.trim() === CALLE && c.eje.length > 1).map(c => c.eje);
 if (!cruce || !ejes.length) throw new Error(`La patrulla necesita ${CALLE} y el cruce ${idCruce}`);
 const primero = ejes.reduce((a, b) => (proyectado(b, cruce).distancia < proyectado(a, cruce).distancia ? b : a));
 const quedan = new Set(ejes.filter(e => e !== primero));
 let linea = primero.slice();
 for (let sigue = true; sigue;) {
  sigue = false;
  for (const e of quedan) {
   const ida = e, vuelta = e.slice().reverse(), fin = linea[linea.length - 1];
   const detras = [ida, vuelta].find(x => lejos(x[0], fin) < UNION), delante = [ida, vuelta].find(x => lejos(x[x.length - 1], linea[0]) < UNION);
   if (!detras && !delante) continue;
   linea = detras ? [...linea, ...detras.slice(1)] : [...delante!.slice(0, -1), ...linea];
   quedan.delete(e);
   sigue = true;
  }
 }
 const total: Ruta = { puntos: linea, largo: medir(linea), cruce: proyectado(linea, cruce).d };
 const desde = Math.max(0, total.cruce - AJUSTES.ruta), hasta = Math.min(total.largo, total.cruce + AJUSTES.ruta);
 const puntos: Punto[] = [enRuta(total, desde).p];
 let d = 0;
 for (let i = 0; i + 1 < linea.length; i++) {
  d += lejos(linea[i], linea[i + 1]);
  if (d > desde && d < hasta) puntos.push(linea[i + 1]);
 }
 puntos.push(enRuta(total, hasta).p);
 return { puntos, largo: medir(puntos), cruce: total.cruce - desde };
}

export const alReves = (r: Ruta): Ruta => ({ puntos: r.puntos.slice().reverse(), largo: r.largo, cruce: r.largo - r.cruce });

/** Dónde está y hacia dónde mira a `d` metros del principio (sin salirse de la ruta). */
export function enRuta(r: Ruta, d: number): { p: Punto; rumbo: number } {
 let resto = Math.max(0, d);
 for (let i = 0; ; i++) {
  const a = r.puntos[i], b = r.puntos[i + 1], l = lejos(a, b);
  if (resto > l && i + 2 < r.puntos.length) { resto -= l; continue; }
  const t = l ? Math.min(1, resto / l) : 0;
  return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], rumbo: angulo(b[0] - a[0], b[1] - a[1]) };
 }
}

/** ¿Ve el coche a quien está en p? Hasta AJUSTES.vista, en cualquier dirección, si no lo tapa un edificio. */
export function ve(m: Mundo, coche: Punto, p: Punto): boolean {
 const d = lejos(coche, p);
 return d <= AJUSTES.vista && (d === 0 || vistaLibre(m, coche, p, d) >= d - 0.5);
}

/** El primer metro de la ruta (mirando cada `cada` metros) desde el que se ve p; null si no se ve desde ninguno. */
export function primerAvistamiento(m: Mundo, r: Ruta, p: Punto, cada = 1): number | null {
 for (let d = 0; d <= r.largo; d += cada) if (ve(m, enRuta(r, d).p, p)) return d;
 return null;
}

/**
 * Busca andando desde `desde`, de cerca a lejos y solo por sitio libre, el primer punto que `vale`, a `max` metros de
 * camino como mucho. Cede el turno cada tanto: se puede repartir en tareas cortas.
 */
export function* buscarAndando(m: Mundo, desde: Punto, max: number, vale: (p: Punto) => boolean): Generator<void, { camino: Punto[]; metros: number } | null> {
 type Nodo = { i: number; j: number; metros: number; antes: Nodo | null };
 const punto = (n: Nodo): Punto => [desde[0] + n.i * CELDA, desde[1] + n.j * CELDA];
 const clave = (i: number, j: number) => i * 4096 + j;
 const monton: Nodo[] = [];
 const meter = (n: Nodo) => {
  let k = monton.push(n) - 1;
  while (k > 0) { const p = (k - 1) >> 1; if (monton[p].metros <= n.metros) break; monton[k] = monton[p]; k = p; }
  monton[k] = n;
 };
 const sacar = (): Nodo => {
  const primero = monton[0], n = monton.pop()!;
  if (!monton.length) return primero;
  let k = 0;
  for (;;) {
   let h = 2 * k + 1;
   if (h >= monton.length) break;
   if (h + 1 < monton.length && monton[h + 1].metros < monton[h].metros) h++;
   if (monton[h].metros >= n.metros) break;
   monton[k] = monton[h]; k = h;
  }
  monton[k] = n;
  return primero;
 };
 const mejor = new Map<number, number>([[clave(0, 0), 0]]), pisable = new Map<number, boolean>();
 meter({ i: 0, j: 0, metros: 0, antes: null });
 for (let miradas = 1; monton.length; miradas++) {
  const n = sacar();
  if (n.metros > mejor.get(clave(n.i, n.j))!) continue;
  if (vale(punto(n))) {
   const camino: Punto[] = [];
   for (let x: Nodo | null = n; x; x = x.antes) camino.push(punto(x));
   return { camino: camino.reverse(), metros: n.metros };
  }
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
   if (!a && !b) continue;
   const v: Nodo = { i: n.i + a, j: n.j + b, metros: n.metros + CELDA * Math.hypot(a, b), antes: n }, k = clave(v.i, v.j);
   if (v.metros > max || v.metros >= (mejor.get(k) ?? Infinity)) continue;
   let ok = pisable.get(k);
   if (ok === undefined) pisable.set(k, ok = libre(m, punto(v)));
   if (!ok) continue;
   mejor.set(k, v.metros);
   meter(v);
  }
  if (miradas % CEDER_CADA === 0) yield;
 }
 return null;
}

/** Segundos corriendo desde `desde` hasta el punto más cercano que no se ve desde ningún metro de la ruta; Infinity si no hay. */
export function* pasosEscondite(m: Mundo, r: Ruta, desde: Punto): Generator<void, number> {
 const coches: Punto[] = [];
 for (let d = 0; d <= r.largo; d++) coches.push(enRuta(r, d).p);
 let ultimo = 0; // desde donde se vio la celda anterior casi siempre se ve también la siguiente
 const oculto = (p: Punto) => {
  if (ve(m, coches[ultimo], p)) return false;
  const k = coches.findIndex(c => ve(m, c, p));
  if (k >= 0) ultimo = k;
  return k < 0;
 };
 const x = yield* buscarAndando(m, desde, CAMINO_MAX, oculto);
 return x ? x.metros / AJUSTES.correr + AJUSTES.arrancar : Infinity;
}

/**
 * Dónde aparece quien ha sido pillado: una acera a la que se llega andando, a 15–25 m y, si se puede, fuera de la vista
 * del coche (en un tramo recto y sin esquinas cerca no se puede). También cede el turno.
 */
export function* pasosReaparicion(m: Mundo, coche: Punto, desde: Punto): Generator<void, Punto> {
 const [min, max] = AJUSTES.reaparecer;
 let reserva: Punto | null = null;
 const vale = (p: Punto) => {
  const d = lejos(p, desde);
  if (d < min || d > max || sobreCalzada(m, p)) return false;
  reserva ??= p;
  return !ve(m, coche, p);
 };
 const g = buscarAndando(m, desde, 1.6 * max, vale);
 return (yield* g)?.camino.at(-1) ?? reserva ?? desde;
}
