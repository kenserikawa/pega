// Los coches que circulan alrededor del jugador: su carril, los semáforos y los demás coches. Por él no frenan. Cuentas puras, sin escena.
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { distanciaASegmento } from '../../datos/lib/plano.ts';
import { AJUSTES } from './ajustes.ts';
import { estadoLuces } from './luces.ts';
import { alturaSuelo, cabeCamara, type Mundo } from './mundo.ts';
import { seVe } from './persecucion.ts';
import { crearRed, type Lado } from './red.ts';

/** Un tramo en un sentido. `a` y `b` ya van por su carril; `barreras`, a cuántos metros de `a` cruza un paso de cebra o hay un semáforo. */
export type Carril = { a: Punto; b: Punto; u: Punto; largo: number; velocidad: number; barreras: number[]; sigue: Carril[]; fuera: boolean; lado: Lado };
export type Carriles = Carril[];
export type CocheTrafico = { id: number; p: Punto; rumbo: number; velocidad: number; modelo: number };
/** Lo que hay alrededor: el jugador (y, si está en alto, la altura `y` de sus pies: desde ahí ve más calles), la hora de los semáforos, el coche patrulla y, si lo acaban de atropellar, dónde está tirado. */
export type Entorno = { p: Punto; y?: number; segundos: number; patrulla?: { p: Punto; rumbo: number; velocidad: number } | null; caido?: Punto | null };

export const MODELOS = 4;
/** Del centro al morro. */
export const MEDIO_LARGO = 2.15;
const MEDIO_ANCHO = 0.95, EJE = 1.35;
const PASO = 0.05, SALTO_MAX = 0.1;
const LINEA = 1.3 + 0.8 + MEDIO_LARGO; // del centro del coche al del paso de cebra al parar: media cebra, un margen y el morro
const POSTE_A_LINEA = 2;               // un semáforo sin cebra: se para a su altura
const HUECO = 2 * MEDIO_LARGO + 1.2;   // de centro a centro, parados en cola
const CRUZA = 1.95;                    // a menos de esto de mi camino, estorba
const PREVER = [0, 0.7, 1.4, 2.1];     // s: dónde estarán los demás
const A_MANO = 10;                     // m: los carriles por los que te puede pasar un coche al lado
const REPASO = 20;                     // pasos (1 s) entre dos miradas a si un coche que se aleja sigue a la vista
const TORCER = 3.5;                    // m antes y después de un cruce en los que se toma la curva
const RAMPA = 3;                       // m/s² con los que se afloja antes de una curva
const MANSO = 1.8;                     // m/s: 6 km/h, un empujón
const CORRO = 8;                        // s: lo mismo entre tres o más
const BLOQUEO = 4;                     // s: dos que se ceden el paso el uno al otro

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const giroEntre = (u: Punto, v: Punto) => Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));

/** Los carriles de las calles con tráfico por los que cabe un coche. Se quitan los que acaban dentro del barrio sin salida. */
export function crearCarriles(zona: Zona, m: Mundo): Carriles {
 const g = pasosCarriles(zona, m);
 for (;;) { const r = g.next(); if (r.done) return r.value; }
}

/** Lo mismo cediendo el turno cada pocas calles, para no atascar el fotograma. */
export function* pasosCarriles(zona: Zona, m: Mundo): Generator<void, Carriles> {
 const { estrecha, ancha, anchoAncha } = AJUSTES.trafico;
 const [xs, zs] = [0, 1].map(k => zona.limite.map(p => p[k])), dentro = 5;
 const caja = [Math.min(...xs) + dentro, Math.max(...xs) - dentro, Math.min(...zs) + dentro, Math.max(...zs) - dentro];
 const clave = (p: Punto) => `${p[0]},${p[1]}`, salen = new Map<string, Carril[]>(), entra = new Map<Carril, string>(), viene = new Map<Carril, string>();
 let todos: Carril[] = [];
 const poner = (lado: Lado, a: Punto, b: Punto) => {
  const l = lado.largo, u: Punto = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  // Por la derecha: en las de doble sentido, en medio de su mitad.
  const d = lado.unico ? 0 : lado.ancho / 4, al = (p: Punto): Punto => [p[0] - u[1] * d, p[1] + u[0] * d];
  const c: Carril = { a: al(a), b: al(b), u, largo: l, velocidad: lado.ancho >= anchoAncha ? ancha : estrecha, barreras: [], sigue: [], fuera: b[0] < caja[0] || b[0] > caja[1] || b[1] < caja[2] || b[1] > caja[3], lado };
  for (let k = 0, n = Math.ceil(l); k <= n; k++) if (!cabeCamara(m, [c.a[0] + u[0] * l * k / n, c.a[1] + u[1] * l * k / n], -Infinity, MEDIO_ANCHO)) return;
  todos.push(c);
  viene.set(c, clave(a)); entra.set(c, clave(b));
  const s = salen.get(clave(a));
  if (s) s.push(c); else salen.set(clave(a), [c]);
 };
 const { lados } = crearRed(zona, m);
 yield;
 let vistos = 0;
 for (const lado of lados) {
  if (lado.peatonal) continue;
  if (++vistos % 8 === 0) yield;
  poner(lado, lado.a, lado.b);
  if (!lado.unico) poner(lado, lado.b, lado.a);
 }
 for (const c of todos) c.sigue = (salen.get(entra.get(c)!) ?? []).filter(o => o.lado !== c.lado && giroEntre(c.u, o.u) < 2.4);
 // Sin salida: ni se entra ni se aparece en ellos.
 for (;;) {
  const vivos = new Set(todos.filter(c => c.fuera || c.sigue.length));
  if (vivos.size === todos.length) break;
  todos = [...vivos];
  for (const c of todos) c.sigue = c.sigue.filter(o => vivos.has(o));
 }
 yield;
 ponerBarreras(zona, todos);
 return todos;
}

function ponerBarreras(zona: Zona, carriles: Carriles) {
 const porId = new Map(zona.pegables.map(p => [p.id, p]));
 for (const s of zona.pegables) {
  const nodo = /^semaforo:osm(\d+)-p1$/.exec(s.id)?.[1], otro = nodo && porId.get(`semaforo:osm${nodo}-p2`);
  if (!otro) continue;
  // El paso de cebra va de un poste al otro (y un metro más, por los carriles pegados a la acera).
  const L = lejos(s.p, otro.p) || 1, w: Punto = [(otro.p[0] - s.p[0]) / L, (otro.p[1] - s.p[1]) / L];
  for (const c of carriles) {
   const det = c.u[0] * w[1] - c.u[1] * w[0];
   if (Math.abs(det) < 0.4) continue;
   const dx = s.p[0] - c.a[0], dz = s.p[1] - c.a[1], t = (dx * w[1] - dz * w[0]) / det, k = (dx * c.u[1] - dz * c.u[0]) / det;
   if (t >= -0.01 && t < c.largo && k > -1 && k < L + 1) c.barreras.push(t);
  }
 }
 for (const s of zona.pegables) {
  if (s.tipo !== 'semaforo' || s.coches === null) continue;
  const mira: Punto = [Math.sin(s.coches), Math.cos(s.coches)];
  for (const c of carriles) {
   if (c.u[0] * mira[0] + c.u[1] * mira[1] > -0.8) continue;
   const dx = s.p[0] - c.a[0], dz = s.p[1] - c.a[1], t = dx * c.u[0] + dz * c.u[1], lado = Math.abs(dx * c.u[1] - dz * c.u[0]);
   if (t < 0 || t >= c.largo || lado > c.lado.ancho / 2 + 3 || c.barreras.some(b => Math.abs(b - t) < 12)) continue;
   c.barreras.push(t + POSTE_A_LINEA);
  }
 }
 for (const c of carriles) c.barreras.sort((a, b) => a - b);
}

type Estorbo = { id: number; hueco: number; mutuo: boolean; cruza: boolean };

/** Un coche con el camino que ya tiene decidido: `s` es por qué metro va y `acum`, los metros hasta cada punto. */
type Interno = CocheTrafico & {
 puntos: Punto[]; acum: number[]; s: number; carril: Carril;
 barreras: number[]; curvas: { s: number; v: number }[]; limites: { s: number; v: number }[];
 /** Quién le estorba (id; -1, la patrulla), cuánto lleva cediendo el paso y cuánto parado sin que sea por un semáforo. */
 estorba: number | null; cede: number; parado: number;
 /** Ha atropellado al jugador: frena y espera estos segundos desde que se levante. */
 golpe: number | null;
 /** Después arranca despacio mientras lo tenga delante: lo aparta, pero no lo vuelve a tirar. */
 manso: boolean;
 /** A quién ya no espera, tras un rato bloqueados. */
 pasa: number | null;
};

export class Trafico {
 private m: Mundo;
 private carriles: Carriles;
 private azar: () => number;
 private lista: Interno[] = [];
 private siguiente = 0;
 private espera = 0;

 constructor(m: Mundo, carriles: Carriles, azar: () => number = Math.random) { this.m = m; this.carriles = carriles; this.azar = azar;
  this.cebras = carriles.flatMap(c => c.barreras.map((b): Punto => [c.a[0] + c.u[0] * b, c.a[1] + c.u[1] * b]));
 }

 /** Donde no puede nacer ningún coche. */
 private cebras: Punto[];
 private pasos = 0;
 private sobran = new Set<number>();
 private vienen: Map<Carril, Carril[]> | null = null;
 private llegan: { p: Punto; carriles: Map<Carril, number> } | null = null;

 get coches(): readonly CocheTrafico[] { return this.lista; }

 avanzar(dt: number, e: Entorno): void {
  for (let queda = Math.min(dt, SALTO_MAX); queda > 1e-9; queda -= PASO) this.paso(Math.min(PASO, queda), e);
 }

 /** Ese coche acaba de atropellar al jugador: solo ahora frena. */
 golpeado(id: number): void { const c = this.lista.find(x => x.id === id); if (c) { c.golpe = 2; c.manso = true; } }

 /** ¿Ve el jugador lo que hay en `q`, en la calle? */
 private aLaVista(e: { p: Punto; y?: number }, q: Punto, max = AJUSTES.trafico.lejos): boolean { return seVe(this.m, e.p, q, max, e.y, e.y === undefined ? e.y : alturaSuelo(this.m, q)); }

 /** Quita los que no se ven desde `p`, con los pies a la altura `y`, a menos de 8 m de esos puntos (para dejar paso a la patrulla). */
 despejar(p: Punto, puntos: Punto[], y?: number): void {
  this.lista = this.lista.filter(c => this.aLaVista({ p, y }, c.p) || !puntos.some(q => lejos(q, c.p) < 8));
 }

 vaciar(): void { this.lista = []; }

 /** Cuántos metros libres tiene por delante un coche en `p` que mira a `rumbo`, hasta 25. */
 hueco(p: Punto, rumbo: number, caido: Punto | null): number {
  const s = Math.sin(rumbo), c = Math.cos(rumbo);
  let r = 25;
  const mirar = (q: Punto, suyo: number) => {
   const dx = q[0] - p[0], dz = q[1] - p[1], f = s * dx + c * dz;
   if (f > 0 && f < 25 + suyo && Math.abs(c * dx - s * dz) < CRUZA) r = Math.min(r, f - suyo);
  };
  for (const o of this.lista) mirar(o.p, HUECO);
  if (caido) mirar(caido, MEDIO_LARGO + 1);
  return Math.max(0, r);
 }

 /** Pone un coche en ese carril, a `t` metros de su principio. */
 poner(carril: Carril, t: number, velocidad = carril.velocidad): CocheTrafico {
  const c: Interno = {
   id: this.siguiente++, p: carril.a, rumbo: 0, velocidad, modelo: Math.min(MODELOS - 1, Math.floor(this.azar() * MODELOS)),
   puntos: [carril.a, carril.b], acum: [0, carril.largo], s: t, carril, barreras: [...carril.barreras], curvas: [], limites: [{ s: -Infinity, v: carril.velocidad }],
   estorba: null, cede: 0, parado: 0, golpe: null, manso: false, pasa: null,
  };
  this.colocar(c);
  this.lista.push(c);
  return c;
 }

 private paso(dt: number, e: Entorno) {
  // El permiso para pasar dura hasta que el otro queda lejos.
  for (const c of this.lista) if (c.pasa !== null) { const o = this.lista.find(x => x.id === c.pasa); if (!o || lejos(o.p, c.p) > 9) c.pasa = null; }
  for (const c of this.lista) this.alargar(c, e.p);
  for (const c of this.lista) this.conducir(c, e, dt);
  for (const c of this.lista) { c.s += c.velocidad * dt; this.colocar(c); }
  const turno = this.pasos++ % REPASO;
  this.lista = this.lista.filter(c => {
   const d = lejos(c.p, e.p);
   // El que ya se aleja y no se ve deja su sitio a otro que venga.
   if (d > AJUSTES.trafico.seVa && c.id % REPASO === turno && Math.sin(c.rumbo) * (c.p[0] - e.p[0]) + Math.cos(c.rumbo) * (c.p[1] - e.p[1]) > 0 && !this.aLaVista(e, c.p)) return false;
   if (this.sobran.has(c.id) || d > AJUSTES.trafico.lejos || c.s >= c.acum[c.acum.length - 1] - 0.1) return false;
   return c.parado < 12 || this.aLaVista(e, c.p);
  });
  this.sobran.clear();
  if ((this.espera -= dt) <= 0) { this.espera = 0.3; if (this.lista.length < AJUSTES.trafico.coches && this.carriles.length) this.aparecer(e); }
 }

 /** Uno nuevo donde no se le vea y, a ser posible, de camino hacia el jugador. */
 /** Los carriles que pasan cerca de `p` y los que llevan a ellos, con los metros que faltan para llegar. */
 private queLlegan(p: Punto): Map<Carril, number> {
  if (this.llegan && lejos(this.llegan.p, p) < 8) return this.llegan.carriles;
  if (!this.vienen) { this.vienen = new Map(); for (const c of this.carriles) for (const o of c.sigue) { const v = this.vienen.get(o); if (v) v.push(c); else this.vienen.set(o, [c]); } }
  const r = new Map<Carril, number>(), cola: Carril[] = [];
  for (const c of this.carriles) if (distanciaASegmento(p, c.a, c.b) < A_MANO) { r.set(c, 0); cola.push(c); }
  // Hacia atrás, calle a calle: los tramos son cortos y con la primera vez que se llega basta.
  for (const c of cola) for (const o of this.vienen.get(c) ?? []) { const m = r.get(c)! + c.largo; if (!r.has(o) && m < AJUSTES.trafico.aparece[1]) { r.set(o, m); cola.push(o); } }
  this.llegan = { p: [p[0], p[1]], carriles: r };
  return r;
 }

 private aparecer(e: Entorno) {
  const { p } = e;
  const { aparece: [min, max], cerca: aqui, niebla } = AJUSTES.trafico;
  const cerca = this.carriles.filter(c => lejos(c.a, p) < max + c.largo && c.u[0] * (p[0] - c.a[0]) + c.u[1] * (p[1] - c.a[1]) > 0);
  if (!cerca.length) return;
  // Primero cerca, tras una esquina y por donde acabe pasando a tu lado; en una calle recta no se puede sin que se vea, y sale más lejos.
  const buenos = this.azar() < AJUSTES.trafico.haciaTi ? [...this.queLlegan(p).keys()] : [];
  for (let k = 0; k < 40; k++) {
   const de = k < 30 && buenos.length ? buenos : cerca, c = de[Math.floor(this.azar() * de.length)], t = this.azar() * c.largo;
   const q: Punto = [c.a[0] + c.u[0] * t, c.a[1] + c.u[1] * t], d = lejos(p, q);
   if (d < min || d > (k < 20 ? aqui : max) || (de === cerca && (p[0] - q[0]) * c.u[0] + (p[1] - q[1]) * c.u[1] < 0)) continue;
   if (c.barreras.some(b => b > t && b - t < LINEA + c.velocidad ** 2 / (2 * AJUSTES.trafico.frena)) || this.lista.some(x => lejos(x.p, q) < 18) || this.cebras.some(x => lejos(x, q) < 5) || this.aLaVista(e, q, niebla)) continue;
   const nuevo = this.poner(c, t) as Interno;
   this.alargar(nuevo, p);
   // La cebra puede estar en el tramo siguiente: que tenga sitio para frenar.
   const para = LINEA + c.velocidad ** 2 / (2 * AJUSTES.trafico.frena);
   if (nuevo.barreras.some(b => b - nuevo.s < para)) { this.lista.pop(); continue; }
   return;
  }
 }

 /** Decide por dónde sigue, para que siempre tenga camino por delante, y olvida lo que ya ha dejado atrás. */
 private alargar(c: Interno, p: Punto) {
  while (c.acum[c.acum.length - 1] - c.s < 70 && c.carril.sigue.length) {
   const de = c.carril, a = this.elegir(de, p), giro = giroEntre(de.u, a.u);
   const corta = Math.min(TORCER, de.largo / 2), entra = Math.min(TORCER, a.largo / 2);
   const fin = c.puntos.length - 1, base = c.acum[fin] - (giro > 0.05 ? corta : 0);
   if (giro > 0.05) {
    // La curva: del carril de antes al nuevo, tirando hacia donde se cortan.
    const p0: Punto = [de.b[0] - de.u[0] * corta, de.b[1] - de.u[1] * corta], p2: Punto = [a.a[0] + a.u[0] * entra, a.a[1] + a.u[1] * entra];
    const det = de.u[0] * a.u[1] - de.u[1] * a.u[0], t = Math.abs(det) > 0.2 ? ((p2[0] - p0[0]) * a.u[1] - (p2[1] - p0[1]) * a.u[0]) / det : 0;
    const p1: Punto = t > 0 ? [p0[0] + de.u[0] * t, p0[1] + de.u[1] * t] : [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2];
    c.puntos[fin] = p0; c.acum[fin] = base;
    for (let k = 1; k <= 6; k++) { const x = k / 6, y = 1 - x; this.punto(c, [y * y * p0[0] + 2 * x * y * p1[0] + x * x * p2[0], y * y * p0[1] + 2 * x * y * p1[1] + x * x * p2[1]]); }
    if (giro > 0.35) c.curvas.push({ s: base, v: giro > 0.9 ? 4.5 : 7 });
   }
   const empieza = c.acum[c.acum.length - 1] - (giro > 0.05 ? entra : 0);
   c.barreras.push(...a.barreras.map(b => empieza + b));
   c.limites.push({ s: empieza, v: a.velocidad });
   this.punto(c, a.b);
   c.carril = a;
  }
  while (c.acum.length > 3 && c.acum[1] < c.s - 10) { c.acum.shift(); c.puntos.shift(); }
  while (c.limites.length > 1 && c.limites[1].s <= c.s) c.limites.shift();
  while (c.curvas.length && c.curvas[0].s < c.s - 2 * TORCER) c.curvas.shift();
  while (c.barreras.length && c.barreras[0] < c.s) c.barreras.shift();
 }

 private punto(c: Interno, p: Punto) {
  const n = c.puntos.length - 1, l = lejos(c.puntos[n], p);
  if (l < 1e-6) return;
  c.puntos.push(p); c.acum.push(c.acum[n] + l);
 }

 private elegir(de: Carril, p: Punto): Carril {
  const { sigue } = de;
  if (sigue.length === 1) return sigue[0];
  if (this.azar() < AJUSTES.trafico.haciaTi) {
   const r = this.queLlegan(p), llevan = sigue.filter(c => r.has(c));
   if (llevan.length) return llevan.reduce((x, y) => (r.get(y)! < r.get(x)! ? y : x));
  }
  if (this.azar() < AJUSTES.trafico.haciaTi) return sigue.reduce((x, y) => (lejos(y.b, p) < lejos(x.b, p) ? y : x));
  return sigue[Math.min(sigue.length - 1, Math.floor(this.azar() * sigue.length))];
 }

 private en(c: Interno, s: number): Punto {
  let i = 0;
  while (i < c.acum.length - 2 && c.acum[i + 1] < s) i++;
  const a = c.puntos[i], b = c.puntos[i + 1], t = (s - c.acum[i]) / (c.acum[i + 1] - c.acum[i]);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
 }

 /** Con cada eje en el camino: en las curvas gira poco a poco. */
 private colocar(c: Interno) {
  const a = this.en(c, c.s - EJE), b = this.en(c, c.s + EJE);
  c.p = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.rumbo = Math.atan2(b[0] - a[0], b[1] - a[1]);
 }

 private conducir(c: Interno, e: Entorno, dt: number) {
  const { acelera, frena, apura } = AJUSTES.trafico;
  if (c.golpe !== null) {
   c.velocidad = Math.max(0, c.velocidad - apura * dt);
   if (!e.caido && (c.golpe -= dt) <= 0) c.golpe = null;
   return;
  }
  // Hasta dónde puede llegar, y a qué velocidad para poder parar ahí.
  let quiere = c.limites[0].v, luz = false;
  for (const l of c.limites) if (l.s > c.s) quiere = Math.min(quiere, Math.sqrt(l.v ** 2 + 2 * RAMPA * (l.s - c.s)));
  for (const k of c.curvas) quiere = Math.min(quiere, Math.sqrt(k.v ** 2 + 2 * RAMPA * Math.max(0, k.s - c.s)));
  const luces = estadoLuces(e.segundos).coches;
  if (luces !== 'verde') for (const b of c.barreras) {
   const hueco = b - LINEA - c.s;
   // La cola lo ha dejado encima de la línea, o iba despacio y aún para antes de la cebra: ahí se queda, sin echarse contra quien cruza.
   if (hueco < -0.5 && (c.velocidad < 2 || c.velocidad ** 2 / (2 * apura) < b - c.s - 2)) { quiere = 0; luz = true; break; }
   // Si ya no le da tiempo a parar, pasa.
   if (hueco < -0.5 || c.velocidad ** 2 / (2 * Math.max(0.01, hueco)) > (luces === 'rojo' ? apura : frena + 0.5) && c.velocidad > 1) continue;
   const v = Math.sqrt(2 * frena * Math.max(0, hueco));
   if (v < quiere) { quiere = v; luz = true; }
   break;
  }
  const estorbo = this.estorbo(c, e);
  c.estorba = estorbo?.id ?? null;
  if (estorbo) {
   const v = Math.sqrt(2 * frena * Math.max(0, estorbo.hueco));
   if (v < quiere) { quiere = v; luz = false; }
  }
  if (estorbo?.id === -2) c.manso = true;
  if (c.manso) {
   const dx = e.p[0] - c.p[0], dz = e.p[1] - c.p[1], s = Math.sin(c.rumbo), k = Math.cos(c.rumbo), f = s * dx + k * dz;
   if (f > 0 && f < 9 && Math.abs(k * dx - s * dz) < 1.7) quiere = Math.min(quiere, MANSO); else if (c.velocidad > MANSO - 0.1) c.manso = false;
  }
  if (quiere < 0.1) quiere = 0;
  c.cede = estorbo?.mutuo && c.velocidad < 0.5 ? c.cede + dt : 0;
  c.velocidad += Math.max(-apura * dt, Math.min(acelera * dt, quiere - c.velocidad));
  c.parado = c.velocidad > 0.3 || luz || luces !== 'verde' ? 0 : c.parado + dt;
  // Cediéndose el paso los dos, al rato pasa el que manda; y si son más de dos en corro, el primero que se cansa.
  if (estorbo && estorbo.id >= 0 && ((estorbo.mutuo && c.id < estorbo.id && c.cede > BLOQUEO) || (estorbo.cruza && c.parado > CORRO))) {
   // Si no se le ve, el que estorba se quita de en medio; si se le ve, se le deja atrás aunque se rocen.
   const o = this.lista.find(x => x.id === estorbo.id);
   if (o && !this.aLaVista(e, o.p)) this.sobran.add(o.id); else c.pasa = estorbo.id;
  }
 }

 /** Lo primero que se le cruza en su camino: otro coche, la patrulla o alguien ya atropellado, pero nunca el jugador de pie. */
 private estorbo(c: Interno, e: Entorno): Estorbo | null {
  const alcance = c.velocidad ** 2 / (2 * AJUSTES.trafico.frena) + HUECO + 3, d: Punto = [Math.sin(c.rumbo), Math.cos(c.rumbo)];
  const camino: Punto[] = [];
  for (let s = 1; s <= alcance; s += 1) camino.push(this.en(c, c.s + s));
  let mejor: Estorbo | null = null;
  const mirar = (id: number, p: Punto, rumbo: number, v: number, mutuo: boolean, manda: boolean) => {
   if (lejos(p, c.p) > alcance + 2.5 * v + 5) return;
   const u: Punto = [Math.sin(rumbo), Math.cos(rumbo)], igual = u[0] * d[0] + u[1] * d[1] > 0.7;
   for (const t of igual ? [0] : PREVER) {
    // Cediéndose el paso los dos, pasa el que manda; si el otro ya está en medio, solo con permiso.
    if (mutuo && manda && t > 0) continue;
    for (const largo of [-1.4, 0, 1.4]) {
     const q: Punto = [p[0] + u[0] * (v * t + largo), p[1] + u[1] * (v * t + largo)], k = camino.findIndex(x => lejos(x, q) < CRUZA);
     if (k < 0) continue;
     const hueco = k + 1 - (igual ? HUECO + largo : MEDIO_LARGO + 1.5);
     if (!mejor || hueco < mejor.hueco) mejor = { id, hueco, mutuo, cruza: !igual };
    }
   }
  };
  for (const o of this.lista) if (o !== c && o.id !== c.pasa) mirar(o.id, o.p, o.rumbo, o.velocidad, o.estorba === c.id, c.id < o.id);
  if (e.patrulla) mirar(-1, e.patrulla.p, e.patrulla.rumbo, e.patrulla.velocidad, false, false);
  if (e.caido) { const k = camino.findIndex(x => lejos(x, e.caido!) < CRUZA); if (k >= 0 && (!mejor || k - 2 < (mejor as Estorbo).hueco)) mejor = { id: -2, hueco: k - 2, mutuo: false, cruza: false }; }
  return mejor;
 }
}
