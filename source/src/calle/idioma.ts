// Los textos de la calle en el idioma de ahora, también para lo que no es React (la escena, los lienzos). En React, `useTextos` (useTextos.ts).
// Ni el servidor ni lo que él importa de aquí (comun/, ajustes, metro, emotes…) puede importar esto: cargaría con los dos diccionarios.
import type { Idioma, Idiomas } from '../comun/idioma.ts';
import { en } from './textos/en.ts';
import { es, type Textos } from './textos/es.ts';

export type { Textos };
export const TEXTOS: Record<Idioma, Textos> = { es, en };
export type FuenteIdioma = Pick<Idiomas, 'actual' | 'poner' | 'alCambiar'>;
/** Un texto sin decidir aún en qué idioma: se pregunta al enseñarlo, y así cambia con él. */
export type Dice = (T: Textos) => string;

let fuente: FuenteIdioma = { actual: 'es', poner() {}, alCambiar: () => () => {} };
/** De dónde sale el idioma. Lo pone App antes de enseñar la calle; hasta entonces, español. */
export const conectarIdioma = (f: FuenteIdioma): void => { fuente = f; };
export const idioma = (): Idioma => fuente.actual;
export const ponerIdioma = (i: Idioma): void => fuente.poner(i);
export const alCambiarIdioma = (f: () => void): (() => void) => fuente.alCambiar(f);
export const textos = (): Textos => TEXTOS[fuente.actual];

/** Todo lo que se oye por la calle. */
export const frasesDe = ({ frases: f }: Textos): string[] => [...Object.values(f.opinion).flat(), ...f.gritos, ...f.historias.flat(), ...Object.values(f.oficio).flat(), ...f.seCalla, ...f.teHaVisto];
let deEs: Map<string, number> | null = null;
/**
 * Una frase de la calle en el idioma de ahora. Quien la dice la elige en español, que hace de clave; se traduce al dibujarla, y si se cambia de
 * idioma a media frase, cambia también. Cada lista tiene las mismas en los dos, en el mismo orden.
 */
export function fraseDicha(frase: string): string {
 if (fuente.actual === 'es') return frase;
 deEs ??= new Map(frasesDe(es).map((x, i) => [x, i]));
 const i = deEs.get(frase);
 return i === undefined ? frase : frasesDe(textos())[i];
}
