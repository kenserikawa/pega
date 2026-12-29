// Las fuentes ornamentales del barrio, sin contar las de beber (van con el mobiliario) ni la de los Afligidos (va con los monumentos).
// El sitio es el de OpenStreetMap y el del inventario de instalaciones hidráulicas ornamentales del Ayuntamiento de Madrid; el contorno,
// el de OpenStreetMap o el de la ortofoto del PNOA (IGN). Los alzados son aproximados: esas fuentes no los dan.
// No están las que quedan en patios cerrados a los que no se llega ni se ven: San Plácido, las dos de las Mercedarias de Alarcón y la de la calle de los Reyes.
import * as THREE from 'three';
import { CIMIENTO, cilindro, type Cota, MARMOL, type Monumento, type Taller } from './monumentos.ts';
import { BLANCO, CALZADA, CANTO, SOMBRA, TINTA } from './paleta.ts';

const PIEDRA = SOMBRA, GRANITO = CALZADA, AGUA = CANTO, HIERRO = TINTA;

type Contorno = [x: number, z: number][];
const circulo = (r: number, n = 32): Contorno => Array.from({ length: n }, (_, i) => [Math.sin((i * 2 * Math.PI) / n) * r, Math.cos((i * 2 * Math.PI) / n) * r]);
const forma = (c: Contorno) => new THREE.Shape(c.map(([x, z]) => new THREE.Vector2(x, -z)));

/** Un muro que sigue el contorno por dentro de `fuera` y por fuera de `dentro`, de `y0` a `y1`. */
function muro(fuera: Contorno, dentro: Contorno, y0: number, y1: number): THREE.BufferGeometry {
 const f = forma(fuera);
 f.holes.push(new THREE.Path(dentro.map(([x, z]) => new THREE.Vector2(x, -z)).reverse()));
 return new THREE.ExtrudeGeometry(f, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0);
}
const lamina = (c: Contorno, y: number) => new THREE.ShapeGeometry(forma(c)).rotateX(-Math.PI / 2).translate(0, y, 0);

/** Un pilón a nivel aunque el suelo esté en cuesta: el borde sube `alto` sobre lo más alto del suelo. Devuelve la altura del agua. */
function pilon(t: Taller, cota: Cota, contorno: (mete: number) => Contorno, alto: number, grueso = 0.3): number {
 const suelos = contorno(0).map(([x, z]) => cota(x, z)), borde = Math.max(...suelos) + alto, agua = borde - 0.12;
 t.pon(GRANITO, muro(contorno(0), contorno(grueso), Math.min(...suelos) - CIMIENTO, borde - 0.08));
 t.pon(PIEDRA, muro(contorno(-0.06), contorno(grueso + 0.05), borde - 0.08, borde));
 t.pon(AGUA, lamina(contorno(grueso - 0.02), agua));
 return agua;
}

/** Un hilo de agua que sale de lo alto, a `alto`, y cae en parábola hasta `lejos` metros, engordando al caer. */
function arco(alto: number, lejos: number, hasta: number, r: number): THREE.BufferGeometry {
 const N = 7, L = 5, pos: number[] = [], ind: number[] = [];
 for (let i = 0; i <= N; i++) {
  const u = i / N, x = lejos * u, y = alto + (alto - hasta) * (0.35 * u - 1.35 * u * u), g = r * (0.7 + 0.6 * u);
  // Perpendicular al hilo, en su plano.
  const dy = (alto - hasta) * (0.35 - 2.7 * u), l = Math.hypot(lejos, dy), nx = -dy / l, ny = lejos / l;
  for (let k = 0; k < L; k++) { const a = (k * 2 * Math.PI) / L; pos.push(x + nx * Math.cos(a) * g, y + ny * Math.cos(a) * g, Math.sin(a) * g); }
 }
 for (let i = 0; i < N; i++) for (let k = 0; k < L; k++) { const p = i * L + k, q = i * L + ((k + 1) % L); ind.push(p, q, p + L, q, q + L, p + L); }
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
 g.setIndex(ind);
 g.computeVertexNormals();
 return g;
}
/** Un surtidor: el chorro que sube afinándose, el penacho que se abre y cae en arco, y la espuma donde vuelve al agua. */
function surtidor(t: Taller, x: number, y: number, z: number, alto: number, r = 0.04, brazos = 5) {
 const lejos = 0.12 + alto * 0.2, giro = x * 1.7 + z * 2.3;
 t.pon(BLANCO, cilindro(r * 1.5, r * 0.8, 0, alto, 7).translate(x, y, z));
 for (let i = 0; i < brazos; i++) t.pon(BLANCO, arco(alto, lejos, alto * 0.25, r * 0.8).rotateY(giro + (i * 2 * Math.PI) / brazos).translate(x, y, z));
 t.pon(BLANCO, new THREE.RingGeometry(lejos * 0.9, lejos * 1.15, 16).rotateX(-Math.PI / 2).translate(x, y + 0.015, z));
}
/** El agua que rebosa de una taza de radio `r`, de `y1` a `y0`, en hilos que salen en arco, y la espuma donde cae. */
function caida(t: Taller, r: number, y0: number, y1: number) {
 const n = Math.round(6 + r * 8), lejos = 0.12 + (y1 - y0) * 0.12;
 for (let i = 0; i < n; i++) t.pon(BLANCO, arco(y1, lejos, y0, 0.028).translate(r - 0.03, 0, 0).rotateY((i * 2 * Math.PI) / n));
 t.pon(BLANCO, new THREE.RingGeometry(r + lejos - 0.08, r + lejos + 0.05, 28).rotateX(-Math.PI / 2).translate(0, y0 + 0.012, 0));
}
/** Una taza de piedra sobre su pie, llena: de radio `r`, con el borde a `y`. */
function taza(t: Taller, r: number, y: number) {
 t.pon(MARMOL, cilindro(r * 0.3, r, y - r * 0.38, y - 0.06, 24), cilindro(r + 0.03, r + 0.03, y - 0.06, y, 24));
 t.pon(AGUA, new THREE.CircleGeometry(r - 0.06, 24).rotateX(-Math.PI / 2).translate(0, y + 0.006, 0));
}

/**
 * La isleta de la glorieta de Ruiz Giménez: un abanico de agua entre dos arcos del mismo centro, a `CENTRO` metros por detrás.
 * Por dentro abre menos que por fuera. Medido sobre la ortofoto.
 */
const ABANICO = { centro: 15.1, dentro: 12.3, fuera: 17.9, abreDentro: 0.5, abreFuera: 0.645 };
const enAbanico = (r: number, a: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r - ABANICO.centro];
function ruizGimenez(t: Taller, cota: Cota) {
 const { dentro, fuera, abreDentro, abreFuera } = ABANICO, N = 16;
 const contorno = (m: number): Contorno => {
  const arco = (r: number, abre: number) => Array.from({ length: N + 1 }, (_, i) => enAbanico(r, (abre - m / r) * ((2 * i) / N - 1)));
  return [...arco(fuera - m, abreFuera), ...arco(dentro + m, abreDentro).reverse()];
 };
 const agua = pilon(t, cota, contorno, 0.5, 0.35);
 // Tres filas de surtidores en arco, más altos los de detrás. (El inventario cuenta 113 toberas: aquí van las que se distinguen.)
 for (const [r, abre, n, alto] of [[13.4, 0.46, 9, 2.6], [15.1, 0.5, 11, 1.7], [16.7, 0.55, 13, 0.9]])
  for (let i = 0; i < n; i++) { const [x, z] = enAbanico(r, abre * ((2 * i) / (n - 1) - 1)); surtidor(t, x, agua, z, alto, 0.05, 4); }
}

/** Los 22 chorros de la plaza de Soledad Torres Acosta, a ras de suelo por el borde del pavimento: se pasa entre ellos. Medidos sobre la ortofoto. */
export const CHORROS: Contorno = [
 [-5.04, -7.54], [-3.6, -8.96], [0, -7.4], [1.3, -5.74], [2.74, -4.06], [4.2, -2.34], [5.66, -0.64], [7.06, 1.06], [6.8, 3.2], [6.7, 5.2], [6.5, 7.3],
 [6.1, 9.4], [6, 11.4], [4.6, 9.7], [3.2, 8], [1.8, 6.3], [0.4, 4.5], [-1.14, 2.8], [-2.46, 1.14], [-3.9, -0.6], [-5.36, -2.36], [-6.4, -6.04],
];
function torresAcosta(t: Taller, cota: Cota) {
 for (const [x, z] of CHORROS) {
  const y = cota(x, z);
  t.pon(HIERRO, cilindro(0.17, 0.17, y - 0.2, y + 0.02, 12).translate(x, 0, z));
  surtidor(t, x, y + 0.02, z, 1.15);
 }
}

/** La del jardín del palacio Bauer, en el centro de su estrella de paseos: dos tazas sobre un pilón redondo, en alto. */
function palacioBauer(t: Taller, cota: Cota) {
 t.pon(PIEDRA, cilindro(2.3, 2.3, -CIMIENTO, Math.max(...circulo(2.3).map(([x, z]) => cota(x, z))) + 0.15, 32));
 const agua = pilon(t, cota, m => circulo(1.95 - m), 0.7);
 t.pon(MARMOL, cilindro(0.42, 0.3, -CIMIENTO, agua + 0.35), cilindro(0.2, 0.16, agua + 0.35, agua + 1.05), cilindro(0.13, 0.1, agua + 1.05, agua + 1.75));
 taza(t, 1, agua + 1.1);
 taza(t, 0.52, agua + 1.8);
 caida(t, 0.99, agua, agua + 1.08);
 caida(t, 0.51, agua + 1.1, agua + 1.78);
 surtidor(t, 0, agua + 1.8, 0, 0.5);
}

/** La del jardín de San Vicente Ferrer: un pilón redondo de 2,6 m, bajo, con un surtidor. */
function sanVicenteFerrer(t: Taller, cota: Cota) {
 const agua = pilon(t, cota, m => circulo(1.3 - m, 24), 0.45, 0.24);
 t.pon(MARMOL, cilindro(0.2, 0.14, -CIMIENTO, agua + 0.4));
 taza(t, 0.45, agua + 0.55);
 caida(t, 0.44, agua, agua + 0.53);
 surtidor(t, 0, agua + 0.55, 0, 0.7);
}

/** La del jardín del palacio de Liria: un estanque alargado, de lados rectos y testeros redondos, con una taza en medio y surtidores alrededor. */
const ESTANQUE = { recto: 3.55, medio: 3.55, centro: 3.15, radio: 3.1 };
function palacioDeLiria(t: Taller, cota: Cota) {
 const { recto, medio, centro, radio } = ESTANQUE;
 const contorno = (m: number): Contorno => {
  const r = radio - m, lado = (s: number): Contorno => {
   const arco = Array.from({ length: 17 }, (_, i) => { const a = (Math.PI * i) / 16; return [s * (centro + Math.sin(a) * r), s * Math.cos(a) * r] as [number, number]; });
   // Donde el testero se junta con el lado recto hay un escalón.
   return [[s * (recto - m), s * (medio - m)], ...arco.filter(([x]) => Math.abs(x) > recto - m).flatMap((p, i, l) => (i ? [p] : [[s * (recto - m), p[1]] as [number, number], p]).concat(i === l.length - 1 ? [[s * (recto - m), p[1]]] : [])), [s * (recto - m), -s * (medio - m)]];
  };
  return [...lado(1), ...lado(-1)];
 };
 const agua = pilon(t, cota, contorno, 0.45);
 t.pon(MARMOL, cilindro(0.75, 0.6, -CIMIENTO, agua + 0.25), cilindro(0.26, 0.2, agua + 0.25, agua + 0.9));
 taza(t, 0.95, agua + 1);
 caida(t, 0.94, agua, agua + 0.98);
 surtidor(t, 0, agua + 1, 0, 1.1, 0.05);
 for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; surtidor(t, Math.sin(a) * 4, agua, Math.cos(a) * 2.1, 0.7); }
}

export const FUENTES: readonly Monumento[] = [
 { id: 'ruiz-gimenez', nombre: 'Fuente de la glorieta de Ruiz Giménez', fuente: true, p: [217.6, -460.6], rumbo: -0.196, esculpir: ruizGimenez,
  choques: [...[-0.5, -0.33, -0.165, 0, 0.165, 0.33, 0.5].map((a): [number, number, number] => [...enAbanico(15.1, a), 2.75]), ...[-0.6, 0.6].map((a): [number, number, number] => [...enAbanico(17, a), 1])] },
 { id: 'torres-acosta', nombre: 'Fuente de Tudescos', fuente: true, p: [240.6, 402.5], rumbo: 0, choques: [], esculpir: torresAcosta },
 { id: 'palacio-bauer', nombre: 'Fuente del palacio Bauer', fuente: true, p: [134.8, 66.7], rumbo: 0, choques: [[0, 0, 2.3]], esculpir: palacioBauer },
 { id: 'san-vicente-ferrer', nombre: 'Fuente del jardín de San Vicente Ferrer', fuente: true, p: [184.8, -59], rumbo: 0, choques: [[0, 0, 1.36]], esculpir: sanVicenteFerrer },
 { id: 'palacio-de-liria', nombre: 'Fuente del palacio de Liria', fuente: true, p: [-319.9, -309.4], rumbo: -0.483, choques: [[-3.15, 0, 3.15], [0, 0, 3.6], [3.15, 0, 3.15], ...[-1, 1].flatMap(s => [-1, 1].map((u): [number, number, number] => [s * 2.4, u * 2.4, 1.2]))], esculpir: palacioDeLiria },
];
