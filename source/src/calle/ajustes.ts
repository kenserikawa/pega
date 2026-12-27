// Los valores de la POC de la patrulla, juntos para afinar la dificultad jugando. Metros y segundos, salvo que se diga.
export const AJUSTES = {
 /** Lo que se pinta en una pared; `abajo`, del suelo a su borde inferior. */
 zona: { ancho: 2, alto: 1.5, abajo: 0.5 },
 /** Solo se pinta a `radio` metros de este cruce (San Bernardo con Luna). */
 esquina: { cruce: 1071, radio: 30 },
 /** Tiempo pintando hasta la primera patrulla y hasta cada una de las siguientes. */
 primera: [15, 25] as [number, number],
 siguientes: [25, 40] as [number, number],
 /** El aviso dura lo que se tarda en esconderse desde esa pared más `margen`. */
 aviso: { margen: 0.5, min: 2.5, max: 9 },
 /** Velocidad del coche en m/s, y a menos de `radioCruce` del cruce. */
 coche: { velocidad: 8, enCruce: 4, radioCruce: 15, frenada: 4 },
 /** Cuánto recorre a cada lado del cruce. */
 ruta: 120,
 /** Hasta dónde ve la patrulla y cuánto tiene que verte para pillarte. */
 vista: 45,
 pillar: 1.5,
 /** Te libras cuando el coche ha pasado el cruce, está a `lejos` metros de él y lleva `sinVerte` segundos sin verte. */
 librarse: { lejos: 20, sinVerte: 2 },
 /** Tras pillarte: tiempo sin pintar en la esquina, y a qué distancia apareces. */
 vigilada: 45,
 reaparecer: [15, 25] as [number, number],
 /** La carrera del muñeco (m/s) y lo que tarda en arrancar, para calcular el escondite. */
 correr: 6,
 arrancar: 0.25,
 maxTrazos: 300,
 /** Grosores del spray, en milímetros. */
 grosores: [20, 50, 100],
};
