// Lo que pide el visitante a pie de calle: teclas y joystick, convertidos en una orden por fotograma.
import type { Punto } from '../../datos/lib/tipos.ts';
import type { Orden } from './fisica.ts';

const MOVER = ['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown'], GIRAR = ['ArrowLeft', 'ArrowRight'];
const ROCE = 0.2, BORDE = 0.85;       // del recorrido del joystick: hasta dónde no cuenta y desde dónde corre

export class Entrada {
 private teclas = new Set<string>();
 private mayus = false;
 private palanca: [x: number, y: number] = [0, 0];
 private salto = false;

 /** Una tecla que baja o sube (`mayus`: si Mayúsculas está pulsada). Devuelve si la usa. */
 tecla(k: string, abajo: boolean, mayus: boolean): boolean {
  this.mayus = mayus;
  if (!MOVER.includes(k) && !GIRAR.includes(k) && k !== ' ') return false;
  if (k === ' ' && abajo && !this.teclas.has(k)) this.salto = true; // mantenerla no salta otra vez
  if (abajo) this.teclas.add(k); else this.teclas.delete(k);
  return true;
 }

 /** De −1 a 1; `y` positivo, hacia delante. */
 joystick(x: number, y: number): void { this.palanca = [x, y]; }
 saltar(): void { this.salto = true; }

 /** Todo suelto: al perder el foco o el ratón, al abrir el Paint… nada debe quedarse andando solo. */
 soltar(): void { this.teclas.clear(); this.mayus = false; this.palanca = [0, 0]; this.salto = false; }

 private hay(...ks: string[]): number { return ks.some(k => this.teclas.has(k)) ? 1 : 0; }

 /** Hacia dónde gira la cámara con las flechas: 1 a la izquierda, −1 a la derecha. */
 get giro(): number { return this.hay('ArrowLeft') - this.hay('ArrowRight'); }
 get activa(): boolean { return this.salto || this.giro !== 0 || Math.hypot(...this.mando().slice(0, 2) as Punto) > 0; }

 /** [a la derecha, hacia delante, si corre], con la dirección de largo 1 o 0. */
 private mando(): [number, number, boolean] {
  let x = this.hay('d') - this.hay('a'), y = this.hay('w', 'ArrowUp') - this.hay('s', 'ArrowDown'), corre = this.mayus;
  const recorrido = Math.hypot(...this.palanca);
  if (!x && !y && recorrido >= ROCE) { [x, y] = this.palanca; corre = recorrido >= BORDE; }
  const l = Math.hypot(x, y);
  return l ? [x / l, y / l, corre] : [0, 0, false];
 }

 /** Hacia dónde se empuja, a la derecha y hacia delante, de −1 a 1. */
 get empuje(): Punto { const [x, y] = this.mando(); return [x, y]; }

 /** La orden de este fotograma, según hacia dónde mira la cámara. El salto pulsado se gasta al darla. */
 orden(rumbo: number): Orden {
  const [x, y, corre] = this.mando(), s = Math.sin(rumbo), c = Math.cos(rumbo), saltar = this.salto;
  this.salto = false;
  // Adelante es (s, c); a la derecha, (−c, s). El + 0 convierte el −0 en 0.
  return { dir: [s * y - c * x + 0, c * y + s * x + 0], corre, saltar };
 }
}

/** Con ratón, el primer clic lo captura para mirar sin pulsar; después, y siempre con el dedo o al pegar, el clic toca lo que hay. */
export function queHaceElClic(s: { tactil: boolean; capturado: boolean; capturaNegada: boolean; modoPegar: boolean }): 'capturar' | 'tocar' {
 return s.tactil || s.capturado || s.capturaNegada || s.modoPegar ? 'tocar' : 'capturar';
}
