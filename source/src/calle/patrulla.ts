// La patrulla ficticia: por dónde pasa, qué ve y dónde se puede esconder uno. Cuentas puras, sin escena.
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { angulo } from '../../datos/lib/plano.ts';
import { AJUSTES } from './ajustes.ts';
import { libre, type Mundo, sobreCalzada } from './mundo.ts';
import type { Jugador } from './fisica.ts';
import { type Agente, Persecucion, seVe } from './persecucion.ts';

/** El recorrido del coche. `cruce`: a cuántos metros del principio para. `lentos`: qué tramos son de calle peatonal. */
export type Ruta = { puntos: Punto[]; largo: number; cruce: number; lentos?: boolean[] };

const CALLE = 'Calle de San Bernardo';
const UNION = 0.1;          // dos ejes seguidos comparten extremo
const CELDA = 0.5;          // rejilla con la que se busca andando
const CEDER_CADA = 10;      // celdas miradas antes de ceder el turno (unos 3 ms en un ordenador)

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function medir(puntos: Punto[]): number {
 let l = 0;
 for (let i = 0; i + 1 < puntos.length; i++) l += lejos(puntos[i], puntos[i + 1]);
 return l;
}

/** El punto de la línea más cercano a `p`, en metros desde su principio. */
function proyectado(puntos: Punto[], p: Punto): { d: number; distancia: number } {
 let mejor = { d: 0, distancia: Infinity }, antes = 0;
 for (let i = 0; i + 1 < puntos.length; i++) {
  const a = puntos[i], b = puntos[i + 1], l = lejos(a, b);
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l * l))) : 0;
  const distancia = lejos(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  if (distancia < mejor.distancia) mejor = { d: antes + l * t, distancia };
  antes += l;
 }
 return mejor;
}

/** San Bernardo, uniendo sus ejes por los extremos, hasta AJUSTES.ruta metros a cada lado del cruce. */
export function rutaPatrulla(zona: Zona, idCruce = AJUSTES.esquina.cruce): Ruta {
 const cruce = zona.cruces.find(c => c.id === idCruce)?.p;
 const ejes = zona.calles.filter(c => c.nombre.trim() === CALLE && c.eje.length > 1).map(c => c.eje);
 if (!cruce || !ejes.length) throw new Error(`La patrulla necesita ${CALLE} y el cruce ${idCruce}`);
 const primero = ejes.reduce((a, b) => (proyectado(b, cruce).distancia < proyectado(a, cruce).distancia ? b : a));
 const quedan = new Set(ejes.filter(e => e !== primero));
 let linea = primero.slice();
 for (let sigue = true; sigue;) {
  sigue = false;
  for (const e of quedan) {
   const ida = e, vuelta = e.slice().reverse(), fin = linea[linea.length - 1];
   const detras = [ida, vuelta].find(x => lejos(x[0], fin) < UNION), delante = [ida, vuelta].find(x => lejos(x[x.length - 1], linea[0]) < UNION);
   if (!detras && !delante) continue;
   linea = detras ? [...linea, ...detras.slice(1)] : [...delante!.slice(0, -1), ...linea];
   quedan.delete(e);
   sigue = true;
  }
 }
 const total: Ruta = { puntos: linea, largo: medir(linea), cruce: proyectado(linea, cruce).d };
 const desde = Math.max(0, total.cruce - AJUSTES.ruta), hasta = Math.min(total.largo, total.cruce + AJUSTES.ruta);
 const puntos: Punto[] = [enRuta(total, desde).p];
 let d = 0;
 for (let i = 0; i + 1 < linea.length; i++) {
  d += lejos(linea[i], linea[i + 1]);
  if (d > desde && d < hasta) puntos.push(linea[i + 1]);
 }
 puntos.push(enRuta(total, hasta).p);
 return { puntos, largo: medir(puntos), cruce: total.cruce - desde };
}

export const alReves = (r: Ruta): Ruta => ({ puntos: r.puntos.slice().reverse(), largo: r.largo, cruce: r.largo - r.cruce, ...(r.lentos && { lentos: r.lentos.slice().reverse() }) });

/** Dónde está y hacia dónde mira a `d` metros del principio (sin salirse de la ruta). */
export function enRuta(r: Ruta, d: number): { p: Punto; rumbo: number } {
 let resto = Math.max(0, d);
 for (let i = 0; ; i++) {
  const a = r.puntos[i], b = r.puntos[i + 1], l = lejos(a, b);
  if (resto > l && i + 2 < r.puntos.length) { resto -= l; continue; }
  const t = l ? Math.min(1, resto / l) : 0;
  return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], rumbo: angulo(b[0] - a[0], b[1] - a[1]) };
 }
}

/** ¿Ve el coche a quien está en p? Hasta AJUSTES.vista, en cualquier dirección, si no lo tapa un edificio. */
export const ve = (m: Mundo, coche: Punto, p: Punto): boolean => seVe(m, coche, p, AJUSTES.vista);

/** El primer metro de la ruta (mirando cada `cada` metros) desde el que se ve p; null si no se ve desde ninguno. */
export function primerAvistamiento(m: Mundo, r: Ruta, p: Punto, cada = 1): number | null {
 for (let d = 0; d <= r.largo; d += cada) if (ve(m, enRuta(r, d).p, p)) return d;
 return null;
}

/**
 * Busca andando desde `desde`, de cerca a lejos y solo por sitio libre, el primer punto que `vale`, a `max` metros de
 * camino como mucho. Cede el turno cada tanto: se puede repartir en tareas cortas.
 */
export function* buscarAndando(m: Mundo, desde: Punto, max: number, vale: (p: Punto) => boolean): Generator<void, { camino: Punto[]; metros: number } | null> {
 type Nodo = { i: number; j: number; metros: number; antes: Nodo | null };
 const punto = (n: Nodo): Punto => [desde[0] + n.i * CELDA, desde[1] + n.j * CELDA];
 const clave = (i: number, j: number) => i * 4096 + j;
 const monton: Nodo[] = [];
 const meter = (n: Nodo) => {
  let k = monton.push(n) - 1;
  while (k > 0) { const p = (k - 1) >> 1; if (monton[p].metros <= n.metros) break; monton[k] = monton[p]; k = p; }
  monton[k] = n;
 };
 const sacar = (): Nodo => {
  const primero = monton[0], n = monton.pop()!;
  if (!monton.length) return primero;
  let k = 0;
  for (;;) {
   let h = 2 * k + 1;
   if (h >= monton.length) break;
   if (h + 1 < monton.length && monton[h + 1].metros < monton[h].metros) h++;
   if (monton[h].metros >= n.metros) break;
   monton[k] = monton[h]; k = h;
  }
  monton[k] = n;
  return primero;
 };
 const mejor = new Map<number, number>([[clave(0, 0), 0]]), pisable = new Map<number, boolean>();
 meter({ i: 0, j: 0, metros: 0, antes: null });
 for (let miradas = 1; monton.length; miradas++) {
  const n = sacar();
  if (n.metros > mejor.get(clave(n.i, n.j))!) continue;
  if (vale(punto(n))) {
   const camino: Punto[] = [];
   for (let x: Nodo | null = n; x; x = x.antes) camino.push(punto(x));
   return { camino: camino.reverse(), metros: n.metros };
  }
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
   if (!a && !b) continue;
   const v: Nodo = { i: n.i + a, j: n.j + b, metros: n.metros + CELDA * Math.hypot(a, b), antes: n }, k = clave(v.i, v.j);
   if (v.metros > max || v.metros >= (mejor.get(k) ?? Infinity)) continue;
   let ok = pisable.get(k);
   if (ok === undefined) pisable.set(k, ok = libre(m, punto(v)));
   if (!ok) continue;
   mejor.set(k, v.metros);
   meter(v);
  }
  if (miradas % CEDER_CADA === 0) yield;
 }
 return null;
}

/**
 * Dónde aparece quien ha sido pillado: una acera a la que se llega andando, a 15–25 m y, si se puede, fuera de la vista
 * del coche (en un tramo recto y sin esquinas cerca no se puede). También cede el turno.
 */
export function* pasosReaparicion(m: Mundo, coche: Punto, desde: Punto): Generator<void, Punto> {
 const [min, max] = AJUSTES.reaparecer;
 let reserva: Punto | null = null;
 const vale = (p: Punto) => {
  const d = lejos(p, desde);
  if (d < min || d > max || sobreCalzada(m, p)) return false;
  reserva ??= p;
  return !ve(m, coche, p);
 };
 const g = buscarAndando(m, desde, 1.6 * max, vale);
 return (yield* g)?.camino.at(-1) ?? reserva ?? desde;
}

// ---------- la patrulla en marcha ----------

/** calma: no hay nadie; aviso: viene el coche; persecucion: dos policías corren a por ti; detenido: te tienen en el suelo; vigilada: te pillaron y en la esquina no se pinta. */
export type FasePatrulla = 'calma' | 'aviso' | 'persecucion' | 'detenido' | 'vigilada';
/**
 * `cuenta`: segundos que quedan de aviso o de vigilancia. `origen`: por dónde viene. `agentes`: los que están en la calle,
 * también cuando ya vuelven al coche. `cerca`: metros al más próximo que te persigue. `perdido`: de 0 (te ven) a 1 (se rinden). `detenido`: segundos que llevas en el suelo, y `puestos`, dónde se ponen.
 */
export type EstadoPatrulla = {
 fase: FasePatrulla; cuenta: number; origen: Punto | null; coche: { p: Punto; rumbo: number; velocidad: number } | null;
 agentes: Agente[]; cerca: number | null; perdido: number; detenido: number | null; puestos: Punto[];
 /** Quien te persigue es un transeúnte que era policía. */
 secreta: boolean;
};
export type Suceso = 'aviso' | 'bajan' | 'escapas' | 'atrapado' | 'pillado';
/** El jugador: dónde está, a qué velocidad va y si está pintando. */
type Quien = { p: Punto; v: Punto; creando: boolean };

const PASO = 0.05, SALTO_MAX = 0.1; // un fotograma largo (pestaña dormida, móvil ahogado) cuenta como 0,1 s
const entre = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** La velocidad del coche a `d` metros de la ruta: afloja al acercarse al cruce y frena para quedarse en `parada`. */
function crucero(r: Ruta, d: number, parada: number | null): number {
 const { velocidad, enCruce, radioCruce, frenada } = AJUSTES.coche;
 const v = enCruce + (velocidad - enCruce) * entre(Math.abs(d - r.cruce) / radioCruce - 1, 0, 1);
 return parada === null ? v : Math.min(v, 0.3 + Math.sqrt(2 * frenada * Math.max(0, parada - d)));
}

export class Patrulla {
 private m: Mundo;
 private ruta: Ruta;
 private azar: () => number;
 private fase: FasePatrulla = 'calma';
 /** Segundos pintando que faltan para la próxima patrulla. */
 private espera: number;
 private cuenta = 0;
 private caza: Persecucion | null = null;
 private jugador: Punto = [0, 0];
 private suelo: Punto = [0, 0];
 /** Donde han dicho que pintabas, si alguien ha llamado. */
 private llamada: Punto | null = null;
 private deCalle = false;
 private libre: Agente | null = null;
 /** El coche: su ruta (ida o vuelta), por qué metro va, dónde para (null: sigue hasta irse) y lo que aún espera en el extremo. */
 private coche: { r: Ruta; d: number; velocidad: number; parada: number | null; quieto: number } | null = null;

 constructor(m: Mundo, ruta: Ruta, azar: () => number = Math.random, primera: [number, number] = AJUSTES.primera) {
  this.m = m; this.ruta = ruta; this.azar = azar;
  this.espera = this.sorteo(primera);
 }

 get estado(): EstadoPatrulla {
  const c = this.coche, corren = this.fase === 'persecucion' && this.caza;
  return {
   fase: this.fase, cuenta: this.cuenta,
   origen: c && [...c.r.puntos[0]] as Punto,
   coche: c && { ...enRuta(c.r, c.d), velocidad: c.velocidad },
   agentes: this.caza?.agentes ?? [],
   cerca: corren ? corren.cerca(this.jugador) : null,
   perdido: corren ? Math.min(1, corren.sinVerte / AJUSTES.policia.sinVerte) : 0,
   detenido: this.fase === 'detenido' ? AJUSTES.detencion - this.cuenta : null,
   puestos: this.caza?.puestos ?? [],
   secreta: this.deCalle && !!this.caza,
  };
 }

 /** Viene o te persigue: ni se sube a la vista aérea ni se vuelve a pintar. */
 get alerta(): boolean { return this.fase === 'aviso' || this.fase === 'detenido' || this.fase === 'persecucion'; }

 avanzar(dt: number, j: Quien): Suceso[] {
  const sucesos: Suceso[] = [];
  this.jugador = j.p;
  for (let queda = Math.min(dt, SALTO_MAX); queda > 1e-9; queda -= PASO) this.paso(Math.min(PASO, queda), j, sucesos);
  return sucesos;
 }

 /** Un transeúnte ha llamado: la patrulla sale ya hacia `p`, donde te vio. */
 llamar(p: Punto): void { if (this.fase === 'calma') this.llamada = [p[0], p[1]]; }

 /** Un transeúnte resulta ser policía y va a por ti, sin coche ni aviso. */
 secreta(j: Jugador, p: Punto): void {
  if (this.fase !== 'calma' || this.caza || this.coche) return;
  this.caza = new Persecucion(this.m, p);
  this.caza.desde(j);
  this.jugador = p;
  this.deCalle = true;
  this.fase = 'persecucion';
 }

 /** El policía secreta que acaba de dejarlo, una vez, para que vuelva con los transeúntes. */
 soltar(): Agente | null { const a = this.libre; this.libre = null; return a; }

 private sorteo([min, max]: [number, number]): number { return min + (max - min) * this.azar(); }

 private paso(dt: number, j: Quien, sucesos: Suceso[]) {
  const c = this.coche;
  if (this.fase === 'persecucion') {
   const r = this.caza!.avanzar(dt, j.p, j.v);
   if (r === 'atrapado') { this.fase = 'detenido'; this.cuenta = AJUSTES.detencion; this.suelo = [j.p[0], j.p[1]]; sucesos.push('atrapado'); }
   else if (r) { this.calmar(); sucesos.push('escapas'); }
   return;
  }
  if (this.fase === 'detenido') {
   this.cuenta = Math.max(0, this.cuenta - dt);
   this.caza!.reducir(dt, this.suelo);
   if (this.cuenta <= 0) { this.fase = 'vigilada'; this.cuenta = AJUSTES.vigilada; sucesos.push('pillado'); }
   return;
  }
  if (this.fase === 'aviso') {
   this.cuenta = Math.max(0, this.cuenta - dt);
   this.mover(c!, dt);
   this.caza!.mirar(j.p, dt, ve(this.m, enRuta(c!.r, c!.d).p, j.p));
   if (c!.d >= c!.parada!) {
    c!.velocidad = this.cuenta = 0;
    this.caza!.bajar(enRuta(c!.r, c!.d));
    this.fase = 'persecucion';
    sucesos.push('bajan');
   }
   return;
  }
  // Te hayan pillado o no, los policías vuelven al coche, el coche se va y hasta entonces no viene otro.
  if (this.deCalle) { this.libre = this.caza?.agentes[0] ?? null; this.caza = null; this.deCalle = false; }
  if (this.caza) { if (this.caza.volver(dt)) { this.caza = null; if (c) c.parada = null; } }
  else if (c) { this.mover(c, dt); if (c.d >= c.r.largo) this.coche = null; }
  if (this.fase === 'vigilada') { this.cuenta = Math.max(0, this.cuenta - dt); if (this.cuenta <= 0) this.calmar(); return; }
  if (c) return;
  if (this.llamada) { this.salir(this.llamada); this.llamada = null; sucesos.push('aviso'); return; }
  if (!j.creando) return;
  this.espera -= dt;
  if (this.espera <= 0) { this.salir(j.p); sucesos.push('aviso'); }
 }

 private calmar() {
  this.fase = 'calma';
  this.cuenta = 0;
  this.espera = this.sorteo(AJUSTES.siguientes);
 }

 private mover(c: NonNullable<Patrulla['coche']>, dt: number) {
  if (c.quieto > 0) { c.quieto -= dt; return; }
  c.velocidad = Math.min(crucero(c.r, c.d, c.parada), c.velocidad + AJUSTES.coche.frenada * dt);
  c.d = Math.min(c.parada ?? Infinity, c.d + c.velocidad * dt);
 }

 /** Sale de modo que, al acabar la cuenta, esté parado enfrente de `p`. Si la ruta se queda corta, espera en el extremo. */
 private salir(p: Punto) {
  const r = this.azar() < 0.5 ? this.ruta : alReves(this.ruta), parada = proyectado(r.puntos, p).d;
  this.fase = 'aviso';
  this.cuenta = AJUSTES.aviso;
  this.caza = new Persecucion(this.m, p);
  let d = parada, queda = this.cuenta;
  while (queda > 0 && d > 0) { d = Math.max(0, d - crucero(r, d, parada) * PASO); queda -= PASO; }
  this.coche = { r, d, velocidad: crucero(r, d, parada), parada, quieto: Math.max(0, queda) };
 }
}
