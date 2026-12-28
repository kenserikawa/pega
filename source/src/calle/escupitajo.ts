// Los escupitajos: la gota que vuela en arco y la mancha que deja, que se borra sola.
import * as THREE from 'three';
import type { Vec3 } from './brazo.ts';
import type { Blanco } from './opiniones.ts';
import { TINTA } from './paleta.ts';
import { CAPA_TRAZOS } from './trazos.ts';

const COLOR = '#cfe3d2', VUELO_S = 0.38, ARCO = 0.22, MANCHA_S = 20, SE_VA_S = 4, CRECE_S = 0.12, MAXIMO = 12;
type Uno = { gota: THREE.Mesh; mancha: THREE.Group; tinte: THREE.MeshBasicMaterial[]; de: THREE.Vector3; a: THREE.Vector3; t: number };

/** Una mancha irregular de radio `r`, con salpicaduras; `e` la engorda para el borde. En la pared (`cae`) chorrea. */
function forma(r: number, e: number, cae: boolean): THREE.Shape[] {
 const s = new THREE.Shape(), n = 28;
 for (let i = 0; i <= n; i++) { const a = (i / n) * 2 * Math.PI, q = r * (1 + 0.16 * Math.sin(3 * a + 1) + 0.12 * Math.sin(5 * a)) + e; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
 const punto = (x: number, y: number, q: number) => new THREE.Shape().absarc(x * r, y * r, q * r + e, 0, 2 * Math.PI, false);
 const r2 = [s, punto(1.55, 0.5, 0.2), punto(-1.4, 0.8, 0.15), punto(-1.2, -1.1, 0.22), punto(0.7, 1.5, 0.13)];
 if (cae) for (const [x, largo] of [[-0.15, 3], [0.4, 1.9]]) {
  const w = 0.13 * r + e;
  r2.push(new THREE.Shape([[x * r - w, 0], [x * r + w, 0], [x * r + w, -largo * r], [x * r - w, -largo * r]].map(([a, b]) => new THREE.Vector2(a, b))), punto(x, -largo, 0.22));
 }
 return r2;
}

export class Escupitajos {
 readonly raiz = new THREE.Group();
 private lista: Uno[] = [];

 constructor() { this.raiz.name = 'escupitajos'; }

 lanzar(desde: Vec3, { p, normal }: Blanco): void {
  if (this.lista.length >= MAXIMO) this.quitar(this.lista[0]);
  const material = (color: string) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const tinte = [material(TINTA), material(COLOR)], mancha = new THREE.Group(), cae = normal[1] < 0.5;
  tinte.forEach((m, k) => {
   const x = new THREE.Mesh(new THREE.ShapeGeometry(forma(0.06, k ? 0 : 0.009, cae)), m);
   x.position.z = k * 0.003; x.renderOrder = 2 + k; x.layers.set(CAPA_TRAZOS);
   mancha.add(x);
  });
  mancha.position.set(...p);
  mancha.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...normal));
  mancha.visible = false;
  const gota = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshBasicMaterial({ color: COLOR }));
  gota.position.set(...desde);
  this.raiz.add(gota, mancha);
  this.lista.push({ gota, mancha, tinte, de: new THREE.Vector3(...desde), a: new THREE.Vector3(...p), t: 0 });
 }

 avanzar(dt: number): void {
  for (const x of this.lista.slice()) {
   x.t += dt;
   const k = Math.min(1, x.t / VUELO_S), seca = x.t - VUELO_S;
   x.gota.visible = k < 1;
   x.gota.position.lerpVectors(x.de, x.a, k).y += ARCO * 4 * k * (1 - k);
   x.mancha.visible = k >= 1;
   if (seca >= 0) x.mancha.scale.setScalar(0.4 + 0.6 * Math.min(1, seca / CRECE_S));
   for (const m of x.tinte) m.opacity = Math.max(0, Math.min(1, (MANCHA_S - seca) / SE_VA_S));
   if (seca >= MANCHA_S) this.quitar(x);
  }
 }

 private quitar(x: Uno) {
  this.lista.splice(this.lista.indexOf(x), 1);
  for (const o of [x.gota, ...x.mancha.children as THREE.Mesh[]]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
  this.raiz.remove(x.gota, x.mancha);
 }
 vaciar(): void { for (const x of this.lista.slice()) this.quitar(x); }
}
