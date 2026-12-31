// El apodo de los demás jugadores, en pequeño encima de su muñeco: texto en 2D, en píxeles de pantalla, sobre la imagen ya
// terminada, como las frases. Solo de quien se ve; de lejos se desvanece, para no llenar la calle de letreros.
import * as THREE from 'three';
import { BLANCO, NEGRO } from './paleta.ts';

const LETRA = 12, BORDE = 3, AIRE = 3;           // px
const CERCA = 8, MENOR = 0.8;                    // desde esos metros mengua con la distancia, hasta ese tanto
const DESDE = 35, HASTA = 45;                    // m: entre medias se va desvaneciendo
const TIPO = 'ui-monospace, SFMono-Regular, Consolas, monospace';

/** `p`: dónde va el pie del letrero. `opaco`: lo que se ve de su muñeco. */
export type Nombre = { quien: number; apodo: string; p: readonly [number, number, number]; opaco: number };

/** Lo que mengua y lo que se ve un nombre a `d` metros de la cámara. */
export const tamano = (d: number): number => Math.max(MENOR, Math.min(1, CERCA / d));
export const presencia = (d: number): number => Math.max(0, Math.min(1, (HASTA - d) / (HASTA - DESDE)));

type Letrero = { malla: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; alto: number; apodo: string; vivo: boolean };

function crear(apodo: string, ppp: number): Letrero {
 const lienzo = document.createElement('canvas'), g = lienzo.getContext('2d')!, letra = `700 ${LETRA}px ${TIPO}`;
 g.font = letra;
 const ancho = Math.ceil(g.measureText(apodo).width + 2 * AIRE), alto = LETRA + 2 * AIRE;
 lienzo.width = Math.ceil(ancho * ppp); lienzo.height = Math.ceil(alto * ppp);
 g.scale(ppp, ppp);
 g.font = letra; g.textAlign = 'center'; g.textBaseline = 'middle';
 g.lineWidth = BORDE; g.lineJoin = 'round'; g.strokeStyle = BLANCO; g.fillStyle = NEGRO;
 g.strokeText(apodo, ancho / 2, alto / 2);
 g.fillText(apodo, ancho / 2, alto / 2);
 const map = new THREE.CanvasTexture(lienzo);
 map.colorSpace = THREE.SRGBColorSpace;
 map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
 const malla = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
 return { malla, alto, apodo, vivo: true };
}

export class Nombres {
 private escena = new THREE.Scene();
 private camara = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
 private letreros = new Map<number, Letrero>();
 private v = new THREE.Vector3();
 private tam = new THREE.Vector2();

 /** Los pone encima de lo ya dibujado. Los de quien no esté en la lista se tiran. */
 dibujar(lista: readonly Nombre[], camara: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer): void {
  if (!lista.length && !this.letreros.size) return;
  for (const l of this.letreros.values()) l.vivo = false;
  const { x: W, y: H } = renderer.getSize(this.tam);
  let alguno = false;
  for (const { quien, apodo, p, opaco } of lista) {
   let l = this.letreros.get(quien);
   if (l && l.apodo !== apodo) { this.quitar(quien, l); l = undefined; }
   const d = this.v.set(...p).distanceTo(camara.position), v = this.v.applyMatrix4(camara.matrixWorldInverse), ve = v.z < -0.1 ? opaco * presencia(d) : 0;
   if (!l) {
    if (ve <= 0) continue;
    this.letreros.set(quien, l = crear(apodo, renderer.getPixelRatio()));
    this.escena.add(l.malla);
   }
   l.vivo = true;
   l.malla.visible = ve > 0;
   if (ve <= 0) continue;
   alguno = true;
   v.applyMatrix4(camara.projectionMatrix);
   const k = tamano(d);
   l.malla.position.set(((v.x + 1) / 2) * W, ((v.y + 1) / 2) * H + (l.alto * k) / 2, 0);
   l.malla.renderOrder = -d; // el de más cerca, encima
   l.malla.scale.set(k, k, 1);
   l.malla.material.opacity = ve;
  }
  for (const [quien, l] of this.letreros) if (!l.vivo) this.quitar(quien, l);
  if (!alguno) return;
  this.camara.right = W; this.camara.top = H;
  this.camara.updateProjectionMatrix();
  const antes = renderer.autoClear, sombras = renderer.shadowMap.needsUpdate;
  renderer.autoClear = false;
  renderer.render(this.escena, this.camara);
  renderer.autoClear = antes; renderer.shadowMap.needsUpdate = sombras;
 }

 private quitar(quien: number, l: Letrero) {
  this.escena.remove(l.malla);
  l.malla.geometry.dispose(); l.malla.material.map!.dispose(); l.malla.material.dispose();
  this.letreros.delete(quien);
 }
 vaciar(): void { for (const [quien, l] of this.letreros) this.quitar(quien, l); }
}
