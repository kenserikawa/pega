// El calor: de 0 a `maximo`, lo que la patrulla se ha calentado contigo. Va en su propia clave (la pasa quien llama). Cuentas puras: se prueban solas.
import { AJUSTES } from './ajustes.ts';

/** `frio`: segundos tranquilos seguidos hacia la siguiente bajada. Sin calor, 0. */
export type Calor = { version: 1; nivel: number; frio: number };

export const calorNuevo = (): Calor => ({ version: 1, nivel: 0, frio: 0 });

/** Te ven y empieza una persecución: uno más, o dos si estabas en alto. */
export const alVerte = (c: Calor, enAlto: boolean): Calor => ({ ...c, nivel: Math.min(AJUSTES.calor.maximo, c.nivel + (enAlto ? 2 : 1)) });

export const alCogerte = (_: Calor): Calor => calorNuevo();

export function alTerminarLimpio(c: Calor): Calor {
 const nivel = c.nivel - AJUSTES.calor.limpio;
 return nivel > 0 ? { ...c, nivel } : calorNuevo();
}

/** `dt` segundos de juego: cada `enfria` seguidos sin persecución, uno menos; una persecución vuelve a empezar la cuenta. Si no cambia nada, devuelve el mismo. */
export function pasoCalor(c: Calor, dt: number, perseguido: boolean): Calor {
 if (c.nivel === 0) return c;
 if (perseguido) return c.frio ? { ...c, frio: 0 } : c;
 const { enfria } = AJUSTES.calor, frio = c.frio + dt, nivel = c.nivel - Math.floor(frio / enfria);
 return nivel > 0 ? { ...c, nivel, frio: frio % enfria } : calorNuevo();
}

/** Cómo es la patrulla con ese calor; un nivel que no es de 0 a `maximo` se acota. */
export const efectos = (nivel: number): typeof AJUSTES.calor.niveles[number] => AJUSTES.calor.niveles[Math.max(0, Math.min(AJUSTES.calor.maximo, Math.floor(nivel) || 0))];

/** Lo guardado; null si no hay nada o no se entiende. */
export function leerCalor(a: Pick<Storage, 'getItem'> | null, clave: string): Calor | null {
 try {
  const x = JSON.parse(a?.getItem(clave) ?? 'null') as Partial<Calor> | null;
  if (!x || x.version !== 1 || !Number.isInteger(x.nivel) || x.nivel! < 0 || x.nivel! > AJUSTES.calor.maximo || !Number.isFinite(x.frio) || x.frio! < 0 || x.frio! >= AJUSTES.calor.enfria) return null;
  return { version: 1, nivel: x.nivel!, frio: x.nivel ? x.frio! : 0 };
 } catch { return null; }
}

/** false si no se ha podido guardar: el calor sigue en memoria. */
export function guardarCalor(a: Pick<Storage, 'setItem'> | null, clave: string, c: Calor): boolean {
 try { if (!a) return false; a.setItem(clave, JSON.stringify(c)); return true; } catch { return false; }
}
