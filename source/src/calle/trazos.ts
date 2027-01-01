// Trazos de fachada (portales, escaparates, ventanas, balcones y cornisas) solo en las paredes que dan a una calle,
// y el cristal oscuro de ventanas y escaparates. Cada parcela es una casa con su estilo (casas.ts): de él sale el dibujo.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import type { Calle, Edificio, Punto, Vado } from '../../datos/lib/tipos.ts';
import { distanciaASegmento } from '../../datos/lib/plano.ts';
import { adornoDe, azar, type Casa, casaDe, hash, parcela, PLANTAS_ALTA, repartirPortales, vanosDe, type Vano } from './casas.ts';
import { abierto, areaConSigno } from './geometria.ts';
import { LLANO, type Terreno } from './terreno.ts';

export type Fachada = { a: Punto; b: Punto; normal: Punto; plantas: number; semilla: number;
 /** La casa (la parcela) a la que pertenece y cuántos de sus portales dan a esta pared. */
 casa: Casa; portales: number;
 /** A cuántos metros de `a` está el portón de un garaje, si lo hay. */
 garaje?: number;
 /** Con relieve: el terreno y la altura desde la que se cuentan las plantas. */
 cuesta?: { terreno: Terreno; base: number } };

/** Los trazos van en su propia capa para poder quitarlos de la pasada de normales de los contornos. */
export const CAPA_TRAZOS = 1;

const MINIMO = 2.5, MARGEN_CALLE = 10, CELDA = 50, COSENO = 0.5;
export const ALTO_PLANTA = 3.2;
/** El portón de un garaje: su alto y, según el vano, la mitad de su ancho. */
export const PORTON = 2.5, medioPorton = (vano: number): number => vano / 2 - 0.2;
export const ALTO_BAJO = 2.8;         // hasta aquí llegan puertas y escaparates: por encima puede ir otra fila de ventanas
/** Los trazos van a FUERA de la pared y tienen ANCHO_TRAZO de grosor, en metros (miran siempre a la cámara). */
export const FUERA = 0.03, ANCHO_TRAZO = 0.045;
/** El cristal va entre la pared y los trazos: el marco de tinta se dibuja encima. */
export const FUERA_CRISTAL = 0.015;
/** De cada hueco con persiana: los que la tienen bajada del todo y los que la tienen a medio bajar. */
const BAJADA = 0.07, A_MEDIAS = 0.15;
/** El toldo: lo que baja desde el dintel y lo que se abre a cada lado. La cuerda de tender, sobre el suelo de su planta. */
const TOLDO = { alto: 0.75, vuelo: 0.12 }, CUERDA = 0.8;

/**
 * La planta baja a la altura del spray (de 0,5 a 2,4 m): el zócalo, a `ZOCALO` m de la acera, y qué parte de las casas lleva en sus machones
 * una junta vertical, hiladas de ladrillo o un friso de azulejo (el resto, lisas); `humedad`, qué parte de los machones tiene una mancha junto al suelo.
 * Pocos trazos cada cosa: caben en el presupuesto de tinta (tinta.test.ts).
 */
const ZOCALO = 0.5, BAJOS = { junta: 0.3, ladrillo: 0.2, azulejo: 0.15, humedad: 0.06 };
type Bajos = 'liso' | 'junta' | 'ladrillo' | 'azulejo';

/** Un cristal en una fachada: de s0 a s1 metros desde `a` y de y0 a y1 de altura. `bajo`: escaparate de la planta baja. */
export type Cristal = { s0: number; y0: number; s1: number; y1: number; bajo: boolean };

type Segmento = { a: Punto; b: Punto; alcance: number };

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
export function fachadasACalle(edificios: Edificio[], calles: Calle[], t: Terreno = LLANO, vados: readonly Vado[] = []): Fachada[] {
 // El hueco de delante de un portón también es calle: sin él, las casas de al lado de una rampa se quedarían en blanco.
 const r = rejilla([...calles, ...vados.map((v, i): Calle => ({ id: `vado:${i}`, nombre: '', eje: [v.p, [v.p[0] + Math.sin(v.rumbo) * 6, v.p[1] + Math.cos(v.rumbo) * 6]], ancho: 4, sentido: 'doble', peatonal: false }))]);
 const fachadas: Fachada[] = [], casas = new Map<string, { casa: Casa; fachadas: Fachada[] }>();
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
   if (!cerca || !daACalle(m, n, cerca)) continue;
   const k = parcela(e.id);
   let c = casas.get(k);
   if (!c) casas.set(k, c = { casa: casaDe(k), fachadas: [] });
   const f: Fachada = { a, b, normal: n, plantas: e.plantas, semilla: hash(`${e.id}:${i}`), casa: c.casa, portales: 0, ...(!t.llano && { cuesta: { terreno: t, base: t.base(e) } }) };
   fachadas.push(f);
   c.fachadas.push(f);
  }
 }
 // Los portales de cada casa, repartidos entre todas sus fachadas.
 for (const c of casas.values()) {
  const portales = repartirPortales(c.fachadas.map(f => Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1])));
  c.fachadas.forEach((f, i) => { f.portales = portales[i]; });
 }
 for (const v of vados) {
  const n: Punto = [Math.sin(v.rumbo), Math.cos(v.rumbo)];
  let mejor: Fachada | null = null, dMejor = 0.2;
  for (const f of fachadas) {
   if (f.normal[0] * n[0] + f.normal[1] * n[1] < 0.99) continue;
   const d = distanciaASegmento(v.p, f.a, f.b);
   if (d < dMejor) { mejor = f; dMejor = d; }
  }
  if (mejor) mejor.garaje = Math.hypot(v.p[0] - mejor.a[0], v.p[1] - mejor.a[1]);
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

/** Los segmentos de los trazos de una fachada, en orden; y, si se pide, sus cristales. */
function escribirTrazos(f: Fachada, segmento: Segmento, cristal?: AlCristal) {
 const { a, b, normal: n, casa } = f;
 const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
 const u0 = (b[0] - a[0]) / L, u1 = (b[1] - a[1]) / L;
 const seg = (s0: number, y0: number, s1: number, y1: number) =>
  segmento(a[0] + u0 * s0 + n[0] * FUERA, y0, a[1] + u1 * s0 + n[1] * FUERA, a[0] + u0 * s1 + n[0] * FUERA, y1, a[1] + u1 * s1 + n[1] * FUERA);
 /** Un hueco sin su lado de abajo (lo pone la losa, el alféizar o la acera) y uno entero. */
 const marco = (s0: number, y0: number, s1: number, y1: number) => { seg(s0, y0, s0, y1); seg(s0, y1, s1, y1); seg(s1, y1, s1, y0); };
 const rect = (s0: number, y0: number, s1: number, y1: number) => { marco(s0, y0, s1, y1); seg(s1, y0, s0, y0); };
 const suelo = (s: number) => { const d = Math.max(0, Math.min(L, s)); return f.cuesta!.terreno.cota(a[0] + u0 * d, a[1] + u1 * d); };
 const vanos = vanosDe(f), base = f.cuesta?.base ?? 0, techo = base + f.plantas * ALTO_PLANTA;
 const rnd = azar(f.semilla ^ 0x5bd1e995); // otro azar que el de los vanos: el de cada hueco

 // La planta baja de cada vano y la primera planta que cabe encima.
 const primeras: number[] = [], suelos: number[] = [];
 let desde = 1;
 for (const v of vanos) {
  const c = v.centro, medio = v.ancho / 2;
  // A la altura de la acera en el lado más alto de su vano (como con un escalón).
  const h = f.cuesta ? Math.max(suelo(c - 1.1), suelo(c + 1.1)) : 0;
  if (v.bajo === 'portal') {
   // Dos hojas bajo un montante; el dintel, recto o en arco de tres tramos.
   const w = Math.min(0.75, medio - 0.2), alto = h + ALTO_BAJO, arranque = casa.arco ? alto - 0.35 : alto, hojas = casa.arco ? arranque : h + 2.25;
   seg(c - w, h, c - w, arranque); seg(c + w, arranque, c + w, h); seg(c + w, h, c - w, h);
   if (casa.arco) { seg(c - w, arranque, c - w / 2, alto); seg(c - w / 2, alto, c + w / 2, alto); seg(c + w / 2, alto, c + w, arranque); }
   else seg(c - w, alto, c + w, alto);
   seg(c - w, hojas, c + w, hojas); seg(c, h, c, hojas);
  } else if (v.bajo === 'reja') {
   // La ventana de un bajo de viviendas, con dos barrotes, sobre el zócalo de la casa.
   rect(c - 0.5, h + 1, c + 0.5, h + 2.4);
   seg(c - 0.17, h + 1, c - 0.17, h + 2.4); seg(c + 0.17, h + 1, c + 0.17, h + 2.4);
   seg(c - medio, h + 0.9, c + medio, h + 0.9);
   cristal?.(c - 0.5, h + 1, c + 0.5, h + 2.4, false);
  } else if (v.bajo === 'garaje') {
   // El portón: seis paños de chapa, del suelo al dintel.
   const w = medioPorton(v.ancho);
   marco(c - w, h, c + w, h + PORTON);
   for (let k = 1; k < 6; k++) seg(c - w, h + (PORTON * k) / 6, c + w, h + (PORTON * k) / 6);
  } else {
   const w = Math.min(1.1, medio - 0.25), y0 = h + 0.15, y1 = h + 2.6;
   rect(c - w, y0, c + w, y1);
   if (v.bajo === 'escaparate') { seg(c - w, h + 2.15, c + w, h + 2.15); cristal?.(c - w, y0, c + w, y1, true); }
   else { seg(c - w, y0 + (y1 - y0) / 3, c + w, y0 + (y1 - y0) / 3); seg(c - w, y0 + ((y1 - y0) * 2) / 3, c + w, y0 + ((y1 - y0) * 2) / 3); }
  }
  let primera = 1;
  while (f.cuesta && base + (primera - 1) * ALTO_PLANTA >= h + ALTO_BAJO) primera--;
  primeras.push(primera);
  if (primera < desde) desde = primera;
  suelos.push(h);
 }

 // Los machones de la planta baja (la pared entre hueco y hueco), a la altura a la que se pinta: el zócalo y, según la casa, juntas,
 // ladrillo o azulejo, y alguna humedad. Con otro azar, para que lo de arriba no cambie. Lo pintado va por delante y lo tapa.
 const bajo = azar(casa.semilla ^ 0x2545f491)(), estilo: Bajos = bajo < BAJOS.junta ? 'junta' : bajo < BAJOS.junta + BAJOS.ladrillo ? 'ladrillo' : bajo < BAJOS.junta + BAJOS.ladrillo + BAJOS.azulejo ? 'azulejo' : 'liso';
 const mancha = azar(f.semilla ^ 0x1b873593), medioHueco = (v: Vano) => (v.bajo === 'portal' ? Math.min(0.75, v.ancho / 2 - 0.2) : v.bajo === 'reja' ? 0.5 : v.bajo === 'garaje' ? medioPorton(v.ancho) : Math.min(1.1, v.ancho / 2 - 0.25));
 // En las casas de viviendas el zócalo ya lo lleva cada ventana.
 const zocalo = casa.comercial ? ZOCALO : 0.9;
 for (let i = 0; i <= vanos.length; i++) {
  const v0 = vanos[i - 1], v1 = vanos[i], s0 = v0 ? v0.centro + medioHueco(v0) : 0, s1 = v1 ? v1.centro - medioHueco(v1) : L;
  const h = Math.max(v0 ? suelos[i - 1] : -Infinity, v1 ? suelos[i] : -Infinity), ancho = s1 - s0, humedad = mancha();
  if (ancho < 0.3) continue;
  if (casa.comercial) seg(s0, h + zocalo, s1, h + zocalo);
  // Lo demás, solo en los machones enteros (entre dos huecos) y con sitio.
  if (!v0 || !v1 || ancho < 0.7) continue;
  const m = (s0 + s1) / 2;
  if (estilo === 'junta') seg(m, h + zocalo, m, h + 2.6);
  else if (estilo === 'ladrillo') { seg(m - 0.3, h + 0.95, m, h + 0.95); seg(m, h + 1.4, m + 0.3, h + 1.4); seg(m - 0.3, h + 1.85, m, h + 1.85); }
  else if (estilo === 'azulejo') { seg(s0 + 0.1, h + 1.3, s1 - 0.1, h + 1.3); seg(m, h + zocalo, m, h + 1.3); }
  if (humedad < BAJOS.humedad) { seg(s0 + 0.05, h + 0.2, m - 0.12, h + 0.42); seg(m - 0.12, h + 0.42, m + 0.1, h + 0.3); seg(m + 0.1, h + 0.3, s1 - 0.05, h + 0.12); }
 }

 // Las plantas de arriba, según el hueco de la casa (o el de las partes altas).
 const tipo = f.plantas >= PLANTAS_ALTA ? casa.alta : casa.hueco;
 /**
  * Un hueco con su persiana: casi siempre subida; a veces a medio bajar (el cristal acaba en ella) o bajada del todo (sin cristal).
  * Con toldo, el hueco solo se ve por debajo de él.
  */
 const hueco = (s0: number, y0: number, s1: number, y1: number, toldo: boolean) => {
  const r = rnd();
  if (toldo) {
   const y = y1 - TOLDO.alto, v = TOLDO.vuelo;
   seg(s0, y0, s0, y); seg(s1, y, s1, y0);
   seg(s0, y1, s1, y1); seg(s0, y1, s0 - v, y); seg(s1, y1, s1 + v, y); seg(s0 - v, y, s1 + v, y);
   cristal?.(s0, y0, s1, y, false);
   return;
  }
  marco(s0, y0, s1, y1);
  if (r < BAJADA) { seg(s0, y0 + (y1 - y0) / 3, s1, y0 + (y1 - y0) / 3); seg(s0, y0 + ((y1 - y0) * 2) / 3, s1, y0 + ((y1 - y0) * 2) / 3); return; }
  if (r >= BAJADA + A_MEDIAS) { cristal?.(s0, y0, s1, y1, false); return; }
  const y = y1 - (y1 - y0) * (0.3 + (0.3 * (r - BAJADA)) / A_MEDIAS);
  seg(s0, y, s1, y);
  cristal?.(s0, y0, s1, y, false);
 };
 /** Llama a `tramo` con cada tira de vanos seguidos que tienen la planta p (en cuesta, las de más abajo no llegan a todos). */
 const tramos = (p: number, tramo: (primero: Vano, ultimo: Vano) => void) => {
  for (let i = 0; i < vanos.length; i++) {
   if (primeras[i] > p) continue;
   let j = i;
   while (j + 1 < vanos.length && primeras[j + 1] <= p) j++;
   tramo(vanos[i], vanos[j]);
   i = j;
  }
 };
 for (let p = desde; p < f.plantas; p++) {
  const y0 = base + p * ALTO_PLANTA;
  if (tipo === 'franja') {
   // Una tira de cristal por planta, con un montante en cada borde de vano.
   tramos(p, (primero, ultimo) => {
    const s0 = primero.centro - primero.ancho / 2 + 0.3, s1 = ultimo.centro + ultimo.ancho / 2 - 0.3;
    seg(s0, y0 + 0.95, s1, y0 + 0.95); seg(s0, y0 + 2.45, s1, y0 + 2.45);
    seg(s0, y0 + 0.95, s0, y0 + 2.45); seg(s1, y0 + 0.95, s1, y0 + 2.45);
    for (let s = primero.centro + primero.ancho / 2; s < s1 - primero.ancho / 2; s += primero.ancho) seg(s, y0 + 0.95, s, y0 + 2.45);
    cristal?.(s0, y0 + 0.95, s1, y0 + 2.45, false);
   });
   continue;
  }
  // En el mixto, la última planta es de ventanas (si hay más de una de balcones debajo no: basta con que haya una).
  const ventana = tipo === 'ventana' || (tipo === 'mixto' && p === f.plantas - 1 && f.plantas >= 3);
  for (let i = 0; i < vanos.length; i++) {
   if (primeras[i] > p) continue;
   const c = vanos[i].centro;
   if (tipo === 'ventanal') {
    const w = vanos[i].ancho / 2 - 0.45;
    rect(c - w, y0 + 0.9, c + w, y0 + 2.5); seg(c, y0 + 0.9, c, y0 + 2.5);
    cristal?.(c - w, y0 + 0.9, c + w, y0 + 2.5, false);
    continue;
   }
   const adorno = adornoDe(rnd(), ventana ? 'ventana' : 'balcon', i + 1 >= vanos.length || primeras[i + 1] > p);
   if (ventana) {
    hueco(c - 0.5, y0 + 1, c + 0.5, y0 + 2.5, adorno === 'toldo');
    seg(c - 0.62, y0 + 1, c + 0.62, y0 + 1);
   } else {
    // El hueco del balcón baja hasta la losa; la losa y la barandilla, de cada uno o corridas.
    hueco(c - 0.5, y0 + 0.08, c + 0.5, y0 + 2.6, adorno === 'toldo');
    if (tipo !== 'corrido') { seg(c - 0.72, y0 + 0.08, c + 0.72, y0 + 0.08); seg(c - 0.72, y0 + 1.05, c + 0.72, y0 + 1.05); }
   }
   if (adorno === 'ropa') {
    // Una cuerda hasta el hueco de al lado, con dos prendas colgando.
    const s = c + 0.72, largo = vanos[i].ancho - 1.44, y = y0 + CUERDA, w = Math.min(0.4, largo * 0.3);
    seg(s, y, s + largo, y);
    for (const [donde, cae] of [[0.12, 0.45], [0.55, 0.3]]) {
     const x = s + largo * donde;
     seg(x, y, x, y - cae); seg(x, y - cae, x + w, y - cae); seg(x + w, y - cae, x + w, y);
    }
   } else if (adorno === 'aire') {
    // El aparato: bajo el alféizar de la ventana o en el suelo del balcón.
    const y = y0 + (ventana ? 0.45 : 0.14);
    rect(c - 0.35, y, c + 0.35, y + 0.45); seg(c - 0.35, y + 0.225, c + 0.35, y + 0.225);
   } else if (adorno === 'macetas') {
    // Una mata que asoma por encima de la barandilla, a un lado.
    const x = c - 0.66, y = y0 + 1.05;
    seg(x, y, x + 0.11, y + 0.3); seg(x + 0.11, y + 0.3, x + 0.22, y + 0.04); seg(x + 0.22, y + 0.04, x + 0.33, y + 0.34); seg(x + 0.33, y + 0.34, x + 0.44, y);
   }
  }
  if (tipo === 'corrido') tramos(p, (primero, ultimo) => {
   seg(primero.centro - 0.72, y0 + 0.08, ultimo.centro + 0.72, y0 + 0.08); seg(primero.centro - 0.72, y0 + 1.05, ultimo.centro + 0.72, y0 + 1.05);
  });
 }

 // La cornisa bajo el tejado (de una línea o de dos) y la imposta entre el bajo y el primero.
 seg(0, techo - 0.2, L, techo - 0.2);
 if (f.plantas >= 2) {
  if (casa.cornisa === 2) seg(0, techo - 0.45, L, techo - 0.45);
  seg(0, base + 3, L, base + 3);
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
 l.renderOrder = -1; // debajo de los graffitis, que no tapan con la profundidad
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
