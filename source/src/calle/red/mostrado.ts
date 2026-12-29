// Lo que se ve de cada cuadro de la calle compartida: lo que ha contado el servidor y, encima, lo de uno que aún no ha confirmado.
import { conTam } from '../tamano.ts';
import { aplicar, copia, type Cuadro, piezasDe, vacio } from '../../comun/cuadros.ts';
import type { Marca } from '../../comun/marcas.ts';
import type { Pieza } from '../graffiti.ts';
import type { Pegatina, Poster } from '../guardado.ts';
import type { Pendiente } from './almacen.ts';

/** `de`: el póster, la pegatina o la pieza que cambia. `duda`: un borrado que aún no se sabe si hay que enviar; mientras, nada de esa cosa sale. */
export type EnCola = { p: Pendiente; cuadro: string; de: string; duda?: boolean };
export type EnCuadro = { cuadro: Cuadro; posters: Poster[]; pegatinas: Pegatina[]; piezas: Pieza[] };

/** Lo pendiente va encima de todo lo del servidor. */
const N_PENDIENTE = Number.MAX_SAFE_INTEGER / 2;

/** Los ids se pueden repetir en cuadros distintos: en la calle, cada cosa se distingue por su cuadro y su id. */
export const idEnCalle = (cuadro: string, id: string): string => `${cuadro}:${id}`;
/** El que tiene en el servidor. */
export const idDeMarca = (enCalle: string): string => enCalle.slice(enCalle.indexOf(':') + 1);

/** El cuadro de un id de la calle. */
export const cuadroDeId = (enCalle: string): string => enCalle.slice(0, Math.max(0, enCalle.indexOf(':')));

/** Lo que hay que quitar para quitarla: su pieza o ella misma. */
export const grupo = (m: Marca) => (m.tipo === 'trazo' ? m.pieza : m.id);
export const todas = (c: Cuadro): Marca[] => [...c.posters, ...c.pegatinas, ...c.trazos];

export class Mostrado {
 private servidor: (k: string) => Cuadro | undefined;
 private mio: () => EnCola[];
 private mias: ReadonlySet<string>;
 private esperan: ReadonlySet<string>;
 private hechos = new Map<string, EnCuadro>();

 /** `servidor`: lo contado de un cuadro. `mio`: lo de uno sin confirmar, por orden. `mias`: los ids de lo propio, como en `idEnCalle`.
  * `esperan`: los de lo ajeno que ya ha llegado y aún no toca enseñar. */
 constructor(servidor: (k: string) => Cuadro | undefined, mio: () => EnCola[], mias: ReadonlySet<string>, esperan: ReadonlySet<string> = new Set()) {
  this.esperan = esperan;
  this.servidor = servidor;
  this.mio = mio;
  this.mias = mias;
 }

 /** Ha cambiado ese cuadro o, sin decir cuál, todos. */
 olvidar(k?: string): void {
  if (k === undefined) this.hechos.clear();
  else this.hechos.delete(k);
 }

 /** Lo mío de `de` que hay en `c`. */
 propias(c: Cuadro, cuadro: string, de: string): string[] {
  return todas(c).filter(m => grupo(m) === de && this.mias.has(idEnCalle(cuadro, m.id))).map(m => m.id);
 }

 /** Lo que ha contado el servidor de un cuadro y, encima, lo de uno; con `hasta`, solo lo que se pidió antes de ese orden. */
 montar(k: string, hasta = Infinity): Cuadro {
  const c = copia(this.servidor(k) ?? vacio());
  this.mio().forEach(({ p, cuadro, de }, i) => {
   if (cuadro === k && p.orden < hasta) aplicar(c, 'quitar' in p ? { n: N_PENDIENTE + i, quita: this.propias(c, k, de) } : { n: N_PENDIENTE + i, marca: p.marca });
  });
  return c;
 }

 /**
  * Lo que se enseña de un cuadro, mientras no cambie. Se decide solo aquí: lo que haya que esconder o retrasar se quita de `c`, y no
  * en `montar`, que también dice qué hay de verdad cuando se borra algo.
  */
 enCuadro(k: string): EnCuadro {
  const ya = this.hechos.get(k);
  if (ya) return ya;
  const todo = this.montar(k), toca = (m: Marca) => !this.esperan.has(idEnCalle(k, m.id));
  const c = this.esperan.size ? { posters: todo.posters.filter(toca), pegatinas: todo.pegatinas.filter(toca), trazos: todo.trazos.filter(toca) } : todo;
  const hecho: EnCuadro = {
   cuadro: c,
   posters: c.posters.map(({ id, firma, edificio, tramo, s, y, giro, tam }) => ({ id: idEnCalle(k, id), firma, edificio, tramo, s, y, giro, fecha: '', ...conTam(tam) })),
   pegatinas: c.pegatinas.map(({ id, firma, objeto, parte, cara, u, v, giro, tam }) => ({ id: idEnCalle(k, id), firma, objeto, parte, cara, u, v, giro, fecha: '', ...conTam(tam) })),
   piezas: piezasDe(c.trazos).map(p => ({ ...p, id: idEnCalle(k, p.id) })),
  };
  this.hechos.set(k, hecho);
  return hecho;
 }
}
