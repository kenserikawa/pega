// El cuaderno de bocetos: unas cuantas hojas, cada una con una pieza guardada trazo a trazo, como las de la pared. Va en su propia
// clave (estrato.v2:<ruta>:cuaderno). La primera hoja se guarda para la pieza de la crew: aquí ni se dibuja ni se lee.
import { AJUSTES } from './ajustes.ts';
import { faltaEnHoja } from './boceto.ts';
import { esTrazo, type Trazo } from './graffiti.ts';

export type Hoja = { trazos: Trazo[]; cambiada: number };
/** `ultima`: la última hoja con la que se ha pintado; null, ninguna todavía. `cuenta`: de cuál es; sin ella, de quien juega aquí sin sesión. */
export type Cuaderno = { version: 1; hojas: Hoja[]; ultima: number | null; cuenta?: string };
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

/** El cuaderno con la pieza de la crew en su hoja, para verla y pintarla: esa hoja nunca se guarda ni se manda a la cuenta. */
export const conCrew = (c: Cuaderno, pieza: Trazo[] | null): Cuaderno => (pieza ? { ...c, hojas: c.hojas.map((h, n) => (n === CREW ? { trazos: pieza, cambiada: 0 } : h)) } : c);

function leerHoja(x: unknown): Hoja {
 const h = x as Partial<Hoja> | null | undefined;
 return h && typeof h === 'object' && Array.isArray(h.trazos) && h.trazos.every(esTrazo) && faltaEnHoja(h.trazos) !== 'larga' && typeof h.cambiada === 'number' && h.cambiada >= 0
  ? { trazos: h.trazos, cambiada: h.cambiada } : enBlanco();
}

/** Las cuatro hojas que traiga `x`; las rotas y las que falten, en blanco. */
const leerHojas = (x: unknown[]): Hoja[] => Array.from({ length: CUANTAS }, (_, n) => (n === CREW ? enBlanco() : leerHoja(x[n])));

/** Lo guardado; las hojas rotas, en blanco. */
export function leerCuaderno(a: Pick<Storage, 'getItem'> | null, clave: string): Cuaderno {
 try {
  const x = JSON.parse(a?.getItem(clave) ?? 'null') as Partial<Cuaderno> | null;
  if (x?.version !== 1 || !Array.isArray(x.hojas)) return CUADERNO_NUEVO;
  return elegirHoja({ version: 1, hojas: leerHojas(x.hojas), ultima: null, ...(typeof x.cuenta === 'string' && { cuenta: x.cuenta }) }, typeof x.ultima === 'number' ? x.ultima : null);
 } catch { return CUADERNO_NUEVO; }
}

export function guardarCuaderno(a: Pick<Storage, 'setItem'> | null, clave: string, c: Cuaderno): boolean {
 try { if (!a) return false; a.setItem(clave, JSON.stringify(c)); return true; } catch { return false; }
}

/** De cada hoja, la que se cambió más tarde. */
const masNuevas = (a: Hoja[], b: Hoja[]): Hoja[] => a.map((h, k) => (b[k].cambiada > h.cambiada ? b[k] : h));

/** Las hojas que se mandan a esa cuenta: las de otra no se le mandan. */
export const hojasPara = (c: Cuaderno, cuenta: string): Hoja[] => (c.cuenta === undefined || c.cuenta === cuenta ? c.hojas : []);

/**
 * El cuaderno con lo que ha contestado la cuenta, que ya viene junto con lo que se le mandó (`mandado`). Lo que se haya dibujado mientras
 * contestaba sigue; si el cuaderno era de otra cuenta, se queda el de esta.
 */
export function conLaCuenta(ahora: Cuaderno, mandado: Cuaderno, cuenta: string, contesta: unknown): Cuaderno {
 if (!Array.isArray(contesta)) return ahora;
 const suyas = leerHojas(contesta), mia = ahora.cuenta === undefined || ahora.cuenta === cuenta;
 // Sin cambios desde que se mandó, vale tal cual: si el reloj de aquí iba adelantado, la hora buena es la suya.
 const hojas = !mia ? suyas : suyas.map((h, k) => (ahora.hojas[k].cambiada === mandado.hojas[k].cambiada || h.cambiada > ahora.hojas[k].cambiada ? h : ahora.hojas[k]));
 return elegirHoja({ version: 1, hojas, ultima: null, cuenta }, ahora.ultima);
}

/** Cambia una hoja sobre lo último guardado (otra pestaña pudo cambiar las demás): de cada una vale la más nueva. Con la hoja llena, o en la de la crew, no hace nada. */
export function cambiarHoja(a: Storage | null, clave: string, enMemoria: Cuaderno, n: number, trazos: Trazo[], ahora: number): { datos: Cuaderno; guardado: boolean } {
 if (n === CREW || !enMemoria.hojas[n] || faltaEnHoja(trazos) === 'larga') return { datos: enMemoria, guardado: true };
 const leido = leerCuaderno(a, clave);
 const juntas = masNuevas(enMemoria.hojas, leido.hojas), cuenta = leido.cuenta ?? enMemoria.cuenta;
 // Aunque el reloj vaya hacia atrás, lo último que se dibuja es lo último.
 const hojas = juntas.map((h, k) => (k === n ? { trazos, cambiada: Math.max(ahora, h.cambiada + 1) } : h));
 const datos = elegirHoja({ version: 1, hojas, ultima: null, ...(cuenta && { cuenta }) }, enMemoria.ultima);
 return { datos, guardado: guardarCuaderno(a, clave, datos) };
}
