// Qué es una marca válida (póster, pegatina o trazo de graffiti): lo decide igual el navegador que el servidor,
// al que le puede llegar cualquier cosa. Sin DOM ni Three.js.
import { AJUSTES } from '../calle/ajustes.ts';
import { esObjeto, esSitioPegatina, esSitioPoster, MAX_POR_OBJETO, propia } from '../calle/guardado.ts';
import { esMedida, esSitioPieza, esTrazo, simplificarTrazo, type Trazo } from '../calle/graffiti.ts';
import type { Medidas } from '../calle/pared.ts';
import type { ConTam } from '../calle/tamano.ts';

/** Al día: `firmas` y `denuncias`. `ocultar`: las personas distintas que tienen que denunciar algo para que deje de verse. Por hora: `pegar` y `trazos`, que es para parar abusos y no a quien pinta sin parar (25 por minuto). `trazoLargo`, en mm: rellenar de lado a lado la zona más grande con la boquilla ancha son unos 50 m. `chorroLargo`, el del extintor, que salpica mucho más por metro: el juego lo corta cada `trozo` metros, y aquí se deja medio más de margen. */
export const LIMITES = { pegar: 10, trazos: 1500, firmas: 5, denuncias: 5, ocultar: 3, trazoBytes: 8192, trazoLargo: 60_000, chorroLargo: 1500 * AJUSTES.extintor.trozo, firmaBytes: 40_960, firmaLado: 256, porPieza: 300, porObjeto: MAX_POR_OBJETO, solapados: 10 };
/** Lo más grande que hace el juego, para lo compartido. Si en AJUSTES bajase, dejaría de valer lo ya guardado en el servidor. */
const GROSOR_MAX = Math.max(...AJUSTES.boquillas.map(b => b.grosor));
const REDONDEO = 0.001; // m: las medidas se guardan al centímetro, pero la cuenta puede dejar un pico

type Pared = { edificio: string; tramo: number; s: number; y: number };
export type MarcaPoster = { tipo: 'poster'; id: string; firma: string; giro: number } & Pared & ConTam;
export type MarcaPegatina = { tipo: 'pegatina'; id: string; firma: string; objeto: string; parte: string; cara: number; u: number; v: number; giro: number } & ConTam;
/** El trazo con el que se cierra una pieza terminada: la firma de su crew. `piezas`: las que la forman, la suya y sus capas (calle/pisado.ts). */
export type Fin = { crew: string; piezas: string[] };
/** `pieza`: a qué graffiti pertenece. Lleva el sitio entero de su pieza. */
export type MarcaTrazo = { tipo: 'trazo'; id: string; pieza: string; ancho: number; alto: number; color: string; grosor: number; puntos: number[]; fin?: Fin } & Pared;
export type Marca = MarcaPoster | MarcaPegatina | MarcaTrazo;

// prefijo y 16 bytes en base64url; la firma, 'f' y los 32 del SHA-256
const ID = { poster: /^p[\w-]{22}$/, pegatina: /^s[\w-]{22}$/, trazo: /^t[\w-]{22}$/, pieza: /^g[\w-]{22}$/, firma: /^f[\w-]{43}$/ };
const CAMPOS = {
 poster: ['tipo', 'id', 'firma', 'edificio', 'tramo', 's', 'y', 'giro'],
 pegatina: ['tipo', 'id', 'firma', 'objeto', 'parte', 'cara', 'u', 'v', 'giro'],
 trazo: ['tipo', 'id', 'pieza', 'edificio', 'tramo', 's', 'y', 'ancho', 'alto', 'color', 'grosor', 'puntos'],
};

const casa = (x: unknown, re: RegExp) => typeof x === 'string' && re.test(x);

/** Lo que un punto puede salirse de su pieza, en mm: al pintar no se sale nada, pero se guarda redondeado. */
const MARGEN = 1;
/** Lo que se calcula al dibujarlo crece con lo que mide, no con lo que ocupa: sin tope, 8 KB dan para kilómetros. */
function cabeEnPieza({ ancho, alto, grosor, puntos }: Medidas & Trazo): boolean {
 // lo que pasa de la zona de la lata es del extintor: empieza en su alto mínimo (entre medias no hay pieza), admite además su chorro y llega a sus medidas
 const alta = alto > AJUSTES.zona.altoMax + REDONDEO, tope = alta ? AJUSTES.extintor : AJUSTES.zona;
 if (alta && alto < AJUSTES.extintor.altoMin - REDONDEO) return false;
 if (grosor > GROSOR_MAX && !(alta && grosor === AJUSTES.extintor.grosor)) return false;
 if (ancho > tope.anchoMax + REDONDEO || alto > tope.altoMax + REDONDEO) return false;
 const x = ancho * 500 + MARGEN, y = alto * 500 + MARGEN;
 let largo = 0;
 for (let i = 0; i < puntos.length; i += 2) {
  if (Math.abs(puntos[i]) > x || Math.abs(puntos[i + 1]) > y) return false;
  if (i) largo += tramo(puntos, i);
 }
 return largo <= (grosor === AJUSTES.extintor.grosor ? LIMITES.chorroLargo : LIMITES.trazoLargo);
}
/** Lo que hay del punto anterior al que empieza en `i`. */
const tramo = (p: number[], i: number) => Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);

export const esIdCrew = (x: unknown): x is string => casa(x, /^[a-z]{2,8}$/);
/** La suya y ocho capas. */
const MAX_FIN = 9;
function leerFin(x: unknown, pieza: string): Fin | null {
 if (!esObjeto(x) || !esIdCrew(x.crew) || !Array.isArray(x.piezas) || x.piezas.length > MAX_FIN) return null;
 const piezas = Array.from(x.piezas);
 return piezas.every(p => casa(p, ID.pieza)) && new Set(piezas).size === piezas.length && piezas.includes(pieza) ? { crew: x.crew, piezas: piezas as string[] } : null;
}

/** Una copia solo con los campos conocidos, o null si no es válida. */
export function leerMarca(x: unknown): Marca | null {
 if (!esObjeto(x) || !propia(x, 'tipo')) return null;
 const tipo = x.tipo;
 if (tipo !== 'poster' && tipo !== 'pegatina' && tipo !== 'trazo') return null;
 // se copia primero y se comprueba la copia: nada heredado, y lo que se acepta es justo lo que se devuelve
 const m: Record<string, unknown> = {};
 for (const k of CAMPOS[tipo]) {
  if (!propia(x, k)) return null;
  m[k] = x[k];
 }
 // el único que puede faltar: sin él, es del tamaño de siempre
 if (tipo !== 'trazo' && propia(x, 'tam')) m.tam = x.tam;
 if (!casa(m.id, ID[tipo])) return null;
 let fin: Fin | null = null;
 if (tipo === 'trazo') {
  // cada número ocupa al menos dos bytes: una lista más larga no cabe, y así ni se recorre
  if (!Array.isArray(m.puntos) || m.puntos.length > LIMITES.trazoBytes / 2) return null;
  m.puntos = Array.from(m.puntos); // los huecos pasan a undefined, que no vale
  if (!casa(m.pieza, ID.pieza) || !esSitioPieza(m) || !esMedida(m.ancho) || !esMedida(m.alto) || !esTrazo(m) || !cabeEnPieza(m as unknown as MarcaTrazo)) return null;
  if (propia(x, 'fin') && !(fin = leerFin(x.fin, String(x.pieza)))) return null;
 } else if (!casa(m.firma, ID.firma) || !(tipo === 'poster' ? esSitioPoster(m) : esSitioPegatina(m))) return null;
 if (fin) Object.assign(m, { fin });
 return new TextEncoder().encode(JSON.stringify(m)).length <= LIMITES.trazoBytes ? m as Marca : null;
}

/** Puntos por marca: aunque todos sean de los más largos, con lo demás no llegan a `trazoBytes`. */
const PUNTOS_MARCA = 600;

/** El mismo recorrido, sin ningún tramo de más de `tope` mm. */
const partido = (puntos: number[], tope: number): number[] => puntos.length < 4 ? puntos : puntos.slice(2).reduce((r, _, i) => {
 if (i % 2) return r;
 const [x, y, a, b] = puntos.slice(i, i + 4), n = Math.max(1, Math.ceil((Math.hypot(a - x, b - y) + 2 * MARGEN) / tope));
 for (let k = 1; k <= n; k++) r.push(k === n ? a : Math.round(x + ((a - x) * k) / n), k === n ? b : Math.round(y + ((b - y) * k) / n));
 return r;
}, puntos.slice(0, 2));

/** Lo pintado de una vez en `pieza`, en las marcas que hagan falta para que quepa: cada una sigue donde acaba la anterior. */
export function marcasDeTrazo(pieza: string, sitio: Pared & Medidas, { color, grosor, puntos }: Trazo): MarcaTrazo[] {
 const { edificio, tramo: indice, s, y, ancho, alto } = sitio, marcas: MarcaTrazo[] = [], chorro = grosor === AJUSTES.extintor.grosor, tope = chorro ? 1000 * AJUSTES.extintor.trozo : LIMITES.trazoLargo;
 if (chorro) puntos = partido(puntos, tope);
 let desde = 0;
 do {
  let hasta = desde + 2, largo = 0;
  // siempre avanza: dentro de una pieza, ningún tramo llega al tope él solo
  while (hasta < puntos.length && hasta - desde < 2 * PUNTOS_MARCA) {
   largo += tramo(puntos, hasta);
   if (largo > tope && hasta > desde + 2) break;
   hasta += 2;
  }
  marcas.push({ tipo: 'trazo', id: idMarca('t'), pieza, edificio, tramo: indice, s, y, ancho, alto, color, grosor, puntos: puntos.slice(desde, hasta) });
  desde = hasta - 2;
 } while (desde + 2 < puntos.length);
 return marcas;
}

/**
 * Dónde cortar lo que se está pintando, sin simplificar todavía, para que cada parte sea luego una sola marca: si se cortase al
 * soltar, los goteos y las motas, que salen de dónde empieza el trazo, cambiarían. Uno por trazo.
 */
export class Corte {
 /** Con margen: un punto más puede cambiar unos cuantos de los que quedan, y redondear alarga hasta milímetro y medio cada tramo. */
 private static readonly PUNTOS = PUNTOS_MARCA * 0.9;
 private static readonly LARGO = LIMITES.trazoLargo - 1.5 * PUNTOS_MARCA;

 private largo = 0;
 /** Con cuántos puntos hay que volver a contar los que quedan al simplificar: hacerlo en cada uno sería caro. */
 private revisar = Corte.PUNTOS;

 /** Si a `puntos` se le puede añadir otro. Hay que preguntarlo por cada uno. */
 cabe(puntos: number[], x: number, y: number): boolean {
  const n = puntos.length;
  if (!n) return true;
  this.largo += Math.hypot(x - puntos[n - 2], y - puntos[n - 1]);
  if (this.largo > Corte.LARGO && n > 2) return false;
  if (n / 2 < this.revisar) return true;
  const quedan = simplificarTrazo([...puntos, x, y]).length / 2;
  this.revisar = n / 2 + Math.max(1, Corte.PUNTOS - quedan);
  return quedan <= Corte.PUNTOS;
 }
}

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

/** Prefijo y 128 bits al azar en base64url: p póster, s pegatina, t trazo, g pieza. */
export function idMarca(prefijo: 'p' | 's' | 't' | 'g'): string {
 return prefijo + base64url(crypto.getRandomValues(new Uint8Array(16)));
}

/** 'f' y el SHA-256 en base64url (44 caracteres). */
export async function idFirma(bytes: Uint8Array): Promise<string> {
 return 'f' + base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>)));
}

/** Lado mayor en px leyendo la cabecera de un PNG o WebP (VP8, VP8L y VP8X); null si no es ninguno. */
export function ladoImagen(bytes: Uint8Array): number | null {
 const es = (desde: number, marca: string) => [...marca].every((c, i) => bytes[desde + i] === c.charCodeAt(0));
 /** Entero de `n` bytes, el menos significativo primero. */
 const le = (desde: number, n: number) => { let v = 0; for (let i = n - 1; i >= 0; i--) v = v * 256 + bytes[desde + i]; return v; };
 const be32 = (desde: number) => ((bytes[desde] << 24) | (bytes[desde + 1] << 16) | (bytes[desde + 2] << 8) | bytes[desde + 3]) >>> 0;
 /** El mayor de los dos, si ninguno es cero. */
 const lado = (ancho: number, alto: number) => (ancho > 0 && alto > 0 ? Math.max(ancho, alto) : null);

 if (bytes.length >= 24 && es(0, '\x89PNG\r\n\x1a\n') && es(12, 'IHDR')) return lado(be32(16), be32(20));
 if (bytes.length < 25 || !es(0, 'RIFF') || !es(8, 'WEBP')) return null;
 // los datos del primer trozo empiezan en el byte 20
 if (es(12, 'VP8L')) {
  if (bytes[20] !== 0x2f) return null;
  const v = le(21, 4);
  return lado((v & 0x3fff) + 1, ((v >>> 14) & 0x3fff) + 1);
 }
 if (bytes.length < 30) return null;
 if (es(12, 'VP8 ')) return es(23, '\x9d\x01\x2a') ? lado(le(26, 2) & 0x3fff, le(28, 2) & 0x3fff) : null;
 if (es(12, 'VP8X')) return lado(le(24, 3) + 1, le(27, 3) + 1);
 return null;
}
