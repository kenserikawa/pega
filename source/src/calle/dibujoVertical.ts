// Lo que se dibuja para jugar en alto: el borde peligroso de un tejado, señalado con una línea amarilla de borde oscuro, las escaleras de incendios y los aleros.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.ts';
import { despejable, ORDEN_DESPEJE } from './despeje.ts';
import { altoAlero, type Mundo } from './mundo.ts';
import { AMARILLO, NEGRO, TINTA } from './paleta.ts';
import { CAPA_TRAZOS } from './trazos.ts';
import type { Tramo } from './pared.ts';
import { type Borde, EN_ESCALERA, enTramo, type Escalera, tramosDeEscalera } from './vertical.ts';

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

const PLANTA = AJUSTES.vertical.planta, MEDIO = AJUSTES.vertical.anchoEscalera / 2;
const HIERRO = { dentro: 0.08, fuera: 0.62, canto: 0.09, peldanos: 8, huella: 0.17, tabica: 0.05 }; // m desde la pared hasta cada lado, y lo que abultan las piezas
const PASAMANOS = { alto: 1, amarillo: 0.045, borde: 0.022, poste: 0.02 };                          // m; `amarillo` y `borde`, medio ancho y lo oscuro a cada lado

/**
 * Un tramo de escalera de una planta: los peldaños suben hacia +x y acaban en un rellano. x va a lo largo de la pared, y hacia arriba y z hacia fuera.
 * Son láminas de color liso, que se ven por las dos caras: con más grueso, el triple de triángulos para unas barras de pocos centímetros.
 */
function planta(): THREE.BufferGeometry {
 type P = [number, number, number];
 const puntos: number[] = [], colores: number[] = [];
 const cara = (color: string, a: P, b: P, c: P, d: P) => { puntos.push(...a, ...b, ...c, ...a, ...c, ...d); const q = new THREE.Color(color).toArray(); for (let k = 0; k < 6; k++) colores.push(...q); };
 const { lado } = EN_ESCALERA, { dentro, fuera, canto, peldanos, huella, tabica } = HIERRO, { alto, amarillo, borde, poste } = PASAMANOS;
 /** Una barra de a hasta b, de canto: oscura por fuera y amarilla en medio. */
 const pasamanos = (a: P, b: P) => {
  const h = [-amarillo - borde, -amarillo, amarillo, amarillo + borde], sube = ([x, y, z]: P, k: number): P => [x, y + h[k], z];
  for (const [k, color] of [NEGRO, AMARILLO, NEGRO].entries()) cara(color, sube(a, k), sube(b, k), sube(b, k + 1), sube(a, k + 1));
 };
 for (const z of [dentro, fuera]) cara(TINTA, [-lado - canto, 0, z], [-lado, 0, z], [lado, PLANTA, z], [lado - canto, PLANTA, z]); // las zancas
 for (let k = 1; k < peldanos; k++) {
  const x = lado * ((2 * k) / peldanos - 1) - canto / 2, y = (PLANTA * k) / peldanos, x0 = x - huella / 2, x1 = x + huella / 2;
  cara(TINTA, [x0, y, dentro], [x1, y, dentro], [x1, y, fuera], [x0, y, fuera]);
  cara(TINTA, [x0, y, dentro], [x0, y, fuera], [x0, y - tabica, fuera], [x0, y - tabica, dentro]);
 }
 const x0 = lado - canto, y = PLANTA, b = PLANTA - tabica * 2;
 cara(TINTA, [x0, y, dentro], [MEDIO, y, dentro], [MEDIO, y, fuera], [x0, y, fuera]); // el rellano, con su canto
 cara(TINTA, [x0, y, fuera], [MEDIO, y, fuera], [MEDIO, b, fuera], [x0, b, fuera]);
 cara(TINTA, [MEDIO, y, dentro], [MEDIO, y, fuera], [MEDIO, b, fuera], [MEDIO, b, dentro]);
 pasamanos([-lado - canto, alto, fuera], [x0, y + alto, fuera]);
 pasamanos([x0, y + alto, fuera], [MEDIO, y + alto, fuera]);
 pasamanos([MEDIO, y + alto, dentro], [MEDIO, y + alto, fuera]);
 for (const [x, pie] of [[MEDIO - poste, y], [x0, y], [-canto / 2, y / 2]]) cara(TINTA, [x - poste, pie, fuera], [x + poste, pie, fuera], [x + poste, pie + alto, fuera], [x - poste, pie + alto, fuera]);
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.Float32BufferAttribute(puntos, 3));
 g.setAttribute('color', new THREE.Float32BufferAttribute(colores, 3));
 return g;
}

/** Todas las escaleras de incendios en un solo dibujo: la misma planta repetida, un tramo hacia cada lado. */
export class Escaleras {
 readonly malla: THREE.InstancedMesh;

 constructor(l: readonly Escalera[]) {
  const sitios = l.flatMap(e => {
   const { cuantos, primero } = tramosDeEscalera(e.yArriba - e.yPie), { a, b, largo, normal: n } = e.tramo, [x, z] = enTramo(e.tramo, e.s, 0), ux = (b[0] - a[0]) / largo, uz = (b[1] - a[1]) / largo;
   // El de abajo se estira o se encoge para llegar justo a la acera.
   return Array.from({ length: cuantos }, (_, k) => { const s = k % 2 ? -1 : 1, y = e.yPie + (k && primero + (k - 1) * PLANTA); return new THREE.Matrix4().set(ux * s, 0, n[0], x, 0, k ? 1 : primero / PLANTA, 0, y, uz * s, 0, n[1], z, 0, 0, 0, 1); });
  });
  this.malla = new THREE.InstancedMesh(planta(), despejable(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), sitios.length);
  this.malla.renderOrder = ORDEN_DESPEJE;
  sitios.forEach((x, k) => this.malla.setMatrixAt(k, x));
  this.malla.name = 'escaleras';
  this.malla.layers.set(CAPA_TRAZOS); // como las rejas: con el contorno de cómic, unas barras tan juntas se empastarían
 }

 dispose(): void { this.malla.removeFromParent(); this.malla.geometry.dispose(); (this.malla.material as THREE.Material).dispose(); this.malla.dispose(); }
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

const CABO = { radio: 0.02, borde: 0.014, cola: 0.7 };              // m: medio grueso de lo amarillo, lo oscuro alrededor y lo que cuelga por debajo de la mano
const GANCHO = { radio: 0.13, grueso: 0.028, borde: 0.018, alto: 0.16 }; // m: la argolla del borde del tejado
const ARRIBA = new THREE.Vector3(0, 1, 0);

/** La cuerda y la argolla a la que se ata, en amarillo con el borde oscuro. La argolla sola dice que ahí se puede colgar. */
export class Cabo {
 readonly grupo = new THREE.Group();
 private claro = new THREE.MeshBasicMaterial({ color: AMARILLO, transparent: true });
 // Por detrás de lo amarillo y más gordo: solo asoma alrededor.
 private oscuro = new THREE.MeshBasicMaterial({ color: NEGRO, transparent: true, side: THREE.BackSide });
 private argolla = new THREE.Group();
 private cuerda = new THREE.Group();
 private cola = new THREE.Group();

 constructor() {
  const mallas = (a: THREE.BufferGeometry, b: THREE.BufferGeometry) => [new THREE.Mesh(b, this.oscuro), new THREE.Mesh(a, this.claro)];
  const { radio, borde } = CABO, tubo = (r: number) => new THREE.CylinderGeometry(r, r, 1, 7, 1, true).translate(0, 0.5, 0), fino = tubo(radio), gordo = tubo(radio + borde);
  this.cuerda.add(...mallas(fino, gordo)); this.cola.add(...mallas(fino, gordo));
  this.argolla.add(...mallas(new THREE.TorusGeometry(GANCHO.radio, GANCHO.grueso, 6, 18), new THREE.TorusGeometry(GANCHO.radio, GANCHO.grueso + GANCHO.borde, 6, 18)));
  this.grupo.name = 'cabo';
  this.grupo.add(this.argolla, this.cuerda, this.cola);
  this.grupo.traverse(o => { o.layers.set(CAPA_TRAZOS); o.renderOrder = ORDEN_DESPEJE; });
  this.grupo.visible = false;
 }

 /** `en`: a `s` metros del principio del tramo, en el borde del tejado; null, nada. `mano`: hasta dónde va la cuerda, si la hay echada. `ve`: cuánto se ve. */
 poner(en: { tramo: Tramo; s: number } | null, alto = 0, mano: readonly [number, number, number] | null = null, ve = 1): void {
  this.grupo.visible = !!en && ve > 0;
  if (!en) return;
  const { tramo: t, s } = en, [x, z] = enTramo(t, s, 0.02);
  this.argolla.position.set(x, alto + GANCHO.alto, z);
  this.argolla.rotation.y = Math.atan2(t.normal[0], t.normal[1]);
  this.cuerda.visible = this.cola.visible = !!mano;
  this.claro.opacity = this.oscuro.opacity = ve;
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
