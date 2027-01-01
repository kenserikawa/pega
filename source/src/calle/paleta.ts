// Los colores de la escena. La tinta va también en `--tinta` de style.css, para la interfaz.
export const TINTA = '#1f3fae', SOMBRA = '#dfe6f6', CALZADA = '#c9cddb', PEATONAL = '#f2f4fa';
export const PAPEL = '#fcfcfa', SUELO = '#fbfbf8', BLANCO = '#ffffff';
/** La pintura del suelo desde el aire, donde una raya no llega a un píxel: en blanco puro saldría a trocitos. */
export const PINTURA_AIRE = '#dfe3ec';
/** La maqueta vista desde el aire: la mesa (el azul del icono), su canto y la sombra que echa. */
export const MESA = TINTA, CANTO = '#9fb2ee', SOMBRA_MESA = '#17308a';
/** El suelo de los recintos vallados: el azul claro del canto, para que se vea que no es calle. */
export const PRIVADO = CANTO;
/** Las escaleras de incendios en los mapas: un azul grisáceo, que estén sin llamar la atención. */
export const AZUL_GRIS = '#7f8fb5';
/** Lo que informa del juego (dónde se pinta, quién te ha visto), con su borde oscuro para que se lea sobre las paredes claras. */
export const AMARILLO = '#ffd23f', NEGRO = '#16151c';
/** La policía te ve; y el rojo del metro, del reparto y del extintor, en la calle y a cuestas. */
export const ROJO = '#d3122c';
/** El cristal de ventanas y escaparates: oscuro, con un poco de cielo reflejado. */
export const CRISTAL = '#18234f', CIELO = '#5d74c4';
/** El cristal de la claraboya de un patio tapado, visto desde arriba: el cielo que refleja, aclarado para que no sea una mancha en el tejado. */
export const CLARABOYA = '#c3cff2';
/** Un hueco sin salida en el mapa de revisión (`?huecos=1`). */
export const AMBAR = '#ff9d00';
/**
 * Lo que cambia de noche (noche.ts), de día y de noche. `sombra` y `sol` son el color de las dos luces: casi todo (gente, coches, árboles,
 * pintadas) se oscurece solo con ellas, y aquí van las superficies que además cambian de tono. La tinta se vuelve clara: sobre una pared oscura, la azul no se ve.
 */
export const DIA = {
 papel: PAPEL, edificio: BLANCO, calzada: CALZADA, suelo: SUELO, peatonal: PEATONAL, privado: PRIVADO, blanco: BLANCO, cebra: BLANCO,
 caras: BLANCO, tinta: TINTA, sombra: SOMBRA, sol: BLANCO, cristal: CRISTAL, cielo: CIELO, destello: SOMBRA,
};
export const NOCHE: typeof DIA = {
 papel: '#141b3d', edificio: '#7d88b8', calzada: '#5f6a94', suelo: '#8f99c2', peatonal: '#858fba', privado: '#6476b4', blanco: '#aab3d6', cebra: '#d5daee',
 caras: '#c3cae4', tinta: '#a9b8ee', sombra: '#a9b8ee', sol: '#c9d5ff', cristal: '#0b1029', cielo: '#26335f', destello: '#5a6aa8',
};
/** La luz de las farolas y la de una ventana encendida: cálidas, pero lejos del amarillo de lo que informa. */
export const FAROL = '#ffcf70', VENTANA = '#f2c69a';
/** Los botes de spray, para «Pintar», el cuaderno y la firma. */
export const COLORES = ['#16151c', '#f7f0d9', '#deff39', '#f96358', '#d46bff', '#4adbd7', '#2258e3', '#2fb457'];
export const NOMBRES = ['Negro', 'Crema', 'Lima', 'Coral', 'Violeta', 'Menta', 'Azul', 'Verde'];
