// El boceto en la pared, translúcido: por encima de lo que ya había y por debajo de lo que se le va pintando, así que lo que se sigue viendo
// flojo es lo que falta. Solo lo ve quien juega. Y los puntos que señalan lo que se ha salido.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { centroDeCelda } from './boceto.ts';
import { medidas, type Trazo } from './graffiti.ts';
import { BLANCO, NEGRO, TINTA } from './paleta.ts';
import { enMundo, SEPARACION, type Sitio } from './pared.ts';
import { DETRAS, lienzoDe, PX, pxDe } from './piezas.ts';
import { esDelMetro } from './noviciado.ts';
import { suavizar } from './spray.ts';
import { CAPA_TRAZOS } from './trazos.ts';

const FLOJO = 0.6;     // lo opaco del boceto: se mezcla en lineal, así que en pantalla queda más claro de lo que parece
const BORDE = 3;       // px de contorno por fuera: sin él, el crema no se ve en una pared clara ni el negro en una oscura
const PASO = 0.25;     // de lo que va de una pieza a la siguiente: el boceto, por debajo de la suya; los fallos, por encima

export type Boceto = { id: string; sitio: Sitio; boceto: Trazo[] };
type Malla = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

/** Los trazos, lisos: es una guía, y las motas y los chorretones estorbarían. Primero el contorno de todos y encima los colores. `px`: el pxDe de su zona. */
export function pintarGuia(c: CanvasRenderingContext2D, trazos: Trazo[], lienzo: { width: number; height: number }, px = PX): void {
 c.lineCap = c.lineJoin = 'round';
 const k = lienzo.width / 2, h = lienzo.height / 2;
 for (const borde of [BORDE, 0]) for (const { color, grosor, puntos } of trazos) {
  const l = suavizar(puntos), ancho = grosor * px + 2 * borde;
  c.strokeStyle = c.fillStyle = borde ? TINTA : color;
  c.lineWidth = ancho;
  c.beginPath();
  if (l.length === 2) { c.arc(k + l[0] * px, h - l[1] * px, ancho / 2, 0, 2 * Math.PI); c.fill(); continue; }
  c.moveTo(k + l[0] * px, h - l[1] * px);
  for (let i = 2; i + 1 < l.length; i += 2) c.lineTo(k + l[i] * px, h - l[i + 1] * px);
  c.stroke();
 }
}

export class Proyecciones {
 private raiz: THREE.Group;
 private orden: (id: string) => number;
 private crearLienzo: () => HTMLCanvasElement;
 private puestos = new Map<string, Boceto & { malla: Malla }>();
 private malos: { id: string; malla: Malla } | null = null;

 /** `orden`: el `renderOrder` de una pieza (Piezas.ordenDe); tiene que caber algo entre dos seguidas. */
 constructor(raiz: THREE.Group, orden: (id: string) => number, lienzo: () => HTMLCanvasElement = () => document.createElement('canvas')) { this.raiz = raiz; this.orden = orden; this.crearLienzo = lienzo; }

 poner(l: Boceto[]): void {
  const van = new Map(l.map(x => [x.id, x]));
  for (const [id, x] of this.puestos) {
   const y = van.get(id);
   if (y && y.boceto === x.boceto && y.sitio.s === x.sitio.s && y.sitio.y === x.sitio.y && y.sitio.tramo.edificio === x.sitio.tramo.edificio && y.sitio.tramo.indice === x.sitio.tramo.indice) continue;
   this.soltar(x.malla);
   this.puestos.delete(id);
   if (this.malos?.id === id) this.fallos(null, []);
  }
  for (const x of l) if (!this.puestos.has(x.id)) this.puestos.set(x.id, { ...x, malla: this.hacer(x.sitio, 'boceto', FLOJO, (c, w) => pintarGuia(c, x.boceto, w, pxDe(medidas(x.sitio)))) });
  this.ordenar();
 }

 /** Señala esos cuadraditos en la pieza `id`; null, ninguno. */
 fallos(id: string | null, celdas: number[]): void {
  if (this.malos) this.soltar(this.malos.malla);
  this.malos = null;
  const x = id === null ? undefined : this.puestos.get(id);
  if (!x || !celdas.length) return;
  const k = pxDe(medidas(x.sitio));
  const malla = this.hacer(x.sitio, 'fallos', 0.8, (c, w) => {
   for (const [r, color] of [[5, BLANCO], [3, NEGRO]] as const) {
    c.fillStyle = color; c.beginPath();
    // Uno sí y otro no, como un tablero: se ve la mancha sin taparla.
    for (const i of celdas) { const [mx, my] = centroDeCelda(i), { columnas } = AJUSTES.boceto; if (((i % columnas) + Math.floor(i / columnas)) % 2) continue; const X = w.width / 2 + mx * k, Y = w.height / 2 - my * k; c.moveTo(X + r, Y); c.arc(X, Y, r, 0, 2 * Math.PI); }
    c.fill();
   }
  });
  malla.visible = x.malla.visible;
  this.malos = { id: x.id, malla };
  this.ordenar();
 }

 /** `siempre`: el que se está pintando, que se ve también con la cámara lejos. */
 ver(desde: Punto | null, siempre: string | null, nivel = { calle: true, metro: true }): void {
  for (const { id, malla, sitio } of this.puestos.values()) malla.visible = !!desde && (esDelMetro(sitio.tramo.edificio) ? nivel.metro : nivel.calle) && (id === siempre || Math.hypot(malla.position.x - desde[0], malla.position.z - desde[1]) <= AJUSTES.pendientes.seVe);
  this.ordenar();
 }

 destruir(): void { this.poner([]); this.fallos(null, []); }

 private ordenar() {
  // El paso entre dos piezas depende de cuántas haya: lo da la que todavía no está, que va encima de todas.
  const paso = -this.orden('') * PASO;
  for (const { id, malla } of this.puestos.values()) malla.renderOrder = this.orden(id) - paso;
  if (this.malos) this.malos.malla.renderOrder = this.orden(this.malos.id) + paso;
 }

 private hacer(sitio: Sitio, nombre: string, opacity: number, pintar: (c: CanvasRenderingContext2D, w: { width: number; height: number }) => void): Malla {
  const { ancho, alto } = medidas(sitio), lienzo = this.crearLienzo();
  Object.assign(lienzo, lienzoDe({ ancho, alto }, 1));
  pintar(lienzo.getContext('2d')!, lienzo);
  const map = new THREE.CanvasTexture(lienzo);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false }));
  const { centro, normal } = enMundo(sitio.tramo, sitio.s, sitio.y, SEPARACION - DETRAS);
  malla.position.set(...centro);
  malla.rotation.y = Math.atan2(normal[0], normal[1]);
  malla.layers.set(CAPA_TRAZOS); // sin contorno de cómic
  malla.name = nombre;
  malla.visible = false;
  this.raiz.add(malla);
  return malla;
 }

 private soltar(m: Malla) { this.raiz.remove(m); m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); }
}
