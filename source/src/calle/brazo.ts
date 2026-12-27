// El brazo que lleva la mano a un punto (la pared donde se pega o se pinta) y lo sigue. El cuerpo ayuda: se vuelve hacia él,
// se agacha, se estira o se inclina lo justo. Si no llega, el brazo queda recto apuntando.
import { ANTEBRAZO, BRAZO, CADERA } from './cuerpo.ts';
import { type Pose, poseAlcance } from './poses.ts';

export type Vec3 = [number, number, number];
const G = Math.PI / 180;
const CASI_RECTO = 0.56;              // m del hombro al punto con el brazo cómodo (recto llega a 0,6)
const HOMBRO = 0.165;                 // m del eje del cuerpo al hombro
const ALCANCE = 0.8, COMODO = 0.6;    // más allá de ALCANCE no llega ni doblándose: se va poniendo derecho y solo apunta
const DE_LADO = 28 * G;               // hasta aquí gira el tronco; más allá, también los pies
const GIRAR = 6;                      // rad/s al volverse hacia el punto
const DEPRISA = 7;                    // m/s: la mano no va más rápido, aunque el punto salte de un lado a otro
const PUNTO_S = 0.05, PESO_S = 0.09, CUERPO_S = 0.12; // lo que tardan la mano, el brazo y el cuerpo en hacer casi dos tercios

const entre = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const hacia = (x: number, meta: number, s: number, dt: number) => { const y = x + (meta - x) * (1 - Math.exp(-dt / s)); return Math.abs(meta - y) < 5e-4 ? meta : y; };
const corto = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Dónde queda el hombro con la cadera a esa altura y el tronco inclinado: hacia delante y desde el suelo. */
function hombro(cadera: number, tronco: number): [number, number] {
 // La inclinación se reparte por la espalda como en Muneco.poner.
 return [
  0.14 * Math.sin(tronco * 0.25) + 0.16 * Math.sin(tronco * 0.6) + 0.185 * Math.sin(tronco),
  cadera + 0.14 * Math.cos(tronco * 0.25) + 0.16 * Math.cos(tronco * 0.6) + 0.185 * Math.cos(tronco),
 ];
}

/** Cuánto agacharse o estirarse (altura de la cadera) e inclinarse para llegar a un punto a `d` m en horizontal y `h` de alto: lo menos posible. */
export function cuerpoPara(d: number, h: number): { cadera: number; tronco: number } {
 const lejos = d <= ALCANCE ? d : Math.max(COMODO, 2 * ALCANCE - d), pie = CADERA - 0.012;
 let mejor = { cadera: pie, tronco: 0 }, menos = Infinity;
 for (let c = 0.46; c <= 0.955; c += 0.01) for (let t = 0; t <= 45 * G; t += 2.5 * G) {
  const [x, y] = hombro(c, t), l = Math.hypot(lejos - x, h - y);
  const esfuerzo = (c < pie ? ((pie - c) / 0.4) ** 2 : ((c - pie) / 0.07) ** 2 * 0.3) + (t / 0.7) ** 2;
  const nota = esfuerzo + 400 * Math.max(0, l - CASI_RECTO) ** 2 + 10 * Math.max(0, 0.3 - l) ** 2;
  if (nota < menos) { menos = nota; mejor = { cadera: c, tronco: t }; }
 }
 return mejor;
}

/** El codo para ir del hombro al punto con el brazo doblado hacia `polo`, y hasta dónde llega la mano (si está lejos, recta hacia él). */
export function doblar(de: Vec3, a: Vec3, polo: Vec3): { codo: Vec3; punta: Vec3; eje: Vec3 } {
 const v: Vec3 = [a[0] - de[0], a[1] - de[1], a[2] - de[2]], largo = Math.hypot(...v) || 1e-6;
 const t: Vec3 = [v[0] / largo, v[1] / largo, v[2] / largo], l = entre(largo, 0.12, (BRAZO + ANTEBRAZO) * 0.999);
 const pt = polo[0] * t[0] + polo[1] * t[1] + polo[2] * t[2];
 let k: Vec3 = [polo[0] - pt * t[0], polo[1] - pt * t[1], polo[2] - pt * t[2]];
 const lk = Math.hypot(...k) || 1e-6;
 k = [k[0] / lk, k[1] / lk, k[2] / lk];
 const x = (BRAZO ** 2 + l * l - ANTEBRAZO ** 2) / (2 * l), y = Math.sqrt(Math.max(0, BRAZO ** 2 - x * x));
 return {
  codo: [de[0] + t[0] * x + k[0] * y, de[1] + t[1] * x + k[1] * y, de[2] + t[2] * x + k[2] * y],
  punta: [de[0] + t[0] * l, de[1] + t[1] * l, de[2] + t[2] * l],
  eje: [k[1] * t[2] - k[2] * t[1], k[2] * t[0] - k[0] * t[2], k[0] * t[1] - k[1] * t[0]], // el codo se dobla girando alrededor de él
 };
}

/** `libre`: el cuerpo está a otra cosa (anda o salta): el brazo se suelta hasta que pare. */
export type Cuerpo = { pies: Vec3; rumbo: number; libre: boolean };

export class Brazo {
 private meta: Vec3 | null = null;
 private punto: Vec3 = [0, 0, 0];
 private peso = 0;
 private cadera = CADERA;
 private tronco = 0;
 private giro = 0;              // rad del cuerpo al punto
 private asentado = true;

 /** Lleva la mano a un punto del mundo; null la suelta. Se puede llamar en cada fotograma. */
 apuntar(p: Vec3 | null): void {
  if (p === this.meta || (p && this.meta && p.every((x, i) => x === this.meta![i]))) return;
  this.meta = p && [...p];
  this.asentado = false;
 }

 /** Nada se mueve: no hace falta dibujar más. */
 get quieto(): boolean { return this.asentado; }

 /** Un fotograma: la postura con el cuerpo colocado, el rumbo (se vuelve hacia el punto) y lo que hay que pasar a Muneco.alcanzar. */
 avanzar(pose: Pose, c: Cuerpo, dt: number): { pose: Pose; rumbo: number; punto: Vec3; peso: number } {
  const activo = !!this.meta && !c.libre, antes = [...this.punto, this.peso, this.cadera, this.tronco, this.giro, c.rumbo];
  let rumbo = c.rumbo;
  if (this.meta && activo) {
   const m = this.meta;
   // Con el brazo suelto, empieza ya en el punto: lo que se ve moverse es el brazo que va hacia él.
   const q0 = this.punto, q1 = [0, 1, 2].map(i => hacia(q0[i], m[i], PUNTO_S, dt)) as Vec3;
   const k = Math.min(1, (DEPRISA * dt) / (Math.hypot(q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]) || 1));
   this.punto = this.peso === 0 ? [...m] : k === 1 ? q1 : [0, 1, 2].map(i => q0[i] + (q1[i] - q0[i]) * k) as Vec3;
   const dx = this.punto[0] - c.pies[0], dz = this.punto[2] - c.pies[2], d = Math.hypot(dx, dz);
   let angulo = d > 0.05 ? corto(Math.atan2(dx, dz) - rumbo) : 0;
   const sobra = angulo - entre(angulo, -DE_LADO, DE_LADO), paso = entre(sobra, -GIRAR * dt, GIRAR * dt);
   rumbo += paso; angulo -= paso;
   // La distancia que cuenta es la del hombro derecho, que gira con el tronco: su derecha es (−cos, sin).
   const r = rumbo + this.giro * 0.6, q = cuerpoPara(Math.hypot(dx + Math.cos(r) * HOMBRO, dz - Math.sin(r) * HOMBRO), this.punto[1] - c.pies[1]);
   const s = this.peso === 0 ? 0 : CUERPO_S;
   this.cadera = s ? hacia(this.cadera, q.cadera, s, dt) : q.cadera;
   this.tronco = s ? hacia(this.tronco, q.tronco, s, dt) : q.tronco;
   this.giro = s ? hacia(this.giro, entre(angulo, -DE_LADO * 2, DE_LADO * 2), s, dt) : entre(angulo, -DE_LADO * 2, DE_LADO * 2);
  }
  this.peso = hacia(this.peso, activo ? 1 : 0, PESO_S, dt);
  const ahora = [...this.punto, this.peso, this.cadera, this.tronco, this.giro, rumbo];
  this.asentado = this.peso === (activo ? 1 : 0) && ahora.every((x, i) => x === antes[i]);
  return { pose: this.peso ? poseAlcance(pose, this.cadera, this.tronco, this.giro, this.peso) : pose, rumbo, punto: this.punto, peso: this.peso };
 }
}
