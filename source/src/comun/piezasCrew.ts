// Lo que se dibuja de cada crew: su pieza, que es un boceto como los del cuaderno, y su firma, las siglas de un solo trazo. Todo en
// milímetros desde el centro, a la derecha y hacia arriba. Cuentas puras: lo usan también los tests del servidor.
import type { Trazo } from '../calle/graffiti.ts';
import { CREWS } from './crews.ts';

type P = [number, number];
const NEGRO = '#16151c', GORDO = 110, MEDIO = 50;
/** Los centros de las cuatro letras, y media letra. */
const EN = [-705, -235, 235, 705], X = 165, Y = 430;

/** Cada letra, en una o más líneas, de -1 a 1. */
const CURVA: P[] = [[1, 0.75], [0.6, 1], [-0.6, 1], [-1, 0.75], [-1, -0.75], [-0.6, -1], [0.6, -1], [1, -0.75]];
const O: P[][] = [[...CURVA, CURVA[0]]];
const LETRAS: Record<string, P[][]> = {
 A: [[[-1, -1], [-0.7, 0.7], [-0.3, 1], [0.3, 1], [0.7, 0.7], [1, -1]], [[-0.8, -0.2], [0.8, -0.2]]],
 C: [CURVA],
 D: [[[-1, -1], [-1, 1], [0.4, 1], [1, 0.6], [1, -0.6], [0.4, -1], [-1, -1]]],
 E: [[[1, 1], [-1, 1], [-1, -1], [1, -1]], [[-1, 0], [0.6, 0]]],
 G: [[...CURVA, [1, -0.1], [0.1, -0.1]]],
 H: [[[-1, 1], [-1, -1]], [[1, 1], [1, -1]], [[-1, 0], [1, 0]]],
 I: [[[0, 1], [0, -1]], [[-0.7, 1], [0.7, 1]], [[-0.7, -1], [0.7, -1]]],
 N: [[[-1, -1], [-1, 1], [1, -1], [1, 1]]],
 O,
 R: [[[-1, -1], [-1, 1], [0.6, 1], [1, 0.75], [1, 0.3], [0.6, 0], [-1, 0]], [[0, 0], [1, -1]]],
 S: [[[1, 0.75], [0.6, 1], [-0.6, 1], [-1, 0.75], [-1, 0.3], [-0.6, 0], [0.6, 0], [1, -0.3], [1, -0.75], [0.6, -1], [-0.6, -1], [-1, -0.75]]],
 T: [[[-1, 1], [1, 1]], [[0, 1], [0, -1]]],
 U: [[[-1, 1], [-1, -0.75], [-0.6, -1], [0.6, -1], [1, -0.75], [1, 1]]],
 Z: [[[-1, 1], [1, 1], [-1, -1], [1, -1]]],
};

const trazo = (color: string, grosor: number, puntos: P[]): Trazo => ({ color, grosor, puntos: puntos.flat().map(Math.round) });
/** Las siglas, letra a letra. `mueve`: dónde cae el punto (x, y) de la letra k. */
const letras = (siglas: string, color: string, mueve: (k: number, x: number, y: number) => P = (k, x, y) => [EN[k] + x * X, y * Y]): Trazo[] =>
 [...siglas].flatMap((l, k) => LETRAS[l].map(linea => trazo(color, GORDO, linea.map(([x, y]) => mueve(k, x, y)))));
const linea = (color: string, ...puntos: P[]) => trazo(color, MEDIO, puntos);

const DIBUJOS: Record<string, (color: string) => Trazo[]> = {
 // cruda: todo gordo, inclinada, con la O tachada y subrayada de lado a lado
 zero: c => [
  ...letras('ZERO', c, (k, x, y) => [EN[k] + x * X + y * 35, y * 390 + 120]),
  trazo(c, GORDO, [[560, -210], [850, 450]]),
  trazo(c, GORDO, [[-880, -560], [400, -500], [-200, -640]]),
 ],
 // chorrea: de cada letra cuelgan goterones
 asco: c => [
  ...letras('ASCO', c, (k, x, y) => [EN[k] + x * X, y * 350 + 200]),
  ...([[-870, -590], [-540, -420], [-330, -640], [-150, -480], [120, -600], [330, -450], [620, -430], [790, -330]] as P[]).map(([x, y]) => linea(c, [x, -130], [x, y])),
  linea(NEGRO, [-930, -690], [450, -690]),
 ],
 // rota: cada letra por su lado, y una grieta que las parte
 dirt: c => [
  ...letras('DIRT', c, (k, x, y) => { const a = [0.13, -0.16, 0.1, -0.14][k], u = x * X, v = y * 440; return [EN[k] + u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a) + [40, -50, 50, -30][k]]; }),
  linea(NEGRO, [-930, 60], [-760, -60], [-640, 90], [-420, -80], [-250, 70], [-60, -70], [130, 100], [330, -60], [520, 80], [700, -80], [930, 50]),
  linea(c, [-930, -620], [-560, -580], [-400, -650]), linea(c, [-180, 640], [120, 600]), linea(c, [-200, -640], [450, -600]),
 ],
 // afilada: las letras acaban en punta, por arriba y por abajo
 guns: c => [
  ...letras('GUNS', c, (k, x, y) => [EN[k] + x * X * (1 - 0.25 * y), y * 400 + x * 60]),
  linea(c, [-860, -330], [-930, -680]), linea(c, [-235, -430], [-300, -690]), linea(c, [370, 440], [450, 690]), linea(c, [840, 330], [940, 680]),
  linea(NEGRO, [-930, -560], [-300, -500], [-360, -600], [450, -560]),
 ],
 // de bloque: cuadrada, con los huecos en negro y una losa debajo
 hood: c => {
  const cuadro = (k: number): Trazo[] => [trazo(c, GORDO, [[EN[k] - X, 400], [EN[k] + X, 400], [EN[k] + X, -400], [EN[k] - X, -400], [EN[k] - X, 400]])];
  return [
   ...letras('H', c, (k, x, y) => [EN[k] + x * X, y * 400]), ...cuadro(1), ...cuadro(2),
   trazo(c, GORDO, [[EN[3] - X, 400], [EN[3] + 60, 400], [EN[3] + X, 260], [EN[3] + X, -260], [EN[3] + 60, -400], [EN[3] - X, -400], [EN[3] - X, 400]]),
   ...EN.slice(1).map(x => linea(NEGRO, [x, 230], [x, -230])), linea(NEGRO, [-900, -510], [900, -510]),
  ];
 },
};

const hechas = new Map<string, Trazo[]>();
/** Su pieza: un boceto del cuaderno, siempre la misma lista. Vacía si no tiene. */
export function piezaDe(id: string): Trazo[] {
 let p = hechas.get(id);
 const crew = CREWS.find(c => c.id === id);
 if (!p) hechas.set(id, p = crew && Object.hasOwn(DIBUJOS, id) ? DIBUJOS[id](crew.color) : []);
 return p;
}

/** Lo que mide y dónde va su centro: abajo a la derecha, en un hueco que las piezas dejan libre. */
export const ANCHO_FIRMA = 420, ALTO_FIRMA = 160, SITIO_FIRMA: P = [760, -640];
/** Cada letra sin levantar la mano, de 0 a 1: así las cuatro salen de un trazo, que es una sola marca. */
const CORRIDAS: Record<string, P[]> = {
 A: [[0, 0], [0.5, 1], [0.8, 0.4], [0.2, 0.4], [0.8, 0.4], [1, 0]],
 C: [[1, 1], [0.3, 1], [0, 0.7], [0, 0.3], [0.3, 0], [1, 0]],
 D: [[0, 0], [0, 1], [0.6, 1], [1, 0.7], [1, 0.3], [0.6, 0], [0, 0], [1, 0]],
 E: [[1, 1], [0, 1], [0, 0.5], [0.8, 0.5], [0, 0.5], [0, 0], [1, 0]],
 G: [[1, 1], [0.3, 1], [0, 0.7], [0, 0.3], [0.3, 0], [1, 0], [1, 0.5], [0.5, 0.5]],
 H: [[0, 1], [0, 0], [0, 0.5], [1, 0.5], [1, 1], [1, 0]],
 I: [[0.5, 0], [0.5, 1], [0.5, 0]],
 N: [[0, 0], [0, 1], [1, 0], [1, 1]],
 O: [[0.3, 0], [0, 0.3], [0, 0.7], [0.3, 1], [0.7, 1], [1, 0.7], [1, 0.3], [0.7, 0], [0.3, 0], [1, 0]],
 R: [[0, 0], [0, 1], [1, 1], [1, 0.5], [0, 0.5], [1, 0]],
 S: [[0, 0], [0.8, 0], [1, 0.25], [0.8, 0.5], [0.2, 0.5], [0, 0.75], [0.2, 1], [1, 1]],
 T: [[0.5, 0], [0.5, 1], [0, 1], [1, 1]],
 U: [[0, 1], [0, 0.2], [0.2, 0], [0.8, 0], [1, 0.2], [1, 1]],
 Z: [[0, 1], [1, 1], [0, 0], [1, 0]],
};

/** Los puntos de su firma, dentro de ANCHO_FIRMA × ALTO_FIRMA. */
export function firmaDe(id: string): number[] {
 const siglas = CREWS.find(c => c.id === id)?.siglas ?? '', paso = ANCHO_FIRMA / siglas.length, ancho = paso * 0.72;
 return [...siglas].flatMap((l, k) => CORRIDAS[l].flatMap(([x, y]) => [Math.round(-ANCHO_FIRMA / 2 + k * paso + (paso - ancho) / 2 + x * ancho), Math.round((y - 0.5) * ALTO_FIRMA)]));
}
