// Los signos sobre la cabeza de la gente (?, !, teléfono, … y las estrellas de un golpe): planos, de frente a la cámara y con salto al aparecer.
import * as THREE from 'three';
import { AMARILLO, NEGRO } from './paleta.ts';
import { CAPA_TRAZOS } from './trazos.ts';

export type Signo = '?' | '!' | 'telefono' | '…' | 'mareo';
const COLOR: Record<Signo, string> = { '?': AMARILLO, '!': '#ff3b1f', telefono: '#ff9a1f', '…': '#ffffff', mareo: '#ffffff' };
const BORDE = 0.028;
const LEGIBLE = 7, MAYOR = 3;   // desde esos metros crece con la distancia, hasta tantas veces
const SALTO_S = 0.28;

/** Las piezas de cada signo, en metros, con el pie en y = 0; `e` las engorda para hacer el borde. */
function piezas(s: Signo, e: number): THREE.Shape[] {
 const punto = (x: number, y: number, r: number) => new THREE.Shape().absarc(x, y, r + e, 0, 2 * Math.PI, false);
 const poligono = (...p: [number, number][]) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
 const arco = (x: number, y: number, r: number, grueso: number, de: number, a: number) => {
  const f = new THREE.Shape(), g = e / r;
  f.absarc(x, y, r + grueso / 2 + e, de - g, a + g, false);
  f.absarc(x, y, r - grueso / 2 - e, a + g, de - g, true);
  return f;
 };
 if (s === '!') return [punto(0, 0.055, 0.05), poligono([-0.034 - e, 0.14 - e], [0.034 + e, 0.14 - e], [0.066 + e, 0.5 + e], [-0.066 - e, 0.5 + e])];
 if (s === '?') return [punto(0, 0.055, 0.05), poligono([-0.035 - e, 0.14 - e], [0.035 + e, 0.14 - e], [0.035 + e, 0.29 + e], [-0.035 - e, 0.29 + e]), arco(0, 0.385, 0.105, 0.07, -Math.PI / 2, Math.PI * 0.95)];
 if (s === '…') return [-0.15, 0, 0.15].map(x => punto(x, 0.06, 0.045));
 // Tres estrellas de cinco puntas, la de en medio más grande y más alta.
 if (s === 'mareo') return ([[-0.2, 0.08, 0.075], [0, 0.17, 0.1], [0.2, 0.08, 0.075]] as const).map(([x, y, r]) =>
  poligono(...Array.from({ length: 10 }, (_, k): [number, number] => { const a = Math.PI / 2 + (k * Math.PI) / 5, l = k % 2 ? r * 0.45 + e : r + 1.6 * e; return [x + l * Math.cos(a), y + l * Math.sin(a)]; })));
 // Un auricular: el mango en arco y las dos puntas.
 return [arco(0, 0.06, 0.2, 0.075, 0.1 * Math.PI, 0.9 * Math.PI), punto(-0.19, 0.11, 0.07), punto(0.19, 0.11, 0.07)];
}

/** Las dos capas de cada signo (borde y relleno), hechas una vez para todos. */
const HECHOS = new Map<Signo, [THREE.BufferGeometry, THREE.Material][]>();
const capas = (s: Signo) => {
 let c = HECHOS.get(s);
 if (!c) HECHOS.set(s, c = ([[NEGRO, BORDE], [COLOR[s], 0]] as const).map(([color, e]) => [new THREE.ShapeGeometry(piezas(s, e), 16), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })]));
 return c;
};
/** Suelta los signos compartidos (al cerrar la escena). */
export function soltarSignos(): void {
 for (const c of HECHOS.values()) for (const [g, m] of c) { g.dispose(); m.dispose(); }
 HECHOS.clear();
 for (const [g, m] of flash ?? []) { g.dispose(); m.dispose(); }
 flash = null;
}

export class Marca {
 readonly grupo = new THREE.Group();
 private formas = new Map<Signo, THREE.Group>();
 private actual: Signo | null = null;
 private t = 0;

 /** `alto`: a qué altura va, sobre la cabeza de quien lo lleva. */
 constructor(alto = 1.95) { this.grupo.name = 'marca'; this.grupo.position.y = alto; this.grupo.visible = false; }

 private forma(s: Signo): THREE.Group {
  const g = new THREE.Group();
  capas(s).forEach(([forma, m], k) => {
   const x = new THREE.Mesh(forma, m);
   x.position.z = k * 0.012;
   x.layers.set(CAPA_TRAZOS);
   g.add(x);
  });
  this.grupo.add(g);
  this.formas.set(s, g);
  return g;
 }

 /** `cuerpo`: la figura de la que cuelga. `anima`: con el salto del principio. */
 poner(s: Signo | null, dt: number, camara: THREE.Camera, cuerpo: THREE.Object3D, anima = true): void {
  this.t = s === this.actual ? this.t + dt : 0;
  this.actual = s;
  this.grupo.visible = !!s;
  if (!s) return;
  const f = this.formas.get(s) ?? this.forma(s);
  for (const x of this.formas.values()) x.visible = x === f;
  const lejos = Math.min(MAYOR, Math.max(1, camara.position.distanceTo(cuerpo.position) / LEGIBLE));
  const k = anima ? Math.min(1, this.t / SALTO_S) : 1, salto = 1 + 0.7 * (1 - k) ** 2;
  this.grupo.scale.setScalar(lejos * salto);
  this.grupo.quaternion.copy(cuerpo.quaternion).invert().multiply(camara.quaternion);
 }

 /** Como recién hecha: el próximo signo aparece con su salto. */
 olvidar(): void { this.actual = null; this.grupo.visible = false; }

 /** Las formas son de todos (soltarSignos): aquí no hay nada suyo que soltar. */
 dispose(): void { this.grupo.removeFromParent(); }
}

/** El flash de una cámara de fotos: una estrella blanca de ocho puntas, de frente a quien mira, que dura un instante. Sus formas, hechas una vez para todos. */
let flash: [THREE.BufferGeometry, THREE.Material][] | null = null;
const capasFlash = () => flash ??= ([[NEGRO, 0.025], ['#ffffff', 0]] as const).map(([color, e]) => [
 new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: 16 }, (_, k) => { const a = (k * Math.PI) / 8, r = (k % 2 ? 0.09 : k % 4 ? 0.2 : 0.34) + e; return new THREE.Vector2(r * Math.cos(a), r * Math.sin(a)); }))),
 new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })]);
export class Destello {
 readonly malla = new THREE.Group();
 private giro = new THREE.Quaternion();
 constructor() { this.malla.position.set(0.26, 0.2, 0); this.malla.visible = false; }
 poner(si: boolean, camara: THREE.Camera): void {
  this.malla.visible = si;
  if (!si || !this.malla.parent) return;
  if (!this.malla.children.length) capasFlash().forEach(([g, m], k) => { const x = new THREE.Mesh(g, m); x.position.z = k * 0.004; x.layers.set(CAPA_TRAZOS); this.malla.add(x); });
  this.malla.quaternion.copy(this.malla.parent.getWorldQuaternion(this.giro).invert()).multiply(camara.quaternion);
 }
 dispose(): void { this.malla.removeFromParent(); }
}
