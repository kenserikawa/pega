// Los signos sobre la cabeza de la gente (?, !, teléfono, …): planos, de frente a la cámara y con salto al aparecer.
import * as THREE from 'three';
import { AMARILLO, NEGRO } from './paleta.ts';
import { CAPA_TRAZOS } from './trazos.ts';

export type Signo = '?' | '!' | 'telefono' | '…';
const COLOR: Record<Signo, string> = { '?': AMARILLO, '!': '#ff3b1f', telefono: '#ff9a1f', '…': '#ffffff' };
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
 // Un auricular: el mango en arco y las dos puntas.
 return [arco(0, 0.06, 0.2, 0.075, 0.1 * Math.PI, 0.9 * Math.PI), punto(-0.19, 0.11, 0.07), punto(0.19, 0.11, 0.07)];
}

export class Marca {
 readonly grupo = new THREE.Group();
 private formas = new Map<Signo, THREE.Group>();
 private materiales: THREE.Material[] = [];
 private actual: Signo | null = null;
 private t = 0;

 constructor() { this.grupo.name = 'marca'; this.grupo.position.y = 1.95; this.grupo.visible = false; }

 private forma(s: Signo): THREE.Group {
  const g = new THREE.Group();
  for (const [color, e, z] of [[NEGRO, BORDE, 0], [COLOR[s], 0, 0.012]] as const) {
   const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), x = new THREE.Mesh(new THREE.ShapeGeometry(piezas(s, e), 16), m);
   x.position.z = z;
   x.layers.set(CAPA_TRAZOS);
   this.materiales.push(m);
   g.add(x);
  }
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

 dispose(): void {
  for (const g of this.formas.values()) for (const x of g.children) (x as THREE.Mesh).geometry.dispose();
  for (const m of this.materiales) m.dispose();
 }
}
