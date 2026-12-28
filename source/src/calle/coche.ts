// El coche de la patrulla ficticia: un turismo como los del tráfico, con su franja, sus luces y dos agentes dentro. Sin escudos ni nombres.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { BORDILLO } from '../../datos/lib/plano.ts';
import { AJUSTES } from './ajustes.ts';
import { dosTonos } from './estilo.ts';
import { unirColor } from './figuras.ts';
import { NEGRO, TINTA } from './paleta.ts';
import { LLANO, type Terreno } from './terreno.ts';
import { caja, crearRueda, crearSilueta, FRENO, RUEDA, SILUETAS, SIN_FRENAR } from './turismo.ts';

const { rodar: R } = AJUSTES.trafico;

const RUEDAS = { x: 0.82, z: 1.35 };        // del centro del coche a cada rueda
export const PARPADEO = 250;                       // ms por lado
export const ENCENDIDAS = ['#d3122c', '#1a3fd6'], APAGADA = '#e3e3ea'; // roja y azul

/** Cuánto queda por debajo de la acera el suelo de un sitio: BORDILLO en la calzada y 0 en una calle peatonal (hondoEn, en mundo.ts). */
export type Hondo = (p: Punto) => number;
export const EN_CALZADA: Hondo = () => BORDILLO;

/** Pone un coche en el suelo, inclinado como la cuesta: cada rueda, a la altura del terreno que pisa, y cada eje, a la del suelo de su sitio. */
export function asentar(grupo: THREE.Group, terreno: Terreno, e: { p: Punto; rumbo: number }, hondo: Hondo = EN_CALZADA): void {
 const s = Math.sin(e.rumbo), c = Math.cos(e.rumbo), { x, z } = RUEDAS;
 const alto = (lado: number, frente: number) => terreno.cota(e.p[0] + c * lado + s * frente, e.p[1] - s * lado + c * frente);
 const baja = (frente: number) => hondo([e.p[0] + s * frente, e.p[1] + c * frente]), delante = baja(z), detras = baja(-z);
 const [di, dd, ti, td] = [alto(x, z) - delante, alto(-x, z) - delante, alto(x, -z) - detras, alto(-x, -z) - detras];
 const frente = new THREE.Vector3(s, (di + dd - ti - td) / (4 * z), c), lado = new THREE.Vector3(c, (di + ti - dd - td) / (4 * x), -s);
 const arriba = frente.clone().cross(lado).normalize();
 frente.normalize();
 grupo.position.set(e.p[0], (di + dd + ti + td) / 4, e.p[1]);
 grupo.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(lado.crossVectors(arriba, frente), arriba, frente));
}

/** Lo que lleva de más sobre la chapa de un turismo: la franja y las puertas, los retrovisores, la defensa y el soporte de las luces. */
const extra = (a: number): [THREE.BufferGeometry, string][] => [
 ...[-1, 1].flatMap((s): [THREE.BufferGeometry, string][] => {
  const en = (z: number, y: number, dz: number, dy: number, c = TINTA): [THREE.BufferGeometry, string] => [caja(0.012, dy, dz, [s * 0.903, y, z]), c];
  return [
   en(-0.02, 0.66, 3.5, 0.15), en(-0.02, 0.54, 3.5, 0.03),
   // Cuadros sobre la franja, juntas de las puertas y tiradores.
   ...Array.from({ length: 9 }, (_, k): [THREE.BufferGeometry, string] => [caja(0.02, 0.07, 0.18, [s * 0.903, 0.625 + 0.07 * (k % 2), -1.46 + 0.36 * k]), '#ffffff']),
   ...[0.92, -0.45, -1.42].map(z => en(z, 0.7, 0.015, 0.4)), en(-0.3, 0.83, 0.16, 0.03, NEGRO), en(-1.26, 0.83, 0.16, 0.03, NEGRO),
   [caja(0.2, 0.12, 0.09, [s * 0.92, 1.0, 0.72]), NEGRO],
   [caja(0.05, 0.34, 0.05, [s * 0.32, 0.5, 2.21]), NEGRO],
  ];
 }),
 [caja(0.9, 0.05, 0.06, [0, 0.64, 2.22]), NEGRO], [caja(1.7, 0.12, 0.1, [0, 0.36, -2.14]), TINTA],
 [caja(0.42, 0.11, 0.02, [0, 0.55, -2.17]), '#ffffff'],
 [caja(2 * a - 0.14, 0.05, 0.3, [0, 1.455, -0.42]), NEGRO], [new THREE.CylinderGeometry(0.008, 0.008, 0.5, 5).translate(0.4, 1.68, -1), NEGRO],
];

export class Coche {
 readonly grupo = new THREE.Group();
 private caja = new THREE.Group();
 private luces: THREE.MeshBasicMaterial[] = [];
 private blanco = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: dosTonos() });
 private plano = new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true });
 private freno = new THREE.MeshBasicMaterial({ color: SIN_FRENAR, vertexColors: true });
 private ruedas: THREE.Mesh[] = [];
 private agentes: THREE.Mesh;
 private marcha: { v: number; rumbo: number; ahora: number; giro: number; tuerce: number; cabeceo: number } | null = null;

 private terreno: Terreno;
 private hondo: Hondo;

 constructor(terreno: Terreno = LLANO, hondo: Hondo = EN_CALZADA) {
  this.terreno = terreno;
  this.hondo = hondo;
  this.grupo.name = 'patrulla';
  this.grupo.add(this.caja);
  // Mira hacia +z, con el suelo en y = 0. Es el turismo del tráfico, sin quien lo conduce: los dos agentes van aparte, porque se bajan.
  const s = crearSilueta({ ...SILUETAS[0], extra }, false);
  this.pieza('cuerpo', s.chapa, this.blanco, [0, 0, 0]);
  this.pieza('detalle', s.detalle, this.plano, [0, 0, 0]);
  this.pieza('freno', s.freno, this.freno, [0, 0, 0]);
  this.agentes = this.pieza('agentes', unirColor([0.34, -0.34].flatMap((x): [THREE.BufferGeometry, string][] => [
   [new THREE.CapsuleGeometry(0.15, 0.2, 3, 10).scale(0.8, 1, 1.25).translate(x, 0.94, -0.14), '#9db0ec'], [new THREE.SphereGeometry(0.105, 12, 8).translate(x, 1.2, -0.12), '#e3bd9c'],
   [new THREE.CylinderGeometry(0.13, 0.11, 0.05, 14).translate(x, 1.29, -0.12), NEGRO], [caja(0.16, 0.012, 0.1, [x, 1.265, 0.02]), NEGRO],
  ])), this.plano, [0, 0, 0]);
  const rueda = crearRueda();
  for (const z of [RUEDA.z, -RUEDA.z]) for (const x of [-RUEDA.x, RUEDA.x]) {
   const r = new THREE.Mesh(rueda, this.plano);
   r.name = 'rueda'; r.castShadow = true; r.rotation.order = 'YXZ'; r.position.set(x, RUEDA.radio, z);
   this.grupo.add(r); this.ruedas.push(r);
  }
  for (const [nombre, x] of [['luzI', 0.36], ['luzD', -0.36]] as const) {
   const m = new THREE.MeshBasicMaterial({ color: APAGADA });
   this.luces.push(m);
   this.pieza(nombre, new THREE.CapsuleGeometry(0.075, 0.44, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, 1.5), m, [x, 1.54, -0.42]);
  }
 }

 /**
  * Lo coloca en el suelo, inclinado como la cuesta; `ahora` en ms, para las luces (con `parpadea` a false, las dos encendidas y fijas) y las ruedas.
  * `dentro`: los agentes aún no se han bajado.
  */
 poner(e: { p: Punto; rumbo: number; velocidad?: number }, ahora: number, parpadea: boolean, dentro = true): void {
  asentar(this.grupo, this.terreno, e, this.hondo);
  const v = e.velocidad ?? 0, m = this.marcha ??= { v, rumbo: e.rumbo, ahora, giro: 0, tuerce: 0, cabeceo: 0 }, dt = Math.min(0.1, (ahora - m.ahora) / 1000);
  if (dt > 0) {
   const w = Math.atan2(Math.sin(e.rumbo - m.rumbo), Math.cos(e.rumbo - m.rumbo)) / dt, k = 1 - Math.exp(-dt / R.suave), acelera = (v - m.v) / dt;
   m.giro = (m.giro + (v * dt) / RUEDA.radio) % (2 * Math.PI);
   const pide = Math.abs(v) > 0.3 ? Math.max(-R.tuerce, Math.min(R.tuerce, Math.atan((2 * RUEDA.z * w) / v))) : m.tuerce;
   m.tuerce += (pide - m.tuerce) * k;
   m.cabeceo += (Math.max(-1, Math.min(1, -acelera / R.frenada)) * R.cabeceo - m.cabeceo) * k;
   this.freno.color.set(Math.abs(v) < Math.abs(m.v) - 1.2 * dt || Math.abs(v) < 0.1 ? FRENO : SIN_FRENAR);
  }
  m.v = v; m.rumbo = e.rumbo; m.ahora = ahora;
  this.caja.rotation.x = m.cabeceo;
  this.ruedas.forEach((r, i) => r.rotation.set(m.giro, i < 2 ? m.tuerce : 0, 0));
  this.agentes.visible = dentro;
  const cual = Math.floor(ahora / PARPADEO) % 2;
  this.luces.forEach((l, k) => l.color.set(!parpadea || k === cual ? ENCENDIDAS[k] : APAGADA));
 }

 dispose(): void {
  this.grupo.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  for (const m of [this.blanco, this.plano, this.freno, ...this.luces]) m.dispose();
 }

 private pieza(nombre: string, g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number]): THREE.Mesh {
  const x = new THREE.Mesh(g, m);
  x.name = nombre;
  x.position.set(...p);
  x.castShadow = true;
  this.caja.add(x);
  return x;
 }
}
