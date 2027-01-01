// Pintar con un boceto delante: qué toca al ponerse ante una pared y qué pasa tras cada trazo. Cuentas puras.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { acierto, type Rejilla, rejillaDe, terminada } from './boceto.ts';
import type { Pieza, Trazo } from './graffiti.ts';
import type { Mundo } from './mundo.ts';
import type { Medidas, Sitio } from './pared.ts';
import type { TrazoVisto } from './pisado.ts';
import { type NoPintar, zonaParaBoceto, zonaParaExtintor, zonaParaPintar } from './zonas.ts';

/** `retomar`: una de las que están a medias. `boceto`: una pieza nueva, encima de lo que haya. `mano`: a mano alzada, en `pieza` si ya hay una. */
export type QuePintar = { que: 'retomar' | 'boceto' | 'mano'; sitio: Sitio; pieza: Pieza | null };

/** `boceto`: si hay una hoja elegida. Donde no cabe (una pared estrecha), a mano alzada. `nivel`: el de `zonaParaPintar`. `impacto`: con el extintor a cuestas, a qué altura da el chorro; con él no hay bocetos. `enAlto`: el tejado que se pisa, como en `zonaParaPintar`. */
export function quePintar(m: Mundo, desde: { p: Punto; rumbo?: number }, piezas: Pieza[], aMedias: Set<string>, boceto: boolean, pide?: (zona: Medidas) => number, nivel = 0, impacto: number | null = null, enAlto?: number): QuePintar | NoPintar | 'alto' {
 if (impacto !== null) {
  const q = zonaParaExtintor(m, desde.p, piezas, impacto, desde.rumbo);
  return typeof q === 'string' ? q : { que: 'mano', ...q };
 }
 const abiertas = aMedias.size ? piezas.filter(p => aMedias.has(p.id)) : [];
 if (boceto || abiertas.length) {
  const q = zonaParaBoceto(m, desde.p, abiertas, pide, desde.rumbo, nivel, enAlto);
  if (typeof q !== 'string' && (q.pieza || boceto)) return { que: q.pieza ? 'retomar' : 'boceto', ...q };
 }
 const q = zonaParaPintar(m, desde.p, piezas, pide, desde.rumbo, false, nivel, enAlto);
 return typeof q === 'string' ? q : { que: q.pieza && aMedias.has(q.pieza.id) ? 'retomar' : 'mano', ...q };
}

/** El boceto no cambia mientras se pinta: su rejilla se hace una vez. */
const rejillas = new WeakMap<Trazo[], Rejilla>();

/** `gastada`: no le quedan trazos y no ha llegado; sin `gasta` (en la calle compartida, que suelta los más antiguos), nunca. `mio`: ver `acierto`. */
export function trasTrazo(boceto: Trazo[], pintados: TrazoVisto[], mio: Trazo[] = pintados, gasta = true): { valor: number; fuera: number[]; pasa: 'sigue' | 'terminada' | 'gastada' } {
 let suya = rejillas.get(boceto);
 if (!suya) rejillas.set(boceto, suya = rejillaDe(boceto));
 const visto = rejillaDe(pintados), a = acierto(suya, visto, mio === pintados ? visto : rejillaDe(mio));
 return { valor: a.valor, fuera: a.fuera, pasa: terminada(a) ? 'terminada' : gasta && pintados.length >= AJUSTES.maxTrazos ? 'gastada' : 'sigue' };
}

/** La opción que va después de `actual`, dando la vuelta y saltándose las que no valen (`probar` da null); null si no hay otra. */
export function siguienteQue<T, Q>(l: T[], actual: T, probar: (x: T) => Q | null): { cual: T; q: Q } | null {
 for (let k = 1, i = l.indexOf(actual); k < l.length; k++) { const cual = l[(i + k) % l.length], q = probar(cual); if (q !== null) return { cual, q }; }
 return null;
}
