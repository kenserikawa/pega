// Trazos de fachada (puertas, escaparates, ventanas y balcones) solo en las paredes que dan a una calle,
// y el cristal oscuro de ventanas y escaparates.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import type { Calle, Edificio, Punto } from '../../datos/lib/tipos.ts';
import { distanciaASegmento } from '../../datos/lib/plano.ts';
import { abierto, areaConSigno } from './geometria.ts';
import { LLANO, type Terreno } from './terreno.ts';

export type Fachada = { a: Punto; b: Punto; normal: Punto; plantas: number; semilla: number;
 /** Con relieve: el terreno y la altura desde la que se cuentan las plantas. */
 cuesta?: { terreno: Terreno; base: number } };

/** Los trazos van en su propia capa para poder quitarlos de la pasada de normales de los contornos. */
export const CAPA_TRAZOS = 1;

const MINIMO = 2.5, MARGEN_CALLE = 10, CELDA = 50, COSENO = 0.5;
const ALTO_PLANTA = 3.2, VANO = 3.2;
const ALTO_BAJO = 2.8;         // hasta aquí llegan puertas y escaparates: por encima puede ir otra fila de ventanas
/** Los trazos van a FUERA de la pared y tienen ANCHO_TRAZO de grosor, en metros (miran siempre a la cámara). */
export const FUERA = 0.03, ANCHO_TRAZO = 0.045;
/** El cristal va entre la pared y los trazos: el marco de tinta se dibuja encima. */
export const FUERA_CRISTAL = 0.015;

/** Un cristal en una fachada: de s0 a s1 metros desde `a` y de y0 a y1 de altura. `bajo`: escaparate de la planta baja. */
export type Cristal = { s0: number; y0: number; s1: number; y1: number; bajo: boolean };

type Segmento = { a: Punto; b: Punto; alcance: number };

function hash(texto: string): number {
 let h = 0x811c9dc5;
 for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 0x01000193); }
 return h >>> 0;
}

function azar(semilla: number) {
 let s = semilla | 0;
 return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Rejilla de 50 m con los tramos de calle que pueden estar a su alcance (ancho/2 + 10 m). */
function rejilla(calles: Calle[]): Map<string, Segmento[]> {
 const r = new Map<string, Segmento[]>();
 for (const c of calles) {
  const alcance = c.ancho / 2 + MARGEN_CALLE;
  for (let i = 0; i + 1 < c.eje.length; i++) {
   const a = c.eje[i], b = c.eje[i + 1], s = { a, b, alcance };
   const x0 = Math.floor((Math.min(a[0], b[0]) - alcance) / CELDA), x1 = Math.floor((Math.max(a[0], b[0]) + alcance) / CELDA);
   const z0 = Math.floor((Math.min(a[1], b[1]) - alcance) / CELDA), z1 = Math.floor((Math.max(a[1], b[1]) + alcance) / CELDA);
   for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const k = `${x},${z}`;
    const l = r.get(k);
    if (l) l.push(s); else r.set(k, [s]);
   }
  }
 }
 return r;
}

function daACalle(m: Punto, n: Punto, cerca: Segmento[]): boolean {
 for (const { a, b, alcance } of cerca) {
  if (distanciaASegmento(m, a, b) > alcance) continue;
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((m[0] - a[0]) * dx + (m[1] - a[1]) * dz) / l2)) : 0;
  const v: Punto = [a[0] + dx * t - m[0], a[1] + dz * t - m[1]];
  const lv = Math.hypot(v[0], v[1]);
  if (lv > 1e-9 && (v[0] * n[0] + v[1] * n[1]) / lv > COSENO) return true;
 }
 return false;
}

/** Paredes de al menos 2,5 m cuya normal exterior apunta a una calle cercana. */
export function fachadasACalle(edificios: Edificio[], calles: Calle[], t: Terreno = LLANO): Fachada[] {
 const r = rejilla(calles);
 const fachadas: Fachada[] = [];
 for (const e of edificios) {
  const anillo = abierto(e.planta);
  if (anillo.length < 3) continue;
  const s = areaConSigno(anillo) >= 0 ? 1 : -1;
  for (let i = 0; i < anillo.length; i++) {
   const a = anillo[i], b = anillo[(i + 1) % anillo.length];
   const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
   if (l < MINIMO) continue;
   const n: Punto = [(s * dz) / l, (-s * dx) / l];
   const m: Punto = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
   const cerca = r.get(`${Math.floor(m[0] / CELDA)},${Math.floor(m[1] / CELDA)}`);
   if (cerca && daACalle(m, n, cerca)) fachadas.push({ a, b, normal: n, plantas: e.plantas, semilla: hash(`${e.id}:${i}`), ...(!t.llano && { cuesta: { terreno: t, base: t.base(e) } }) });
  }
 }
 return fachadas;
}

/** Segmentos (x, y, z, x, y, z…) de una fachada, 3 cm por fuera de la pared. */
export function trazosFachada(f: Fachada): number[] {
 const out: number[] = [];
 escribirTrazos(f, (x0, y0, z0, x1, y1, z1) => out.push(x0, y0, z0, x1, y1, z1));
 return out;
}

/** Los cristales de una fachada, en el orden en que salen sus trazos. */
export function cristalesFachada(f: Fachada): Cristal[] {
 const out: Cristal[] = [];
 escribirTrazos(f, () => {}, (s0, y0, s1, y1, bajo) => out.push({ s0, y0, s1, y1, bajo }));
 return out;
}

/** Recibe cada segmento de los trazos: sus dos puntos (x, y, z). */
type Segmento = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => void;
/** Recibe cada cristal, en metros sobre la fachada. */
type AlCristal = (s0: number, y0: number, s1: number, y1: number, bajo: boolean) => void;

/** Los segmentos de los trazos de una fachada, en orden, sin arrays intermedios; y, si se pide, sus cristales. */
function escribirTrazos(f: Fachada, segmento: Segmento, cristal?: AlCristal) {
 const { a, b, normal: n } = f;
 const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
 const u0 = (b[0] - a[0]) / L, u1 = (b[1] - a[1]) / L;
 const seg = (s0: number, y0: number, s1: number, y1: number) =>
  segmento(a[0] + u0 * s0 + n[0] * FUERA, y0, a[1] + u1 * s0 + n[1] * FUERA, a[0] + u0 * s1 + n[0] * FUERA, y1, a[1] + u1 * s1 + n[1] * FUERA);
 const rect = (s0: number, y0: number, s1: number, y1: number) => { seg(s0, y0, s1, y0); seg(s1, y0, s1, y1); seg(s1, y1, s0, y1); seg(s0, y1, s0, y0); };
 const suelo = (s: number) => { const d = Math.max(0, Math.min(L, s)); return f.cuesta!.terreno.cota(a[0] + u0 * d, a[1] + u1 * d); };
 const rnd = azar(f.semilla);
 const vanos = Math.max(1, Math.round(L / VANO)), ancho = L / vanos;
 for (let v = 0; v < vanos; v++) {
  const c = ancho * (v + 0.5);
  // La puerta, a la altura de la acera en el lado más alto de su vano (como con un escalón).
  const h = f.cuesta ? Math.max(suelo(c - 1.1), suelo(c + 1.1)) : 0, base = f.cuesta?.base ?? 0;
  if (rnd() < 0.6) rect(c - 0.85, h, c + 0.85, h + 2.7);
  else { rect(c - 1.1, h + 0.15, c + 1.1, h + 2.6); seg(c - 1.1, h + 1.4, c + 1.1, h + 1.4); cristal?.(c - 1.1, h + 0.15, c + 1.1, h + 2.6, true); }
  let primera = 1;
  while (f.cuesta && base + (primera - 1) * ALTO_PLANTA >= h + ALTO_BAJO) primera--;
  for (let p = primera; p < f.plantas; p++) {
   const y0 = base + p * ALTO_PLANTA;
   rect(c - 0.5, y0 + 0.45, c + 0.5, y0 + 2.6);
   cristal?.(c - 0.5, y0 + 0.45, c + 0.5, y0 + 2.6, false);
   seg(c - 0.72, y0 + 1.05, c + 0.72, y0 + 1.05);
   seg(c - 0.72, y0 + 0.08, c + 0.72, y0 + 0.08);
  }
 }
}

/** Un solo objeto de líneas con los trazos de todas las fachadas dadas (escritos directamente en un array tipado). */
export function crearTrazos(fachadas: Fachada[], material: LineMaterial): LineSegments2 {
 let pos = new Float32Array(6 * 1024), n = 0;
 const segmento: Segmento = (x0, y0, z0, x1, y1, z1) => {
  if (n + 6 > pos.length) { const q = new Float32Array(pos.length * 2); q.set(pos); pos = q; }
  pos[n] = x0; pos[n + 1] = y0; pos[n + 2] = z0; pos[n + 3] = x1; pos[n + 4] = y1; pos[n + 5] = z1;
  n += 6;
 };
 for (const f of fachadas) escribirTrazos(f, segmento);
 const l = new LineSegments2(new LineSegmentsGeometry().setPositions(pos.slice(0, n)), material);
 l.layers.set(CAPA_TRAZOS);
 return l;
}

/** Los mismos trazos para la vista aérea: comparten sus datos con los de la calle y no llevan los remates, que ahí no se notan. */
export function trazosDesdeElAire(calle: LineSegments2, material: LineMaterial): LineSegments2 {
 const g = new LineSegmentsGeometry(), de = calle.geometry;
 g.setAttribute('instanceStart', de.getAttribute('instanceStart'));
 g.setAttribute('instanceEnd', de.getAttribute('instanceEnd'));
 g.instanceCount = de.instanceCount;
 g.setIndex([2, 4, 3, 4, 5, 3]);
 g.boundingSphere = de.boundingSphere;
 g.boundingBox = de.boundingBox;
 const l = new LineSegments2(g, material);
 l.layers.set(CAPA_TRAZOS);
 return l;
}

/**
 * Un solo objeto con los cristales de todas las fachadas dadas, FUERA_CRISTAL por delante de la pared y mirando afuera.
 * Solo lleva las esquinas: la normal y el brillo los saca el sombreador (materialCristal). Va en la capa de los trazos.
 */
export function crearCristales(fachadas: Fachada[], material: THREE.Material): THREE.Mesh {
 let pos = new Float32Array(12 * 1024), ind = new Uint32Array(6 * 1024), n = 0;
 const nada = () => {};
 for (const f of fachadas) {
  const { a, b, normal: m } = f, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u0 = (b[0] - a[0]) / L, u1 = (b[1] - a[1]) / L, x = a[0] + m[0] * FUERA_CRISTAL, z = a[1] + m[1] * FUERA_CRISTAL;
  // Cada cara mira hacia la normal de su fachada (el sentido de la planta puede ir al revés).
  const fuera = -u1 * m[0] + u0 * m[1] > 0;
  escribirTrazos(f, nada, (s0, y0, s1, y1) => {
   if (12 * (n + 1) > pos.length) {
    const p = new Float32Array(pos.length * 2); p.set(pos); pos = p;
    const q = new Uint32Array(ind.length * 2); q.set(ind); ind = q;
   }
   const i = 12 * n, x0 = x + u0 * s0, z0 = z + u1 * s0, x1 = x + u0 * s1, z1 = z + u1 * s1;
   pos[i] = x0; pos[i + 1] = y0; pos[i + 2] = z0; pos[i + 3] = x1; pos[i + 4] = y0; pos[i + 5] = z1;
   pos[i + 6] = x1; pos[i + 7] = y1; pos[i + 8] = z1; pos[i + 9] = x0; pos[i + 10] = y1; pos[i + 11] = z0;
   const j = 6 * n, v = 4 * n, c = fuera ? 1 : 2, d = fuera ? 2 : 1;
   ind[j] = v; ind[j + 1] = v + c; ind[j + 2] = v + d; ind[j + 3] = v; ind[j + 4] = v + c + 1; ind[j + 5] = v + d + 1;
   n++;
  });
 }
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, 12 * n), 3));
 g.setIndex(new THREE.BufferAttribute(4 * n <= 65536 ? Uint16Array.from(ind.subarray(0, 6 * n)) : ind.slice(0, 6 * n), 1));
 const malla = new THREE.Mesh(g, material);
 malla.name = 'cristales';
 malla.layers.set(CAPA_TRAZOS);
 malla.visible = n > 0;
 return malla;
}
