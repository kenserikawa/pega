// La gente que pasa por las aceras, alrededor del jugador: pasea, te ve delinquir y decide qué hace. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { crearJugador, type Jugador } from './fisica.ts';
import { alturaSuelo, anchoCalle, libre, moverCuerpo, type Mundo, pegadoAPoste, puntosDeAcera, sobreCalzada } from './mundo.ts';
import { seVe } from './persecucion.ts';

/** pasea; visto: te ha visto y te mira, parado; llama: está al teléfono con la policía; pasa: ya decidió y sigue su camino. */
export type Animo = 'pasea' | 'visto' | 'llama' | 'pasa';
/** `nota`: de 0 a 1, lo que lleva de darse cuenta. `telefono`: de 0 a 1, el móvil en la oreja. */
export type Transeunte = Jugador & { id: number; animo: Animo; nota: number; telefono: number };
/** visto: se ha dado cuenta. pasa, llama, secreta: lo que decide. avisa: ha terminado de llamar. */
export type SucesoGente = { tipo: 'visto' | 'pasa' | 'llama' | 'avisa' | 'secreta'; quien: Transeunte };
/** `delinque`: está pintando o pegando. `atento`: no hay ya una patrulla en marcha. */
type Jugando = { p: Punto; delinque: boolean; atento: boolean };

const { gente: G } = AJUSTES;
const GRADO = Math.PI / 180;
const PASOS = [0.6, 1.2, 1.8];   // m por delante que tienen que ser acera
const PENSAR_S = 0.2;            // cada cuánto elige por dónde seguir
const GIRAR = 4;                 // rad/s
const SALTO = 30;                // m de golpe: no ha andado, ha bajado en otra parte
const APARTE = 0.8;              // m que se deja con los demás

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const hacia = (a: Punto, b: Punto) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const corto = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const a0 = (x: number, meta: number, d: number) => x + Math.max(-d, Math.min(d, meta - x));

/** Cuánta gente toca alrededor de p: más cuanto más ancha es la calle. */
export const cuantosEn = (m: Mundo, p: Punto): number => Math.max(G.min, Math.min(G.max, Math.round(anchoCalle(m, p) * G.porMetro)));

/** Lo que hace quien te ha visto, según un número al azar de 0 a 1. */
export function decidir(suerte: number): 'pasa' | 'llama' | 'secreta' {
 return suerte >= 1 - G.secreta ? 'secreta' : suerte >= 1 - G.secreta - G.llaman ? 'llama' : 'pasa';
}

type Interno = { a: Transeunte; paso: number; rumbo: number; piensa: number; t: number; ve: boolean; mira: number };

export class Transeuntes {
 private m: Mundo;
 private azar: () => number;
 /** null: según el ancho de la calle. */
 private fijos: number | null;
 private cuantos = 0;
 private contar = 0;
 private todos: Interno[] = [];
 /** Los que ahora persiguen: su sitio queda guardado. */
 private fuera = new Set<number>();
 /** Dónde estaba el jugador, y segundos desde que se llegó aquí: al bajar en otra parte ya hay gente a la vista. */
 private aqui: Punto | null = null;
 private t = 0;
 /** Para las pruebas: lo que sale en vez del azar al decidir. */
 suerte: number | null = null;

 constructor(m: Mundo, azar: () => number = Math.random, fijos: number | null = null) { this.m = m; this.azar = azar; this.fijos = fijos; }

 get gente(): Transeunte[] { return this.todos.map(x => x.a); }

 meter(j: Jugador, id = this.hueco(), animo: Animo = 'pasea'): void {
  this.todos.push({ a: { ...j, id, animo, nota: 0, telefono: 0 }, paso: G.andar[0] + (G.andar[1] - G.andar[0]) * this.azar(), rumbo: j.rumbo, piensa: 0, t: 0, ve: false, mira: 0 });
 }
 /** El policía secreta vuelve a ser uno más. */
 devolver(id: number, j: Jugador): void { this.fuera.delete(id); this.meter({ ...j }, id, 'pasa'); }

 /** El más cercano de los que pueden verte ahora mismo y aún no han decidido: conviene parar. */
 testigo(p: Punto): Transeunte | null {
  const r = this.todos.filter(x => x.a.animo !== 'pasa' && (x.a.animo !== 'pasea' || this.puedeVer(x.a, p)));
  const grado = (x: Interno) => ({ llama: 0, visto: 1, pasea: 2, pasa: 3 })[x.a.animo];
  return r.sort((a, b) => grado(a) - grado(b) || b.a.nota - a.a.nota || lejos(a.a.p, p) - lejos(b.a.p, p))[0]?.a ?? null;
 }

 avanzar(dt: number, j: Jugando): SucesoGente[] {
  const sucesos: SucesoGente[] = [];
  dt = Math.min(dt, 0.1);
  if (this.aqui && lejos(this.aqui, j.p) > SALTO) this.t = this.contar = 0;
  this.aqui = [j.p[0], j.p[1]];
  this.t += dt;
  if ((this.contar -= dt) <= 0) { this.contar = 1; this.cuantos = this.fijos ?? cuantosEn(this.m, j.p); }
  this.poblar(j.p);
  for (const x of this.todos.slice()) this.uno(x, dt, j, sucesos);
  return sucesos;
 }

 private uno(x: Interno, dt: number, j: Jugando, sucesos: SucesoGente[]) {
  const a = x.a = { ...x.a }, di = (tipo: SucesoGente['tipo']) => sucesos.push({ tipo, quien: a });
  x.t += dt;
  if (a.animo === 'pasea') {
   if ((x.mira -= dt) <= 0) { x.mira = 0.1; x.ve = this.puedeVer(a, j.p); }
   a.nota = Math.max(0, Math.min(1, a.nota + (x.ve && j.delinque && j.atento ? dt / G.darseCuenta : -dt / 3)));
   if (a.nota >= 1) { a.animo = 'visto'; x.t = 0; di('visto'); }
  } else if (!j.atento && a.animo !== 'pasa') a.animo = 'pasa'; // ya hay policía: no se mete
  else if (a.animo === 'visto' && x.t >= G.visto) {
   const que = decidir(this.suerte ?? this.azar());
   a.animo = que === 'llama' ? 'llama' : 'pasa';
   x.t = 0;
   di(que);
   if (que === 'secreta') { this.fuera.add(a.id); this.todos.splice(this.todos.indexOf(x), 1); return; }
  } else if (a.animo === 'llama' && x.t >= G.llamar) { a.animo = 'pasa'; di('avisa'); }
  a.telefono = a0(a.telefono, a.animo === 'llama' ? 1 : 0, 4 * dt);
  const parado = a.animo === 'visto' || a.animo === 'llama';
  if (!parado && (x.piensa -= dt) <= 0) { x.piensa = PENSAR_S; x.rumbo = this.elegir(x, j.p); }
  a.rumbo += a0(0, corto((parado ? hacia(a.p, j.p) : x.rumbo) - a.rumbo), GIRAR * dt * (parado ? 1.5 : 1));
  // Mientras se da la vuelta casi no avanza: si no, se saldría de la acera describiendo un arco.
  const rapidez = parado ? 0 : x.paso * Math.max(0, Math.cos(corto(x.rumbo - a.rumbo)) ** 3), antes = Math.hypot(a.v[0], a.v[1]);
  const v = a0(antes, rapidez, 5 * dt), p = moverCuerpo(this.m, a.p, [Math.sin(a.rumbo) * v * dt, Math.cos(a.rumbo) * v * dt]);
  a.v = [(p[0] - a.p[0]) / dt, (p[1] - a.p[1]) / dt];
  a.p = p;
  a.y = alturaSuelo(this.m, p);
  a.t += dt;
 }

 /** Te ve si te tiene delante, cerca y sin un edificio en medio. */
 private puedeVer(a: Jugador, p: Punto): boolean {
  const d = lejos(a.p, p);
  return d < G.ve && (d < 1.5 || Math.abs(corto(hacia(a.p, p) - a.rumbo)) < G.angulo * GRADO) && seVe(this.m, a.p, p, G.ve);
 }

 private acera(p: Punto): boolean { return libre(this.m, p) && !sobreCalzada(this.m, p) && !pegadoAPoste(this.m, p, 0.55); }

 /** De frente si se puede; si no, lo que menos se desvíe y siga siendo acera, sin echarse encima de nadie. */
 private elegir(x: Interno, jugador: Punto): number {
  const { p } = x.a, otros = [jugador, ...this.todos.filter(o => o !== x).map(o => o.a.p)].filter(q => lejos(q, p) < 3);
  let mejor = x.rumbo + Math.PI, nota = 0;
  for (let k = 0; k < 24; k++) {
   const giro = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 15 * GRADO, r = x.rumbo + giro;
   let hasta = 0;
   for (const d of PASOS) {
    const q: Punto = [p[0] + Math.sin(r) * d, p[1] + Math.cos(r) * d];
    if (!this.acera(q) || otros.some(o => lejos(o, q) < Math.min(APARTE, lejos(o, p)))) break;
    hasta = d;
   }
   if (hasta === PASOS[2]) return r;
   const n = hasta * (1.2 + Math.cos(giro));
   if (n > nota) { nota = n; mejor = r; }
  }
  return mejor;
 }

 private hueco(): number { for (let id = 0; ; id++) if (!this.fuera.has(id) && !this.todos.some(x => x.a.id === id)) return id; }

 /** Quita a los que ya quedan lejos y trae a otros, donde no se los vea aparecer (al principio, donde sea). */
 private poblar(p: Punto) {
  if (this.fijos === 0) return;
  this.todos = this.todos.filter(x => { const d = lejos(x.a.p, p); return d < G.lejos || (d < G.lejos * 1.6 && seVe(this.m, p, x.a.p, G.lejos * 1.6)); });
  const alEmpezar = this.t < 1;
  for (let k = 0; k < (alEmpezar ? 12 : 2) && this.todos.length + this.fuera.size < this.cuantos; k++) {
   const g = this.azar() * 2 * Math.PI, d = (alEmpezar ? 10 : 22) + this.azar() * (G.lejos - 24);
   const [q] = [...puntosDeAcera(this.m, [p[0] + Math.sin(g) * d, p[1] + Math.cos(g) * d], 0)];
   if (!q || !this.acera(q) || this.todos.some(x => lejos(x.a.p, q) < 3) || (!alEmpezar && seVe(this.m, p, q, 60))) continue;
   if (this.azar() > anchoCalle(this.m, q) * G.porMetro / G.max) continue; // en las calles anchas, más
   this.meter(crearJugador(this.m, q, hacia(q, p) + (this.azar() - 0.5)));
  }
 }
}
