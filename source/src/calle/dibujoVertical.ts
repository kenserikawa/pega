// Lo que avisa del vacío estando en un tejado: el borde peligroso, señalado con una línea amarilla de borde oscuro.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { AMARILLO, NEGRO } from './paleta.ts';
import { CAPA_TRAZOS } from './trazos.ts';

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

export class LineaBorde {
 readonly malla = new THREE.Mesh(tira(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false }));
 private meta = 0;
 /** Segundos que faltan para que pueda volver a sonar el aire. */
 private callado = 0;

 constructor() {
  this.malla.name = 'borde';
  this.malla.visible = false;
  this.malla.layers.set(CAPA_TRAZOS);
 }

 /** Aún está apareciendo o yéndose. */
 get cambia(): boolean { return this.malla.material.opacity !== this.meta; }

 /** En cada fotograma, el borde que hay cerca (null, ninguno) a la altura `y`. `golpe`: aparece y se va sin fundido. Devuelve si toca que suene el aire: acaba de aparecer y no ha sonado hace poco. */
 poner(b: { a: Punto; b: Punto } | null, y: number, dt: number, golpe: boolean): boolean {
  const { malla } = this, { material } = malla, nueva = !!b && !malla.visible;
  this.callado = Math.max(0, this.callado - dt);
  this.meta = b ? 1 : 0;
  if (b) {
   const dx = b.b[0] - b.a[0], dz = b.b[1] - b.a[1];
   malla.position.set(b.a[0], y + SOBRE, b.a[1]);
   malla.rotation.y = Math.atan2(-dz, dx);
   malla.scale.x = Math.hypot(dx, dz);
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
