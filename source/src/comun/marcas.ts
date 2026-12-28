// Qué es una marca válida (póster, pegatina o trazo de graffiti): lo decide igual el navegador que el servidor,
// al que le puede llegar cualquier cosa. Sin DOM ni Three.js.
import { esObjeto, esSitioPegatina, esSitioPoster, MAX_POR_OBJETO, propia } from '../calle/guardado.ts';
import { esMedida, esSitioPieza, esTrazo, type Trazo } from '../calle/graffiti.ts';
import type { Medidas } from '../calle/pared.ts';

export const LIMITES = { pegar: 10, trazos: 300, firmas: 5, trazoBytes: 8192, firmaBytes: 40_960, firmaLado: 256, porPieza: 300, porObjeto: MAX_POR_OBJETO, solapados: 10 };

type Pared = { edificio: string; tramo: number; s: number; y: number };
export type MarcaPoster = { tipo: 'poster'; id: string; firma: string; giro: number } & Pared;
export type MarcaPegatina = { tipo: 'pegatina'; id: string; firma: string; objeto: string; parte: string; cara: number; u: number; v: number; giro: number };
/** `pieza`: a qué graffiti pertenece. Lleva el sitio entero de su pieza. */
export type MarcaTrazo = { tipo: 'trazo'; id: string; pieza: string; ancho: number; alto: number; color: string; grosor: number; puntos: number[] } & Pared;
export type Marca = MarcaPoster | MarcaPegatina | MarcaTrazo;

// prefijo y 16 bytes en base64url; la firma, 'f' y los 32 del SHA-256
const ID = { poster: /^p[\w-]{22}$/, pegatina: /^s[\w-]{22}$/, trazo: /^t[\w-]{22}$/, pieza: /^g[\w-]{22}$/, firma: /^f[\w-]{43}$/ };
const CAMPOS = {
 poster: ['tipo', 'id', 'firma', 'edificio', 'tramo', 's', 'y', 'giro'],
 pegatina: ['tipo', 'id', 'firma', 'objeto', 'parte', 'cara', 'u', 'v', 'giro'],
 trazo: ['tipo', 'id', 'pieza', 'edificio', 'tramo', 's', 'y', 'ancho', 'alto', 'color', 'grosor', 'puntos'],
};

const casa = (x: unknown, re: RegExp) => typeof x === 'string' && re.test(x);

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
 if (!casa(m.id, ID[tipo])) return null;
 if (tipo === 'trazo') {
  // cada número ocupa al menos dos bytes: una lista más larga no cabe, y así ni se recorre
  if (!Array.isArray(m.puntos) || m.puntos.length > LIMITES.trazoBytes / 2) return null;
  m.puntos = Array.from(m.puntos); // los huecos pasan a undefined, que no vale
  if (!casa(m.pieza, ID.pieza) || !esSitioPieza(m) || !esMedida(m.ancho) || !esMedida(m.alto) || !esTrazo(m)) return null;
 } else if (!casa(m.firma, ID.firma) || !(tipo === 'poster' ? esSitioPoster(m) : esSitioPegatina(m))) return null;
 return new TextEncoder().encode(JSON.stringify(m)).length <= LIMITES.trazoBytes ? m as Marca : null;
}

/** Puntos por marca: aunque todos sean de los más largos, con lo demás no llegan a `trazoBytes`. */
const PUNTOS_MARCA = 600;

/** Lo pintado de una vez en `pieza`, en las marcas que hagan falta para que quepa: cada una sigue donde acaba la anterior. */
export function marcasDeTrazo(pieza: string, sitio: Pared & Medidas, { color, grosor, puntos }: Trazo): MarcaTrazo[] {
 const { edificio, tramo, s, y, ancho, alto } = sitio, marcas: MarcaTrazo[] = [], cuantos = puntos.length / 2;
 for (let i = 0; !i || i < cuantos - 1; i += PUNTOS_MARCA - 1)
  marcas.push({ tipo: 'trazo', id: idMarca('t'), pieza, edificio, tramo, s, y, ancho, alto, color, grosor, puntos: puntos.slice(2 * i, 2 * (i + PUNTOS_MARCA)) });
 return marcas;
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
