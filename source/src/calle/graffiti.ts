// Los graffitis de este navegador: una pieza por zona de pared, guardada trazo a trazo y relativa a su pared
// (como los pósters) para que siga en su sitio aunque se regenere la escena. Va en su propia clave.
import { simplificar } from '../../datos/lib/plano.ts';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import type { Medidas } from './pared.ts';

/** `puntos`: x0, y0, x1, y1… en mm desde el centro de la zona; x hacia la derecha mirando la pared de frente, y hacia arriba. `id`: el de su marca, si es compartido. */
export type Trazo = { color: string; grosor: number; puntos: number[]; id?: string };
/** `compartida`: la de todos; las de este navegador no lo llevan. */
export type Pieza = { id: string; edificio: string; tramo: number; s: number; y: number; fecha: string; trazos: Trazo[] } & Partial<Medidas> & { compartida?: true; /** Las que le han hecho los turistas (tuyas.ts); sin ellas, no está. */ fotos?: number };
export type Graffiti = { version: 1; piezas: Pieza[] };

export const SIN_PIEZAS: Graffiti = Object.freeze({ version: 1, piezas: Object.freeze([]) as unknown as Pieza[] }) as Graffiti;

const ID = /^g[\w-]{1,40}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
/** Lo que se acepta al leer: límites fijos y amplios, aparte de AJUSTES, para que afinar los valores no borre lo ya pintado. */
const LIMITE = { punto: 5000, grosor: 1000, trazos: 5000, medidas: [0.5, 10] as const };
const TOLERANCIA = 5;

/** Lo que mide una zona o una pieza. Las pintadas antes de que la zona se adaptara a la pared no lo llevan apuntado: son de la mínima. */
export const medidas = ({ ancho = AJUSTES.zona.ancho, alto = AJUSTES.zona.alto }: Partial<Medidas>): Medidas => ({ ancho, alto });

/** Si pasa del alto de la mayor zona de la lata: es de las del extintor. */
export const esAlta = (m: Partial<Medidas>): boolean => medidas(m).alto > AJUSTES.zona.altoMax;

/** Si `p` queda a la altura de algo de `alto` metros con el centro a `y`: con todo en el mismo nivel, siempre. */
export const seSolapanEnAlto = (p: Pick<Pieza, 'y'> & Partial<Medidas>, y: number, alto = AJUSTES.zona.alto): boolean => Math.abs(p.y - y) < (alto + medidas(p).alto) / 2;

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const entre = (x: unknown, a: number, b: number): x is number => typeof x === 'number' && x >= a && x <= b;

export function esTrazo(t: unknown): t is Trazo {
 return esObjeto(t)
  && typeof t.color === 'string' && COLOR.test(t.color)
  && entre(t.grosor, 1, LIMITE.grosor)
  && Array.isArray(t.puntos) && t.puntos.length >= 2 && t.puntos.length % 2 === 0
  && t.puntos.every(v => Number.isInteger(v) && Math.abs(v) <= LIMITE.punto);
}

/** Dónde está una pieza, y cuánto mide: también lo usan las marcas compartidas. */
export function esSitioPieza(p: Record<string, unknown>): boolean {
 return typeof p.edificio === 'string' && p.edificio.length >= 1 && p.edificio.length <= 80
  && Number.isInteger(p.tramo) && entre(p.tramo, 0, 10_000)
  && entre(p.s, 0, 1000) && entre(p.y, 0, AJUSTES.vertical.topeY);
}
export const esMedida = (v: unknown): v is number => entre(v, ...LIMITE.medidas);

function esPieza(p: unknown): p is Pieza {
 return esObjeto(p)
  && typeof p.id === 'string' && ID.test(p.id)
  && esSitioPieza(p)
  && [p.ancho, p.alto].every(v => v === undefined || esMedida(v))
  && typeof p.fecha === 'string' && p.fecha.length <= 40 && !Number.isNaN(Date.parse(p.fecha))
  && Array.isArray(p.trazos) && p.trazos.length <= LIMITE.trazos && p.trazos.every(esTrazo);
}

/** Lo guardado. Las piezas rotas se descartan (y se cuentan, para avisar); las demás siguen. */
export function leerGraffiti(a: Storage | null, clave: string): { datos: Graffiti; descartadas: number; modo: 'disponible' | 'sin-guardar' } {
 let texto: string | null = null;
 try {
  if (!a) throw new Error('sin almacén');
  texto = a.getItem(clave);
 } catch { return { datos: SIN_PIEZAS, descartadas: 0, modo: 'sin-guardar' }; }
 if (texto === null) return { datos: SIN_PIEZAS, descartadas: 0, modo: 'disponible' };
 let x: unknown;
 try { x = JSON.parse(texto); } catch { /* ilegible: x queda sin definir */ }
 if (!esObjeto(x) || x.version !== 1 || !Array.isArray(x.piezas)) return { datos: SIN_PIEZAS, descartadas: 1, modo: 'disponible' };
 const ids = new Set<string>();
 const piezas = x.piezas.filter((p): p is Pieza => {
  if (!esPieza(p) || ids.has(p.id)) return false;
  ids.add(p.id);
  return true;
 });
 return { datos: { version: 1, piezas }, descartadas: x.piezas.length - piezas.length, modo: 'disponible' };
}

/** Lo último que se guardó desde aquí: si en el almacén sigue ese mismo texto, no hay que volver a leerlo ni a comprobarlo. */
let ultimo: { clave: string; texto: string; datos: Graffiti } | null = null;
function loGuardado(a: Storage | null, clave: string): { datos: Graffiti; modo: 'disponible' | 'sin-guardar' } {
 if (ultimo && ultimo.clave === clave) {
  try { if (a?.getItem(clave) === ultimo.texto) return { datos: ultimo.datos, modo: 'disponible' }; } catch { /* lo dirá leerGraffiti */ }
 }
 return leerGraffiti(a, clave);
}

/**
 * Aplica `f` a lo que haya ahora en el almacén (otra pestaña pudo cambiarlo) y lo guarda. Con `adelantada`, a la copia en
 * memoria: es la buena cuando un guardado anterior no cupo. Si no se puede guardar, el cambio queda en `datos`.
 */
export function cambiarGraffiti(a: Storage | null, clave: string, enMemoria: Graffiti, f: (g: Graffiti) => Graffiti, adelantada = false):
{ datos: Graffiti; resultado: 'guardado' | 'lleno' | 'sin-guardar' } {
 const leido = loGuardado(a, clave);
 const datos = f(adelantada || leido.modo === 'sin-guardar' ? enMemoria : leido.datos);
 if (!a || leido.modo === 'sin-guardar') return { datos, resultado: 'sin-guardar' };
 try {
  const texto = JSON.stringify(datos);
  a.setItem(clave, texto);
  ultimo = { clave, texto, datos };
  return { datos, resultado: 'guardado' };
 }
 catch (e) {
  const lleno = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED');
  return { datos, resultado: lleno ? 'lleno' : 'sin-guardar' };
 }
}

export const llena = (p: Pieza): boolean => p.trazos.length >= AJUSTES.maxTrazos;

/** Añade el trazo a la pieza (la crea si falta). Si ya está llena, devuelve `g` tal cual. */
export function conTrazo(g: Graffiti, sitio: Omit<Pieza, 'trazos' | 'fecha'>, t: Trazo): Graffiti {
 const p = g.piezas.find(x => x.id === sitio.id);
 if (!p) return { ...g, piezas: [...g.piezas, { ...sitio, fecha: new Date().toISOString(), trazos: [t] }] };
 if (llena(p)) return g;
 return { ...g, piezas: g.piezas.map(x => (x === p ? { ...p, trazos: [...p.trazos, t] } : x)) };
}

export const sinPieza = (g: Graffiti, id: string): Graffiti => ({ ...g, piezas: g.piezas.filter(p => p.id !== id) });

/** Quita los puntos que no cambian la forma (a menos de `tolerancia` mm) y redondea a milímetros. */
export function simplificarTrazo(puntos: number[], tolerancia = TOLERANCIA): number[] {
 const linea: Punto[] = [];
 for (let i = 0; i + 1 < puntos.length; i += 2) linea.push([puntos[i], puntos[i + 1]]);
 return simplificar(linea, tolerancia).flat().map(v => Math.round(v) || 0);
}
