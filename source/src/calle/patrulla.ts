// La patrulla ficticia: por dónde pasa, qué ve y dónde se puede esconder uno. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { angulo } from '../../datos/lib/plano.ts';
import { AJUSTES } from './ajustes.ts';
import { efectos } from './calor.ts';
import { alturaPiso, alturaSuelo, libre, type Mundo, recintoEn, salidaDe, sobreCalzada, sobreLaCalle } from './mundo.ts';
import type { Jugador } from './fisica.ts';
import { cualCorta, debeSalir, dondeBaja, haySalida, type Helicoptero, llamar, pasoHelicoptero, retirar } from './helicoptero.ts';
import { type Agente, Persecucion, seVe } from './persecucion.ts';
import { enEscalera, type Escalera, escalerasA, pasosArriba } from './vertical.ts';

/** El recorrido del coche. `cruce`: a cuántos metros del principio para. `lentos`: qué tramos son de calle peatonal. */
export type Ruta = { puntos: Punto[]; largo: number; cruce: number; lentos?: boolean[] };

const EJE = 1.6;            // m del centro del coche a cada eje
const CELDA = 0.5;          // rejilla con la que se busca andando
const CEDER_CADA = 10;      // celdas miradas antes de ceder el turno (unos 3 ms en un ordenador)

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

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

/** El coche a `d` metros: el rumbo va de su eje trasero al delantero, para que en las esquinas gire poco a poco. */
function pose(r: Ruta, d: number): { p: Punto; rumbo: number } {
 const e = enRuta(r, d), a = enRuta(r, d - EJE).p, b = enRuta(r, Math.min(r.largo, d + EJE)).p;
 return lejos(a, b) > 0.1 ? { p: e.p, rumbo: angulo(b[0] - a[0], b[1] - a[1]) } : e;
}

/** ¿Ve el coche a quien está en p? Hasta `max` metros, en cualquier dirección, si no lo tapa un edificio. `yCoche`, `yP`: la altura del suelo del coche y la de los pies. */
export const ve = (m: Mundo, coche: Punto, p: Punto, yCoche?: number, yP?: number, max = AJUSTES.vista): boolean => seVe(m, coche, p, max, yCoche, yP);

/**
 * Busca andando desde `desde`, de cerca a lejos y solo por sitio libre, el primer punto que `vale`, a `max` metros de
 * camino como mucho. Cede el turno cada tanto: se puede repartir en tareas cortas. `falta`: los metros que quedan como
 * poco desde un punto; si se sabe hacia dónde se va, mira muchas menos celdas y el camino es igual de corto. `pasa`: por dónde se puede ir.
 */
export function* buscarAndando(m: Mundo, desde: Punto, max: number, vale: (p: Punto) => boolean, falta: (p: Punto) => number = () => 0, pasa: (p: Punto) => boolean = p => libre(m, p)): Generator<void, { camino: Punto[]; metros: number } | null> {
 type Nodo = { i: number; j: number; metros: number; total: number; antes: Nodo | null };
 const punto = (n: Nodo): Punto => [desde[0] + n.i * CELDA, desde[1] + n.j * CELDA];
 const clave = (i: number, j: number) => i * 4096 + j;
 const monton: Nodo[] = [];
 const meter = (n: Nodo) => {
  let k = monton.push(n) - 1;
  while (k > 0) { const p = (k - 1) >> 1; if (monton[p].total <= n.total) break; monton[k] = monton[p]; k = p; }
  monton[k] = n;
 };
 const sacar = (): Nodo => {
  const primero = monton[0], n = monton.pop()!;
  if (!monton.length) return primero;
  let k = 0;
  for (;;) {
   let h = 2 * k + 1;
   if (h >= monton.length) break;
   if (h + 1 < monton.length && monton[h + 1].total < monton[h].total) h++;
   if (monton[h].total >= n.total) break;
   monton[k] = monton[h]; k = h;
  }
  monton[k] = n;
  return primero;
 };
 const mejor = new Map<number, number>([[clave(0, 0), 0]]), pisable = new Map<number, boolean>();
 meter({ i: 0, j: 0, metros: 0, total: 0, antes: null });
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
   const v: Nodo = { i: n.i + a, j: n.j + b, metros: n.metros + CELDA * Math.hypot(a, b), total: 0, antes: n }, k = clave(v.i, v.j);
   if (v.metros > max || v.metros >= (mejor.get(k) ?? Infinity)) continue;
   let ok = pisable.get(k);
   if (ok === undefined) pisable.set(k, ok = pasa(punto(v)));
   if (!ok) continue;
   mejor.set(k, v.metros);
   v.total = v.metros + falta(punto(v));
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
 // De un recinto no se sale andando: se empieza a buscar al otro lado de la valla.
 desde = salidaDe(m, desde) ?? desde;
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

/** calma: no hay nadie; aviso: viene el coche; persecucion: dos policías corren a por ti; detenido: te tienen en el suelo. */
export type FasePatrulla = 'calma' | 'aviso' | 'persecucion' | 'detenido';
/**
 * `cuenta`: segundos que quedan de aviso. `vigilada`: dónde te cogieron, cuánto falta para poder pintar cerca y a cuántos metros es cerca. `origen`: por dónde viene. `agentes`: los que están en la calle,
 * también cuando ya vuelven al coche. `cerca`: metros al más próximo que te persigue. `perdido`: de 0 (te ven) a 1 (se rinden). `detenido`: segundos que llevas en el suelo, y `puestos`, dónde se ponen.
 */
export type Vigilada = { p: Punto; cuenta: number; radio?: number };
export type EstadoPatrulla = {
 fase: FasePatrulla; cuenta: number; origen: Punto | null; coche: { p: Punto; rumbo: number; velocidad: number } | null;
 agentes: Agente[]; cerca: number | null; perdido: number; detenido: number | null; puestos: Punto[];
 vigilada: Vigilada | null;
 /** Las motos, si vienen en ellas: van en ellas sus dos policías, o están aparcadas (`sola`). Con motos, `coche` es solo por dónde van, y es null mientras te persiguen. */
 motos: { p: Punto; rumbo: number; velocidad: number; sola: boolean }[] | null;
 /** El helicóptero, si han venido en él: uno de los dos baja y el otro se queda alumbrando. `te`: el foco te da. `corta`: hay una escalera que corta, o que va a cortar. `apunta`: a dónde, o null si ya se va. Con él no hay ni `coche` ni `motos`. */
 helicoptero: { p: Punto; y: number; fase: Helicoptero['fase']; te: boolean; corta: boolean; apunta: { p: Punto; y: number } | null } | null;
 /** Quien te persigue es un transeúnte que era policía. */
 secreta: boolean;
 /** Los números de los policías de esta salida, vayan a pie o en su vehículo. */
 polis: readonly number[];
 /** Los metros que tendrá la zona vigilada si te cogen estos. */
 radio: number;
 /** Segundos pintando que faltan para la próxima. */
 quedan: number;
};
export type Suceso = 'aviso' | 'bajan' | 'escapas' | 'atrapado' | 'pillado';
/** El jugador: dónde está, la altura de sus pies, a qué velocidad va, si está pintando y si está en el suelo tras un atropello o cayendo para matarse (mientras tanto no lo detienen) y si va en bici. `cuelga`: colgado de una cuerda, dónde está el cuerpo; `p` e `y` son entonces los de donde está atada; `ata`: ya con los pies a mano desde la calle, dónde lo está. `subio`: la última escalera por la que ha subido, si sigue arriba. */
type Quien = { p: Punto; y?: number; v: Punto; creando: boolean; caido?: boolean; bici?: boolean; cuelga?: { p: Punto; y: number } | null; ata?: { p: Punto; y: number } | null; subio?: Escalera | null };

const PASO = 0.05, SALTO_MAX = 0.1; // un fotograma largo (pestaña dormida, móvil ahogado) cuenta como 0,1 s
const ANDANDO_MAX = 150; // m a pie del coche a donde pintabas, como mucho
const FUERA = 45;        // m a los que se va el prestado que no tiene coche al que volver
const BUSCA_S = 3;       // s que se busca como mucho el camino al coche
const AL_COCHE_S = 60;   // s que tarda como mucho en llegar a él
const TURNOS = 8;        // de búsqueda por fotograma: en los 4 s del aviso, unas 10.000 celdas a 30 por segundo
const FOCO = 30;     // m por delante a los que apunta el foco cuando viene
const ANTES = 3;     // m antes de entrar en una peatonal ya va despacio
const SITIO = 45;    // m que necesita el coche para llegar en marcha durante el aviso, y para irse sin esfumarse a la vista
const BLOQUEO = { bajan: 2.5, pasa: 12, aLaVista: 40 }; // s y m: detenido por otro coche, los policías se bajan ahí o, al final, se abre paso
const entre = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** La velocidad del coche a `d` metros de la ruta: afloja al acercarse a donde para y frena para quedarse en `parada`. */
function crucero(r: Ruta, d: number, parada: number | null): number {
 const { velocidad, peatonal, enCruce, radioCruce, frenada } = AJUSTES.coche;
 const v = Math.min(esLento(r, d) || esLento(r, d + ANTES) ? peatonal : velocidad, enCruce + (velocidad - enCruce) * entre(Math.abs(d - r.cruce) / radioCruce - 1, 0, 1));
 return parada === null ? v : Math.min(v, 0.3 + Math.sqrt(2 * frenada * Math.max(0, parada - d)));
}

/** ¿Es peatonal la calle a `d` metros? */
function esLento(r: Ruta, d: number): boolean {
 if (!r.lentos) return false;
 for (let i = 0; i < r.lentos.length; i++) { d -= lejos(r.puntos[i], r.puntos[i + 1]); if (d <= 0) return r.lentos[i]; }
 return r.lentos[r.lentos.length - 1];
}

export class Patrulla {
 private m: Mundo;
 private rutaDe: (p: Punto) => Ruta | null;
 private azar: () => number;
 private fase: FasePatrulla = 'calma';
 /** Segundos pintando que faltan para la próxima patrulla. */
 private espera: number;
 private cuenta = 0;
 private caza: Persecucion | null = null;
 /** Por dónde irán a pie los policías: se busca a ratos durante el aviso, y solo si desde el coche no se ve donde pintabas. */
 private aPie: { g: ReturnType<typeof buscarAndando>; hallado: Punto[] | null } | null = null;
 private jugador: Punto = [0, 0];
 private yJugador: number | undefined;
 private suelo: Punto = [0, 0];
 /** Donde han dicho que pintabas, si alguien ha llamado. */
 private llamada: { p: Punto; y?: number } | null = null;
 private deCalle = false;
 private vigilada: Vigilada | null = null;
 /** El calor que tiene contigo, de 0 a 4 (calor.ts): lo pone quien lo lleva. Al cogerte, uniformada o secreta, se queda en 0. */
 calor = 0;
 /** El que había al salir los que vienen o te persiguen: lo que suba al verte es para la siguiente. El secreta va siempre con 0. */
 private corren = 0;
 private libre: Agente | null = null;
 private bloqueado = 0;
 /** El policía que te ha echado otro jugador, desde que deja de perseguirte: cuánto lleva, cómo busca por dónde irse, si va al coche y si ya `anda`. */
 private seVa: { t: number; g: ReturnType<typeof buscarAndando> | null; alCoche: boolean; anda: boolean; coche: Punto | null } | null = null;
 private prestado = false;
 /** Dónde está el coche al que vuelve el prestado, si se ve. */
 casa: Punto | null = null;
 /** Se le ha pedido un policía a otro jugador: hasta que conteste no viene nadie más. */
 esperandoPrestado = false;
 /** Vienen en dos motos en vez de en coche, y cada cuánto (tanto por uno): 0, solo si vas en bici. */
 private enMotos = false;
 private enBici = false;
 conMotos = 0;
 private polis: number[] = [];
 /** De dónde sale el número de cada policía. */
 numero: () => number = () => crypto.getRandomValues(new Uint32Array(1))[0];
 /** Metros libres delante del coche; lo pone quien lleva el tráfico. */
 hueco: ((p: Punto, rumbo: number) => number) | null = null;
 private heli: Helicoptero | null = null;
 /** Buscando si quien está en alto tiene por dónde bajar que no sea una escalera: sin eso no sale el helicóptero. `t`: los segundos que lleva; `hay`: lo que ha salido. */
 private salida: { g: Generator<void, boolean> | null; t: number; hay: boolean | null } | null = null;
 /** Toca que salgan hacia ahí y aún se está mirando si en helicóptero: no se ha anunciado nada, pero ya vienen. `llamada`: los ha llamado alguien. */
 private porSalir: { p: Punto; y?: number; llamada: boolean } | null = null;
 /** El que persigue ha bajado del helicóptero: al acabar no tiene coche al que volver. */
 private deHeli = false;
 /** El coche: su ruta (ida o vuelta), por qué metro va, dónde para (null: se va), lo que aún espera en el extremo y si se va marcha atrás. */
 private coche: { r: Ruta; d: number; velocidad: number; parada: number | null; quieto: number; atras: boolean } | null = null;

 /** `rutaDe`: por dónde llega el coche hasta un punto; null si no puede. */
 constructor(m: Mundo, rutaDe: (p: Punto) => Ruta | null, azar: () => number = Math.random, primera: [number, number] = AJUSTES.primera) {
  this.m = m; this.rutaDe = rutaDe; this.azar = azar;
  this.espera = this.sorteo(primera);
 }

 get estado(): EstadoPatrulla {
  const c = this.coche, corren = this.fase === 'persecucion' && this.caza, fuera = this.enMotos && !!this.caza?.agentes.length;
  return {
   fase: this.fase, cuenta: this.cuenta,
   origen: c && [...c.r.puntos[0]] as Punto,
   coche: c && !fuera ? { ...pose(c.r, c.d), velocidad: c.velocidad } : null,
   motos: !this.enMotos ? null : fuera ? this.caza!.agentes.flatMap(a => (a.moto ? [{ p: a.moto.p, rumbo: a.moto.rumbo, velocidad: a.moto.montada ? Math.hypot(a.v[0], a.v[1]) : 0, sola: !a.moto.montada }] : [])) : c && this.enFila(c).map(x => ({ ...x, velocidad: c.velocidad, sola: false })),
   agentes: this.caza?.agentes ?? [],
   cerca: corren ? (corren.agentes.length ? corren.cerca(this.jugador) : this.heli && lejos(this.heli.p, this.jugador)) : null,
   perdido: corren ? Math.min(1, corren.sinVerte / corren.seRinden) : 0,
   detenido: this.fase === 'detenido' ? AJUSTES.detencion - this.cuenta : null,
   puestos: this.caza?.puestos ?? [],
   vigilada: this.vigilada && { ...this.vigilada },
   helicoptero: this.heli && { p: this.heli.p, y: this.heli.y, fase: this.heli.fase, te: !!this.caza?.alumbrado, corta: !!this.heli.corta, apunta: this.apunta },
   secreta: this.deCalle && !!this.caza,
   polis: this.polis,
   radio: this.conEl.vigilada,
   quedan: this.espera,
  };
 }

 /** Una lata le da al agente `k` mientras te persiguen a pie: lo deja aturdido. Devuelve si le ha hecho efecto. */
 aturdir(k: number, s: number): boolean {
  if (this.fase !== 'persecucion' || !this.caza?.agentes[k] || this.caza.agentes[k].aturdido) return false;
  this.caza.aturdir(k, s);
  return true;
 }

 /** Lo mismo, por su número: la lata de otro jugador. */
 aturdirA(poli: number, s: number): boolean {
  const k = this.caza?.agentes.findIndex(a => a.poli === poli) ?? -1;
  return k >= 0 && this.aturdir(k, s);
 }

 /** No viene nadie, ni te persigue, ni se está yendo. */
 get libreDelTodo(): boolean { return this.fase === 'calma' && !this.caza && !this.coche && !this.heli && !this.porSalir; }

 /** Otro jugador se lleva al policía `poli`. `latas`: a quiénes les va a dar una. null: no se le da, porque es el último, porque no está para correr o porque le va una lata. */
 ceder(poli: number, latas: readonly (number | null)[] = []): Agente | null {
  if (latas.includes(poli)) return null;
  const a = this.fase === 'persecucion' && !this.deCalle && this.caza!.agentes.length > 1 ? this.caza!.agentes.find(x => x.poli === poli) : undefined;
  return a && !a.aturdido && !a.tirado && a.trepa === undefined && !a.moto && !a.sube && !sobreLaCalle(this.m, a.p, a.y) ? this.caza!.quitar(poli) : null;
 }

 /** El policía `poli` deja a otro jugador y va a por ti, que estás en `p` con los pies a la altura `y`, desde `j`. `casa`: el coche del otro. Devuelve si se le recibe. */
 prestar(j: Jugador, poli: number, p: Punto, casa: Punto | null = null, y?: number): boolean {
  if (!this.libreDelTodo) return false;
  this.jugador = p; this.yJugador = y;
  this.soloUno(j, poli, this.calor);
  this.prestado = true;
  this.llamada = null;
  this.casa = casa;
  return true;
 }

 /** La bici tumba al agente `k` mientras te persiguen. Devuelve si le ha hecho efecto. */
 tumbar(k: number, v: Punto): boolean { return this.fase === 'persecucion' && !!this.caza?.tumbar(k, v); }
 empujar(k: number, d: Punto): void { this.caza?.empujar(k, d); }
 yace(k: number, p: Punto, rumbo: number): void { this.caza?.yace(k, p, rumbo); }

 /** Dónde te han cogido: si cuelgas de una cuerda, en la acera o en el tejado. */
 get cogidoEn(): { p: Punto; y?: number } | null { return this.caza?.cogidoEn ?? null; }

 /** Viene o te persigue: ni se sube a la vista aérea ni se vuelve a pintar. */
 get alerta(): boolean { return this.fase === 'aviso' || this.fase === 'detenido' || this.fase === 'persecucion'; }

 /** Te persigue o te tiene la patrulla; el secreta no cuenta. */
 get tePersigue(): boolean { return (this.fase === 'persecucion' || this.fase === 'detenido') && !this.deCalle; }

 /** Te cogieron cerca de `p` hace poco: ahí no se pinta, y nadie más se mete. */
 vetado(p: Punto): boolean { return !!this.vigilada && lejos(this.vigilada.p, p) <= (this.vigilada.radio ?? AJUSTES.radioVigilada); }

 avanzar(dt: number, j: Quien): Suceso[] {
  const sucesos: Suceso[] = [];
  this.jugador = j.p; this.yJugador = j.y;
  this.enBici = !!j.bici;
  for (let queda = Math.min(dt, SALTO_MAX); queda > 1e-9; queda -= PASO) this.paso(Math.min(PASO, queda), j, sucesos);
  return sucesos;
 }

 /** Lo que quedaba de antes de recargar, o lo que pasa en otra pestaña. Con la patrulla encima no cambia nada. */
 retomar(x: { vigilada: Vigilada | null; espera: number | null }): void {
  if (this.alerta) return;
  this.vigilada = x.vigilada && { ...x.vigilada, p: [x.vigilada.p[0], x.vigilada.p[1]] };
  if (x.espera !== null) this.espera = x.espera;
 }

 /** Un transeúnte ha llamado: la patrulla sale ya hacia `p`, donde te vio, con los pies a la altura `y`. Devuelve si va a ir. */
 llamar(p: Punto, y?: number): boolean {
  if (this.fase !== 'calma' || this.porSalir || this.vetado(p)) return false;
  this.llamada = { p: [p[0], p[1]], y };
  return true;
 }

 /** Un transeúnte resulta ser policía y va a por ti, sin coche ni aviso. Devuelve si va. */
 secreta(j: Jugador, p: Punto, y?: number): boolean {
  if (!this.libreDelTodo || this.esperandoPrestado) return false;
  this.jugador = p; this.yJugador = y;
  this.soloUno(j, this.numero(), 0);
  return this.deCalle = true;
 }

 private soloUno(j: Jugador, poli: number, calor: number) {
  this.corren = calor;
  this.caza = new Persecucion(this.m, this.jugador, undefined, undefined, this.yJugador);
  this.polis = [poli];
  this.caza.desde(j, poli);
  this.caza.seRinden = efectos(calor).sinVerte;
  this.fase = 'persecucion';
 }

 /** El jugador ha muerto: lo dejan y vuelven al coche. */
 abandonar(): void {
  this.quitarHelicoptero();
  if (this.porSalir) { this.porSalir = null; this.calmar(); }
  if (this.fase === 'calma') return;
  const c = this.coche;
  // Si aún venían de camino, siguen de largo.
  if (this.fase === 'aviso') { this.caza = null; if (c) { c.parada = null; this.darLaVuelta(c); } }
  this.calmar();
 }

 /** Por dónde pasa el coche, cada 5 m. */
 get camino(): Punto[] {
  const c = this.coche;
  return c ? Array.from({ length: Math.ceil(c.r.largo / 5) }, (_, k) => enRuta(c.r, k * 5).p) : [];
 }

 /** El policía secreta que acaba de dejarlo, una vez, para que vuelva con los transeúntes. */
 soltar(): Agente | null { const a = this.libre; this.libre = null; return a; }

 /** Con qué calor van los que vienen o te persiguen; si no hay nadie, el que hay. */
 get nivel(): number { return this.fase === 'calma' ? this.calor : this.corren; }
 private get conEl() { return efectos(this.nivel); }

 private sorteo([min, max]: [number, number]): number { return min + (max - min) * this.azar(); }

 // ---------- el helicóptero ----------

 /** Te vas de la calle, o se quita la escena: ni helicóptero ni escalera cortada. Si venía o te perseguía con él, lo dejan. */
 sinHelicoptero(): void { if (this.porSalir || (this.heli && this.alerta)) this.abandonar(); else this.quitarHelicoptero(); }
 /** De golpe, sin que se le vea irse: te han cogido o has muerto. */
 private quitarHelicoptero(): void { this.heli = retirar(this.heli); this.salida = null; this.caza?.sinHelicoptero(); }
 /** Sigue alejándose aunque lo demás esté parado (la vista aérea). Devuelve si sigue yéndose. */
 alejarHelicoptero(dt: number): boolean {
  if (this.heli?.fase === 'se-va') this.heli = pasoHelicoptero(this.heli, this.jugador, 0, dt, false).h;
  return this.heli?.fase === 'se-va';
 }
 private despedirHelicoptero() {
  this.heli = this.heli && pasoHelicoptero(this.heli, this.jugador, 0, 0, false).h;
  this.salida = null;
  this.caza?.sinHelicoptero();
 }
 /** Adónde apunta el foco: a lo último que saben de ti; de camino, por delante de él. */
 private get apunta(): { p: Punto; y: number } | null {
  const h = this.heli;
  if (!h || h.fase === 'se-va' || !this.caza) return null;
  const { p, y = alturaSuelo(this.m, p) } = this.caza.sabido, d = lejos(h.p, p), k = d > FOCO ? FOCO / d : 1;
  if (k === 1) return { p, y };
  const q: Punto = [h.p[0] + (p[0] - h.p[0]) * k, h.p[1] + (p[1] - h.p[1]) * k];
  return { p: q, y: alturaPiso(this.m, q, Infinity) };
 }
 /** El tejado del que tiene que poder bajarse: el que pisa, o al que da su escalera. null: en la calle, o cayendo a ella. */
 private suTejado(j: Quien): { p: Punto; y: number } | null {
  if (j.y === undefined || !sobreLaCalle(this.m, j.p, j.y)) return null;
  const e = enEscalera(this.m, j.p, j.y), y = alturaPiso(this.m, j.p, j.y);
  return e ? { p: e.arriba, y: e.yArriba } : sobreLaCalle(this.m, j.p, y) ? { p: j.p, y } : null;
 }
 /** Otro trozo de la búsqueda de salida desde donde está. */
 private buscarSalida(dt: number, j: Quien) {
  const s = this.salida!;
  if (s.hay !== null) return;
  if (!s.g) {
   const en = this.suTejado(j);
   if (!en) { s.hay = false; return; }
   s.g = pasosArriba(this.m, en.p, en.y, true);
  }
  s.t += dt;
  for (let k = 0; k < TURNOS; k++) { const r = s.g.next(); if (r.done) { s.hay = r.value; return; } }
  if (s.t >= AJUSTES.helicoptero.busca) s.hay = false;
 }
 /** Toca que salgan. Con calor 4 y en un tejado, primero se mira si pueden venir en helicóptero, y hasta saberlo no se anuncia nada. */
 private queSalgan(q: NonNullable<Patrulla['porSalir']>, dt: number, j: Quien, sucesos: Suceso[]) {
  this.porSalir = q;
  if (this.calor === AJUSTES.calor.maximo) {
   const en = j.caido || j.y === undefined || enEscalera(this.m, j.p, j.y) ? null : this.suTejado(j);
   if (debeSalir(this.calor, !!en, !!en && haySalida(this.m, en.p, en.y))) this.salida = { g: null, t: 0, hay: null };
  }
  this.decidir(dt, j, sucesos);
 }
 /** Otro trozo de la búsqueda y, en cuanto se sabe, salen: en helicóptero o por la calle, con su aviso entero. */
 private decidir(dt: number, j: Quien, sucesos: Suceso[]) {
  if (this.salida) { this.buscarSalida(dt, j); if (this.salida.hay === null) return; }
  const { p, y, llamada } = this.porSalir!, en = this.salida?.hay && !j.caido ? this.suTejado(j) : null;
  this.porSalir = this.salida = null;
  if (!this.salir(p, y)) { if (!llamada) this.calmar(); return; }
  if (debeSalir(this.corren, !!en, true)) {
   this.heli = llamar(this.m, en!.p, en!.y, j.subio ?? null);
   this.bajada(en!, j);
   this.coche = this.aPie = null;
   this.enMotos = false;
   this.cuenta = this.heli.cuenta;
  }
  sucesos.push('aviso');
 }
 /** Dónde bajará el suyo, junto a la escalera que toca cortar. null: no hay escalera, o ningún sitio; entonces tampoco se corta. */
 private bajada(en: { p: Punto; y: number }, j: Quien): Punto | null {
  const corta = cualCorta(this.m, en.p, en.y, j.subio ?? null), p = corta && dondeBaja(this.m, corta, j.p);
  this.heli!.corta = p && corta;
  return p;
 }
 /** Viene. Si al llegar ya no estás en alto, o donde estás no tienes salida, se da la vuelta y vienen por la calle, con otro aviso entero. */
 private llegar(dt: number, j: Quien, sucesos: Suceso[]) {
  const en = this.suTejado(j), caza = this.caza!;
  if (en && this.heli!.cuenta <= AJUSTES.helicoptero.busca) { this.salida ??= { g: null, t: 0, hay: null }; this.buscarSalida(dt, j); }
  if (!en || this.salida?.hay === false || (this.heli!.cuenta <= dt && !this.salida?.hay)) {
   this.despedirHelicoptero();
   if (this.salir(j.p, j.y, true)) sucesos.push('aviso'); else this.calmar();
   return;
  }
  // Vuela a donde bajará el suyo, para que la cuerda caiga a plomo.
  const p = this.bajada(en, j), r = pasoHelicoptero(this.heli!, p ?? en.p, en.y, dt, true), h = this.heli = r.h!;
  this.cuenta = h.cuenta;
  caza.foco = { p: h.p, y: h.y };
  caza.mirar(j.p, dt, caza.alumbrar(dt, j.p, j.y, j.cuelga), j.y);
  if (h.fase !== 'encima') return;
  caza.descolgar(p && { e: h.corta!, p, de: h.y, poli: this.polis[0] });
  this.salida = null;
  this.deHeli = true;
  this.fase = 'persecucion';
  sucesos.push('bajan');
 }
 /** Encima: va hacia ti mientras alguno te vea. Si no, o mientras baja el suyo por la cuerda, se queda donde está, alumbrando el último sitio: doblar una esquina sirve. */
 private sobrevolar(dt: number) {
  const caza = this.caza!, { p, y } = caza.sabido, espera = caza.sinVerte > 0 || caza.agentes.some(a => a.cabo !== undefined);
  const h = this.heli = pasoHelicoptero(this.heli!, espera ? this.heli!.p : p, y ?? 0, dt, true).h!;
  caza.foco = { p: h.p, y: h.y };
 }

 private paso(dt: number, j: Quien, sucesos: Suceso[]) {
  const c = this.coche;
  this.alejarHelicoptero(dt);
  if (this.vigilada && (this.vigilada.cuenta -= dt) <= 1e-9) this.vigilada = null;
  if (this.fase === 'persecucion') {
   if (this.heli?.fase === 'encima') this.sobrevolar(dt);
   const r = this.caza!.avanzar(dt, j.p, j.v, j.y, j.cuelga, j.ata);
   if (r === 'atrapado' && j.caido) { this.caza!.puestos = null; return; }
   if (r === 'atrapado') { this.quitarHelicoptero(); this.fase = 'detenido'; this.cuenta = AJUSTES.detencion; const en = this.caza!.cogidoEn?.p ?? j.p; this.suelo = [en[0], en[1]]; sucesos.push('atrapado'); }
   else if (r) { this.despedirHelicoptero(); this.calmar(); sucesos.push('escapas'); }
   return;
  }
  if (this.fase === 'detenido') {
   this.cuenta = Math.max(0, this.cuenta - dt);
   this.caza!.reducir(dt, this.suelo);
   if (this.cuenta <= 0) {
    this.vigilada = { p: this.suelo, cuenta: AJUSTES.vigilada, radio: this.conEl.vigilada };
    this.calor = 0; // te coja quien te coja, también el secreta
    this.calmar();
    sucesos.push('pillado');
   }
   return;
  }
  if (this.fase === 'aviso') {
   if (this.heli?.fase === 'viene') { this.llegar(dt, j, sucesos); return; }
   this.cuenta = Math.max(0, this.cuenta - dt);
   this.mover(c!, dt);
   this.buscarCamino(TURNOS);
   const desde = enRuta(c!.r, c!.d).p;
   this.caza!.mirar(j.p, dt, this.veDesde(desde, j.p, j.y) || (!!j.cuelga && this.veDesde(desde, j.cuelga.p, j.cuelga.y)), j.y);
   // Detrás de otro coche y ya cerca: se bajan ahí mismo.
   const aqui = enRuta(c!.r, c!.d).p;
   if (this.bloqueado > BLOQUEO.bajan && libre(this.m, aqui) && lejos(aqui, j.p) < BLOQUEO.aLaVista) c!.parada = c!.d;
   if (c!.d >= c!.parada!) {
    c!.velocidad = this.cuenta = 0;
    this.caza!.bajar(pose(c!.r, c!.d), this.buscarCamino(Infinity), this.enMotos ? this.enFila(c!) : null, this.polis);
    this.fase = 'persecucion';
    sucesos.push('bajan');
   }
   return;
  }
  // Te hayan pillado o no, los policías vuelven al coche, el coche se va y hasta entonces no viene otro.
  if (this.prestado || this.deHeli) { this.despedir(dt, j.p); return; }
  if (this.deCalle) {
   // El secreta sale de donde se haya colado, y se le pasa el golpe, antes de volver a ser uno más.
   const a = this.caza?.agentes[0] ?? null;
   if (a && (a.aturdido || a.trepa !== undefined || this.caza!.enAlto || recintoEn(this.m, a.p) !== null) && !this.caza!.volver(dt)) return;
   this.libre = this.caza?.agentes[0] ?? a; this.caza = null; this.deCalle = false; this.polis = [];
  }
  if (this.caza) { if (this.caza.volver(dt)) { this.caza = null; if (c) { c.parada = null; this.darLaVuelta(c); } } }
  else if (c) { this.mover(c, dt); if (c.atras ? c.d <= 0 : c.d >= c.r.largo) { this.coche = null; this.enMotos = false; this.polis = []; } }
  if (c || this.heli || this.esperandoPrestado) return;
  if (this.porSalir) { this.decidir(dt, j, sucesos); return; }
  if (this.llamada) { const { p, y } = this.llamada; this.llamada = null; this.queSalgan({ p, y, llamada: true }, dt, j, sucesos); return; }
  if (!j.creando) return;
  this.espera -= dt;
  if (this.espera <= 0) this.queSalgan({ p: [j.p[0], j.p[1]], y: j.y, llamada: false }, dt, j, sucesos);
 }

 /** El prestado, o el que bajó del helicóptero, te ha dejado: busca por dónde irse, se va y se quita. */
 private despedir(dt: number, jugador: Punto) {
  const caza = this.caza!, suCasa = this.prestado ? this.casa : null, q = this.seVa ??= { t: 0, g: null, alCoche: !!suCasa, anda: false, coche: null }, a = caza.agentes[0];
  const acaba = () => { this.caza = this.seVa = null; this.prestado = this.deHeli = false; this.polis = []; };
  if (!a) { acaba(); return; }
  // El coche se ha ido sin él: a otra parte, con su tiempo entero.
  if (q.anda && q.alCoche && (!suCasa || lejos(suCasa, q.coche!) > CELDA)) Object.assign(q, { t: 0, g: null, alCoche: false, anda: false });
  if (!q.anda) {
   if (!caza.parar(dt)) return;
   q.t += dt;
   const de = a.p, casa = suCasa, trepa = recintoEn(this.m, de) !== null, pasa = (p: Punto) => libre(this.m, p, !trepa);
   if (q.alCoche && (!casa || q.t > BUSCA_S)) { q.alCoche = false; q.g = null; }
   q.g ??= q.alCoche ? buscarAndando(this.m, de, AJUSTES.cebo.casa, p => lejos(p, casa!) < CELDA, p => Math.max(0, lejos(p, casa!) - CELDA), pasa)
    : buscarAndando(this.m, de, 3 * FUERA, p => lejos(p, jugador) >= FUERA, p => Math.max(0, FUERA - lejos(p, jugador)), pasa);
   for (let k = 0; k < TURNOS; k++) {
    const r = q.g.next();
    if (!r.done) continue;
    if (!r.value && q.alCoche) { q.alCoche = false; q.g = null; return; }
    caza.irse(r.value?.camino.filter(p => libre(this.m, p)) ?? []);
    q.anda = true;
    q.coche = casa;
    return;
   }
   if (q.t >= AJUSTES.cebo.seVa) acaba();
   return;
  }
  q.t += dt;
  if (caza.volver(dt) || q.t >= (q.alCoche ? AL_COCHE_S : AJUSTES.cebo.seVa) || (!q.alCoche && !ve(this.m, jugador, a.p, this.yJugador, a.y))) acaba();
 }

 /** Avanza la búsqueda `turnos` turnos y devuelve lo hallado, del coche a donde pintabas (vacío si aún no hay nada, o no hace falta). */
 private buscarCamino(turnos: number): Punto[] {
  const x = this.aPie;
  if (!x) return [];
  for (let k = 0; k < turnos && !x.hallado; k++) { const r = x.g.next(); if (r.done) x.hallado = r.value?.camino.reverse().filter(q => libre(this.m, q)) ?? []; } // sin los puntos de encima de una reja
  return x.hallado ?? [];
 }

 /** Las dos motos, una detrás de otra. */
 private enFila(c: { r: Ruta; d: number }): { p: Punto; rumbo: number }[] {
  const a = pose(c.r, c.d), d = c.d - AJUSTES.moto.fila;
  if (d >= 0) return [a, pose(c.r, d)];
  const { p, rumbo } = enRuta(c.r, 0);
  return [a, { p: [p[0] + Math.sin(rumbo) * d, p[1] + Math.cos(rumbo) * d], rumbo }];
 }

 /** Una moto no se va marcha atrás: da la vuelta. */
 private darLaVuelta(c: NonNullable<Patrulla['coche']>) {
  if (!this.enMotos || !c.atras) return;
  c.r = alReves(c.r); c.d = c.r.largo - c.d; c.atras = false; c.velocidad = 0;
 }

 private calmar() {
  this.fase = 'calma';
  this.cuenta = 0;
  this.espera = this.sorteo(AJUSTES.siguientes) * efectos(this.calor).espera;
 }

 private mover(c: NonNullable<Patrulla['coche']>, dt: number) {
  if (c.quieto > 0) { c.quieto -= dt; return; }
  const { frenada, peatonal } = AJUSTES.coche, vuelve = c.parada === null && c.atras;
  // Marcha atrás la velocidad es negativa; antes frena lo que traiga.
  c.velocidad = vuelve ? Math.max(-peatonal, c.velocidad - frenada * dt) : Math.min(crucero(c.r, c.d, c.parada), c.velocidad + frenada * dt);
  if (this.hueco) {
   const { p, rumbo } = pose(c.r, c.d), h = this.hueco(p, vuelve ? rumbo + Math.PI : rumbo);
   this.bloqueado = h < 1 && c.d < (c.parada ?? Infinity) - 0.5 ? this.bloqueado + dt : 0;
   if (this.bloqueado < BLOQUEO.pasa) { const v = Math.sqrt(2 * frenada * Math.max(0, h - 0.3)); c.velocidad = vuelve ? Math.max(c.velocidad, -v) : Math.min(c.velocidad, v); }
  }
  c.d = Math.min(c.parada ?? c.r.largo, c.d + c.velocidad * dt);
 }

 /** ¿Ve el coche, parado en `coche`, a quien está en p con los pies a la altura `y`? */
 private veDesde(coche: Punto, p: Punto, y?: number): boolean { return ve(this.m, coche, p, y === undefined ? y : alturaSuelo(this.m, coche), y, this.conEl.vista); }

 /** Sale de modo que, al acabar la cuenta, esté parado cerca de `p`, donde los pies están a la altura `y`. Si la ruta se queda corta, espera en el extremo. false si no puede llegar. `otra`: la misma salida, que ya no viene en helicóptero. */
 private salir(p: Punto, y?: number, otra = false): boolean {
  // A quien está en un tejado se llega por el pie de su escalera.
  const esc = y !== undefined && sobreLaCalle(this.m, p, y) ? escalerasA(this.m, p, y)[0] : undefined, sitio = esc?.pie ?? p, ySitio = esc?.yPie ?? y;
  const ruta = this.rutaDe(sitio);
  if (!ruta) return false;
  // Por un lado u otro al azar, si los dos dan para llegar en marcha; si no, por el más largo.
  const antes = ruta.cruce, despues = ruta.largo - ruta.cruce;
  const r = { ...((Math.min(antes, despues) >= SITIO ? this.azar() < 0.5 : antes >= despues) ? ruta : alReves(ruta)) };
  // Sin echarse encima: para un poco antes, mientras se siga viendo el sitio y se pueda pisar.
  for (let d = r.cruce - 0.5; lejos(enRuta(r, r.cruce).p, sitio) < AJUSTES.coche.para && d >= 0 && libre(this.m, enRuta(r, d).p) && this.veDesde(enRuta(r, d).p, sitio, ySitio); d -= 0.5) r.cruce = d;
  const parada = r.cruce;
  this.enMotos = this.enBici || (this.conMotos > 0 && this.azar() < this.conMotos);
  this.polis = [this.numero(), this.numero()];
  this.fase = 'aviso';
  if (!otra) this.corren = this.calor;
  this.cuenta = AJUSTES.aviso;
  this.bloqueado = 0;
  this.caza = new Persecucion(this.m, p, undefined, undefined, y);
  this.caza.seRinden = this.conEl.sinVerte;
  // Entre la calle y un recinto se va trepando; si no hace falta, se rodean las rejas.
  const para = enRuta(r, parada).p, trepan = recintoEn(this.m, sitio) !== recintoEn(this.m, para);
  const aLaVista = this.veDesde(para, sitio, ySitio);
  this.aPie = aLaVista && (!esc || this.veDesde(para, p, y)) ? null : { g: buscarAndando(this.m, sitio, ANDANDO_MAX, q => lejos(q, para) < CELDA, q => Math.max(0, lejos(q, para) - CELDA), q => libre(this.m, q, !trepan)), hallado: aLaVista ? [sitio] : null };
  let d = parada, queda = this.cuenta;
  while (queda > 0 && d > 0) { d = Math.max(0, d - crucero(r, d, parada) * PASO); queda -= PASO; }
  this.coche = { r, d, velocidad: crucero(r, d, parada), parada, quieto: Math.max(0, queda), atras: r.largo - parada < Math.min(SITIO, parada) };
  return true;
 }
}
