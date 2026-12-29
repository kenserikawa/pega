// El cuaderno que se ve en las rodillas del muñeco: abierto, con sus tapas y un rotulador. Un solo dibujo.
import * as THREE from 'three';
import { unirColor } from './figuras.ts';
import { poseDibujo } from './poses.ts';
import { HOJA_EN_MANO } from './sentarse.ts';

/** Mirando a +x, como el muñeco, y con el origen en su cadera cuando está sentado. */
export function formaLibreta(): THREE.BufferGeometry {
 const { p: [x, y], cuesta, ancho, largo } = HOJA_EN_MANO, mitad = ancho / 2, piezas: [THREE.BufferGeometry, string][] = [];
 // Cada hoja se levanta un poco hacia su borde, como en un cuaderno abierto.
 for (const s of [-1, 1]) for (const [alto, menos, sube, color] of [[0.012, 0, 0, '#1f3fae'], [0.012, 0.012, 0.012, '#fcfcfa']] as const)
  piezas.push([new THREE.BoxGeometry(largo - 2 * menos, alto, mitad - menos).translate(0, sube, (s * mitad) / 2).rotateX(-s * 0.12), color]);
 // El garabato de la hoja derecha y el rotulador, junto a la mano derecha.
 piezas.push([new THREE.BoxGeometry(0.03, 0.004, 0.11).rotateY(0.5).translate(0.02, 0.035, 0.09), '#f96358']);
 piezas.push([new THREE.CylinderGeometry(0.009, 0.009, 0.13, 8).rotateZ(0.6).translate(-0.01, 0.1, 0.12), '#16151c']);
 return unirColor(piezas).rotateZ(cuesta).translate(x, y - poseDibujo().cadera + 0.02, 0);
}
