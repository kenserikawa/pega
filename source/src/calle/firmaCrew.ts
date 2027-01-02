// La firma de la crew, que cierra una pieza terminada en la calle compartida, y lo que se dice de las calles.
import { crewActiva, type Crew } from '../comun/crews.ts';
import { idMarca, type MarcaTrazo, marcasDeTrazo } from '../comun/marcas.ts';
import { firmaDe, SITIO_FIRMA } from '../comun/piezasCrew.ts';
import type { ComoQueda } from '../comun/protocolo.ts';
import { textos } from './idioma.ts';

/** Con la boquilla fina. `pieza`: en la que va, la de encima. `piezas`: todas las del intento. */
export function marcaDeFirma(crew: Crew, pieza: string, piezas: string[], sitio: Parameters<typeof marcasDeTrazo>[1]): MarcaTrazo {
 const puntos = firmaDe(crew.id).map((v, i) => v + SITIO_FIRMA[i % 2]);
 return { ...marcasDeTrazo(pieza, sitio, { color: crew.color, grosor: 20, puntos })[0], id: idMarca('t'), fin: { crew: crew.id, piezas } };
}

const siglas = (id: string) => crewActiva(id)?.siglas ?? id.toUpperCase();

/** Una calle ha cambiado de dueña: lo que se le dice a quien es de `mia`; null, nada. */
export function avisoCalle(nombre: string, antes: string, duena: string, mia: string): string | null {
 const C = textos().crew;
 if (duena === mia) return C.esDe(nombre, siglas(mia));
 return antes !== mia ? null : duena ? C.osQuita(nombre, siglas(duena)) : C.perdida(nombre);
}

/** La que más tiene, primero. */
const recuento = (cuantas: Record<string, number>) => Object.entries(cuantas).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${siglas(c)} ${n}`).join(', ');
/** Al terminar una pieza: cómo va su calle; y si con ella ha pasado a ser de su crew. */
export const textoQueda = ({ nombre, cuantas }: ComoQueda): string => textos().crew.queda(nombre, recuento(cuantas));
export const textoGanada = ({ nombre, duena, cuantas }: ComoQueda): string => textos().crew.ganada(nombre, siglas(duena), recuento(cuantas));
