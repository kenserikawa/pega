// Velocidades a pie de calle. Más deprisa que una persona real: el barrio se recorre explorando, no paseando.
export const ANDAR = 4, CORRER = 10;  // m/s; CORRER con Mayúsculas
export const IR_SEGUNDOS = 2;         // al tocar el suelo se llega en unos 2 s, esté cerca o lejos

/** Velocidad del viaje hasta un punto tocado a `distancia` metros: llega en IR_SEGUNDOS, nunca más despacio que andando. */
export function velocidadIr(distancia: number): number {
 return Math.max(ANDAR, distancia / IR_SEGUNDOS);
}
