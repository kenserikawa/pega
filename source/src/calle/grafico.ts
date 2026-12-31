// El grafo de Three.js de la zona, en trozos de 200 m. Se construye sin WebGL (sirve en Node).
import type { Banda } from '../../datos/lib/bandas.ts';
import type { SueloPrivado } from '../../datos/lib/privado.ts';
import type { Valla } from '../../datos/lib/recintos.ts';
import { geometriaRejas } from './reja.ts';
import * as THREE from 'three';
import type { Pegable, Punto, Zona } from '../../datos/lib/tipos.ts';
import { caja, dentroDePoligono } from '../../datos/lib/plano.ts';
import { aristasClaraboyas, crearAristas, crearLineas } from './aristas.ts';
import type { Atlas } from './caras.ts';
import { ORDEN_DESPEJE } from './despeje.ts';
import type { Materiales } from './estilo.ts';
import type { Claraboya } from './huecos.ts';
import { BORDILLO, Malla, agrupar, geometriaBordillos, geometriaEdificios, pasosPoligonos, pasosSuelo, ponerCebras, trocear, perforar } from './geometria.ts';
import { type Tramo, construirObjetos } from './objetos.ts';
import { pasosPintura } from './pintura.ts';
import { geometriaRebajes, ponerMarcas } from './vados.ts';
import { type Terreno, terrenoDe } from './terreno.ts';
import { CAPA_TRAZOS, type Fachada, fachadasACalle } from './trazos.ts';

export const LADO_TROZO = 200;
/** m que va el cristal de una claraboya por encima de su tejado. */
const ALZA_CLARABOYA = 0.04;
/** El suelo va en celdas más grandes: con 200 m se ahorra poco más a pie de calle y desde el aire serían un centenar de dibujos más. */
const LADO_SUELO = 400;
export type Caja = [Punto, Punto];

export type TrozoObjetos = { caja: Caja; pegables: Pegable[]; mallas: THREE.Mesh[] | null; tramosCuerpo: Tramo[]; tramosCaras: Tramo[] };
export type TrozoTrazos = { caja: Caja; fachadas: Fachada[]; objeto: THREE.Object3D | null };
export type Grafico = {
 raiz: THREE.Group;
 /** Calzada, acera, bordillos, edificios, calles peatonales y la pintura del suelo: lo que se ve desde el aire. */
 ciudad: THREE.Mesh[];
 /** Las aristas de los edificios, por trozo: los contornos de la vista aérea (a pie de calle van por postproceso). */
 aristas: THREE.Mesh[];
 /** Señales, farolas y semáforos por trozo: se montan al hacer falta (montarObjetos). */
 objetos: TrozoObjetos[];
 /** Fachadas para los trazos por trozo: se calculan al hacer falta (prepararTrazos). */
 trazos: TrozoTrazos[] | null;
 terreno: Terreno;
};

export function distanciaACaja(p: Punto, [[x0, z0], [x1, z1]]: Caja): number {
 return Math.hypot(Math.max(x0 - p[0], 0, p[0] - x1), Math.max(z0 - p[1], 0, p[1] - z1));
}

const cajaDeClave = (k: string): Caja => {
 const [i, j] = k.split(',').map(Number);
 return [[i * LADO_TROZO, j * LADO_TROZO], [(i + 1) * LADO_TROZO, (j + 1) * LADO_TROZO]];
};

const vacia = (g: THREE.BufferGeometry) => g.getAttribute('position').count === 0;

function malla(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], { y = 0, ...sombras }: { proyecta?: boolean; recibe?: boolean; y?: number } = {}): THREE.Mesh {
 g.computeBoundingSphere(); // ya, al montar: si no, lo hace el primer fotograma en que se ve
 const x = new THREE.Mesh(g, m);
 x.castShadow = !!sombras.proyecta;
 x.receiveShadow = !!sombras.recibe;
 x.position.y = y;
 x.updateMatrix();
 x.matrixAutoUpdate = false;
 return x;
}

/** El grafo vacío: la raíz y los trozos de objetos por montar. */
export function crearGrafico(zona: Zona): Grafico {
 const terreno = terrenoDe(zona);
 const objetos = [...agrupar(zona.pegables, p => p.p, LADO_TROZO)]
  .map(([k, pegables]): TrozoObjetos => ({ caja: cajaDeClave(k), pegables, mallas: null, tramosCuerpo: [], tramosCaras: [] }));
 return { raiz: new THREE.Group(), ciudad: [], aristas: [], objetos, trazos: null, terreno };
}

/**
 * Monta la calzada, la acera con sus bordillos, los edificios, las calles peatonales, el suelo de los recintos y la pintura de la calzada (cebras incluidas). La calzada es un plano
 * hundido bajo todo el barrio, que se ve por los huecos de la acera. `huecos`: donde no hay suelo ninguno (las bocas de metro). `bandas`: dónde se aparca. Con un fichero sin aceras, todo el suelo es liso. Cede después de cada trozo para poder repartir el trabajo en tareas cortas.
 */
export function* pasosCiudad(g: Grafico, zona: Zona, m: Materiales, vallas: Valla[] = [], privado: SueloPrivado | null = null, huecos: readonly Punto[][] = [], bandas: readonly Banda[] = [], claraboyas: readonly Claraboya[] = []): Generator<void, void, void> {
 const poner = (x: THREE.Mesh) => { g.ciudad.push(x); g.raiz.add(x); };
 const hay = zona.aceras.length > 0, t = terrenoDe(zona);
 const suelo = function* (partes: THREE.BufferGeometry[], material: THREE.Material, y = 0) {
  for (let k = 0; huecos.length && k < partes.length; k++) { partes[k] = perforar(partes[k], huecos); yield; }
  for (const x of yield* trocear(partes, LADO_SUELO)) { poner(malla(x, material, { recibe: true, y })); yield; }
 };
 yield* suelo([yield* pasosSuelo(zona.limite, t)], hay ? m.calzada : m.suelo, hay ? -BORDILLO : 0);
 if (hay) {
  const acera = yield* pasosPoligonos(zona.aceras, t);
  yield;
  yield* suelo([acera, geometriaBordillos(zona.aceras, t), ...(zona.vados?.length ? [geometriaRebajes(zona.vados, zona.aceras, t)] : [])], m.suelo);
 }
 for (const grupo of agrupar(zona.edificios, e => e.planta[0], LADO_TROZO).values()) {
  poner(malla(geometriaEdificios(grupo, t), m.edificio, { proyecta: true, recibe: true }));
  yield;
  const aristas = crearAristas(grupo, m.aristas, t);
  g.aristas.push(aristas);
  g.raiz.add(aristas);
  yield;
 }
 if (zona.peatonales.length) {
  yield* suelo([yield* pasosPoligonos(zona.peatonales, t)], m.peatonal);
 }
 // Las claraboyas de los patios tapados: el cristal, un pelo por encima de su tejado, y su marco, que como las aristas solo se ve desde el aire.
 if (claraboyas.length) {
  const tapas = new Map(zona.edificios.map(e => [e.id, e])), cristal = new Malla();
  const puestas = claraboyas.flatMap(c => { const e = tapas.get(c.tapa); return e ? [{ esquinas: c.esquinas, alto: t.base(e) + e.altura + ALZA_CLARABOYA }] : []; });
  for (const { esquinas: [a, b, c, d], alto } of puestas) for (const [p, q, r] of [[a, b, c], [a, c, d]]) {
   // Mirando hacia arriba, vayan como vayan las esquinas.
   const [u, v] = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) >= 0 ? [q, r] : [r, q];
   cristal.triXYZ(p[0], alto, p[1], u[0], alto, u[1], v[0], alto, v[1], 0, 1, 0);
  }
  if (puestas.length) {
   poner(malla(cristal.geometria(), m.claraboya, { recibe: true }));
   const marco = crearLineas(aristasClaraboyas(puestas), m.aristas);
   g.aristas.push(marco);
   g.raiz.add(marco);
  }
  yield;
 }
 for (const [poligonos, y] of privado ? [[privado.acera, 0], [privado.calzada, -BORDILLO]] as const : []) {
  if (!poligonos.length) continue;
  poner(malla(yield* pasosPoligonos(poligonos, t), m.privado, { recibe: true, y }));
  yield;
 }
 // Las cebras y las rayas de la calzada, en una sola malla: ni un dibujo más.
 const pintura = new Malla();
 ponerCebras(pintura, zona.pegables, p => hay && !zona.aceras.some(a => dentroDePoligono(p, a)), t);
 yield;
 if (hay && zona.vados) ponerMarcas(pintura, zona.vados, zona.aceras, t);
 yield* pasosPintura(pintura, zona, t, vallas, privado, huecos, bandas);
 const pintado = pintura.geometria();
 if (!vacia(pintado)) poner(malla(pintado, m.cebra, { recibe: true }));
 for (const grupo of agrupar(vallas, ([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], LADO_TROZO).values()) {
  yield;
  const x = malla(geometriaRejas(grupo, t), m.tinta);
  x.name = 'rejas';
  x.layers.set(CAPA_TRAZOS); // ya son de tinta: con el contorno de cómic se empastarían
  g.raiz.add(x);
 }
}

/** La ciudad entera de una vez, sin objetos ni fachadas (Node y tests). */
export function construirGrafico(zona: Zona, m: Materiales, huecos: readonly Punto[][] = []): Grafico {
 const g = crearGrafico(zona);
 for (const _ of pasosCiudad(g, zona, m, [], null, huecos));
 return g;
}

/** Monta los objetos de un trozo si no lo estaban (ocultos: quien los monta decide si se ven) y devuelve sus mallas. */
export function montarObjetos(g: Grafico, t: TrozoObjetos, m: Materiales, atlas: Atlas): THREE.Mesh[] {
 if (t.mallas) return t.mallas;
 const o = construirObjetos(t.pegables, atlas, g.terreno);
 t.mallas = [malla(o.cuerpo, [m.blanco, m.tinta], { proyecta: true, recibe: true }), malla(o.caras, m.caras), malla(o.luces, m.luces)]
  .filter(x => !vacia(x.geometry));
 for (const x of t.mallas) { x.visible = false; x.renderOrder = ORDEN_DESPEJE; g.raiz.add(x); }
 t.tramosCuerpo = o.tramosCuerpo;
 t.tramosCaras = o.tramosCaras;
 return t.mallas;
}

/** Las fachadas que dan a la calle, por trozo, para los trazos: se calculan la primera vez. */
export function prepararTrazos(g: Grafico, zona: Zona): TrozoTrazos[] {
 g.trazos ??= [...agrupar(fachadasACalle(zona.edificios, zona.calles, g.terreno, zona.vados), f => [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2], LADO_TROZO)]
  .map(([k, fachadas]): TrozoTrazos => ({ caja: cajaDeClave(k), fachadas, objeto: null }));
 return g.trazos;
}

/** El trozo más cercano a p que cumple «pendiente», a una distancia de su caja de como mucho «radio». */
export function masCercanoPendiente<T extends { caja: Caja }>(trozos: T[], p: Punto, pendiente: (t: T) => boolean, radio = Infinity): T | null {
 let mejor: T | null = null, dMejor = radio;
 for (const t of trozos) {
  if (!pendiente(t)) continue;
  const d = distanciaACaja(p, t.caja);
  if (d <= dMejor && (!mejor || d < dMejor)) { mejor = t; dMejor = d; }
 }
 return mejor;
}
