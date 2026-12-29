// El cuaderno de bocetos: unas cuantas hojas, cada una con una pieza guardada trazo a trazo, como las de la pared. Va en su propia
// clave (estrato.v2:<ruta>:cuaderno). La primera hoja se guarda para la pieza de la crew: aquí ni se dibuja ni se lee.
import { AJUSTES } from './ajustes.ts';
import { faltaEnHoja } from './boceto.ts';
import { esTrazo, type Trazo } from './graffiti.ts';

export type Hoja = { trazos: Trazo[]; cambiada: number };
/** `ultima`: la última hoja con la que se ha pintado; null, ninguna todavía. */
export type Cuaderno = { version: 1; hojas: Hoja[]; ultima: number | null };
export const CREW = 0;

const { hojas: CUANTAS } = AJUSTES.cuaderno;
const enBlanco = (): Hoja => ({ trazos: [], cambiada: 0 });
export const CUADERNO_NUEVO: Cuaderno = { version: 1, hojas: Array.from({ length: CUANTAS }, enBlanco), ultima: null };

const lista = (h: Hoja) => faltaEnHoja(h.trazos) === null;
/** Las hojas que se pueden pintar. */
export const usables = (c: Cuaderno): number[] => c.hojas.flatMap((h, n) => (lista(h) ? [n] : []));

export const elegirHoja = (c: Cuaderno, n: number | null): Cuaderno => ({ ...c, ultima: n !== null && c.hojas[n] && lista(c.hojas[n]) ? n : null });

/** Con la que se pinta: la última usada o, si no hay, la primera que se pueda; null, ninguna. */
export const hojaParaPintar = (c: Cuaderno): number | null => c.ultima ?? usables(c)[0] ?? null;

function leerHoja(x: unknown): Hoja {
 const h = x as Partial<Hoja> | null | undefined;
 return h && typeof h === 'object' && Array.isArray(h.trazos) && h.trazos.every(esTrazo) && faltaEnHoja(h.trazos) !== 'larga' && typeof h.cambiada === 'number' && h.cambiada >= 0
  ? { trazos: h.trazos, cambiada: h.cambiada } : enBlanco();
}

/** Lo guardado; las hojas rotas, en blanco. */
export function leerCuaderno(a: Pick<Storage, 'getItem'> | null, clave: string): Cuaderno {
 try {
  const x = JSON.parse(a?.getItem(clave) ?? 'null') as Partial<Cuaderno> | null;
  if (x?.version !== 1 || !Array.isArray(x.hojas)) return CUADERNO_NUEVO;
  const suyas = x.hojas;
  return elegirHoja({ version: 1, hojas: Array.from({ length: CUANTAS }, (_, n) => (n === CREW ? enBlanco() : leerHoja(suyas[n]))), ultima: null }, typeof x.ultima === 'number' ? x.ultima : null);
 } catch { return CUADERNO_NUEVO; }
}

export function guardarCuaderno(a: Pick<Storage, 'setItem'> | null, clave: string, c: Cuaderno): boolean {
 try { if (!a) return false; a.setItem(clave, JSON.stringify(c)); return true; } catch { return false; }
}

/** Cambia una hoja sobre lo último guardado (otra pestaña pudo cambiar las demás): de cada una vale la más nueva. Con la hoja llena, o en la de la crew, no hace nada. */
export function cambiarHoja(a: Storage | null, clave: string, enMemoria: Cuaderno, n: number, trazos: Trazo[], ahora: number): { datos: Cuaderno; guardado: boolean } {
 if (n === CREW || !enMemoria.hojas[n] || faltaEnHoja(trazos) === 'larga') return { datos: enMemoria, guardado: true };
 const leido = leerCuaderno(a, clave);
 const hojas = enMemoria.hojas.map((h, k) => (k === n ? { trazos, cambiada: ahora } : leido.hojas[k].cambiada > h.cambiada ? leido.hojas[k] : h));
 const datos = elegirHoja({ version: 1, hojas, ultima: null }, enMemoria.ultima);
 return { datos, guardado: guardarCuaderno(a, clave, datos) };
}
