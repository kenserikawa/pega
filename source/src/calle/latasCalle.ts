// Las latas que hay por la calle: unas pocas en la acera, que se cogen al pasar por encima, y las que se caen de la mochila porque no caben.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { GRAVEDAD } from './fisica.ts';
import { ALTO_LATA, formaLata, RADIO_LATA } from './mochila.ts';
import { alturaSuelo, estorbo, libre, moverCuerpo, type Mundo, puntosDeAcera, recintoEn, sobreCalzada, vistaLibre } from './mundo.ts';
import { AMARILLO, NEGRO } from './paleta.ts';

const { latasCalle: C, latas: { caben: CABEN } } = AJUSTES;

/** Lo que pasa al coger una lata llevando `latas` de las `caben`: una más o, si no cabe, se cae una. */
export const alLlegar = (latas: number, caben: number = CABEN): { latas: number; cae: boolean } => (latas < caben ? { latas: latas + 1, cae: false } : { latas, cae: true });

/** `cae`: aún por el aire o rodando. `tumbada`: las que se han caído; las otras están de pie. `suelta`: ya se puede coger. `giro`, lo que ha rodado (rad). */
export type LataSuelta = { id: number; p: Punto; y: number; rumbo: number; cae: boolean; tumbada: boolean; suelta: boolean; v: Punto; vy: number; botes: number; giro: number };

const ESPALDA = 0.32, ALTURA = 1.45;         // m detrás del cuerpo y sobre el suelo: de dónde sale la que se cae
const SALE = 1.1, SUBE = 1.4;                // m/s hacia atrás y hacia arriba
const REBOTE = 0.3, RUEDA = 1.6;             // lo que le queda de velocidad en cada bote, y m/s² que pierde rodando
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export class LatasCalle {
 latas: LataSuelta[] = [];
 /** Una de las que se caen da en el suelo. */
 alSuelo: (() => void) | null = null;
 private m: Mundo;
 private azar: () => number;
 private c: typeof C;
 private falta = 0;
 private serie = 0;

 /** `c`: cuántas, dónde y cada cuánto; sin decirlo, las latas. */
 constructor(m: Mundo, azar: () => number, c: typeof C = C) { this.m = m; this.azar = azar; this.c = c; }

 /** Un fotograma. `coge`: si puede cogerlas (de pie y con las manos libres). `seVe`: si se vería aparecer una en p. Devuelve cuántas ha cogido. */
 avanzar(dt: number, yo: Punto, coge: boolean, seVe: (p: Punto) => boolean): number {
  let cogidas = 0;
  this.latas = this.latas.filter(l => {
   const d = lejos(l.p, yo);
   if (d > this.c.seVa) return false;
   if (l.cae) { this.caida(l, dt); return true; }
   if (!l.suelta) { l.suelta = d > this.c.aparta; return true; }
   if (!coge || cogidas || d > this.c.alcance || Math.abs(l.y - alturaSuelo(this.m, yo)) > 1) return true;
   cogidas++;
   return false;
  });
  this.falta -= dt;
  if (this.falta <= 0) { this.falta = this.c.cada; if (this.latas.filter(l => !l.tumbada).length < this.c.aLaVez && this.latas.length < this.c.maximo) this.nacer(yo, seVe); }
  return cogidas;
 }

 /** Una que no cabe: sale por detrás del que está en `p` mirando a `rumbo`. Con `quieto` («reducir movimiento») está ya en el suelo. */
 caer(p: Punto, rumbo: number, quieto: boolean): void {
  if (this.latas.length >= this.c.maximo) this.latas.splice(this.latas.findIndex(l => l.tumbada), 1); // la que lleva más tiempo caída
  // Hacia atrás y hacia un lado: la cámara va justo detrás.
  const x = this.azar() - 0.5, a = rumbo + Math.PI + (x < 0 ? -1 : 1) * (0.7 + Math.abs(x)), atras: Punto = [Math.sin(rumbo + Math.PI), Math.cos(rumbo + Math.PI)];
  const q = moverCuerpo(this.m, p, [atras[0] * (quieto ? 2 : 1) * ESPALDA, atras[1] * (quieto ? 2 : 1) * ESPALDA]), suelo = alturaSuelo(this.m, q);
  this.latas.push({ id: ++this.serie, p: q, y: quieto ? suelo : suelo + ALTURA, rumbo: a, cae: !quieto, tumbada: true, suelta: false, v: [Math.sin(a) * SALE, Math.cos(a) * SALE], vy: SUBE, botes: 0, giro: 0 });
 }

 /** `n` que salen despedidas de `p`, a `alto` metros del suelo, hacia donde iba quien las tiró (`rumbo`) y a los lados. Se cogen en cuanto paran. */
 esparcir(p: Punto, rumbo: number, n: number, alto: number, quieto: boolean): void {
  for (let k = 0; k < n; k++) {
   if (this.latas.length >= this.c.maximo) this.latas.splice(Math.max(0, this.latas.findIndex(l => l.tumbada)), 1);
   const a = rumbo + (this.azar() - 0.5) * 2.4, v = SALE * (1 + this.azar()), q = quieto ? moverCuerpo(this.m, p, [Math.sin(a) * v * 0.5, Math.cos(a) * v * 0.5]) : ([p[0], p[1]] as Punto), suelo = alturaSuelo(this.m, q);
   this.latas.push({ id: ++this.serie, p: q, y: quieto ? suelo : suelo + alto, rumbo: a, cae: !quieto, tumbada: true, suelta: true, v: [Math.sin(a) * v, Math.cos(a) * v], vy: SUBE, botes: 0, giro: 0 });
  }
 }

 private caida(l: LataSuelta, dt: number): void {
  const antes = l.p;
  l.p = moverCuerpo(this.m, l.p, [l.v[0] * dt, l.v[1] * dt]);
  const suelo = alturaSuelo(this.m, l.p), v = Math.hypot(...l.v);
  l.giro += lejos(antes, l.p) / (RADIO_LATA * this.c.tamano);
  if (l.botes < 3) {
   l.vy -= GRAVEDAD * dt; l.y += l.vy * dt;
   if (l.y > suelo) return;
   if (!l.botes++) this.alSuelo?.();
   l.y = suelo; l.vy = Math.abs(l.vy) * REBOTE;
   return;
  }
  // Rodando, hasta pararse.
  l.y = suelo;
  const queda = Math.max(0, v - RUEDA * dt);
  l.v = v ? [(l.v[0] / v) * queda, (l.v[1] / v) * queda] : [0, 0];
  if (!queda) l.cae = false;
 }

 private nacer(yo: Punto, seVe: (p: Punto) => boolean): void {
  for (let k = 0; k < 4; k++) {
   const a = this.azar() * 2 * Math.PI, d = this.c.cerca + 3 + this.azar() * (this.c.lejos - this.c.cerca - 6);
   const q: Punto | undefined = puntosDeAcera(this.m, [yo[0] + Math.sin(a) * d, yo[1] + Math.cos(a) * d], 3).next().value;
   if (!q || !libre(this.m, q) || lejos(q, yo) < this.c.cerca || lejos(q, yo) > this.c.lejos || seVe(q) || this.latas.some(l => lejos(l.p, q) < this.c.entre)) continue;
   this.poner(q);
   return;
  }
 }

 /** Deja una en la acera, a unos pasos de `p` y a la vista de quien mira a `rumbo`: delante si cabe. false si no hay dónde. */
 dejar(p: Punto, rumbo: number): boolean {
  const [min, max] = AJUSTES.sedes.lata;
  for (let k = 0; k <= 12; k++) for (const lado of k ? [1, -1] : [1]) for (let d = min + 0.5; d < max; d += 0.5) {
   const a = rumbo + (lado * k * Math.PI) / 12, q: Punto = [p[0] + Math.sin(a) * d, p[1] + Math.cos(a) * d];
   if (!libre(this.m, q) || estorbo(this.m, q, 0.4) || sobreCalzada(this.m, q) || recintoEn(this.m, q) !== null || vistaLibre(this.m, p, q) < d) continue;
   this.poner(q);
   return true;
  }
  return false;
 }

 private poner(p: Punto): void {
  this.latas.push({ id: ++this.serie, p, y: alturaSuelo(this.m, p), rumbo: this.azar() * 2 * Math.PI, cae: false, tumbada: false, suelta: true, v: [0, 0], vy: 0, botes: 0, giro: 0 });
 }

 vaciar(): void { this.latas = []; this.falta = 0; }
}

const q = new THREE.Quaternion(), giro = new THREE.Euler(), donde = new THREE.Vector3(), escala = new THREE.Vector3(), matriz = new THREE.Matrix4(), centro = new THREE.Matrix4();

/** Todas en una sola malla. En amarillo y negro, como todo lo que se puede coger o usar. */
export class DibujoLatas {
 readonly malla: THREE.InstancedMesh;
 private c: typeof C;
 private alto: number;
 private radio: number;
 /** `forma`: con el culo en el origen; sin ella, la lata. Se queda con la geometría que recibe y la libera en `dispose()`. `c`: los ajustes de las que se dibujan. */
 constructor(cosas: THREE.Material, forma?: THREE.BufferGeometry, c: typeof C = C) {
  this.c = c;
  forma?.computeBoundingBox();
  this.alto = forma ? forma.boundingBox!.max.y : ALTO_LATA;
  this.radio = forma ? forma.boundingBox!.max.x : RADIO_LATA;
  this.malla = new THREE.InstancedMesh(forma ?? formaLata(AMARILLO, NEGRO), cosas, c.maximo);
  this.malla.name = 'latasCalle';
  this.malla.frustumCulled = false; // están repartidas: se dibujan solo las que se ven
  this.malla.count = 0; this.malla.visible = false;
 }
 poner(latas: readonly LataSuelta[]): void {
  if (!latas.length && !this.malla.count && !this.malla.visible) return; // ya no había ninguna
  const tamano = this.c.tamano;
  escala.setScalar(tamano); centro.makeTranslation(0, -this.alto / 2, 0);
  latas.forEach((l, i) => {
   // De pie sobre el culo; caída, tumbada de través a hacia donde rueda.
   if (l.tumbada) q.setFromEuler(giro.set(l.giro, l.rumbo, Math.PI / 2, 'YXZ')); else q.setFromEuler(giro.set(0, l.rumbo, 0, 'YXZ'));
   donde.set(l.p[0], l.y + (l.tumbada ? this.radio : this.alto / 2) * tamano, l.p[1]);
   this.malla.setMatrixAt(i, matriz.compose(donde, q, escala).multiply(centro));
  });
  this.malla.count = latas.length; this.malla.visible = latas.length > 0;
  if (latas.length) this.malla.instanceMatrix.needsUpdate = true;
 }
 dispose(): void { this.malla.geometry.dispose(); this.malla.dispose(); }
}
