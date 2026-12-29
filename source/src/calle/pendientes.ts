// Las piezas empezadas con un boceto y sin terminar. Cada una lleva una copia de su boceto y el tiempo de juego que le queda antes de que
// la limpien. Van en su propia clave (estrato.v2:<ruta>:pendientes); lo pintado está con los demás graffitis, con el mismo id. Cuentas puras.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { esTrazo, type Trazo } from './graffiti.ts';

/** `id`: el de su pieza. `valor`: lo que lleva, de 0 a 1. `queda`: segundos de juego. `p` y `calle`: dónde está, para los mapas y el aviso. */
export type Pendiente = { id: string; boceto: Trazo[]; valor: number; queda: number; p: Punto; calle: string };
/** `cerradas`: las que ya no están a medias (terminadas, dejadas, borradas o limpiadas), para que otra pestaña no las resucite. */
export type Pendientes = { version: 1; lista: Pendiente[]; cerradas: string[] };
export const SIN_PENDIENTES: Pendientes = { version: 1, lista: [], cerradas: [] };

const { caduca: CADUCA, avisa: AVISA, tope: TOPE } = AJUSTES.pendientes, RECUERDA = 200;

const ID = /^g[\w-]{1,40}$/;
const entre = (x: unknown, a: number, b: number): x is number => typeof x === 'number' && x >= a && x <= b;
function esPendiente(x: unknown): x is Pendiente {
 const p = x as Partial<Pendiente> | null;
 return !!p && typeof p === 'object' && typeof p.id === 'string' && ID.test(p.id) && Array.isArray(p.boceto) && p.boceto.length > 0 && p.boceto.every(esTrazo)
  && entre(p.valor, 0, 1) && entre(p.queda, 0, 1e6) && Array.isArray(p.p) && p.p.length === 2 && p.p.every(Number.isFinite) && typeof p.calle === 'string' && p.calle.length <= 100;
}

/** Lo guardado; lo que esté roto se descarta. */
export function leerPendientes(a: Pick<Storage, 'getItem'> | null, clave: string): Pendientes {
 try {
  const x = JSON.parse(a?.getItem(clave) ?? 'null') as Partial<Pendientes> | null;
  if (x?.version !== 1 || !Array.isArray(x.lista) || !Array.isArray(x.cerradas)) return SIN_PENDIENTES;
  const ids = new Set<string>();
  return { version: 1, lista: x.lista.filter(p => esPendiente(p) && !ids.has(p.id) && !!ids.add(p.id)), cerradas: x.cerradas.filter(c => typeof c === 'string').slice(-RECUERDA) };
 } catch { return SIN_PENDIENTES; }
}

/**
 * Guarda, junto con lo que haya dejado otra pestaña: lo cerrado en cualquiera de las dos lo está, y de cada una vale el tiempo más corto,
 * salvo de `pintada`, que se acaba de pintar aquí. `guardado`: si no se ha podido, sigue solo en memoria.
 */
export function guardarPendientes(a: Storage | null, clave: string, x: Pendientes, pintada: string | null = null): { datos: Pendientes; guardado: boolean } {
 const otra = leerPendientes(a, clave), cerradas = [...new Set([...otra.cerradas, ...x.cerradas])].slice(-RECUERDA), no = new Set(cerradas);
 const suyas = new Map(otra.lista.map(p => [p.id, p])), mias = new Set(x.lista.map(p => p.id));
 const lista = [...x.lista.map(p => { const q = suyas.get(p.id); return q && p.id !== pintada && q.queda < p.queda ? q : p; }), ...otra.lista.filter(p => !mias.has(p.id))].filter(p => !no.has(p.id));
 const datos: Pendientes = { version: 1, lista, cerradas };
 try { a?.setItem(clave, JSON.stringify(datos)); return { datos, guardado: !!a }; } catch { return { datos, guardado: false }; }
}

/** Con una más; la misma si ya están todas las que caben. */
export const conPendiente = (x: Pendientes, p: Pendiente): Pendientes => (x.lista.length >= TOPE ? x : { ...x, lista: [...x.lista, p] });
/** Se le ha pintado algo: vuelve a tener todo el tiempo. */
export const alPintar = (x: Pendientes, id: string, valor: number): Pendientes => ({ ...x, lista: x.lista.map(p => (p.id === id ? { ...p, valor, queda: CADUCA } : p)) });
export const cerrar = (x: Pendientes, id: string): Pendientes => ({ ...x, lista: x.lista.filter(p => p.id !== id), cerradas: [...x.cerradas.filter(c => c !== id), id].slice(-RECUERDA) });

/** Pasan `dt` segundos de juego. La que se está pintando no los nota. */
export function pasar(x: Pendientes, dt: number, pintando: string | null): { x: Pendientes; caducan: Pendiente[] } {
 const lista = x.lista.map(p => (p.id === pintando ? p : { ...p, queda: Math.max(0, p.queda - dt) })), caducan = lista.filter(p => p.queda <= 0 && p.id !== pintando);
 return { x: caducan.reduce((y, p) => cerrar(y, p.id), { ...x, lista }), caducan };
}

/** Cierra las que ya no tienen pieza en la pared. */
export const conPiezas = (x: Pendientes, ids: Set<string>): Pendientes => x.lista.filter(p => !ids.has(p.id)).reduce((y, p) => cerrar(y, p.id), x);
/** Le queda poco. */
export const apunto = (p: Pick<Pendiente, 'queda'>): boolean => p.queda <= AVISA;
