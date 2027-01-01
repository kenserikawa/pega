// Tus piezas terminadas, para la gente que tiene algo que hacer con ellas: el turista las fotografía y el barrendero las borra. Cuentas puras.
import { AJUSTES } from './ajustes.ts';
import { type Graffiti, type Pieza } from './graffiti.ts';
import { metrosDePieza } from './obra.ts';
import type { Obra } from './opiniones.ts';

/** Una obra tuya que mira la gente, con el id de su pieza. */
export type ObraTuya = Obra & { pieza: string };
/** Lo que hace falta saber de lo pintado: `amedias`, los ids de las que tienen boceto sin terminar, y `pintando`, la de ahora mismo. */
export type Pintado = { piezas: readonly Pieza[]; amedias: ReadonlySet<string>; pintando: string | null };

/** ¿Está terminada? Ni a medias ni a punto de seguir con ella, y con algo pintado de verdad. */
export const terminada = (p: Pieza, { amedias, pintando }: Omit<Pintado, 'piezas'>): boolean => p.id !== pintando && !amedias.has(p.id) && metrosDePieza(p) >= AJUSTES.turista.metros;
/** Las que se pueden fotografiar. */
export const terminadas = (x: Pintado): string[] => x.piezas.filter(p => terminada(p, x)).map(p => p.id);

/** ¿Puede borrarla el barrendero? Solo en local, solo si es tuya (está en lo guardado aquí) y solo terminada. */
export function sePuedeBarrer(id: string, enLocal: boolean, x: Pintado): boolean {
 const p = enLocal ? x.piezas.find(q => q.id === id) : undefined;
 return !!p && !p.compartida && terminada(p, x);
}

/** Las fotos que le han hecho; lo que no sea un número entero no cuenta. */
export const fotosDe = (p: Pick<Pieza, 'fotos'>): number => (Number.isInteger(p.fotos) && p.fotos! > 0 ? p.fotos! : 0);
export const esFamosa = (p: Pick<Pieza, 'fotos'>): boolean => fotosDe(p) >= AJUSTES.turista.famosa;
/** Una foto más a la pieza `id`. */
export const conFoto = (g: Graffiti, id: string): Graffiti => (g.piezas.some(p => p.id === id) ? { ...g, piezas: g.piezas.map(p => (p.id === id ? { ...p, fotos: fotosDe(p) + 1 } : p)) } : g);
