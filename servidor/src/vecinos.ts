// A quién ve cada cual y cada cuánto tiene que contar por dónde va. Todo sale de lo guardado con cada conexión: el objeto se
// duerme y pierde la memoria, y ni hay temporizadores ni se escribe nada en la base.
import type { DelServidor } from '../../source/src/comun/protocolo.ts';
import { POR_MUESTRA, type Tramo } from '../../source/src/comun/recorrido.ts';

/** `cuadros`: los que sigue, el suyo el primero. `donde`: su última muestra. `cada`: el ritmo que se le ha dicho. `ve`: los `quien` que ve. */
export type Presente = { quien: number; cuadros: string[]; donde: Tramo | null; cada: number; ve: number[] };
/** `a`: el `quien` de quien lo recibe. */
export type Envio = { a: number; m: DelServidor };

/** Mensajes de los 100.000 del día con los que se va más despacio y con los que se apagan los muñecos: lo demás es para las marcas. */
export const DESPACIO = 50_000, APAGADO = 80_000;
const CERCA_CM = 30_000;

const vecinos = (a: Presente, b: Presente) => a.quien !== b.quien && a.cuadros.length > 0 && b.cuadros.includes(a.cuadros[0]);
const lejos = (a: Presente, b: Presente) => !!a.donde && !!b.donde && Math.hypot(a.donde[1] - b.donde[1], a.donde[3] - b.donde[3]) > CERCA_CM;

/** Cada cuántos segundos tiene que mandar `yo` su recorrido; 0, nunca. */
export function ritmoDe(yo: Presente, otros: readonly Presente[], gastado: number): number {
 const v = gastado < APAGADO ? otros.filter(o => vecinos(yo, o)) : [];
 if (!v.length) return 0;
 return v.every(o => lejos(yo, o)) ? 10 : gastado < DESPACIO ? 2 : 4;
}

/** Lo que falta por decir a cada cual tras cualquier cambio. Deja apuntado en cada uno lo que ya sabe. */
export function repartir(todos: readonly Presente[], gastado: number): Envio[] {
 const r: Envio[] = [];
 for (const p of todos) {
  const cada = ritmoDe(p, todos, gastado);
  if (cada !== p.cada) r.push({ a: p.quien, m: { t: 'ritmo', cada } });
  p.cada = cada;
  if (!cada) p.donde = null; // no va a contar más por dónde va
 }
 for (const p of todos) {
  const hay = p.cada ? todos.filter(o => vecinos(p, o)) : [];
  for (const quien of p.ve) if (!hay.some(o => o.quien === quien)) r.push({ a: p.quien, m: { t: 'sefue', quien } });
  for (const o of hay) if (!p.ve.includes(o.quien) && o.donde) r.push({ a: p.quien, m: { t: 'ruta', quien: o.quien, tramo: o.donde } });
  p.ve = hay.map(o => o.quien);
 }
 return r;
}

/** Al llegar el recorrido de `yo`. */
export function mover(todos: readonly Presente[], yo: Presente, tramo: Tramo, gastado: number): Envio[] {
 const r: Envio[] = gastado < APAGADO ? todos.filter(p => p.ve.includes(yo.quien)).map(p => ({ a: p.quien, m: { t: 'ruta', quien: yo.quien, tramo } })) : [];
 yo.donde = tramo.slice(-POR_MUESTRA);
 return [...r, ...repartir(todos, gastado)];
}
