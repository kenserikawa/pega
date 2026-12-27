// Comprueba que lo descargado tiene la forma de una zona antes de montarla.
import type { ZonaCompacta } from '../../datos/lib/compacto.ts';
import type { Relieve, Zona } from '../../datos/lib/tipos.ts';

/** Polígonos compactos: listas de anillos de 3 puntos o más, en enteros. Pueden faltar (ficheros de antes de las aceras). */
const sonPoligonos = (x: unknown) => x === undefined || (Array.isArray(x) && x.every(p => Array.isArray(p) && p.length > 0
 && p.every(f => Array.isArray(f) && f.length >= 6 && f.length % 2 === 0 && f.every(Number.isInteger))));

/** Una rejilla completa de al menos 2 × 2, en enteros. Puede faltar (ficheros de antes del relieve). */
const esRelieve = (r: Relieve | undefined) => r === undefined || (!!r && [r.x0, r.z0, r.nivel].every(Number.isFinite) && r.paso > 0
 && Number.isInteger(r.columnas) && r.columnas > 1 && Array.isArray(r.cotas) && r.cotas.length >= 2 * r.columnas
 && r.cotas.length % r.columnas === 0 && r.cotas.every(Number.isInteger));

/** Versión 1 (edificios como objetos) o 2 (compacta: ver datos/lib/compacto.ts). */
export function esZona(x: unknown): x is Zona | ZonaCompacta {
 const z = x as Zona | ZonaCompacta | null;
 if (!z || typeof z !== 'object' || !(z.version === 1 || z.version === 2)) return false;
 if (![z.limite, z.edificios, z.calles, z.pegables, z.cruces, z.fuentes].every(Array.isArray)) return false;
 if (!esRelieve(z.relieve)) return false;
 if (z.version === 1) return true;
 if (!sonPoligonos(z.aceras) || !sonPoligonos(z.peatonales)) return false;
 const ids = z.idsEdificios, n = z.edificios.length;
 return Array.isArray(ids) && Array.isArray(ids[0]) && Array.isArray(ids[1]) && ids[0].length === n && ids[1].length === n
  && z.edificios.every(f => Array.isArray(f) && f.length >= 7 && f.length % 2 === 1 && f.every(Number.isInteger));
}
