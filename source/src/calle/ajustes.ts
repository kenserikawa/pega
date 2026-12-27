// Los valores de la POC de la patrulla, juntos para afinar la dificultad jugando. Metros y segundos, salvo que se diga.
export const AJUSTES = {
 /** Lo que se pinta en una pared; `abajo`, del suelo a su borde inferior. */
 zona: { ancho: 2, alto: 1.5, abajo: 0.5 },
 /** Solo se pinta a `radio` metros de este cruce (San Bernardo con Luna). */
 esquina: { cruce: 1071, radio: 30 },
 /** Tiempo pintando hasta la primera patrulla y hasta cada una de las siguientes. */
 primera: [15, 25] as [number, number],
 siguientes: [25, 40] as [number, number],
 /** Segundos desde el aviso hasta que el coche para enfrente y se bajan los dos policías. */
 aviso: 4,
 /** Velocidad del coche en m/s, y a menos de `radioCruce` del cruce. */
 coche: { velocidad: 8, enCruce: 4, radioCruce: 15, frenada: 8 },
 /** Cuánto recorre a cada lado del cruce. */
 ruta: 120,
 /** Hasta dónde ve quien va en el coche. */
 vista: 45,
 /**
  * Los policías a pie. Corren a `velocidad` durante `aguante` segundos y luego van aflojando hasta `cansado` (tú, a 6); el
  * segundo va a `segundo` veces eso y te corta el paso. Te pillan a `alcance` metros. Se rinden tras `sinVerte` segundos
  * sin verte o a los `maximo`; al perderte de vista aún saben por dónde has ido durante `intuye` segundos.
  */
 policia: { velocidad: 7.2, cansado: 5.4, aguante: 10, segundo: 0.96, vista: 35, alcance: 0.9, sinVerte: 4, intuye: 1.2, maximo: 30 },
 /** Lo que te tienen en el suelo antes de terminar. */
 detencion: 3.2,
 /** Tras pillarte: tiempo sin pintar en la esquina, y a qué distancia apareces. */
 vigilada: 45,
 reaparecer: [15, 25] as [number, number],
 maxTrazos: 300,
 /** Grosores del spray, en milímetros. */
 grosores: [20, 50, 100],
};
