// Lo que decide la interfaz de la calle compartida, sin React: de quién es lo que se toca y si aún se puede pegar.
import { type Textos, textos } from '../idioma.ts';
import type { Compartido } from './compartido.ts';

export type Tipo = 'poster' | 'pegatina' | 'pieza';
/** `de-antes`: solo está en este navegador. `en-parte`: una pieza con trazos de uno y de otros. */
export type DeQuien = 'de-antes' | 'mia' | 'en-parte' | 'ajena';

/** `comun`: está entre lo compartido. */
export function deQuien({ tipo, id }: { tipo: Tipo; id: string }, comun: boolean, red: Pick<Compartido, 'esMia' | 'todaMia'> | undefined): DeQuien {
 if (!comun || !red) return 'de-antes';
 if (!red.esMia(id)) return 'ajena';
 return tipo === 'pieza' && !red.todaMia(id) ? 'en-parte' : 'mia';
}

/** Cómo se llama quitarlo; null si no se puede. */
export function quitarDe(tipo: Tipo, de: DeQuien): keyof Textos['red']['quitar'] | null {
 if (de === 'ajena') return null;
 return tipo !== 'pieza' ? 'despegar' : de === 'en-parte' ? 'loMio' : 'pieza';
}
export function paraQuitar(tipo: Tipo, de: DeQuien): string | null { const q = quitarDe(tipo, de); return q && textos().red.quitar[q]; }

/** Prepara la firma y, si al acabar aún se puede (`sigue`), pega con ella. `alFallar`: no se ha podido preparar; lo que falle después no es cosa de la firma. */
export async function trasPreparar<T>(preparar: () => Promise<T>, sigue: () => boolean, pegar: (firma: T) => void, alFallar: () => void): Promise<void> {
 let firma: T;
 try { firma = await preparar(); } catch { alFallar(); return; }
 if (sigue()) pegar(firma);
}
