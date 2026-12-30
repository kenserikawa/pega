// Una banda de aparcamiento, repartida en plazas: la usan los datos, para poner los coches, y la web, para pintarlas en el mismo sitio.
import type { Punto } from './tipos.ts';

/** `contorno`: el de OpenStreetMap. `eje`: el punto del eje de su calle más cercano a su centro. `hondo`: en una calle con calzada, que va por debajo de la acera. */
export type Banda = { contorno: Punto[]; eje: Punto; hondo: boolean };
/** En metros: cada cuánto van en fila y en batería, desde qué ancho de banda van en batería, y el largo que pide un coche suelto. */
export const PLAZAS = { fila: 5.3, bateria: 2.5, ancha: 3.5, una: 4.3 };
/** El rectángulo de una banda: desde la esquina `a`, `largo` hacia `u` y `ancho` hacia `n`. Las plazas, `cuantas`, van cada `paso` metros desde `desde`. */
export type Reparto = { a: Punto; u: Punto; n: Punto; largo: number; ancho: number; bateria: boolean; paso: number; cuantas: number; desde: number };

export const centroDe = (b: Punto[]): Punto => [b.reduce((s, p) => s + p[0], 0) / b.length, b.reduce((s, p) => s + p[1], 0) / b.length];

export function repartir(contorno: Punto[]): Reparto {
 const lados = contorno.map((a, i) => { const z = contorno[(i + 1) % contorno.length]; return { a, z, l: Math.hypot(z[0] - a[0], z[1] - a[1]) }; });
 const { a, z, l: largo } = lados.reduce((x, y) => (y.l > x.l ? y : x)), u: Punto = [(z[0] - a[0]) / largo, (z[1] - a[1]) / largo];
 const area = Math.abs(contorno.reduce((t, p, i) => { const q = contorno[(i + 1) % contorno.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, ancho = area / largo;
 const c = centroDe(contorno), lado = Math.sign((c[0] - a[0]) * -u[1] + (c[1] - a[1]) * u[0]) || 1, n: Punto = [-u[1] * lado, u[0] * lado];
 const bateria = ancho >= PLAZAS.ancha, paso = bateria ? PLAZAS.bateria : PLAZAS.fila, cuantas = Math.floor((largo + 0.3) / paso) || (largo >= PLAZAS.una ? 1 : 0);
 return { a, u, n, largo, ancho, bateria, paso, cuantas, desde: (largo - cuantas * paso) / 2 };
}
