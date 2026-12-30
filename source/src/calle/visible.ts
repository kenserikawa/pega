// A quién hay que dibujar: la gente fuera de la pantalla o tapada por un edificio cuesta lo mismo que la que se ve.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { type Mundo, OJOS, sobreLaCalle, vistaLibre, vistaLibreAlta } from './mundo.ts';

const HOLGURA = 4;                    // m alrededor de cada uno: su sombra (unos 2 m) y lo que se mueve entre dos miradas
const LADOS = [0, 1.2, -1.2, 2.5, -2.5]; // m a los lados: quien está a punto de asomar por una esquina ya cuenta
const MIRAR_S = 0.1;                  // cada cuánto se mira si lo tapa un edificio

export class Visor {
 private pantalla = new THREE.Frustum();
 private matriz = new THREE.Matrix4();
 private esfera = new THREE.Sphere(new THREE.Vector3(), HOLGURA);
 private ojo: Punto = [0, 0];
 private yOjo = 0;
 private alto = false;
 private tapados = new Map<number, { tapado: boolean; falta: number }>();

 /** Una vez por fotograma, con la cámara ya en su sitio. `alto`: el jugador está en un tejado, y se ve por encima de los más bajos. */
 mirar(camara: THREE.Camera, alto = false): void {
  camara.updateMatrixWorld();
  this.matriz.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse);
  this.pantalla.setFromProjectionMatrix(this.matriz);
  this.ojo = [camara.position.x, camara.position.z];
  this.yOjo = camara.position.y;
  this.alto = alto;
 }

 /** ¿Se ve a `quien`, que está en `a`? */
 ve(m: Mundo, quien: number, a: { p: Punto; y: number }, dt: number): boolean {
  const x = this.tapados.get(quien) ?? { tapado: false, falta: 0 };
  this.tapados.set(quien, x);
  x.falta -= dt;
  this.esfera.center.set(a.p[0], a.y + 1, a.p[1]);
  if (!this.pantalla.intersectsSphere(this.esfera)) { x.falta = 0; return false; } // al volver a la pantalla se mira ya
  if (x.falta <= 1e-9) { x.falta = MIRAR_S; x.tapado = this.tapado(m, a.p, a.y); }
  return !x.tapado;
 }

 /** Ya no está: no hace falta recordar si lo tapaba algo. */
 olvidar(quien: number): void { this.tapados.delete(quien); }

 private tapado(m: Mundo, p: Punto, y: number): boolean {
  const dx = p[0] - this.ojo[0], dz = p[1] - this.ojo[1], l = Math.hypot(dx, dz);
  if (l < HOLGURA) return false;
  const alta = this.alto || sobreLaCalle(m, p, y);
  return LADOS.every(k => {
   const q: Punto = [p[0] - (dz / l) * k, p[1] + (dx / l) * k], d = Math.hypot(q[0] - this.ojo[0], q[1] - this.ojo[1]);
   return (alta ? vistaLibreAlta(m, this.ojo, this.yOjo - OJOS, q, y, d) : vistaLibre(m, this.ojo, q, d)) < d - 0.5;
  });
 }
}
