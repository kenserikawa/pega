// La forma de la válvula, el bote de pintura y el extintor: de pie, con el culo en el origen. Por la calle, la válvula y el bote van en amarillo y negro, como todo lo que se coge; el extintor es rojo, como a cuestas, y lo amarillo es el aro que pisa.
import * as THREE from 'three';
import { unirColor } from './figuras.ts';
import { AMARILLO, NEGRO, ROJO } from './paleta.ts';

/** Un cilindro (o tronco de cono, hasta `r2`) desde la altura `y`. */
const cil = (r: number, h: number, y: number, r2 = r, lados = 12) => new THREE.CylinderGeometry(r2, r, h, lados).translate(0, y + h / 2, 0);
const caja = (x: number, y: number, z: number, px: number, py: number) => new THREE.BoxGeometry(x, y, z).translate(px, py, 0);

/** La válvula, de 8 cm: la rosca, el cuerpo de tuerca, el vástago y su rueda. */
export function formaValvula(): THREE.BufferGeometry {
 return unirColor([[cil(0.016, 0.022, 0), NEGRO], [cil(0.028, 0.032, 0.022, 0.028, 6), AMARILLO], [cil(0.008, 0.016, 0.054), AMARILLO], [cil(0.03, 0.01, 0.07), NEGRO]]);
}

const TAPA_Y = 0.222, TAPA_ALTO = 0.018;
/** La altura de la boca del bote. */
export const ALTO_BOTE = TAPA_Y + TAPA_ALTO;
/** El bote de pintura: r 4,5 cm y 24 de alto. */
export function formaBote(): THREE.BufferGeometry {
 return unirColor([[cil(0.045, 0.2, 0), AMARILLO], [cil(0.045, 0.022, 0.2, 0.02), NEGRO], [cil(0.018, TAPA_ALTO, TAPA_Y), NEGRO]]);
}

/** A qué altura se agarra el extintor. */
export const MANETA = 0.48;
/** El aro del suelo: lo amarillo y, por fuera y por dentro, su borde oscuro. A 4 cm: pegado a la acera, en cuesta se hundía por un lado. */
const ARO = { r: 0.15, ancho: 0.03, borde: 0.012, alto: 0.04, encima: 0.004 };
const aro = (de: number, a: number, alto: number) => new THREE.RingGeometry(de, a, 20).rotateX(-Math.PI / 2).translate(0, alto, 0);
/** El extintor: r 7 cm y medio metro, con la maneta arriba y la manguera por un lado. `calle`: el que está por el suelo, el mismo con un aro amarillo debajo, que es lo que dice que se coge. */
export function formaExtintor(calle: boolean): THREE.BufferGeometry {
 return unirColor([
  [cil(0.07, 0.39, 0), ROJO], [cil(0.07, 0.045, 0.39, 0.025), ROJO],
  [cil(0.022, 0.035, 0.435), NEGRO],
  [caja(0.1, 0.012, 0.022, 0.03, 0.494), NEGRO], [caja(0.08, 0.01, 0.022, 0.03, 0.47), NEGRO], // las dos palancas de la maneta
  [caja(0.014, 0.03, 0.014, 0, 0.485), NEGRO],
  [caja(0.07, 0.014, 0.014, -0.05, 0.452), NEGRO], [cil(0.009, 0.3, 0.155).translate(-0.085, 0, 0), NEGRO], [cil(0.016, 0.05, 0.11).translate(-0.085, 0, 0), NEGRO], // la manguera y su boquilla
  ...(calle ? [[aro(ARO.r - ARO.borde, ARO.r + ARO.ancho + ARO.borde, ARO.alto), NEGRO], [aro(ARO.r, ARO.r + ARO.ancho, ARO.alto + ARO.encima), AMARILLO]] as [THREE.BufferGeometry, string][] : []),
 ]);
}
