// Las motos de la patrulla ficticia: carenado blanco, una franja, dos cofres y dos luces detrás. Sin escudos ni nombres.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { tubo } from './bici.ts';
import { ENCENDIDAS, APAGADA, PARPADEO } from './coche.ts';
import { dosTonos } from './estilo.ts';
import { unirColor } from './figuras.ts';
import { CANTO, CRISTAL, NEGRO, TINTA } from './paleta.ts';
import { MOTO } from './poses.ts';
import { Balanceo } from './rodar.ts';

const { radio: R, delante: D, detras: T, sillin: S, manillar: [MZ, MY] } = MOTO;
const caja = (x: number, y: number, z: number, p: [number, number, number]) => new THREE.BoxGeometry(x, y, z).translate(...p);
/** De lado: (hacia delante, hacia arriba), con `ancho` m a cada lado. */
function lonja(perfil: [number, number][], ancho: number): THREE.BufferGeometry {
 const g = new THREE.ExtrudeGeometry(new THREE.Shape(perfil.map(([z, y]) => new THREE.Vector2(z, y))), { depth: 2 * ancho - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
 return g.translate(0, 0, 0.02 - ancho).rotateY(-Math.PI / 2);
}
const BLANCO = '#ffffff';
const crearCuerpo = () => unirColor([
 // Depósito y carenado, el frontal con su cúpula, el colín y los cofres.
 [lonja([[0.62, 0.5], [0.72, 0.82], [0.5, 0.98], [0.18, 0.92], [0.12, 0.74], [0.2, 0.42]], 0.17), BLANCO],
 [lonja([[0.7, 0.74], [0.86, 0.84], [0.72, 1.02], [0.58, 1.0]], 0.2), BLANCO],
 [lonja([[0.78, 1.0], [0.66, 1.3], [0.62, 1.3], [0.66, 1.0]], 0.15), CRISTAL],
 [lonja([[0.14, 0.66], [0.14, S - 0.08], [-0.56, S - 0.02], [-0.78, S - 0.02], [-0.6, 0.64]], 0.12), BLANCO],
 [lonja([[0.16, S - 0.08], [0.14, S], [-0.5, S + 0.02], [-0.52, S - 0.06]], 0.13), NEGRO],
 ...[-1, 1].flatMap((s): [THREE.BufferGeometry, string][] => [
  [caja(0.16, 0.3, 0.42, [s * 0.25, 0.68, -0.58]), BLANCO], [caja(0.165, 0.07, 0.425, [s * 0.25, 0.7, -0.58]), TINTA],
  [caja(0.012, 0.09, 0.4, [s * 0.172, 0.72, 0.42]), TINTA],
  [tubo([s * 0.09, 0.8, 0.68], [s * 0.09, R, D], 0.026), CANTO], [tubo([s * 0.08, 0.4, 0.05], [s * 0.09, R, -T], 0.028), NEGRO],
  [tubo([s * 0.05, MY - 0.04, MZ + 0.08], [s * 0.34, MY, MZ], 0.016), NEGRO], [tubo([s * 0.24, MY, MZ + 0.01], [s * 0.37, MY, MZ - 0.01], 0.024), NEGRO],
  [tubo([s * 0.2, 0.98, 0.7], [s * 0.36, 1.12, 0.66], 0.01), NEGRO], [caja(0.12, 0.07, 0.03, [s * 0.4, 1.14, 0.66]), NEGRO],
  [tubo([s * 0.1, 0.32, MOTO.estribo[0]], [s * 0.26, 0.32, MOTO.estribo[0]], 0.016), NEGRO],
 ]),
 [caja(0.26, 0.34, 0.4, [0, 0.44, 0.22]), NEGRO], [tubo([0.15, 0.32, 0.1], [0.17, 0.42, -0.86], 0.04), CANTO],
 [caja(0.34, 0.24, 0.3, [0, S + 0.16, -0.68]), BLANCO], [caja(0.345, 0.06, 0.305, [0, S + 0.15, -0.68]), TINTA],
 [caja(0.22, 0.1, 0.03, [0, 0.88, 0.85]), '#fff3cf'], [caja(0.2, 0.06, 0.03, [0, S - 0.06, -0.79]), '#ff5a36'],
 [caja(0.14, 0.03, 0.4, [0, 2 * R + 0.02, D]), BLANCO],
]);
const crearRueda = () => unirColor([
 [new THREE.TorusGeometry(R - 0.06, 0.06, 8, 22).rotateY(Math.PI / 2), NEGRO],
 [new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10).rotateZ(Math.PI / 2), CANTO],
 ...[0, 1, 2].map((k): [THREE.BufferGeometry, string] => [caja(0.04, 2 * R - 0.12, 0.035, [0, 0, 0]).rotateX((k * Math.PI) / 3), CANTO]),
]);

export class Moto {
 readonly grupo = new THREE.Group();
 readonly balanceo = new Balanceo();
 private material = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: dosTonos() });
 private luces: THREE.MeshBasicMaterial[] = [];
 private ruedas: THREE.Mesh[] = [];
 private alto: (p: Punto) => number;

 /** `alto`: la altura del suelo en un punto. */
 constructor(alto: (p: Punto) => number) {
  this.alto = alto;
  this.grupo.name = 'moto';
  this.grupo.rotation.order = 'YXZ';
  const pieza = (g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number]) => { const x = new THREE.Mesh(g, m); x.position.set(...p); x.castShadow = true; this.grupo.add(x); return x; };
  pieza(crearCuerpo(), this.material, [0, 0, 0]);
  const rueda = crearRueda();
  this.ruedas = [D, -T].map(z => pieza(rueda, this.material, [0, R, z]));
  for (const x of [0.1, -0.1]) {
   const m = new THREE.MeshBasicMaterial({ color: APAGADA });
   this.luces.push(m);
   pieza(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10), m, [x, S + 0.33, -0.72]);
  }
 }

 /** `sola`: aparcada, sobre la pata de cabra. */
 poner(e: { p: Punto; rumbo: number; velocidad: number }, sola: boolean, ahora: number, parpadea: boolean, dt: number): void {
  const b = this.balanceo.avanzar(e, this.alto, [D, T], R, dt);
  this.grupo.position.set(e.p[0], this.alto(e.p), e.p[1]);
  this.grupo.rotation.set(-b.cuesta, e.rumbo, sola ? -0.16 : b.ladeo);
  for (const r of this.ruedas) r.rotation.x = b.vueltas;
  const cual = Math.floor(ahora / PARPADEO) % 2;
  this.luces.forEach((m, k) => m.color.set(!parpadea || k === cual ? ENCENDIDAS[k] : APAGADA));
 }

 dispose(): void {
  this.grupo.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  for (const m of [this.material, ...this.luces]) m.dispose();
 }
}
