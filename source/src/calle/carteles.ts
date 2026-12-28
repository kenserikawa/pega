// El dibujo de los carteles de calle: una sola malla y un atlas con todos los nombres. Solo a pie de calle, a 150 m o menos.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { dosTonos } from './estilo.ts';
import { CARTEL, type Cartel, lineasCartel } from './rotulos.ts';

const VISTA = 150;           // como los pósters
const RECALCULAR = 5;        // al andar, cada cuántos metros se mira cuáles quedan cerca
const AZUL_CARTEL = '#2039b8';
/** Algo más oscuro, como el papel de los pósters: al sol la luz de viñeta satura. */
const TONO = '#dcdcdc';
const ATLAS = { columnas: 8, ancho: 256, alto: 170 };
const ESTRECHA = 0.82;       // letra algo estrecha, para que los nombres largos salgan más grandes
const ESQUINA = { radio: 0.035, puntos: 4 };

/** El contorno de la placa, en metros desde su centro (y hacia arriba), con las esquinas redondeadas. */
export function contornoCartel(): [number, number][] {
 const w = CARTEL.ancho / 2 - ESQUINA.radio, h = CARTEL.alto / 2 - ESQUINA.radio;
 return ([[w, h], [-w, h], [-w, -h], [w, -h]] as const).flatMap(([x, y], k) => Array.from({ length: ESQUINA.puntos }, (_, i): [number, number] => {
  const a = (k + i / (ESQUINA.puntos - 1)) * (Math.PI / 2);
  return [x + Math.cos(a) * ESQUINA.radio, y + Math.sin(a) * ESQUINA.radio];
 }));
}

const nombresDe = (lista: Cartel[]) => [...new Set(lista.map(c => c.nombre))];
const filasDe = (nombres: string[]) => Math.max(1, Math.ceil(nombres.length / ATLAS.columnas));

/** El atlas con los nombres, en su orden de aparición; un paso por nombre, para no parar la pantalla. */
export function* dibujarAtlas(lista: Cartel[]): Generator<void, THREE.Texture> {
 const nombres = nombresDe(lista), filas = filasDe(nombres);
 const { columnas, ancho: W, alto: H } = ATLAS, lienzo = document.createElement('canvas');
 lienzo.width = columnas * W; lienzo.height = filas * H;
 const g = lienzo.getContext('2d')!;
 g.fillStyle = AZUL_CARTEL;
 g.fillRect(0, 0, lienzo.width, lienzo.height);
 g.textAlign = 'center'; g.textBaseline = 'alphabetic';
 for (const [i, nombre] of nombres.entries()) {
  yield;
  g.save();
  g.translate((i % columnas) * W, Math.floor(i / columnas) * H);
  g.strokeStyle = g.fillStyle = '#ffffff';
  g.lineWidth = 5;
  g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, 7); g.stroke();
  const lineas = lineasCartel(nombre), letra = (px: number) => `700 ${px}px Arial, Helvetica, "Liberation Sans", sans-serif`;
  // Todas las líneas del mismo cuerpo, el mayor que quepa.
  g.font = letra(100);
  const px = Math.min(58, ((W - 34) / ESTRECHA / Math.max(...lineas.map(l => g.measureText(l).width))) * 100, (H - 36) / (lineas.length * 1.15));
  g.font = letra(px);
  // La mayúscula mide 0,72 del cuerpo: así queda centrada en alto.
  g.translate(W / 2, H / 2); g.scale(ESTRECHA, 1);
  lineas.forEach((l, k) => g.fillText(l, 0, (k - (lineas.length - 1) / 2) * px * 1.2 + px * 0.36));
  g.restore();
 }
 const t = new THREE.CanvasTexture(lienzo);
 t.colorSpace = THREE.SRGBColorSpace;
 t.anisotropy = 8;
 return t;
}

export class Carteles {
 readonly malla: THREE.Mesh<THREE.BufferGeometry, THREE.MeshToonMaterial>;
 private lista: Cartel[];
 private desde: Punto | null = null;
 private porCartel: number[];
 private indice: THREE.BufferAttribute;

 constructor(lista: Cartel[], atlas: THREE.Texture) {
  this.lista = lista;
  const nombres = nombresDe(lista), celda = new Map(nombres.map((n, i) => [n, i]));
  const filas = filasDe(nombres), forma = contornoCartel(), n = forma.length;
  const pos = new Float32Array(lista.length * n * 3), nor = new Float32Array(pos.length), uv = new Float32Array(lista.length * n * 2);
  lista.forEach(({ nombre, centro: [x, y, z], normal: [nx, nz] }, i) => {
   const k = celda.get(nombre)!, col = k % ATLAS.columnas, fila = Math.floor(k / ATLAS.columnas);
   forma.forEach(([a, b], j) => {
    // Mirando la pared de frente, la derecha es (nz, −nx).
    pos.set([x + nz * a, y + b, z - nx * a], (i * n + j) * 3);
    nor.set([nx, 0, nz], (i * n + j) * 3);
    uv.set([(col + 0.5 + a / CARTEL.ancho) / ATLAS.columnas, 1 - (fila + 0.5 - b / CARTEL.alto) / filas], (i * n + j) * 2);
   });
  });
  this.porCartel = Array.from({ length: n - 2 }, (_, j) => [0, j + 1, j + 2]).flat();
  this.indice = new THREE.BufferAttribute(new Uint16Array(lista.length * this.porCartel.length), 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(this.indice);
  this.malla = new THREE.Mesh(g, new THREE.MeshToonMaterial({ map: atlas, gradientMap: dosTonos(), color: TONO }));
  this.malla.name = 'carteles';
  this.malla.receiveShadow = true;
  this.malla.frustumCulled = false; // ocupa todo el barrio
  this.malla.matrixAutoUpdate = false;
  this.malla.visible = false;
 }

 /** null: desde el aire, ocultos. Un punto: los que quedan a 150 m o menos. */
 ver(desde: Punto | null): void {
  if (!desde) { this.malla.visible = false; return; }
  if (!this.desde || Math.hypot(desde[0] - this.desde[0], desde[1] - this.desde[1]) > RECALCULAR) {
   this.desde = [desde[0], desde[1]];
   const n = contornoCartel().length, a = this.indice.array;
   let k = 0;
   this.lista.forEach(({ centro: [x, , z] }, i) => {
    if (Math.hypot(x - desde[0], z - desde[1]) <= VISTA) for (const j of this.porCartel) a[k++] = i * n + j;
   });
   this.malla.geometry.setDrawRange(0, k);
   this.indice.needsUpdate = true;
  }
  this.malla.visible = this.malla.geometry.drawRange.count > 0;
 }

 destruir(): void {
  this.malla.removeFromParent();
  this.malla.geometry.dispose();
  this.malla.material.map?.dispose();
  this.malla.material.dispose();
 }
}
