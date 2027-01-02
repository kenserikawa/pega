import { useSyncExternalStore } from 'react';
import { alCambiarIdioma, idioma, textos, type Textos } from './idioma.ts';

/** Los textos de ahora: quien los usa se vuelve a pintar al cambiar de idioma. */
export function useTextos(): Textos { useSyncExternalStore(alCambiarIdioma, idioma, idioma); return textos(); }
