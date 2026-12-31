// Lo que se le dice a quien juega con el extintor cuando algo no se puede. En pantalla táctil no hay teclas: se nombra el botón.
import type { NoPinta } from './extintor.ts';
import type { NoPintar } from './zonas.ts';

const NO_PINTAR: Record<NoPintar | 'alto', string> = {
 lejos: 'Acércate a una pared.',
 'no-cabe': 'Esta pared es demasiado estrecha.', 'sin-hueco': 'Aquí no hay sitio para pintar.',
 alto: 'Ahí no llega el chorro.',
};
/** Por qué aquí no se puede pintar. A la pieza del extintor también le puede faltar altura. */
export const noPinta = (por: NoPintar | 'alto', chorro: boolean): string => (chorro && por === 'no-cabe' ? 'Esta pared se queda pequeña para el extintor.' : NO_PINTAR[por]);

const conBote = (tactil: boolean) => `Cárgalo con un bote${tactil ? ': «Recargar»' : ' (R)'}.`;
export const sinChorro = (por: NoPinta, tactil: boolean): string => (por === 'vacio' ? `El extintor está vacío. ${conBote(tactil)}` : 'Le falta la válvula.');
export const yaMontado = (tactil: boolean): string => `Extintor de pintura montado. ${conBote(tactil)}`;
export const noRueda = (tactil: boolean): string => `Con el extintor a cuestas no se monta. Déjalo en el suelo${tactil ? ': «Dejar extintor»' : ' (G)'}.`;
