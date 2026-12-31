// La regla de la calle: de donde puedes acabar, puedes volver. Aquí, lo que el juego hace con lo que encuentra el detector (datos/huecos.ts):
// los patios sin salida se tapan, y pasan a ser un tejado más; el fichero del barrio no cambia ni una coordenada, la lista se aplica al montar el mundo.
import type { Edificio, Punto, Zona } from '../../datos/lib/tipos.ts';

/**
 * Un hueco, como lo escribe el generador. `c`: una casilla suya, que le da nombre. `m2`: los que se pisan. `deja`: excepción de `datos/huecos.json`, se queda abierto.
 * `tapas`: los trozos sin agujeros que lo cubren hasta las fachadas; cada uno, [altura en cm, x0, z0, dx1, dz1…] en decímetros, sin repetir el primer punto.
 * `luz`: su claraboya, si cabe: [x, z, lado en metros, giro en radianes, en qué trozo de la tapa cae].
 */
export type Hueco = { c: Punto; m2: number; deja?: true; tapas: number[][]; luz?: [x: number, z: number, lado: number, giro: number, trozo: number] };

export const PREFIJO = 'hueco:';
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
/** Lo que se decide a mano sobre un hueco (por su clave) o un tejado (por el id de su edificio), en datos/huecos.json. `dejar`: no se toca. `tapar`: lo de siempre, por si se quiere dejar dicho. `salida`: ese tejado se abre, y el generador le busca vuelta. */
export type Excepcion = 'dejar' | 'tapar' | 'salida';
export type Mano = { edificio: string; tramo: number; s: number };

/** El cristal de una claraboya: sus cuatro esquinas y la tapa en la que está. */
export type Claraboya = { esquinas: [Punto, Punto, Punto, Punto]; tapa: string };
/** Las claraboyas de los patios tapados. */
export const claraboyasDe = (huecos: readonly Hueco[]): Claraboya[] => huecos.flatMap(h => {
 if (h.deja || !h.luz) return [];
 const [x, z, lado, giro, trozo] = h.luz, ux = (Math.sin(giro) * lado) / 2, uz = (Math.cos(giro) * lado) / 2;
 return [{ esquinas: [[x + ux - uz, z + uz + ux], [x + ux + uz, z + uz - ux], [x - ux + uz, z - uz - ux], [x - ux - uz, z - uz + ux]], tapa: `${PREFIJO}${claveHueco(h)}/${trozo + 1}` }];
});

/** La red de seguridad: desde cuándo (s) se sabe que no hay salida, o null, y las veces que ha tenido que sacar a alguien en esta partida. Debería quedarse en 0: cada una es un sitio que el detector no vio. */
export type Red = { desde: number | null; rescates: number };
export const redNueva = (): Red => ({ desde: null, rescates: 0 });
/**
 * Tras mirar si quien estaba en `de` tiene salida. `a`: dónde habría que ponerlo (null si está bien). `cabia`: el cuerpo cabía donde estaba.
 * `seQueda`: sigue quieto donde se miró. `empezo`: cuándo se empezó a mirar, que puede llevar segundos (va a trozos, entre fotograma y fotograma) y cuentan.
 * `aparta`: no cabía, o basta con moverlo un poco: se le pone al lado ya y sin más, como siempre, si sigue quieto.
 * `saca`: cabía, pero lleva `espera` segundos sin salida; a la calle, con aviso, aunque dé vueltas.
 */
export function pasoRed(r: Red, x: { de: Punto; a: Punto | null; cabia: boolean; seQueda: boolean; ahora: number; empezo?: number }, { espera, cerca }: { espera: number; cerca: number }): { red: Red; hace: 'nada' | 'aparta' | 'saca' } {
 if (!x.a) return { red: { ...r, desde: null }, hace: 'nada' };
 if (!x.cabia || Math.hypot(x.a[0] - x.de[0], x.a[1] - x.de[1]) <= cerca) return { red: r, hace: x.seQueda ? 'aparta' : 'nada' };
 const desde = r.desde ?? x.empezo ?? x.ahora;
 return x.ahora - desde >= espera ? { red: { desde: null, rescates: r.rescates + 1 }, hace: 'saca' } : { red: { ...r, desde }, hace: 'nada' };
}
