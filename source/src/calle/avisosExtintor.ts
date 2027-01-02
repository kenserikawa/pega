// Lo que se le dice a quien juega con el extintor cuando algo no se puede. En pantalla táctil no hay teclas: se nombra el botón.
import type { NoPinta } from './extintor.ts';
import { textos } from './idioma.ts';
import type { NoPintar } from './zonas.ts';

/** Por qué aquí no se puede pintar. A la pieza del extintor también le puede faltar altura. */
export const noPinta = (por: NoPintar | 'alto', chorro: boolean): string => textos().noPinta[chorro && por === 'no-cabe' ? 'pequena' : por];
export const sinChorro = (por: NoPinta, tactil: boolean): string => (por === 'vacio' ? textos().noPinta.vacio(tactil) : textos().noPinta.sinValvula);
export const yaMontado = (tactil: boolean): string => textos().noPinta.montado(tactil);
export const noRueda = (tactil: boolean): string => textos().noPinta.noRueda(tactil);
