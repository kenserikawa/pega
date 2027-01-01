// El balcón del vecino, con su losa y su barandilla: los demás son solo líneas en la fachada, y encima de una línea no se puede estar.
import * as THREE from 'three';
import type { Figuras } from './figuras.ts';
import { BLANCO, CANTO, TINTA } from './paleta.ts';
import type { Balcon } from './vecino.ts';

/** Medio ancho, lo que sale de la pared y la altura de la barandilla (m). La de las líneas: de ±0,72 y a 0,97 de la losa. */
const MEDIO = 0.74, SALE = 0.62, ALTO = 0.97;
/** Dónde tiene los pies quien se asoma, desde la pared. */
export const PIES = 0.3;

function piezas(): [THREE.BufferGeometry, string][] {
 const caja = (x: number, y: number, z: number, en: [number, number, number]) => new THREE.BoxGeometry(x, y, z).translate(...en);
 const r: [THREE.BufferGeometry, string][] = [[caja(MEDIO * 2, 0.1, SALE, [0, -0.05, SALE / 2]), BLANCO], [caja(MEDIO * 2, 0.045, 0.05, [0, ALTO, SALE - 0.025]), TINTA]];
 for (const s of [-1, 1]) r.push([caja(0.045, 0.045, SALE, [s * (MEDIO - 0.022), ALTO, SALE / 2]), TINTA]);
 const barrote = (x: number, z: number) => r.push([caja(0.02, ALTO, 0.02, [x, ALTO / 2, z]), CANTO]);
 for (let k = 0; k <= 9; k++) barrote(-MEDIO + 0.022 + (k * (MEDIO * 2 - 0.044)) / 9, SALE - 0.025);
 for (const s of [-1, 1]) for (const z of [0.15, 0.3, 0.45]) barrote(s * (MEDIO - 0.022), z);
 return r;
}

export function crearBalcon(f: Figuras, b: Balcon): THREE.Mesh {
 const m = new THREE.Mesh(f.suelta('balcon', piezas), f.cosas);
 m.name = 'balcon';
 m.position.set(b.p[0], b.y, b.p[1]);
 m.rotation.y = Math.atan2(b.normal[0], b.normal[1]);
 m.castShadow = m.receiveShadow = true;
 m.matrixAutoUpdate = false; m.updateMatrix();
 return m;
}
