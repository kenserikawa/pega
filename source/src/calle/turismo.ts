// Los coches corrientes del tráfico: la silueta con la que golpean, ruedas, lunas y luces de freno, con el estilo de tinta de la ciudad.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { asentar, EN_CALZADA, type Hondo } from './coche.ts';
import { dosTonos } from './estilo.ts';
import type { Terreno } from './terreno.ts';

const COLORES = ['#ffffff', '#cfd8f1', '#93a6de', '#f1dcc0'];
const FRENO = '#ff5a36', SIN_FRENAR = '#e9c3ba', FARO = '#fff3cf';
type Perfil = [number, number][];
// De lado: (hacia delante, hacia arriba). Las mismas formas que TURISMO en atropello.ts, con los pasos de rueda.
const CARROCERIA: Perfil = [[2.15, 0.3], [2.15, 0.5], [1.98, 0.72], [0.9, 0.92], [-1.95, 0.96], [-2.15, 0.7], [-2.15, 0.3]];
const CABINA: Perfil = [[1, 0.88], [0.2, 1.4], [-1.05, 1.43], [-1.75, 0.9]];
const LUNA_LADO: Perfil = [[0.74, 0.96], [0.14, 1.34], [-0.4, 1.35], [-0.4, 0.96]], LUNA_ATRAS: Perfil = [[-0.5, 0.96], [-0.5, 1.35], [-1, 1.36], [-1.48, 0.98]];
const RUEDA = { radio: 0.32, x: 0.8, z: 1.35 };

/** Un perfil con `ancho` m a cada lado del eje. */
function extruir(perfil: Perfil, ancho: number, pasos = false): THREE.BufferGeometry {
 const f = new THREE.Shape(perfil.map(([z, y]) => new THREE.Vector2(z, y)));
 if (pasos) {
  // El borde de abajo, de atrás adelante, con un arco sobre cada rueda.
  f.curves.length = 0;
  f.moveTo(...perfil[0]);
  for (const p of perfil.slice(1)) f.lineTo(...p);
  for (const z of [-RUEDA.z, RUEDA.z]) { f.lineTo(z - 0.4, 0.3); f.absarc(z, 0.3, 0.4, Math.PI, 0, true); }
  f.closePath();
 }
 const g = new THREE.ExtrudeGeometry(f, { depth: 2 * ancho, bevelEnabled: false, curveSegments: 8 });
 // Se dibuja en (frente, alto) y se extruye a lo ancho: aquí se pone mirando a +z.
 return g.translate(0, 0, -ancho).rotateY(-Math.PI / 2);
}
const caja = (x: number, y: number, z: number, p: [number, number, number]) => new THREE.BoxGeometry(x, y, z).translate(...p);
/** Una luna inclinada entre dos puntos (frente, alto), un pelo por fuera de la cabina. */
function luna([z0, y0]: [number, number], [z1, y1]: [number, number], ancho: number): THREE.BufferGeometry {
 const l = Math.hypot(z1 - z0, y1 - y0);
 return new THREE.BoxGeometry(2 * ancho, l, 0.02).rotateX(Math.atan2(z1 - z0, y1 - y0)).translate(0, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** Todas en una sola: así cada color del coche es un dibujo. */
function unir(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
 const sueltas = gs.map(g => (g.index ? g.toNonIndexed() : g)), r = new THREE.BufferGeometry();
 for (const n of ['position', 'normal']) r.setAttribute(n, new THREE.Float32BufferAttribute(sueltas.flatMap(g => Array.from(g.getAttribute(n).array)), 3));
 for (const g of [...gs, ...sueltas]) g.dispose();
 return r;
}

let piezas: { chapa: THREE.BufferGeometry; tinta: THREE.BufferGeometry; faros: THREE.BufferGeometry; freno: THREE.BufferGeometry } | null = null;
function crearPiezas() {
 const ruedas = [-1, 1].flatMap(s => [-1, 1].map(t => new THREE.CylinderGeometry(RUEDA.radio, RUEDA.radio, 0.2, 16).rotateZ(Math.PI / 2).translate(s * RUEDA.x, RUEDA.radio, t * RUEDA.z)));
 return {
  chapa: unir([extruir(CARROCERIA, 0.9, true), extruir(CABINA, 0.72)]),
  tinta: unir([...ruedas, extruir(LUNA_LADO, 0.73), extruir(LUNA_ATRAS, 0.73), luna([0.9, 0.97], [0.28, 1.36], 0.63), luna([-1.66, 0.97], [-1.13, 1.38], 0.6), caja(1.1, 0.1, 0.03, [0, 0.42, 2.15])]),
  faros: unir([-0.68, 0.68].map(x => caja(0.32, 0.13, 0.05, [x, 0.58, 2.09]))),
  freno: unir([-0.7, 0.7].map(x => caja(0.3, 0.14, 0.04, [x, 0.72, -2.13]))),
 };
}

export class Turismo {
 readonly grupo = new THREE.Group();
 private chapa: THREE.MeshToonMaterial;
 private tinta: THREE.MeshBasicMaterial;
 private faros = new THREE.MeshBasicMaterial({ color: FARO });
 private freno = new THREE.MeshBasicMaterial({ color: SIN_FRENAR });
 private antes = 0;

 private terreno: Terreno;
 private hondo: Hondo;

 constructor(modelo: number, tinta: string, terreno: Terreno, hondo: Hondo = EN_CALZADA) {
  this.terreno = terreno;
  this.hondo = hondo;
  this.chapa = new THREE.MeshToonMaterial({ color: COLORES[modelo % COLORES.length], gradientMap: dosTonos() });
  this.tinta = new THREE.MeshBasicMaterial({ color: tinta });
  this.grupo.name = 'turismo';
  piezas ??= crearPiezas();
  for (const n of ['chapa', 'tinta', 'faros', 'freno'] as const) {
   const m = new THREE.Mesh(piezas[n], this[n]);
   m.castShadow = n === 'chapa' || n === 'tinta';
   this.grupo.add(m);
  }
 }

 poner(e: { p: Punto; rumbo: number; velocidad: number }): void {
  asentar(this.grupo, this.terreno, e, this.hondo);
  this.freno.color.set(e.velocidad < this.antes - 0.02 || e.velocidad < 0.1 ? FRENO : SIN_FRENAR);
  this.antes = e.velocidad;
 }

 /** Las formas son de todos: solo suelta sus colores. */
 dispose(): void { for (const m of [this.chapa, this.tinta, this.faros, this.freno]) m.dispose(); }
}
