// Las bicis que hay por el barrio: unas de BiciMAD y otras de reparto, con su mochila detrás. Todas a la vez en pocos dibujos: los cuadros de cada clase, ruedas, pedales y patas.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { despejable, ORDEN_DESPEJE } from './despeje.ts';
import { dosTonos } from './estilo.ts';
import { unirColor } from './figuras.ts';
import { estorbo, libre, type Mundo } from './mundo.ts';
import { AMARILLO, NEGRO } from './paleta.ts';
import { BICI } from './poses.ts';

export const CLASES = ['bicimad', 'reparto'] as const;
export type Clase = (typeof CLASES)[number];
/** `tirada`: en el suelo, de lado, tras un golpe. */
export type Bici = { p: Punto; rumbo: number; clase: Clase; tirada?: boolean; /** La lleva otro jugador. */ va?: Pick<Montada, 'ladeo' | 'vueltas' | 'pedal'> };
/** Lo que cambia en la que se lleva: lo tumbada que va, la cuesta, y las vueltas de sus ruedas y sus pedales. */
export type Montada = { cual: number; ladeo: number; cuesta: number; vueltas: number; pedal: number };

const VISTA = 140;                    // m: más lejos no se dibujan
const PATA = 0.12;                    // rad que se vence sobre la pata de cabra
type V3 = [number, number, number];
/** Un tubo de a a b. */
export function tubo(a: V3, b: V3, r: number): THREE.BufferGeometry {
 const de = new THREE.Vector3(...a), va = new THREE.Vector3(...b).sub(de), l = va.length();
 return new THREE.CylinderGeometry(r, r, l, 8).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), va.normalize())).translate(...a);
}
const { radio: R, delante: D, detras: T, eje: [EZ, EY], biela: B, manillar: [MZ, MY], sillin: S } = BICI;

/** De lado: (hacia delante, hacia arriba), con `ancho` m a cada lado. */
export function lonja(perfil: [number, number][], ancho: number): THREE.BufferGeometry {
 const g = new THREE.ExtrudeGeometry(new THREE.Shape(perfil.map(([z, y]) => new THREE.Vector2(z, y))), { depth: 2 * ancho - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
 return g.translate(0, 0, 0.02 - ancho).rotateY(-Math.PI / 2);
}
type Pieza = [THREE.BufferGeometry, string];
const caja = (x: number, y: number, z: number, p: V3) => new THREE.BoxGeometry(x, y, z).translate(...p);
const AZUL = '#0a78c8', CLARO = '#dfe3ea', NARANJA = '#ff8a3c', ROJO = '#e8402f', COSTURA = '#d99a00', CINTA = '#ffe48a';

/** Letras redondas de trazo gordo, planas y centradas en el origen, con la x de `x` m de alto. Solo las de «bicimad». */
function rotulo(texto: string, x: number): THREE.BufferGeometry[] {
 const g: THREE.BufferGeometry[] = [], w = x * 0.24, r = x / 2;
 let u = 0;
 const palo = (en: number, alto: number) => g.push(new THREE.PlaneGeometry(w, alto).translate(en + w / 2, alto / 2, 0));
 const aro = (en: number, radio: number, y: number, de: number, va: number) => g.push(new THREE.RingGeometry(radio - w, radio, 14, 1, de, va).translate(en + radio, y, 0));
 for (const l of texto) {
  if (l === 'i') { palo(u, x); g.push(new THREE.CircleGeometry(w * 0.68, 10).translate(u + w / 2, x * 1.4, 0)); u += w; }
  else if (l === 'c') { aro(u, r, r, Math.PI / 4, Math.PI * 1.5); u += x * 0.88; }
  else if (l === 'm') { const a = x * 0.36; palo(u, x); for (const k of [0, 1]) { const en = u + k * (2 * a - w); aro(en, a, x - a, 0, Math.PI); g.push(new THREE.PlaneGeometry(w, x - a).translate(en + 2 * a - w / 2, (x - a) / 2, 0)); } u += 4 * a - w; }
  else { aro(u, r, r, 0, Math.PI * 2); palo(l === 'b' ? u : u + x - w, l === 'a' ? x : x * 1.6); u += x; }
  u += x * 0.2;
 }
 for (const y of g) y.translate(-(u - x * 0.2) / 2, -r, 0);
 return g;
}
/** El rótulo por los dos lados, a `x` m del centro: en (z, y), girado `giro` rad visto desde la derecha de la bici, que es por donde se lee hacia delante. */
const porLosDos = (texto: string, alto: number, x: number, z: number, y: number, giro: number): Pieza[] => [-1, 1].flatMap(s =>
 rotulo(texto, alto).map((g): Pieza => [g.rotateZ(-s * giro).rotateY((s * Math.PI) / 2).translate(s * x, y, z), '#ffffff']));
/** Un trozo de guardabarros: de `a` a `b` rad alrededor del eje (0, adelante) y entre los radios `r` y `q`. */
const arco = (z: number, a: number, b: number, r: number, q: number): [number, number][] => {
 const en = (radio: number, t: number): [number, number] => [z + radio * Math.cos(t), R + radio * Math.sin(t)], pasos = Array.from({ length: 11 }, (_, k) => a + ((b - a) * k) / 10);
 return [...pasos.map(t => en(q, t)), ...pasos.reverse().map(t => en(r, t))];
};
/** Manillar con sus puños y sillín: iguales en las dos. */
const mandos = (): Pieza[] => [
 ...[-1, 1].flatMap((s): Pieza[] => [[tubo([0, MY, MZ - 0.02], [s * 0.26, MY, MZ - 0.05], 0.013), NEGRO], [tubo([s * 0.17, MY, MZ - 0.04], [s * 0.27, MY, MZ - 0.055], 0.02), NEGRO]]),
 [lonja([[0.1, S - 0.07], [0.09, S - 0.045], [-0.15, S - 0.045], [-0.17, S - 0.08], [-0.1, S - 0.1]], 0.065), NEGRO],
];

/** La de BiciMAD: cuadro bajo y gordo azul, faldón con el nombre en la rueda de atrás, motor y soporte negro delante. */
function bicimad(): THREE.BufferGeometry {
 const h = 0.12, q = R + 0.045, t = Math.asin(h / q);
 const faldon = Array.from({ length: 17 }, (_, k): [number, number] => { const a = t + ((Math.PI - 2 * t) * k) / 16; return [-T + (q - 0.03) * Math.cos(a), R + (q - 0.03) * Math.sin(a)]; });
 return unirColor([
  // El tubo de delante, el que va al sillín, la barra baja y la vaina.
  [lonja([[0.44, 0.84], [0.52, 0.8], [0.3, 0.2], [0.2, 0.17], [0.17, 0.2], [0.23, 0.3]], 0.045), AZUL],
  [lonja([[-0.08, S - 0.24], [-0.03, S - 0.24], [0.07, 0.42], [0.0, 0.42]], 0.035), AZUL],
  [lonja([[0.3, 0.47], [0.28, 0.42], [-0.04, 0.4], [-0.02, 0.45]], 0.035), AZUL],
  ...[-1, 1].map((s): Pieza => [tubo([s * 0.05, 0.42, 0.02], [s * 0.06, R + 0.01, -T], 0.02), AZUL]),
  [tubo([0, S - 0.24, -0.055], [0, S - 0.08, -0.08], 0.017), CLARO], [tubo([0, S - 0.27, -0.05], [0, S - 0.2, -0.062], 0.034), NEGRO],
  [lonja([[0.24, 0.24], [0.24, 0.36], [0.14, 0.4], [0.03, 0.37], [0.03, 0.26], [0.12, 0.21]], 0.036), NEGRO],
  // Guardabarros: el de atrás, faldón entero con su filo negro; el de delante, solo por detrás.
  [lonja(faldon, 0.045), AZUL], [lonja(arco(-T, t - 0.1, Math.PI - t + 0.1, q - 0.012, q), 0.05), NEGRO],
  ...porLosDos('bici', 0.085, 0.05, -T, R + 0.175, 0),
  [lonja(arco(D, 1.7, 3.0, R - 0.08, q), 0.045), AZUL], [lonja(arco(D, 1.35, 1.75, q - 0.012, q), 0.04), NEGRO],
  ...porLosDos('bicimad', 0.05, 0.05, 0.36, 0.53, Math.atan2(0.6, 0.23)),
  // La horquilla, la potencia y el soporte: base, respaldo y la goma que sujeta el bolso.
  ...[-1, 1].map((s): Pieza => [tubo([s * 0.06, 0.78, 0.53], [s * 0.06, R, D], 0.017), NEGRO]),
  [caja(0.15, 0.03, 0.06, [0, 0.77, 0.53]), NEGRO],
  [lonja([[0.42, 0.82], [0.56, 0.82], [0.58, 0.96], [0.46, 0.98]], 0.06), NEGRO], [tubo([0, 0.95, 0.5], [0, MY, MZ - 0.02], 0.024), NEGRO],
  [lonja([[0.56, 0.86], [0.76, 0.9], [0.77, 0.93], [0.56, 0.92]], 0.1), NEGRO],
  ...[-1, 1].map((s): Pieza => [tubo([s * 0.1, 0.9, 0.76], [s * 0.08, 1.16, 0.78], 0.016), NEGRO]), [tubo([-0.09, 1.16, 0.78], [0.09, 1.16, 0.78], 0.018), NEGRO],
  [tubo([0, 1.15, 0.77], [0, 0.95, 0.56], 0.007), NEGRO],
  [caja(0.07, 0.05, 0.05, [0, 0.84, 0.59]), CLARO], [caja(0.05, 0.05, 0.03, [0, 0.71, -0.1]), ROJO],
  ...mandos(),
 ]);
}

/** La mochila del reparto, en su portaequipajes: amarilla, con costuras, cintas y hebillas, y sin marca. */
function mochila(): Pieza[] {
 const L = 0.21, z = -T - 0.07, y = 0.76, alto = 0.42, medio = y + alto / 2, arriba = y + alto;
 return [
  [caja(2 * L - 0.02, alto - 0.02, 2 * L - 0.02, [0, medio, z]), AMARILLO],
  // Los paneles de delante y de detrás sobresalen un poco, con las esquinas romas.
  ...[-1, 1].map((s): Pieza => {
   const c = 0.045, e = L - 0.012, p = new THREE.Shape([[-e + c, -e], [e - c, -e], [e, -e + c], [e, e - c], [e - c, e], [-e + c, e], [-e, e - c], [-e, -e + c]].map(([u, v]) => new THREE.Vector2(u, v)));
   return [new THREE.ExtrudeGeometry(p, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 1 }).translate(0, medio, z + s * (L - 0.002) - 0.006), AMARILLO];
  }),
  // La cremallera que rodea la tapa y la que baja por los costados.
  [caja(2 * L - 0.014, 0.014, 2 * L - 0.03, [0, arriba - 0.06, z]), COSTURA], [caja(2 * L - 0.014, alto - 0.06, 0.014, [0, medio - 0.03, z + 0.05]), COSTURA],
  // Las dos cintas, el asa y las hebillas.
  ...[-1, 1].flatMap((s): Pieza[] => [
   [caja(0.04, 0.014, 2 * L - 0.02, [s * 0.1, arriba - 0.004, z]), CINTA], [tubo([s * 0.1, arriba, z], [s * 0.05, arriba + 0.035, z], 0.012), CINTA],
   ...[-0.1, 0.12].flatMap((f): Pieza[] => [[caja(0.016, 0.1, 0.035, [s * L, y + 0.04, z + f]), NEGRO]]),
  ]),
  [tubo([-0.055, arriba + 0.035, z], [0.055, arriba + 0.035, z], 0.016), COSTURA],
 ];
}
/** La de reparto: una bici corriente, con portaequipajes y mochila. */
function reparto(): THREE.BufferGeometry {
 const pipa: V3 = [0, 0.86, MZ - 0.02], bajo: V3 = [0, 0.7, MZ + 0.03], eje: V3 = [0, EY, EZ], silla: V3 = [0, S - 0.12, -0.05], P = 0.735;
 return unirColor([
  [tubo(eje, silla, 0.018), ROJO], [tubo(eje, bajo, 0.022), ROJO], [tubo([0, S - 0.2, -0.03], pipa, 0.018), ROJO], [tubo(bajo, [0, MY, MZ - 0.03], 0.02), ROJO],
  ...[-1, 1].flatMap((s): Pieza[] => [
   [tubo([s * 0.04, EY, EZ - 0.02], [s * 0.056, R, -T], 0.012), ROJO], [tubo([s * 0.024, S - 0.2, -0.03], [s * 0.056, R, -T], 0.011), ROJO], [tubo([s * 0.036, 0.68, MZ + 0.035], [s * 0.048, R, D], 0.015), ROJO],
   // El portaequipajes: un larguero y dos tirantes a cada lado.
   [tubo([s * 0.09, P, -0.1], [s * 0.09, P, -T - 0.26], 0.01), NEGRO], [tubo([s * 0.09, P, -T - 0.18], [s * 0.06, R, -T], 0.009), NEGRO], [tubo([s * 0.09, P, -T + 0.12], [s * 0.06, R, -T], 0.009), NEGRO],
  ]),
  ...[-0.14, -T, -T - 0.26].map((z): Pieza => [tubo([-0.09, P, z], [0.09, P, z], 0.01), NEGRO]),
  ...mochila(), ...mandos(),
 ]);
}
/** La pata de cabra: solo en las que están paradas. */
const pata = () => unirColor([[tubo([0.05, EY, 0.02], [0.17, 0.02, -0.06], 0.009), NEGRO]]);
const rueda = () => unirColor([
 [new THREE.TorusGeometry(R - 0.02, 0.02, 6, 24).rotateY(Math.PI / 2), NEGRO],
 [new THREE.TorusGeometry(R - 0.045, 0.01, 4, 24).rotateY(Math.PI / 2), CLARO],
 [new THREE.CylinderGeometry(0.04, 0.04, 0.07, 10).rotateZ(Math.PI / 2), CLARO],
 // Los reflectantes de los radios.
 ...[0, 1].map((k): Pieza => [caja(0.02, 0.03, 0.09, [0, R - 0.09, 0]).rotateX(k * Math.PI), NARANJA]),
 ...[0, 1, 2, 3].map((k): [THREE.BufferGeometry, string] => [new THREE.CylinderGeometry(0.004, 0.004, 2 * R - 0.05, 4).rotateX((k * Math.PI) / 4), NEGRO]),
]);
const pedales = () => unirColor([
 [new THREE.CylinderGeometry(0.075, 0.075, 0.012, 14).rotateZ(Math.PI / 2).translate(-0.05, 0, 0), NEGRO],
 ...[1, -1].flatMap((s): [THREE.BufferGeometry, string][] => [[tubo([s * 0.06, 0, 0], [s * 0.07, 0, s * B], 0.012), NEGRO], [new THREE.BoxGeometry(0.09, 0.02, 0.08).translate(s * 0.115, 0, s * B), NEGRO]]),
]);

export class Bicis {
 readonly grupo = new THREE.Group();
 private material = despejable(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: dosTonos() }));
 private cuadros: Record<Clase, THREE.InstancedMesh>; private ruedas: THREE.InstancedMesh; private pedales: THREE.InstancedMesh; private patas: THREE.InstancedMesh;

 constructor(cuantas: number) {
  this.grupo.name = 'bicis';
  const malla = (g: THREE.BufferGeometry, n: number, nombre: string) => {
   const x = new THREE.InstancedMesh(g, this.material, n);
   x.name = nombre; x.renderOrder = ORDEN_DESPEJE; x.castShadow = true; x.frustumCulled = false; x.count = 0;
   this.grupo.add(x);
   return x;
  };
  this.cuadros = { bicimad: malla(bicimad(), cuantas, 'bicimad'), reparto: malla(reparto(), cuantas, 'reparto') }; this.ruedas = malla(rueda(), cuantas * 2, 'ruedas'); this.pedales = malla(pedales(), cuantas, 'pedales'); this.patas = malla(pata(), cuantas, 'patas');
 }

 private mallas = () => [...CLASES.map(c => this.cuadros[c]), this.ruedas, this.pedales, this.patas];

 /** Las que hay cerca de `yo`, sobre el suelo (`alto`). */
 poner(bicis: readonly Bici[], yo: Punto, alto: (p: Punto) => number, montada: Montada | null): void {
  const base = new THREE.Matrix4(), m = new THREE.Matrix4(), l = new THREE.Matrix4(), e = new THREE.Euler();
  const van: Record<Clase, number> = { bicimad: 0, reparto: 0 };
  let n = 0, quietas = 0;
  bicis.forEach((b, i) => {
   if (Math.hypot(b.p[0] - yo[0], b.p[1] - yo[1]) > VISTA) return;
   const mia = montada?.cual === i ? montada : null, x = mia ?? b.va, s = Math.sin(b.rumbo), c = Math.cos(b.rumbo);
   const cuesta = mia ? mia.cuesta : Math.atan2(alto([b.p[0] + s * D, b.p[1] + c * D]) - alto([b.p[0] - s * T, b.p[1] - c * T]), D + T);
   base.makeRotationFromEuler(e.set(-cuesta, b.rumbo, x ? x.ladeo : b.tirada ? -1.42 : -PATA, 'YXZ')).setPosition(b.p[0], alto(b.p) + (b.tirada ? 0.08 : 0), b.p[1]);
   this.cuadros[b.clase].setMatrixAt(van[b.clase]++, base);
   if (!x && !b.tirada) this.patas.setMatrixAt(quietas++, base);
   this.pedales.setMatrixAt(n, m.multiplyMatrices(base, l.makeRotationX(x?.pedal ?? 0.4).setPosition(0, EY, EZ)));
   for (const [k, z] of [[0, D], [1, -T]]) this.ruedas.setMatrixAt(2 * n + k, m.multiplyMatrices(base, l.makeRotationX(x?.vueltas ?? i).setPosition(0, R, z)));
   n++;
  });
  for (const c of CLASES) this.cuadros[c].count = van[c];
  this.pedales.count = n; this.ruedas.count = 2 * n; this.patas.count = quietas;
  for (const x of this.mallas()) { x.visible = x.count > 0; x.instanceMatrix.needsUpdate = true; }
 }

 dispose(): void {
  for (const x of this.mallas()) { x.geometry.dispose(); x.dispose(); }
  this.material.dispose();
 }
}

/** La bici que se tiene a mano; null si no hay ninguna. */
export function biciCerca(bicis: readonly Bici[], p: Punto): number | null {
 let r: number | null = null, d = AJUSTES.bici.alcance;
 bicis.forEach((b, i) => { const x = Math.hypot(b.p[0] - p[0], b.p[1] - p[1]); if (x <= d) { d = x; r = i; } });
 return r;
}
/** Un sitio libre a un lado de `p` yendo hacia `rumbo`: dónde se pone el pie al bajar, o dónde cae la bici. El mismo `p`, si no hay. */
export function alLado(m: Mundo, p: Punto, rumbo: number, metros = 0.6): Punto {
 for (const s of [1, -1]) {
  const q = (d: number): Punto => [p[0] + Math.cos(rumbo) * s * d, p[1] - Math.sin(rumbo) * s * d];
  // También a medio camino: que no quede al otro lado de una reja. Y sin nada ahí: ni un árbol ni una boca de metro.
  if (libre(m, q(metros)) && libre(m, q(metros / 2)) && !estorbo(m, q(metros), 0.3)) return q(metros);
 }
 return [p[0], p[1]];
}
