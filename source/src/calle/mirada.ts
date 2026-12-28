// Mirar con el ratón: lo que se pide se reparte en unos pocos fotogramas y con un tope de velocidad, para que la vista no dé tirones.
const GRADO = Math.PI / 180;
const SUAVE_S = 0.05;                 // lo que tarda en alcanzar al ratón
/** rad/s: por deprisa que se mueva el ratón, la vista no gira más rápido. */
export const GIRO_MAX = 240 * GRADO;
const PENDIENTE = 40 * GRADO;         // lo que sobra se olvida: al parar la mano, la vista para enseguida
const NADA = 0.01 * GRADO;

export class Mirada {
 private falta: [rumbo: number, cabeceo: number] = [0, 0];

 pedir(rumbo: number, cabeceo: number): void {
  const x = this.falta[0] + rumbo, y = this.falta[1] + cabeceo, k = Math.min(1, PENDIENTE / (Math.hypot(x, y) || 1));
  this.falta = [x * k, y * k];
 }

 soltar(): void { this.falta = [0, 0]; }
 get activa(): boolean { return this.falta[0] !== 0 || this.falta[1] !== 0; }

 /** Lo que se gira en este fotograma. */
 avanzar(dt: number): [rumbo: number, cabeceo: number] {
  const [x, y] = this.falta, l = Math.hypot(x, y);
  if (!l || dt <= 0) return [0, 0];
  const k = l < NADA ? 1 : Math.min(1 - Math.exp(-dt / SUAVE_S), (GIRO_MAX * dt) / l);
  this.falta = k === 1 ? [0, 0] : [x * (1 - k), y * (1 - k)];
  return [x * k, y * k];
 }
}
