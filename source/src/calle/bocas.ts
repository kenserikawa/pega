// Las bocas de metro: el hueco en la acera, la escalera que baja hasta una reja cerrada, el murete de granito con su barandilla y el
// arco de hierro con el rombo, como las clásicas de Madrid. Dónde están y con qué se choca lo dice metro.ts. Se ven siempre, también
// desde el aire: el suelo está abierto de verdad. Solo los barrotes, que de lejos no se distinguen, salen de cerca.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { dentro } from '../../datos/lib/plano.ts';
import { dosTonos } from './estilo.ts';
import { type Boca, enBoca, type Estacion, REBORDE } from './metro.ts';
import { BLANCO, CALZADA, CRISTAL, NEGRO, SOMBRA } from './paleta.ts';
import type { Terreno } from './terreno.ts';
import { CAPA_TRAZOS } from './trazos.ts';

type Cota = (x: number, z: number) => number;

const VISTA = 90;                                                // m a los que salen los barrotes
const MURO = 0.3, MURETE = 0.45, BARANDA = 1.15;                 // m: grueso, y lo que levantan el murete y la barandilla
const PELDANO = { huella: 0.3, alto: 0.17 }, RELLANO = 0.7;      // m
const DINTEL = 0.3;                                              // m bajo la acera: de ahí para abajo, la puerta
const ARCO = { atras: 0.45, alto: 3.05, poste: 0.1 };            // m: por detrás del primer peldaño
const ROMBO = { ancho: 1.5, alto: 0.94 }, PLACA = { ancho: 1.25, alto: 0.2, y: 2.4 }, ROTULO = { ancho: 1.7, alto: 0.3 };

/** Donde empieza la escalera, en las medidas de la boca. */
const borde = (b: Boca) => b.largo / 2 - REBORDE;

/** El suelo que se quita: hasta la mitad del murete, que tapa el corte. */
export function huecoDe(b: Boca): Punto[] {
 const x = b.ancho / 2 - MURO / 2, z0 = -b.largo / 2 + MURO / 2, z1 = borde(b) + 0.05;
 return ([[-x, z0], [x, z0], [x, z1], [-x, z1]] as Punto[]).map(p => enBoca(b, p));
}

/** Junta piezas de un color cada una y las lleva a su sitio, siguiendo la cuesta. */
class Montaje {
 private piezas: { g: THREE.BufferGeometry; c: THREE.Color }[] = [];
 pon(color: string, g: THREE.BufferGeometry) { this.piezas.push({ g: g.index ? g.toNonIndexed() : g, c: new THREE.Color(color) }); }
 bloque(color: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  // Lo largo, en tramos de 1 m: así sigue la cuesta sin despegarse del suelo.
  this.pon(color, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, Math.ceil(x1 - x0), 1, Math.ceil(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
 }
 /** Una barra de a a b. */
 barra(color: string, r: number, a: [number, number, number], b: [number, number, number], caras = 4) {
  const de = new THREE.Vector3(...a), va = new THREE.Vector3(...b).sub(de), l = va.length();
  this.pon(color, new THREE.CylinderGeometry(r, r, l, caras, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), va.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2));
 }
 geometria(b: Boca, cota: Cota): THREE.BufferGeometry {
  const n = this.piezas.reduce((s, x) => s + x.g.getAttribute('position').count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const { g, c } of this.piezas) {
   pos.set(g.getAttribute('position').array, o); nor.set(g.getAttribute('normal').array, o);
   for (let i = o; i < o + g.getAttribute('position').count * 3; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; }
   o += g.getAttribute('position').count * 3;
   g.dispose();
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  r.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  r.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return asentar(r, b, cota);
 }
}

/** De las medidas de la boca al barrio, cada punto a la altura de su suelo. */
function asentar(g: THREE.BufferGeometry, b: Boca, cota: Cota): THREE.BufferGeometry {
 g.rotateY(b.rumbo);
 const p = g.getAttribute('position');
 for (let i = 0; i < p.count; i++) { const x = p.getX(i) + b.p[0], z = p.getZ(i) + b.p[1]; p.setXYZ(i, x, p.getY(i) + cota(x, z), z); }
 return g;
}

/** Cuántos peldaños caben y a cuánto queda el fondo. */
function escalera(b: Boca) {
 const z1 = borde(b), z0 = -b.largo / 2 + MURO, n = Math.floor((z1 - z0 - RELLANO) / PELDANO.huella);
 return { z0, z1, n, hondo: (n + 1) * PELDANO.alto };
}

/** La `obra` (piedra, escalera, arco y pasamanos) y la `reja` (los barrotes de la barandilla). `abierta`: sin escalera ni reja al fondo, que las pone la estación. */
export function geometriaBoca(b: Boca, cota: Cota, abierta = false): { obra: THREE.BufferGeometry; reja: THREE.BufferGeometry } {
 const o = new Montaje(), r = new Montaje(), w = b.ancho / 2, i = w - MURO, l = b.largo / 2, { z0, z1, n, hondo } = escalera(b), fondo = -hondo - (abierta ? 0.8 : 0.2);
 // El escalón de la entrada: a ras de acera, con las esquinas redondeadas.
 const losa = new THREE.Shape();
 losa.moveTo(-w, 0); losa.lineTo(w, 0); losa.bezierCurveTo(w, REBORDE * 0.8, w * 0.75, REBORDE, w * 0.45, REBORDE); losa.lineTo(-w * 0.45, REBORDE); losa.bezierCurveTo(-w * 0.75, REBORDE, -w, REBORDE * 0.8, -w, 0);
 o.pon(CALZADA, new THREE.ExtrudeGeometry(losa, { depth: 0.44, bevelEnabled: false, curveSegments: 6 }).rotateX(Math.PI / 2).translate(0, 0.04, z1));
 // Los muretes, que por dentro son las paredes de la escalera.
 for (const s of [-1, 1]) {
  o.bloque(CALZADA, s < 0 ? -w : i, s < 0 ? -i : w, fondo, MURETE, -l, z1);
  o.bloque(SOMBRA, s < 0 ? -w - 0.03 : i - 0.03, s < 0 ? -i + 0.03 : w + 0.03, MURETE, MURETE + 0.07, -l, z1 + 0.03);
 }
 o.bloque(CALZADA, -i, i, -DINTEL, MURETE, -l, z0);
 o.bloque(SOMBRA, -i, i, MURETE, MURETE + 0.07, -l, z0 + 0.03);
 if (!abierta) {
 // La escalera y el rellano.
 for (let k = 0; k < n; k++) {
  const y = -(k + 1) * PELDANO.alto, z = z1 - k * PELDANO.huella;
  o.bloque(k % 2 ? SOMBRA : BLANCO, -i, i, y - PELDANO.alto - 0.05, y, z - PELDANO.huella - 0.02, z);
 }
 o.bloque(CALZADA, -i, i, fondo, -hondo, z0, z1 - n * PELDANO.huella);
 // Al fondo, lo oscuro y la reja cerrada.
 o.bloque(CRISTAL, -i, i, fondo, -DINTEL, -l + 0.05, z0 - 0.12);
 for (let x = -i + 0.1; x < i; x += 0.16) o.barra(NEGRO, 0.016, [x, -hondo, z0 - 0.05], [x, -DINTEL, z0 - 0.05]);
 for (const y of [-hondo + 0.12, (-hondo - DINTEL) / 2]) o.barra(NEGRO, 0.03, [-i, y, z0 - 0.05], [i, y, z0 - 0.05]);
 // Los pasamanos bajan con la escalera.
 for (const s of [-1, 1]) {
  const x = s * (i - 0.09), z2 = z1 - n * PELDANO.huella;
  o.barra(NEGRO, 0.028, [x, 0.8, z1 + 0.02], [x, 0.8 - n * PELDANO.alto, z2], 6);
  o.barra(NEGRO, 0.028, [x, 0, z1 + 0.02], [x, 0.8, z1 + 0.02], 6);
  o.barra(NEGRO, 0.028, [x, -hondo, z2], [x, 0.8 - n * PELDANO.alto, z2], 6);
 }
 }
 // El arco, con sus volutas y el farolillo.
 const za = z1 - ARCO.atras, xa = w - MURO / 2, a = ARCO.poste / 2;
 for (const s of [-1, 1]) {
  o.bloque(NEGRO, s * xa - a, s * xa + a, MURETE, ARCO.alto + a, za - a, za + a);
  for (const [x, y, radio] of [[xa - 0.17, ARCO.alto - 0.15, 0.12], [ROMBO.ancho / 2 + 0.02, ARCO.alto + 0.14, 0.11]]) o.pon(NEGRO, new THREE.TorusGeometry(radio, 0.018, 4, 12, Math.PI * 1.6).rotateZ(s > 0 ? 0.3 : Math.PI * 1.1).translate(s * x, y, za));
 }
 o.barra(NEGRO, 0.04, [-xa, ARCO.alto, za], [xa, ARCO.alto, za], 6);
 o.barra(NEGRO, 0.012, [0, PLACA.y, za], [0, ARCO.alto - ROMBO.alto / 2, za]);
 const y = ARCO.alto + ROMBO.alto / 2;
 for (const [r0, r1, y0, y1] of [[0.05, 0.05, -0.04, 0.12], [0.14, 0.05, 0.12, 0.22], [0.1, 0.12, 0.22, 0.36], [0.04, 0.1, 0.36, 0.44]]) o.pon(NEGRO, new THREE.CylinderGeometry(r1, r0, y1 - y0, 8).translate(0, y + (y0 + y1) / 2, za));
 // La barandilla: el pasamanos, el travesaño y un barrote cada 16 cm.
 const x = w - MURO / 2, atras = -l + MURO / 2, bajo = MURETE + 0.07;
 for (const [p, q] of [[[-x, z1 - 0.1], [-x, atras]], [[-x, atras], [x, atras]], [[x, atras], [x, z1 - 0.1]]]) {
  for (const h of [BARANDA, bajo + 0.1]) r.barra(NEGRO, h === BARANDA ? 0.032 : 0.018, [p[0], h, p[1]], [q[0], h, q[1]]);
  const largo = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.round(largo / 0.16);
  for (let k = 0; k <= t; k++) { const u = k / t, bx = p[0] + (q[0] - p[0]) * u, bz = p[1] + (q[1] - p[1]) * u; r.barra(NEGRO, k % 6 ? 0.013 : 0.026, [bx, bajo, bz], [bx, BARANDA, bz]); }
 }
 return { obra: o.geometria(b, cota), reja: r.geometria(b, cota) };
}

// ---------- los rótulos ----------

/** La textura, en píxeles: el rombo arriba y, debajo, una fila por estación con su placa blanca y su rótulo azul. */
const W = 1024, H = 1024, DIB = { w: 512, h: 320 }, FILA = 64;
const ROJO = '#d3122c', AZUL = '#1a3fd6';
type Caja = [x: number, y: number, ancho: number, alto: number];
const placa = (k: number): Caja => [0, DIB.h + 8 + k * (FILA + 4), 400, FILA], rotulo = (k: number): Caja => [512, DIB.h + 8 + k * (FILA + 4), 362, FILA];

/** Solo en el navegador. */
export function dibujarRotulosMetro(estaciones: readonly Estacion[]): THREE.Texture {
 const lienzo = document.createElement('canvas');
 lienzo.width = W; lienzo.height = H;
 const g = lienzo.getContext('2d')!, letra = (px: number) => { g.font = `700 ${px}px Arial, Helvetica, "Liberation Sans", sans-serif`; };
 g.textAlign = 'center'; g.textBaseline = 'middle';
 const rombo = (k: number, color: string) => { g.fillStyle = color; g.beginPath(); g.moveTo(DIB.w / 2, DIB.h / 2 * (1 - k)); g.lineTo(DIB.w / 2 * (1 + k), DIB.h / 2); g.lineTo(DIB.w / 2, DIB.h / 2 * (1 + k)); g.lineTo(DIB.w / 2 * (1 - k), DIB.h / 2); g.fill(); };
 g.fillStyle = ROJO; g.fillRect(0, 0, DIB.w, DIB.h);
 rombo(0.66, BLANCO);
 g.fillStyle = AZUL; g.fillRect(DIB.w / 2 - 128, DIB.h / 2 - 42, 256, 84);
 g.fillStyle = BLANCO; letra(80); g.fillText('Metro', DIB.w / 2, DIB.h / 2 + 5, 236);
 estaciones.forEach((e, k) => {
  for (const [[x, y, w, h], fondo, tinta] of [[placa(k), BLANCO, NEGRO], [rotulo(k), AZUL, BLANCO]] as const) {
   g.fillStyle = fondo; g.fillRect(x, y, w, h);
   g.fillStyle = tinta; letra(44); g.fillText(e.nombre, x + w / 2, y + h / 2 + 3, w - 24);
  }
 });
 const t = new THREE.CanvasTexture(lienzo);
 t.colorSpace = THREE.SRGBColorSpace;
 t.anisotropy = 8;
 return t;
}

/** Una chapa plana que mira a +z con su trozo de la textura. `forma`: en rombo o entera. */
function chapa(ancho: number, alto: number, [x, y, w, h]: Caja, forma: 'rombo' | 'placa'): THREE.BufferGeometry {
 const e: Punto[] = forma === 'rombo' ? [[0, -1], [1, 0], [0, 1], [-1, 0]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]], pos: number[] = [], uv: number[] = [];
 for (const k of [0, 1, 2, 0, 2, 3]) { const [a, b] = e[k]; pos.push((a * ancho) / 2, (b * alto) / 2, 0); uv.push((x + ((a + 1) / 2) * w) / W, 1 - (y + ((1 - b) / 2) * h) / H); }
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
 g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 18 }, (_, i) => (i % 3 === 2 ? 1 : 0)), 3));
 g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
 return g;
}

function geometriaRotulos(b: Boca, k: number, cota: Cota): THREE.BufferGeometry {
 const za = borde(b) - ARCO.atras, G = 0.06, { z0 } = escalera(b), partes = [
  ...[0, Math.PI].flatMap(giro => [
   chapa(ROMBO.ancho, ROMBO.alto, [0, 0, DIB.w, DIB.h], 'rombo').translate(0, ARCO.alto, G).rotateY(giro),
   chapa(PLACA.ancho, PLACA.alto, placa(k), 'placa').translate(0, PLACA.y, 0.02).rotateY(giro),
  ]).map(g => g.translate(0, 0, za)),
  chapa(ROTULO.ancho, ROTULO.alto, rotulo(k), 'placa').translate(0, -DINTEL + ROTULO.alto / 2 + 0.03, z0 + 0.02),
 ], r = new THREE.BufferGeometry();
 for (const n of ['position', 'normal', 'uv']) r.setAttribute(n, new THREE.Float32BufferAttribute(partes.flatMap(g => [...g.getAttribute(n).array]), n === 'uv' ? 2 : 3));
 return asentar(r, b, cota);
}

export class BocasMetro {
 readonly raiz = new THREE.Group();
 private readonly material = new THREE.MeshToonMaterial({ gradientMap: dosTonos(), vertexColors: true });
 private readonly tinta = new THREE.MeshBasicMaterial({ color: NEGRO });
 private readonly letras: THREE.MeshBasicMaterial;
 private readonly hechas: { boca: Boca; obra: THREE.Mesh; reja: THREE.Mesh }[] = [];
 private readonly estaciones: readonly Estacion[];
 private readonly cota: Cota;
 private desde: Punto | null = null;

 constructor(estaciones: readonly Estacion[], terreno: Terreno, textura: THREE.Texture) {
  this.raiz.name = 'bocas';
  this.letras = new THREE.MeshBasicMaterial({ map: textura }) // sin sombra: que se lean siempre;
  this.estaciones = estaciones;
  this.cota = (x, z) => terreno.cota(x, z);
 }

 /** Las levanta de una en una, cediendo entre medias. */
 *pasos(): Generator<void, void, void> {
  const { cota } = this;
  for (const [k, e] of this.estaciones.entries()) for (const b of e.bocas) {
   const { obra, reja } = geometriaBoca(b, cota, e.id === 'noviciado'), g = new THREE.Group();
   const pon = (nombre: string, x: THREE.BufferGeometry, m: THREE.Material, sombra: boolean) => {
    x.computeBoundingSphere();
    const malla = new THREE.Mesh(x, m);
    malla.name = nombre; malla.castShadow = sombra; malla.receiveShadow = true; malla.matrixAutoUpdate = false;
    g.add(malla);
    return malla;
   };
   const piedra = pon('obra', obra, this.material, true);
   pon('rotulos', geometriaRotulos(b, k, cota), this.letras, false);
   // Los barrotes, sin el contorno de cómic, que los empastaría: como las rejas de los recintos.
   const barrotes = pon('reja', reja, this.tinta, false);
   barrotes.layers.set(CAPA_TRAZOS);
   this.hechas.push({ boca: b, obra: piedra, reja: barrotes });
   this.raiz.add(g);
   this.ver(this.desde);
   yield;
  }
 }

 /** Desde dónde se mira; null, desde el aire: sin barrotes. */
 ver(p: Punto | null): void {
  this.desde = p;
  for (const { boca, reja } of this.hechas) reja.visible = !!p && Math.hypot(boca.p[0] - p[0], boca.p[1] - p[1]) < VISTA;
 }

 /** La boca en la que da el rayo, y a cuántos metros. */
 tocada(rayo: THREE.Raycaster): { boca: Boca; distancia: number } | null {
  const [i] = rayo.intersectObjects(this.hechas.map(x => x.obra), false);
  if (i) return { boca: this.hechas.find(x => x.obra === i.object)!.boca, distancia: i.distance };
  // Las abiertas no tienen fondo: vale con entrar por el hueco.
  const { origin: o, direction: d } = rayo.ray;
  for (const { boca } of this.hechas) {
   const k = (this.cota(...boca.p) - o.y) / d.y;
   if (k > 0 && dentro([o.x + d.x * k, o.z + d.z * k], huecoDe(boca))) return { boca, distancia: k };
  }
  return null;
 }

 dispose(): void {
  this.raiz.removeFromParent();
  this.raiz.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  this.letras.map?.dispose();
  this.letras.dispose();
  this.material.dispose();
  this.tinta.dispose();
 }
}
