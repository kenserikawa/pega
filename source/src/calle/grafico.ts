// El grafo de Three.js de la zona, en trozos de 200 m. Se construye sin WebGL (sirve en Node).
import * as THREE from 'three';
import type { Pegable, Punto, Zona } from '../../datos/lib/tipos.ts';
import { caja } from '../../datos/lib/plano.ts';
import { crearAristas } from './aristas.ts';
import type { Atlas } from './caras.ts';
import type { Materiales } from './estilo.ts';
import { agrupar, geometriaCalles, geometriaCebras, geometriaEdificios, geometriaSuelo } from './geometria.ts';
import { type Tramo, construirObjetos } from './objetos.ts';
import { type Fachada, fachadasACalle } from './trazos.ts';

export const LADO_TROZO = 200;
export type Caja = [Punto, Punto];

export type TrozoObjetos = { caja: Caja; pegables: Pegable[]; mallas: THREE.Mesh[] | null; tramosCuerpo: Tramo[]; tramosCaras: Tramo[] };
export type TrozoTrazos = { caja: Caja; fachadas: Fachada[]; objeto: THREE.Object3D | null };
export type Grafico = {
 raiz: THREE.Group;
 /** Suelo, edificios, calles y cebras: lo que se ve desde el aire. */
 ciudad: THREE.Mesh[];
 /** Las aristas de los edificios, por trozo: los contornos de la vista aérea (a pie de calle van por postproceso). */
 aristas: THREE.Mesh[];
 /** Señales, farolas y semáforos por trozo: se montan al hacer falta (montarObjetos). */
 objetos: TrozoObjetos[];
 /** Fachadas para los trazos por trozo: se calculan al hacer falta (prepararTrazos). */
 trazos: TrozoTrazos[] | null;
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

function malla(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], sombras: { proyecta?: boolean; recibe?: boolean } = {}): THREE.Mesh {
 g.computeBoundingSphere(); // ya, al montar: si no, lo hace el primer fotograma en que se ve
 const x = new THREE.Mesh(g, m);
 x.castShadow = !!sombras.proyecta;
 x.receiveShadow = !!sombras.recibe;
 x.matrixAutoUpdate = false;
 return x;
}

/** El grafo vacío: la raíz y los trozos de objetos por montar. */
export function crearGrafico(zona: Zona): Grafico {
 const objetos = [...agrupar(zona.pegables, p => p.p, LADO_TROZO)]
  .map(([k, pegables]): TrozoObjetos => ({ caja: cajaDeClave(k), pegables, mallas: null, tramosCuerpo: [], tramosCaras: [] }));
 return { raiz: new THREE.Group(), ciudad: [], aristas: [], objetos, trazos: null };
}

/** Monta suelo, edificios, calles y cebras; cede después de cada trozo para poder repartir el trabajo en tareas cortas. */
export function* pasosCiudad(g: Grafico, zona: Zona, m: Materiales): Generator<void, void, void> {
 const poner = (x: THREE.Mesh) => { g.ciudad.push(x); g.raiz.add(x); };
 poner(malla(geometriaSuelo(zona.limite), m.suelo, { recibe: true }));
 yield;
 for (const grupo of agrupar(zona.edificios, e => e.planta[0], LADO_TROZO).values()) {
  poner(malla(geometriaEdificios(grupo), m.edificio, { proyecta: true, recibe: true }));
  yield;
  const aristas = crearAristas(grupo, m.aristas);
  g.aristas.push(aristas);
  g.raiz.add(aristas);
  yield;
 }
 for (const [peatonal, material] of [[false, m.calzada], [true, m.peatonal]] as const)
  for (const grupo of agrupar(zona.calles.filter(c => c.peatonal === peatonal), c => c.eje[0], LADO_TROZO).values()) {
   poner(malla(geometriaCalles(grupo), material, { recibe: true }));
   yield;
  }
 const cebras = geometriaCebras(zona.pegables);
 if (!vacia(cebras)) poner(malla(cebras, m.cebra, { recibe: true }));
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
 const o = construirObjetos(t.pegables, atlas);
 t.mallas = [malla(o.cuerpo, [m.blanco, m.tinta], { proyecta: true, recibe: true }), malla(o.caras, m.caras), malla(o.luces, m.luces)]
  .filter(x => !vacia(x.geometry));
 for (const x of t.mallas) { x.visible = false; g.raiz.add(x); }
 t.tramosCuerpo = o.tramosCuerpo;
 t.tramosCaras = o.tramosCaras;
 return t.mallas;
}

/** Las fachadas que dan a la calle, por trozo, para los trazos: se calculan la primera vez. */
export function prepararTrazos(g: Grafico, zona: Zona): TrozoTrazos[] {
 g.trazos ??= [...agrupar(fachadasACalle(zona.edificios, zona.calles), f => [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2], LADO_TROZO)]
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
