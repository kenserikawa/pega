// El grafo de Three.js de la zona, en trozos de 200 m. Se construye sin WebGL (sirve en Node).
import * as THREE from 'three';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { caja } from '../../datos/lib/plano.ts';
import type { Atlas } from './caras.ts';
import type { Materiales } from './estilo.ts';
import { agrupar, geometriaCalles, geometriaCebras, geometriaEdificios, geometriaSuelo } from './geometria.ts';
import { type Tramo, construirObjetos } from './objetos.ts';
import { type Fachada, fachadasACalle } from './trazos.ts';

export const LADO_TROZO = 200;
export type Caja = [Punto, Punto];

export type Grafico = {
 raiz: THREE.Group;
 ciudad: THREE.Mesh[];
 objetos: { caja: Caja; mallas: THREE.Mesh[]; tramosCuerpo: Tramo[]; tramosCaras: Tramo[] }[];
 trazos: { caja: Caja; fachadas: Fachada[]; objeto: THREE.Object3D | null }[];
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
 const x = new THREE.Mesh(g, m);
 x.castShadow = !!sombras.proyecta;
 x.receiveShadow = !!sombras.recibe;
 x.matrixAutoUpdate = false;
 return x;
}

export function construirGrafico(zona: Zona, m: Materiales, atlas: Atlas): Grafico {
 const raiz = new THREE.Group();
 const ciudad: THREE.Mesh[] = [malla(geometriaSuelo(zona.limite), m.suelo, { recibe: true })];
 for (const grupo of agrupar(zona.edificios, e => e.planta[0], LADO_TROZO).values())
  ciudad.push(malla(geometriaEdificios(grupo), m.edificio, { proyecta: true, recibe: true }));
 for (const [peatonal, material] of [[false, m.calzada], [true, m.peatonal]] as const)
  for (const grupo of agrupar(zona.calles.filter(c => c.peatonal === peatonal), c => c.eje[0], LADO_TROZO).values())
   ciudad.push(malla(geometriaCalles(grupo), material, { recibe: true }));
 const cebras = geometriaCebras(zona.pegables);
 if (!vacia(cebras)) ciudad.push(malla(cebras, m.cebra, { recibe: true }));
 raiz.add(...ciudad);

 const objetos: Grafico['objetos'] = [];
 for (const [k, grupo] of agrupar(zona.pegables, p => p.p, LADO_TROZO)) {
  const t = construirObjetos(grupo, atlas);
  const mallas = [malla(t.cuerpo, [m.blanco, m.tinta], { proyecta: true, recibe: true }), malla(t.caras, m.caras), malla(t.luces, m.luces)]
   .filter(x => !vacia(x.geometry));
  raiz.add(...mallas);
  objetos.push({ caja: cajaDeClave(k), mallas, tramosCuerpo: t.tramosCuerpo, tramosCaras: t.tramosCaras });
 }

 const trazos: Grafico['trazos'] = [];
 for (const [k, fachadas] of agrupar(fachadasACalle(zona.edificios, zona.calles), f => [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2], LADO_TROZO))
  trazos.push({ caja: cajaDeClave(k), fachadas, objeto: null });

 return { raiz, ciudad, objetos, trazos };
}
