// Fichero de zona compacto (versión 2): los edificios, que son casi todo el peso, en una lista de números.
// Sin pérdidas: expandirZona(compactarZona(z)) es exactamente z. La web acepta también la versión 1.
import type { Edificio, Punto, Zona } from './tipos.ts';

export const ALTURA_PLANTA = 3.2;

export type ZonaCompacta = Omit<Zona, 'version' | 'edificios'> & {
 version: 2;
 /** Cada edificio: [plantas, x0, z0, dx1, dz1, …] en decímetros enteros, sin repetir el primer vértice al final. */
 edificios: number[][];
 /** Ids de los edificios, en el mismo orden: cuántos caracteres comparte cada uno con el anterior, y el resto. */
 idsEdificios: [comun: number[], resto: string[]];
};

const dm = (v: number) => Math.round(v * 10);
// El mismo redondeo que r1 de plano.ts (con el que el generador calcula la altura), copiado para que el paquete
// principal de la web no comparta plano.ts con la calle 3D. Si dejaran de coincidir, compactarZona lo detecta y falla.
const r1 = (v: number): number => Math.round(v * 10) / 10 || 0;

export function compactarZona(z: Zona): ZonaCompacta {
 const comun: number[] = [], resto: string[] = [];
 let anterior = '';
 const edificios = z.edificios.map(e => {
  const p = e.planta, n = p.length - 1;
  if (n < 3 || p[0][0] !== p[n][0] || p[0][1] !== p[n][1]) throw new Error(`Edificio ${e.id}: la planta no está cerrada`);
  if (e.altura !== r1(e.plantas * ALTURA_PLANTA)) throw new Error(`Edificio ${e.id}: la altura no es plantas × ${ALTURA_PLANTA}`);
  const fila = [e.plantas];
  for (let i = 0; i < n; i++)
   for (const k of [0, 1]) {
    const v = dm(p[i][k]);
    if (v / 10 !== p[i][k]) throw new Error(`Edificio ${e.id}: coordenada ${p[i][k]} no está en decímetros`);
    fila.push(i ? v - dm(p[i - 1][k]) : v);
   }
  let k = 0;
  while (k < anterior.length && k < e.id.length && anterior[k] === e.id[k]) k++;
  comun.push(k);
  resto.push(e.id.slice(k));
  anterior = e.id;
  return fila;
 });
 return { ...z, version: 2, edificios, idsEdificios: [comun, resto] };
}

/** La zona en memoria tal como la usa la web (versión 1). La versión 1 pasa tal cual. */
export function expandirZona(x: Zona | ZonaCompacta): Zona {
 if (x.version === 1) return x;
 const { idsEdificios: [comun, resto], ...z } = x;
 let anterior = '';
 const edificios = x.edificios.map((fila, i): Edificio => {
  const id = anterior.slice(0, comun[i]) + resto[i];
  anterior = id;
  const planta: Punto[] = [];
  let px = 0, pz = 0;
  for (let k = 1; k < fila.length; k += 2) {
   px = k === 1 ? fila[k] : px + fila[k];
   pz = k === 1 ? fila[k + 1] : pz + fila[k + 1];
   planta.push([px / 10, pz / 10]);
  }
  planta.push([planta[0][0], planta[0][1]]);
  return { id, planta, plantas: fila[0], altura: r1(fila[0] * ALTURA_PLANTA) };
 });
 return { ...z, version: 1, edificios };
}

const r6 = (v: number) => Math.round(v * 1e6) / 1e6 || 0;

/**
 * Los rumbos de señales y semáforos con 6 decimales (una millonésima de radián: invisible). Con los 16 decimales
 * de un ángulo calculado, el fichero no gana nada y los detectores de datos sensibles los toman por números de tarjeta.
 */
export function redondearAngulos(z: Zona): Zona {
 return {
  ...z,
  pegables: z.pegables.map(o =>
   o.tipo === 'senal' ? { ...o, rumbo: r6(o.rumbo) }
   : o.tipo === 'semaforo' ? { ...o, coches: o.coches === null ? null : r6(o.coches), peatones: o.peatones === null ? null : r6(o.peatones) }
   : o),
 };
}
