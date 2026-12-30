// De qué crew es cada calle: qué piezas terminadas siguen en pie en ella y quién tiene más. La cuenta la lleva el servidor
// (servidor/src/barrio.ts). Sin DOM ni Three.js.
import { rejillaDe } from '../calle/boceto.ts';
import type { Pieza } from '../calle/graffiti.ts';
import { metrosDePieza } from '../calle/obra.ts';
import type { Medidas } from '../calle/pared.ts';
import { loQueSeVe, recortado } from '../calle/pisado.ts';
import { piezasDe } from './cuadros.ts';
import type { MarcaTrazo } from './marcas.ts';

type Sitio = { edificio: string; tramo: number; s: number; y: number } & Medidas;
/** Una pieza terminada que cuenta. `id`: el de su firma. `piezas`: la suya y sus capas. `celdas`: cuadraditos que se le veían al terminarla. */
export type EnPie = { id: string; piezas: string[]; crew: string; autor: string; cuadro: string; celdas: number } & Sitio;
/** `duena`: vacía, de nadie. Se guarda porque en un empate manda quien ya la tenía. */
export type Calle = { duena: string; piezas: EnPie[] };

/** Con menos de esta parte a la vista, cae. */
export const PARTE_EN_PIE = 0.5;
const COINCIDE = 0.5, REDONDEO = 1e-6;

/** Cuántas tiene cada crew. `vale`: si la crew sigue en juego. */
export function cuantas(c: Calle, vale: (crew: string) => boolean): Record<string, number> {
 const r: Record<string, number> = {};
 for (const { crew } of c.piezas) if (vale(crew)) r[crew] = (r[crew] ?? 0) + 1;
 return r;
}

export function duenaDe(c: Calle, vale: (crew: string) => boolean): string {
 const l = Object.entries(cuantas(c, vale)), mas = Math.max(0, ...l.map(x => x[1])), arriba = l.filter(x => x[1] === mas).map(x => x[0]);
 return arriba.length === 1 ? arriba[0] : arriba.includes(c.duena) ? c.duena : '';
}

/** La parte de la más pequeña que cae en la otra, de 0 a 1. */
function encima(a: Sitio, b: Sitio): number {
 if (a.edificio !== b.edificio || a.tramo !== b.tramo) return 0;
 const comun = (d: number, x: number, y: number) => Math.max(0, Math.min(x, y, (x + y) / 2 - Math.abs(d)));
 return (comun(a.s - b.s, a.ancho, b.ancho) * comun(a.y - b.y, a.alto, b.alto)) / Math.min(a.ancho * a.alto, b.ancho * b.alto);
}
/** Si están una encima de la otra: terminar la de arriba tumba la de abajo. */
export const coinciden = (a: Sitio, b: Sitio): boolean => encima(a, b) >= COINCIDE - REDONDEO;
export const seTocan = (a: Sitio, b: Sitio): boolean => encima(a, b) > 0;

/**
 * Cuántos cuadraditos se ven de lo que `autor` pintó en `piezas`, y sus metros de trazo; null si no queda nada suyo. `trazos`: los del
 * cuadro, por n. `donde`: el centro de una pieza en su pared (`deFrente`). Se mide igual que en el navegador: lo que se ve en la calle.
 */
export function medir({ autor, piezas }: Pick<EnPie, 'autor' | 'piezas'>, trazos: MarcaTrazo[], autorDe: (id: string) => string | undefined, donde: (p: Pieza) => [number, number]): { celdas: number; metros: number } | null {
 const suya = (t: MarcaTrazo) => piezas.includes(t.pieza) && autorDe(t.id) === autor, propios = trazos.filter(suya);
 if (!propios.length) return null;
 const { edificio, tramo } = propios[0], [id, ...capas] = piezas;
 const v = loQueSeVe({ id, capas, mios: propios.map(t => recortado(t.id)) }, piezasDe(trazos.filter(t => t.edificio === edificio && t.tramo === tramo)), donde);
 return v && { celdas: rejillaDe(v.visto).celdas.reduce((n, x) => n + (x ? 1 : 0), 0), metros: metrosDePieza({ trazos: v.mio }) };
}
