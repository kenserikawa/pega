// Lo que se dibuja para jugar en alto: el borde peligroso de un tejado, señalado con una línea amarilla de borde oscuro, las escaleras de incendios, los aleros y el helicóptero que viene con calor 4.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.ts';
import { despejable, ORDEN_DESPEJE } from './despeje.ts';
import { dosTonos } from './estilo.ts';
import { unirColor } from './figuras.ts';
import { altoAlero, type Mundo } from './mundo.ts';
import { AMARILLO, CANTO, CRISTAL, NEGRO, ROJO, SOMBRA_MESA, TINTA } from './paleta.ts';
import { CAPA_TRAZOS } from './trazos.ts';
import type { Tramo } from './pared.ts';
import { alturasRellano, type Borde, EN_ESCALERA, enTramo, type Escalera, type MarcaNivel } from './vertical.ts';

const ANCHO = 0.07, BORDE = 0.03;  // m: lo amarillo, y lo oscuro que asoma a cada lado
const SOBRE = 0.02, DELANTE = 0.004; // m sobre el tejado, y lo amarillo sobre lo oscuro
const FUNDE_S = 0.2;

/** Una tira de un metro a lo largo de x, tumbada: se estira a lo que mida el borde. */
function tira(): THREE.BufferGeometry {
 const puntos: number[] = [], colores: number[] = [];
 for (const [color, w, y] of [[NEGRO, ANCHO / 2 + BORDE, 0], [AMARILLO, ANCHO / 2, DELANTE]] as const) {
  const c = new THREE.Color(color).toArray();
  puntos.push(0, y, w, 1, y, w, 1, y, -w, 0, y, w, 1, y, -w, 0, y, -w);
  for (let i = 0; i < 6; i++) colores.push(...c);
 }
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.Float32BufferAttribute(puntos, 3));
 g.setAttribute('color', new THREE.Float32BufferAttribute(colores, 3));
 return g;
}

/** Lleva la tira de a hasta b. */
function tender(x: THREE.Object3D, { a, b, alto }: Borde, y: number): void {
 const dx = b[0] - a[0], dz = b[1] - a[1], [ya, yb] = alto ?? [y, y], l = Math.hypot(dx, dz);
 x.position.set(a[0], ya + SOBRE, a[1]);
 x.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(yb - ya, l), 'YZX'); // la cuesta, ya girada a lo largo
 x.scale.x = Math.hypot(l, yb - ya);
 x.updateMatrix();
}

export class LineaBorde {
 readonly malla = new THREE.Mesh(tira(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false }));
 /** Lo que dobla la esquina, en la punta de un alero. */
 private punta = new THREE.Mesh(this.malla.geometry, this.malla.material);
 private meta = 0;
 /** Segundos que faltan para que pueda volver a sonar el aire. */
 private callado = 0;

 constructor() {
  this.malla.name = 'borde';
  this.malla.visible = false;
  this.malla.layers.set(CAPA_TRAZOS);
  this.punta.layers.set(CAPA_TRAZOS);
  this.punta.visible = this.punta.matrixAutoUpdate = false;
  this.malla.add(this.punta);
 }

 /** Aún está apareciendo o yéndose. */
 get cambia(): boolean { return this.malla.material.opacity !== this.meta; }

 /** En cada fotograma, el borde que hay cerca (null, ninguno) a la altura `y`. `golpe`: aparece y se va sin fundido. Devuelve si toca que suene el aire: acaba de aparecer y no ha sonado hace poco. */
 poner(b: Borde | null, y: number, dt: number, golpe: boolean): boolean {
  const { malla } = this, { material } = malla, nueva = !!b && !malla.visible;
  this.callado = Math.max(0, this.callado - dt);
  this.meta = b ? 1 : 0;
  if (b) {
   tender(malla, b, y);
   this.punta.visible = !!b.punta;
   // Cuelga de la otra, que está girada y estirada: se le quita lo suyo.
   if (b.punta) { tender(this.punta, b.punta, y); this.punta.matrix.premultiply(malla.matrix.clone().invert()); }
  }
  const paso = golpe ? 1 : dt / FUNDE_S;
  material.opacity = b ? Math.min(1, material.opacity + paso) : Math.max(0, material.opacity - paso);
  malla.visible = material.opacity > 0;
  if (!nueva || this.callado > 0) return false;
  this.callado = AJUSTES.vertical.entreSoplos;
  return true;
 }

 dispose(): void { this.malla.removeFromParent(); this.malla.geometry.dispose(); this.malla.material.dispose(); }
}

const { planta: PLANTA, rellano: RELLANO } = AJUSTES.vertical;
/** En zigzag, m: medio ancho de un tramo de peldaños, lo que baja y lo que abulta cada zanca, los peldaños por planta, su huella y su canto, y dónde empieza (desde el centro) el hueco del suelo por el que se sube. */
const HIERRO = { medio: 0.22, zanca: 0.2, grueso: 0.05, peldanos: 10, huella: 0.24, tabica: 0.05, hueco: -0.35 };
const PASAMANOS = { alto: 1, amarillo: 0.045, borde: 0.022, poste: 0.02, dentro: 0.02 };  // m; `amarillo` y `borde`, medio ancho y lo oscuro a cada lado; `dentro`, del canto del rellano a su barandilla
const MENSULA = { x: 1.05, ancho: 0.045, baja: 0.28, sale: 0.85 };                         // m: las dos que sujetan cada rellano; el de abajo también deja, con ellas, `rellano.libre` sobre la acera
/** La vertical, m: del centro a cada larguero, lo que mide el larguero de frente y de fondo, a cuánto de la pared está, los peldaños por planta y su grueso. */
const GATO = { medio: 0.24, frente: 0.1, fondo: 0.05, pared: 0.1, peldanos: 10, grueso: 0.035 };

type P = [number, number, number];
/** Láminas de color liso, que se ven por las dos caras. x va a lo largo de la pared, y hacia arriba y z hacia fuera. */
class Laminas {
 private puntos: number[] = [];
 private colores: number[] = [];
 cara(color: string, a: P, b: P, c: P, d: P): void {
  this.puntos.push(...a, ...b, ...c, ...a, ...c, ...d);
  const q = new THREE.Color(color).toArray();
  for (let k = 0; k < 6; k++) this.colores.push(...q);
 }
 /** Un rectángulo tumbado a la altura `y`. */
 suelo(color: string, x0: number, x1: number, z0: number, z1: number, y: number): void { this.cara(color, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]); }
 /** Una pared de la altura `y0` a la `y1`, de a hasta b. */
 canto(color: string, [xa, za]: [number, number], [xb, zb]: [number, number], y0: number, y1: number): void { this.cara(color, [xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za]); }
 geometria(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.puntos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(this.colores, 3));
  return g;
 }
}

/**
 * Una planta de una escalera en zigzag: el tramo de peldaños sube hacia +x por su `carril` (metros desde la pared) y sale, por un hueco del suelo, a
 * su rellano. El suelo va en azul claro por arriba y oscuro por abajo, para que se lea macizo desde los dos sitios.
 */
function plantaZigzag(carril: number): THREE.BufferGeometry {
 const l = new Laminas(), { lado } = EN_ESCALERA, { medio, zanca, grueso, peldanos, huella, tabica, hueco } = HIERRO, { alto, amarillo, borde, poste, dentro } = PASAMANOS, { fondo, ancho, canto } = RELLANO;
 const z0 = carril - medio, z1 = carril + medio, m = ancho / 2, y = PLANTA, b = y - canto, sube = PLANTA / (2 * lado);
 /** Una barra de a hasta b, de canto: oscura por fuera y amarilla en medio, también vista desde arriba. */
 const pasamanos = (a: P, c: P) => {
  const h = [-amarillo - borde, -amarillo, amarillo, amarillo + borde], en = ([x, y, z]: P, k: number): P => [x, y + h[k], z];
  for (const [k, color] of [NEGRO, AMARILLO, NEGRO].entries()) l.cara(color, en(a, k), en(c, k), en(c, k + 1), en(a, k + 1));
  const w = Math.abs(a[0] - c[0]) > 1e-6 ? [0, 0.02] : [0.02, 0], de = ([x, y, z]: P, s: number): P => [x + w[0] * s, y + h[3], z + w[1] * s];
  l.cara(AMARILLO, de(a, -1), de(c, -1), de(c, 1), de(a, 1));
 };
 // Las zancas, macizas: por fuera, por dentro y por debajo.
 for (const [de, a] of [[z0, z0 + grueso], [z1 - grueso, z1]]) {
  for (const z of [de, a]) l.cara(TINTA, [-lado, 0, z], [-lado + zanca / sube, 0, z], [lado, y - zanca, z], [lado, y, z]);
  l.cara(SOMBRA_MESA, [-lado + zanca / sube, 0, de], [lado, y - zanca, de], [lado, y - zanca, a], [-lado + zanca / sube, 0, a]);
  l.cara(TINTA, [-lado, 0, de], [lado, y, de], [lado, y, a], [-lado, 0, a]);
 }
 for (let k = 1; k < peldanos; k++) {
  const h = (PLANTA * k) / peldanos, x = -lado + h / sube, x0 = x - huella / 2, x1 = x + huella / 2;
  l.suelo(CANTO, x0, x1, z0 + grueso, z1 - grueso, h);
  l.suelo(SOMBRA_MESA, x0, x1, z0 + grueso, z1 - grueso, h - tabica);
  l.canto(TINTA, [x0, z0 + grueso], [x0, z1 - grueso], h - tabica, h);
 }
 pasamanos([-lado, alto, z1], [hueco, (hueco + lado) * sube + alto, z1]);
 for (const x of [-lado + 0.05, (hueco - lado) / 2, hueco]) l.canto(TINTA, [x - poste, z1], [x + poste, z1], (x + lado) * sube, (x + lado) * sube + alto);
 // El suelo: la mitad por la que no se sube, entera; la otra, menos el hueco.
 const corte = carril < fondo / 2 ? z1 + 0.01 : z0 - 0.01, [h0, h1, e0, e1] = carril < fondo / 2 ? [0, corte, corte, fondo] : [corte, fondo, 0, corte];
 for (const [color, h] of [[CANTO, y], [SOMBRA_MESA, b]] as const) {
  l.suelo(color, -m, m, e0, e1, h);
  l.suelo(color, -m, hueco, h0, h1, h);
  l.suelo(color, lado, m, h0, h1, h);
 }
 for (const z of [0, fondo]) l.canto(TINTA, [-m, z], [m, z], b, y);
 for (const x of [-m, m]) l.canto(TINTA, [x, 0], [x, fondo], b, y);
 for (const x of [hueco, lado]) l.canto(TINTA, [x, h0], [x, h1], b, y);
 l.canto(TINTA, [hueco, corte], [lado, corte], b, y);
 for (const x of [-MENSULA.x, MENSULA.x]) {
  const { ancho: w, sale, baja } = MENSULA;
  for (const s of [-w, w]) l.cara(TINTA, [x + s, b, 0], [x + s, b, sale], [x + s, b - 0.06, sale], [x + s, b - baja, 0]);
  l.cara(SOMBRA_MESA, [x - w, b - baja, 0], [x + w, b - baja, 0], [x + w, b - 0.06, sale], [x - w, b - 0.06, sale]);
  l.canto(TINTA, [x - w, sale], [x + w, sale], b - 0.06, b);
 }
 const f = fondo - dentro, w = m - dentro;
 pasamanos([-w, y + alto, f], [w, y + alto, f]);
 for (const x of [-w, w]) pasamanos([x, y + alto, 0.05], [x, y + alto, f]);
 l.canto(TINTA, [-w, f], [w, f], y + 0.5, y + 0.54);
 for (const x of [-w, w]) l.canto(TINTA, [x, 0.05], [x, f], y + 0.5, y + 0.54);
 for (const x of [-w + poste, -w / 2, 0, w / 2, w - poste]) l.canto(TINTA, [x - poste, f], [x + poste, f], y, y + alto);
 for (const x of [-w, w]) for (const z of [0.07, f - poste]) l.canto(TINTA, [x, z - poste], [x, z + poste], y, y + alto);
 return l.geometria();
}

/** Una planta de una vertical: dos largueros, con el frente amarillo de borde oscuro, y los peldaños entre ellos. */
function plantaVertical(): THREE.BufferGeometry {
 const l = new Laminas(), { medio, frente, fondo, pared, peldanos, grueso } = GATO, z = pared + fondo, { borde } = PASAMANOS;
 for (const s of [-1, 1]) {
  const x = medio * s, x0 = x - frente / 2, x1 = x + frente / 2;
  for (const [color, a, b] of [[NEGRO, x0, x0 + borde], [AMARILLO, x0 + borde, x1 - borde], [NEGRO, x1 - borde, x1]] as const) l.canto(color, [a, z], [b, z], 0, PLANTA);
  for (const x of [x0, x1]) l.canto(TINTA, [x, pared], [x, z], 0, PLANTA);
  // Las patas que la sujetan a la pared.
  for (const y of [PLANTA * 0.25, PLANTA * 0.75]) { l.canto(TINTA, [x, 0], [x, pared], y - 0.03, y + 0.03); l.suelo(TINTA, x - 0.03, x + 0.03, 0, pared, y); }
 }
 const w = medio - frente / 2;
 for (let k = 0; k < peldanos; k++) {
  const y = (PLANTA * (k + 0.5)) / peldanos;
  l.canto(TINTA, [-w, z], [w, z], y - grueso / 2, y + grueso / 2);
  l.suelo(CANTO, -w, w, pared, z, y + grueso / 2);
  l.suelo(SOMBRA_MESA, -w, w, pared, z, y - grueso / 2);
 }
 return l.geometria();
}

/** Todas las escaleras: la misma planta repetida. Un dibujo para las verticales y dos para las de zigzag, uno por cada lado hacia el que se sube. */
export class Escaleras {
 readonly grupo = new THREE.Group();
 readonly mallas: THREE.InstancedMesh[] = [];
 private material = despejable(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

 constructor(l: readonly Escalera[]) {
  const ida: THREE.Matrix4[] = [], vuelta: THREE.Matrix4[] = [], rectas: THREE.Matrix4[] = [];
  for (const e of l) {
   const { a, b, largo, normal: n } = e.tramo, [x, z] = enTramo(e.tramo, e.s, 0), ux = (b[0] - a[0]) / largo, uz = (b[1] - a[1]) / largo, metros = e.yArriba - e.yPie;
   /** De la altura `y0` a la `y1`, y hacia el otro lado con `s` −1. */
   const planta = (s: number, y0: number, y1: number) => new THREE.Matrix4().set(ux * s, 0, n[0], x, 0, (y1 - y0) / PLANTA, 0, e.yPie + y0, uz * s, 0, n[1], z, 0, 0, 0, 1);
   if (e.tipo === 'vertical') { const k = Math.max(1, Math.round(metros / PLANTA)); for (let i = 0; i < k; i++) rectas.push(planta(1, (metros * i) / k, (metros * (i + 1)) / k)); continue; }
   alturasRellano(metros).forEach((y, k, l) => (k % 2 ? vuelta : ida).push(planta(k % 2 ? -1 : 1, k ? l[k - 1] : 0, y)));
  }
  const { carriles } = EN_ESCALERA;
  for (const [sitios, crear] of [[ida, () => plantaZigzag(carriles[0])], [vuelta, () => plantaZigzag(carriles[1])], [rectas, plantaVertical]] as const) {
   if (!sitios.length) continue;
   const malla = new THREE.InstancedMesh(crear(), this.material, sitios.length);
   sitios.forEach((x, k) => malla.setMatrixAt(k, x));
   malla.renderOrder = ORDEN_DESPEJE;
   malla.layers.set(CAPA_TRAZOS); // como las rejas: con el contorno de cómic, unas barras tan juntas se empastarían
   this.mallas.push(malla);
   this.grupo.add(malla);
  }
  this.grupo.name = 'escaleras';
 }

 dispose(): void { this.grupo.removeFromParent(); for (const m of this.mallas) { m.geometry.dispose(); m.dispose(); } this.material.dispose(); }
}

const CORNISA = { grueso: 0.16, borde: 0.03, raya: 0.07, cada: 2 }; // m: lo que baja el canto, lo oscuro junto a lo amarillo, la raya amarilla de arriba, que es lo que se ve desde el tejado, y cada cuánto se quiebra para seguir la cuesta

/** Los aleros por los que se pasa, en un solo dibujo: una losa a ras de los pies, con el filo amarillo. */
export class Cornisas {
 readonly malla: THREE.Mesh;

 constructor(m: Mundo) {
  type P = [number, number, number];
  const puntos: number[] = [], colores: number[] = [], { grueso, borde, raya, cada } = CORNISA, ancho = AJUSTES.vertical.alero;
  const cara = (color: string, a: P, b: P, c: P, d: P) => { puntos.push(...a, ...b, ...c, ...a, ...c, ...d); const q = new THREE.Color(color).toArray(); for (let k = 0; k < 6; k++) colores.push(...q); };
  const filo = [[NEGRO, 0, borde], [AMARILLO, borde, grueso - borde], [NEGRO, grueso - borde, grueso]] as const;
  for (const x of m.aleros ?? []) {
   const n = Math.ceil((x.s1 - x.s0) / cada), en = (k: number, fuera: number, baja: number): P => { const s = x.s0 + ((x.s1 - x.s0) * k) / n, p = enTramo(x.tramo, s, fuera); return [p[0], altoAlero(m, x, s) - baja, p[1]]; };
   for (let k = 0; k < n; k++) {
    for (const [color, de, a] of [[TINTA, 0, ancho - raya - borde], [NEGRO, ancho - raya - borde, ancho - raya], [AMARILLO, ancho - raya, ancho]] as const) cara(color, en(k, de, 0), en(k + 1, de, 0), en(k + 1, a, 0), en(k, a, 0));
    cara(TINTA, en(k, 0, grueso), en(k + 1, 0, grueso), en(k + 1, ancho, grueso), en(k, ancho, grueso));
    for (const [color, de, a] of filo) cara(color, en(k, ancho, de), en(k + 1, ancho, de), en(k + 1, ancho, a), en(k, ancho, a));
   }
   for (const k of [0, n]) for (const [color, de, a] of filo) cara(color, en(k, 0, de), en(k, ancho, de), en(k, ancho, a), en(k, 0, a));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(puntos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colores, 3));
  this.malla = new THREE.Mesh(g, despejable(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  this.malla.renderOrder = ORDEN_DESPEJE;
  this.malla.name = 'cornisas';
  this.malla.layers.set(CAPA_TRAZOS);
 }

 dispose(): void { this.malla.removeFromParent(); this.malla.geometry.dispose(); (this.malla.material as THREE.Material).dispose(); }
}

const SOBRE_PARED = 0.065; // m: por delante de los trazos de la fachada
/** Las rayas de los niveles junto a la cuerda, como listones que salen un poco de la pared: así se ven también desde arriba. Azules, y la del nivel en que se está, más larga y en amarillo con borde oscuro. */
export class MarcasNivel {
 // El mismo programa que las cornisas.
 readonly malla = new THREE.Mesh(new THREE.BufferGeometry(), despejable(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
 private puestas = '';

 constructor() {
  this.malla.renderOrder = ORDEN_DESPEJE;
  this.malla.name = 'marcas de nivel';
  this.malla.layers.set(CAPA_TRAZOS);
  this.malla.visible = false;
 }

 /** `lado`: de qué `s` a qué `s` del tramo van, desde la cuerda (ladoMarcas). null, ninguna. */
 poner(x: { tramo: Tramo; lado: readonly [number, number]; marcas: readonly MarcaNivel[] } | null): void {
  this.malla.visible = !!x;
  if (!x) return;
  const { tramo: t, lado: [de, a], marcas } = x, cuales = JSON.stringify([t.edificio, t.indice, de, marcas]);
  if (cuales === this.puestas) return;
  this.puestas = cuales;
  const { grueso, fondo, mas, borde } = AJUSTES.vertical.marcas, puntos: number[] = [], colores: number[] = [];
  /** Un listón centrado en `y`: su frente, sus cantos de arriba y de abajo y sus dos cabezas. */
  const liston = (color: string, s0: number, s1: number, y: number, alto: number, sale: number) => {
   const c = new THREE.Color(color).toArray(), en = (s: number, h: number, f: number) => { const p = enTramo(t, s, SOBRE_PARED + f); return [p[0], y + (h * alto) / 2, p[1]]; };
   const cara = (...q: number[][]) => { for (const k of [0, 1, 2, 0, 2, 3]) { puntos.push(...q[k]); colores.push(...c); } };
   cara(en(s0, -1, sale), en(s1, -1, sale), en(s1, 1, sale), en(s0, 1, sale));
   for (const h of [-1, 1]) cara(en(s0, h, 0), en(s1, h, 0), en(s1, h, sale), en(s0, h, sale));
   for (const s of [s0, s1]) cara(en(s, -1, 0), en(s, 1, 0), en(s, 1, sale), en(s, -1, sale));
  };
  for (const { y, actual } of marcas) {
   if (!actual) { liston(TINTA, de, a, y, grueso, fondo); continue; }
   // En cruz: por cada cara asoma lo oscuro alrededor de lo amarillo.
   const l = Math.sign(a - de), s0 = de + l * borde, s1 = a + l * (mas - borde), g = grueso * 1.5, f = fondo * 1.5;
   liston(NEGRO, de, a + l * mas, y, g + 2 * borde, f - borde);
   liston(AMARILLO, s0, s1, y, g, f);
   liston(AMARILLO, s0, s1, y, g + 2 * borde + 0.01, f - 2 * borde);
  }
  this.malla.geometry.dispose();
  this.malla.geometry = new THREE.BufferGeometry();
  this.malla.geometry.setAttribute('position', new THREE.Float32BufferAttribute(puntos, 3));
  this.malla.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colores, 3));
 }

 dispose(): void { this.malla.removeFromParent(); this.malla.geometry.dispose(); (this.malla.material as THREE.Material).dispose(); }
}

const CABO = { radio: 0.02, borde: 0.014, cola: 0.7 };              // m: medio grueso de lo amarillo, lo oscuro alrededor y lo que cuelga por debajo de la mano
const GANCHO = { radio: 0.13, grueso: 0.028, borde: 0.018, alto: 0.16 }; // m: la argolla del borde del tejado
const ARRIBA = new THREE.Vector3(0, 1, 0);

/** La cuerda y la argolla a la que se ata, en amarillo con el borde oscuro. La argolla sola dice que ahí se puede colgar. */
export class Cabo {
 readonly grupo = new THREE.Group();
 private claro = despejable(new THREE.MeshBasicMaterial({ color: AMARILLO }), AJUSTES.vertical.caboAlPintar);
 // Por detrás de lo amarillo y más gordo: solo asoma alrededor.
 private oscuro = despejable(new THREE.MeshBasicMaterial({ color: NEGRO, side: THREE.BackSide }), AJUSTES.vertical.caboAlPintar);
 private argolla = new THREE.Group();
 private cuerda = new THREE.Group();
 private cola = new THREE.Group();

 constructor() {
  const mallas = (a: THREE.BufferGeometry, b: THREE.BufferGeometry) => [new THREE.Mesh(a, this.claro), new THREE.Mesh(b, this.oscuro)];
  const { radio, borde } = CABO, tubo = (r: number) => new THREE.CylinderGeometry(r, r, 1, 7, 1, true).translate(0, 0.5, 0), fino = tubo(radio), gordo = tubo(radio + borde);
  this.cuerda.add(...mallas(fino, gordo)); this.cola.add(...mallas(fino, gordo));
  this.argolla.add(...mallas(new THREE.TorusGeometry(GANCHO.radio, GANCHO.grueso, 6, 18), new THREE.TorusGeometry(GANCHO.radio, GANCHO.grueso + GANCHO.borde, 6, 18)));
  this.grupo.name = 'cabo';
  this.grupo.add(this.argolla, this.cuerda, this.cola);
  this.grupo.traverse(o => { o.layers.set(CAPA_TRAZOS); o.renderOrder = ORDEN_DESPEJE; });
  // Lo oscuro, siempre después de lo amarillo: al aclararse no se le suma y no tapa el doble. A igual orden, Three.js los cambiaría según la mano.
  this.grupo.traverse(o => { if (o instanceof THREE.Mesh && o.material === this.oscuro) o.renderOrder += 0.1; });
  this.grupo.visible = false;
 }

 /** `en`: a `s` metros del principio del tramo, en el borde del tejado; null, nada. `mano`: hasta dónde va la cuerda, si la hay echada. */
 poner(en: { tramo: Tramo; s: number } | null, alto = 0, mano: readonly [number, number, number] | null = null): void {
  this.grupo.visible = !!en;
  if (!en) return;
  const { tramo: t, s } = en, [x, z] = enTramo(t, s, 0.02);
  this.argolla.position.set(x, alto + GANCHO.alto, z);
  this.argolla.rotation.y = Math.atan2(t.normal[0], t.normal[1]);
  this.cuerda.visible = this.cola.visible = !!mano;
  if (!mano) return;
  const de = new THREE.Vector3(x, alto + GANCHO.alto - GANCHO.radio, z), v = new THREE.Vector3(...mano).sub(de), l = Math.max(0.01, v.length());
  this.cuerda.position.copy(de);
  this.cuerda.quaternion.setFromUnitVectors(ARRIBA, v.divideScalar(l));
  this.cuerda.scale.y = l;
  this.cola.position.set(...mano);
  this.cola.rotation.x = Math.PI;
  this.cola.scale.y = CABO.cola;
 }

 dispose(): void { this.grupo.removeFromParent(); this.grupo.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.claro.dispose(); this.oscuro.dispose(); }
}

/** El rotor, sobre el suelo de la cabina, y a qué vueltas gira (rad/s). El disco del foco en el suelo, y de dónde sale. */
const ROTOR = { alto: 2.35, largo: 4.6, gira: 21 }, FOCO = { radio: 2.6, lados: 20, sobre: 0.06, morro: 1.6 };

/** El cuerpo, mirando a +x, con los patines a la altura 0. */
function cuerpoHelicoptero(): THREE.BufferGeometry {
 const caja = (x: number, y: number, z: number, en: [number, number, number]) => new THREE.BoxGeometry(x, y, z).translate(...en);
 return unirColor([
  [new THREE.SphereGeometry(1, 12, 8).scale(1.75, 0.95, 0.95).translate(0, 1.25, 0), '#ffffff'],
  [new THREE.SphereGeometry(1, 8, 6, Math.PI * 0.72, Math.PI * 0.56, Math.PI * 0.22, Math.PI * 0.34).scale(1.8, 1, 1).translate(0.03, 1.25, 0), CRISTAL],
  [new THREE.CylinderGeometry(0.34, 0.13, 3.6, 7, 1, true).rotateZ(Math.PI / 2).translate(-3.1, 1.5, 0), TINTA],
  [caja(0.6, 1.3, 0.1, [-4.8, 1.95, 0]), TINTA],
  [caja(0.08, 1, 0.08, [-4.8, 1.6, 0.12]), NEGRO],
  [caja(0.24, 0.5, 0.24, [0, 2.2, 0]), NEGRO],
  ...[-0.8, 0.8].flatMap((z): [THREE.BufferGeometry, string][] => [[caja(2.6, 0.09, 0.09, [0.1, 0.05, z]), NEGRO], ...[-0.6, 0.8].map((x): [THREE.BufferGeometry, string] => [caja(0.07, 0.55, 0.07, [x, 0.3, z * 0.9]), NEGRO])]),
  [caja(0.3, 0.26, 0.3, [FOCO.morro, 0.42, 0]), NEGRO],
 ]);
}

/** La luz: un cono de la punta (0, 1, 0) a un círculo de radio 1 en el suelo, con su mancha y su aro. El cono se ve por dentro y por fuera; la mancha, solo desde arriba: en cuesta la cámara puede quedar por debajo. El alfa va en el color. */
function luz(): THREE.BufferGeometry {
 const p: number[] = [], c: number[] = [], n = FOCO.lados;
 const v = (x: number, y: number, z: number, a: number) => { p.push(x, y, z); c.push(1, 1, 1, a); };
 for (let k = 0; k < n; k++) {
  const [a, b] = [k, k + 1].map(q => (q / n) * 2 * Math.PI), [xa, za, xb, zb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)], d = 0.9;
  v(0, 1, 0, 0.45); v(xb, 0, zb, 0.03); v(xa, 0, za, 0.03);
  v(0, 1, 0, 0.45); v(xa, 0, za, 0.03); v(xb, 0, zb, 0.03);
  v(0, 0, 0, 0.3); v(xb * d, 0, zb * d, 0.3); v(xa * d, 0, za * d, 0.3);
  v(xa * d, 0, za * d, 0.95); v(xb * d, 0, zb * d, 0.95); v(xb, 0, zb, 0.95);
  v(xa * d, 0, za * d, 0.95); v(xb, 0, zb, 0.95); v(xa, 0, za, 0.95);
 }
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
 g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
 return g;
}

/** El helicóptero del calor 4, con su foco (rojo si te da, azul si te busca) y la cuerda por la que baja el policía. */
export class DibujoHelicoptero {
 readonly grupo = new THREE.Group();
 private cuerpo = new THREE.Group();
 private rotor: THREE.Mesh;
 private foco = new THREE.Mesh(luz(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false }));
 private cuerda = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: NEGRO }));
 private material = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: dosTonos(), fog: false });
 private antes: readonly [number, number] | null = null;

 constructor() {
  const palas = unirColor([0, Math.PI / 2].map((g): [THREE.BufferGeometry, string] => [new THREE.BoxGeometry(2 * ROTOR.largo, 0.05, 0.26).rotateY(g), NEGRO]));
  this.rotor = new THREE.Mesh(palas, this.material);
  this.rotor.position.y = ROTOR.alto;
  this.cuerpo.rotation.order = 'YXZ';
  this.cuerpo.add(new THREE.Mesh(cuerpoHelicoptero(), this.material), this.rotor);
  this.foco.layers.set(CAPA_TRAZOS); this.cuerda.layers.set(CAPA_TRAZOS);
  this.foco.matrixAutoUpdate = false;
  this.foco.frustumCulled = false; // su matriz va torcida
  this.grupo.name = 'helicoptero';
  this.grupo.add(this.cuerpo, this.foco, this.cuerda);
  this.grupo.visible = false;
 }

 /** En cada fotograma: dónde está (null, no hay), a dónde apunta y, si alguien baja por la cuerda, hasta dónde llega. `gira`: las palas dan vueltas. */
 poner(h: { p: readonly [number, number]; y: number; te: boolean; apunta: { p: readonly [number, number]; y: number } | null } | null, baja: { p: readonly [number, number]; y: number } | null, dt: number, gira: boolean): void {
  this.grupo.visible = !!h;
  if (!h) { this.antes = null; return; }
  const { cuerpo, antes, foco, cuerda } = this, [x, z] = h.p, dx = antes ? x - antes[0] : 0, dz = antes ? z - antes[1] : 0, anda = Math.hypot(dx, dz);
  cuerpo.position.set(x, h.y, z);
  // Mira hacia donde va, o hacia donde alumbra; de golpe, solo al aparecer o con «reducir movimiento».
  const hacia = h.apunta && (!antes || anda < 0.01) ? [h.apunta.p[0] - x, h.apunta.p[1] - z] : [dx, dz];
  if (Math.hypot(hacia[0], hacia[1]) > (antes && anda >= 0.01 ? 0 : 0.5)) {
   const meta = Math.atan2(-hacia[1], hacia[0]), falta = Math.atan2(Math.sin(meta - cuerpo.rotation.y), Math.cos(meta - cuerpo.rotation.y));
   cuerpo.rotation.y += antes && gira ? falta * (1 - Math.exp(-dt / 0.35)) : falta;
  }
  if (gira) this.rotor.rotation.y = (this.rotor.rotation.y + ROTOR.gira * dt) % (2 * Math.PI);
  this.antes = [x, z];
  foco.visible = !!h.apunta;
  if (h.apunta) {
   const [a, b] = h.apunta.p, y = h.apunta.y + FOCO.sobre, g = cuerpo.rotation.y, r = FOCO.radio;
   foco.material.color.set(h.te ? ROJO : TINTA);
   foco.matrix.set(r, x + Math.cos(g) * FOCO.morro - a, 0, a, 0, h.y + 0.4 - y, 0, y, 0, z - Math.sin(g) * FOCO.morro - b, r, b, 0, 0, 0, 1);
   foco.matrixWorldNeedsUpdate = true;
  }
  cuerda.visible = !!baja;
  if (baja) {
   const v = new THREE.Vector3(x - baja.p[0], h.y + 0.1 - baja.y, z - baja.p[1]), l = v.length();
   cuerda.position.set(baja.p[0], baja.y, baja.p[1]);
   cuerda.quaternion.setFromUnitVectors(ARRIBA, v.divideScalar(l));
   cuerda.scale.y = l;
  }
 }

 dispose(): void { this.grupo.removeFromParent(); this.grupo.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
}
