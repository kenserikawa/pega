// COPIA DE REFERENCIA (no se usa en la web): los objetos tal como se montaban antes de la carga rápida, para comprobar que los nuevos salen igual bit a bit.
// Objetos pegables (señales, farolas y semáforos) unidos en pocas geometrías por trozo.
// Cada parte en la que se puede pegar queda anotada como un tramo de triángulos con su id y su nombre.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Farola, Pegable, Punto, Semaforo, Senal } from '../../../datos/lib/tipos.ts';
import { type Atlas, type Diseno, contorno, disenoCara } from '../../calle/caras.ts';

export type Tramo = { desde: number; hasta: number; id: string; parte: string };
export type TrozoObjetos = {
 cuerpo: THREE.BufferGeometry;  // grupo 0: blanco · grupo 1: tinta
 caras: THREE.BufferGeometry;   // caras de las señales, con UV del atlas
 luces: THREE.BufferGeometry;   // lentes y muñecos, con UV de la máscara y atributo «canal»
 tramosCuerpo: Tramo[];
 tramosCaras: Tramo[];
};

// Medidas (maqueta v2)
const SEGMENTOS = 12;
const PLACA = { arriba: 2.45, hueco: 0.05, grueso: 0.03, separacion: 0.02, cara: 0.052, sueloMinimo: 0.9 };
const POSTE_SENAL = 0.038;
const FAROLA = { rBase: 0.15, base: 0.55, rColumna: 0.07, columna: 3.7, farol: [0.3, 0.45, 0.3], yFarol: 3.95, rRemate: 0.3, remate: 0.28, yRemate: 4.31 };
const SEMAFORO = { r: 0.055, alto: 3.45 };
const COCHES = { caja: [0.3, 0.92, 0.24], y: 2.95, fuera: 0.17, brazo: [0.06, 0.06, 0.14], rLente: 0.095, lente: 0.122, visera: [0.25, 0.025, 0.13], fueraVisera: 0.18, subeVisera: 0.115 };
const PEATONES = { caja: [0.3, 0.62, 0.2], y: 2.15, fuera: 0.14, muneco: 0.22, dy: 0.14, delante: 0.102 };
const PULSADOR = { caja: [0.13, 0.22, 0.1], y: 1.1, fuera: 0.1 };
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

type Pieza = { geo: THREE.BufferGeometry; id?: string; parte?: string };

const dir = (r: number): Punto => [Math.sin(r), Math.cos(r)];
const matriz = (x: number, y: number, z: number, ry = 0, rx = 0) =>
 new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(1, 1, 1));

function colocar(geo: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
 const g = geo.index ? geo.toNonIndexed() : geo.clone();
 geo.dispose();
 return g.applyMatrix4(m);
}

/** Cilindro sin tapa inferior, de y0 a y0 + h. */
function cilindro(r: number, h: number, x: number, y0: number, z: number): THREE.BufferGeometry {
 const lado = colocar(new THREE.CylinderGeometry(r, r, h, SEGMENTOS, 1, true), matriz(x, y0 + h / 2, z));
 const tapa = colocar(new THREE.CircleGeometry(r, SEGMENTOS), matriz(x, y0 + h, z, 0, -Math.PI / 2));
 return unirGeometrias([lado, tapa]);
}

const caja = ([w, h, d]: number[], x: number, y: number, z: number, ry: number) => colocar(new THREE.BoxGeometry(w, h, d), matriz(x, y, z, ry));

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

function conCanal(geo: THREE.BufferGeometry, canal: number): THREE.BufferGeometry {
 geo.setAttribute('canal', new THREE.Float32BufferAttribute(new Array(geo.getAttribute('position').count).fill(canal), 1));
 return geo;
}

function unirGeometrias(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
 const g = mergeGeometries(geos, false);
 if (!g) throw new Error('No se pudieron unir las geometrías de los objetos');
 for (const x of geos) x.dispose();
 return g;
}

function vacia(canal: boolean): THREE.BufferGeometry {
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
 g.setAttribute('normal', new THREE.Float32BufferAttribute([], 3));
 g.setAttribute('uv', new THREE.Float32BufferAttribute([], 2));
 if (canal) g.setAttribute('canal', new THREE.Float32BufferAttribute([], 1));
 return g;
}

/** Une las piezas en orden y anota un tramo por cada parte pegable (las piezas seguidas de la misma parte, juntas). */
function unir(piezas: Pieza[], canal = false): { geo: THREE.BufferGeometry; tramos: Tramo[]; triangulos: number } {
 const tramos: Tramo[] = [];
 let n = 0;
 for (const p of piezas) {
  const t = p.geo.getAttribute('position').count / 3;
  if (p.id && p.parte) {
   const ultimo = tramos[tramos.length - 1];
   if (ultimo && ultimo.id === p.id && ultimo.parte === p.parte && ultimo.hasta === n) ultimo.hasta += t;
   else tramos.push({ desde: n, hasta: n + t, id: p.id, parte: p.parte });
  }
  n += t;
 }
 return { geo: piezas.length ? unirGeometrias(piezas.map(p => p.geo)) : vacia(canal), tramos, triangulos: n };
}

type Destino = { blanco: Pieza[]; tinta: Pieza[]; caras: Pieza[]; luces: Pieza[] };

function senal(s: Senal, atlas: Atlas, d: Destino) {
 const [x, z] = s.p, f = dir(s.rumbo);
 const placas = disponerPlacas(s);
 if (s.soporte === 'poste' && placas.length) {
  const alto = placas[0].y + placas[0].diseno.alto / 2 + PLACA.hueco;
  d.blanco.push({ geo: cilindro(POSTE_SENAL, alto, x, 0, z), id: s.id, parte: 'poste' });
 }
 placas.forEach(({ y, diseno }, i) => {
  const parte = `placa:${i}`;
  const atras = new THREE.ExtrudeGeometry(forma(diseno), { depth: PLACA.grueso, bevelEnabled: false });
  d.blanco.push({ geo: colocar(atras, matriz(x + f[0] * PLACA.separacion, y, z + f[1] * PLACA.separacion, s.rumbo)), id: s.id, parte });
  const cara = uvA(new THREE.ShapeGeometry(forma(diseno)), atlas.celda(diseno), diseno);
  d.caras.push({ geo: colocar(cara, matriz(x + f[0] * PLACA.cara, y, z + f[1] * PLACA.cara, s.rumbo)), id: s.id, parte });
 });
}

function farola(o: Farola, d: Destino) {
 const [x, z] = o.p;
 d.blanco.push({ geo: cilindro(FAROLA.rBase, FAROLA.base, x, 0, z), id: o.id, parte: 'base' });
 d.blanco.push({ geo: cilindro(FAROLA.rColumna, FAROLA.columna - FAROLA.base, x, FAROLA.base, z), id: o.id, parte: 'columna' });
 d.blanco.push({ geo: caja(FAROLA.farol, x, FAROLA.yFarol, z, Math.PI / 4) });
 d.tinta.push({ geo: colocar(new THREE.ConeGeometry(FAROLA.rRemate, FAROLA.remate, 4), matriz(x, FAROLA.yRemate, z, Math.PI / 4)) });
}

function luz(geo: THREE.BufferGeometry, canal: number, x: number, y: number, z: number, r: number): Pieza {
 const k = CELDA_MASCARA[canal];
 return { geo: conCanal(colocar(uvA(geo, [k / 3, 0, (k + 1) / 3, 1]), matriz(x, y, z, r)), canal) };
}

function semaforo(s: Semaforo, d: Destino) {
 const [x, z] = s.p;
 d.blanco.push({ geo: cilindro(SEMAFORO.r, SEMAFORO.alto, x, 0, z), id: s.id, parte: 'poste' });
 if (s.coches !== null) {
  const r = s.coches, f = dir(r), cx = x + f[0] * COCHES.fuera, cz = z + f[1] * COCHES.fuera;
  d.tinta.push({ geo: caja(COCHES.caja, cx, COCHES.y, cz, r), id: s.id, parte: 'coches' });
  d.blanco.push({ geo: caja(COCHES.brazo, x + f[0] * 0.06, COCHES.y, z + f[1] * 0.06, r) });
  for (const [dy, canal] of LUCES_COCHES) {
   d.luces.push(luz(new THREE.CircleGeometry(COCHES.rLente, 16), canal, cx + f[0] * COCHES.lente, COCHES.y + dy, cz + f[1] * COCHES.lente, r));
   d.tinta.push({ geo: caja(COCHES.visera, cx + f[0] * COCHES.fueraVisera, COCHES.y + dy + COCHES.subeVisera, cz + f[1] * COCHES.fueraVisera, r) });
  }
 }
 if (s.peatones !== null) {
  const r = s.peatones, f = dir(r), cx = x + f[0] * PEATONES.fuera, cz = z + f[1] * PEATONES.fuera;
  d.tinta.push({ geo: caja(PEATONES.caja, cx, PEATONES.y, cz, r), id: s.id, parte: 'peatones' });
  for (const [dy, canal] of LUCES_PEATONES)
   d.luces.push(luz(new THREE.PlaneGeometry(PEATONES.muneco, PEATONES.muneco), canal, cx + f[0] * PEATONES.delante, PEATONES.y + dy, cz + f[1] * PEATONES.delante, r));
 }
 if (s.pulsador) {
  const r = s.peatones ?? s.coches ?? 0, f = dir(r);
  d.blanco.push({ geo: caja(PULSADOR.caja, x + f[0] * PULSADOR.fuera, PULSADOR.y, z + f[1] * PULSADOR.fuera, r), id: s.id, parte: 'pulsador' });
 }
}

/** Todas las piezas de los objetos dados, unidas en cuerpo (blanco + tinta), caras y luces. */
export function construirObjetos(pegables: Pegable[], atlas: Atlas): TrozoObjetos {
 const d: Destino = { blanco: [], tinta: [], caras: [], luces: [] };
 for (const o of pegables) {
  if (o.tipo === 'senal') senal(o, atlas, d);
  else if (o.tipo === 'farola') farola(o, d);
  else semaforo(o, d);
 }
 const blanco = unir(d.blanco), tinta = unir(d.tinta);
 const cuerpo = blanco.triangulos && tinta.triangulos ? unirGeometrias([blanco.geo, tinta.geo]) : blanco.triangulos ? blanco.geo : tinta.geo;
 cuerpo.clearGroups();
 cuerpo.addGroup(0, blanco.triangulos * 3, 0);
 cuerpo.addGroup(blanco.triangulos * 3, tinta.triangulos * 3, 1);
 const tramosTinta = tinta.tramos.map(t => ({ ...t, desde: t.desde + blanco.triangulos, hasta: t.hasta + blanco.triangulos }));
 const caras = unir(d.caras), luces = unir(d.luces, true);
 return { cuerpo, caras: caras.geo, luces: luces.geo, tramosCuerpo: [...blanco.tramos, ...tramosTinta], tramosCaras: caras.tramos };
}
