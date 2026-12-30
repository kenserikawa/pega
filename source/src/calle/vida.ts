// La vida de la calle en la web: los árboles, el mobiliario y los locales de OpenStreetMap, que vienen en un fichero aparte. Se pide
// después de enseñar el barrio y, si no llega, se juega sin él. Se dibuja solo lo que rodea a quien anda, en dos mallas que se
// rehacen cada pocos metros: la de cerca, que da sombra y lo lleva todo, y la de lejos, que no (el mapa de sombras no llega) y lleva
// solo los árboles y el bulto de lo más grande, con menos detalle: cinco dibujos por fotograma. Y las palomas, lo único que se mueve: una malla más, dos dibujos
// cuando hay alguna.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { type DatosVida, expandirVida } from '../../datos/lib/vida.ts';
import { AJUSTES } from './ajustes.ts';
import { Bandada } from './bandada.ts';
import { despejable, ORDEN_DESPEJE } from './despeje.ts';
import { dosTonos } from './estilo.ts';
import { type Grafico, distanciaACaja } from './grafico.ts';
import { sinBocas } from './metro.ts';
import { type TrozoVida, filtrarVida, geometriaVida, obstaculosVida, trocearVida, unirVida } from './mobiliario.ts';
import { type Mundo, ponerObstaculos, vistaLibre } from './mundo.ts';
import { type Paloma, Palomas } from './palomas.ts';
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
 /** ¿Ha pedido quien juega que se reduzca el movimiento? Entonces no hay palomas. */
 quieto?: () => boolean;
 /** El azar de las palomas, de 0 a 1. */
 azar?: () => number;
 /** ¿Cabe algo en p? Lo del fichero que caiga donde no (dentro de un monumento) no se pone. */
 vale?: (p: Punto) => boolean;
};

/** Lo que una paloma posada puede apartarse del sitio por el que se pregunta si se ve, y lo que abulta una paloma, en metros. */
const BULTO = { bandada: 2, paloma: 0.4 };
/** Cuántas veces cuenta un banco o una fuente frente a un árbol al elegir dónde baja una bandada: les tiran más. */
const QUERENCIA = 3;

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
 /** Una malla de un triángulo y una pieza de paloma, ocultas, con el material de las de verdad: para estrenar sus programas antes de bajar a la calle. */
 readonly pruebas: THREE.Object3D[];
 private readonly bandada = new Bandada();
 private palomas: Palomas | null = null;
 private hayPalomas = false;
 private mundo: Mundo | null = null;
 /** El reloj de las palomas (ms) y dónde estaba quien anda la última vez, para saber a qué velocidad va. */
 private reloj: number | null = null;
 private antes: Punto | null = null;
 private readonly campo = new THREE.Frustum();
 private readonly ojo: Punto = [0, 0];
 private readonly esfera = new THREE.Sphere();
 private readonly matriz = new THREE.Matrix4();
 private readonly quieto: () => boolean;
 private readonly azar: () => number;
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
 /** Dónde se está pintando o pegando: los coches de alrededor no se dibujan. */
 private hueco: Punto | null = null;
 /** La geometría de cerca del centro que viene, hecha en un trabajo anterior: las dos se cambian a la vez. */
 private a_medias: { centro: Punto; cerca: THREE.BufferGeometry } | null = null;
 private preguntada: number | null = null;
 private vencida = false;
 private destruida = false;
 private readonly grafico: Grafico;
 private readonly descargar: () => Promise<Response>;
 private readonly vale: ((p: Punto) => boolean) | undefined;
 private readonly ahora: () => number;
 private readonly avisar: () => void;
 private readonly despues: (f: () => void, ms: number) => void;

 constructor(grafico: Grafico, o: OpcionesVida = {}) {
  this.grafico = grafico;
  this.descargar = o.descargar ?? (() => fetch(new URL('assets/zonas/malasana-vida.json', document.baseURI)));
  this.vale = o.vale;
  this.ahora = o.ahora ?? (() => performance.now() / 1000);
  this.avisar = o.avisar ?? (() => {});
  this.despues = o.despues ?? ((f, ms) => { setTimeout(f, ms); });
  const pocoMovimiento = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  this.quieto = o.quieto ?? (() => !!pocoMovimiento?.matches);
  this.azar = o.azar ?? Math.random;
  // Los pictogramas de las banderolas y las rayas de los toldos, dibujados aquí mismo; casi todo lo demás apunta a su celda blanca.
  // Sin navegador (en las pruebas), un píxel blanco.
  if (typeof document === 'undefined') this.textura = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  else {
   const { data, width, height } = dibujarPictogramas();
   this.textura = new THREE.DataTexture(new Uint8Array(data.buffer), width, height, THREE.RGBAFormat);
   // Como la de un lienzo: la primera fila es la de arriba, y suavizada.
   Object.assign(this.textura, { flipY: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
  }
  this.textura.colorSpace = THREE.SRGBColorSpace;
  this.textura.needsUpdate = true;
  // Un pelo hacia la cámara: el alcorque va a un dedo de la acera y de lejos parpadearía con ella.
  this.material = despejable(new THREE.MeshToonMaterial({ gradientMap: dosTonos(), vertexColors: true, map: this.textura, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  this.cerca = malla(this.material, true);
  this.lejos = malla(this.material, false);
  this.cerca.renderOrder = this.lejos.renderOrder = ORDEN_DESPEJE;
  this.raiz.name = 'vida';
  this.raiz.visible = false;
  this.raiz.add(this.cerca, this.lejos, this.bandada.malla);
  const prueba = malla(this.material, true);
  for (const [nombre, n] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]] as [string, number][]) prueba.geometry.setAttribute(nombre, new THREE.BufferAttribute(new Float32Array(3 * n), n));
  prueba.frustumCulled = false;
  this.pruebas = [prueba, this.bandada.prueba];
 }

 private pedir() {
  this.estado = 'pidiendo';
  const fin = (d: DatosVida | null, fallo?: unknown) => {
   if (this.destruida) return;
   if (d && this.vale) d = filtrarVida(d, this.vale);
   if (!d) console.warn('No se pudo traer la vida de la calle (árboles, mobiliario y comercios): se juega sin ella', fallo);
   this.datos = d;
   this.trozos = d ? trocearVida(d, CELDA) : [];
   this.estado = d ? 'lista' : 'sin vida';
   this.avisar();
  };
  let pedido: Promise<Response>;
  try { pedido = this.descargar(); } catch (e) { fin(null, e); return; }
  pedido.then(r => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); }).then(expandirVida).then(sinBocas).then(d => fin(d), e => fin(null, e));
 }

 private geometria(centro: Punto, desde: number, hasta: number, detalle: boolean): THREE.BufferGeometry {
  const d = filtrarVidaDe(this.trozos, centro, desde, hasta), hueco = this.hueco;
  if (hueco) d.coches = d.coches.filter(c => lejos(c.p, hueco) >= AJUSTES.vida.aparta);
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
  if (mundo && !this.chocan) { ponerObstaculos(mundo, obstaculosVida(this.datos)); this.chocan = true; this.mundo = mundo; return true; }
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

 /** Quita de la vista los coches aparcados junto a `p`, donde se va a pintar o a pegar; con null, vuelven. Siguen chocando. */
 despejar(p: Punto | null) {
  if (this.hueco === p || (p && this.hueco && lejos(p, this.hueco) < 0.01)) return;
  const toca = [p, this.hueco].some(h => h && this.datos?.coches.some(c => lejos(c.p, h) < AJUSTES.vida.aparta));
  this.hueco = p;
  if (!toca || !this.centro) return;
  this.a_medias?.cerca.dispose();
  this.a_medias = null;
  this.poner(this.cerca, this.geometria(this.centro, -1, AJUSTES.vida.sombra, true));
 }

 /** Desde p, a pie de calle, se ve; desde el aire (null), no. Al subir no hace falta llamarla: animar sin jugador ya la oculta. */
 ver(p: Punto | null) {
  this.raiz.visible = !!p;
 }

 /** ¿Se ve desde la cámara lo que hay en el suelo en p, a `bulto` metros a la redonda y a `alto` metros sobre el barrio? Las casas tapan (si `tapan`). */
 private aLaVista(p: Punto, alto: number, bulto: number, tapan: boolean): boolean {
  this.esfera.center.set(p[0], alto, p[1]);
  this.esfera.radius = bulto;
  if (!this.campo.intersectsSphere(this.esfera)) return false;
  if (!tapan) return true;
  const d = lejos(this.ojo, p);
  return vistaLibre(this.mundo!, this.ojo, p, d) >= d - 1e-6;
 }

 /** Para las palomas: ¿se vería bajar una bandada en p? */
 private seVe = (p: Punto): boolean => this.aLaVista(p, this.grafico.terreno.cota(p[0], p[1]), BULTO.bandada, true);
 /** La que vuela se ve por encima de las casas. */
 private seVeLa = (q: Paloma): boolean => this.aLaVista(q.p, q.y + 0.15, BULTO.paloma, q.estado !== 'vuela');

 private sinPalomas() {
  if (!this.hayPalomas) return;
  this.palomas?.vaciar();
  this.bandada.poner([]);
  this.hayPalomas = false;
 }

 /**
  * Mueve lo que se mueve (las palomas) hasta `ahora` (ms) y devuelve si hace falta otro fotograma: solo si alguna está a la vista.
  * `jugador`: quien anda por la calle (null desde el aire: no hay palomas, ni se ve lo demás). Con «reducir movimiento», tampoco hay palomas.
  */
 animar(ahora: number, jugador: { p: Punto } | null, camara: THREE.Camera): boolean {
  const dt = this.reloj === null ? 0 : Math.min(0.1, Math.max(0, (ahora - this.reloj) / 1000));
  this.reloj = ahora;
  if (!jugador) this.raiz.visible = false; // desde el aire no se ve nada de esto
  if (!jugador || this.destruida || this.quieto()) { this.sinPalomas(); this.antes = null; return false; }
  if (!this.palomas) {
   if (!this.datos || !this.mundo) return false;
   const d = this.datos, queridas = [...d.bancos.map(b => b.p), ...d.fuentes];
   this.palomas = new Palomas(this.mundo, [...d.arboles, ...Array.from({ length: QUERENCIA }, () => queridas).flat()], this.azar);
  }
  const p = jugador.p, v: Punto = this.antes && dt > 0 ? [(p[0] - this.antes[0]) / dt, (p[1] - this.antes[1]) / dt] : [0, 0];
  this.antes = [p[0], p[1]];
  camara.updateMatrixWorld();
  this.campo.setFromProjectionMatrix(this.matriz.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse));
  this.ojo[0] = camara.matrixWorld.elements[12];
  this.ojo[1] = camara.matrixWorld.elements[14];
  const lista = this.palomas.avanzar(dt, { p, v }, this.seVe);
  if (lista.length || this.hayPalomas) this.bandada.poner(lista);
  this.hayPalomas = lista.length > 0;
  return lista.some(this.seVeLa);
 }

 destruir() {
  this.destruida = true;
  this.a_medias?.cerca.dispose();
  for (const m of [this.cerca, this.lejos, this.pruebas[0] as THREE.Mesh]) m.geometry.dispose();
  this.material.dispose();
  this.textura.dispose();
  this.bandada.destruir();
 }
}

/** Lo que queda a más de `desde` y a `hasta` metros o menos de `centro`. */
function filtrarVidaDe(trozos: TrozoVida[], centro: Punto, desde: number, hasta: number): DatosVida {
 const vale = (p: Punto) => { const d = lejos(p, centro); return d > desde && d <= hasta; };
 return unirVida(trozos.filter(t => distanciaACaja(centro, t.caja) <= hasta).map(t => filtrarVida(t.datos, vale)));
}
