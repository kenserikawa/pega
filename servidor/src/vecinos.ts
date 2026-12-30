// A quién ve cada cual y cada cuánto tiene que contar por dónde va. Todo sale de lo guardado con cada conexión: el objeto se
// duerme y pierde la memoria, y ni hay temporizadores ni se escribe nada en la base.
import { FASES } from '../../source/src/comun/policia.ts';
import type { DelServidor, Mas } from '../../source/src/comun/protocolo.ts';
import { POR_MUESTRA, type Tramo } from '../../source/src/comun/recorrido.ts';

/** `cuadros`: los que sigue, el suyo el primero. `donde`: su última muestra. `cada`: el ritmo que se le ha dicho. `ve`: los `quien` que ve. `huye`: tiene la policía encima. `aspecto`: lo que lleva puesto. `apodo`: su nombre. */
export type Presente = { quien: number; cuadros: string[]; donde: Tramo | null; cada: number; ve: number[]; huye?: boolean; aspecto?: string; apodo?: string };
/** `a`: el `quien` de quien lo recibe. */
export type Envio = { a: number; m: DelServidor };

/** Mensajes de los 100.000 del día con los que se va cada vez más despacio (primero, de lejos), se apagan los muñecos y salen los trazos juntos. */
export const DESPACIO = 50_000, MAS_DESPACIO = 65_000, APAGADO = 80_000, JUNTOS = 90_000;
/** Más allá, con saber que está basta. */
const LEJOS_CM = 30_000;
/** A cuánto tiene que haber alguien para contar el recorrido con todo detalle, y a cuánto deja de hacerlo. */
const CERCA_CM = 6000, DEJA_CERCA_CM = 8000;
/** A cuánto tiene que haber alguien para que quien huye vaya deprisa, y a cuánto deja de hacerlo. */
const AL_LADO_CM = 5000, SE_ALEJA_CM = 7000;
/** Los segundos de quien huye con alguien al lado. */
const DEPRISA = 0.5;
const VUELTA = FASES.indexOf('vuelta');

const vecinos = (a: Presente, b: Presente) => a.quien !== b.quien && a.cuadros.length > 0 && b.cuadros.includes(a.cuadros[0]);
/** En cm; null si de alguno no se sabe dónde está. */
const distancia = (a: Presente, b: Presente) => (a.donde && b.donde ? Math.hypot(a.donde[1] - b.donde[1], a.donde[3] - b.donde[3]) : null);
/** El recorrido de `de`, como lo reciben los demás. */
const ruta = (de: Presente, tramo: Tramo, mas: Mas = {}): DelServidor => ({ t: 'ruta', quien: de.quien, tramo, ...mas, ...(de.aspecto && { aspecto: de.aspecto }), ...(de.apodo && { apodo: de.apodo }) });
const lejos = (a: Presente, b: Presente) => (distancia(a, b) ?? 0) > LEJOS_CM;

/** Cada cuántos segundos tiene que mandar `yo` su recorrido; 0, nunca. */
export function ritmoDe(yo: Presente, otros: readonly Presente[], gastado: number): number {
 const v = gastado < APAGADO ? otros.filter(o => vecinos(yo, o)) : [];
 if (!v.length) return 0;
 if (v.every(o => lejos(yo, o))) return 10;
 // si se huye, que se vea casi en el sitio: así se puede ayudar
 if (yo.huye && v.some(o => (distancia(yo, o) ?? Infinity) <= (yo.cada === DEPRISA ? SE_ALEJA_CM : AL_LADO_CM))) return gastado < DESPACIO ? DEPRISA : 2;
 const cerca = v.some(o => (distancia(yo, o) ?? 0) <= (yo.cada >= 4 ? CERCA_CM : DEJA_CERCA_CM));
 // a quien huye se le empieza a ver bien antes de que llegue: el retraso baja poco a poco, y para ayudarle o hacer de cebo tiene que ser corto
 if (cerca || yo.huye) return gastado < MAS_DESPACIO ? 2 : 4;
 return gastado < DESPACIO ? 4 : 10;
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
  for (const o of hay) if (!p.ve.includes(o.quien) && o.donde) r.push({ a: p.quien, m: ruta(o, o.donde) });
  p.ve = hay.map(o => o.quien);
 }
 return r;
}

/** Al llegar el recorrido de `yo`, con lo que lo acompañe. */
export function mover(todos: readonly Presente[], yo: Presente, tramo: Tramo, gastado: number, mas: Mas = {}): Envio[] {
 const r: Envio[] = gastado < APAGADO ? todos.filter(p => p.ve.includes(yo.quien)).map(p => ({ a: p.quien, m: ruta(yo, tramo, mas) })) : [];
 yo.donde = tramo.slice(-POR_MUESTRA);
 const { policia: x } = mas;
 if (x && x.f !== VUELTA && x.p.length + x.v.length > 0) yo.huye = true;
 else delete yo.huye;
 return [...r, ...repartir(todos, gastado)];
}

/** Un mensaje de `yo` solo para `a`, si lo está viendo. */
const pasar = (todos: readonly Presente[], yo: Presente, a: number, m: DelServidor): Envio[] => (yo.ve.includes(a) && todos.some(p => p.quien === a) ? [{ a, m }] : []);

/** `yo` le tira una lata a un policía de los que persiguen a `a`. */
export const lata = (todos: readonly Presente[], yo: Presente, a: number, poli: number): Envio[] => pasar(todos, yo, a, { t: 'lata', de: yo.quien, poli });
/** `yo` le pide a `a` uno de sus policías: solo si se ven los dos, que si no el sí se perdería por el camino. */
export const coger = (todos: readonly Presente[], yo: Presente, a: number, poli: number): Envio[] => (todos.some(p => p.quien === a && p.ve.includes(yo.quien)) ? pasar(todos, yo, a, { t: 'coger', de: yo.quien, poli }) : []);
/** Lo que `yo` contesta a `a`. */
export const dado = (todos: readonly Presente[], yo: Presente, a: number, poli: number, si: boolean): Envio[] => pasar(todos, yo, a, { t: 'dado', de: yo.quien, poli, si });
