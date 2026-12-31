// El vigilante de un recinto: hace la ronda, se da cuenta, corre a por ti y te echa. No sale de él. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { crearJugador, type Jugador, pasoJugador, QUIETO } from './fisica.ts';
import { alturaSuelo, moverCuerpo, type Mundo, recintoEn, sitioDePie } from './mundo.ts';
import { buscarAndando } from './patrulla.ts';
import { type Agente, Persecucion, seVe } from './persecucion.ts';
import type { Ronda } from './rondas.ts';
import { avance, pasoTrepar, type Trepada, vallaDelante } from './trepar.ts';

/** descubre: te ha visto y corre; atrapado: te tiene; echado: a la calle; escapa: has salido; pierde: ya no sabe dónde estás. */
export type SucesoVigilante = 'descubre' | 'atrapado' | 'echado' | 'escapa' | 'pierde';
/** El jugador. `y`: la altura de sus pies. `recinto`: en cuál está, o el que está trepando. `caido`: en el suelo tras un atropello. */
type Quien = { p: Punto; y?: number; v: Punto; recinto: number | null; agachado: boolean; caido: boolean;
 /** Si hace algo malo; sin ponerlo, basta con estar ahí. 'poco': le hace sospechar, nada más. */
 delinque?: boolean | 'poco' };
/** `recinto`: el suyo, si no es de los del mundo. `ritmo`: a cuánto corre. `salta`: pasa las vallas para seguirte (el del metro, a la vía). */
export type OpcionesVigilante = { recinto?: number; ritmo?: { corre: number; cansado: number }; salta?: boolean };

const V = AJUSTES.vigilante, GRADO = Math.PI / 180, { acude: ACUDE, mira: MIRA, avisado: AVISADO } = AJUSTES.guardia;
const POCO = 0.7;                     // de aquí no pasa quien solo le hace sospechar
const PASO = 0.05, DT_MAX = 0.1;
const MIRAR_S = 0.1;                  // cada cuánto mira
const SOSPECHA = 0.35;                // desde aquí se para y se vuelve hacia ti
const OLVIDA_S = 3;                   // lo que tarda en olvidarse del todo
const A_LA_VISTA = 3.5;                // m a los que ya ve bien el sitio del que le han avisado: a la vía no hace falta bajar
const LLEGAR = 0.4, ATASCO_S = 1.5;
const BUSCA = 250, TURNOS = 4;        // m de vuelta como mucho, y turnos de búsqueda por paso
const VISTAZO = 55 * GRADO;           // hasta dónde gira la cabeza a cada lado cuando se para

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const hacia = (a: Punto, b: Punto) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const corto = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Vigilante {
 readonly recinto: number | null;
 agente: Agente;
 /** De 0 a 1, lo que lleva de darse cuenta. */
 nota = 0;
 fase: 'ronda' | 'vuelve' | 'acude' | 'persigue' | 'reduce' = 'ronda';
 /** Segundos que aún está más atento, tras echarte. */
 vigilado = 0;
 /** Segundos que aún se acuerda de cómo eras, por quien le ha avisado. */
 avisado = 0;
 /** Segundos que llevas en el suelo; null si no te tiene. */
 detenido: number | null = null;
 private m: Mundo;
 private ronda: Ronda;
 private va = 0;
 private quieto = 0;
 private rumbo = 0;
 private atasco = 0;
 private mira = 0;
 private ve = false;
 private caza: Persecucion | null = null;
 private suelo: Punto = [0, 0];
 private vuelta: { g: ReturnType<typeof buscarAndando> | null; camino: Punto[] } | null = null;

 private salta: boolean;
 private sube: Trepada | null = null;
 private espera = 0;
 private ritmo: typeof AJUSTES.policia;

 constructor(m: Mundo, ronda: Ronda, { recinto, ritmo = V, salta = false }: OpcionesVigilante = {}) {
  this.m = m; this.ronda = ronda; this.salta = salta;
  this.ritmo = { ...AJUSTES.policia, velocidad: ritmo.corre, cansado: ritmo.cansado, sinVerte: V.sinVerte };
  this.recinto = recinto ?? recintoEn(m, ronda[0].punto);
  this.agente = this.enRonda(0);
 }

 private enRonda(k: number): Agente {
  const p = this.ronda[k].punto, q = this.ronda[(k + 1) % this.ronda.length].punto;
  this.va = k; this.quieto = this.ronda[k].para; this.rumbo = hacia(p, q); this.fase = 'ronda'; this.atasco = 0;
  return { ...crearJugador(this.m, p, this.rumbo), porra: 0, golpe: 0 };
 }

 /** Corriendo a por ti, o ya te tiene. */
 get teSigue(): boolean { return this.fase === 'persigue' || this.fase === 'reduce'; }
 get puestos(): Punto[] { return this.caza?.puestos ?? []; }

 /** Le dicen que en p hay alguien pintando: va, mira, y si te ve te reconoce. */
 acudir(p: Punto): void {
  if (this.teSigue) return;
  this.avisado = AVISADO;
  if (this.sube) return; // saliendo de la vía: al menos, ya sabe a quién busca
  this.irA(p, A_LA_VISTA);
  this.fase = 'acude'; this.espera = MIRA;
 }
 private irA(p: Punto, cerca: number) {
  const meta: Punto = [p[0], p[1]];
  this.vuelta = { g: buscarAndando(this.m, this.agente.p, BUSCA, q => lejos(q, meta) < cerca && seVe(this.m, q, meta, cerca), q => Math.max(0, lejos(q, meta) - cerca)), camino: [] };
  this.atasco = 0;
 }
 /** Pasa el tiempo sin que esté a la vista de nadie. */
 olvidar(dt: number): void { this.vigilado = Math.max(0, this.vigilado - dt); this.avisado = Math.max(0, this.avisado - dt); this.nota = Math.max(0, this.nota - dt / OLVIDA_S); }
 /** Lo quitan de donde está (le viene un tren encima). */
 apartar(p: Punto): void {
  const a = { ...this.agente, p: [p[0], p[1]] as Punto, y: alturaSuelo(this.m, p), trepa: undefined };
  this.sube = null;
  if (this.fase === 'persigue') this.caza!.desde(a); else if (this.fase !== 'reduce') { this.agente = a; this.aLaRonda(); }
 }

 /** Vuelve de golpe a su ronda: solo cuando nadie lo ve. */
 reponer(): void { this.abandonar(); this.sube = this.vuelta = null; this.agente = this.enRonda(this.va); }

 /** Para las pruebas: lo pone en otra parte. */
 poner(j: Jugador): void { this.agente = { ...j, porra: 0, golpe: 0 }; this.rumbo = j.rumbo; }

 /** Se aparta al rozarse contigo. */
 empujar(d: Punto): void { if (this.caza) { this.caza.empujar(0, d); this.agente = this.caza.agentes[0]; } else { const p = moverCuerpo(this.m, this.agente.p, d); this.agente = { ...this.agente, p, y: alturaSuelo(this.m, p) }; } }

 avanzar(dt: number, j: Quien): SucesoVigilante[] {
  const sucesos: SucesoVigilante[] = [];
  for (let queda = Math.min(dt, DT_MAX); queda > 1e-9; queda -= PASO) this.paso(Math.min(PASO, queda), j, sucesos);
  return sucesos;
 }

 /** Lo ha dejado sin que te vayas (te ha matado un coche, por ejemplo). */
 abandonar(): void { if (this.caza) this.dejar(); this.nota = 0; this.ve = false; }

 private paso(dt: number, j: Quien, sucesos: SucesoVigilante[]) {
  const dentro = j.recinto !== null && j.recinto === this.recinto;
  this.vigilado = Math.max(0, this.vigilado - dt); this.avisado = Math.max(0, this.avisado - dt);
  if (this.fase === 'persigue') {
   const r = dentro ? this.caza!.avanzar(dt, j.p, j.v, j.y) : null;
   this.agente = this.caza!.agentes[0];
   if (!dentro) { this.dejar(); sucesos.push('escapa'); }
   else if (r === 'atrapado' && j.caido) this.caza!.puestos = null;
   else if (r === 'atrapado') { this.fase = 'reduce'; this.detenido = 0; this.suelo = [j.p[0], j.p[1]]; sucesos.push('atrapado'); }
   else if (r) { this.dejar(); sucesos.push('pierde'); }
   return;
  }
  if (this.fase === 'reduce') {
   this.detenido! += dt;
   this.caza!.reducir(dt, this.suelo);
   this.agente = this.caza!.agentes[0];
   if (this.detenido! >= AJUSTES.detencion) { this.dejar(); this.vigilado = V.vigilado; sucesos.push('echado'); }
   return;
  }
  if ((this.mira -= dt) <= 0) { this.mira = MIRAR_S; this.ve = dentro && this.puedeVer(j.p, j.agachado, j.y); }
  if (this.sube) { this.trepar(dt); return; }
  const malo = this.avisado > 0 || (j.delinque ?? true), ve = this.ve && dentro && !!malo, tope = malo === 'poco' ? Math.max(POCO, this.nota) : 1;
  this.nota = Math.max(0, Math.min(tope, this.nota + (ve ? dt / this.tarda(lejos(this.agente.p, j.p)) : -dt / OLVIDA_S)));
  if (this.nota >= 1) {
   this.caza = new Persecucion(this.m, j.p, this.ritmo, this.salta, j.y);
   this.caza.desde(this.agente);
   this.vuelta = null;
   this.fase = 'persigue';
   sucesos.push('descubre');
   return;
  }
  const a = this.agente;
  a.porra = Math.max(0, a.porra - 4 * dt); a.golpe = Math.max(0, a.golpe - 4 * dt);
  if (ve && this.nota > SOSPECHA) { this.rumbo = hacia(a.p, j.p); this.mover(null, dt); return; }
  if (this.fase !== 'ronda') this.volver(dt); else this.rondar(dt);
 }

 private rondar(dt: number) {
  const { punto } = this.ronda[this.va];
  if (this.quieto > 0) {
   // Mira a un lado y a otro.
   this.quieto -= dt;
   this.mover(null, dt, this.rumbo + (this.ronda[this.va].para < 60 ? VISTAZO * Math.sin(this.quieto * 1.8) : 0));
   if (this.quieto <= 0) this.va = (this.va + 1) % this.ronda.length;
   return;
  }
  if (lejos(this.agente.p, punto) < LLEGAR) { this.quieto = this.ronda[this.va].para; if (!this.quieto) this.va = (this.va + 1) % this.ronda.length; return; }
  this.rumbo = hacia(this.agente.p, punto);
  const antes = this.agente.p;
  this.mover(punto, dt);
  this.atasco = lejos(antes, this.agente.p) < V.ronda * dt * 0.25 ? this.atasco + dt : 0;
  if (this.atasco > ATASCO_S) this.aLaRonda();
 }

 private volver(dt: number) {
  const x = this.vuelta!;
  for (let k = 0; k < TURNOS && x.g; k++) {
   const r = x.g.next();
   if (!r.done) continue;
   x.g = null;
   // Sin camino, aparece en su ronda: es preferible a quedarse parado para siempre.
   if (!r.value) {
    if (this.salta && (this.sube = this.salida())) return; // está en la vía: sube al andén y vuelve a mirar
    if (this.fase === 'acude') this.aLaRonda(); else this.agente = this.enRonda(this.va);
    return;
   }
   x.camino = r.value.camino;
  }
  if (x.g) { this.mover(null, dt); return; }
  while (x.camino.length && lejos(this.agente.p, x.camino[0]) < LLEGAR) x.camino.shift();
  if (!x.camino.length && this.fase === 'acude') {
   // Ya está allí: mira a todos lados y, si no ve a nadie, vuelve a lo suyo.
   if ((this.espera -= dt) <= 0) this.aLaRonda(); else this.mover(null, dt, this.rumbo + 2.4 * Math.sin((MIRA - this.espera) * 1.5));
   return;
  }
  if (!x.camino.length) { this.vuelta = null; this.fase = 'ronda'; this.quieto = this.atasco = 0; return; }
  this.rumbo = hacia(this.agente.p, x.camino[0]);
  const antes = this.agente.p;
  this.mover(x.camino[0], dt);
  this.atasco = lejos(antes, this.agente.p) < V.ronda * dt * 0.25 ? this.atasco + dt : 0;
  if (this.atasco > ATASCO_S) { if (this.salta) this.aLaRonda(); else this.agente = this.enRonda(this.va); }
 }

 /** La valla por la que salir de donde está, a un lado o al otro. */
 private salida(): Trepada | null {
  for (let k = 0; k < 8; k++) { const v = vallaDelante(this.m, this.agente.p, (k * Math.PI) / 4); if (v && !this.m.peligro?.(v.a)) return v; }
  return null;
 }
 private trepar(dt: number) {
  const t = this.sube!, { p, y, acaba } = pasoTrepar(this.m, t, dt);
  this.agente = { ...this.agente, p: [p[0], p[1]], y, v: [0, 0], vy: 0, rumbo: t.rumbo, trepa: acaba ? undefined : avance(t) };
  if (acaba) { this.sube = null; this.aLaRonda(); }
 }

 private mover(meta: Punto | null, dt: number, mira = this.rumbo) {
  const a = this.agente, l = meta ? lejos(a.p, meta) || 1 : 1;
  const orden = meta ? { dir: [(meta[0] - a.p[0]) / l, (meta[1] - a.p[1]) / l] as Punto, corre: false, saltar: false, velocidad: this.fase === 'acude' ? ACUDE : V.ronda } : QUIETO;
  this.agente = { ...a, ...pasoJugador(this.m, a, orden, dt) };
  if (!meta) this.agente.rumbo += Math.max(-3 * dt, Math.min(3 * dt, corto(mira - this.agente.rumbo)));
 }

 private dejar() {
  this.caza = null;
  this.nota = 0;
  this.ve = false;
  this.detenido = null;
  this.avisado = 0;
  if (this.agente.trepa !== undefined) { const p = sitioDePie(this.m, this.agente.p); this.agente = { ...this.agente, p, y: alturaSuelo(this.m, p), trepa: undefined }; }
  this.aLaRonda();
 }

 /** Al punto de la ronda que tiene más cerca, rodeando lo que haga falta. */
 private aLaRonda() {
  const { p } = this.agente;
  this.va = this.ronda.reduce((mejor, r, k) => (lejos(r.punto, p) < lejos(this.ronda[mejor].punto, p) ? k : mejor), 0);
  this.irA(this.ronda[this.va].punto, 0.4);
  this.fase = 'vuelve';
 }

 private tarda(d: number): number {
  const k = Math.max(0, Math.min(1, (d - V.cerca) / (V.ve - V.cerca)));
  return (V.deCerca + (V.darseCuenta - V.deCerca) * k) * (this.vigilado > 0 ? 0.5 : 1);
 }

 private puedeVer(p: Punto, agachado: boolean, y?: number): boolean {
  const a = this.agente, d = lejos(a.p, p), max = V.ve * (agachado ? AJUSTES.sigilo.veAgachado : 1);
  return d < max && (d < 1.5 || Math.abs(corto(hacia(a.p, p) - a.rumbo)) < V.angulo * GRADO) && seVe(this.m, a.p, p, max, a.y, y);
 }
}
