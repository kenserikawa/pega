// Los monumentos del barrio, cada uno en su sitio real (OpenStreetMap y Wikidata) y esculpido por código: las personas son el cuerpo del
// muñeco fijado en una postura, con la ropa y el pelo encima, y lo demás son formas sencillas. Cada monumento es una sola malla quieta,
// con el color en los vértices. En las estatuas de Daoíz y Velarde, donde había espadas hay latas de spray.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { HUESOS } from './cuerpo.ts';
import { dosTonos } from './estilo.ts';
import type { Muneco } from './muneco.ts';
import type { Obstaculo } from './mundo.ts';
import { BLANCO, CALZADA, CANTO, CIELO, SOMBRA, TINTA } from './paleta.ts';
import { type Pose, poseRecta } from './poses.ts';
import { ARCO, CONDESA, ESCULTURAS, LUGARES, type Lugar, PEDESTAL } from './soportes.ts';
import type { Cuerpo } from './tallado.ts';
import type { Terreno } from './terreno.ts';

type V3 = [number, number, number];
export const MARMOL = BLANCO, PIEDRA = SOMBRA, GRANITO = CALZADA, BRONCE = CIELO, LADRILLO = CANTO, AGUA = CANTO, HIERRO = TINTA, SPRAY = '#e0245e';
/** El bronce en sombra: el pelo, las faldas y lo que se lleva encima, para que se distingan del cuerpo. */
const PATINA = '#4257aa';
/** Lo mismo en el mármol. */
const VETA = CALZADA;
/** Hasta dónde llega el hombro de un busto, que no tiene brazos (m, con el cuerpo de pie). */
const HOMBRO = 1.3;
/** Lo que la obra sigue por debajo del suelo de su centro, para que en cuesta no se vea un hueco (m). */
export const CIMIENTO = 0.6;

// ---------- las formas ----------

export const mover = (g: THREE.BufferGeometry, p: V3, giro: V3 = [0, 0, 0]) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...giro, 'YXZ')), new THREE.Vector3(1, 1, 1)));
/** Una caja de `y0` a `y1`, centrada en (x, z). */
export const bloque = (ancho: number, y0: number, y1: number, fondo: number, x = 0, z = 0) => new THREE.BoxGeometry(ancho, y1 - y0, fondo).translate(x, (y0 + y1) / 2, z);
export const cilindro = (abajo: number, arriba: number, y0: number, y1: number, caras = 16) => new THREE.CylinderGeometry(arriba, abajo, y1 - y0, caras).translate(0, (y0 + y1) / 2, 0);
export const bola = (r: number, p: V3, escala: V3 = [1, 1, 1]) => new THREE.SphereGeometry(r, 14, 10).scale(...escala).translate(...p);
/** Con las caras planas, como tallada a golpes. */
const tallada = (g: THREE.BufferGeometry) => { const s = g.index ? g.toNonIndexed() : g; s.computeVertexNormals(); return s; };

/** Un corte de una tela: a la altura `y`, una elipse de `delante` × `lado` metros con el centro echado `sale` metros hacia delante (+x). */
type Corte = [y: number, delante: number, lado: number, sale?: number];
/**
 * Una tela con pliegues entre unos cortes, de arriba abajo: una falda, una capa, una toga, o el fuste acanalado de una columna. Va del
 * ángulo `de` al `a` (0, delante; en positivo, hacia su derecha) y se ve por las dos caras. `hondo`: lo que marcan los pliegues, que nacen lisos arriba y se juntan en arista: así el contorno los dibuja.
 */
function tela(cortes: Corte[], { de = -Math.PI, a = Math.PI, pliegues = 9, hondo = 0.12, desde = 0 } = {}): THREE.BufferGeometry {
 const N = Math.max(24, pliegues * 8), F = 4, filas = (cortes.length - 1) * F, pos: number[] = [], ind: number[] = [], cerrada = a - de > 2 * Math.PI - 1e-6;
 for (let f = 0; f <= filas; f++) {
  const i = Math.min(cortes.length - 2, Math.floor(f / F)), t = f / F - i, A = cortes[i], B = cortes[i + 1], m = (k: 0 | 1 | 2 | 3) => (A[k] ?? 0) + ((B[k] ?? 0) - (A[k] ?? 0)) * t;
  for (let n = 0; n <= N; n++) {
   const g = de + ((a - de) * n) / N, r = 1 + hondo * (desde + (1 - desde) * (f / filas)) * (2 * Math.abs(Math.cos(pliegues * (n / N) * Math.PI)) - 1);
   pos.push(m(3) + Math.cos(g) * m(1) * r, m(0), Math.sin(g) * m(2) * r);
  }
 }
 for (let f = 0; f < filas; f++) for (let n = 0; n < N; n++) { const p = f * (N + 1) + n, q = p + N + 1; ind.push(p, p + 1, q, p + 1, q + 1, q); }
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
 g.setIndex(ind);
 g.computeVertexNormals();
 const nor = g.getAttribute('normal') as THREE.BufferAttribute, v = new THREE.Vector3();
 // Donde se cierra, los dos bordes son el mismo sitio: con la misma normal no se ve la costura.
 if (cerrada) for (let f = 0; f <= filas; f++) { const p = f * (N + 1), q = p + N; v.fromBufferAttribute(nor, p).add(new THREE.Vector3().fromBufferAttribute(nor, q)).normalize(); nor.setXYZ(p, v.x, v.y, v.z); nor.setXYZ(q, v.x, v.y, v.z); }
 // La otra cara: los mismos vértices con la normal al revés.
 const n = pos.length / 3, todos = [...pos, ...pos], normales = [...(nor.array as Float32Array)];
 g.setAttribute('position', new THREE.Float32BufferAttribute(todos, 3));
 g.setAttribute('normal', new THREE.Float32BufferAttribute([...normales, ...normales.map(x => -x)], 3));
 g.setIndex([...ind, ...ind.map((_, k) => ind[k - (k % 3) + 2 - (k % 3)] + n)]);
 return g;
}
/** Una lata de spray de pie, con el centro en el origen; `k`, cuántas veces la de verdad. */
function lata(k: number): [THREE.BufferGeometry, string][] {
 const r = 0.036 * k, h = 0.17 * k;
 return [[cilindro(r, r, -h / 2, h / 2), SPRAY], [cilindro(r * 1.03, r * 1.03, h * 0.2, h * 0.36), BLANCO], [cilindro(r * 1.04, r * 1.04, -h / 2, -h / 2 + 0.014 * k), HIERRO], [cilindro(r, r * 0.6, h / 2, h / 2 + 0.022 * k), CANTO], [cilindro(r * 0.6, r * 0.6, h / 2 + 0.022 * k, h / 2 + 0.056 * k), BLANCO]];
}
/** Un libro abierto boca arriba, mirando a quien lee (que está en −z). */
const libro = (ancho: number, alto: number, grueso = 0.02) => [-1, 1].map(s => new THREE.BoxGeometry(ancho / 2, grueso, alto).translate((s * ancho) / 4, 0, 0).rotateZ(s * 0.22));

// ---------- el taller ----------

type Estatua = {
 /** Dónde apoya (de la base del monumento), hacia dónde mira y cuánto mide respecto al muñeco (1,75 m). */
 p: V3; rumbo?: number; talla?: number; ancho?: number; color: string;
 pose?: Partial<Pose>;
 /** Giros de más de algún hueso (x, y, z), para lo que la postura no sabe hacer. */
 gira?: Record<string, V3>;
 /** Lo que lleva puesto: de qué hueso cuelga y su forma, en las medidas del muñeco de pie y mirando a +x. */
 ropa?: [hueso: string, g: THREE.BufferGeometry, color?: string][];
 /** Un busto: solo lo que en el cuerpo de pie queda por encima de esa altura, sin brazos. */
 busto?: number;
};
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4();

export class Taller {
 private pos: number[] = [];
 private nor: number[] = [];
 private col: number[] = [];
 private ind: number[] = [];
 private modelo: Muneco;
 constructor(modelo: Muneco) { this.modelo = modelo; }

 pon(color: string, ...formas: THREE.BufferGeometry[]): void {
  const c = new THREE.Color(color);
  for (const g of formas) {
   const o = this.pos.length / 3, p = g.getAttribute('position'), n = g.getAttribute('normal');
   for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.col.push(c.r, c.g, c.b); }
   if (g.index) for (let i = 0; i < g.index.count; i++) this.ind.push(o + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.ind.push(o + i);
   g.dispose();
  }
 }

 /** Una persona: el cuerpo del muñeco en su postura, con los pies (o lo que quede más bajo) en `p`. Devuelve dónde quedan sus manos. */
 estatua(e: Estatua): { I: V3; D: V3 } {
  const m = this.modelo, piel = m.grupo.children[0] as THREE.SkinnedMesh, g = piel.geometry;
  m.medir(e.talla ?? 1, e.ancho ?? 1);
  m.poner({ ...poseRecta(), ...e.pose });
  for (const [h, [x, y, z]] of Object.entries(e.gira ?? {})) m.hueso(h).quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
  m.colocar([0, 0, 0], e.rumbo ?? 0);
  m.grupo.updateMatrixWorld(true);
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), cual = g.getAttribute('skinIndex'), peso = g.getAttribute('skinWeight'), N = pos.count;
  // Cada hueso, de como se modela a como ha quedado. Las normales, con el mismo giro (la talla casi no las tuerce).
  const giros = HUESOS.map((h, i) => new THREE.Matrix4().multiplyMatrices(m.hueso(h.nombre).matrixWorld, piel.skeleton.boneInverses[i]));
  const P = new Float32Array(N * 3), Q = new Float32Array(N * 3);
  let suelo = Infinity;
  for (let i = 0; i < N; i++) {
   _v.fromBufferAttribute(pos, i); _n.fromBufferAttribute(nor, i); _a.set(0, 0, 0); _b.set(0, 0, 0);
   for (let k = 0; k < 4; k++) {
    const w = peso.getComponent(i, k);
    if (!w) continue;
    const M = giros[cual.getComponent(i, k)];
    _a.addScaledVector(new THREE.Vector3().copy(_v).applyMatrix4(M), w); _b.addScaledVector(new THREE.Vector3().copy(_n).transformDirection(M), w);
   }
   _a.toArray(P, i * 3); _b.normalize().toArray(Q, i * 3);
   suelo = Math.min(suelo, _a.y);
  }
  const cuerpo = new THREE.BufferGeometry(), indice = g.index!, brazos = new Set(HUESOS.flatMap((h, i) => (/^(brazo|ante|mano)/.test(h.nombre) ? [i] : [])));
  let queda = [...(indice.array as Uint16Array)];
  if (e.busto !== undefined) {
   const vale = (i: number) => pos.getY(i) >= e.busto! && (pos.getY(i) >= HOMBRO || !brazos.has(cual.getX(i)));
   queda = queda.filter((_, k) => { const t = k - (k % 3); return vale(indice.getX(t)) && vale(indice.getX(t + 1)) && vale(indice.getX(t + 2)); });
   suelo = Math.min(...queda.map(i => P[i * 3 + 1]));
  }
  const de: V3 = [e.p[0], e.p[1] - suelo, e.p[2]];
  // Solo los vértices que quedan: en un busto, los de las piernas no van.
  const usados = [...new Set(queda)], nuevo = new Map(usados.map((i, k) => [i, k])), solo = (A: Float32Array) => new THREE.Float32BufferAttribute(usados.flatMap(i => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]]), 3);
  cuerpo.setAttribute('position', solo(P)); cuerpo.setAttribute('normal', solo(Q)); cuerpo.setIndex(queda.map(i => nuevo.get(i)!));
  this.pon(e.color, cuerpo.translate(...de));
  for (const [hueso, forma, color] of e.ropa ?? []) {
   const [x, y, z] = HUESOS.find(h => h.nombre === hueso)!.p;
   this.pon(color ?? e.color, forma.applyMatrix4(_m.makeTranslation(-x, -y, -z).premultiply(m.hueso(hueso).matrixWorld)).translate(...de));
  }
  const mano = (l: 'I' | 'D'): V3 => { m.hueso('mano' + l).getWorldPosition(_a); m.hueso('ante' + l).getWorldPosition(_b); const v = _a.addScaledVector(_n.subVectors(_a, _b).normalize(), 0.05 * (e.talla ?? 1)); return [v.x + de[0], v.y + de[1], v.z + de[2]]; };
  return { I: mano('I'), D: mano('D') };
 }

 geometria(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
  g.setIndex(this.ind);
  g.computeBoundingSphere();
  return g;
 }
}

// ---------- el pelo ----------

/** El casquete del pelo, medido con el cuerpo de pie. */
const casquete = (r = 0.108) => new THREE.SphereGeometry(r, 16, 10, 0, 2 * Math.PI, 0, Math.PI * 0.56).rotateZ(0.5).translate(0.004, 1.648, 0);
/** Unos rizos por detrás y por los lados, de `r` m, hasta `baja` por debajo de la coronilla. */
const rizos = (r: number, filas: [y: number, radio: number][], abre = 2.2) => filas.flatMap(([y, radio], f) => Array.from({ length: 7 + (f % 2) }, (_, k) => { const a = Math.PI - abre + (2 * abre * (k + (f % 2 ? 0 : 0.5))) / 7; return bola(r, [Math.cos(a) * radio, y, Math.sin(a) * radio]); }));
/** Lo que se lleva en la cabeza, todo del mismo color. */
const enCabeza = (color: string, ...formas: THREE.BufferGeometry[]) => formas.map((g): [string, THREE.BufferGeometry, string] => ['cabeza', g, color]);
/** Unas botas altas, con su vuelta. */
const botas = (color: string, alto = 0.36) => (['I', 'D'] as const).flatMap((l): [string, THREE.BufferGeometry, string][] => { const z = l === 'D' ? 0.09 : -0.09; return [['pierna' + l, mover(cilindro(0.056, 0.07, 0.08, alto - 0.03), [0, 0, z]), color], ['pierna' + l, mover(cilindro(0.078, 0.078, alto - 0.05, alto), [0, 0, z]), color]]; });

// ---------- los monumentos ----------

export type Cota = (x: number, z: number) => number;
export type Monumento = {
 id: string; nombre: string;
 /** El centro y hacia dónde mira. */
 p: Punto; rumbo: number;
 /** Con lo que choca el cuerpo: círculos [x, z, radio] en las medidas del monumento (mira a +z). */
 choques: [x: number, z: number, r: number][];
 /** `cota`: lo que sube el suelo en (x, z) respecto al del centro, para lo que ocupa mucho y está en cuesta. */
 esculpir(t: Taller, cota: Cota): void;
 /** Parte de otro monumento: en el mapa no lleva su propia marca. */
 deOtro?: true;
 /** Es una fuente: en el mapa lleva su propio dibujo. */
 fuente?: true;
};


function arcoDeMonteleon(t: Taller) {
 const { ancho, hueco, arranque, alero, fondo, zocalo } = ARCO, w = ancho / 2, h = hueco / 2, pata = w - h;
 const muro = new THREE.Shape([[-w, -CIMIENTO], [-h, -CIMIENTO], [-h, arranque]].map(([x, y]) => new THREE.Vector2(x, y)));
 muro.absarc(0, arranque, h, Math.PI, 0, true);
 for (const [x, y] of [[h, -CIMIENTO], [w, -CIMIENTO], [w, alero], [-w, alero]]) muro.lineTo(x, y);
 t.pon(LADRILLO, new THREE.ExtrudeGeometry(muro, { depth: fondo, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -fondo / 2));
 for (const s of [-1, 1]) {
  t.pon(GRANITO, bloque(pata + 0.04, -CIMIENTO, zocalo, fondo + 0.04, s * (h + pata / 2)), bloque(pata + 0.06, zocalo, zocalo + 0.12, fondo + 0.06, s * (h + pata / 2)));
  // Las pilastras de las esquinas y la rosca del arco, que sobresalen un dedo: menos que el papel y la pintura, que van a 6 cm.
  t.pon(LADRILLO, bloque(0.75, zocalo, alero, fondo + 0.03, s * (w - 0.36)));
 }
 const rosca = new THREE.Shape();
 rosca.absarc(0, arranque, h + 0.5, 0, Math.PI, false);
 rosca.absarc(0, arranque, h, Math.PI, 0, true);
 t.pon(PIEDRA, new THREE.ExtrudeGeometry(rosca, { depth: fondo + 0.12, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -fondo / 2 - 0.06));
 t.pon(LADRILLO, bloque(ancho + 0.3, alero - 0.45, alero - 0.25, fondo + 0.3), bloque(ancho + 0.5, alero - 0.25, alero, fondo + 0.5));
 // El tejado a cuatro aguas, con el caballete a lo largo.
 const x = w + 0.55, z = fondo / 2 + 0.55, y0 = alero + 0.1, y1 = alero + 1.05, k = x - z;
 const A = [-x, y0, z], B = [x, y0, z], C = [x, y0, -z], D = [-x, y0, -z], E = [-k, y1, 0], F = [k, y1, 0], tejado = new THREE.BufferGeometry();
 tejado.setAttribute('position', new THREE.Float32BufferAttribute([A, B, F, A, F, E, C, D, E, C, E, F, B, C, F, D, A, E].flat(), 3));
 tejado.computeVertexNormals();
 t.pon(GRANITO, tejado);
 t.pon(HIERRO, bloque(2 * x, alero, y0, 2 * z));
 // La viga que cruza el hueco y el abanico de hierro de encima.
 t.pon(HIERRO, bloque(hueco, arranque - 0.15, arranque + 0.12, 0.3), ...Array.from({ length: 9 }, (_, i) => new THREE.BoxGeometry(0.035, h - 0.5, 0.035).translate(0, (h + 0.5) / 2, 0).rotateZ(((i - 4) * Math.PI) / 10).translate(0, arranque, 0)),
  new THREE.TorusGeometry(0.5, 0.025, 4, 16, Math.PI).translate(0, arranque, 0));
}

function daoizYVelarde(t: Taller) {
 const { ancho, fondo, alto } = PEDESTAL, y = alto + 0.27;
 t.pon(GRANITO, bloque(ancho + 0.2, -CIMIENTO, 0.12, fondo + 0.2), bloque(ancho, 0.12, alto, fondo), bloque(ancho + 0.2, alto, alto + 0.15, fondo + 0.2));
 t.pon(MARMOL, bloque(2.5, alto + 0.15, y, 1.6));
 // Un cañón a sus espaldas: defendían el parque de artillería.
 t.pon(MARMOL, mover(new THREE.CylinderGeometry(0.13, 0.19, 1.5, 14), [0.35, y + 0.38, -0.5], [0, 0, 1.25]), mover(new THREE.TorusGeometry(0.14, 0.03, 6, 14), [-0.36, y + 0.61, -0.5], [0, Math.PI / 2, 0]), bloque(0.7, y, y + 0.28, 0.3, 0.3, -0.5));
 const talla = 1.36;
 const patillas = () => [bola(0.03, [0.045, 1.6, 0.088], [1, 1.6, 0.6]), bola(0.03, [0.045, 1.6, -0.088], [1, 1.6, 0.6])];
 // Daoíz, de pie y de frente: la toga al hombro y la mano derecha baja, con lo que lleva echado hacia fuera.
 const d = t.estatua({
  p: [-0.55, y, 0.12], rumbo: -0.1, talla, color: MARMOL,
  pose: { musloD: 0.02, musloI: 0.3, rodillaI: -0.42, pieI: -0.12, brazoD: 0.15, abreD: 0.42, codoD: 0.35, brazoI: 0.3, abreI: 0.3, codoI: 0.25, torso: 0.1, cabeza: 0.35, nuca: 0.12, ladeo: 0.04 },
  ropa: [...enCabeza(VETA, casquete(), ...rizos(0.032, [[1.66, 0.095], [1.6, 0.092]], 1.7), ...patillas()), ...botas(VETA, 0.42),
   ['pecho', tela([[1.44, 0.1, 0.13], [1.34, 0.165, 0.225], [1.15, 0.185, 0.23]], { pliegues: 11, hondo: 0.05, desde: 0.4 })],
   ['pelvis', tela([[1.16, 0.18, 0.225], [0.95, 0.2, 0.235], [0.6, 0.235, 0.25]], { pliegues: 11, hondo: 0.13, desde: 0.35 })],
   ['pecho', tela([[1.4, 0.2, 0.25], [1, 0.27, 0.29], [0.42, 0.32, 0.31]], { de: Math.PI * 0.62, a: Math.PI * 1.6, pliegues: 7, hondo: 0.14 }), VETA],
   // La vuelta de la toga, del hombro izquierdo a la cadera derecha.
   ['pecho', mover(tela([[0.09, 0.19, 0.27], [0, 0.23, 0.31], [-0.1, 0.2, 0.28]], { pliegues: 13, hondo: 0.05, desde: 1 }), [0.005, 1.2, 0], [0.72, 0, 0])]],
 });
 // Velarde, a la carga: una zancada hacia su compañero, la mano izquierda en la suya y la derecha en alto.
 const v = t.estatua({
  p: [0.5, y, 0.02], rumbo: -1.05, talla, color: MARMOL,
  pose: { tronco: 0.12, musloI: 0.72, rodillaI: -0.72, musloD: -0.62, rodillaD: -0.1, pieD: -0.5, brazoD: 2.45, abreD: 0.15, codoD: 0.22, brazoI: 0.62, abreI: 0.08, codoI: 0.12, nuca: 0.28, torso: -0.15 },
  ropa: [...enCabeza(VETA, casquete(0.11), ...rizos(0.036, [[1.7, 0.09], [1.64, 0.1], [1.57, 0.092]], 1.8), ...patillas()), ...botas(VETA, 0.42),
   ['pecho', tela([[1.43, 0.09, 0.11], [1.33, 0.14, 0.19], [1.14, 0.145, 0.165]], { pliegues: 8, hondo: 0.03 })],
   ['pelvis', tela([[1.15, 0.145, 0.165], [0.96, 0.17, 0.2], [0.68, 0.27, 0.25]], { pliegues: 10, hondo: 0.12 })],
   ['pecho', tela([[1.42, 0.15, 0.2], [1.1, 0.27, 0.24], [0.62, 0.44, 0.27]], { de: Math.PI * 0.62, a: Math.PI * 1.38, pliegues: 6, hondo: 0.16 }), VETA],
   ['pecho', bloque(0.02, 1.14, 1.4, 0.05, 0.155), PIEDRA], ['lumbar', tela([[1.17, 0.155, 0.175], [1.12, 0.155, 0.175]], { hondo: 0 }), PIEDRA]],
 });
 // Las latas, donde iban las espadas.
 for (const [mano, giro] of [[v.D, [-0.1, 0, 0.35]], [d.D, [0.2, 0, 0.5]]] as [V3, V3][]) for (const [g, c] of lata(2.1)) t.pon(c, mover(g, mano, giro));
}

/** Facetada, casi abstracta: una figura de bronce sentada que lee, en su poyo de granito. */
function lasLecturas(t: Taller) {
 const f = (caras: number, r0: number, r1: number, alto: number, p: V3, giro: V3, escala: V3 = [1, 1, 1]) => t.pon(BRONCE, tallada(mover(new THREE.CylinderGeometry(r1, r0, alto, caras, 1).scale(...escala), p, giro)));
 t.pon(GRANITO, bloque(2.2, -CIMIENTO, 0.46, 0.6, 0, -0.22), bloque(2.2, 0.46, 0.52, 0.66, 0, -0.2), bloque(2.2, -CIMIENTO, 0.98, 0.24, 0, -0.62), bloque(2.3, 0.98, 1.08, 0.34, 0, -0.62));
 f(5, 0.09, 0.2, 0.42, [0, 0.21, 0.4], [0.12, 0.3, 0]);
 f(6, 0.2, 0.25, 0.26, [0, 0.52, 0.3], [0.3, 0, 0], [1.15, 1, 1]);
 f(6, 0.31, 0.27, 0.24, [0, 0.62, -0.02], [0, 0.4, 0], [1.1, 1, 0.95]);
 f(6, 0.2, 0.15, 0.32, [0, 0.86, -0.07], [-0.08, 0, 0], [1.1, 1, 0.85]);
 f(6, 0.15, 0.27, 0.28, [0, 1.13, -0.08], [0.05, 0.5, 0], [1.15, 1, 0.7]);
 f(6, 0.26, 0.09, 0.12, [0, 1.33, -0.07], [0.05, 0.5, 0], [1.15, 1, 0.7]);
 f(5, 0.07, 0.085, 0.16, [0, 1.42, -0.04], [0.25, 0, 0]);
 f(5, 0.1, 0.13, 0.2, [0, 1.56, 0.02], [0.5, 0.3, 0], [1, 1, 1.25]);
 for (const s of [-1, 1]) { f(5, 0.055, 0.075, 0.42, [s * 0.27, 1.02, 0], [0.35, 0, -s * 0.12]); f(5, 0.05, 0.06, 0.34, [s * 0.2, 0.84, 0.2], [1.35, -s * 0.45, 0]); }
 t.pon(BRONCE, ...libro(0.5, 0.3, 0.035).map(g => mover(g, [0, 0.84, 0.4], [0.35, 0, 0])));
}

/** Una estudiante que cruza la plaza: jersey ancho, mochila, botas y una carpeta bajo el brazo. */
function jovenCaminando(t: Taller) {
 t.pon(HIERRO, bloque(1.1, -0.1, 0.025, 1.1));
 const m = t.estatua({
  p: [0, 0.025, 0], talla: 0.97, color: BRONCE,
  pose: { musloD: 0.3, rodillaD: -0.06, pieD: 0.1, musloI: -0.24, rodillaI: -0.2, pieI: -0.35, brazoD: -0.1, abreD: 0.16, codoD: 0.45, brazoI: 0.42, abreI: 0.3, codoI: 1.65, giraI: 0.4, torso: 0.08 },
  ropa: [...enCabeza(PATINA, casquete(0.12), ...rizos(0.046, [[1.75, 0.06], [1.7, 0.1], [1.63, 0.112], [1.56, 0.1]], 2.1)),
   ['pecho', tela([[1.44, 0.075, 0.09], [1.36, 0.14, 0.2], [1.12, 0.175, 0.2], [0.98, 0.155, 0.18]], { pliegues: 7, hondo: 0.05 })],
   ['pecho', new THREE.BoxGeometry(0.17, 0.36, 0.28).translate(-0.22, 1.2, 0), PATINA], ['pecho', new THREE.BoxGeometry(0.06, 0.16, 0.2).translate(-0.33, 1.13, 0), PATINA],
   ...[-1, 1].map((s): [string, THREE.BufferGeometry, string] => ['pecho', bloque(0.03, 1.12, 1.44, 0.04, 0.145, s * 0.1), PATINA]),
   ...botas(PATINA)],
 });
 t.pon(PATINA, mover(new THREE.BoxGeometry(0.05, 0.34, 0.44), [m.D[0] - 0.015, m.D[1] + 0.1, m.D[2] - 0.05], [0.12, 0, 0.1]));
}

/** Julia, apoyada en el muro del palacio Bauer con un libro abierto, un pie cruzado detrás del otro. */
function trasJulia(t: Taller) {
 const m = t.estatua({
  p: [0, 0, 0], talla: 0.96, ancho: 0.95, color: BRONCE,
  pose: { tronco: -0.07, musloD: 0.14, rodillaD: -0.04, pieD: 0, musloI: 0.14, rodillaI: -0.62, pieI: -0.95, brazoD: 0.42, abreD: 0.12, codoD: 1.35, brazoI: -0.1, abreI: 0.12, codoI: 0.25, cabeza: -0.35, nuca: -0.42, ladeo: 0.05 },
  gira: { musloI: [-0.32, 0, 0] },
  ropa: [...enCabeza(PATINA, casquete(0.112), bola(0.1, [-0.035, 1.56, 0], [0.8, 1.15, 1.12]), ...[-1, 1].map(s => bola(0.045, [0.04, 1.57, s * 0.09], [0.9, 2, 0.6]))),
   ['pecho', tela([[1.37, 0.115, 0.2], [1.24, 0.15, 0.19], [1.04, 0.165, 0.185], [1, 0.13, 0.155]], { pliegues: 9, hondo: 0.05, desde: 0.3 })],
   ['pelvis', tela([[1.02, 0.125, 0.155], [0.88, 0.155, 0.19], [0.5, 0.17, 0.19]], { pliegues: 5, hondo: 0.03 }), PATINA]],
 });
 t.pon(PATINA, ...libro(0.3, 0.22).map(g => mover(g, [m.D[0] + 0.05, m.D[1] + 0.05, m.D[2] + 0.05], [0.3, 0.35, 0])));
}

/** La que se para en mitad de la acera de la calle de la Palma, con cara de sorpresa: tirantes, falda hasta los pies y botas. */
function laPaseante(t: Taller) {
 t.estatua({
  p: [0, 0, 0], talla: 1.02, ancho: 0.95, color: BRONCE,
  pose: { pelvis: -0.1, torso: 0.4, cabeza: 0.75, nuca: 0.08, musloD: 0.28, rodillaD: -0.1, pieD: 0.05, musloI: -0.22, rodillaI: -0.15, pieI: -0.3, brazoD: 0.65, abreD: 0.35, codoD: 1.5, palmaD: 0.7, brazoI: 0.5, abreI: 0.5, codoI: 1.25, palmaI: 0.7 },
  ropa: [...enCabeza(PATINA, casquete(0.11), bola(0.052, [-0.115, 1.66, 0])),
   ['pecho', tela([[1.33, 0.13, 0.135], [1.2, 0.125, 0.135], [1.02, 0.13, 0.145]], { pliegues: 6, hondo: 0.02 })],
   ['pelvis', tela([[1.03, 0.125, 0.15], [0.86, 0.17, 0.195], [0.45, 0.27, 0.25], [0.07, 0.38, 0.31]], { pliegues: 10, hondo: 0.12 }), PATINA]],
 });
}

/** La condesa, en mármol, sentada y pensativa sobre un pedestal alto. */
function pardoBazan(t: Taller) {
 const { ancho, fondo, alto } = CONDESA;
 t.pon(GRANITO, bloque(ancho + 0.4, -CIMIENTO, 0.12, fondo + 0.4));
 t.pon(PIEDRA, bloque(ancho, 0.12, alto, fondo), bloque(ancho + 0.2, alto, alto + 0.2, fondo + 0.2), bloque(2.6, alto + 0.2, alto + 0.35, 1.8));
 // El relieve de delante, en su marco.
 t.pon(MARMOL, bloque(1.3, 1.35, 2.2, 0.04, 0, fondo / 2));
 t.pon(MARMOL, bloque(1.9, 3.1, 3.25, 1.45), bloque(1.1, 3.25, 3.86, 0.75, 0.1, -0.2), bloque(0.42, 3.25, 4.3, 0.55, -0.72, 0.05), bloque(0.54, 4.3, 4.4, 0.67, -0.72, 0.05));
 t.estatua({
  p: [0.08, 3.25, -0.12], rumbo: -0.25, talla: 1.3, ancho: 1.1, color: MARMOL,
  pose: { musloD: 1.45, rodillaD: -1.35, musloI: 1.35, rodillaI: -1.45, tronco: 0.4, torso: -0.3, cabeza: -0.5, nuca: -0.7, brazoD: 0.75, abreD: 0.45, codoD: 1.3, brazoI: 0.8, abreI: 0.05, codoI: 1.35 },
  ropa: [...enCabeza(VETA, casquete(0.114), bola(0.06, [-0.07, 1.75, 0]), ...rizos(0.035, [[1.66, 0.1], [1.61, 0.095]], 1.6)),
   ['pecho', tela([[1.42, 0.09, 0.12], [1.33, 0.165, 0.23], [1.1, 0.19, 0.24], [0.98, 0.2, 0.24]], { pliegues: 10, hondo: 0.07, desde: 0.3 })],
   // Sentada, la falda sale de la cintura hacia las rodillas y cae hasta los pies.
   ['pelvis', tela([[1.06, 0.15, 0.17], [0.97, 0.36, 0.27, 0.18], [0.8, 0.4, 0.31, 0.24], [0.45, 0.42, 0.36, 0.28], [0.4, 0.44, 0.38, 0.28]], { pliegues: 10, hondo: 0.13 }).applyMatrix4(_m.makeRotationZ(0.09))]],
 });
 // El manto que cae por su izquierda.
 t.pon(PIEDRA, mover(tela([[0.9, 0.25, 0.2], [0.45, 0.45, 0.38], [0, 0.62, 0.5]], { de: -0.6, a: 2.6, pliegues: 6, hondo: 0.13 }), [0.4, 3.25, -0.1]));
}

function claraCampoamor(t: Taller) {
 t.pon(GRANITO, bloque(1.15, -CIMIENTO, 0.38, 1));
 t.pon(HIERRO, bloque(1, 0.38, 0.62, 0.85), bloque(0.78, 0.62, 1.85, 0.62));
 t.pon(PIEDRA, bloque(0.4, 1, 1.6, 0.04, 0, 0.31));
 t.estatua({
  p: [0, 1.93, 0], talla: 2.1, ancho: 1.05, color: BRONCE, busto: 1.45,
  ropa: [...enCabeza(PATINA, casquete(0.112), ...rizos(0.04, [[1.72, 0.085], [1.67, 0.102], [1.61, 0.106], [1.55, 0.1]], 1.75)), ['cabeza', tela([[1.5, 0.056, 0.06], [1.45, 0.066, 0.076], [1.4, 0.09, 0.115]], { hondo: 0 })]],
 });
}

function claraDelRey(t: Taller) {
 t.pon(PIEDRA, bloque(0.95, -CIMIENTO, 0.16, 0.75), bloque(0.8, 0.16, 1.2, 0.6));
 t.pon(HIERRO, cilindro(0.13, 0.1, 1.2, 1.5));
 t.estatua({
  p: [0, 1.34, 0], talla: 1.4, color: BRONCE, busto: 1.17, pose: { cabeza: 0.75, nuca: 0.1 },
  ropa: [...enCabeza(PATINA, casquete(0.11), bola(0.055, [-0.09, 1.6, 0]), ...rizos(0.028, [[1.63, 0.1]], 1.3)),
   // La casaca con sus charreteras y el paño que la envuelve.
   ['pecho', tela([[1.43, 0.07, 0.085], [1.36, 0.13, 0.19], [1.24, 0.15, 0.22]], { pliegues: 5, hondo: 0.03 })],
   ...[-1, 1].map((s): [string, THREE.BufferGeometry, string] => ['pecho', bola(0.075, [0, 1.41, s * 0.19], [1, 0.4, 1]), PATINA]),
   ['pecho', tela([[1.375, 0.115, 0.215], [1.3, 0.175, 0.275], [1.21, 0.18, 0.27], [1.14, 0.09, 0.12]], { pliegues: 11, hondo: 0.1, desde: 0.6 }), PATINA],
   ['pecho', mover(tela([[0.06, 0.18, 0.27], [0, 0.205, 0.3], [-0.06, 0.18, 0.27]], { pliegues: 9, hondo: 0.06, desde: 1 }), [0, 1.27, 0], [0.3, 0, 0]), PATINA]],
 });
}

/** Dos trozos de columna que quedaron del barrio viejo. */
function dosColumnas(t: Taller) {
 const fuste = (x: number, z: number, r: number, alto: number) => t.pon(PIEDRA, mover(tela([[alto, r * 0.88, r * 0.88], [-CIMIENTO, r, r]], { pliegues: 16, hondo: 0.05, desde: 1 }), [x, 0, z]), mover(new THREE.CircleGeometry(r * 0.86, 24).rotateX(-Math.PI / 2), [x, alto - 0.01, z]));
 fuste(-0.45, 0, 0.27, 2.7);
 fuste(0.45, 0.1, 0.32, 1.35);
}

/** La fuente de los Afligidos: un pilón de ocho lados y, en medio, el cuerpo de piedra con su taza y su remate. */
function fuenteDeLosAfligidos(t: Taller) {
 const ocho = Math.PI / 8, R = 2.2, borde = (r: number, s: number) => Array.from({ length: 8 }, (_, i) => { const a = i * 2 * ocho + ocho; return new THREE.Vector2(Math.cos(a) * r, s * Math.sin(a) * r); });
 const anillo = (fuera: number, dentro: number, y0: number, y1: number) => { const f = new THREE.Shape(borde(fuera, 1)); f.holes.push(new THREE.Path(borde(dentro, -1))); return new THREE.ExtrudeGeometry(f, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0); };
 t.pon(GRANITO, anillo(R, R - 0.28, -CIMIENTO, 0.58), anillo(R + 0.08, R - 0.34, 0.58, 0.7));
 t.pon(AGUA, new THREE.CircleGeometry(R - 0.2, 8).rotateX(-Math.PI / 2).rotateY(ocho).translate(0, 0.48, 0));
 t.pon(PIEDRA, bloque(1, -CIMIENTO, 0.75, 1), bloque(0.8, 0.75, 1.75, 0.8), bloque(1.05, 1.75, 1.95, 1.05), cilindro(0.3, 0.24, 1.95, 2.2), cilindro(0.26, 0.58, 2.2, 2.45), cilindro(0.6, 0.6, 2.45, 2.53),
  cilindro(0.3, 0.2, 2.53, 2.75), bola(0.32, [0, 2.98, 0], [1, 0.95, 1]), cilindro(0.2, 0.07, 3.2, 3.5), bola(0.1, [0, 3.55, 0]), cilindro(0.07, 0.01, 3.6, 3.95));
 // Los cuatro caños y sus chorros.
 for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; t.pon(HIERRO, new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8).rotateX(Math.PI / 2).translate(0, 1.35, 0.48).rotateY(a)); t.pon(AGUA, mover(new THREE.CylinderGeometry(0.025, 0.035, 0.92, 6), [0, 0.92, 0.66], [-0.17, 0, 0]).rotateY(a)); }
}

const PATA = (ARCO.hueco + ARCO.ancho) / 4;
export const MONUMENTOS: readonly Monumento[] = [
 { id: 'daoiz-velarde', nombre: 'Daoíz y Velarde', ...LUGARES['daoiz-velarde'] as Lugar, choques: [[-0.8, -0.3, 0.75], [0, -0.3, 0.75], [0.8, -0.3, 0.75], [-0.8, 0.3, 0.75], [0, 0.3, 0.75], [0.8, 0.3, 0.75]], esculpir: daoizYVelarde },
 { id: 'arco-monteleon', nombre: 'Arco de Monteleón', ...LUGARES['arco-monteleon'] as Lugar, choques: [-1, 1].flatMap(s => [-0.45, 0.45].flatMap(x => [-0.65, 0, 0.65].map((z): [number, number, number] => [s * PATA + x, z, 0.62]))), esculpir: arcoDeMonteleon, deOtro: true },
 { id: 'lecturas', nombre: 'Las lecturas del Dos de Mayo', ...LUGARES['lecturas'] as Lugar, choques: [[-0.8, -0.35, 0.42], [0, -0.35, 0.42], [0.8, -0.35, 0.42], [0, 0.25, 0.32]], esculpir: lasLecturas },
 { id: 'joven-caminando', nombre: 'Joven caminando', ...LUGARES['joven-caminando'] as Lugar, choques: [[0, 0, 0.35]], esculpir: jovenCaminando },
 { id: 'tras-julia', nombre: 'Tras Julia', ...LUGARES['tras-julia'] as Lugar, choques: [[0, 0, 0.28]], esculpir: trasJulia },
 { id: 'paseante', nombre: 'La paseante', ...LUGARES['paseante'] as Lugar, choques: [[0, 0, 0.38]], esculpir: laPaseante },
 { id: 'pardo-bazan', nombre: 'Emilia Pardo Bazán', ...LUGARES['pardo-bazan'] as Lugar, choques: [[-0.85, -0.35, 0.75], [0, -0.35, 0.75], [0.85, -0.35, 0.75], [-0.85, 0.35, 0.75], [0, 0.35, 0.75], [0.85, 0.35, 0.75]], esculpir: pardoBazan },
 { id: 'clara-campoamor', nombre: 'Clara Campoamor', ...LUGARES['clara-campoamor'] as Lugar, choques: [[0, 0, 0.6]], esculpir: claraCampoamor },
 { id: 'clara-del-rey', nombre: 'Clara del Rey', ...LUGARES['clara-del-rey'] as Lugar, choques: [[0, 0, 0.48]], esculpir: claraDelRey },
 { id: 'dos-columnas', nombre: 'Dos columnas', ...LUGARES['dos-columnas'] as Lugar, choques: [[-0.45, 0, 0.3], [0.45, 0.1, 0.34]], esculpir: dosColumnas },
 { id: 'afligidos', nombre: 'Fuente de los Afligidos', ...LUGARES['afligidos'] as Lugar, choques: [[0, 0, 2.25]], esculpir: fuenteDeLosAfligidos, fuente: true },
];

/** Con lo que choca el cuerpo, en el mundo. */
export const obstaculosMonumentos = (lista: readonly Monumento[]): Obstaculo[] => lista.flatMap(({ p, rumbo, choques }) => {
 const s = Math.sin(rumbo), c = Math.cos(rumbo);
 return choques.map(([x, z, r]): Obstaculo => ({ p: [p[0] + x * c + z * s, p[1] - x * s + z * c], r }));
});
/** ¿Pisa p (algo de `bulto` metros) un monumento? Lo que OpenStreetMap ponga ahí (la propia fuente, como fuente de beber) sobra. */
export const pisaMonumento = (obstaculos: Obstaculo[], p: Punto, bulto = 0.3): boolean => obstaculos.some(o => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < o.r + bulto);

/** La forma de un monumento, mirando a +z y con el suelo en y = 0. `modelo`: un gemelo del muñeco, que se queda en la última postura. */
export function geometriaMonumento(m: Monumento, modelo: Muneco, cota: Cota = () => 0): THREE.BufferGeometry {
 const t = new Taller(modelo);
 m.esculpir(t, cota);
 return t.geometria();
}

/** Los de una escena: cada uno se esculpe en un trabajo de fondo, desde la vista aérea o, si aún falta, al pasar cerca. */
export class Monumentos {
 readonly raiz = new THREE.Group();
 private readonly material = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: dosTonos(), vertexColors: true });
 private readonly mallas = new Map<Monumento, THREE.Mesh>();
 private readonly lista: readonly Monumento[];
 private readonly terreno: Terreno;
 private modelo: Muneco | null = null;

 constructor(lista: readonly Monumento[], terreno: Terreno) {
  this.lista = lista;
  this.terreno = terreno;
  this.raiz.name = 'monumentos';
  this.raiz.visible = false;
 }

 private cerca(p: Punto, m: Monumento, mas = 0): boolean { return Math.hypot(m.p[0] - p[0], m.p[1] - p[1]) < AJUSTES.vida.vista + mas; }

 /** Esculpe uno de los que se verán desde p; desde el aire (null), cualquiera: así no hay tirones al andar. False si no falta ninguno. */
 trabajar(p: Punto | null, muneco: Muneco | null): boolean {
  if (!muneco) return false;
  const m = this.lista.find(x => !this.mallas.has(x) && (!p || this.cerca(p, x, AJUSTES.vida.paso)));
  if (!m) return false;
  this.modelo ??= muneco.gemelo(new THREE.MeshToonMaterial());
  const [x0, z0] = m.p, s = Math.sin(m.rumbo), c = Math.cos(m.rumbo), suelo = this.terreno.cota(x0, z0);
  const malla = new THREE.Mesh(geometriaMonumento(m, this.modelo, (x, z) => this.terreno.cota(x0 + x * c + z * s, z0 - x * s + z * c) - suelo), this.material);
  malla.name = m.id;
  malla.castShadow = malla.receiveShadow = true;
  malla.position.set(m.p[0], this.terreno.cota(...m.p), m.p[1]);
  malla.rotation.y = m.rumbo;
  malla.updateMatrix();
  malla.matrixAutoUpdate = false;
  this.mallas.set(m, malla);
  this.raiz.add(malla);
  return true;
 }

 /** ¿Está esculpido lo que se verá en p? */
 listaEn(p: Punto): boolean { return this.lista.every(m => this.mallas.has(m) || !this.cerca(p, m)); }

 /** La malla de un monumento, para pegar en ella; null si aún no está esculpido. */
 cuerpo(id: string): Cuerpo | null {
  for (const [m, malla] of this.mallas) if (m.id === id) {
   const g = malla.geometry;
   return { pos: g.getAttribute('position').array, indice: g.index!.array, p: m.p, y: malla.position.y, rumbo: m.rumbo };
  }
  return null;
 }

 /** La escultura en la que da el rayo, de las que se tienen a `metros` o menos de `desde`. */
 tocada(rayo: THREE.Raycaster, desde: Punto, metros: number): { de: string; punto: THREE.Vector3; distancia: number } | null {
  let mejor: { de: string; punto: THREE.Vector3; distancia: number } | null = null;
  if (!this.raiz.visible) return null;
  for (const [m, malla] of this.mallas) {
   if (Math.hypot(m.p[0] - desde[0], m.p[1] - desde[1]) > metros || !ESCULTURAS.some(e => e.de === m.id)) continue;
   const [x] = rayo.intersectObject(malla, false);
   if (x && (!mejor || x.distance < mejor.distancia)) mejor = { de: m.id, punto: x.point, distancia: x.distance };
  }
  return mejor;
 }

 /** Desde p, a pie de calle, los de alrededor; desde el aire (null), ninguno. */
 ver(p: Punto | null): void {
  this.raiz.visible = !!p;
  if (p) for (const [m, malla] of this.mallas) malla.visible = this.cerca(p, m);
 }

 destruir(): void {
  for (const m of this.mallas.values()) m.geometry.dispose();
  this.modelo?.dispose();
  this.material.dispose();
 }
}
