// La stamina: lo que se puede esprintar. Al gastarse se sigue corriendo a la velocidad normal; se recarga al dejar de correr.
import { AJUSTES } from './ajustes.ts';

export class Stamina {
 /** De 0 (agotada) a 1 (llena). */
 valor = 1;
 private descanso = 0;          // s que faltan para empezar a recargar

 get llena(): boolean { return this.valor === 1; }

 /** Un fotograma; `corre`: si se está corriendo. Devuelve si da para esprintar. */
 avanzar(corre: boolean, dt: number): boolean {
  const { dura, espera, recarga } = AJUSTES.stamina;
  if (corre) {
   const queda = this.valor > 0;
   this.valor = Math.max(0, this.valor - dt / dura);
   this.descanso = espera;
   return queda;
  }
  // Lo que sobra de la espera en este fotograma ya recarga.
  const sobra = Math.max(0, dt - this.descanso);
  this.descanso = Math.max(0, this.descanso - dt);
  this.valor = Math.min(1, this.valor + sobra / recarga);
  return false;
 }
}
