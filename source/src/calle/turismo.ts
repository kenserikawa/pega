// Los coches corrientes del tráfico, todos a la vez: cada silueta (el turismo y la furgoneta) se hace una vez y se dibuja en una sola llamada
// por pieza, por muchos coches que haya. Las ruedas giran con lo que avanza cada uno y las de delante tuercen en las curvas; dentro va alguien
// conduciendo. Con el estilo de tinta de la ciudad.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { asentar, EN_CALZADA, type Hondo } from './coche.ts';
import { despejable, ORDEN_DESPEJE } from './despeje.ts';
import { dosTonos } from './estilo.ts';
import { unirColor } from './figuras.ts';
import { CANTO, CIELO, CRISTAL, TINTA } from './paleta.ts';
import type { Terreno } from './terreno.ts';

const COLORES = ['#ffffff', '#cfd8f1', '#93a6de', '#f1dcc0'];
export const FRENO = '#ff5a36', SIN_FRENAR = '#e9c3ba', FARO = '#fff3cf';
type Perfil = [number, number][];
type V3 = [number, number, number];
export const RUEDA = { radio: 0.32, x: 0.8, z: 1.35, ancho: 0.2 };
const { rodar: R } = AJUSTES.trafico;

/**
 * Una silueta, de lado: (hacia delante, hacia arriba). `carroceria` y `cabina` son las formas con las que golpea (TURISMO en atropello.ts);
 * `lunas`, los huecos de los lados de la cabina, y `tapas`, los cristales que no dejan ver dentro (los de atrás de la furgoneta).
 */
type Silueta = { nombre: string; carroceria: Perfil; cabina: Perfil; ancho: number; lunas: Perfil[]; faros: number; freno: number; conductor: V3; ropa: string; pelo: string; extra: (a: number) => [THREE.BufferGeometry, string][] };
export const SILUETAS: readonly Silueta[] = [
 {
  nombre: 'turismo', ancho: 0.72, faros: 0.58, freno: 0.72, conductor: [0.34, 0, -0.12], ropa: CANTO, pelo: CRISTAL,
  carroceria: [[2.15, 0.3], [2.15, 0.5], [1.98, 0.72], [0.9, 0.92], [-1.95, 0.96], [-2.15, 0.7], [-2.15, 0.3]],
  cabina: [[1, 0.88], [0.2, 1.4], [-1.05, 1.43], [-1.75, 0.9]],
  lunas: [[[0.74, 0.96], [0.14, 1.34], [-0.4, 1.35], [-0.4, 0.96]], [[-0.5, 0.96], [-0.5, 1.35], [-1, 1.36], [-1.48, 0.98]]],
  extra: () => [],
 },
 {
  nombre: 'furgoneta', ancho: 0.8, faros: 0.66, freno: 0.8, conductor: [0.38, 0.16, 0.5], ropa: '#ffffff', pelo: CIELO,
  carroceria: [[2.15, 0.3], [2.15, 0.62], [2.02, 0.9], [1.5, 1.0], [-2.15, 1.0], [-2.15, 0.3]],
  cabina: [[1.52, 0.96], [0.95, 1.82], [-2.08, 1.82], [-2.13, 0.96]],
  lunas: [[[1.26, 1.06], [0.86, 1.68], [0.22, 1.68], [0.22, 1.06]]],
  // La caja va cerrada: un tabique detrás de los asientos, las dos lunas del portón y el riel de la puerta corredera.
  extra: a => [
   [caja(2 * a - 0.08, 0.84, 0.04, [0, 1.39, 0.1]), TINTA],
   ...[-0.36, 0.36].map((x): [THREE.BufferGeometry, string] => [caja(0.52, 0.36, 0.03, [x, 1.46, -2.11]), TINTA]),
   ...[-1, 1].map((s): [THREE.BufferGeometry, string] => [caja(0.02, 0.03, 1.7, [s * (a + 0.012), 1.04, -0.95]), TINTA]),
   ...[-1, 1].map((s): [THREE.BufferGeometry, string] => [caja(0.02, 0.66, 0.03, [s * (a + 0.012), 1.37, -0.1]), TINTA]),
  ],
 },
];
/** Qué silueta lleva el coche `id`: una furgoneta de cada tres. */
export const siluetaDe = (id: number): number => (((id % 3) + 3) % 3 === 2 ? 1 : 0);

export const caja = (x: number, y: number, z: number, p: V3) => new THREE.BoxGeometry(x, y, z).translate(...p);
/** Un perfil con `ancho` m a cada lado del eje (o solo una loncha, de `desde` a `ancho`); con `pasos`, los de las ruedas; con `huecos`, las ventanillas. */
function extruir(perfil: Perfil, ancho: number, o: { pasos?: boolean; huecos?: Perfil[]; desde?: number } = {}): THREE.BufferGeometry {
 const f = new THREE.Shape(perfil.map(([z, y]) => new THREE.Vector2(z, y)));
 if (o.pasos) {
  // El borde de abajo, de atrás adelante, con un arco sobre cada rueda.
  f.curves.length = 0;
  f.moveTo(...perfil[0]);
  for (const p of perfil.slice(1)) f.lineTo(...p);
  for (const z of [-RUEDA.z, RUEDA.z]) { f.lineTo(z - 0.4, 0.3); f.absarc(z, 0.3, 0.4, Math.PI, 0, true); }
  f.closePath();
 }
 for (const h of o.huecos ?? []) f.holes.push(new THREE.Path(h.map(([z, y]) => new THREE.Vector2(z, y))));
 const desde = o.desde ?? -ancho, g = new THREE.ExtrudeGeometry(f, { depth: ancho - desde, bevelEnabled: false, curveSegments: 8 });
 // Se dibuja en (frente, alto) y se extruye a lo ancho: aquí se pone mirando a +z.
 return g.translate(0, 0, desde).rotateY(-Math.PI / 2);
}
/** Vuelta del revés: se ve por dentro. Es el fondo oscuro de la cabina, lo que se ve a través de las lunas. */
function delReves(g: THREE.BufferGeometry): THREE.BufferGeometry {
 const s = g.index ? g.toNonIndexed() : g, p = s.getAttribute('position').array as Float32Array, n = s.getAttribute('normal').array as Float32Array;
 for (let i = 0; i < p.length; i += 9) for (const a of [p, n]) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
 for (let i = 0; i < n.length; i++) n[i] = -n[i];
 if (s !== g) g.dispose();
 return s;
}
/** El perfil, metido `d` m hacia dentro (hacia su centro). */
const encoger = (perfil: Perfil, d: number): Perfil => {
 const c = perfil.reduce((a, p) => [a[0] + p[0] / perfil.length, a[1] + p[1] / perfil.length], [0, 0]);
 return perfil.map(([z, y]) => { const l = Math.hypot(z - c[0], y - c[1]); return [z - (z - c[0]) / l * d, y - (y - c[1]) / l * d]; });
};
/** Solo la forma: lo que lleva un solo color. */
function unir(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
 const g = unirColor(gs.map(x => [x, '#ffffff']));
 g.deleteAttribute('color');
 return g;
}

const GROSOR = 0.05; // m de chapa en los lados y el techo de la cabina
/** `conducido`: con alguien al volante. */
export function crearSilueta(s: Silueta, conducido = true) {
 const a = s.ancho, [cx, cy, cz] = s.conductor, techo = s.cabina.slice(1, -1), alto = Math.max(...s.cabina.map(p => p[1]));
 // La cabina, hueca: dos costados con sus ventanillas y el techo. Por delante y por detrás queda abierta: son el parabrisas y la luneta.
 const costados = [-1, 1].map(l => extruir(s.cabina, l > 0 ? a : -a + GROSOR, { huecos: s.lunas, desde: l > 0 ? a - GROSOR : -a }));
 const tapa = extruir([...techo, ...techo.map(([z, y]): [number, number] => [z, y - GROSOR]).reverse()], a);
 const cabeza: V3 = [cx, 1.2 + cy, cz];
 return {
  chapa: unir([extruir(s.carroceria, 0.9, { pasos: true }), ...costados, tapa]),
  detalle: unirColor([
   // El fondo de la cabina, de la tinta de las lunas de siempre, y quien conduce: se le ve por el parabrisas y por su ventanilla.
   [delReves(extruir(encoger(s.cabina, 0.02), a - GROSOR)), TINTA],
   // El suelo de la cabina, sobre la chapa de la caja: que por las lunas no asome el color del coche.
   [caja(2 * (a - GROSOR), 0.01, s.cabina[0][0] - s.cabina[s.cabina.length - 1][0] - 0.16, [0, Math.max(...s.carroceria.map(p => p[1])) + 0.012, (s.cabina[0][0] + s.cabina[s.cabina.length - 1][0]) / 2]), TINTA],
   ...(conducido ? [
   [new THREE.CapsuleGeometry(0.15, 0.2, 3, 10).scale(0.8, 1, 1.25).translate(cx, 0.94 + cy, cz - 0.02), s.ropa],
   [new THREE.SphereGeometry(0.105, 12, 8).translate(...cabeza), '#e3bd9c'],
   [new THREE.SphereGeometry(0.11, 12, 6, 0, 2 * Math.PI, 0, Math.PI * 0.5).rotateX(-0.5).translate(cabeza[0], cabeza[1] + 0.012, cabeza[2] - 0.006), s.pelo],
   ] as [THREE.BufferGeometry, string][] : []),
   [new THREE.TorusGeometry(0.15, 0.018, 6, 14).rotateX(-0.45).translate(cx, 1.0 + cy, cz + 0.36), CRISTAL],
   [caja(1.1, 0.1, 0.03, [0, 0.42, 2.15]), TINTA],
   ...[-0.68, 0.68].map((x): [THREE.BufferGeometry, string] => [caja(0.32, 0.13, 0.05, [x, s.faros, 2.1]), FARO]),
   ...s.extra(a),
  ]),
  freno: unirColor([-0.7, 0.7].map((x): [THREE.BufferGeometry, string] => [caja(0.3, 0.14, 0.04, [x, s.freno, -2.13]), '#ffffff'])),
  alto,
 };
}
/** Una rueda con su tapacubos: el aspa es lo que deja ver que gira. */
export const crearRueda = () => unirColor([
 [new THREE.CylinderGeometry(RUEDA.radio, RUEDA.radio, RUEDA.ancho, 16).rotateZ(Math.PI / 2), TINTA],
 [new THREE.CylinderGeometry(0.2, 0.2, RUEDA.ancho + 0.02, 12).rotateZ(Math.PI / 2), CANTO],
 [caja(RUEDA.ancho + 0.04, 0.36, 0.07, [0, 0, 0]), TINTA],
 [caja(RUEDA.ancho + 0.04, 0.07, 0.36, [0, 0, 0]), TINTA],
]);

export type CocheVisto = { id: number; p: Punto; rumbo: number; velocidad: number; modelo: number };
/** Lo que se recuerda de cada coche: son números, no formas. */
type Marcha = { giro: number; tuerce: number; cabeceo: number; v: number; rumbo: number; frena: number };
const EJE_X = new THREE.Vector3(1, 0, 0), EJE_Y = new THREE.Vector3(0, 1, 0), BLANCO = new THREE.Color('#ffffff');

export class Flota {
 readonly grupo = new THREE.Group();
 private terreno: Terreno;
 private max: number;
 private hondo: Hondo;
 private chapa = despejable(new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: dosTonos() }));
 private plano = despejable(new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true }));
 private siluetas: { chapa: THREE.InstancedMesh; detalle: THREE.InstancedMesh; freno: THREE.InstancedMesh }[] = [];
 private ruedas: THREE.InstancedMesh;
 private marchas = new Map<number, Marcha>();
 private peana = new THREE.Group();

 /** `max`: cuántos coches caben a la vez (los de más no se dibujan). */
 constructor(terreno: Terreno, max: number, hondo: Hondo = EN_CALZADA) {
  this.terreno = terreno; this.max = max; this.hondo = hondo;
  this.grupo.name = 'flota';
  const malla = (g: THREE.BufferGeometry, m: THREE.Material, n: number, sombra: boolean, nombre: string) => {
   const x = new THREE.InstancedMesh(g, m, n);
   x.name = nombre; x.count = 0; x.castShadow = sombra; x.renderOrder = ORDEN_DESPEJE;
   x.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   // El contorno de todos sus coches se pone a mano en cada fotograma (poner): así se deja de dibujar cuando no hay ninguno a la vista.
   x.boundingSphere = new THREE.Sphere();
   this.grupo.add(x);
   return x;
  };
  for (const s of SILUETAS) {
   const p = crearSilueta(s);
   this.siluetas.push({ chapa: malla(p.chapa, this.chapa, max, true, s.nombre), detalle: malla(p.detalle, this.plano, max, true, 'detalle'), freno: malla(p.freno, this.plano, max, false, 'freno') });
  }
  this.ruedas = malla(crearRueda(), this.plano, max * 4, true, 'ruedas');
  // Todas llevan color por coche, aunque sea blanco: así comparten programa (uno la chapa y otro todo lo demás).
  for (const x of this.grupo.children as THREE.InstancedMesh[]) { for (let i = 0; i < x.instanceMatrix.count; i++) x.setColorAt(i, BLANCO); x.instanceColor!.setUsage(THREE.DynamicDrawUsage); }
 }

 /** Cuántos dibujos cuesta la flota entera en una pasada, a lo sumo: no depende de cuántos coches haya. */
 get dibujos(): number { return this.siluetas.length * 3 + 1; }

 /** Los coches de este fotograma, los que se ven. `dt`: segundos desde el anterior (0: no se mueve nada). */
 poner(coches: readonly CocheVisto[], dt: number): void {
  const cuenta = this.siluetas.map(() => 0), m = new THREE.Matrix4(), local = new THREE.Matrix4(), q = new THREE.Quaternion(), color = new THREE.Color(), centro = new THREE.Vector3();
  let ruedas = 0, n = 0, lejos = 0;
  for (const c of coches.slice(0, this.max)) centro.add(new THREE.Vector3(c.p[0], 0, c.p[1]).divideScalar(Math.min(coches.length, this.max)));
  for (const c of coches.slice(0, this.max)) {
   let e = this.marchas.get(c.id);
   if (!e) this.marchas.set(c.id, e = { giro: (c.id * 1.7) % 6.28, tuerce: 0, cabeceo: 0, v: c.velocidad, rumbo: c.rumbo, frena: 0 });
   if (dt > 0) {
    // Las ruedas dan las vueltas que tocan a lo que avanza; las de delante tuercen lo que pide la curva, y la caja cabecea al frenar y al arrancar.
    const giroRumbo = Math.atan2(Math.sin(c.rumbo - e.rumbo), Math.cos(c.rumbo - e.rumbo)), acelera = (c.velocidad - e.v) / dt, k = 1 - Math.exp(-dt / R.suave);
    e.giro = (e.giro + c.velocidad * dt / RUEDA.radio) % (2 * Math.PI);
    const pide = c.velocidad > 0.3 ? Math.max(-R.tuerce, Math.min(R.tuerce, Math.atan(2 * RUEDA.z * giroRumbo / (c.velocidad * dt)))) : e.tuerce;
    e.tuerce += (pide - e.tuerce) * k;
    e.cabeceo += (Math.max(-1, Math.min(1, -acelera / R.frenada)) * R.cabeceo - e.cabeceo) * k;
    e.frena = c.velocidad < e.v - 0.02 * 60 * dt || c.velocidad < 0.1 ? 1 : 0;
   }
   e.v = c.velocidad; e.rumbo = c.rumbo;
   asentar(this.peana, this.terreno, c, this.hondo);
   this.peana.updateMatrix();
   const s = siluetaDe(c.id), piezas = this.siluetas[s], i = cuenta[s]++;
   // La caja cabecea sobre sus ejes; las ruedas, no.
   m.copy(this.peana.matrix).multiply(local.makeRotationX(e.cabeceo));
   piezas.chapa.setMatrixAt(i, m); piezas.detalle.setMatrixAt(i, m); piezas.freno.setMatrixAt(i, m);
   piezas.chapa.setColorAt(i, color.set(COLORES[c.modelo % COLORES.length]));
   piezas.freno.setColorAt(i, color.set(e.frena ? FRENO : SIN_FRENAR));
   for (const lado of [-1, 1]) for (const eje of [-1, 1]) {
    q.setFromAxisAngle(EJE_Y, eje > 0 ? e.tuerce : 0).multiply(new THREE.Quaternion().setFromAxisAngle(EJE_X, e.giro));
    local.compose(new THREE.Vector3(lado * RUEDA.x, RUEDA.radio, eje * RUEDA.z), q, new THREE.Vector3(1, 1, 1));
    this.ruedas.setMatrixAt(ruedas++, m.copy(this.peana.matrix).multiply(local));
   }
   lejos = Math.max(lejos, Math.hypot(c.p[0] - centro.x, c.p[1] - centro.z)); centro.y += this.peana.position.y / Math.min(coches.length, this.max); n++;
  }
  for (const id of this.marchas.keys()) if (!coches.some(c => c.id === id)) this.marchas.delete(id);
  const mallas = [...this.siluetas.flatMap((x, k) => [x.chapa, x.detalle, x.freno].map(y => [y, cuenta[k]] as const)), [this.ruedas, ruedas] as const];
  for (const [x, k] of mallas) {
   x.count = k; x.visible = k > 0;
   x.boundingSphere!.set(centro, lejos + 4);
   if (k) { x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; }
  }
  void n;
 }

 dispose(): void {
  for (const x of this.grupo.children as THREE.InstancedMesh[]) { x.geometry.dispose(); x.dispose(); }
  for (const m of [this.chapa, this.plano]) m.dispose();
 }
}
