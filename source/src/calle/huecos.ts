// La regla de la calle: de donde puedes acabar, puedes volver. Aquí, lo que el juego hace con lo que encuentra el detector (datos/huecos.ts):
// los patios sin salida se tapan, y pasan a ser un tejado más; el fichero del barrio no cambia ni una coordenada, la lista se aplica al montar el mundo.
import type { Edificio, Punto, Zona } from '../../datos/lib/tipos.ts';

/**
 * Un hueco, como lo escribe el generador. `c`: una casilla suya, que le da nombre. `m2`: los que se pisan. `deja`: excepción de `datos/huecos.json`, se queda abierto.
 * `tapas`: los trozos sin agujeros que lo cubren hasta las fachadas; cada uno, [altura en cm, x0, z0, dx1, dz1…] en decímetros, sin repetir el primer punto.
 */
export type Hueco = { c: Punto; m2: number; deja?: true; tapas: number[][] };

const PREFIJO = 'hueco:';
/** ¿Es la tapa de un hueco, y no una casa del Catastro? No tiene fachada a la calle: ni se pinta ni se pega en ella. */
export const esTapa = (id: string): boolean => id.startsWith(PREFIJO);
/** El nombre de un hueco: el de sus tapas, sin el número de trozo. */
export const claveHueco = (h: Pick<Hueco, 'c'>): string => h.c.join(',');
/** De qué hueco es una tapa. */
export const huecoDeTapa = (id: string): string => id.slice(PREFIJO.length, id.lastIndexOf('/'));

/** La planta de una tapa, cerrada como las de los edificios. */
export function plantaDe(tapa: number[]): Punto[] {
 const r: Punto[] = [];
 let x = 0, z = 0;
 for (let k = 1; k < tapa.length; k += 2) { x += tapa[k]; z += tapa[k + 1]; r.push([x / 10, z / 10]); }
 r.push(r[0]);
 return r;
}

const ALTURA_PLANTA = 3.2;
/** Las tapas, como edificios: cada trozo con su propia referencia, que así cuenta las plantas desde su suelo y no desde el de otro trozo. */
export const tapasDe = (huecos: readonly Hueco[]): Edificio[] => huecos.flatMap(h => (h.deja ? [] : h.tapas.map((t, k): Edificio => {
 const altura = t[0] / 100;
 return { id: `${PREFIJO}${claveHueco(h)}/${k + 1}`, planta: plantaDe(t), plantas: Math.max(1, Math.round(altura / ALTURA_PLANTA)), altura };
})));

const tapadas = new WeakMap<Zona, Zona>();
/** El barrio con los patios tapados. Siempre el mismo objeto para la misma zona: el terreno y el mundo se calculan una vez por zona. */
export function tapar(z: Zona, huecos: readonly Hueco[]): Zona {
 let r = tapadas.get(z);
 if (!r) tapadas.set(z, r = { ...z, edificios: [...z.edificios, ...tapasDe(huecos)] });
 return r;
}

/** Una escalera de mano, de un tejado al de al lado, más alto: en qué lado de qué edificio (el alto) se apoya y a cuántos metros de su principio. Como las de incendios de los ajustes. */
export type Mano = { edificio: string; tramo: number; s: number };
