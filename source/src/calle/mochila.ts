// Las latas de la mochila del muñeco: las que lleva, tumbadas y en montón dentro. No se ven más que cuando cambia cuántas hay o cuando va a
// caerse una: entonces la parte de atrás se transparenta un momento. Son varillas gordas con física propia (posiciones y contactos, sin
// motor): pesan, chocan entre ellas y con las paredes, y notan los tirones del cuerpo. Cerrada no se calculan.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { GRAVEDAD } from './fisica.ts';
import { unirColor } from './figuras.ts';
import type { Lata } from './lata.ts';
import type { Muneco } from './muneco.ts';
import { BLANCO, CANTO, CIELO, CRISTAL, TINTA } from './paleta.ts';
import { golpeDe } from './sonido.ts';

const { mochila: M, latas: { caben: CABEN } } = AJUSTES;
export const RADIO_LATA = 0.033;
/** Del culo al tapón (m): el bote de la lata de la mano (0,17), su hombro y su tapón. */
export const ALTO_LATA = 0.222;
/** De un extremo a otro de su eje: lo que mide sin las puntas redondas con las que choca. */
export const LARGO = ALTO_LATA - 2 * RADIO_LATA;

// ---------- cómo se mueven (sin escena) ----------

type P3 = [number, number, number];
/** Una lata: los extremos de su eje, `a` (el culo) y `b` (el tapón), y sus velocidades. En m, desde el centro del fondo: hacia delante, hacia arriba y a la derecha. */
export type LataPuesta = { a: P3; b: P3; va: P3; vb: P3 };
export type Latas = {
 latas: LataPuesta[];
 /** Cuánto suena el golpe de este paso al asentarse o al caer, de 0 (nada) a 1. */
 golpe: number;
 /** Lo que le queda (s) a la solapa levantada. */
 tapa: number;
 /** Las sacudidas que lleva yendo hasta arriba, y si con esta se sale una. */
 colmo: number; salta: boolean;
 /** Del paso anterior: la velocidad (x, z), la de subida, si iba por el aire y a cuánto corría (0, si no). */
 v: Punto; vy: number; aire: boolean; corria: number;
 /** Lo que falta (s) para que entre la siguiente. */
 falta: number;
};
/** Lo que hace el cuerpo: su velocidad (`v`, `vy`) y hacia dónde mira; `velocidad`, a la que anda; si pisa en este paso; `cuantas` lleva; si acaba de coger una que no cabe (`sobra`), y `quieto`, con «reducir movimiento». */
export type Meneo = { v: Punto; vy: number; rumbo: number; velocidad: number; aire: boolean; pisada: boolean; cuantas: number; sobra: boolean; quieto: boolean };

const R = RADIO_LATA, [ANCHO, ALTO, LADO] = M.caja, MX = ANCHO / 2 - R, MZ = LADO / 2 - R, PISO = Math.sqrt((2 * R) ** 2 - (2 * MX) ** 2);
const tope = (x: number, t: number) => Math.max(-t, Math.min(t, x));

/** `n` encajadas: una contra la espalda y otra contra la pared de atrás, y una del derecho y otra del revés. */
export const asentadas = (n: number): Latas => ({
 latas: Array.from({ length: n }, (_, i): LataPuesta => { const s = i % 2 ? 1 : -1, x = n > 1 ? s * MX : 0, y = R + i * PISO; return { a: [x, y, (s * LARGO) / 2], b: [x, y, (-s * LARGO) / 2], va: [0, 0, 0], vb: [0, 0, 0] }; }),
 golpe: 0, tapa: 0, colmo: 0, salta: false, v: [0, 0], vy: 0, aire: false, corria: 0, falta: M.entra,
});

// Lo más cerca que están el punto `s` del eje de una y el punto `t` del de la otra: la distancia y, en `n`, hacia dónde.
const n: P3 = [0, 0, 0];
function entre(l: LataPuesta, o: LataPuesta, s: number, t: number): number {
 for (let k = 0; k < 3; k++) n[k] = l.a[k] + (l.b[k] - l.a[k]) * s - o.a[k] - (o.b[k] - o.a[k]) * t;
 return Math.hypot(n[0], n[1], n[2]);
}
const en01 = (x: number) => Math.max(0, Math.min(1, x));
/** El punto del eje de `o` más cerca de `p`, de 0 (el culo) a 1 (el tapón). */
function pie(p: P3, o: LataPuesta): number {
 let e = 0, f = 0;
 for (let k = 0; k < 3; k++) { const d = o.b[k] - o.a[k]; e += (p[k] - o.a[k]) * d; f += d * d; }
 return en01(e / f);
}
/** Llama a `f` con cada contacto posible entre dos: las cuatro puntas contra el otro eje (paralelas se apoyan en dos) y, si se cruzan, el cruce. */
function contactos(l: LataPuesta, o: LataPuesta, f: (s: number, t: number) => void): void {
 f(0, pie(l.a, o)); f(1, pie(l.b, o)); f(pie(o.a, l), 0); f(pie(o.b, l), 1);
 let a = 0, b = 0, c = 0, d = 0, e = 0;
 for (let k = 0; k < 3; k++) { const u = l.b[k] - l.a[k], v = o.b[k] - o.a[k], w = l.a[k] - o.a[k]; a += u * u; b += u * v; c += v * v; d += u * w; e += v * w; }
 const det = a * c - b * b;
 if (det < 1e-3 * a * c) return;
 const s = (b * e - c * d) / det, t = (a * e - b * d) / det;
 if (s > 0 && s < 1 && t > 0 && t < 1) f(s, t);
}
/** Lo que hay entre los ejes de dos latas: tocándose, dos radios. */
export function separa(l: LataPuesta, o: LataPuesta): number { let d = Infinity; contactos(l, o, (s, t) => { d = Math.min(d, entre(l, o, s, t)); }); return d; }

/** Aparta dos que se meten una en otra, a partes iguales. */
function apartar(l: LataPuesta, o: LataPuesta): void {
 contactos(l, o, (s, t) => {
  const d = entre(l, o, s, t);
  if (d >= 2 * R) return;
  if (d < 1e-6) { n[0] = 0; n[1] = 1; n[2] = 0; } else for (let k = 0; k < 3; k++) n[k] /= d;
  // Una al lado de la otra no caben entre las paredes: una tiene que subirse.
  if (Math.abs(n[0]) > 0.95) { n[1] = 0.35 * (n[1] < 0 ? -1 : 1); const x = Math.hypot(n[0], n[1], n[2]); for (let k = 0; k < 3; k++) n[k] /= x; }
  const q = (2 * R - d) / ((1 - s) ** 2 + s * s + (1 - t) ** 2 + t * t);
  for (let k = 0; k < 3; k++) { l.a[k] += n[k] * q * (1 - s); l.b[k] += n[k] * q * s; o.a[k] -= n[k] * q * (1 - t); o.b[k] -= n[k] * q * t; }
 });
}
/** Lo que se devuelven al chocar: `v0`, a lo que se acercaban antes de apartarlas. */
function rebotar(l: LataPuesta, o: LataPuesta, v0: P3[]): void {
 let s = -1, t = 0, d = Infinity;
 contactos(l, o, (x, y) => { const q = entre(l, o, x, y); if (q < d) { d = q; s = x; t = y; } });
 if (s < 0 || d > 2 * R + 1e-4 || d < 1e-6) return;
 entre(l, o, s, t);
 let antes = 0, ahora = 0;
 for (let k = 0; k < 3; k++) {
  n[k] /= d;
  antes += n[k] * (v0[0][k] * (1 - s) + v0[1][k] * s - v0[2][k] * (1 - t) - v0[3][k] * t);
  ahora += n[k] * (l.va[k] * (1 - s) + l.vb[k] * s - o.va[k] * (1 - t) - o.vb[k] * t);
 }
 const falta = -M.rebote * antes - ahora;
 if (antes > -SUAVE || falta <= 0) return;
 const q = falta / ((1 - s) ** 2 + s * s + (1 - t) ** 2 + t * t);
 for (let k = 0; k < 3; k++) { l.va[k] += n[k] * q * (1 - s); l.vb[k] += n[k] * q * s; o.va[k] -= n[k] * q * (1 - t); o.vb[k] -= n[k] * q * t; }
}

const OLVIDA = 10; // m/s que se olvidan cada segundo de haber corrido: quien sigue andando un rato ya no «para de correr»
const TIRON = 8; // m/s de cambio como mucho en un fotograma (un choque, reaparecer)
const PASO = 1 / 240, VUELTAS = 6, SUAVE = 0.15, DUERME = 0.02, CORRE = 3; // s de cada paso; veces que se reparten los contactos; m/s por debajo de los que no rebotan, y de los que se paran; m/s que como mucho llevan
const BOCA = 0.12, CIERRA = 0.2; // m que pueden asomar con la solapa levantada, y s que tarda en bajar

/** `s` segundos de física: caen, chocan y se frenan rozando. Cambia las que recibe. */
function mover(latas: LataPuesta[], s: number, techo: number): void {
 const pasos = Math.max(1, Math.ceil(s / PASO - 1e-6)), h = s / pasos;
 // Las paredes, el fondo y la solapa.
 const dentro = (p: P3) => { p[0] = tope(p[0], MX); p[2] = tope(p[2], MZ); p[1] = Math.max(R, Math.min(techo - R, p[1])); };
 for (let k = 0; k < pasos; k++) {
  const antes = latas.map(l => {
   l.va[1] -= GRAVEDAD * h; l.vb[1] -= GRAVEDAD * h;
   const r = { a: [...l.a] as P3, b: [...l.b] as P3, v: [[...l.va] as P3, [...l.vb] as P3] };
   for (let i = 0; i < 3; i++) { l.a[i] += l.va[i] * h; l.b[i] += l.vb[i] * h; }
   return r;
  });
  for (let v = 0; v < VUELTAS; v++) {
   for (let i = 1; i < latas.length; i++) for (let j = 0; j < i; j++) apartar(latas[i], latas[j]);
   for (const l of latas) {
    const d = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1], l.b[2] - l.a[2]), q = (d - LARGO) / 2 / d;
    for (let i = 0; i < 3; i++) { const x = (l.b[i] - l.a[i]) * q; l.a[i] += x; l.b[i] -= x; }
    dentro(l.a); dentro(l.b);
   }
  }
  latas.forEach((l, i) => {
   const { a, b, v } = antes[i];
   let tocada = false;
   for (const [p, p0, w, w0] of [[l.a, a, l.va, v[0]], [l.b, b, l.vb, v[1]]]) for (let j = 0; j < 3; j++) {
    w[j] = tope((p[j] - p0[j]) / h, CORRE);
    // Frenada en seco contra una pared: rebota.
    const pared = j === 1 ? p[1] <= R + 1e-6 || p[1] >= techo - R - 1e-6 : Math.abs(p[j]) >= (j ? MZ : MX) - 1e-6;
    if (pared && Math.abs(w0[j]) > SUAVE && Math.abs(w[j]) < Math.abs(w0[j]) * 0.9) w[j] = -M.rebote * tope(w0[j], CORRE);
    tocada ||= Math.abs(w[j] - w0[j]) > 1e-3;
   }
   if (!tocada) return;
   const f = Math.exp(-M.roza * h);
   for (let j = 0; j < 3; j++) { l.va[j] *= f; l.vb[j] *= f; }
   if (Math.hypot(...l.va) < DUERME && Math.hypot(...l.vb) < DUERME) { l.a = a; l.b = b; l.va = [0, 0, 0]; l.vb = [0, 0, 0]; }
  });
  for (let i = 1; i < latas.length; i++) for (let j = 0; j < i; j++) rebotar(latas[i], latas[j], [...antes[i].v, ...antes[j].v]);
 }
}

/** Un paso de `dt` segundos. Devuelve otras latas: las que recibe no cambian. Si no está `abierta`, no se ven y no se mueven. */
export function avanzarLatas(e: Latas, m: Meneo, dt: number, abierta: boolean): Latas {
 const cayo = e.aire && !m.aire, paro = e.corria > 0 && m.velocidad < 0.3 && !m.aire;
 // Hasta arriba no aguantan muchas sacudidas.
 let colmo = m.cuantas < CABEN ? 0 : Math.max(0, e.colmo - M.calma * dt) + (m.pisada && m.velocidad >= M.corre ? 1 : 0) + (cayo ? M.salto : 0);
 const salta = colmo >= M.aguanta;
 if (salta) colmo = 0;
 const sigue = { colmo, salta, v: [m.v[0], m.v[1]] as Punto, vy: m.vy, aire: m.aire };
 if (m.quieto) return { ...asentadas(m.cuantas), ...sigue };

 const latas = e.latas.map((l): LataPuesta => ({ a: [...l.a], b: [...l.b], va: [...l.va], vb: [...l.vb] }));
 let falta = M.entra, tapa = Math.max(0, e.tapa - dt), bote = m.sobra ? M.empuja : 0;
 if (m.sobra || salta) tapa = M.boca;
 // La que se saca es la de arriba, que es la que alcanza la mano.
 while (latas.length > m.cuantas) { latas.splice(latas.reduce((k, l, i) => (l.a[1] + l.b[1] > latas[k].a[1] + latas[k].b[1] ? i : k), 0), 1); bote = M.empuja; }
 if (latas.length < m.cuantas) {
  falta = e.falta - dt;
  if (falta <= 0) {
   // Entra por la boca, torcida, y cae.
   const s = latas.length % 2 ? 1 : -1, x = s * MX * 0.6, y = ALTO + 0.05, z = Math.sqrt(LARGO ** 2 - 0.03 ** 2 - 0.02 ** 2) / 2;
   latas.push({ a: [x - 0.01, y - 0.015, s * z], b: [x + 0.01, y + 0.015, -s * z], va: [0, -0.6, 0], vb: [0, -0.4, 0] });
   falta = M.entra; tapa = M.boca;
  }
 }

 if (abierta && latas.length) {
  // Los tirones del cuerpo, vistos desde él: hacia delante (sen, cos) y hacia su derecha (−cos, sen).
  const s = Math.sin(m.rumbo), c = Math.cos(m.rumbo), dx = m.v[0] - e.v[0], dz = m.v[1] - e.v[1];
  const delante = tope(dx * s + dz * c, TIRON), derecha = tope(dz * s - dx * c, TIRON), sube = tope(m.vy - e.vy, TIRON);
  const empuja = (m.pisada ? M.pisa * golpeDe(m.velocidad) : 0) + (paro ? M.sacude : 0) + bote;
  latas.forEach((l, i) => {
   // Las del fondo tienen peso encima: botan menos. Y ninguna igual por las dos puntas.
   const suya = empuja * (M.fondo + (1 - M.fondo) * en01((l.a[1] + l.b[1]) / 2 / (ALTO * 0.75)) ** 1.5), mas = i % 2 ? 1.25 : 0.75;
   for (const [v, k] of [[l.va, mas], [l.vb, 2 - mas]] as const) { v[0] -= M.inclina * delante; v[1] += suya * k - M.flota * sube; v[2] -= M.inclina * derecha; }
  });
  // Al cerrarse, la solapa empuja hacia dentro lo que asome.
  mover(latas, dt, ALTO + BOCA * Math.min(1, tapa / CIERRA));
 }
 return {
  ...sigue, latas, falta, tapa,
  // Suenan si chocan entre ellas: con una sola, nada.
  golpe: latas.length > 1 && (cayo || paro) ? Math.max(golpeDe(paro ? e.corria : 0), golpeDe(cayo ? Math.abs(e.vy) : 0)) : 0,
  corria: m.velocidad >= M.corre ? m.velocidad : paro ? 0 : Math.max(0, e.corria - OLVIDA * dt),
 };
}

/** Las que hay en la mochila de `latas` que lleva: todas menos la de la mano, que vuelve a contar en cuanto se va a guardar (tarda en caer lo que la mano en llegar). */
export const enMochila = (latas: number, mano: Lata | null): number => Math.max(0, latas - (mano?.fuera && mano.fase !== 'guarda' && mano.grupo.visible ? 1 : 0));

// ---------- cómo se ven ----------

/** Una lata de pie, con el culo en el origen, como la de la mano: el bote blanco, el hombro claro, y la etiqueta y el tapón de esos colores. */
export function formaLata(etiqueta = CIELO, tapon = TINTA): THREE.BufferGeometry {
 const cil = (r: number, h: number, y: number, r2 = r, abierto = true) => new THREE.CylinderGeometry(r2, r, h, 12, 1, abierto).translate(0, y + h / 2, 0);
 return unirColor([[cil(RADIO_LATA, 0.17, 0, undefined, false), BLANCO], [cil(RADIO_LATA + 0.0015, 0.105, 0.03), etiqueta], [cil(RADIO_LATA, 0.018, 0.17, RADIO_LATA * 0.62), CANTO], [cil(RADIO_LATA * 0.66, 0.034, 0.188, undefined, false), tapon]]);
}
// La mochila abierta: las mismas medidas que la de figuras.ts, pero hueca; aparte, lo que se transparenta (el paño de atrás y el bolsillo).
// La pared de delante es gorda: la espalda se mete 2,5 cm en la caja, y con la mochila abierta se vería.
const PARED = 0.006, ESPALDA = 0.026, caja = (x: number, y: number, z: number, p: [number, number, number]) => new THREE.BoxGeometry(x, y, z).translate(...p);
const hueca = () => unirColor([
 [caja(ESPALDA, 0.34, 0.26, [-0.095 - ESPALDA / 2, 0.02, 0]), TINTA], [caja(0.15, PARED, 0.26, [-0.17, -0.15 + PARED / 2, 0]), TINTA],
 ...[-1, 1].map((s): [THREE.BufferGeometry, string] => [caja(0.15, 0.34, PARED, [-0.17, 0.02, s * (0.13 - PARED / 2)]), TINTA]), [caja(0.16, 0.05, 0.27, [-0.17, 0.2, 0]), CRISTAL]]);
const panoDeAtras = () => unirColor([[caja(PARED / 2, 0.34, 0.26, [-0.245 + PARED / 4, 0.02, 0]), TINTA], [caja(0.03, 0.13, 0.19, [-0.26, -0.05, 0]), CIELO]]);

const ARRIBA = new THREE.Vector3(0, 1, 0), EJE = [-0.09, 0.175], SOLAPA_ABIERTA = 1.1; // rad que se levanta la solapa, y por dónde gira
const q = new THREE.Quaternion(), p = new THREE.Vector3(), UNO = new THREE.Vector3(1, 1, 1), matriz = new THREE.Matrix4(), centro = new THREE.Matrix4().makeTranslation(0, -ALTO_LATA / 2, 0);

/** Lo de dentro de la mochila en la escena. Cerrada es la de siempre, tal cual; abierta, tres dibujos más. */
export class Mochila {
 readonly latas: THREE.InstancedMesh;
 readonly detras: THREE.Mesh;
 private malla: THREE.Mesh;
 private cerrada: THREE.BufferGeometry;
 private hueca = hueca();
 private plana = (this.hueca.getAttribute('position').array as Float32Array).slice(-36 * 3); // la solapa cerrada: es la última caja
 private estado = asentadas(0);
 private queda = 0;          // s que le quedan abierta
 private solapa = 0;         // de 0 (cerrada) a 1 (levantada)
 private abre = 0;           // de 0 (opaca) a 1 (transparente)

 /** `malla`: la mochila que ya lleva el muñeco. `cosas`: el material de lo que lleva la gente; se copia, para que se desvanezca solo con él. */
 constructor(malla: THREE.Mesh, muneco: Muneco, cosas: THREE.Material) {
  const suyo = () => Object.assign(cosas.clone(), { transparent: true });
  this.malla = malla; this.cerrada = malla.geometry;
  this.latas = new THREE.InstancedMesh(formaLata(), suyo(), CABEN);
  this.latas.name = 'latas';
  this.latas.frustumCulled = false; // cuelgan del muñeco, que siempre está a la vista
  this.detras = new THREE.Mesh(panoDeAtras(), Object.assign(suyo(), { depthWrite: false }));
  this.detras.renderOrder = 1; // después de lo que se ve a través
  muneco.llevar('pecho', this.latas);
  muneco.llevar('pecho', this.detras, () => 1 - (1 - M.deja) * this.abre);
  this.llenar(AJUSTES.latas.lleva);
 }

 /** Las que hay dentro ahora mismo. */
 get dentro(): number { return this.estado.latas.length; }
 get quietas(): boolean { return this.abre === 0; }

 /** Iba hasta arriba y con esta sacudida se sale una: hay que quitársela. */
 get salta(): boolean { return this.estado.salta; }

 /** Con `n` ya colocadas, y cerrada. */
 llenar(n: number): void { this.estado = asentadas(n); this.queda = this.abre = this.solapa = 0; this.ver(); }

 /** Un fotograma. Devuelve lo que suenan al asentarse o al caer, de 0 a 1. */
 avanzar(m: Meneo, dt: number): number {
  const antes = this.dentro;
  this.estado = avanzarLatas(this.estado, m, dt, this.abre > 0 || antes !== m.cuantas || m.sobra);
  // A partir de la segunda sacudida yendo hasta arriba se ve venir.
  this.queda = this.dentro !== antes || this.dentro !== m.cuantas || m.sobra || this.estado.colmo >= 2 ? M.abierta : Math.max(0, this.queda - dt);
  const meta = this.queda > 0 ? 1 : 0, da = m.quieto ? 1 : dt / M.abre;
  this.abre += Math.max(-da, Math.min(da, meta - this.abre));
  this.solapa = Math.min(this.solapa + dt / 0.08, en01(this.estado.tapa / CIERRA));
  if (m.quieto) this.solapa = 0;
  this.ver();
  return this.estado.golpe;
 }

 private ver(): void {
  const abierta = this.abre > 0;
  this.malla.geometry = abierta ? this.hueca : this.cerrada;
  this.detras.visible = abierta;
  this.latas.visible = abierta && this.dentro > 0;
  if (!abierta) return;
  // La solapa gira por el borde de la espalda.
  const pos = this.hueca.getAttribute('position'), g = -this.solapa * SOLAPA_ABIERTA, co = Math.cos(g), si = Math.sin(g), n0 = pos.count - this.plana.length / 3;
  for (let i = 0; i < this.plana.length; i += 3) { const x = this.plana[i] - EJE[0], y = this.plana[i + 1] - EJE[1]; pos.setXY(n0 + i / 3, EJE[0] + x * co - y * si, EJE[1] + x * si + y * co); }
  pos.needsUpdate = true;
  this.estado.latas.forEach((l, i) => {
   p.set(l.b[0] - l.a[0], l.b[1] - l.a[1], l.b[2] - l.a[2]).normalize();
   q.setFromUnitVectors(ARRIBA, p);
   p.set(M.sitio[0] + (l.a[0] + l.b[0]) / 2, M.sitio[1] + (l.a[1] + l.b[1]) / 2, (l.a[2] + l.b[2]) / 2);
   this.latas.setMatrixAt(i, matriz.compose(p, q, UNO).multiply(centro));
  });
  this.latas.count = this.dentro;
  this.latas.instanceMatrix.needsUpdate = true;
 }

 dispose(): void { for (const m of [this.latas, this.detras]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } this.latas.dispose(); this.hueca.dispose(); this.malla.geometry = this.cerrada; }
}
