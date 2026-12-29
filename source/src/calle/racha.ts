// La racha: cuántas piezas llevas seguidas sin que te pillen ni te maten, y la mejor. Va en su propia clave (estrato.v2:<ruta>:racha):
// perderla no toca lo pintado, lo pegado ni la obra. Cuentas puras: las usa la vista y se prueban solas.

/** `contadas`: las últimas piezas que ya han contado. No se vacía al perder la racha: retocarlas no la devuelve. */
export type Racha = { version: 1; cuenta: number; record: number; contadas: string[] };
const RECUERDA = 200;

/** Sin racha todavía. `piezas`, lo que ya estaba pintado: tampoco suma al retocarlo. `aMedias`: las que sí sumarán al terminarlas. */
export const rachaNueva = (piezas: string[], aMedias: Set<string> = new Set()): Racha => ({ version: 1, cuenta: 0, record: 0, contadas: piezas.filter(p => !aMedias.has(p)).slice(-RECUERDA) });

/** Una pieza más; `vale`, si es de las que cuentan. Si no cuenta, devuelve la misma racha. */
export function sumarPieza(r: Racha, pieza: { id: string; vale: boolean }): Racha {
 if (!pieza.vale || r.contadas.includes(pieza.id)) return r;
 const cuenta = r.cuenta + 1;
 return { ...r, cuenta, record: Math.max(r.record, cuenta), contadas: [...r.contadas, pieza.id].slice(-RECUERDA) };
}

export const perderRacha = (r: Racha): Racha => ({ ...r, cuenta: 0 });

const entero = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 1e6;
const id = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64;
/** Lo guardado; null si no hay nada o no se entiende. */
export function leerRacha(a: Pick<Storage, 'getItem'> | null, clave: string): Racha | null {
 try {
  const x = JSON.parse(a?.getItem(clave) ?? 'null') as Partial<Racha> | null;
  if (!x || x.version !== 1 || !entero(x.cuenta) || !entero(x.record) || x.record < x.cuenta || !Array.isArray(x.contadas) || x.contadas.length > RECUERDA || !x.contadas.every(id)) return null;
  return { version: 1, cuenta: x.cuenta, record: x.record, contadas: [...x.contadas] };
 } catch { return null; }
}

/** false si no se ha podido guardar: la racha sigue en memoria. */
export function guardarRacha(a: Pick<Storage, 'setItem'> | null, clave: string, r: Racha): boolean {
 try { if (!a) return false; a.setItem(clave, JSON.stringify(r)); return true; } catch { return false; }
}
