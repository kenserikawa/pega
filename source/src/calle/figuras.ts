// La gente, hecha una vez y compartida: unas pocas siluetas, ropas, cabezas, cosas que llevar y maneras de andar, que se combinan
// según el número de cada cual. Ninguna figura construye nada suyo: todas toman de aquí sus formas y sus materiales.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.ts';
import { ABIERTOS, HUESOS } from './cuerpo.ts';
import { dosTonos } from './estilo.ts';
import { CANTO, CIELO, CRISTAL, SOMBRA, TINTA } from './paleta.ts';
import type { Muneco } from './muneco.ts';
import type { Andar } from './poses.ts';

type V3 = [number, number, number];
const { gente: G } = AJUSTES;

// ---------- la ropa: un color por vértice, sobre la malla de todos ----------

/**
 * Cómo va vestido alguien. `manga` y `pernera`: hasta dónde cubren el brazo y la pierna (de 0 a 1). `largo`: altura (m) hasta la que baja
 * la prenda de arriba (un abrigo, un vestido); sin ella, hasta la cintura. `piernas`: el color de la pierna que la pernera deja a la vista (medias).
 */
export type Atuendo = { piel: string; arriba: string; manga: number; abajo: string; pernera: number; zapato: string; largo?: number; piernas?: string };
const PIEL = ['#f0d6bd', '#e3bd9c', '#b98a68'];
export const ATUENDOS: readonly Atuendo[] = [
 { piel: PIEL[0], arriba: '#ffffff', manga: 0.4, abajo: TINTA, pernera: 1, zapato: CRISTAL },
 { piel: PIEL[1], arriba: CIELO, manga: 1, abajo: CRISTAL, pernera: 1, zapato: '#ffffff' },
 { piel: PIEL[2], arriba: '#f2cfcf', manga: 0.4, abajo: '#f2cfcf', pernera: 0, zapato: TINTA, largo: 0.56 },
 { piel: PIEL[0], arriba: CRISTAL, manga: 1, abajo: CANTO, pernera: 1, zapato: CRISTAL, largo: 0.62 },
 { piel: PIEL[1], arriba: '#f3e6b2', manga: 0.4, abajo: CIELO, pernera: 0.46, zapato: '#ffffff' },
 { piel: PIEL[2], arriba: CANTO, manga: 1, abajo: SOMBRA, pernera: 1, zapato: TINTA },
 { piel: PIEL[0], arriba: '#cfe6d6', manga: 0.12, abajo: TINTA, pernera: 1, zapato: '#ffffff' },
 { piel: PIEL[1], arriba: '#e8d3ee', manga: 1, abajo: TINTA, pernera: 0, zapato: CRISTAL, largo: 0.6, piernas: CRISTAL },
];
const CINTURA = 0.98, INGLE = 0.88, TOBILLO_ROPA = 0.1, LARGO_BRAZO = 0.525;

/** El color de cada vértice de la malla vestida con `a`: se mira de qué hueso cuelga y a qué altura queda. */
export function colorDeAtuendo(g: THREE.BufferGeometry, a: Atuendo): THREE.BufferAttribute {
 const pos = g.getAttribute('position'), hueso = g.getAttribute('skinIndex'), n = pos.count, datos = new Uint16Array(n * 3);
 const color = (hex: string) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b].map(x => Math.round(x * 65535)); };
 const piel = color(a.piel), arriba = color(a.arriba), abajo = color(a.abajo), zapato = color(a.zapato), piernas = color(a.piernas ?? a.piel), falda = a.largo ?? CINTURA;
 const hombro = (s: number): V3 => [0, 1.385, s * 0.165];
 for (let v = 0; v < n; v++) {
  const nombre = HUESOS[hueso.getX(v)].nombre, y = pos.getY(v);
  let c = piel;
  if (nombre === 'pelvis' || nombre === 'lumbar' || nombre === 'pecho') c = y >= falda ? arriba : abajo;
  else if (nombre.startsWith('brazo') || nombre.startsWith('ante')) {
   const h = hombro(nombre.endsWith('D') ? 1 : -1);
   c = Math.hypot(pos.getX(v) - h[0], y - h[1], pos.getZ(v) - h[2]) / LARGO_BRAZO <= a.manga ? arriba : piel;
  } else if (nombre.startsWith('muslo') || nombre.startsWith('pierna')) {
   c = y >= falda ? arriba : y < TOBILLO_ROPA ? zapato : (INGLE - y) / (INGLE - TOBILLO_ROPA) <= a.pernera ? abajo : piernas;
  } else if (nombre.startsWith('pie')) c = zapato;
  datos.set(c, v * 3);
 }
 return new THREE.BufferAttribute(datos, 3, true);
}

// ---------- las cosas: cabezas y complementos, cada uno una sola malla con sus colores ----------

/** Varias formas en una, cada una de su color: así cada cosa que lleva alguien es un solo dibujo. */
export function unirColor(piezas: [THREE.BufferGeometry, string][]): THREE.BufferGeometry {
 const pos: number[] = [], nor: number[] = [], col: number[] = [];
 for (const [g, hex] of piezas) {
  const s = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex);
  pos.push(...(s.getAttribute('position').array as Float32Array)); nor.push(...(s.getAttribute('normal').array as Float32Array));
  for (let i = 0; i < s.getAttribute('position').count; i++) col.push(c.r, c.g, c.b);
  if (s !== g) s.dispose();
  g.dispose();
 }
 const r = new THREE.BufferGeometry();
 r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
 r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
 r.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
 return r;
}
const esfera = (r: number, p: V3, escala: V3 = [1, 1, 1], hasta = Math.PI) => new THREE.SphereGeometry(r, 14, 9, 0, 2 * Math.PI, 0, hasta).scale(...escala).translate(...p);
const caja = (x: number, y: number, z: number, p: V3) => new THREE.BoxGeometry(x, y, z).translate(...p);

// Medidas desde el hueso de la cabeza (a 1,47 m): el cráneo es una bola de unos 10 cm de radio con el centro a (0,01, 0,18). Miran a +x.
const OJOS: [THREE.BufferGeometry, string][] = [-1, 1].map(s => [esfera(0.0105, [0.095, 0.186, s * 0.036], [0.7, 1.15, 1]), CRISTAL]);
const cara = (): [THREE.BufferGeometry, string][] => [...OJOS.map(([g, c]): [THREE.BufferGeometry, string] => [g.clone(), c]), [caja(0.012, 0.006, 0.034, [0.092, 0.083, 0]), CRISTAL]];
/** El casquete del pelo: media esfera echada hacia atrás, con la frente despejada. */
const casquete = (r = 0.106, atras = 0.5): THREE.BufferGeometry => esfera(r, [0, 0, 0], [1, 1, 1], Math.PI * 0.56).rotateZ(atras).translate(0.004, 0.178, 0);
export const CABEZAS: readonly { nombre: string; piezas: (pelo: string) => [THREE.BufferGeometry, string][] }[] = [
 { nombre: 'corto', piezas: pelo => [[casquete(), pelo]] },
 { nombre: 'melena', piezas: pelo => [[casquete(0.107), pelo], [esfera(0.1, [-0.052, 0.07, 0], [0.72, 1.45, 1.1]), pelo]] },
 { nombre: 'mono', piezas: pelo => [[casquete(), pelo], [esfera(0.045, [-0.07, 0.285, 0]), pelo]] },
 { nombre: 'gorro', piezas: () => [[esfera(0.112, [0.004, 0.195, 0], [1, 1, 1], Math.PI / 2), TINTA], [new THREE.CylinderGeometry(0.115, 0.115, 0.03, 16).translate(0.004, 0.2, 0), CANTO]] },
 { nombre: 'gorra', piezas: pelo => [[esfera(0.108, [0.004, 0.192, 0], [1, 0.95, 1], Math.PI / 2), CIELO], [new THREE.CylinderGeometry(0.075, 0.075, 0.012, 14).scale(1.25, 1, 1).translate(0.108, 0.198, 0), CIELO], [esfera(0.102, [-0.014, 0.16, 0], [1, 0.85, 1.02]), pelo]] },
 { nombre: 'coleta', piezas: pelo => [[casquete(), pelo], [new THREE.CapsuleGeometry(0.027, 0.15, 3, 8).rotateZ(-0.35).translate(-0.13, 0.15, 0), pelo]] },
 { nombre: 'rapado', piezas: () => [] },
];
const PELOS = [CRISTAL, TINTA, CIELO, CANTO, CRISTAL, '#ffffff'];

/** Hacia dónde cae el brazo izquierdo tal como se modela: lo que cuelga de esa mano se hace mirando ahí. */
const colgarI = (g: THREE.BufferGeometry) => g.rotateX(ABIERTOS);
export const COMPLEMENTOS: readonly { nombre: string; hueso: string; piezas: () => [THREE.BufferGeometry, string][] }[] = [
 { nombre: 'nada', hueso: 'pecho', piezas: () => [] },
 { nombre: 'mochila', hueso: 'pecho', piezas: () => [[caja(0.15, 0.34, 0.26, [-0.17, 0.02, 0]), TINTA], [caja(0.04, 0.13, 0.19, [-0.255, -0.05, 0]), CIELO], [caja(0.16, 0.05, 0.27, [-0.17, 0.2, 0]), CRISTAL]] },
 { nombre: 'bolso', hueso: 'pelvis', piezas: () => [[caja(0.26, 0.2, 0.09, [0.02, -0.02, -0.2]), TINTA], [caja(0.27, 0.06, 0.1, [0.02, 0.06, -0.2]), CRISTAL]] },
 { nombre: 'bolsa', hueso: 'manoI', piezas: () => [[colgarI(caja(0.24, 0.26, 0.09, [0.02, -0.25, 0])), '#ffffff'], [colgarI(caja(0.245, 0.07, 0.095, [0.02, -0.2, 0])), CANTO], [colgarI(caja(0.012, 0.09, 0.012, [0.02, -0.075, 0])), TINTA]] },
 { nombre: 'movil', hueso: 'manoI', piezas: () => [[colgarI(caja(0.012, 0.14, 0.068, [0.03, -0.06, 0])), CRISTAL]] },
 { nombre: 'rinonera', hueso: 'pelvis', piezas: () => [[caja(0.09, 0.1, 0.22, [0.12, 0.05, 0]), CIELO]] },
];

// ---------- quién es cada cual ----------

/** `talla`, lo alto (1 es 1,75 m), y `ancho`, lo corpulento. */
export const SILUETAS: readonly { nombre: string; talla: number; ancho: number }[] = [
 { nombre: 'media', talla: 1, ancho: 1 },
 { nombre: 'esbelta', talla: 1.05, ancho: 0.9 },
 { nombre: 'ancha', talla: 0.97, ancho: 1.17 },
 { nombre: 'menuda', talla: 0.89, ancho: 0.97 },
];
const SUELTAS = { codo: 18, abre: 7, nuca: 0, manos: 'sueltas' } as const;
export const ANDARES: readonly (Andar & { nombre: string; lleva?: string })[] = [
 { nombre: 'normal', zancada: 1, brazos: 22, hombros: 7, cadera: 6, rebote: 0.012, tronco: 3, ...SUELTAS },
 { nombre: 'decidido', zancada: 1.12, brazos: 34, hombros: 10, cadera: 7, rebote: 0.016, tronco: 7, ...SUELTAS, codo: 30 },
 { nombre: 'bolsillos', zancada: 0.93, brazos: 0, codo: 0, abre: 0, hombros: 11, cadera: 5, rebote: 0.01, tronco: 5, nuca: -4, manos: 'bolsillos' },
 { nombre: 'paseante', zancada: 0.84, brazos: 0, codo: 0, abre: 0, hombros: 3, cadera: 4, rebote: 0.006, tronco: 9, nuca: 3, manos: 'espalda' },
 { nombre: 'movil', zancada: 0.88, brazos: 14, hombros: 4, cadera: 4, rebote: 0.008, tronco: 6, ...SUELTAS, nuca: -24, manos: 'movil', lleva: 'movil' },
 { nombre: 'cargado', zancada: 0.92, brazos: 18, hombros: 5, cadera: 8, rebote: 0.012, tronco: 4, ...SUELTAS, manos: 'bolsa', lleva: 'bolsa' },
 { nombre: 'saltarin', zancada: 1.04, brazos: 30, hombros: 8, cadera: 10, rebote: 0.03, tronco: 1, ...SUELTAS, codo: 10, abre: 10, nuca: 4 },
];

export type Figura = { silueta: number; talla: number; ancho: number; atuendo: number; cabeza: number; pelo: number; complemento: number; andar: number };
/** Un número cualquiera, siempre el mismo para el mismo par: reparte los rasgos sin que vayan a juego. */
const azar = (n: number, sal: number) => { let x = (n + 1) * 374761393 + sal * 668265263; x = (x ^ (x >>> 13)) * 1274126177; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
/** La figura del transeúnte `n`: siempre la misma, y distinta de la de sus vecinos de número. */
export function figuraDe(n: number): Figura {
 const de = (k: number, sal: number) => Math.floor(azar(n, sal) * k);
 // La silueta y la ropa van por turno, para que en un grupo de 9 salgan todas; lo demás, a suertes.
 const silueta = n % SILUETAS.length, s = SILUETAS[silueta], andar = (n * 3 + de(2, 5)) % ANDARES.length, lleva = ANDARES[andar].lleva;
 const complemento = lleva ? COMPLEMENTOS.findIndex(c => c.nombre === lleva) : [0, 1, 2, 5, 0, 1][de(6, 2)];
 return {
  silueta, talla: s.talla * (1 + G.talla * (azar(n, 1) * 2 - 1)), ancho: s.ancho * (1 + G.talla * (azar(n, 6) * 2 - 1)),
  atuendo: (n * 5 + 1) % ATUENDOS.length, cabeza: de(CABEZAS.length, 3), pelo: de(PELOS.length, 4), complemento, andar,
 };
}

/** Todo lo que comparte la gente de una escena. Se hace una vez, a partir de la malla del muñeco; cada forma, la primera vez que alguien la lleva. */
export class Figuras {
 /** El material de todos los cuerpos y el de todo lo que llevan: los colores van en los vértices. */
 readonly material = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: dosTonos(), vertexColors: true, transparent: true });
 readonly cosas = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: dosTonos(), vertexColors: true });
 private vestidos = new Map<number, THREE.BufferGeometry>();
 private cabezas = new Map<string, THREE.BufferGeometry>();
 private complementos = new Map<number, THREE.BufferGeometry | null>();
 private sueltas = new Map<string, THREE.BufferGeometry>();
 private ropas = new Map<string, THREE.BufferGeometry>();
 private base: THREE.BufferGeometry;

 constructor(base: THREE.BufferGeometry) { this.base = base; }

 /** La malla de todos con la ropa `atuendo`: comparte vértices, pesos y triángulos con la base, y solo añade sus colores. */
 vestido(atuendo: number): THREE.BufferGeometry {
  let g = this.vestidos.get(atuendo);
  if (!g) this.vestidos.set(atuendo, g = this.conColores(ATUENDOS[atuendo]));
  return g;
 }

 private conColores(a: Atuendo): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setIndex(this.base.getIndex());
  for (const n of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(n, this.base.getAttribute(n));
  g.setAttribute('color', colorDeAtuendo(this.base, a));
  return g;
 }

 /** La malla de todos, sin ropa. */
 get lisa(): THREE.BufferGeometry { return this.base; }

 /** La malla de todos con la ropa de una skin (calle/atuendo.ts): una por `clave`, y `hacer` solo se llama la primera vez. */
 ropa(clave: string, hacer: () => Atuendo): THREE.BufferGeometry {
  let g = this.ropas.get(clave);
  if (!g) this.ropas.set(clave, g = this.conColores(hacer()));
  return g;
 }

 /** El pelo o el gorro y la cara, para colgar del hueso de la cabeza. */
 cabeza(cual: number, pelo: number): THREE.BufferGeometry {
  const k = `${cual}:${pelo}`;
  let g = this.cabezas.get(k);
  if (!g) this.cabezas.set(k, g = unirColor([...CABEZAS[cual].piezas(PELOS[pelo]), ...cara()]));
  return g;
 }

 /** Lo que lleva encima y de qué hueso cuelga; null si no lleva nada. */
 complemento(cual: number): { geometria: THREE.BufferGeometry; hueso: string } | null {
  if (!this.complementos.has(cual)) { const p = COMPLEMENTOS[cual].piezas(); this.complementos.set(cual, p.length ? unirColor(p) : null); }
  const g = this.complementos.get(cual);
  return g ? { geometria: g, hueso: COMPLEMENTOS[cual].hueso } : null;
 }

 /** Una forma suelta que comparten todos (el móvil, la porra, la gorra…): `hacer` solo se llama la primera vez. */
 suelta(nombre: string, hacer: () => [THREE.BufferGeometry, string][]): THREE.BufferGeometry {
  let g = this.sueltas.get(nombre);
  if (!g) this.sueltas.set(nombre, g = unirColor(hacer()));
  return g;
 }

 /** Cuántas formas hay hechas: no crece con la gente que pasa, solo con las combinaciones que salen. */
 get formas(): number { return this.vestidos.size + this.ropas.size + this.cabezas.size + [...this.complementos.values()].filter(Boolean).length + this.sueltas.size; }

 dispose(): void {
  // Los vestidos comparten con la base todo menos el color: se suelta solo eso.
  for (const g of [...this.vestidos.values(), ...this.ropas.values()]) g.dispose();
  for (const g of [...this.cabezas.values(), ...this.complementos.values(), ...this.sueltas.values()]) g?.dispose();
  this.material.dispose(); this.cosas.dispose();
 }
}

/** Lo que comparte la gente que sale del mismo muñeco: se hace la primera vez que se pide. */
const DE = new WeakMap<Muneco, Figuras>();
export function figurasDe(jugador: Muneco): Figuras {
 let f = DE.get(jugador);
 if (!f) DE.set(jugador, f = new Figuras(jugador.geometria));
 return f;
}
