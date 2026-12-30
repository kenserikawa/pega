// La firma de la crew, que cierra una pieza terminada en la calle compartida, y lo que se dice de las calles.
import { crewActiva, type Crew } from '../comun/crews.ts';
import { idMarca, type MarcaTrazo, marcasDeTrazo } from '../comun/marcas.ts';
import { firmaDe, SITIO_FIRMA } from '../comun/piezasCrew.ts';
import type { ComoQueda } from '../comun/protocolo.ts';

/** Con la boquilla fina. `pieza`: en la que va, la de encima. `piezas`: todas las del intento. */
export function marcaDeFirma(crew: Crew, pieza: string, piezas: string[], sitio: Parameters<typeof marcasDeTrazo>[1]): MarcaTrazo {
 const puntos = firmaDe(crew.id).map((v, i) => v + SITIO_FIRMA[i % 2]);
 return { ...marcasDeTrazo(pieza, sitio, { color: crew.color, grosor: 20, puntos })[0], id: idMarca('t'), fin: { crew: crew.id, piezas } };
}

const siglas = (id: string) => crewActiva(id)?.siglas ?? id.toUpperCase();

/** Una calle ha cambiado de dueña: lo que se le dice a quien es de `mia`; null, nada. */
export function avisoCalle(nombre: string, antes: string, duena: string, mia: string): string | null {
 if (duena === mia) return `¡${nombre} es de ${siglas(mia)}!`;
 return antes !== mia ? null : duena ? `${siglas(duena)} os quita ${nombre}.` : `Habéis perdido ${nombre}.`;
}

/** Al terminar una pieza: cómo va su calle, la que más tiene primero. */
export const textoQueda = ({ nombre, cuantas }: ComoQueda): string =>
 `Pieza terminada. ${nombre}: ${Object.entries(cuantas).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${siglas(c)} ${n}`).join(', ')}.`;
