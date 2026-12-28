// El grafo de Three.js de la zona, en trozos de 200 m. Se construye sin WebGL (sirve en Node).
import type { Valla } from '../../datos/lib/recintos.ts';
import { geometriaRejas } from './reja.ts';
import * as THREE from 'three';
import type { Pegable, Punto, Zona } from '../../datos/lib/tipos.ts';
import { caja, dentroDePoligono } from '../../datos/lib/plano.ts';
import { crearAristas } from './aristas.ts';
import type { Atlas } from './caras.ts';
import type { Materiales } from './estilo.ts';
import { BORDILLO, agrupar, geometriaBordillos, geometriaCebras, geometriaEdificios, pasosPoligonos, pasosSuelo } from './geometria.ts';
import { type Tramo, construirObjetos } from './objetos.ts';
import { type Terreno, terrenoDe } from './terreno.ts';
import { CAPA_TRAZOS, type Fachada, fachadasACalle } from './trazos.ts';

export const LADO_TROZO = 200;
export type Caja = [Punto, Punto];

export type TrozoObjetos = { caja: Caja; pegables: Pegable[]; mallas: THREE.Mesh[] | null; tramosCuerpo: Tramo[]; tramosCaras: Tramo[] };
export type TrozoTrazos = { caja: Caja; fachadas: Fachada[]; objeto: THREE.Object3D | null };
export type Grafico = {
 raiz: THREE.Group;
 /** Calzada, acera, bordillos, edificios, calles peatonales y cebras: lo que se ve desde el aire. */
 ciudad: THREE.Mesh[];
 /** Las aristas de los edificios, por trozo: los contornos de la vista aérea (a pie de calle van por postproceso). */
 aristas: THREE.Mesh[];
 /** Señales, farolas y semáforos por trozo: se montan al hacer falta (montarObjetos). */
 objetos: TrozoObjetos[];
 /** Fachadas para los trazos por trozo: se calculan al hacer falta (prepararTrazos). */
 trazos: TrozoTrazos[] | null;
 terreno: Terreno;
};

/** Vista aérea: desde el sur, mirando al centro, a la distancia a la que cabe toda la zona (con un 15 % de margen). */
export function poseAerea(limite: Punto[], fov: number, aspecto: number): { posicion: [number, number, number]; mira: [number, number, number] } {
 const [[x0, z0], [x1, z1]] = caja(limite, 0);
 const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
 const vertical = (fov * Math.PI) / 180;
 const util = Math.min(vertical, 2 * Math.atan(Math.tan(vertical / 2) * aspecto));
 const d = (1.15 * Math.max(x1 - x0, z1 - z0)) / (2 * Math.tan(util / 2));
 return { posicion: [cx, 0.82 * d, cz + 0.57 * d], mira: [cx, 0, cz] };
}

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
 * Monta la calzada, la acera con sus bordillos, los edificios, las calles peatonales y las cebras. La calzada es un plano
 * hundido bajo todo el barrio, que se ve por los huecos de la acera. Con un fichero sin aceras, todo el suelo es liso. Cede después de cada trozo para poder repartir el trabajo en tareas cortas.
 */
export function* pasosCiudad(g: Grafico, zona: Zona, m: Materiales, vallas: Valla[] = []): Generator<void, void, void> {
 const poner = (x: THREE.Mesh) => { g.ciudad.push(x); g.raiz.add(x); };
 const hay = zona.aceras.length > 0, t = terrenoDe(zona);
 poner(malla(yield* pasosSuelo(zona.limite, t), hay ? m.calzada : m.suelo, { recibe: true, y: hay ? -BORDILLO : 0 }));
 yield;
 if (hay) {
  poner(malla(yield* pasosPoligonos(zona.aceras, t), m.suelo, { recibe: true }));
  yield;
  poner(malla(geometriaBordillos(zona.aceras, t), m.suelo, { recibe: true }));
  yield;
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
  poner(malla(yield* pasosPoligonos(zona.peatonales, t), m.peatonal, { recibe: true }));
  yield;
 }
 const cebras = geometriaCebras(zona.pegables, p => hay && !zona.aceras.some(a => dentroDePoligono(p, a)), t);
 if (!vacia(cebras)) poner(malla(cebras, m.cebra, { recibe: true }));
 for (const grupo of agrupar(vallas, ([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], LADO_TROZO).values()) {
  yield;
  const x = malla(geometriaRejas(grupo, t), m.tinta);
  x.name = 'rejas';
  x.layers.set(CAPA_TRAZOS); // ya son de tinta: con el contorno de cómic se empastarían
  g.raiz.add(x);
 }
}

/** La ciudad entera de una vez, sin objetos ni fachadas (Node y tests). */
export function construirGrafico(zona: Zona, m: Materiales): Grafico {
 const g = crearGrafico(zona);
 for (const _ of pasosCiudad(g, zona, m));
 return g;
}

/** Monta los objetos de un trozo si no lo estaban (ocultos: quien los monta decide si se ven) y devuelve sus mallas. */
export function montarObjetos(g: Grafico, t: TrozoObjetos, m: Materiales, atlas: Atlas): THREE.Mesh[] {
 if (t.mallas) return t.mallas;
 const o = construirObjetos(t.pegables, atlas, g.terreno);
 t.mallas = [malla(o.cuerpo, [m.blanco, m.tinta], { proyecta: true, recibe: true }), malla(o.caras, m.caras), malla(o.luces, m.luces)]
  .filter(x => !vacia(x.geometry));
 for (const x of t.mallas) { x.visible = false; g.raiz.add(x); }
 t.tramosCuerpo = o.tramosCuerpo;
 t.tramosCaras = o.tramosCaras;
 return t.mallas;
}

/** Las fachadas que dan a la calle, por trozo, para los trazos: se calculan la primera vez. */
export function prepararTrazos(g: Grafico, zona: Zona): TrozoTrazos[] {
 g.trazos ??= [...agrupar(fachadasACalle(zona.edificios, zona.calles, g.terreno), f => [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2], LADO_TROZO)]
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
