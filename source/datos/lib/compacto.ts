// Fichero de zona compacto (versión 2): los edificios, que son casi todo el peso, en una lista de números.
// Sin pérdidas: expandirZona(compactarZona(z)) es exactamente z. La web acepta también la versión 1.
import type { Edificio, Poligono, Punto, Relieve, Zona } from './tipos.ts';

export const ALTURA_PLANTA = 3.2;

export type ZonaCompacta = Omit<Zona, 'version' | 'edificios' | 'aceras' | 'peatonales' | 'relieve'> & {
 version: 2;
 /** Cada edificio: [plantas, x0, z0, dx1, dz1, …] en decímetros enteros, sin repetir el primer vértice al final. */
 edificios: number[][];
 /** Ids de los edificios, en el mismo orden: cuántos caracteres comparte cada uno con el anterior, y el resto. */
 idsEdificios: [comun: number[], resto: string[]];
 /** Cada anillo de cada polígono: [x0, z0, dx1, dz1, …] en decímetros enteros. Los ficheros de antes no los traen. */
 aceras?: number[][][];
 peatonales?: number[][][];
 /** Como en Zona, pero cada cota es la diferencia con la de su izquierda (la primera de la fila, con la de arriba). */
 relieve?: Relieve;
};

const dm = (v: number) => Math.round(v * 10);
// El mismo redondeo que r1 de plano.ts (con el que el generador calcula la altura), copiado para que el paquete
// principal de la web no comparta plano.ts con la calle 3D. Si dejaran de coincidir, compactarZona lo detecta y falla.
const r1 = (v: number): number => Math.round(v * 10) / 10 || 0;

function compactarAnillo(r: Punto[], que: string): number[] {
 return r.flatMap((p, i) => [0, 1].map(k => {
  const v = dm(p[k]);
  if (v / 10 !== p[k]) throw new Error(`${que}: coordenada ${p[k]} no está en decímetros`);
  return i ? v - dm(r[i - 1][k]) : v;
 }));
}

function expandirAnillo(fila: number[], desde = 0): Punto[] {
 const r: Punto[] = [];
 let x = 0, z = 0;
 for (let k = desde; k < fila.length; k += 2) { x += fila[k]; z += fila[k + 1]; r.push([x / 10, z / 10]); }
 return r;
}

const compactarPoligonos = (ps: Poligono[], que: string) => ps.map(p => p.map(r => compactarAnillo(r, que)));
const expandirPoligonos = (ps: number[][][] = []): Poligono[] => ps.map(p => p.map(f => expandirAnillo(f)));

const vecina = (r: Relieve, cotas: number[], k: number) => (k % r.columnas ? cotas[k - 1] : k ? cotas[k - r.columnas] : 0);
const compactarRelieve = (r: Relieve): Relieve => ({ ...r, cotas: r.cotas.map((c, k) => c - vecina(r, r.cotas, k)) });
function expandirRelieve(r: Relieve): Relieve {
 const cotas: number[] = [];
 r.cotas.forEach((d, k) => { cotas.push(d + vecina(r, cotas, k)); });
 return { ...r, cotas };
}

export function compactarZona(z: Zona): ZonaCompacta {
 const comun: number[] = [], resto: string[] = [];
 let anterior = '';
 const edificios = z.edificios.map(e => {
  const p = e.planta, n = p.length - 1;
  if (n < 3 || p[0][0] !== p[n][0] || p[0][1] !== p[n][1]) throw new Error(`Edificio ${e.id}: la planta no está cerrada`);
  if (e.altura !== r1(e.plantas * ALTURA_PLANTA)) throw new Error(`Edificio ${e.id}: la altura no es plantas × ${ALTURA_PLANTA}`);
  const fila = [e.plantas, ...compactarAnillo(p.slice(0, n), `Edificio ${e.id}`)];
  let k = 0;
  while (k < anterior.length && k < e.id.length && anterior[k] === e.id[k]) k++;
  comun.push(k);
  resto.push(e.id.slice(k));
  anterior = e.id;
  return fila;
 });
 return { ...z, version: 2, edificios, idsEdificios: [comun, resto], aceras: compactarPoligonos(z.aceras, 'Acera'), peatonales: compactarPoligonos(z.peatonales, 'Calle peatonal'),
  ...(z.relieve && { relieve: compactarRelieve(z.relieve) }) };
}

/** La zona en memoria tal como la usa la web (versión 1). La versión 1 pasa tal cual. */
export function expandirZona(x: Zona | ZonaCompacta): Zona {
 if (x.version === 1) return x.aceras ? x : { ...x, aceras: [], peatonales: [] };
 const { idsEdificios: [comun, resto], ...z } = x;
 let anterior = '';
 const edificios = x.edificios.map((fila, i): Edificio => {
  const id = anterior.slice(0, comun[i]) + resto[i];
  anterior = id;
  const planta = expandirAnillo(fila, 1);
  planta.push([planta[0][0], planta[0][1]]);
  return { id, planta, plantas: fila[0], altura: r1(fila[0] * ALTURA_PLANTA) };
 });
 return { ...z, version: 1, edificios, aceras: expandirPoligonos(x.aceras), peatonales: expandirPoligonos(x.peatonales),
  ...(x.relieve && { relieve: expandirRelieve(x.relieve) }) };
}

const r6 = (v: number) => Math.round(v * 1e6) / 1e6 || 0;

/**
 * Los rumbos de señales y semáforos con 6 decimales (una millonésima de radián: invisible). Con los 16 decimales
 * de un ángulo calculado, el fichero no gana nada y los detectores de datos sensibles los toman por números de tarjeta.
 */
export function redondearAngulos(z: Zona): Zona {
 return {
  ...z,
  ...(z.vados && { vados: z.vados.map(v => ({ ...v, rumbo: r6(v.rumbo) })) }),
  pegables: z.pegables.map(o =>
   o.tipo === 'senal' ? { ...o, rumbo: r6(o.rumbo) }
   : o.tipo === 'semaforo' ? { ...o, coches: o.coches === null ? null : r6(o.coches), peatones: o.peatones === null ? null : r6(o.peatones) }
   : o),
 };
}
