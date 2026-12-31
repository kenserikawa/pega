// Lo que se abre jugando: el cuaderno, para dibujar sentado en la calle, y el panel de la obra, la ropa y los ajustes, desde la pausa. La ropa se abre también desde el menú del principio. Aquí, lo que se decide sin navegador.
// «Página» es cuál de ellos se ve; «hoja», de las cuatro del cuaderno.
import { AJUSTES } from './ajustes.ts';

export type Pagina = 'dibujar' | 'obra' | 'ropa' | 'ajustes';
/** Las del panel. Dibujar no es una de ellas: va en el cuaderno de la escena. */
export const PAGINAS: readonly Pagina[] = ['obra', 'ropa', 'ajustes'];
/** `desde`: adónde se vuelve al cerrarlo. Abriéndose y cerrándose solo se ve; el juego ya ha cambiado. */
export type EstadoLibro = { paso: 'cerrado' | 'abriendose' | 'abierto' | 'cerrandose'; pagina: Pagina; desde: 'tapa' | 'juego' };
export const CERRADO: EstadoLibro = { paso: 'cerrado', pagina: 'dibujar', desde: 'tapa' };

export const estaAbierto = (e: EstadoLibro) => e.paso === 'abriendose' || e.paso === 'abierto';
/** `quieto`: con «reducir movimiento», de golpe. */
export const abrir = (e: EstadoLibro, pagina: Pagina, desde: EstadoLibro['desde'], quieto: boolean): EstadoLibro => (estaAbierto(e) ? e : { paso: quieto ? 'abierto' : 'abriendose', pagina, desde });
export const cerrar = (e: EstadoLibro, quieto: boolean): EstadoLibro => (!estaAbierto(e) ? e : { ...e, paso: quieto ? 'cerrado' : 'cerrandose' });
/** Se acabó la animación que hubiera. */
export const acabar = (e: EstadoLibro): EstadoLibro => (e.paso === 'abriendose' ? { ...e, paso: 'abierto' } : e.paso === 'cerrandose' ? { ...e, paso: 'cerrado' } : e);
export const pasarA = (e: EstadoLibro, pagina: Pagina): EstadoLibro => (!estaAbierto(e) || e.pagina === pagina ? e : { ...e, pagina });

/** A qué se abre: a bocetar, a los ajustes y la cuenta, a la obra o a vestir al muñeco. */
export type Motivo = 'cuaderno' | 'cuenta' | 'obra' | 'ropa';
export const porDonde = (motivo: Motivo): Pagina => (motivo === 'cuenta' ? 'ajustes' : motivo === 'obra' ? 'obra' : motivo === 'ropa' ? 'ropa' : 'dibujar');
/** Sobre la maqueta, antes de jugar, el cuaderno solo se abre por la ropa. */
export const seAbre = (motivo: Motivo, enCalle: boolean): boolean => enCalle || motivo === 'ropa';

/** Lo que hay delante del juego. `tapa`: el cuaderno cerrado. `red`: en la calle compartida. */
export type Delante = { tapa: boolean; abierto: boolean; enCalle: boolean; red: boolean };
/** Si los controles no hacen caso. En el aire, con la tapa puesta la maqueta se toca. */
export const controlesQuietos = (x: Omit<Delante, 'red'>): boolean => x.abierto || (x.tapa && x.enCalle);
/** Si se para el mundo. En la calle compartida el tiempo es de todos y no se para; sobre la maqueta no hay nada que parar. */
export const mundoParado = (x: Delante): boolean => x.enCalle && !x.red && ((x.abierto && AJUSTES.cuaderno.paraElTiempo) || (x.tapa && AJUSTES.menu.paraElTiempo));

/** «Reducir movimiento» del juego, en su propia clave (estrato.v2:<ruta>:libro). Si no se entiende, manda el sistema. */
export function leerQuieto(a: Pick<Storage, 'getItem'> | null, clave: string): boolean {
 try { return (JSON.parse(a?.getItem(clave) ?? 'null') as { quieto?: unknown } | null)?.quieto === true; } catch { return false; }
}
/** false si no se ha podido guardar: vale hasta recargar. */
export function guardarQuieto(a: Pick<Storage, 'setItem'> | null, clave: string, quieto: boolean): boolean {
 try { if (!a) return false; a.setItem(clave, JSON.stringify({ version: 1, quieto })); return true; } catch { return false; }
}
