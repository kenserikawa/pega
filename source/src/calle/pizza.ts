// La pizza del reparto: si un coche te tira yendo en la bici de la mochila, sale una caja, se abre al caer y suelta unos trozos, alguno ya mordido. De adorno: ni se coge ni estorba.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { unirColor } from './figuras.ts';
import { GRAVEDAD } from './fisica.ts';
import { alturaSuelo, moverCuerpo, type Mundo } from './mundo.ts';

const { pizza: A } = AJUSTES;
type V3 = [number, number, number];
/** Algo que cae: `y`, su base; `vuelco`, lo que ha volteado (rad; derecho, 0); `normal`, hacia dónde mira el suelo en el que está. */
export type Cosa = { p: Punto; y: number; v: Punto; vy: number; rumbo: number; vuelco: number; voltea: number; botes: number; cae: boolean; normal: V3 };
export type Trozo = Cosa & { mordido: boolean };

const ATRAS = 0.62, ALTURA = 0.95;           // m: dónde va la mochila, desde el centro de la bici y sobre el suelo
const REBOTE = 0.35, ROCE = 5, ABRIR_S = 0.22; // lo que le queda de velocidad en cada bote; m/s² que pierde resbalando; s
const PASO = 1 / 60;                         // s: un fotograma largo se da en varios
const hacia = (a: number, d: number): Punto => [Math.sin(a) * d, Math.cos(a) * d];

export class Pizza {
 caja: (Cosa & { abierta: number }) | null = null;
 trozos: Trozo[] = [];
 /** La caja da en el suelo. */
 alSuelo: (() => void) | null = null;
 private m: Mundo;
 private azar: () => number;

 constructor(m: Mundo, azar: () => number) { this.m = m; this.azar = azar; }

 vaciar(): void { this.caja = null; this.trozos = []; }

 /** Sale de la mochila de la bici que está en `p` mirando a `rumbo`; `golpe`: la velocidad del coche (m/s). Con `quieto` («reducir movimiento») está ya en el suelo. */
 soltar(p: Punto, rumbo: number, golpe: Punto, quieto: boolean): void {
  this.vaciar();
  const g = Math.hypot(...golpe), a = g ? Math.atan2(golpe[0], golpe[1]) : rumbo + Math.PI, v = Math.max(2, Math.min(4.5, g * 0.4));
  const de = moverCuerpo(this.m, p, hacia(rumbo + Math.PI, ATRAS)), y = alturaSuelo(this.m, de) + ALTURA;
  this.caja = { ...this.nueva(de, y, a, v, 2.4), rumbo, voltea: 7, abierta: 0 };
  if (!quieto) return;
  this.posar(this.caja, hacia(a, 1));
  this.caja.abierta = 1;
  this.repartir(this.caja);
  for (const t of this.trozos) this.posar(t, [t.v[0] * 0.4, t.v[1] * 0.4]);
 }

 /** Un fotograma. Devuelve si algo se mueve todavía. */
 avanzar(dt: number, yo: Punto): boolean {
  const c = this.caja;
  if (!c) return false;
  if (Math.hypot(c.p[0] - yo[0], c.p[1] - yo[1]) > A.seVa) { this.vaciar(); return false; }
  for (let queda = dt; queda > 1e-6; queda -= PASO) {
   const s = Math.min(PASO, queda);
   if (c.botes) c.abierta = Math.min(1, c.abierta + s / ABRIR_S);
   if (c.cae) this.caida(c, s);
   if (c.botes && !this.trozos.length) { this.alSuelo?.(); this.repartir(c); }
   for (const t of this.trozos) if (t.cae) this.caida(t, s);
  }
  return c.cae || c.abierta < 1 || this.trozos.some(t => t.cae);
 }

 private nueva(p: Punto, y: number, a: number, v: number, vy: number): Cosa {
  return { p: [p[0], p[1]], y, v: hacia(a, v), vy, rumbo: this.azar() * 2 * Math.PI, vuelco: 0, voltea: 0, botes: 0, cae: true, normal: [0, 1, 0] };
 }

 /** Los trozos salen de la caja en abanico, hacia donde iba. */
 private repartir(c: Cosa): void {
  const n = this.azar() < 0.5 ? 3 : 4, mordidos = this.azar() < 0.5 ? 1 : 2, a = Math.atan2(c.v[0], c.v[1]);
  for (let k = 0; k < n; k++) {
   const abre = ((k + 0.5) / n - 0.5) * 4.4 + (this.azar() - 0.5) * 0.5;
   // Alternados: los mordidos no quedan juntos.
   this.trozos.push({ ...this.nueva(c.p, c.y + 0.08, a + abre, 2 + this.azar() * 1.4, 2.2 + this.azar() * 1.2), voltea: (this.azar() < 0.5 ? -1 : 1) * (7 + this.azar() * 5), mordido: k % 2 === 0 && k / 2 < mordidos });
  }
 }

 private posar(c: Cosa, d: Punto): void {
  c.p = moverCuerpo(this.m, c.p, d); c.y = alturaSuelo(this.m, c.p); c.v = [0, 0]; c.vy = 0; c.vuelco = 0; c.botes = 1; c.cae = false;
  c.normal = this.normal(c.p);
 }

 private caida(c: Cosa, dt: number): void {
  c.p = moverCuerpo(this.m, c.p, [c.v[0] * dt, c.v[1] * dt]);
  const suelo = alturaSuelo(this.m, c.p);
  // Tras el primer bote se endereza: acaba boca arriba.
  if (!c.botes) c.vuelco += c.voltea * dt;
  else { const meta = Math.round(c.vuelco / (2 * Math.PI)) * 2 * Math.PI; c.vuelco += (meta - c.vuelco) * (1 - Math.exp(-dt / 0.07)); }
  if (c.botes < 3) {
   c.vy -= GRAVEDAD * dt; c.y += c.vy * dt;
   if (c.y > suelo) return;
   c.botes++; c.y = suelo; c.vy = Math.abs(c.vy) * REBOTE;
   c.v = [c.v[0] * 0.7, c.v[1] * 0.7]; c.normal = this.normal(c.p);
   return;
  }
  // Resbalando, hasta pararse.
  c.y = suelo;
  const v = Math.hypot(...c.v), queda = Math.max(0, v - ROCE * dt);
  c.v = v ? [(c.v[0] / v) * queda, (c.v[1] / v) * queda] : [0, 0];
  if (!queda) this.posar(c, [0, 0]);
 }

 /** La cuesta del suelo en `p`; en un bordillo, plano. */
 private normal(p: Punto): V3 {
  const D = 0.15, h = (x: number, z: number) => alturaSuelo(this.m, [p[0] + x, p[1] + z]), x = (h(-D, 0) - h(D, 0)) / (2 * D), z = (h(0, -D) - h(0, D)) / (2 * D), l = Math.hypot(x, 1, z);
  return Math.hypot(x, z) > 0.25 ? [0, 1, 0] : [x / l, 1 / l, z / l];
 }
}

// ---------- las formas ----------

const LADO = 0.46, ALTO = 0.06, LARGO = 0.27, MEDIO = 0.42; // m: la caja y el trozo; rad: medio trozo
const AUMENTO = 1.25;                        // los trozos, algo más grandes de lo suyo: se ven desde la cámara de detrás
const CARTON = '#d8a76a', DENTRO = '#efcf9c', CANTO = '#b98549', ROJO = '#e8402f', MASA = '#f0cf95', QUESO = '#f7b53c', BORDE = '#bd7a35', PEPERONI = '#c62f25', ALBAHACA = '#3f8f3a';
type Pieza = [THREE.BufferGeometry, string];
const bloque = (x: number, y: number, z: number, en: V3) => new THREE.BoxGeometry(x, y, z).translate(...en);

/** El trozo visto desde arriba, con la punta en el origen y el borde hacia +y; `encoge` m más pequeño por los lados. Mordido, le faltan la punta y un lado a bocados. */
function planta(mordido: boolean, largo: number, encoge: number): THREE.Shape {
 const en = (r: number, a: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r], medio = MEDIO - encoge / largo, s = new THREE.Shape();
 if (!mordido) s.moveTo(0, encoge * 2);
 else {
  // Tres bocados redondos, de un lado a otro.
  const cortes: [number, number][] = [en(largo * 0.72, -medio), [-0.028, largo * 0.44], [0.03, largo * 0.4], en(largo * 0.5, medio)];
  s.moveTo(...cortes[3]);
  for (let k = 2; k >= 0; k--) {
   const [x, y] = cortes[k], [x0, y0] = cortes[k + 1];
   s.quadraticCurveTo((x + x0) / 2 + 0.004, (y + y0) / 2 + 0.05, x, y);
  }
 }
 for (let k = 0; k <= 8; k++) s.lineTo(...en(largo, -medio + (2 * medio * k) / 8));
 s.closePath();
 return s;
}
function trozo(mordido: boolean): THREE.BufferGeometry {
 const capa = (encoge: number, largo: number, alto: number, y: number) => new THREE.ExtrudeGeometry(planta(mordido, largo, encoge), { depth: alto, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, y, LARGO / 2);
 const rodaja = (x: number, r: number, radio: number, color: string): Pieza => [new THREE.CylinderGeometry(radio, radio, 0.008, 12).translate(x, 0.031, LARGO / 2 - r), color];
 const borde = Array.from({ length: 6 }, (_, k): Pieza => {
  const a = -MEDIO + ((k + 0.5) * 2 * MEDIO) / 6;
  return [new THREE.CapsuleGeometry(0.02, (2 * MEDIO * LARGO) / 6, 3, 8).rotateZ(Math.PI / 2).rotateY(-a).translate(Math.sin(a) * LARGO, 0.022, LARGO / 2 - Math.cos(a) * LARGO), BORDE];
 });
 return unirColor([
  [capa(0, LARGO, 0.018, 0), MASA], [capa(0.008, LARGO - 0.012, 0.01, 0.018), QUESO], ...borde,
  rodaja(-0.045, 0.205, 0.026, PEPERONI), rodaja(0.045, 0.2, 0.026, PEPERONI),
  ...(mordido ? [] : [rodaja(0.004, 0.13, 0.026, PEPERONI)]), rodaja(0.002, 0.225, 0.009, ALBAHACA),
 ]).scale(AUMENTO, AUMENTO, AUMENTO);
}
const base = () => unirColor([
 [bloque(LADO, 0.008, LADO, [0, 0.004, 0]), DENTRO],
 ...[-1, 1].flatMap((s): Pieza[] => [[bloque(0.008, ALTO, LADO, [(s * LADO) / 2, ALTO / 2, 0]), CARTON], [bloque(LADO, ALTO, 0.008, [0, ALTO / 2, (s * LADO) / 2]), CARTON]]),
]);
/** La tapa, con la bisagra en el origen y el resto hacia +z. */
const tapa = () => unirColor([
 [bloque(LADO + 0.01, 0.008, LADO + 0.01, [0, 0.006, LADO / 2]), CARTON], [bloque(LADO - 0.02, 0.004, LADO - 0.02, [0, 0, LADO / 2]), DENTRO], [bloque(LADO + 0.01, 0.03, 0.008, [0, -0.006, LADO + 0.004]), CANTO],
 // Un trozo de pizza estampado, y ninguna marca.
 [new THREE.CylinderGeometry(0.15, 0.15, 0.003, 24).translate(0, 0.0115, LADO / 2), ROJO], [new THREE.CylinderGeometry(0.11, 0.11, 0.003, 3).translate(0, 0.0135, LADO / 2), DENTRO],
]);

const TRES = { arriba: new THREE.Vector3(0, 1, 0), normal: new THREE.Vector3(), q: new THREE.Quaternion(), giro: new THREE.Euler(), donde: new THREE.Vector3(), uno: new THREE.Vector3(1, 1, 1), m: new THREE.Matrix4() };
/** Dónde y cómo queda `c`; de canto, se levanta para no hundirse. */
function sitio(c: Cosa, medio: number): THREE.Matrix4 {
 const { arriba, normal, q, giro, donde, uno, m } = TRES;
 q.setFromUnitVectors(arriba, normal.set(...c.normal)).multiply(new THREE.Quaternion().setFromEuler(giro.set(c.vuelco, c.rumbo, 0, 'YXZ')));
 return m.compose(donde.set(c.p[0], c.y + 0.004 + Math.abs(Math.sin(c.vuelco)) * medio, c.p[1]), q, uno);
}

export class DibujoPizza {
 readonly grupo = new THREE.Group();
 readonly enteros: THREE.InstancedMesh; readonly mordidos: THREE.InstancedMesh;
 private caja = new THREE.Group(); private tapa: THREE.Mesh; private base: THREE.Mesh;

 /** `cosas`: el material de lo que lleva la gente, con los colores por vértice. */
 constructor(cosas: THREE.Material) {
  this.grupo.name = 'pizza'; this.grupo.visible = false;
  this.base = new THREE.Mesh(base(), cosas); this.tapa = new THREE.Mesh(tapa(), cosas);
  this.tapa.position.set(0, ALTO, -LADO / 2);
  this.enteros = new THREE.InstancedMesh(trozo(false), cosas, 4); this.mordidos = new THREE.InstancedMesh(trozo(true), cosas, 4);
  this.caja.matrixAutoUpdate = false;
  this.caja.add(this.base, this.tapa);
  this.grupo.add(this.caja, this.enteros, this.mordidos);
  for (const x of this.mallas()) x.castShadow = true;
  this.enteros.frustumCulled = this.mordidos.frustumCulled = false; // se mueven: los límites de la malla no valen
 }
 private mallas = () => [this.base, this.tapa, this.enteros, this.mordidos];

 poner(x: Pizza): void {
  const c = x.caja;
  this.grupo.visible = !!c;
  if (!c) return;
  this.caja.matrix.copy(sitio(c, LADO / 2)); this.caja.matrixWorldNeedsUpdate = true;
  this.tapa.rotation.x = -1.95 * c.abierta;
  for (const [malla, si] of [[this.enteros, false], [this.mordidos, true]] as const) {
   const van = x.trozos.filter(t => t.mordido === si);
   van.forEach((t, i) => malla.setMatrixAt(i, sitio(t, (LARGO * AUMENTO) / 2)));
   malla.count = van.length; malla.visible = van.length > 0; malla.instanceMatrix.needsUpdate = true;
  }
 }

 dispose(): void { for (const x of this.mallas()) x.geometry.dispose(); this.enteros.dispose(); this.mordidos.dispose(); }
}
