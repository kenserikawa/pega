// Las frases al aire: texto en 2D, en píxeles de pantalla, sobre la imagen ya terminada. Sigue a la cabeza de quien lo dice;
// si está fuera de la pantalla, se queda en ese borde con una flecha.
import * as THREE from 'three';
import { fraseDicha } from './idioma.ts';
import type { Dicho } from './opiniones.ts';
import { NEGRO, NOCHE } from './paleta.ts';

/** Un solo color para todas: el gesto ya dice si gusta o no. */
export const COLOR = NEGRO;
/** De noche, clara y con borde oscuro: se lee sobre la pared y también sobre una ventana encendida. */
export const DE_NOCHE = { color: '#ffffff', borde: NOCHE.papel, grosor: 5 };
/** La letra de la interfaz (`.calle` en style.css). */
const TIPO = 'ui-monospace, SFMono-Regular, Consolas, monospace';
const LETRA = 23, AIRE = 3, LINEA = 1.15;        // px
const CERCA = 6, MENOR = 0.76;                   // desde esos metros mengua con la distancia, hasta ese tanto
const CABEZA = 1.88;                             // m del suelo al pie del texto
const ALTURA_BORDE = 0.35;                       // de −1 (abajo) a 1 (arriba): a la que sale la frase de quien está fuera
const MARGEN = 10;                               // px hasta los bordes de la pantalla
const ENTRA_S = 0.5, SALE_S = 0.7, SUBE = 10;    // s, y px que sube al entrar y otra vez al irse
const POR_LINEA = 15;                            // letras: a partir de ahí, en dos líneas

/** En una línea o, si es larga, en dos lo más parejas posible. */
export function partir(frase: string): string[] {
 if (frase.length <= POR_LINEA) return [frase];
 const p = frase.split(' ');
 let mejor = [frase], largo = frase.length;
 for (let i = 1; i < p.length; i++) {
  const l = [p.slice(0, i).join(' '), p.slice(i).join(' ')], n = Math.max(l[0].length, l[1].length);
  if (n < largo) { mejor = l; largo = n; }
 }
 return mejor;
}
/** De 0 a 1 arrancando y frenando despacio (ease in-out). */
const suave = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * t * (t * (6 * t - 15) + 10); };
/** Lo que se ve a los `t` segundos de los `dura`: aparece y se va fundiéndose. */
export const presencia = (t: number, dura: number): number => suave(t / ENTRA_S) * suave((dura - t) / SALE_S);
/** Los px que ha subido: llega a su sitio mientras aparece, se queda quieta para leerla y sigue al irse. */
export const subida = (t: number, dura: number): number => SUBE * (suave(t / ENTRA_S) + 1 - suave((dura - t) / SALE_S));

type Letrero = { malla: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; ancho: number; alto: number; frase: string; lado: Lado; ppp: number; vivo: boolean };
/** En qué borde está quien habla: −1, izquierda; 1, derecha; 0, a la vista. */
type Lado = -1 | 0 | 1;
export const conFlecha = (lineas: string[], lado: Lado): string[] => lineas.map((l, k) => (k || !lado ? l : lado < 0 ? `← ${l}` : `${l} →`));

export class Frases {
 private escena = new THREE.Scene();
 private camara = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
 private letreros = new Map<number, Letrero>();
 private v = new THREE.Vector3();
 private tam = new THREE.Vector2();
 private noche = false;

 /** Cambia el color, también el de las que ya están puestas. */
 deNoche(si: boolean): void {
  if (si === this.noche) return;
  this.noche = si;
  for (const l of this.letreros.values()) { l.malla.material.map!.dispose(); l.malla.material.map = this.escribir(l.frase, l.lado, l.ppp).map; }
 }

 private escribir(frase: string, lado: Lado, ppp: number): { map: THREE.CanvasTexture; ancho: number; alto: number } {
  const lienzo = document.createElement('canvas'), g = lienzo.getContext('2d')!, lineas = conFlecha(partir(frase), lado);
  const letra = `650 ${LETRA}px ${TIPO}`;
  g.font = letra;
  const ancho = Math.ceil(Math.max(...lineas.map(l => g.measureText(l).width)) + 2 * AIRE), alto = Math.ceil(lineas.length * LETRA * LINEA + 2 * AIRE);
  lienzo.width = ancho * ppp; lienzo.height = alto * ppp;
  g.scale(ppp, ppp);
  g.font = letra; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = this.noche ? DE_NOCHE.color : COLOR;
  const y = (k: number) => AIRE + (k + 0.5) * LETRA * LINEA;
  if (this.noche) { g.strokeStyle = DE_NOCHE.borde; g.lineWidth = DE_NOCHE.grosor; g.lineJoin = 'round'; lineas.forEach((l, k) => g.strokeText(l, ancho / 2, y(k))); }
  lineas.forEach((l, k) => g.fillText(l, ancho / 2, y(k)));
  const map = new THREE.CanvasTexture(lienzo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
  return { map, ancho, alto };
 }

 private crear(frase: string, lado: Lado, ppp: number): Letrero {
  const { map, ancho, alto } = this.escribir(frase, lado, ppp);
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
  this.escena.add(malla);
  return { malla, ancho, alto, frase, lado, ppp, vivo: true };
 }

 /** Lo que se dice ahora; quien no esté en la lista se calla. `anima`: subiendo un poco al aparecer. */
 poner(lista: readonly { id: number; p: readonly [number, number]; y: number; dicho: Dicho }[], dura: number, camara: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer, anima: boolean): void {
  for (const x of this.letreros.values()) x.vivo = false;
  if (lista.length) { renderer.getSize(this.tam); camara.updateMatrixWorld(); }
  const { x: W, y: H } = this.tam;
  for (const { id, p, y, dicho } of lista) {
   const d = this.v.set(p[0], y + CABEZA, p[1]).distanceTo(camara.position), v = this.v.applyMatrix4(camara.matrixWorldInverse), detras = v.z > -0.1, derecha = v.x > 0;
   if (!detras) v.applyMatrix4(camara.projectionMatrix);
   const lado: Lado = detras || Math.abs(v.x) > 1 ? (derecha ? 1 : -1) : 0;
   if (lado) v.set(lado, detras ? ALTURA_BORDE : Math.max(-0.2, Math.min(ALTURA_BORDE, v.y)), 0);
   const frase = fraseDicha(dicho.frase);
   let l = this.letreros.get(id);
   if (l && (l.frase !== frase || l.lado !== lado)) { this.quitar(id, l); l = undefined; }
   if (!l) this.letreros.set(id, l = this.crear(frase, lado, renderer.getPixelRatio()));
   l.vivo = true;
   const k = Math.max(MENOR, Math.min(1, CERCA / d)), ancho = l.ancho * k, alto = l.alto * k;
   const cabe = (x: number, medio: number, total: number) => Math.max(medio + MARGEN, Math.min(total - medio - MARGEN, x));
   const sube = anima ? subida(dicho.t, dura) : 0;
   l.malla.position.set(cabe(((v.x + 1) / 2) * W, ancho / 2, W), cabe(((v.y + 1) / 2) * H + alto / 2 + sube, alto / 2, H), 0);
   l.malla.scale.set(k, k, 1);
   l.malla.material.opacity = presencia(dicho.t, dura);
  }
  for (const [id, l] of this.letreros) if (!l.vivo) this.quitar(id, l);
 }

 /** Encima de lo ya dibujado. */
 dibujar(renderer: THREE.WebGLRenderer): void {
  if (!this.letreros.size) return;
  this.camara.right = this.tam.x; this.camara.top = this.tam.y;
  this.camara.updateProjectionMatrix();
  const antes = renderer.autoClear, sombras = renderer.shadowMap.needsUpdate;
  renderer.autoClear = false;
  renderer.render(this.escena, this.camara);
  renderer.autoClear = antes; renderer.shadowMap.needsUpdate = sombras;
 }

 private quitar(id: number, l: Letrero) {
  this.escena.remove(l.malla);
  l.malla.geometry.dispose(); l.malla.material.map!.dispose(); l.malla.material.dispose();
  this.letreros.delete(id);
 }
 vaciar(): void { for (const [id, l] of this.letreros) this.quitar(id, l); }
}
