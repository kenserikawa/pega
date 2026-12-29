// Dónde se pinta y se pega en los monumentos. Los que tienen buena base son pared (como una casa: valen graffiti y póster); en las esculturas
// sueltas solo se pega. Sin Three.js: también lo usa el servidor, para saber si una marca cabe donde dice.
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';

export type Lugar = { p: Punto; rumbo: number };
/** El centro de cada monumento y hacia dónde mira. */
export const LUGARES = {
 'daoiz-velarde': { p: [366.2, -180.5], rumbo: -0.11 },
 'arco-monteleon': { p: [366.8, -185.8], rumbo: -0.11 },
 lecturas: { p: [356, -165.1], rumbo: 2.56 },
 'joven-caminando': { p: [527.9, 143.1], rumbo: 2.4 },
 'tras-julia': { p: [99.8, 104.28], rumbo: 0.03 },
 paseante: { p: [216, -137.1], rumbo: -0.14 },
 'pardo-bazan': { p: [-377.4, -117.5], rumbo: 0.2 },
 'clara-campoamor': { p: [-184.5, -197.2], rumbo: 1.6 },
 'clara-del-rey': { p: [-79.7, -216], rumbo: 1.6 },
 'dos-columnas': { p: [-113, -385.1], rumbo: 1.6 },
 afligidos: { p: [-332.6, -21.4], rumbo: 0.4 },
} satisfies Record<string, Lugar>;
type Cual = keyof typeof LUGARES;

/** Un punto de las medidas del monumento (mira a +z), en el mundo. */
export const enLugar = ({ p, rumbo }: Lugar, x: number, z: number): Punto => [p[0] + x * Math.cos(rumbo) + z * Math.sin(rumbo), p[1] - x * Math.sin(rumbo) + z * Math.cos(rumbo)];

const MURO = 'monumento:';
export const esMuro = (edificio: string) => edificio.startsWith(MURO);
/** Las cuatro paredes de una base, de `x0` a `x1` y de `z0` a `z1`, hasta `altura`. */
const muro = (de: Cual, cual: string, x0: number, x1: number, z0: number, z1: number, altura: number): Edificio =>
 ({ id: `${MURO}${de}${cual}`, planta: ([[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]] as Punto[]).map(([x, z]) => enLugar(LUGARES[de], x, z)), plantas: 1, altura });
/** Las medidas de las bases: las mismas con que se esculpen. */
export const PEDESTAL = { ancho: 2.6, fondo: 1.7, alto: 2.15 };
export const ARCO = { ancho: 8.2, hueco: 4.2, arranque: 4, alero: 7.6, fondo: 2.4, zocalo: 1.3 };
export const CONDESA = { ancho: 3, fondo: 2, alto: 2.75 };
export const MUROS: readonly Edificio[] = [
 muro('daoiz-velarde', '', -PEDESTAL.ancho / 2, PEDESTAL.ancho / 2, -PEDESTAL.fondo / 2, PEDESTAL.fondo / 2, PEDESTAL.alto - 0.05),
 muro('arco-monteleon', ':izquierda', -ARCO.ancho / 2, -ARCO.hueco / 2, -ARCO.fondo / 2, ARCO.fondo / 2, ARCO.arranque),
 muro('arco-monteleon', ':derecha', ARCO.hueco / 2, ARCO.ancho / 2, -ARCO.fondo / 2, ARCO.fondo / 2, ARCO.arranque),
 muro('pardo-bazan', '', -CONDESA.ancho / 2, CONDESA.ancho / 2, -CONDESA.fondo / 2, CONDESA.fondo / 2, CONDESA.alto - 0.05),
];

/**
 * Una escultura en la que se pega. `p`, su eje; `r`, lo que abulta más o menos; entre `y0` e `y1` metros se llega a pegar. La pegatina se guarda como en
 * un poste (el ángulo y la altura) y se amolda a la forma de verdad al dibujarla (tallado.ts). `de`: de qué monumento es.
 */
export type Escultura = { id: string; tipo: 'escultura'; de: string; p: Punto; r: number; y0: number; y1: number };
const escultura = (de: Cual, r: number, y1: number, cual = '', x = 0, z = 0): Escultura => ({ id: `escultura:${de}${cual}`, tipo: 'escultura', de, p: enLugar(LUGARES[de], x, z), r, y0: 0.3, y1 });
export const ESCULTURAS: readonly Escultura[] = [
 escultura('lecturas', 0.6, 1.6),
 escultura('joven-caminando', 0.3, 1.7),
 escultura('tras-julia', 0.25, 1.65),
 escultura('paseante', 0.3, 1.75),
 escultura('clara-campoamor', 0.42, 2.45),
 escultura('clara-del-rey', 0.4, 1.9),
 escultura('dos-columnas', 0.27, 2.45, ':alta', -0.45),
 escultura('dos-columnas', 0.32, 1.3, ':baja', 0.45, 0.1),
 escultura('afligidos', 2.15, 0.7),
];
