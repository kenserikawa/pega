// Las formas de la vida de la calle —árboles, bancos, papeleras, paradas, aparcabicis, fuentes, motos aparcadas, contenedores, buzones,
// kioscos, marquesinas, y los toldos, banderolas y mesas de los locales— unidas en una sola geometría, con el color en cada vértice: un material y un dibujo por pasada.
// Sin WebGL (sirve en Node).
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { BORDILLO } from '../../datos/lib/plano.ts';
import { type CocheAparcado, type DatosVida, type Local, ORIENTADOS, type Orientado, PUNTOS, type Talla, type TipoLocal, TOLDO, vidaVacia } from '../../datos/lib/vida.ts';
import { AJUSTES } from './ajustes.ts';
import { azar, hash } from './casas.ts';
import { claveTrozo } from './geometria.ts';
import type { Obstaculo } from './mundo.ts';
import { BLANCO, CALZADA, CANTO, SOMBRA, TINTA } from './paleta.ts';
import { uvPictograma, uvRayas } from './pictogramas.ts';
import type { Terreno } from './terreno.ts';
import { RUEDA, SILUETAS } from './turismo.ts';

/** Donde apunta en la textura todo lo que no lleva dibujo: el centro de su última celda, que es blanca. */
export const UV_BLANCO: [number, number] = (([u0, v0, u1, v1]) => [(u0 + u1) / 2, (v0 + v1) / 2] as [number, number])(uvPictograma(null));

/**
 * Los árboles, por talla. `tronco`: radio abajo y alto. `bultos` de la copa: a cuánto del tronco, cuánto por encima de él, y sus
 * radios a lo ancho y a lo alto. Cada árbol se gira y se escala entre ESCALA[0] y ESCALA[1] según su sitio, y aun el más ancho
 * cabe en el hueco hasta la fachada que pide su talla (REGLAS.pared y REGLAS.tallas de montarVida: 1, 2 y 3,5 m).
 * Sobre eso varía cada uno: su porte (PORTES), el alto y la inclinación del tronco, un bulto de más, las ramas y el tono (`vida.arboles` de ajustes.ts).
 */
const ARBOL: { tronco: [r: number, alto: number]; bultos: [fuera: number, sube: number, ancho: number, alto: number][] }[] = [
 { tronco: [0.1, 2.6], bultos: [[0, 0, 0.86, 1.2]] },
 { tronco: [0.13, 2.8], bultos: [[-0.35, 0, 1.25, 1.5], [0.4, 0.55, 1.1, 1.3]] },
 { tronco: [0.17, 3.4], bultos: [[-0.7, 0, 2.4, 2.5], [0.8, 1.1, 2, 2.2]] },
];
const ESCALA = [0.9, 1.1];
/** Los portes: [lo estrecha que es la copa, lo alta, lo que se separan sus bultos del tronco] respecto a la de su talla. Redondo, alto y estrecho (chopo), ancho y bajo (parasol), y recogido. */
const PORTES: [number, number, number][] = [[1, 1, 1], [0.7, 1.28, 0.45], [1, 0.72, 1], [0.84, 1.1, 0.7]];
/** Hasta dónde puede llegar la copa desde el tronco, por talla (lo que le dejan REGLAS.pared y REGLAS.tallas de montarVida), y lo que se ladea un bulto (rad). */
const SITIO = [1, 2, 3.5], LADEO = 0.2;
/** Cuánto del bulto queda por debajo del final del tronco, lo que el tronco y los postes se hunden (por las cuestas) y el alcorque. */
const SOLAPE = 0.2, HUNDIDO = 0.15, ALCORQUE = { radio: 0.6, sobre: 0.012 };
/** Los radios con los que choca el cuerpo. El banco y el aparcabicis, que son largos, van en varios círculos en fila. */
const CHOQUE = { tronco: 0.2, poste: 0.25, banco: { r: 0.35, en: [-0.6, 0, 0.6] }, bicis: { r: 0.3, en: [-0.5, 0.5] }, mesa: { r: 0.35, en: [-0.5, 0, 0.5] },
 contenedor: { r: 0.55, en: [-0.25, 0.25] }, kiosco: { r: 0.95, en: [-0.3, 0.3] }, moto: { r: 0.3, en: [0], fondos: [-0.6, 0, 0.6] },
 // De la marquesina, el panel del fondo y los dos postes: se puede entrar debajo.
 coche: { r: 0.92, en: [0], fondos: [-1.25, 0, 1.25] },
 panel: { r: 0.2, en: [-1.4, -1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05, 1.4], fondos: [-0.5] }, postes: { r: 0.1, en: [-1.5, 1.5], fondos: [0.5] } };
/**
 * El toldo de un local, sobre la acera de su vano: de `pared` (donde nace, bajo la imposta y un dedo `dentro` de la pared para que
 * no se vea luz) a `borde`, con un `faldon` que cuelga hasta 2,5 m: lo más alto que llega un póster (ARRIBA, en pared.ts) o una
 * pintada, para que desde la calle se vean enteros y la cámara pase por debajo. Los que llevan rayas (en la textura, no en la
 * geometría), y a qué altura se mide la acera: a los lados del vano, como hace la fachada con su escaparate (trazos.ts).
 */
const PANO = { pared: 3, borde: 2.68, faldon: 0.18, dentro: 0.06, lado: 1.1 };
const RAYADOS = new Set<TipoLocal>(['bar', 'cafe', 'restaurante']);
/** La banderola: una placa de canto a la pared, sobre el toldo (a la altura del primer piso), con el centro a `y` de alto y a `fuera` de la pared, colgada de un brazo. */
const BANDEROLA = { lado: 0.5, grosor: 0.04, y: 3.5, fuera: 0.45 };
/** La mesa de una terraza: el tablero y, a cada lado a lo largo de la pared, una silla. */
const MESA = { radio: 0.3, alto: 0.72, silla: 0.55, asiento: 0.44, respaldo: 0.85 };

type Plantilla = { pos: Float32Array; nor: Float32Array; vertices: number };
const plantillas = new Map<string, Plantilla>();
/** Geometría base sin índice, creada una vez. `radial`: con las normales desde el centro, para que el bulto se sombree como una bola. */
function plantilla(clave: string, crear: () => THREE.BufferGeometry, radial = false): Plantilla {
 let p = plantillas.get(clave);
 if (!p) {
  const g0 = crear(), g = g0.index ? g0.toNonIndexed() : g0;
  const pos = g.getAttribute('position').array as Float32Array, nor = (g.getAttribute('normal').array as Float32Array).slice();
  if (radial) for (let i = 0; i < pos.length; i += 3) { const l = Math.hypot(pos[i], pos[i + 1], pos[i + 2]); nor[i] = pos[i] / l; nor[i + 1] = pos[i + 1] / l; nor[i + 2] = pos[i + 2] / l; }
  p = { pos: pos.slice(), nor, vertices: pos.length / 3 };
  g0.dispose();
  g.dispose();
  plantillas.set(clave, p);
 }
 return p;
}
/** De radio 1 y de y = 0 a y = 1. El de cuatro caras, con ellas mirando a los ejes (un poste cuadrado de lado √2). */
const tubo = (caras: number, arriba = 1) => plantilla(`tubo:${caras}:${arriba}`, () => new THREE.CylinderGeometry(arriba, 1, 1, caras, 1, true, caras === 4 ? Math.PI / 4 : 0).translate(0, 0.5, 0));
const tapa = (caras: number) => plantilla(`tapa:${caras}`, () => new THREE.CircleGeometry(1, caras).rotateX(-Math.PI / 2));
const caja = () => plantilla('caja', () => new THREE.BoxGeometry(1, 1, 1));
/** Cuántos bultos distintos hay: cada uno, un icosaedro con los vértices metidos hacia dentro a su aire (nunca hacia fuera: no cabría). */
const BULTOS = 8;
const bulto = (cual: number) => plantilla(`bulto:${cual}`, () => {
 const g = new THREE.IcosahedronGeometry(1, 0), pos = g.getAttribute('position');
 // Sin índice, cada vértice del icosaedro está repetido en sus cinco caras: el mismo sitio, la misma suerte.
 for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...new THREE.Vector3().fromBufferAttribute(pos, i).multiplyScalar(0.78 + 0.22 * azar(hash(`${cual}:${[pos.getX(i), pos.getY(i), pos.getZ(i)].map(v => Math.round(v * 100))}`))()).toArray());
 return g;
}, true);

const color = (hex: string) => new THREE.Color(hex);
const C = { blanco: color(BLANCO), sombra: color(SOMBRA), calzada: color(CALZADA), tinta: color(TINTA), canto: color(CANTO) };

const _n = new THREE.Matrix3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _m = new THREE.Matrix4();
const RAIZ2 = Math.SQRT2;

/**
 * Lo que se va dibujando: las piezas de un mueble se ponen en sus medidas, sobre la base (sitio, suelo y giro) del mueble.
 * Escribe en arrays tipados que crecen al doble y hace las cuentas a mano: se rehace cada pocos metros andados, con el juego en marcha.
 */
class Obra {
 private pos = new Float32Array(3 * 1024);
 private nor = new Float32Array(3 * 1024);
 private col = new Float32Array(3 * 1024);
 private uv = new Float32Array(2 * 1024);
 private n = 0;
 private base = new THREE.Matrix4();

 private sitio(vertices: number): number {
  const hasta = (this.n + vertices) * 3;
  if (hasta > this.pos.length) {
   const crecer = (a: Float32Array) => { const b = new Float32Array(Math.max(hasta, a.length * 2)); b.set(a); return b; };
   this.pos = crecer(this.pos); this.nor = crecer(this.nor); this.col = crecer(this.col);
   const uv = new Float32Array(this.pos.length / 3 * 2);
   uv.set(this.uv);
   this.uv = uv;
  }
  const o = this.n * 3;
  // Mientras no se diga otra cosa, sin dibujo.
  for (let i = this.n * 2, fin = i + vertices * 2; i < fin; i += 2) { this.uv[i] = UV_BLANCO[0]; this.uv[i + 1] = UV_BLANCO[1]; }
  this.n += vertices;
  return o;
 }

 en(x: number, y: number, z: number, giro: number) {
  this.base.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, giro, 0)), _s.set(1, 1, 1));
 }

 /** Lo mismo para algo largo, inclinado como la cuesta: `medio`, de su centro a donde apoya, a lo ancho y a lo largo; `baja`, lo que queda por debajo de la acera. */
 enCuesta(x: number, z: number, giro: number, [a, l]: [number, number], t: Terreno, baja: number) {
  const s = Math.sin(giro), c = Math.cos(giro), alto = (i: number, f: number) => t.cota(x + c * i * a + s * f * l, z - s * i * a + c * f * l) - baja;
  const [di, dd, ti, td] = [alto(1, 1), alto(-1, 1), alto(1, -1), alto(-1, -1)];
  const frente = new THREE.Vector3(s, (di + dd - ti - td) / (4 * l), c).normalize(), lado = new THREE.Vector3(c, (di + ti - dd - td) / (4 * a), -s), arriba = frente.clone().cross(lado).normalize();
  this.base.makeBasis(lado.crossVectors(arriba, frente), arriba, frente).setPosition(x, (di + dd + ti + td) / 4, z);
 }

 /** Una plantilla escalada a (sx, sy, sz), girada (primero en y, luego en x y en z) y llevada a (x, y, z) de la base. */
 pieza(pl: Plantilla, c: THREE.Color, [x, y, z]: number[], [sx, sy, sz]: number[], ry = 0, rz = 0, rx = 0) {
  const m = _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'ZXY')), _s.set(sx, sy, sz)).premultiply(this.base).elements;
  const k = _n.getNormalMatrix(_m).elements, P = pl.pos, N = pl.nor;
  let o = this.sitio(pl.vertices); // antes de tomar los arrays: al crecer, cambian
  const { pos, nor, col } = this;
  for (let i = 0; i < P.length; i += 3, o += 3) {
   const px = P[i], py = P[i + 1], pz = P[i + 2], a = N[i], b = N[i + 1], d = N[i + 2];
   pos[o] = m[0] * px + m[4] * py + m[8] * pz + m[12];
   pos[o + 1] = m[1] * px + m[5] * py + m[9] * pz + m[13];
   pos[o + 2] = m[2] * px + m[6] * py + m[10] * pz + m[14];
   const nx = k[0] * a + k[3] * b + k[6] * d, ny = k[1] * a + k[4] * b + k[7] * d, nz = k[2] * a + k[5] * b + k[8] * d, l = 1 / Math.hypot(nx, ny, nz);
   nor[o] = nx * l; nor[o + 1] = ny * l; nor[o + 2] = nz * l;
   col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
  }
 }

 /** Un poste cuadrado de `lado` × `fondo`, de y0 a y1. */
 poste(c: THREE.Color, x: number, z: number, lado: number, y0: number, y1: number, fondo = lado) {
  this.pieza(tubo(4), c, [x, y0, z], [lado / RAIZ2, y1 - y0, fondo / RAIZ2]);
 }

 /** Un triángulo suelto, mirando hacia arriba, en coordenadas del mundo. */
 suelo(c: THREE.Color, ...puntos: number[][]) {
  let o = this.sitio(3);
  for (const p of puntos) {
   this.pos.set(p, o);
   this.nor[o + 1] = 1;
   this.col[o] = c.r; this.col[o + 1] = c.g; this.col[o + 2] = c.b;
   o += 3;
  }
 }

 /**
  * Una cara plana de cuatro esquinas, en las medidas de la base y en el orden en que se ven desde fuera (contra el reloj). Con
  * `uv`, el trozo de textura que lleva: (u0, v0) en la primera esquina, (u1, v0) en la segunda, (u1, v1) en la tercera.
  */
 cara(c: THREE.Color, a: number[], b: number[], d: number[], e: number[], uv?: number[]) {
  const m = this.base.elements, o = this.sitio(6), u = this.n * 2 - 12, w: number[][] = [];
  for (const [x, y, z] of [a, b, d, e]) w.push([m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]);
  const [p, q, , r] = w, ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2], bx = r[0] - p[0], by = r[1] - p[1], bz = r[2] - p[2];
  const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = 1 / Math.hypot(nx, ny, nz);
  [0, 1, 2, 0, 2, 3].forEach((k, i) => {
   this.pos.set(w[k], o + i * 3);
   this.nor[o + i * 3] = nx * l; this.nor[o + i * 3 + 1] = ny * l; this.nor[o + i * 3 + 2] = nz * l;
   this.col[o + i * 3] = c.r; this.col[o + i * 3 + 1] = c.g; this.col[o + i * 3 + 2] = c.b;
   if (uv) { this.uv[u + i * 2] = k === 1 || k === 2 ? uv[2] : uv[0]; this.uv[u + i * 2 + 1] = k >= 2 ? uv[3] : uv[1]; }
  });
 }

 /**
  * Un perfil convexo, [hacia delante, hacia arriba] y de delante atrás por encima, con `a` metros a cada lado: los dos costados y, de cada arista, su cara,
  * del color que diga `tapa` (la de abajo, que no se ve, no va).
  */
 perfil(c: THREE.Color, l: [number, number][], a: number, tapa: (i: number) => THREE.Color = () => c) {
  for (const x of [a, -a]) {
   const q = (x > 0 ? [...l].reverse() : l).map(([z, y]) => [x, y, z]);
   for (let i = 1; i + 1 < q.length; i += 2) this.cara(c, q[0], q[i], q[i + 1], q[Math.min(i + 2, q.length - 1)]);
  }
  for (let i = 0; i + 1 < l.length; i++) { const [z0, y0] = l[i], [z1, y1] = l[i + 1]; this.cara(tapa(i), [-a, y0, z0], [a, y0, z0], [a, y1, z1], [-a, y1, z1]); }
 }

 geometria(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = this.n, uv = this.uv.slice(0, n * 2);
  g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, n * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
 }
}

const suerte = (p: Punto) => azar(hash(`${p[0]},${p[1]}`));

/**
 * Un árbol. Todo sale de su sitio (la misma suerte siempre): la escala, el porte, lo que mide el tronco y lo que se inclina, cuántos
 * bultos tiene la copa y de qué tono es, y si se le ven ramas. De lejos (`detalle` false) lleva la misma copa, sin alcorque ni ramas.
 */
function arbol(o: Obra, [x, z]: Punto, talla: Talla, t: Terreno, detalle: boolean) {
 const rnd = suerte([x, z]), k = ESCALA[0] + (ESCALA[1] - ESCALA[0]) * rnd(), { tronco: [r, alto0], bultos } = ARBOL[talla], h = t.cota(x, z), V = AJUSTES.vida.arboles;
 // El alcorque: un hexágono de tierra a ras de la acera, que sigue la cuesta.
 const borde = !detalle ? [] : [0, 1, 2, 3, 4, 5].map(i => { const a = (i * Math.PI) / 3, bx = x + Math.cos(a) * ALCORQUE.radio, bz = z + Math.sin(a) * ALCORQUE.radio; return [bx, t.cota(bx, bz) + ALCORQUE.sobre, bz]; });
 if (detalle) for (const [a, b, c] of [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 5, 4]]) o.suelo(C.calzada, borde[a], borde[b], borde[c]);
 o.en(x, h, z, rnd() * 2 * Math.PI);
 // El porte: cómo de estrecha y de alta es la copa, y cuánto se separan sus bultos del tronco.
 const [estrecha, alta, separa] = PORTES[Math.floor(rnd() * PORTES.length)];
 const alto = alto0 * (V.tronco[0] + (V.tronco[1] - V.tronco[0]) * rnd()), inclina = (rnd() * 2 - 1) * V.inclina, largo = alto * k + HUNDIDO;
 // La punta del tronco, que se va hacia −x al inclinarse: de ahí cuelga la copa.
 const px = -Math.sin(inclina) * largo, py = Math.cos(inclina) * largo - HUNDIDO;
 const tono = rnd(), c = tono < V.tonos[0] ? C.sombra : tono < V.tonos[0] + V.tonos[1] ? C.calzada : C.canto;
 // Los bultos de su talla y, a veces, uno más pequeño que asoma por otro lado.
 const copa: [number, number, number, number, number][] = bultos.map(([fuera, sube, ancho, altoBulto]) => [fuera * separa, 0, sube, ancho * estrecha, altoBulto * alta]);
 if (rnd() < V.otroBulto[talla]) { const [, , ancho, altoBulto] = bultos[0], g = rnd() * 2 * Math.PI, d = ancho * 0.75; copa.push([Math.cos(g) * d, Math.sin(g) * d, altoBulto * (0.2 + 0.5 * rnd()), ancho * 0.6, altoBulto * 0.6]); }
 // Nada pasa del hueco hasta la fachada que pide su talla: si se saldría, se encoge a lo ancho.
 let llega = 0;
 for (const [fx, fz, , ancho, altoBulto] of copa) llega = Math.max(llega, Math.hypot(px + fx * k, fz * k) + Math.hypot(ancho * k, altoBulto * k * LADEO));
 const cabe = Math.min(1, (SITIO[talla] - 0.02) / llega);
 o.pieza(tubo(detalle ? 5 : 3, 0.7), C.blanco, [0, -HUNDIDO, 0], [r * k, largo, r * k], 0, inclina * cabe);
 const tx = px * cabe;
 // Las ramas: dos varas que salen de lo alto del tronco hacia la copa, a la vista por debajo de ella.
 // La suerte de las ramas se gasta también de lejos: así la copa, que va después, sale igual.
 const conRamas = rnd() < V.ramas, s = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];
 if (detalle && conRamas) for (const i of [0, 4]) {
  // Acaban dentro del primer bulto: a lo ancho no pasan de dos tercios de su radio.
  const sale = 0.62 + 0.14 * s[i], sx = (i ? 1 : -1) * (0.35 + 0.3 * s[i + 1]) * copa[0][3] * k * cabe, sy = (alto * (1 - sale) + copa[0][4] * 0.45) * k, g = (s[i + 2] - 0.5) * 1.2, abre = Math.atan2(sx, sy);
  o.pieza(tubo(3, 0.5), C.blanco, [tx * sale, py * sale, 0], [r * k * 0.45, Math.hypot(sx, sy), r * k * 0.45], s[i + 3] * Math.PI, inclina * cabe - abre * Math.cos(g), abre * Math.sin(g));
 }
 for (const [fx, fz, sube, ancho, altoBulto] of copa) {
  // Cada bulto, algo más estrecho o más bajo que el de su porte (nunca más ancho: no cabría) y girado a su aire.
  const a = ancho * k * cabe * (0.92 + 0.08 * rnd()), b = altoBulto * k * (0.88 + 0.12 * rnd());
  o.pieza(bulto(Math.floor(rnd() * BULTOS)), c, [tx + fx * k * cabe, py + (sube + altoBulto * (1 - SOLAPE)) * k, fz * k * cabe], [a, b, a], rnd() * 2 * Math.PI, (rnd() - 0.5) * 2 * LADEO);
 }
}

/** Un banco de 1,8 m: asiento y respaldo de tablas blancas sobre dos patas de hierro. Quien se sienta mira hacia su rumbo. */
function banco(o: Obra, b: Orientado, t: Terreno) {
 o.en(b.p[0], t.cota(b.p[0], b.p[1]), b.p[1], b.rumbo);
 o.pieza(caja(), C.blanco, [0, 0.45, 0.02], [1.8, 0.06, 0.42]);
 o.pieza(caja(), C.blanco, [0, 0.72, -0.2], [1.8, 0.34, 0.05]);
 for (const x of [-0.7, 0.7]) o.poste(C.tinta, x, 0, 0.06, -HUNDIDO, 0.42, 0.36);
}

/** Una papelera: el cubo sobre su pie, con la boca oscura. */
function papelera(o: Obra, [x, z]: Punto, t: Terreno) {
 o.en(x, t.cota(x, z), z, suerte([x, z])() * Math.PI);
 o.poste(C.tinta, 0, 0, 0.07, -HUNDIDO, 0.4);
 o.pieza(tubo(6), C.blanco, [0, 0.38, 0], [0.19, 0.62, 0.19]);
 o.pieza(tapa(6), C.tinta, [0, 1, 0], [0.19, 1, 0.19]);
}

/** Una parada de autobús: el poste con su bandera. */
function parada(o: Obra, [x, z]: Punto, t: Terreno) {
 o.en(x, t.cota(x, z), z, suerte([x, z])() * Math.PI);
 o.poste(C.blanco, 0, 0, 0.07, -HUNDIDO, 2.6);
 o.pieza(caja(), C.canto, [0.25, 2.3, 0], [0.42, 0.5, 0.04]);
}

/** Un aparcabicis: tres arcos en fila, de cara a su rumbo. */
function aparcabicis(o: Obra, b: Orientado, t: Terreno) {
 o.en(b.p[0], t.cota(b.p[0], b.p[1]), b.p[1], b.rumbo);
 for (const x of [-0.75, 0, 0.75]) {
  for (const z of [-0.3, 0.3]) o.pieza(tubo(3), C.tinta, [x, -HUNDIDO, z], [0.03, 0.8 + HUNDIDO, 0.03]);
  o.pieza(tubo(3), C.tinta, [x, 0.8, -0.3], [0.03, 0.6, 0.03], 0, 0, Math.PI / 2);
 }
}

/** Una fuente de beber: la columna sobre su pila. */
function fuente(o: Obra, [x, z]: Punto, t: Terreno) {
 o.en(x, t.cota(x, z), z, suerte([x, z])() * Math.PI);
 o.pieza(caja(), C.blanco, [0, 0.07 - HUNDIDO / 2, 0], [0.46, 0.14 + HUNDIDO, 0.46]);
 o.pieza(tubo(6), C.blanco, [0, 0.1, 0], [0.15, 0.9, 0.15]);
 o.pieza(tapa(6), C.tinta, [0, 1, 0], [0.15, 1, 0.15]);
}

/** El toldo y la banderola de un local, sobre la acera de su vano. Mira hacia fuera de la pared: su rumbo. */
function local(o: Obra, l: Local, t: Terreno) {
 const [x, z] = l.p, ux = Math.cos(l.rumbo) * PANO.lado, uz = -Math.sin(l.rumbo) * PANO.lado;
 o.en(x, Math.max(t.cota(x - ux, z - uz), t.cota(x + ux, z + uz)), z, l.rumbo);
 // El paño y el faldón, por arriba y por abajo (cada cara se ve solo de frente). Las rayas, a lo ancho, iguales por las dos caras.
 const w = l.ancho / 2, f = TOLDO.vuelo, rayas = RAYADOS.has(l.tipo) ? uvRayas(l.ancho) : undefined, c = rayas ? C.blanco : C.sombra;
 const vuelta = rayas && [rayas[2], rayas[1], rayas[0], rayas[3]], bajo = PANO.borde - PANO.faldon;
 const A = [-w, PANO.pared, -PANO.dentro], B = [w, PANO.pared, -PANO.dentro], D = [-w, PANO.borde, f], E = [w, PANO.borde, f], F = [-w, bajo, f], G = [w, bajo, f];
 o.cara(c, D, E, B, A, rayas);
 o.cara(c, E, D, A, B, vuelta);
 o.cara(c, F, G, E, D, rayas);
 o.cara(c, G, F, D, E, vuelta);
 // La banderola: el dibujo por las dos caras y el canto de tinta; el brazo que la sujeta sale de la pared.
 const g = BANDEROLA.grosor / 2, y0 = BANDEROLA.y - BANDEROLA.lado / 2, y1 = BANDEROLA.y + BANDEROLA.lado / 2, z0 = BANDEROLA.fuera - BANDEROLA.lado / 2, z1 = BANDEROLA.fuera + BANDEROLA.lado / 2;
 const dibujo = uvPictograma(l.tipo);
 o.cara(C.blanco, [g, y0, z1], [g, y0, z0], [g, y1, z0], [g, y1, z1], dibujo);
 o.cara(C.blanco, [-g, y0, z0], [-g, y0, z1], [-g, y1, z1], [-g, y1, z0], dibujo);
 o.cara(C.tinta, [-g, y1, z1], [g, y1, z1], [g, y1, z0], [-g, y1, z0]);
 o.cara(C.tinta, [-g, y0, z0], [g, y0, z0], [g, y0, z1], [-g, y0, z1]);
 o.cara(C.tinta, [-g, y0, z1], [g, y0, z1], [g, y1, z1], [-g, y1, z1]);
 o.cara(C.tinta, [g, y0, z0], [-g, y0, z0], [-g, y1, z0], [g, y1, z0]);
 o.pieza(tubo(3), C.tinta, [0, y1 - 0.08, -PANO.dentro], [0.02, z0 + PANO.dentro + 0.03, 0.02], 0, 0, Math.PI / 2);
}

/** Una mesa de terraza con sus dos sillas, una a cada lado a lo largo de la pared (su rumbo es el del local: hacia la calle). */
function mesa(o: Obra, m: Orientado, t: Terreno) {
 o.en(m.p[0], t.cota(m.p[0], m.p[1]), m.p[1], m.rumbo);
 o.pieza(tubo(3), C.tinta, [0, -HUNDIDO, 0], [0.035, MESA.alto - 0.03 + HUNDIDO, 0.035]);
 o.pieza(tubo(6), C.blanco, [0, MESA.alto - 0.03, 0], [MESA.radio, 0.03, MESA.radio]);
 o.pieza(tapa(6), C.blanco, [0, MESA.alto, 0], [MESA.radio, 1, MESA.radio]);
 for (const lado of [-1, 1]) {
  // El asiento; el respaldo, que baja hasta el suelo y hace de patas de atrás; y las de delante, hacia la mesa.
  const x = lado * MESA.silla;
  o.pieza(caja(), C.blanco, [x, MESA.asiento, 0], [0.36, 0.03, 0.36]);
  o.pieza(caja(), C.blanco, [x + lado * 0.18, (MESA.respaldo - HUNDIDO) / 2, 0], [0.03, MESA.respaldo + HUNDIDO, 0.34]);
  o.pieza(caja(), C.blanco, [x - lado * 0.16, (MESA.asiento - HUNDIDO) / 2, 0], [0.03, MESA.asiento + HUNDIDO, 0.34]);
 }
}

/** Una moto aparcada, de cara a su rumbo: dos ruedas con su tapacubos (todo en tinta se fundiría en una mancha), el motor, el depósito (de uno de tres tonos), el sillín y el manillar. */
function moto(o: Obra, m: Orientado, t: Terreno) {
 o.en(m.p[0], t.cota(m.p[0], m.p[1]), m.p[1], m.rumbo);
 const c = [C.blanco, C.canto, C.sombra][Math.floor(suerte(m.p)() * 3)], R = 0.32, G = 0.06;
 for (const z of [-0.66, 0.66]) {
  o.pieza(tubo(8), C.tinta, [G, R, z], [R, 2 * G, R], 0, Math.PI / 2);
  for (const l of [-1, 1]) {
   o.pieza(tapa(8), C.tinta, [l * G, R, z], [R, 1, R], 0, (-l * Math.PI) / 2);
   o.pieza(tapa(6), C.sombra, [l * (G + 0.01), R, z], [0.2, 1, 0.2], 0, (-l * Math.PI) / 2);
  }
 }
 o.pieza(caja(), C.calzada, [0, 0.46, 0], [0.24, 0.34, 0.6]);
 o.pieza(caja(), c, [0, 0.75, 0.16], [0.28, 0.26, 0.5]);
 o.pieza(caja(), C.tinta, [0, 0.77, -0.38], [0.26, 0.1, 0.62]);
 o.pieza(caja(), c, [0, 0.69, 0.66], [0.16, 0.05, 0.42]);
 o.pieza(tubo(3), C.tinta, [0, R, 0.68], [0.04, 0.76, 0.04], 0, 0, -0.24);
 o.pieza(caja(), C.tinta, [0, 1.05, 0.48], [0.64, 0.04, 0.04]);
}

/** Un coche aparcado: las siluetas del tráfico, con las lunas en tinta, sin luces y sin nadie. De lejos, sin ruedas ni ventanillas. */
function cocheAparcado(o: Obra, m: CocheAparcado, t: Terreno, detalle: boolean) {
 const rnd = suerte(m.p), furgoneta = rnd() < 0.2, s = SILUETAS[furgoneta ? 1 : 0], c = [C.blanco, C.sombra, C.calzada, C.canto][Math.floor(rnd() * 4)];
 o.enCuesta(m.p[0], m.p[1], m.rumbo, [RUEDA.x, RUEDA.z], t, m.hondo ? BORDILLO : 0);
 o.perfil(c, s.carroceria, 0.9);
 // El parabrisas y la luneta, en tinta; la furgoneta va cerrada por detrás.
 o.perfil(c, s.cabina, s.ancho, i => (i === 0 || (i === 2 && !furgoneta) ? C.tinta : c));
 if (!detalle) return;
 for (const l of s.lunas) for (const x of [1, -1]) { const q = (x > 0 ? [...l].reverse() : l).map(([z, y]) => [x * (s.ancho + 0.01), y, z]); o.cara(C.tinta, q[0], q[1], q[2], q[3]); }
 for (const x of [1, -1]) for (const z of [RUEDA.z, -RUEDA.z]) {
  o.pieza(tubo(8), C.tinta, [x > 0 ? 0.92 : -0.72, RUEDA.radio, z], [RUEDA.radio, 0.2, RUEDA.radio], 0, Math.PI / 2);
  o.pieza(tapa(8), C.tinta, [x * 0.92, RUEDA.radio, z], [RUEDA.radio, 1, RUEDA.radio], 0, (-x * Math.PI) / 2);
  o.pieza(tapa(6), C.canto, [x * 0.93, RUEDA.radio, z], [0.19, 1, 0.19], 0, (-x * Math.PI) / 2);
 }
 // Los faros y los pilotos, apagados.
 for (const x of [-0.68, 0.68]) {
  o.cara(C.canto, [x - 0.16, 0.36, 2.16], [x + 0.16, 0.36, 2.16], [x + 0.16, 0.49, 2.16], [x - 0.16, 0.49, 2.16]);
  o.cara(C.tinta, [x + 0.15, 0.48, -2.16], [x - 0.15, 0.48, -2.16], [x - 0.15, 0.62, -2.16], [x + 0.15, 0.62, -2.16]);
 }
}

/** Un contenedor de reciclaje: la cuba, la tapa y la boca, hacia la calle. */
function contenedor(o: Obra, m: Orientado, t: Terreno, detalle: boolean) {
 o.en(m.p[0], t.cota(m.p[0], m.p[1]), m.p[1], m.rumbo);
 o.pieza(caja(), C.sombra, [0, (1.3 - HUNDIDO) / 2, 0], [1.46, 1.3 + HUNDIDO, 1.06]);
 if (!detalle) return;
 o.pieza(caja(), C.canto, [0, 1.36, 0], [1.5, 0.14, 1.1]);
 o.cara(C.tinta, [-0.4, 0.95, 0.54], [0.4, 0.95, 0.54], [0.4, 1.13, 0.54], [-0.4, 1.13, 0.54]);
}

/** Un buzón de correos. En el azul del canto: el amarillo es de lo que informa del juego. */
function buzon(o: Obra, m: Orientado, t: Terreno) {
 o.en(m.p[0], t.cota(m.p[0], m.p[1]), m.p[1], m.rumbo);
 o.pieza(tubo(8), C.canto, [0, -HUNDIDO, 0], [0.24, 1.15 + HUNDIDO, 0.24]);
 o.pieza(tubo(8, 0.7), C.blanco, [0, 1.15, 0], [0.27, 0.16, 0.27]);
 o.pieza(tapa(8), C.blanco, [0, 1.31, 0], [0.189, 1, 0.189]);
 o.cara(C.tinta, [-0.13, 0.94, 0.245], [0.13, 0.94, 0.245], [0.13, 1, 0.245], [-0.13, 1, 0.245]);
}

/** Un kiosco cerrado: la caseta, el tejado, que sobresale, y la persiana echada, hacia la calle. */
function kiosco(o: Obra, m: Orientado, t: Terreno, detalle: boolean) {
 o.en(m.p[0], t.cota(m.p[0], m.p[1]), m.p[1], m.rumbo);
 o.pieza(caja(), C.blanco, [0, (2.35 - HUNDIDO) / 2, 0], [2.3, 2.35 + HUNDIDO, 1.8]);
 o.pieza(caja(), C.canto, [0, 2.44, 0], [2.6, 0.18, 2.1]);
 if (!detalle) return;
 o.cara(C.sombra, [-0.95, 0.85, 0.91], [0.95, 0.85, 0.91], [0.95, 2.1, 0.91], [-0.95, 2.1, 0.91]);
 for (const y of [0.85, 1.25, 1.65, 2.05]) o.cara(C.tinta, [-0.95, y, 0.92], [0.95, y, 0.92], [0.95, y + 0.04, 0.92], [-0.95, y + 0.04, 0.92]);
}

/** La marquesina de una parada, abierta hacia la calle: el panel del fondo, el techo, dos postes y el banco. */
function marquesina(o: Obra, m: Orientado, t: Terreno, detalle: boolean) {
 o.en(m.p[0], t.cota(m.p[0], m.p[1]), m.p[1], m.rumbo);
 o.pieza(caja(), C.sombra, [0, 1.25, -0.5], [3, 2.3, 0.05]);
 o.pieza(caja(), C.canto, [0, 2.45, 0], [3.2, 0.1, 1.2]);
 if (!detalle) return;
 for (const x of [-1.5, 1.5]) for (const z of [-0.5, 0.5]) o.poste(C.tinta, x, z, 0.07, -HUNDIDO, 2.4);
 o.pieza(caja(), C.blanco, [0, 0.45, -0.28], [1.8, 0.06, 0.38]);
}

/**
 * Todo lo de `d`, en una geometría sin índice con posición, normal, color y UV (casi todas a UV_BLANCO: solo llevan dibujo las
 * banderolas y los toldos a rayas). Sin `detalle` (lo que queda lejos): los árboles, con la misma copa, el tronco de tres
 * caras y sin alcorque, y el bulto de lo más grande (coches, contenedores, kioscos y marquesinas), para que no aparezca de golpe.
 */
export function geometriaVida(d: DatosVida, t: Terreno, detalle = true): THREE.BufferGeometry {
 const o = new Obra();
 d.arboles.forEach((p, i) => arbol(o, p, d.tallas[i], t, detalle));
 for (const m of d.coches) cocheAparcado(o, m, t, detalle);
 for (const m of d.contenedores) contenedor(o, m, t, detalle);
 for (const m of d.kioscos) kiosco(o, m, t, detalle);
 for (const m of d.marquesinas) marquesina(o, m, t, detalle);
 if (!detalle) return o.geometria();
 for (const b of d.bancos) banco(o, b, t);
 for (const p of d.papeleras) papelera(o, p, t);
 for (const p of d.buses) parada(o, p, t);
 for (const b of d.bicis) aparcabicis(o, b, t);
 for (const p of d.fuentes) fuente(o, p, t);
 for (const l of d.locales) local(o, l, t);
 for (const m of d.mesas) mesa(o, m, t);
 for (const m of d.motos) moto(o, m, t);
 for (const m of d.buzones) buzon(o, m, t);
 return o.geometria();
}

/** Aquello con lo que choca el cuerpo, en el orden de las listas: troncos, bancos, papeleras, paradas, aparcabicis, fuentes, mesas y muebles grandes. */
export function obstaculosVida(d: DatosVida): Obstaculo[] {
 // Lo largo va a lo ancho de hacia donde mira: en fila sobre su eje x, que con rumbo r es (cos r, −sin r). `fondos`: a cuánto hacia delante, (sin r, cos r).
 const fila = (o: Orientado, { r, en, fondos = [0] }: { r: number; en: number[]; fondos?: number[] }) =>
  fondos.flatMap(z => en.map((x): Obstaculo => ({ p: [o.p[0] + x * Math.cos(o.rumbo) + z * Math.sin(o.rumbo), o.p[1] - x * Math.sin(o.rumbo) + z * Math.cos(o.rumbo) || 0], r })));
 const uno = (r: number) => (p: Punto): Obstaculo => ({ p, r });
 return [...d.arboles.map(uno(CHOQUE.tronco)), ...d.bancos.flatMap(b => fila(b, CHOQUE.banco)), ...d.papeleras.map(uno(CHOQUE.poste)),
  ...d.buses.map(uno(CHOQUE.poste)), ...d.bicis.flatMap(b => fila(b, CHOQUE.bicis)), ...d.fuentes.map(uno(CHOQUE.poste)), ...d.mesas.flatMap(m => fila(m, CHOQUE.mesa)),
  ...d.motos.flatMap(m => fila(m, CHOQUE.moto)), ...d.contenedores.flatMap(m => fila(m, CHOQUE.contenedor)), ...d.buzones.map(m => uno(CHOQUE.poste)(m.p)),
  ...d.kioscos.flatMap(m => fila(m, CHOQUE.kiosco)), ...d.marquesinas.flatMap(m => [...fila(m, CHOQUE.panel), ...fila(m, CHOQUE.postes)]), ...d.coches.flatMap(m => fila(m, CHOQUE.coche))];
}

export type TrozoVida = { caja: [Punto, Punto]; datos: DatosVida };
/** Reparte la vida en trozos de `lado` metros. La caja de cada uno es la de lo que tiene, no la del trozo entero: así se ve solo cuando toca. */
export function trocearVida(d: DatosVida, lado: number): TrozoVida[] {
 const trozos = new Map<string, TrozoVida>();
 const de = (p: Punto) => {
  const k = claveTrozo(p, lado);
  let t = trozos.get(k);
  if (!t) trozos.set(k, t = { caja: [[...p], [...p]], datos: vidaVacia() });
  t.caja = [[Math.min(t.caja[0][0], p[0]), Math.min(t.caja[0][1], p[1])], [Math.max(t.caja[1][0], p[0]), Math.max(t.caja[1][1], p[1])]];
  return t.datos;
 };
 d.arboles.forEach((p, i) => { const t = de(p); t.arboles.push(p); t.tallas.push(d.tallas[i]); });
 for (const k of ORIENTADOS) for (const o of d[k]) de(o.p)[k].push(o);
 for (const k of PUNTOS) for (const p of d[k]) de(p)[k].push(p);
 for (const l of d.locales) de(l.p).locales.push(l);
 for (const c of d.coches) de(c.p).coches.push(c);
 return [...trozos.values()];
}

/** Lo de `d` cuyo sitio cumple `vale`. */
export function filtrarVida(d: DatosVida, vale: (p: Punto) => boolean): DatosVida {
 const v = vidaVacia();
 d.arboles.forEach((p, i) => { if (vale(p)) { v.arboles.push(p); v.tallas.push(d.tallas[i]); } });
 for (const k of ORIENTADOS) v[k] = d[k].filter(o => vale(o.p));
 for (const k of PUNTOS) v[k] = d[k].filter(vale);
 v.locales = d.locales.filter(l => vale(l.p));
 v.coches = d.coches.filter(c => vale(c.p));
 return v;
}

/** Varias vidas en una, en su orden. */
export function unirVida(partes: DatosVida[]): DatosVida {
 const v = vidaVacia();
 for (const d of partes) {
  v.arboles.push(...d.arboles); v.tallas.push(...d.tallas); v.locales.push(...d.locales); v.coches.push(...d.coches);
  for (const k of ORIENTADOS) v[k].push(...d[k]);
  for (const k of PUNTOS) v[k].push(...d[k]);
 }
 return v;
}
