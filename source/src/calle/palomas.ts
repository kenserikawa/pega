// Las palomas: bandadas que picotean junto a un banco, una fuente o un árbol y echan a volar cuando alguien se les echa encima.
// Aquí, solo lo que hacen (sin three.js): quién las dibuja es bandada.ts. Todo su azar sale de la función que se le pasa.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { alturaSuelo, estorbo, libre, type Mundo, puntosDeAcera, sobreCalzada, vistaLibre } from './mundo.ts';

/** `y`: la altura a la que está. `t`: segundos en su estado. `fase`: por dónde va su gesto (el picoteo, el paso o el aleteo), en radianes. */
export type Paloma = { id: number; p: Punto; y: number; rumbo: number; estado: 'pica' | 'anda' | 'vuela'; t: number; fase: number };

/** Lo que cada una sabe además: cuánto le dura lo que hace, cuánto tarda en salir volando (si se ha asustado), a dónde vuela y desde qué altura. */
type Suya = Paloma & { dura: number; salida: number; vx: number; vz: number; y0: number };
type Grupo = { centro: Punto; palomas: Suya[]; huye: boolean };

/**
 * En metros: lo que se aparta una paloma del centro de su bandada, al nacer y paseando; lo que separa dos bandadas; lo que se aparta del
 * ancla; y, si no hay ancla, hasta dónde se busca acera desde un punto al azar. `intentos`: cuántos sitios se prueban junto a un ancla
 * y cuántos en la acera cada vez que toca bajar.
 */
const DONDE = { nace: 1.5, pasea: 3, entre: 12, ancla: [0.8, 2.5], acera: 4, intentos: [3, 2] };
/** En m/s y segundos: el paso, lo que dura un picoteo y un paseo, lo que tarda cada una en reaccionar al susto, y el ritmo de cada gesto (rad/s). */
const RITMO = { paso: 0.35, pica: [1.5, 5], anda: [0.6, 2], reaccion: 0.3, gesto: { pica: 9, anda: 14, vuela: 32 } };
/** El vuelo: la velocidad a ras de suelo, hasta dónde mira si hay pared, lo que deja libre ante ella y los rumbos que prueba, en radianes desde «lejos de quien asusta». */
const VUELO = { velocidad: 6, mira: 16, margen: 0.6, rumbos: [0, 0.5, -0.5, 1, -1], capricho: 0.3 };
/** Segundos: la primera bandada, entre una y la siguiente, tras un intento fallido y tras retirar una que quedó lejos. */
const ESPERA = { primera: [0.5, 2], entre: [3, 8], fallo: 1, relevo: [1, 3] };
/** Cuánto más allá de `lejos` puede quedar una bandada antes de retirarla (si no se ve). */
const OLVIDO = 20;

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export class Palomas {
 private readonly m: Mundo;
 private readonly azar: () => number;
 private readonly anclas = new Map<string, Punto[]>();
 private grupos: Grupo[] = [];
 private serie = 0;
 /** Segundos que faltan para que pueda bajar otra bandada. */
 private falta: number;

 /** `anclas`: los sitios junto a los que se posan (bancos, fuentes, árboles). */
 constructor(m: Mundo, anclas: Punto[], azar: () => number = Math.random) {
  this.m = m; this.azar = azar;
  for (const a of anclas) { const k = this.celda(a[0], a[1]), c = this.anclas.get(k); if (c) c.push(a); else this.anclas.set(k, [a]); }
  this.falta = this.entre(ESPERA.primera);
 }

 private celda(x: number, z: number) { const l = AJUSTES.vida.palomas.lejos; return `${Math.floor(x / l)},${Math.floor(z / l)}`; }
 private entre([a, b]: number[]) { return a + this.azar() * (b - a); }
 /** ¿Puede posarse una paloma en p? En la acera, fuera de troncos y bancos. */
 private posable(p: Punto, holgura: number) { return libre(this.m, p) && !sobreCalzada(this.m, p) && !estorbo(this.m, p, holgura); }

 /** Avanza `dt` segundos. `yo`: dónde está y a qué velocidad va quien anda por la calle. `seVe`: si un punto del suelo está a la vista. */
 avanzar(dt: number, yo: { p: Punto; v: Punto }, seVe: (p: Punto) => boolean): Paloma[] {
  const A = AJUSTES.vida.palomas, susto = Math.hypot(yo.v[0], yo.v[1]) >= A.corriendo ? A.sustoCorriendo : A.susto;
  for (const g of this.grupos) {
   if (!g.huye) {
    if (g.palomas.some(p => lejos(p.p, yo.p) < susto)) {
     g.huye = true;
     for (const p of g.palomas) p.salida = this.azar() * RITMO.reaccion;
     this.falta = Math.max(this.falta, this.entre(A.descanso));
    } else if (lejos(g.centro, yo.p) > A.lejos + OLVIDO && !seVe(g.centro)) {
     // Se quedó atrás: se retira sin que nadie lo vea, para que baje otra más cerca.
     g.palomas.length = 0;
     this.falta = Math.max(this.falta, this.entre(ESPERA.relevo));
     continue;
    }
   }
   for (const p of g.palomas) {
    if (p.estado === 'vuela') this.volar(p, dt);
    else if (g.huye && (p.salida -= dt) <= 0) this.despegar(p, yo.p);
    else this.posada(p, g, dt);
   }
   g.palomas = g.palomas.filter(p => p.estado !== 'vuela' || p.t < A.vuelo);
  }
  this.grupos = this.grupos.filter(g => g.palomas.length);
  this.falta -= dt;
  if (this.falta <= 0 && this.grupos.length < A.bandadas) this.falta = this.nacer(yo.p, seVe) ? this.entre(ESPERA.entre) : ESPERA.fallo;
  return this.grupos.flatMap(g => g.palomas);
 }

 /** Picotea un rato, da unos pasos y vuelve a picotear, sin salirse de su sitio ni de la acera. */
 private posada(p: Suya, g: Grupo, dt: number) {
  p.t += dt;
  p.fase += dt * RITMO.gesto[p.estado as 'pica' | 'anda'];
  if (p.estado === 'anda') {
   const q: Punto = [p.p[0] + Math.sin(p.rumbo) * RITMO.paso * dt, p.p[1] + Math.cos(p.rumbo) * RITMO.paso * dt];
   if (lejos(q, g.centro) <= DONDE.pasea && this.posable(q, 0.1)) { p.p = q; p.y = alturaSuelo(this.m, q); }
   else p.dura = 0;
  }
  if (p.t < p.dura) return;
  p.t = 0;
  if (p.estado === 'anda') { p.estado = 'pica'; p.dura = this.entre(RITMO.pica); return; }
  p.estado = 'anda';
  p.dura = this.entre(RITMO.anda);
  // A su aire; si se ha ido lejos del centro, de vuelta hacia él.
  p.rumbo = lejos(p.p, g.centro) > DONDE.pasea * 0.6 ? Math.atan2(g.centro[0] - p.p[0], g.centro[1] - p.p[1]) + (this.azar() - 0.5) * 1.2 : this.azar() * 2 * Math.PI;
 }

 /** Sale volando lejos de `de`, por donde no haya una pared cerca; si la hay por todas partes, casi en vertical. */
 private despegar(p: Suya, de: Punto) {
  let ax = p.p[0] - de[0], az = p.p[1] - de[1];
  const d = Math.hypot(ax, az), capricho = (this.azar() - 0.5) * VUELO.capricho;
  if (d > 1e-6) { ax /= d; az /= d; } else { ax = 0; az = 1; }
  let mejor = 0, hueco = -1;
  for (const giro of VUELO.rumbos) {
   const a = Math.atan2(ax, az) + giro + capricho, libreHasta = vistaLibre(this.m, p.p, [p.p[0] + Math.sin(a), p.p[1] + Math.cos(a)], VUELO.mira);
   if (libreHasta > hueco) { hueco = libreHasta; mejor = a; }
   if (libreHasta >= VUELO.velocidad * AJUSTES.vida.palomas.vuelo + VUELO.margen) break;
  }
  const v = Math.max(0, Math.min(VUELO.velocidad, (hueco - VUELO.margen) / AJUSTES.vida.palomas.vuelo));
  p.estado = 'vuela'; p.t = 0; p.rumbo = mejor; p.y0 = p.y;
  p.vx = Math.sin(mejor) * v; p.vz = Math.cos(mejor) * v;
 }

 private volar(p: Suya, dt: number) {
  const A = AJUSTES.vida.palomas;
  p.t += dt;
  p.fase += dt * RITMO.gesto.vuela;
  p.p = [p.p[0] + p.vx * dt, p.p[1] + p.vz * dt];
  // Arranca despacio y sube cada vez más deprisa, hasta perderse por encima de los tejados.
  p.y = p.y0 + A.sube * Math.min(1, p.t / A.vuelo) ** 1.5;
 }

 /** Baja una bandada donde no se vea: junto a un banco, una fuente o un árbol y, si no hay o no hay sitio, en la acera. Devuelve si lo ha conseguido. */
 private nacer(yo: Punto, seVe: (p: Punto) => boolean): boolean {
  const A = AJUSTES.vida.palomas, cerca: Punto[] = [], i0 = Math.floor(yo[0] / A.lejos), j0 = Math.floor(yo[1] / A.lejos);
  let total = 0;
  for (const g of this.grupos) total += g.palomas.length;
  const caben = A.maximo - total;
  if (caben < A.min) return false;
  for (let i = i0 - 1; i <= i0 + 1; i++)
   for (let j = j0 - 1; j <= j0 + 1; j++)
    for (const a of this.anclas.get(`${i},${j}`) ?? []) {
     const d = lejos(a, yo);
     if (d >= A.cerca && d <= A.lejos && this.grupos.every(g => lejos(g.centro, a) >= DONDE.entre)) cerca.push(a);
    }
  const [junto, enAcera] = DONDE.intentos;
  for (let intento = 0; intento < (cerca.length ? junto : 0) + enAcera; intento++) {
   const giro = this.azar() * 2 * Math.PI;
   let c: Punto | undefined;
   if (cerca.length && intento < junto) {
    const a = cerca[Math.floor(this.azar() * cerca.length)], r = this.entre(DONDE.ancla);
    c = [a[0] + Math.sin(giro) * r, a[1] + Math.cos(giro) * r];
   } else {
    const r = this.entre([A.cerca + 2, A.lejos - 4]);
    c = puntosDeAcera(this.m, [yo[0] + Math.sin(giro) * r, yo[1] + Math.cos(giro) * r], DONDE.acera).next().value;
   }
   if (!c) continue;
   const d = lejos(c, yo);
   if (d < A.cerca || d > A.lejos || !this.posable(c, 0.4) || seVe(c) || this.grupos.some(g => lejos(g.centro, c!) < DONDE.entre)) continue;
   const n = Math.min(caben, A.min + Math.floor(this.azar() * (A.max - A.min + 1))), g: Grupo = { centro: c, palomas: [], huye: false };
   for (let k = 0; k < n; k++) {
    const b = this.azar() * 2 * Math.PI, s = this.azar() * DONDE.nace, q: Punto = [c[0] + Math.sin(b) * s, c[1] + Math.cos(b) * s];
    const p: Punto = this.posable(q, 0.15) && !seVe(q) ? q : [c[0], c[1]], y = alturaSuelo(this.m, p);
    g.palomas.push({ id: ++this.serie, p, y, rumbo: this.azar() * 2 * Math.PI, estado: 'pica', t: 0, fase: this.azar() * 6, dura: this.entre(RITMO.pica) * this.azar(), salida: 0, vx: 0, vz: 0, y0: y });
   }
   this.grupos.push(g);
   return true;
  }
  return false;
 }

 /** Se van todas (al dejar la calle). */
 vaciar() {
  this.grupos = [];
  this.falta = ESPERA.primera[0];
 }
}
