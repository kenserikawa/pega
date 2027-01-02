import type { Idioma } from '../../comun/idioma.ts';
/** Cada idioma, en su lengua. El orden es el del interruptor. */
export const NOMBRE_IDIOMA: Record<Idioma, string> = { es: 'Español', en: 'English' };
export const IDIOMAS = Object.keys(NOMBRE_IDIOMA) as Idioma[];
