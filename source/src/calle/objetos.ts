// Objetos pegables (señales, farolas y semáforos) unidos en pocas geometrías por trozo.
// Cada parte en la que se puede pegar queda anotada como un tramo de triángulos con su id y su nombre.
import * as THREE from 'three';
import type { Farola, Pegable, Punto, Semaforo, Senal } from '../../datos/lib/tipos.ts';
import { type Atlas, type Diseno, contorno, disenoCara } from './caras.ts';
import { LLANO, type Terreno } from './terreno.ts';

export type Tramo = { desde: number; hasta: number; id: string; parte: string };
export type TrozoObjetos = {
 cuerpo: THREE.BufferGeometry;  // grupo 0: blanco · grupo 1: tinta
 caras: THREE.BufferGeometry;   // caras de las señales, con UV del atlas
 luces: THREE.BufferGeometry;   // lentes y muñecos, con UV de la máscara y atributo «canal»
 tramosCuerpo: Tramo[];
 tramosCaras: Tramo[];
};

// Medidas (maqueta v2)
export const SEGMENTOS = 12;
export const PLACA = { arriba: 2.45, hueco: 0.05, grueso: 0.03, separacion: 0.02, cara: 0.052, sueloMinimo: 0.9 };
export const POSTE_SENAL = 0.038;
export const FAROLA = { rBase: 0.15, base: 0.55, rColumna: 0.07, columna: 3.7, farol: [0.3, 0.45, 0.3], yFarol: 3.95, rRemate: 0.3, remate: 0.28, yRemate: 4.31 };
export const SEMAFORO = { r: 0.055, alto: 3.45 };
export const COCHES = { caja: [0.3, 0.92, 0.24], y: 2.95, fuera: 0.17, brazo: [0.06, 0.06, 0.14], rLente: 0.095, lente: 0.122, visera: [0.25, 0.025, 0.13], fueraVisera: 0.18, subeVisera: 0.115 };
export const PEATONES = { caja: [0.3, 0.62, 0.2], y: 2.15, fuera: 0.14, muneco: 0.22, dy: 0.14, delante: 0.102 };
export const PULSADOR = { caja: [0.13, 0.22, 0.1], y: 1.1, fuera: 0.1 };
// Canales de luz: 0 rojo, 1 ámbar, 2 verde (coches) · 3 muñeco rojo, 4 muñeco verde (peatones)
const LUCES_COCHES: [dy: number, canal: number][] = [[0.28, 0], [0, 1], [-0.28, 2]];
const LUCES_PEATONES: [dy: number, canal: number][] = [[PEATONES.dy, 3], [-PEATONES.dy, 4]];
const CELDA_MASCARA = [0, 0, 0, 1, 2]; // celda de la máscara por canal: 0 lente, 1 muñeco parado, 2 muñeco andando

/** Placas de arriba abajo: la primera con el borde superior a 2,45 m y 5 cm entre ellas; si la pila bajaría de 0,9 m, sube entera. */
export function disponerPlacas(s: Senal): { y: number; diseno: Diseno }[] {
 const disenos = s.placas.map(p => disenoCara(p.codigo, p.descripcion));
 const total = disenos.reduce((a, d) => a + d.alto, 0) + PLACA.hueco * Math.max(0, disenos.length - 1);
 let arriba = Math.max(PLACA.arriba, PLACA.sueloMinimo + total);
 return disenos.map(diseno => {
  const y = arriba - diseno.alto / 2;
  arriba -= diseno.alto + PLACA.hueco;
  return { y, diseno };
 });
}

/**
 * Geometría base sin índice (cilindro, caja, placa, cara, lente…), creada una sola vez por medidas.
 * Cada pieza la copia colocada en su sitio con las mismas operaciones que BufferGeometry.applyMatrix4,
 * así que sale bit a bit igual que crear, colocar y fundir una geometría por pieza, pero mucho antes.
 */
type Plantilla = { pos: Float32Array; nor: Float32Array; uv: Float32Array; canal: number; vertices: number };
type Pieza = { partes: [Plantilla, THREE.Matrix4][]; id?: string; parte?: string };

const plantillas = new Map<string, Plantilla>();
function plantilla(clave: string, crear: () => THREE.BufferGeometry, canal = 0): Plantilla {
 let p = plantillas.get(clave);
 if (!p) {
  const g0 = crear(), g = g0.index ? g0.toNonIndexed() : g0;
  const array = (n: string) => g.getAttribute(n).array as Float32Array;
  p = { pos: array('position'), nor: array('normal'), uv: array('uv'), canal, vertices: g.getAttribute('position').count };
  g0.dispose();
  g.dispose();
  plantillas.set(clave, p);
 }
 return p;
}

const dir = (r: number): Punto => [Math.sin(r), Math.cos(r)];
const matriz = (x: number, y: number, z: number, ry = 0, rx = 0) =>
 new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(1, 1, 1));
const una = (pl: Plantilla, m: THREE.Matrix4, id?: string, parte?: string): Pieza => ({ partes: [[pl, m]], id, parte });

/** Cilindro sin tapa inferior, de y0 a y0 + h. */
function cilindro(r: number, h: number, x: number, y0: number, z: number): [Plantilla, THREE.Matrix4][] {
 return [
  [plantilla(`cilindro:${r}:${h}`, () => new THREE.CylinderGeometry(r, r, h, SEGMENTOS, 1, true)), matriz(x, y0 + h / 2, z)],
  [plantilla(`circulo:${r}:${SEGMENTOS}`, () => new THREE.CircleGeometry(r, SEGMENTOS)), matriz(x, y0 + h, z, 0, -Math.PI / 2)],
 ];
}

const caja = ([w, h, d]: number[], x: number, y: number, z: number, ry: number, id?: string, parte?: string): Pieza =>
 una(plantilla(`caja:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)), matriz(x, y, z, ry), id, parte);

function forma(d: Diseno): THREE.Shape {
 return new THREE.Shape(contorno(d).map(([x, y]) => new THREE.Vector2(x, y)));
}

/** Cambia las UV [0, 1] de una geometría al rectángulo [u0, v0, u1, v1]. */
function uvA(geo: THREE.BufferGeometry, [u0, v0, u1, v1]: number[], desdeForma?: Diseno): THREE.BufferGeometry {
 const uv = geo.getAttribute('uv'), pos = geo.getAttribute('position');
 for (let i = 0; i < uv.count; i++) {
  const u = desdeForma ? pos.getX(i) / desdeForma.ancho + 0.5 : uv.getX(i);
  const v = desdeForma ? pos.getY(i) / desdeForma.alto + 0.5 : uv.getY(i);
  uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
 }
 return geo;
}

function vacia(canal: boolean): THREE.BufferGeometry {
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
 g.setAttribute('normal', new THREE.Float32BufferAttribute([], 3));
 g.setAttribute('uv', new THREE.Float32BufferAttribute([], 2));
 if (canal) g.setAttribute('canal', new THREE.Float32BufferAttribute([], 1));
 return g;
}

const triangulos = (p: Pieza) => p.partes.reduce((a, [pl]) => a + pl.vertices, 0) / 3;

/** Un tramo por cada parte pegable (las piezas seguidas de la misma parte, juntas), contando triángulos desde 0. */
function tramosDe(piezas: Pieza[]): { tramos: Tramo[]; triangulos: number } {
 const tramos: Tramo[] = [];
 let n = 0;
 for (const p of piezas) {
  const t = triangulos(p);
  if (p.id && p.parte) {
   const ultimo = tramos[tramos.length - 1];
   if (ultimo && ultimo.id === p.id && ultimo.parte === p.parte && ultimo.hasta === n) ultimo.hasta += t;
   else tramos.push({ desde: n, hasta: n + t, id: p.id, parte: p.parte });
  }
  n += t;
 }
 return { tramos, triangulos: n };
}

const _v = new THREE.Vector3(), _normal = new THREE.Matrix3();
/** Copia las piezas, en orden y colocadas, en una sola geometría. */
function unir(piezas: Pieza[], canal = false): THREE.BufferGeometry {
 const vertices = piezas.reduce((a, p) => a + triangulos(p) * 3, 0);
 if (!vertices) return vacia(canal);
 const pos = new Float32Array(vertices * 3), nor = new Float32Array(vertices * 3), uv = new Float32Array(vertices * 2);
 const can = canal ? new Float32Array(vertices) : null;
 let v = 0;
 for (const p of piezas)
  for (const [pl, m] of p.partes) {
   _normal.getNormalMatrix(m);
   for (let i = 0, k = 0, o = v * 3; i < pl.vertices; i++, k += 3, o += 3) {
    _v.set(pl.pos[k], pl.pos[k + 1], pl.pos[k + 2]).applyMatrix4(m);
    pos[o] = _v.x; pos[o + 1] = _v.y; pos[o + 2] = _v.z;
    _v.set(pl.nor[k], pl.nor[k + 1], pl.nor[k + 2]).applyNormalMatrix(_normal);
    nor[o] = _v.x; nor[o + 1] = _v.y; nor[o + 2] = _v.z;
   }
   uv.set(pl.uv, v * 2);
   can?.fill(pl.canal, v, v + pl.vertices);
   v += pl.vertices;
  }
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
 g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
 g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
 if (can) g.setAttribute('canal', new THREE.BufferAttribute(can, 1));
 return g;
}

/** En cuesta, lo que los postes siguen por debajo del suelo de su centro, para que no se vea un hueco en su lado bajo. */
const ENTERRADO = 0.12;

type Destino = { blanco: Pieza[]; tinta: Pieza[]; caras: Pieza[]; luces: Pieza[] };

function senal(s: Senal, atlas: Atlas, d: Destino, h: number, pie: number) {
 const [x, z] = s.p, f = dir(s.rumbo);
 const placas = disponerPlacas(s);
 if (s.soporte === 'poste' && placas.length) {
  const alto = placas[0].y + placas[0].diseno.alto / 2 + PLACA.hueco;
  d.blanco.push({ partes: cilindro(POSTE_SENAL, alto + pie, x, h - pie, z), id: s.id, parte: 'poste' });
 }
 placas.forEach(({ y: sobreSuelo, diseno }, i) => {
  const y = h + sobreSuelo;
  const parte = `placa:${i}`, medidas = `${diseno.forma}:${diseno.ancho}:${diseno.alto}`, celda = atlas.celda(diseno);
  const atras = plantilla(`placa:${medidas}`, () => new THREE.ExtrudeGeometry(forma(diseno), { depth: PLACA.grueso, bevelEnabled: false }));
  d.blanco.push(una(atras, matriz(x + f[0] * PLACA.separacion, y, z + f[1] * PLACA.separacion, s.rumbo), s.id, parte));
  const cara = plantilla(`cara:${medidas}:${celda.join(':')}`, () => uvA(new THREE.ShapeGeometry(forma(diseno)), celda, diseno));
  d.caras.push(una(cara, matriz(x + f[0] * PLACA.cara, y, z + f[1] * PLACA.cara, s.rumbo), s.id, parte));
 });
}

function farola(o: Farola, d: Destino, h: number, pie: number) {
 const [x, z] = o.p;
 d.blanco.push({ partes: cilindro(FAROLA.rBase, FAROLA.base + pie, x, h - pie, z), id: o.id, parte: 'base' });
 d.blanco.push({ partes: cilindro(FAROLA.rColumna, FAROLA.columna - FAROLA.base, x, h + FAROLA.base, z), id: o.id, parte: 'columna' });
 d.blanco.push(caja(FAROLA.farol, x, h + FAROLA.yFarol, z, Math.PI / 4));
 const remate = plantilla(`cono:${FAROLA.rRemate}:${FAROLA.remate}`, () => new THREE.ConeGeometry(FAROLA.rRemate, FAROLA.remate, 4));
 d.tinta.push(una(remate, matriz(x, h + FAROLA.yRemate, z, Math.PI / 4)));
}

/** Lente (círculo) o muñeco (cuadrado) con las UV de su celda de la máscara y su canal. */
function luz(forma: 'lente' | 'muneco', canal: number, x: number, y: number, z: number, r: number): Pieza {
 const k = CELDA_MASCARA[canal];
 const crear = () => uvA(forma === 'lente' ? new THREE.CircleGeometry(COCHES.rLente, 16) : new THREE.PlaneGeometry(PEATONES.muneco, PEATONES.muneco), [k / 3, 0, (k + 1) / 3, 1]);
 return una(plantilla(`${forma}:${canal}`, crear, canal), matriz(x, y, z, r));
}

function semaforo(s: Semaforo, d: Destino, h: number, pie: number) {
 const [x, z] = s.p;
 d.blanco.push({ partes: cilindro(SEMAFORO.r, SEMAFORO.alto + pie, x, h - pie, z), id: s.id, parte: 'poste' });
 if (s.coches !== null) {
  const r = s.coches, f = dir(r), cx = x + f[0] * COCHES.fuera, cz = z + f[1] * COCHES.fuera;
  d.tinta.push(caja(COCHES.caja, cx, h + COCHES.y, cz, r, s.id, 'coches'));
  d.blanco.push(caja(COCHES.brazo, x + f[0] * 0.06, h + COCHES.y, z + f[1] * 0.06, r));
  for (const [dy, canal] of LUCES_COCHES) {
   d.luces.push(luz('lente', canal, cx + f[0] * COCHES.lente, h + COCHES.y + dy, cz + f[1] * COCHES.lente, r));
   d.tinta.push(caja(COCHES.visera, cx + f[0] * COCHES.fueraVisera, h + COCHES.y + dy + COCHES.subeVisera, cz + f[1] * COCHES.fueraVisera, r));
  }
 }
 if (s.peatones !== null) {
  const r = s.peatones, f = dir(r), cx = x + f[0] * PEATONES.fuera, cz = z + f[1] * PEATONES.fuera;
  d.tinta.push(caja(PEATONES.caja, cx, h + PEATONES.y, cz, r, s.id, 'peatones'));
  for (const [dy, canal] of LUCES_PEATONES)
   d.luces.push(luz('muneco', canal, cx + f[0] * PEATONES.delante, h + PEATONES.y + dy, cz + f[1] * PEATONES.delante, r));
 }
 if (s.pulsador) {
  const r = s.peatones ?? s.coches ?? 0, f = dir(r);
  d.blanco.push(caja(PULSADOR.caja, x + f[0] * PULSADOR.fuera, h + PULSADOR.y, z + f[1] * PULSADOR.fuera, r, s.id, 'pulsador'));
 }
}

/** Todas las piezas de los objetos dados, unidas en cuerpo (blanco + tinta), caras y luces. */
export function construirObjetos(pegables: Pegable[], atlas: Atlas, t: Terreno = LLANO): TrozoObjetos {
 const d: Destino = { blanco: [], tinta: [], caras: [], luces: [] }, pie = t.llano ? 0 : ENTERRADO;
 for (const o of pegables) {
  const h = t.cota(o.p[0], o.p[1]);
  if (o.tipo === 'senal') senal(o, atlas, d, h, pie);
  else if (o.tipo === 'farola') farola(o, d, h, pie);
  else semaforo(o, d, h, pie);
 }
 const blanco = tramosDe(d.blanco), tinta = tramosDe(d.tinta);
 const cuerpo = unir([...d.blanco, ...d.tinta]);
 cuerpo.addGroup(0, blanco.triangulos * 3, 0);
 cuerpo.addGroup(blanco.triangulos * 3, tinta.triangulos * 3, 1);
 const tramosTinta = tinta.tramos.map(t => ({ ...t, desde: t.desde + blanco.triangulos, hasta: t.hasta + blanco.triangulos }));
 return { cuerpo, caras: unir(d.caras), luces: unir(d.luces, true), tramosCuerpo: [...blanco.tramos, ...tramosTinta], tramosCaras: tramosDe(d.caras).tramos };
}
