// La vida de la calle en la web: los árboles, el mobiliario y los locales de OpenStreetMap, que vienen en un fichero aparte. Se pide
// después de enseñar el barrio y, si no llega, se juega sin él. Se dibuja solo lo que rodea a quien anda, en dos mallas que se
// rehacen cada pocos metros: la de cerca, que da sombra y lo lleva todo, y la de lejos, que no (el mapa de sombras no llega) y lleva
// solo los árboles, con menos detalle: cinco dibujos por fotograma.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { type DatosVida, expandirVida } from '../../datos/lib/vida.ts';
import { AJUSTES } from './ajustes.ts';
import { dosTonos } from './estilo.ts';
import { type Grafico, distanciaACaja } from './grafico.ts';
import { type TrozoVida, filtrarVida, geometriaVida, obstaculosVida, trocearVida, unirVida } from './mobiliario.ts';
import { type Mundo, ponerObstaculos } from './mundo.ts';
import { dibujarPictogramas } from './pictogramas.ts';

/** Para buscar lo que hay alrededor de un punto sin recorrer el barrio entero. */
const CELDA = 50;

export type OpcionesVida = {
 /** Pide el fichero de vida. */
 descargar?: () => Promise<Response>;
 /** El reloj, en segundos. */
 ahora?: () => number;
 /** Se llama cuando hay algo nuevo que hacer o que saber: ha llegado el fichero (o ha fallado), o ha vencido la espera. */
 avisar?: () => void;
 /** Llama a `f` pasados `ms` milisegundos. */
 despues?: (f: () => void, ms: number) => void;
};

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function malla(material: THREE.Material, sombra: boolean): THREE.Mesh {
 const x = new THREE.Mesh(new THREE.BufferGeometry(), material);
 x.castShadow = sombra;
 x.receiveShadow = true;
 x.visible = false;
 x.matrixAutoUpdate = false;
 return x;
}

export class Vida {
 readonly raiz = new THREE.Group();
 /** Una malla de un triángulo, oculta, con el material de las de verdad: para estrenar sus programas antes de bajar a la calle. */
 readonly pruebas: THREE.Object3D[];
 private readonly textura: THREE.Texture;
 private readonly material: THREE.MeshToonMaterial;
 private readonly cerca: THREE.Mesh;
 private readonly lejos: THREE.Mesh;
 private estado: 'sin pedir' | 'pidiendo' | 'lista' | 'sin vida' = 'sin pedir';
 private datos: DatosVida | null = null;
 private trozos: TrozoVida[] = [];
 private chocan = false;
 /** Alrededor de dónde están hechas las mallas. */
 private centro: Punto | null = null;
 /** La geometría de cerca del centro que viene, hecha en un trabajo anterior: las dos se cambian a la vez. */
 private a_medias: { centro: Punto; cerca: THREE.BufferGeometry } | null = null;
 private preguntada: number | null = null;
 private vencida = false;
 private destruida = false;
 private readonly grafico: Grafico;
 private readonly descargar: () => Promise<Response>;
 private readonly ahora: () => number;
 private readonly avisar: () => void;
 private readonly despues: (f: () => void, ms: number) => void;

 constructor(grafico: Grafico, o: OpcionesVida = {}) {
  this.grafico = grafico;
  this.descargar = o.descargar ?? (() => fetch(new URL('assets/zonas/malasana-vida.json', document.baseURI)));
  this.ahora = o.ahora ?? (() => performance.now() / 1000);
  this.avisar = o.avisar ?? (() => {});
  this.despues = o.despues ?? ((f, ms) => { setTimeout(f, ms); });
  // Los pictogramas de las banderolas y las rayas de los toldos, dibujados aquí mismo; casi todo lo demás apunta a su celda blanca.
  // Sin navegador (en las pruebas), un píxel blanco.
  if (typeof document === 'undefined') this.textura = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  else { this.textura = new THREE.CanvasTexture(dibujarPictogramas()); this.textura.anisotropy = 4; }
  this.textura.colorSpace = THREE.SRGBColorSpace;
  this.textura.needsUpdate = true;
  // Un pelo hacia la cámara: el alcorque va a un dedo de la acera y de lejos parpadearía con ella.
  this.material = new THREE.MeshToonMaterial({ gradientMap: dosTonos(), vertexColors: true, map: this.textura, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  this.cerca = malla(this.material, true);
  this.lejos = malla(this.material, false);
  this.raiz.name = 'vida';
  this.raiz.visible = false;
  this.raiz.add(this.cerca, this.lejos);
  const prueba = malla(this.material, true);
  for (const [nombre, n] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]] as [string, number][]) prueba.geometry.setAttribute(nombre, new THREE.BufferAttribute(new Float32Array(3 * n), n));
  prueba.frustumCulled = false;
  this.pruebas = [prueba];
 }

 private pedir() {
  this.estado = 'pidiendo';
  const fin = (d: DatosVida | null) => {
   if (this.destruida) return;
   this.datos = d;
   this.trozos = d ? trocearVida(d, CELDA) : [];
   this.estado = d ? 'lista' : 'sin vida';
   this.avisar();
  };
  let pedido: Promise<Response>;
  try { pedido = this.descargar(); } catch { fin(null); return; }
  pedido.then(r => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); }).then(expandirVida).then(fin, () => fin(null));
 }

 private geometria(centro: Punto, desde: number, hasta: number, detalle: boolean): THREE.BufferGeometry {
  const d = filtrarVidaDe(this.trozos, centro, desde, hasta);
  const g = geometriaVida(d, this.grafico.terreno, detalle);
  g.computeBoundingSphere(); // ya, al montar: si no, lo hace el primer fotograma en que se ve
  return g;
 }

 /**
  * Un trabajo de fondo; devuelve true si ha hecho algo. `cerca`: alrededor de dónde hay que dibujar (null: aún en ningún sitio).
  * El primero pide el fichero; con él, pone los choques en cuanto hay mundo y rehace las mallas cuando `cerca` se ha alejado un paso.
  */
 trabajar(cerca: Punto | null, mundo: Mundo | null): boolean {
  if (this.destruida) return false;
  if (this.estado === 'sin pedir') { this.pedir(); return false; }
  if (!this.datos) return false;
  if (mundo && !this.chocan) { ponerObstaculos(mundo, obstaculosVida(this.datos)); this.chocan = true; return true; }
  if (!cerca || (this.centro && lejos(cerca, this.centro) < AJUSTES.vida.paso)) return false;
  const { vista, sombra, paso } = AJUSTES.vida;
  // En dos trabajos: primero lo de cerca, que se guarda; luego lo de lejos, y se cambian las dos a la vez.
  if (!this.a_medias || lejos(cerca, this.a_medias.centro) >= paso) {
   this.a_medias?.cerca.dispose();
   this.a_medias = { centro: [cerca[0], cerca[1]], cerca: this.geometria(cerca, -1, sombra, true) }; // desde −1: lo que está justo en el centro también
   return true;
  }
  const { centro, cerca: g } = this.a_medias;
  this.a_medias = null;
  this.poner(this.cerca, g);
  this.poner(this.lejos, this.geometria(centro, sombra, vista, false));
  this.centro = centro;
  return true;
 }

 private poner(m: THREE.Mesh, g: THREE.BufferGeometry) {
  m.geometry.dispose();
  m.geometry = g;
  m.visible = g.getAttribute('position').count > 0;
 }

 /**
  * ¿Está dibujado lo que se verá en p? También si no hay vida que dibujar (el fichero ha fallado) o si, sin haber llegado el fichero,
  * se lleva `espera` segundos preguntando: nadie se queda sin bajar a la calle por los árboles.
  */
 listaEn(p: Punto): boolean {
  if (this.estado === 'sin vida') return true;
  if (this.datos) return !!this.centro && lejos(p, this.centro) < AJUSTES.vida.paso;
  if (this.vencida) return true;
  if (this.preguntada === null) {
   this.preguntada = this.ahora();
   this.despues(() => { if (!this.destruida && !this.vencida) { this.vencida = true; this.avisar(); } }, AJUSTES.vida.espera * 1000);
  }
  return this.vencida = this.ahora() - this.preguntada >= AJUSTES.vida.espera;
 }

 /** Desde p, a pie de calle, se ve; desde el aire (null), no. */
 ver(p: Punto | null) {
  this.raiz.visible = !!p;
 }

 /** Nada se mueve todavía. */
 animar(_ahora: number, _jugador: { p: Punto } | null, _camara: THREE.Camera): boolean {
  return false;
 }

 destruir() {
  this.destruida = true;
  this.a_medias?.cerca.dispose();
  for (const m of [this.cerca, this.lejos, ...this.pruebas as THREE.Mesh[]]) m.geometry.dispose();
  this.material.dispose();
  this.textura.dispose();
 }
}

/** Lo que queda a más de `desde` y a `hasta` metros o menos de `centro`. */
function filtrarVidaDe(trozos: TrozoVida[], centro: Punto, desde: number, hasta: number): DatosVida {
 const vale = (p: Punto) => { const d = lejos(p, centro); return d > desde && d <= hasta; };
 return unirVida(trozos.filter(t => distanciaACaja(centro, t.caja) <= hasta).map(t => filtrarVida(t.datos, vale)));
}
