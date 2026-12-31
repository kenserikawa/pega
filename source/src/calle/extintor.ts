// El extintor de pintura: lo que llevas de él (válvulas y botes en la mochila, el aparato colgado), montarlo, cargarlo y gastarlo. Nada cambia lo que recibe.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';

const { extintor: E, latas: { caben: CABEN }, latasCalle: { alcance: ALCANCE } } = AJUSTES;

/** `suelto`: en la calle, en `en`; `cargado`: colgado, con las manos libres; `equipado`: en las dos manos. `montado`: ya tiene su válvula. `metros`: los de trazo que le quedan. */
export type Estado = 'suelto' | 'cargado' | 'equipado';
export type Aparato = { estado: Estado; montado: boolean; metros: number; en: Punto | null };
export type Llevas = { valvulas: number; botes: number; aparato: Aparato | null };
export type Cosa = 'lata' | 'valvula' | 'bote';
export type Labor = { que: 'montar' | 'recargar'; t: number };

export const NADA: Llevas = { valvulas: 0, botes: 0, aparato: null };

/** Lo que ocupa en la mochila. */
export const espacios = (latas: number, l: Llevas): number => latas * E.espacios.lata + l.valvulas * E.espacios.valvula + l.botes * E.espacios.bote;
export const cabe = (latas: number, l: Llevas, que: Cosa): boolean => espacios(latas, l) + E.espacios[que] <= CABEN;
export const huecoParaLatas = (l: Llevas): number => CABEN - espacios(0, l);
export const coger = (latas: number, l: Llevas, que: 'valvula' | 'bote'): Llevas =>
 !cabe(latas, l, que) ? l : que === 'valvula' ? { ...l, valvulas: l.valvulas + 1 } : { ...l, botes: l.botes + 1 };

const poner = (l: Llevas, a: Aparato, estado: Estado, en: Punto | null = null): Llevas => ({ ...l, aparato: { ...a, estado, en } });
export const loLlevas = (l: Llevas): boolean => l.aparato !== null && l.aparato.estado !== 'suelto';
export const cogerAparato = (l: Llevas, a: Aparato): Llevas => (loLlevas(l) ? l : poner(l, a, 'cargado'));
/** Uno vacío de la calle solo se coge si no se pierde nada: sin aparato, o con el tuyo en el suelo, también sin montar, y ya `lejos` de donde lo dejaste (si no, al soltarlo se cogería el de al lado). */
export const puedeCogerOtro = ({ aparato: a }: Llevas, lejos = true): boolean => !a || (lejos && a.estado === 'suelto' && !a.montado);
export const dejar = (l: Llevas, p: Punto): Llevas => (loLlevas(l) ? poner(l, l.aparato!, 'suelto', p) : l);
/** Te cogen o te matan en `p`: válvulas y botes se pierden, como las latas, y el aparato se queda allí. null: donde no se podría recoger; se pierde también, para que se pueda coger otro. */
export const alDetenerte = (l: Llevas, p: Punto | null): Llevas => (l === NADA ? l : { ...(p ? dejar(l, p) : loLlevas(l) ? NADA : l), valvulas: 0, botes: 0 });
/** Un fotograma en `p` con el tuyo en la calle: se recoge al pasar por encima, si `coge` y ya te habías alejado (`lejos`) desde que lo dejaste. */
export const recoger = (l: Llevas, p: Punto, lejos: boolean, coge: boolean): { l: Llevas; lejos: boolean } => {
 const a = l.aparato;
 if (a?.estado !== 'suelto' || !a.en) return { l, lejos };
 const d = Math.hypot(p[0] - a.en[0], p[1] - a.en[1]);
 return lejos && coge && d <= ALCANCE ? { l: cogerAparato(l, a), lejos } : { l, lejos: lejos || d >= E.rearmar };
};
export const equipar = (l: Llevas): Llevas => (l.aparato?.estado === 'cargado' ? poner(l, l.aparato, 'equipado') : l);
export const colgar = (l: Llevas): Llevas => (l.aparato?.estado === 'equipado' ? poner(l, l.aparato, 'cargado') : l);
const LIGERO = { sprint: true, factor: 1 }, CON_PESO = { sprint: false, factor: E.paso };
/** Lo que pesa: sin sprint y a `factor` del paso. */
export const paso = (l: Llevas): Readonly<{ sprint: boolean; factor: number }> => (loLlevas(l) ? CON_PESO : LIGERO);

export type NoPinta = 'sin-valvula' | 'vacio';
/** Solo se pregunta llevándolo: sin él a cuestas, nunca es `true`. */
export const paraPintar = (l: Llevas): true | NoPinta => (!loLlevas(l) || !l.aparato!.montado ? 'sin-valvula' : l.aparato!.metros > 0 ? true : 'vacio');

/** Lo que toca hacerle, llevándolo: montarlo antes que cargarlo; un bote solo se le pone si cabe entero. */
export const labor = (l: Llevas): Labor['que'] | null => {
 if (!loLlevas(l)) return null;
 const a = l.aparato!;
 if (!a.montado) return l.valvulas > 0 ? 'montar' : null;
 return l.botes > 0 && a.metros + E.bote <= E.bote * E.botes ? 'recargar' : null;
};
const dura = (x: Labor): number => (x.que === 'montar' ? E.montaje : E.recarga);
/** Lo que lleva hecho, de 0 a 1, y los segundos que le faltan. */
export const avance = (x: Labor): { hecho: number; falta: number } => ({ hecho: x.t / dura(x), falta: dura(x) - x.t });
/** Un fotograma de la labor: moverse la pone a cero. */
export const avanzarLabor = (x: Labor, dt: number, quieto: boolean): Labor | 'hecho' => {
 if (!quieto) return { ...x, t: 0 };
 const t = x.t + dt;
 return t >= dura(x) ? 'hecho' : { ...x, t };
};
export const hacer = (l: Llevas, que: Labor['que']): Llevas => {
 if (labor(l) !== que) return l;
 const a = l.aparato!;
 return que === 'montar'
  ? { ...l, valvulas: l.valvulas - 1, aparato: { ...a, montado: true } }
  : { ...l, botes: l.botes - 1, aparato: { ...a, metros: a.metros + E.bote } };
};

/** Los mm de un trazo [x0, y0, x1, y1…]. */
export const largo = (puntos: number[]): number => {
 let mm = 0;
 for (let i = 2; i + 1 < puntos.length; i += 2) mm += Math.hypot(puntos[i] - puntos[i - 2], puntos[i + 1] - puntos[i - 1]);
 return mm;
};
/** La pared pasa a terminada: con los metros de antes y de después de una vez pintando. Sale de lo guardado, así que solo ocurre una vez. */
export const seTermina = (antes: number, despues: number): boolean => antes < E.terminada && despues >= E.terminada;
/** Redondeado a la décima de milímetro. Un resto que no da ni para un toque (ver `daParaEmpezar`) se va: impediría cargar el segundo bote y parecería que aún se puede pintar. */
export const gastar = (l: Llevas, mm: number): Llevas => {
 if (!l.aparato || l.aparato.metros <= 0 || mm <= 0) return l;
 const metros = Math.round((l.aparato.metros - mm / 1000) * 1e4) / 1e4;
 return { ...l, aparato: { ...l.aparato, metros: metros < E.grosor / 1000 ? 0 : metros } };
};
/** Los mm de trazo que aún da. */
export const queda = (l: Llevas): number => (l.aparato?.metros ?? 0) * 1000;

/** Los mm a los que se corta el trazo en curso: algo menos que `trozo`, porque al guardarlo se redondea y puede medir un pelo más. */
const CORTA = E.trozo * 1000 - 50;
/** Lo que ya no se podría gastar (ver `gastar`). */
const NADA_MM = 0.05;
/**
 * El chorro va de un punto a otro (mm de la zona) con `llevado` mm ya en el trazo en curso y `queda` en el extintor: los puntos que se
 * le añaden, lo que gasta cada uno y si ahí se corta (el trazo siguiente empieza en ese mismo punto). Si no da para llegar, se queda donde
 * se acaba la pintura. Un puntero rápido salta metros de una vez: por eso se parte el tramo.
 */
export function chorrear(de: readonly [number, number], a: readonly [number, number], llevado: number, queda: number): { puntos: { p: [number, number]; mm: number; corta: boolean }[]; acaba: boolean } {
 const dx = a[0] - de[0], dy = a[1] - de[1], total = Math.hypot(dx, dy), llega = Math.min(total, queda), puntos: { p: [number, number]; mm: number; corta: boolean }[] = [];
 if (!total) return { puntos, acaba: false };
 for (let hecho = 0, cabe = CORTA - llevado; hecho < llega; cabe = CORTA) {
  const mm = Math.min(llega - hecho, Math.max(0, cabe)), corta = mm < llega - hecho;
  hecho = corta ? hecho + mm : llega;
  puntos.push({ p: hecho === total ? [a[0], a[1]] : [de[0] + (dx * hecho) / total, de[1] + (dy * hecho) / total], mm, corta });
 }
 return { puntos, acaba: queda - llega < NADA_MM };
}
/** Todo trazo gasta como poco su grosor, aunque sea un toque: se cobra al empezar, y lo que anda sale primero de ahí. */
export const daParaEmpezar = (queda: number): boolean => queda >= E.grosor;
/** Tras andar `mm` con `pagado` por adelantado: lo que gasta ahora y lo que le queda pagado. */
export const cobrar = (mm: number, pagado: number): { gasta: number; pagado: number } => ({ gasta: Math.max(0, mm - pagado), pagado: Math.max(0, pagado - mm) });
export const alcanza = (y: number): boolean => y <= E.alcance;
