// Las piezas empezadas con un boceto y sin terminar. Cada una lleva una copia de su boceto y el tiempo de juego que le queda antes de que
// la limpien. Van en su propia clave (estrato.v2:<ruta>:pendientes); lo pintado está con los demás graffitis, con el mismo id. Las de la calle
// compartida van en otra, y además en la cuenta (cuenta/sincro.ts). Cuentas puras.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { esTrazo, type Pieza, type Trazo } from './graffiti.ts';
import { loQueSeVe, recortado } from './pisado.ts';
import { esIdCrew } from '../comun/marcas.ts';

/** `id`: el de su pieza. `valor`: lo que lleva, de 0 a 1. `queda`: segundos de juego. `p` y `calle`: dónde está, para los mapas y el aviso. En la calle compartida, además: `pintada`, cuándo se le pintó
 * algo por última vez (ms); `mios` y `capas`, como en pisado.ts; `crew`, si es la pieza de una crew. */
export type Pendiente = { id: string; boceto: Trazo[]; valor: number; queda: number; p: Punto; calle: string; pintada?: number; mios?: string[]; capas?: string[]; crew?: string };
/** `cerradas`: las que ya no están a medias (terminadas, dejadas, borradas o limpiadas), para que otra pestaña no las resucite. */
export type Pendientes = { version: 1; lista: Pendiente[]; cerradas: string[] };
export const SIN_PENDIENTES: Pendientes = { version: 1, lista: [], cerradas: [] };

const { caduca: CADUCA, avisa: AVISA, tope: TOPE } = AJUSTES.pendientes, RECUERDA = 200;
/** Más trazos propios de los que caben a la vista en una pieza (300), y capas de sobra: con el boceto, tiene que caber en los 32 KB de la cuenta. */
const MIOS = 400, CAPAS = 8;

const ID = /^(-?\d{1,4},-?\d{1,4}:)?g[\w-]{1,40}$/, TROZO = /^t[\w-]{1,22}$/;
const entre = (x: unknown, a: number, b: number): x is number => typeof x === 'number' && x >= a && x <= b;
const lista = (x: unknown, tope: number, re: RegExp) => x === undefined || (Array.isArray(x) && x.length <= tope && x.every(y => typeof y === 'string' && re.test(y)));
function esPendiente(x: unknown): x is Pendiente {
 const p = x as Partial<Pendiente> | null;
 return !!p && typeof p === 'object' && typeof p.id === 'string' && ID.test(p.id) && Array.isArray(p.boceto) && p.boceto.length > 0 && p.boceto.every(esTrazo)
  && entre(p.valor, 0, 1) && entre(p.queda, 0, 1e6) && Array.isArray(p.p) && p.p.length === 2 && p.p.every(Number.isFinite) && typeof p.calle === 'string' && p.calle.length <= 100
  && (p.pintada === undefined || entre(p.pintada, 0, 1e15)) && lista(p.mios, MIOS, TROZO) && lista(p.capas, CAPAS, ID) && (p.crew === undefined || esIdCrew(p.crew));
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
 * Guarda, junto con lo que haya dejado otra pestaña: lo cerrado en cualquiera de las dos lo está, y de cada una vale la que se pintó más
 * tarde o, si es la misma, el tiempo más corto; salvo de `pintada`, que se acaba de pintar aquí. `guardado`: si no se ha podido, sigue solo en memoria.
 */
export function guardarPendientes(a: Storage | null, clave: string, x: Pendientes, pintada: string | null = null): { datos: Pendientes; guardado: boolean } {
 const otra = leerPendientes(a, clave), cerradas = [...new Set([...otra.cerradas, ...x.cerradas])].slice(-RECUERDA), no = new Set(cerradas);
 const suyas = new Map(otra.lista.map(p => [p.id, p])), mias = new Set(x.lista.map(p => p.id));
 const lista = [...x.lista.map(p => { const q = suyas.get(p.id); return q ? conLoDe(p.id === pintada || !masNueva(q, p) ? p : q, p, q) : p; }), ...otra.lista.filter(p => !mias.has(p.id))].filter(p => !no.has(p.id));
 const datos: Pendientes = { version: 1, lista, cerradas };
 try { a?.setItem(clave, JSON.stringify(datos)); return { datos, guardado: !!a }; } catch { return { datos, guardado: false }; }
}

/** Si `a` manda sobre `b`: se ha pintado después o, si es la misma, le queda menos. */
const masNueva = (a: Pendiente, b: Pendiente) => ((a.pintada ?? 0) !== (b.pintada ?? 0) ? (a.pintada ?? 0) > (b.pintada ?? 0) : a.queda < b.queda);
/** Los trazos y las capas propios de las dos: pintada en dos sitios sin saber uno del otro, sigue siendo todo de quien juega. */
function conLoDe(x: Pendiente, a: Pendiente, b: Pendiente): Pendiente {
 const juntos = (p: string[] = [], q: string[] = [], tope: number) => { const mas = [...p, ...q].filter((y, i, l) => l.indexOf(y) === i); return mas.length === (x === a ? p : q).length ? null : mas.slice(-tope); };
 const mios = juntos(a.mios, b.mios, MIOS), capas = juntos(a.capas, b.capas, CAPAS);
 return mios || capas ? { ...x, ...(mios && { mios }), ...(capas && { capas }) } : x;
}

/** Con una más; la misma si ya están todas las que caben. */
export const conPendiente = (x: Pendientes, p: Pendiente): Pendientes => (x.lista.length >= TOPE ? x : { ...x, lista: [...x.lista, p] });
/** Lo que se acaba de pintar en la calle compartida: cuándo, los ids de sus trazos y en qué pieza (la suya o una capa). */
export type EnCalle = { cuando: number; trazos: string[]; pieza: string };
/** Se le ha pintado algo: vuelve a tener todo el tiempo. */
export const alPintar = (x: Pendientes, id: string, valor: number, en?: EnCalle): Pendientes => ({ ...x, lista: x.lista.map(p => (p.id === id ? { ...p, valor, queda: CADUCA, ...(en && conTrazos(p, en)) } : p)) });
/** Se vuelve a ella en la calle compartida: cuenta como tocarla, para que otro aparato no la limpie mientras se pinta. */
export const alRetomar = (x: Pendientes, id: string, cuando: number): Pendientes => ({ ...x, lista: x.lista.map(p => (p.id === id ? { ...p, queda: CADUCA, pintada: Math.max(cuando, (p.pintada ?? 0) + 1) } : p)) });
/** Con esos trazos entre los suyos y, si es nueva, la capa. */
export function conTrazos(p: Pick<Pendiente, 'id' | 'pintada' | 'mios' | 'capas'>, { cuando, trazos, pieza }: EnCalle): Pick<Pendiente, 'pintada' | 'mios' | 'capas'> {
 const capas = p.capas ?? [];
 return { pintada: Math.max(cuando, (p.pintada ?? 0) + 1), mios: [...p.mios ?? [], ...trazos.map(recortado)].slice(-MIOS), capas: pieza === p.id || capas.includes(pieza) ? capas : [...capas, pieza] };
}
export const cabeOtraCapa = (p: Pick<Pendiente, 'capas'>): boolean => (p.capas?.length ?? 0) < CAPAS;
/** En qué pieza va el siguiente trazo: en la que se está, o en una capa `nueva` si alguien acaba de abrir otra encima; ahí debajo no se vería. */
export function dondeVa(suya: Pendiente | undefined, actual: string, piezas: Pieza[], donde: ((p: Pieza) => [number, number]) | undefined, nueva: () => string | null): string {
 return (suya && cabeOtraCapa(suya) && loQueSeVe(suya, piezas, donde)?.tapada && nueva()) || actual;
}
export const cerrar = (x: Pendientes, id: string): Pendientes => ({ ...x, lista: x.lista.filter(p => p.id !== id), cerradas: [...x.cerradas.filter(c => c !== id), id].slice(-RECUERDA) });

/** Al cambiar de crew, la pieza de la de antes ya no se puede firmar: se queda como está. */
export const cerrarDeOtra = (x: Pendientes, crew: string): Pendientes => x.lista.filter(p => p.crew && p.crew !== crew).reduce((y, p) => cerrar(y, p.id), x);

/** Pasan `dt` segundos de juego. La que se está pintando no los nota. Con `cierra` a false, las que caducan se quedan a cero, sin cerrar. */
export function pasar(x: Pendientes, dt: number, pintando: string | null, cierra = true): { x: Pendientes; caducan: Pendiente[] } {
 const lista = x.lista.map(p => (p.id === pintando ? p : { ...p, queda: Math.max(0, p.queda - dt) })), caducan = lista.filter(p => p.queda <= 0 && p.id !== pintando);
 return { x: (cierra ? caducan : []).reduce((y, p) => cerrar(y, p.id), { ...x, lista }), caducan };
}

/** Cierra las que ya no tienen pieza en la pared. */
export const conPiezas = (x: Pendientes, ids: Set<string>): Pendientes => x.lista.filter(p => !ids.has(p.id)).reduce((y, p) => cerrar(y, p.id), x);
/** Le queda poco. */
export const apunto = (p: Pick<Pendiente, 'queda'>): boolean => p.queda <= AVISA;

/** La que es esa pieza, o la que la tiene como capa. */
export const laDe = (l: Pendiente[], pieza: string): Pendiente | undefined => l.find(p => p.id === pieza || p.capas?.includes(pieza));

/** Una guardada en la cuenta; null si no se entiende. */
export function leerPendiente(texto: unknown): Pendiente | null {
 try { const x: unknown = JSON.parse(String(texto)); return esPendiente(x) ? x : null; } catch { return null; }
}

/**
 * Junta las de este navegador con las de la cuenta. Lo cerrado en cualquiera de las dos lo está; de una abierta en las dos vale la que se
 * pintó más tarde y, si es la misma, el tiempo más corto, con los trazos de las dos. `subir` y `cerrar`: lo que a la cuenta le falta por saber.
 */
export function juntarConCuenta(x: Pendientes, abiertas: Pendiente[], cerradas: string[]): { x: Pendientes; subir: string[]; cerrar: string[] } {
 const alla = new Set(cerradas), aqui = new Set(x.cerradas), suyas = new Map(abiertas.map(p => [p.id, p])), subir: string[] = [];
 const limpias = x.lista.filter(p => alla.has(p.id)).reduce((y, p) => cerrar(y, p.id), x);
 const lista = limpias.lista.map(p => {
  const q = suyas.get(p.id);
  if (!q) { subir.push(p.id); return p; }
  const r = conLoDe(masNueva(q, p) ? q : p, p, q), sabe = new Set([...q.mios ?? [], ...q.capas ?? []]);
  if ((r.pintada ?? 0) > (q.pintada ?? 0) || (q.mios?.length ?? 0) < MIOS && [...r.mios ?? [], ...r.capas ?? []].some(y => !sabe.has(y))) subir.push(p.id);
  return r;
 });
 const estan = new Set(lista.map(p => p.id));
 return { x: { ...limpias, lista: [...lista, ...abiertas.filter(p => !estan.has(p.id) && !aqui.has(p.id) && !alla.has(p.id))] }, subir, cerrar: abiertas.filter(p => aqui.has(p.id)).map(p => p.id) };
}
