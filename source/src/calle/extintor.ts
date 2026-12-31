// El extintor de pintura: lo que llevas de él (válvulas y botes en la mochila, el aparato colgado), montarlo, cargarlo y gastarlo. Nada cambia lo que recibe.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';

const { extintor: E, latas: { caben: CABEN } } = AJUSTES;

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
export const dejar = (l: Llevas, p: Punto): Llevas => (loLlevas(l) ? poner(l, l.aparato!, 'suelto', p) : l);
export const equipar = (l: Llevas): Llevas => (l.aparato?.estado === 'cargado' ? poner(l, l.aparato, 'equipado') : l);
export const colgar = (l: Llevas): Llevas => (l.aparato?.estado === 'equipado' ? poner(l, l.aparato, 'cargado') : l);
/** Lo que pesa: sin sprint y a `factor` del paso. */
export const paso = (l: Llevas): { sprint: boolean; factor: number } => (loLlevas(l) ? { sprint: false, factor: E.paso } : { sprint: true, factor: 1 });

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
/** Un fotograma de la labor: moverse la pone a cero. */
export const avanzarLabor = (x: Labor, dt: number, quieto: boolean): Labor | 'hecho' => {
 if (!quieto) return { ...x, t: 0 };
 const t = x.t + dt;
 return t >= (x.que === 'montar' ? E.montaje : E.recarga) ? 'hecho' : { ...x, t };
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
export const gastar = (l: Llevas, mm: number): Llevas =>
 l.aparato && l.aparato.metros > 0 && mm > 0 ? { ...l, aparato: { ...l.aparato, metros: Math.max(0, l.aparato.metros - mm / 1000) } } : l;
/** Los mm de trazo que aún da. */
export const queda = (l: Llevas): number => (l.aparato?.metros ?? 0) * 1000;
export const alcanza = (y: number): boolean => y <= E.alcance;
