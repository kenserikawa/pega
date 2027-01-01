// El cuerpo del muñeco, hecho por código: unos huesos y una sola malla lisa alrededor de unas cápsulas.
// Se modela mirando a +x, con +z a su derecha, los pies en y = 0 y los brazos abiertos ABIERTOS rad (para que no se fundan con el tronco).
import * as THREE from 'three';

type V3 = [number, number, number];
export const MUSLO = 0.43, PIERNA = 0.4, CADERA = 0.9, ABIERTOS = 42 * Math.PI / 180;
/** Del hombro al codo y del codo a la punta de la mano. */
export const BRAZO = 0.275, ANTEBRAZO = 0.325;
const MANO = 0.25;                    // del codo a la muñeca
export const TOBILLO = CADERA - MUSLO - PIERNA; // altura del tobillo con el pie plano
/** De la muñeca a la punta de la mano (el brazo derecho, tal como se modela). */
export const PUNTA: V3 = [0, -Math.cos(ABIERTOS) * (ANTEBRAZO - MANO), Math.sin(ABIERTOS) * (ANTEBRAZO - MANO)];
export const ANCHO_CADERA = 0.09;

const mas = (a: V3, d: V3, l: number): V3 => [a[0] + d[0] * l, a[1] + d[1] * l, a[2] + d[2] * l];
function brazo(s: number) {
 const d: V3 = [0, -Math.cos(ABIERTOS), s * Math.sin(ABIERTOS)], hombro: V3 = [0, 1.385, s * 0.165];
 const codo = mas(hombro, d, BRAZO), muneca = mas(codo, d, MANO);
 return { d, hombro, codo, muneca, dedos: mas(muneca, d, 0.085) };
}
const LADOS = [['I', -1], ['D', 1]] as const;

export const HUESOS: readonly { nombre: string; padre: string | null; p: V3 }[] = [
 { nombre: 'pelvis', padre: null, p: [0, CADERA, 0] },
 { nombre: 'lumbar', padre: 'pelvis', p: [0, 1.04, 0] },
 { nombre: 'pecho', padre: 'lumbar', p: [0, 1.2, 0] },
 { nombre: 'cabeza', padre: 'pecho', p: [0, 1.47, 0] },
 ...LADOS.flatMap(([n, s]) => {
  const b = brazo(s), z = s * ANCHO_CADERA;
  return [
   { nombre: 'brazo' + n, padre: 'pecho', p: b.hombro }, { nombre: 'ante' + n, padre: 'brazo' + n, p: b.codo }, { nombre: 'mano' + n, padre: 'ante' + n, p: b.muneca },
   { nombre: 'muslo' + n, padre: 'pelvis', p: [0, CADERA, z] as V3 }, { nombre: 'pierna' + n, padre: 'muslo' + n, p: [0, CADERA - MUSLO, z] as V3 },
   { nombre: 'pie' + n, padre: 'pierna' + n, p: [0, TOBILLO, z] as V3 },
  ];
 }),
];
const INDICE = new Map(HUESOS.map((h, i) => [h.nombre, i]));

type Parte = 'tronco' | 'brazos' | 'piernas';
/** Una cápsula de radio `ra` en a y `rb` en b, de la parte y el hueso dados. Solo las de un lado: el otro es su espejo. */
type Capsula = { parte: Parte; hueso: number; a: V3; b: V3; ra: number; rb: number };
const cap = (parte: Parte, hueso: string, a: V3, b: V3, ra: number, rb = ra): Capsula => ({ parte, hueso: INDICE.get(hueso)!, a, b, ra, rb });
const D = brazo(1), Z = ANCHO_CADERA;
const TRONCO: Capsula[] = [
 cap('tronco', 'pelvis', [0, 0.94, -0.045], [0, 0.94, 0.045], 0.092),
 cap('tronco', 'lumbar', [0, 1, 0], [0, 1.16, 0], 0.1),
 cap('tronco', 'pecho', [0, 1.2, 0], [0, 1.31, 0], 0.105, 0.115),
 cap('tronco', 'pecho', [0, 1.375, -0.12], [0, 1.375, 0.12], 0.058),
 cap('tronco', 'cabeza', [0, 1.42, 0], [0.005, 1.54, 0], 0.046),
 cap('tronco', 'cabeza', [0.011, 1.578, 0], [0.008, 1.647, 0], 0.089, 0.099),
];
/** Un relieve en la cara, sin más rasgos: del entrecejo a la punta. */
const NARIZ = cap('tronco', 'cabeza', [0.1, 1.645, 0], [0.118, 1.592, 0], 0.01, 0.019);
const DERECHA: Capsula[] = [
 cap('brazos', 'brazoD', D.hombro, D.codo, 0.05, 0.039),
 cap('brazos', 'anteD', D.codo, D.muneca, 0.039, 0.03),
 cap('brazos', 'manoD', D.muneca, D.dedos, 0.034, 0.036),
 cap('brazos', 'manoD', mas(D.muneca, [1, 0, 0], 0.012), mas(mas(D.muneca, D.d, 0.05), [1, 0, 0], 0.052), 0.016, 0.014), // el pulgar
 cap('piernas', 'musloD', [0, 0.88, Z], [0, 0.47, Z], 0.073, 0.053),
 cap('piernas', 'piernaD', [0, 0.47, Z], [0, 0.08, Z], 0.053, 0.036),
 cap('piernas', 'pieD', [-0.03, 0.042, Z], [0.145, 0.034, Z + 0.005], 0.042, 0.034),
];

function distancia(c: Capsula, x: number, y: number, z: number): number {
 const { a, b } = c, vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2];
 const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy + (z - a[2]) * vz) / (vx * vx + vy * vy + vz * vz)));
 return Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t, z - a[2] - vz * t) - c.ra - (c.rb - c.ra) * t;
}
/** El mínimo de dos distancias, redondeando la junta en una franja de k metros. */
const unir = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** Distancia con signo a la piel. El cuerpo es simétrico en z: se mira siempre en el lado derecho. */
function campo(x: number, y: number, z: number): number {
 z = Math.abs(z);
 let tronco = 9, brazos = 9, piernas = 9;
 for (const c of TRONCO) tronco = unir(tronco, distancia(c, x, y, z), 0.07);
 tronco = unir(tronco, distancia(NARIZ, x, y, z), 0.018);
 for (const c of DERECHA) {
  const d = distancia(c, x, y, z);
  if (c.parte === 'brazos') brazos = unir(brazos, d, 0.035); else piernas = unir(piernas, d, 0.035);
 }
 return unir(unir(tronco, piernas, 0.05), brazos, 0.045);
}

const LADO = 0.0135;                         // m de cada celda
const NX = 28, NY = 136, MITAD = 49, NZ = 2 * MITAD + 1;
const OX = -0.16, OY = -0.03, OZ = -MITAD * LADO;
const FILTRO = 0.014;                        // m en que se reparte el peso entre un hueso y su vecino
const PUNTOS_POR_TAREA = 300;

/** La malla con sus normales y sus pesos («surface nets»: un vértice por celda que cruza la piel). Cede a menudo: cada tramo son unos milisegundos. */
export function* pasosCuerpo(): Generator<void, THREE.BufferGeometry> {
 const id = (i: number, j: number, k: number) => i + NX * (j + NY * k);
 const f = new Float32Array(NX * NY * NZ);
 for (let k = 0; k <= MITAD; k++) {
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++)
   f[id(i, j, k)] = f[id(i, j, NZ - 1 - k)] = campo(OX + i * LADO, OY + j * LADO, OZ + k * LADO);
  yield;
 }
 const pos: number[] = [], indices: number[] = [], celda = new Int32Array(NX * NY * NZ).fill(-1), c = new Float32Array(8);
 for (let k = 0; k < NZ - 1; k++) for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
  if (!i && !j && k % 10 === 9) yield;
  let dentro = 0;
  for (let q = 0; q < 8; q++) if ((c[q] = f[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]) < 0) dentro++;
  if (!dentro || dentro === 8) continue;
  // La media de los cortes de la piel con las aristas de la celda.
  let x = 0, y = 0, z = 0, n = 0;
  for (let q = 0; q < 8; q++) for (const e of [1, 2, 4]) {
   if (q & e || (c[q] < 0) === (c[q | e] < 0)) continue;
   const t = c[q] / (c[q] - c[q | e]);
   x += (q & 1) + (e === 1 ? t : 0); y += ((q >> 1) & 1) + (e === 2 ? t : 0); z += (q >> 2) + (e === 4 ? t : 0); n++;
  }
  celda[id(i, j, k)] = pos.length / 3;
  pos.push(OX + (i + x / n) * LADO, OY + (j + y / n) * LADO, OZ + (k + z / n) * LADO);
 }
 yield;
 const cara = (a: number, b: number, d: number, e: number, alReves: boolean) => { if (alReves) indices.push(a, d, b, a, e, d); else indices.push(a, b, d, a, d, e); };
 for (let k = 1; k < NZ - 1; k++) for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) {
  if (i === 1 && j === 1 && k % 10 === 9) yield;
  const a = f[id(i, j, k)] < 0;
  if (a !== f[id(i + 1, j, k)] < 0) cara(celda[id(i, j - 1, k - 1)], celda[id(i, j, k - 1)], celda[id(i, j, k)], celda[id(i, j - 1, k)], !a);
  if (a !== f[id(i, j + 1, k)] < 0) cara(celda[id(i - 1, j, k - 1)], celda[id(i - 1, j, k)], celda[id(i, j, k)], celda[id(i, j, k - 1)], !a);
  if (a !== f[id(i, j, k + 1)] < 0) cara(celda[id(i - 1, j - 1, k)], celda[id(i, j - 1, k)], celda[id(i, j, k)], celda[id(i - 1, j, k)], !a);
 }
 yield;
 const nor: number[] = [], huesos: number[] = [], pesos: number[] = [], h = 0.004;
 const padre = HUESOS.map(x => (x.padre === null ? -1 : INDICE.get(x.padre)!));
 const espejo = HUESOS.map(x => INDICE.get(x.nombre.replace(/D$/, 'I'))!);
 for (let v = 0; v < pos.length; v += 3) {
  if (v && v / 3 % PUNTOS_POR_TAREA === 0) yield;
  const x = pos[v], y = pos[v + 1], z = pos[v + 2];
  const nx = campo(x + h, y, z) - campo(x - h, y, z), ny = campo(x, y + h, z) - campo(x, y - h, z), nz = campo(x, y, z + h) - campo(x, y, z - h), l = Math.hypot(nx, ny, nz) || 1;
  nor.push(nx / l, ny / l, nz / l);
  // Cada punto sigue a su hueso y, cerca de la articulación, en parte al vecino.
  const d = new Array<number>(HUESOS.length).fill(9);
  for (const q of TRONCO) d[q.hueso] = Math.min(d[q.hueso], distancia(q, x, y, z));
  for (const q of DERECHA) { const e = z < 0 ? espejo[q.hueso] : q.hueso; d[e] = Math.min(d[e], distancia(q, x, y, Math.abs(z))); }
  const m = d.indexOf(Math.min(...d));
  const w = d.map((q, i): [number, number] => [i === m || padre[i] === m || padre[m] === i ? Math.exp(-(q - d[m]) / FILTRO) : 0, i]).sort((a, b) => b[0] - a[0]).slice(0, 4);
  const total = w.reduce((s, q) => s + q[0], 0);
  for (const [q, i] of w) { huesos.push(i); pesos.push(q / total); }
 }
 const g = new THREE.BufferGeometry();
 g.setIndex(indices);
 g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
 g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
 g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(huesos, 4));
 g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(pesos, 4));
 return g;
}
