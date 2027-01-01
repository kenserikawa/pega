// Lo que decide la interfaz de la calle compartida, sin React: de quién es lo que se toca y si aún se puede pegar.
import type { Compartido, Denuncia } from './compartido.ts';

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
export function paraQuitar(tipo: Tipo, de: DeQuien): string | null {
 if (de === 'ajena') return null;
 return tipo !== 'pieza' ? 'Despegar' : de === 'en-parte' ? 'Borrar lo mío' : 'Borrar pieza';
}

/** Lo que se le dice a quien denuncia. */
export const TRAS_DENUNCIAR: Record<Denuncia, string> = {
 hecho: 'Denunciada: ya no se ve. La revisará quien lleva el juego.',
 cupo: 'Hoy ya no puedes denunciar más. Mañana, otra vez.',
 revisada: 'Ya se revisó, y se queda.',
 fallo: 'No se ha podido denunciar. Prueba otra vez.',
};

/** Prepara la firma y, si al acabar aún se puede (`sigue`), pega con ella. `alFallar`: no se ha podido preparar; lo que falle después no es cosa de la firma. */
export async function trasPreparar<T>(preparar: () => Promise<T>, sigue: () => boolean, pegar: (firma: T) => void, alFallar: () => void): Promise<void> {
 let firma: T;
 try { firma = await preparar(); } catch { alFallar(); return; }
 if (sigue()) pegar(firma);
}
