// La gente que pasa por las aceras, alrededor del jugador: pasea, te ve delinquir y decide qué hace. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { crearJugador, type Jugador } from './fisica.ts';
import { alturaSuelo, anchoCalle, libre, moverCuerpo, type Mundo, pegadoAPoste, puntosDeAcera, sitioDePie, sobreCalzada, sobreLaCalle, estorbo } from './mundo.ts';
import { alPie, type Blanco, blanco, DE_AMEDIAS, deFrente, type Dicho, type Obra, type Opinion, puestos, Repertorio } from './opiniones.ts';
import { buscarAndando } from './patrulla.ts';
import { Cuentos, type Hilo } from './charlas.ts';
import { nuevoPerro, pasoPerro, type Perro } from './perro.ts';
import { seVe } from './persecucion.ts';
import { ESCUPE_S } from './poses.ts';
import type { ObraTuya } from './tuyas.ts';
import type { Emote } from './emotes.ts';

/**
 * pasea; visto: te ha visto y te mira, parado; llama: está al teléfono con la policía; pasa: ya decidió y sigue su camino.
 * va, mira y opina: se acerca a un graffiti, lo mira y dice lo que le parece. Esos no llaman a nadie.
 * confuso y caido: le han dado un golpe. Ni ve ni anda, y al recuperarse no se acuerda de nada.
 */
export type Animo = 'pasea' | 'visto' | 'llama' | 'pasa' | 'va' | 'mira' | 'opina' | 'confuso' | 'caido';
/** `nota`: de 0 a 1, lo que lleva de darse cuenta. `telefono`: de 0 a 1, el móvil en la oreja. `dicho`: lo que opina, mientras lo dice.
 * `aturdido`: segundos que le quedan de confusión. `empujon`: la velocidad que le ha dado el golpe (m/s). `levanta`: de 0 a 1, lo que lleva de ponerse en pie. */
/** Lo que es, además de uno que pasea: quien lleva un perro o un carrito de bebé, el barrendero o un turista. */
export type Rol = 'perro' | 'carrito' | 'barrendero' | 'turista';
/** Lo que empuja. `vuelca`: de 0, de pie, a 1, tumbado. `vacio`: ya soltó lo que llevaba. `cae`: está volcando o volcado. */
export type Carro = { p: Punto; y: number; rumbo: number; vuelca: number; cae: boolean; vacio: boolean };
/** `perro` y `carro`: lo que lleva. `foto` y `frota`: los segundos que lleva apuntando con la cámara o limpiando la pared. */
export type Transeunte = Jugador & { rol?: Rol; perro?: Perro; carro?: Carro; foto?: number; frota?: number; /** Cómo te contesta; 'nada', sin dejar de andar. */ gesto?: { cual: Emote | Opinion | 'nada'; t: number }; /** Asomado a un balcón (vecino.ts). */ asoma?: { t: number; chilla: number }; id: number; animo: Animo; nota: number; telefono: number; dicho: Dicho | null; aturdido?: number; empujon?: Punto; levanta?: number };
/** foto: salta el flash delante de la obra `pieza`. va-a-borrar y borra: el barrendero, al ver la pieza y al acabar con ella. visto: se ha dado cuenta. pasa, llama, secreta: lo que decide. avisa: ha terminado de llamar. opina: empieza a decirlo. escupe: hacia `blanco`. */
export type SucesoGente = { tipo: 'visto' | 'pasa' | 'llama' | 'avisa' | 'secreta' | 'opina' | 'escupe' | 'foto' | 'va-a-borrar' | 'borra'; quien: Transeunte; blanco?: Blanco; pieza?: string };
/** `alcance`: hasta cuántos metros te ven (sin decirlo, el de siempre). `y`: la altura de sus pies. `delinque`: está pintando, pegando o colándose. `agachado`: se le ve de menos lejos. `atento`: no hay ya una patrulla en marcha. `espera`: puede que venga un policía de otro jugador, y hasta saberlo ni se dan cuenta ni deciden. `obra`: la última que has pintado, y `pintando` si sigues con ella. `obras`: las de alrededor. `tuyas`: tus piezas terminadas de alrededor; `borrables`, las que puede borrar el barrendero (en la calle compartida, ninguna). */
type Jugando = { p: Punto; y?: number; delinque: boolean; agachado?: boolean; atento: boolean; espera?: boolean; obra?: Obra | null; pintando?: boolean; obras?: readonly Obra[]; tuyas?: readonly ObraTuya[]; borrables?: readonly ObraTuya[]; alcance?: number; /** El gesto que haces, si te sigue la policía y tus piezas a medias. */ gesto?: Emote | null; perseguido?: boolean; amedias?: readonly { id: string; p: Punto }[] };

const { gente: G, publico: P, topar: T, latas: L, carrito: C, barrendero: B, turista: F, hablar: H } = AJUSTES;
const TURNOS = 3;                // de búsqueda del camino por fotograma y persona
const TARDA = 40;                // s: si no ha llegado, lo deja
const GRADO = Math.PI / 180;
const PASOS = [0.6, 1.2, 1.8];   // m por delante que tienen que ser acera
const PENSAR_S = 0.2;            // cada cuánto elige por dónde seguir
const GIRAR = 4;                 // rad/s
const SALTO = 30;                // m de golpe: no ha andado, ha bajado en otra parte
const APARTE = 0.8;              // m que se deja con los demás
const TROPIEZA = 5;              // 1/s: lo que se frena quien se tambalea
const A_LA_ACERA = 8;            // m: hasta dónde busca la acera quien ha acabado en la calzada
const DELANTE = 60;              // grados a cada lado de adonde miras: a quién se le tira una lata si no hay testigos

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const hacia = (a: Punto, b: Punto) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const corto = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const a0 = (x: number, meta: number, d: number) => x + Math.max(-d, Math.min(d, meta - x));

const enRumbo = (p: Punto, rumbo: number, d: number): Punto => [p[0] + Math.sin(rumbo) * d, p[1] + Math.cos(rumbo) * d];
const entre = ([a, b]: readonly [number, number], azar: () => number) => a + (b - a) * azar();
const delante = (o: Obra): Punto => [o.p[0] + o.normal[0] * 0.5, o.p[1] + o.normal[1] * 0.5];

/** Cuánta gente toca alrededor de p: más cuanto más ancha es la calle. */
export const cuantosEn = (m: Mundo, p: Punto): number => m.gente?.cuantos ?? Math.max(G.min, Math.min(G.max, Math.round(anchoCalle(m, p) * G.porMetro)));

/** Lo que hace quien te ha visto, según un número al azar de 0 a 1. */
export function decidir(suerte: number): 'pasa' | 'llama' | 'secreta' {
 return suerte >= 1 - G.secreta ? 'secreta' : suerte >= 1 - G.secreta - G.llaman ? 'llama' : 'pasa';
}

/**
 * A quién se le tira una lata desde `p`, mirando a `rumbo`: a quien está llamando, si no a quien te ha visto y si no al más cercano de los que tienes
 * delante. `ve`: si se le ve desde ahí. null: no hay nadie a tiro.
 */
export function blancoDe(p: Punto, rumbo: number, gente: readonly Transeunte[], ve: (q: Punto) => boolean): Transeunte | null {
 const grado = (a: Transeunte) => (a.animo === 'llama' ? 0 : a.animo === 'visto' ? 1 : 2);
 return gente.filter(a => a.animo !== 'caido' && lejos(a.p, p) < L.alcance && (grado(a) < 2 || Math.abs(corto(hacia(p, a.p) - rumbo)) < DELANTE * GRADO))
  .sort((a, b) => grado(a) - grado(b) || lejos(a.p, p) - lejos(b.p, p)).find(a => ve(a.p)) ?? null;
}

type Interno = { a: Transeunte; paso: number; rumbo: number; piensa: number; t: number; ve: boolean; mira: number; visita: Visita | null; vistas: Set<string>; dura: number; /** Lo que te está contando. */ hilo?: Hilo; /** Las que lleva borradas el barrendero. */ borradas: number; /** Le acaban de chillar que hay alguien pintando. */ avisado?: boolean; /** Lo que te contesta; se corta si cambia de ánimo. */ charla?: { t: number; dura: number; animo: Animo; dicho: Dicho | null; gesto: Emote | Opinion | 'nada' }; /** Ya ha decidido si te aplaude en este baile. */ bailado?: boolean; /** Lo que va a hacer tras verte, si ya lo ha decidido. */ decidido?: ReturnType<typeof decidir> };
/** `vuelve`: lo que será después. `busca`: el camino, mientras se calcula; `camino`: lo que queda por andar. */
type Visita = { obra: Obra; vuelve: 'pasea' | 'pasa'; puesto: Punto | null; busca: ReturnType<typeof buscarAndando> | null; camino: Punto[]; escupido: boolean; /** La pieza tuya a la que va el turista o el barrendero. */ pieza?: string; /** Segundos desde que va. */ lleva: number };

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
 /** Para las pruebas: lo que opinan todos, y si se para todo el que pasa. */
 opinion: Opinion | null = null;
 private repertorio: Repertorio;
 /** El azar de quién lleva qué; null, nadie lleva nada. */
 private roles: (() => number) | null;
 private cuentos?: Cuentos;
 /** Segundos que faltan para que pueda salir otro barrendero. */
 faltaBarrendero = 0;

 constructor(m: Mundo, azar: () => number = Math.random, fijos: number | null = null, roles: (() => number) | null = null) { this.roles = roles; this.m = m; if (roles) this.faltaBarrendero = entre(B.primera, roles); this.azar = azar; this.fijos = fijos; this.repertorio = new Repertorio(azar); }

 get gente(): Transeunte[] { return this.todos.map(x => x.a); }

 meter(j: Jugador, id = this.hueco(), animo: Animo = 'pasea', rol?: Rol): void {
  this.todos.push({ a: { ...j, id, animo, nota: 0, telefono: 0, dicho: null, ...(rol && { rol }), ...(rol === 'perro' && { perro: nuevoPerro(this.m, j.p, j.rumbo, this.roles ?? this.azar) }), ...((rol === 'carrito' || rol === 'barrendero') && { carro: this.carroDe(j) }) }, paso: rol === 'barrendero' ? B.andar : G.andar[0] + (G.andar[1] - G.andar[0]) * this.azar(), rumbo: j.rumbo, piensa: 0, t: 0, ve: false, mira: 0, visita: null, vistas: new Set(), dura: 0, borradas: 0 });
 }
 private carroDe(j: Jugador): Carro { const p = enRumbo(j.p, j.rumbo, C.delante); return { p, y: alturaSuelo(this.m, p), rumbo: j.rumbo, vuelca: 0, cae: false, vacio: false }; }
 /** El policía secreta vuelve a ser uno más. */
 devolver(id: number, j: Jugador): void { this.fuera.delete(id); this.meter({ ...j }, id, 'pasa'); }

 private busca = (id: number) => this.todos.find(x => x.a.id === id);

 /** Un golpe: queda confuso o inconsciente `s` segundos, y sale a `v` m/s. Deja lo que estuviera haciendo y lo olvida; devuelve si iba a contarlo. */
 golpear(id: number, que: 'confuso' | 'caido', v: Punto, s: number): boolean {
  const x = this.busca(id);
  if (!x || x.a.animo === 'caido') return false;
  que = this.comoQueda(id, que);
  const sabia = x.a.animo === 'visto' || x.a.animo === 'llama';
  this.dejar(x);
  x.a = { ...x.a, animo: que, nota: 0, dicho: null, empujon: [v[0], v[1]], aturdido: que === 'confuso' ? s : undefined, levanta: undefined };
  x.t = 0; x.dura = s; x.ve = false;
  return sabia;
 }
 /** Le da una lata que llega hacia `u`: confuso, o inconsciente si ya lo estaba. null: no le hace nada. */
 lata(id: number, u: Punto): { que: 'confuso' | 'caido'; olvida: boolean } | null {
  const x = this.busca(id);
  if (!x || x.a.animo === 'caido') return null;
  const que = this.comoQueda(id, x.a.animo === 'confuso' ? 'caido' : 'confuso');
  return { que, olvida: this.golpear(id, que, [u[0] * 1.3, u[1] * 1.3], que === 'caido' ? T.inconsciente : L.aturde) };
 }
 /** Se aparta al rozarse contigo. */
 empujar(id: number, d: Punto): void { const x = this.busca(id); if (x) this.ponerEn(x.a, this.hasta(x.a, moverCuerpo(this.m, x.a.p, d))); }
 /** `p`, o donde ya está si ahí no puede: a quien lleva algo no se le saca de la acera. */
 private hasta(a: Transeunte, p: Punto): Punto { return a.carro?.cae || !this.cabe(a.rol, p) ? a.p : p; }
 /** ¿Puede estar en `p` quien hace de `rol`? El perro, fuera de la calzada; el carrito, además, donde quepa girando entero. */
 private cabe(rol: Rol | undefined, p: Punto): boolean {
  if (rol !== 'perro' && rol !== 'carrito') return true;
  if (sobreCalzada(this.m, p)) return false;
  if (rol === 'perro') return true;
  for (let k = 0; k < 12; k++) { const r = (k * Math.PI) / 6; if (sobreCalzada(this.m, enRumbo(p, r, C.hueco)) || sobreCalzada(this.m, enRumbo(p, r, C.hueco / 2)) || !libre(this.m, enRumbo(p, r, C.delante))) return false; }
  return true;
 }
 /** En qué queda un golpe: a quien lleva algo no se le tumba, solo se le confunde. */
 comoQueda(id: number, que: 'confuso' | 'caido'): 'confuso' | 'caido' { const rol = this.busca(id)?.a.rol; return rol === 'perro' || rol === 'carrito' ? 'confuso' : que; }
 /** Con quién hablarías estando en `p` y mirando hacia `rumbo`: el más cercano de los que pueden contestar. */
 conQuien(p: Punto, rumbo: number): number | null {
  let r: number | null = null, d: number = H.alcance;
  for (const { a } of this.todos) {
   const l = lejos(a.p, p);
   if (l < d && a.animo !== 'caido' && a.animo !== 'confuso' && a.animo !== 'llama' && (l < 0.8 || Math.abs(corto(hacia(p, a.p) - rumbo)) < H.angulo * GRADO) && seVe(this.m, p, a.p, H.alcance)) { r = a.id; d = l; }
  }
  return r;
 }
 /** Le hablas: contesta con un gesto y con la frase que toca de su historia (`charlas.ts`) o, si te ha visto pintando, con una de las de pensárselo. Devuelve lo que dice, o null si no está para eso. */
 hablar(id: number): Dicho | null {
  const x = this.busca(id), a = x?.a;
  if (!x || !a || a.animo === 'caido' || a.animo === 'confuso' || a.animo === 'llama') return null;
  // Opinando, repite lo suyo.
  if (a.animo === 'opina' && a.dicho) { a.dicho = { ...a.dicho, t: 0 }; x.t = 0; return a.dicho; }
  const mal = a.animo === 'visto', cuentos = this.cuentos ??= new Cuentos(this.roles ?? this.azar);
  // Al callarse del todo, se encoge de hombros; contando, piensa.
  const hilo = mal ? null : x.hilo ??= cuentos.empezar(a.rol), cuenta = !!hilo && hilo.va < hilo.historia.length;
  const dicho: Dicho = { que: mal ? 'mal' : 'normal', frase: hilo ? cuentos.sigue(hilo) : cuentos.teHaVisto(), t: 0 };
  this.charlar(x, mal ? 'senala' : cuenta ? 'piensa' : 'normal', dicho, mal ? H.dura : P.dura);
  return dicho;
 }
 private charlar(x: Interno, gesto: Emote | Opinion | 'nada', dicho: Dicho | null, dura: number) { x.charla = { t: 0, dura, animo: x.a.animo, dicho, gesto }; x.a.dicho = dicho; x.a.gesto = { cual: gesto, t: 0 }; }
 private callar(x: Interno) { if (!x.charla) return; x.charla = undefined; x.a.dicho = null; x.a.gesto = undefined; }

 /** Lo que hace cada cual ante tus gestos y tus piezas a medias. Con otro azar: el de siempre no cambia. */
 private reaccionar(j: Jugando) {
  const { gesto = null } = j, empieza = gesto !== this.gestoVisto, azar = this.roles ?? this.azar;
  this.gestoVisto = gesto;
  if (!gesto && !j.amedias?.length) return;
  for (const x of this.todos) {
   const { a } = x;
   if (empieza) x.bailado = false;
   if (x.charla || x.visita || (a.animo !== 'pasea' && a.animo !== 'pasa')) continue;
   const callados = () => !this.todos.some(o => o.a.dicho);
   if (gesto === 'hola' && empieza && lejos(a.p, j.p) < H.ven && seVe(this.m, a.p, j.p, H.ven, a.y, j.y)) { if (!j.perseguido || azar() >= H.ignora) this.charlar(x, 'hola', null, H.saludo); continue; }
   if (gesto === 'baile' && !x.bailado && lejos(a.p, j.p) < H.ven && seVe(this.m, a.p, j.p, H.ven, a.y, j.y)) {
    x.bailado = true;
    if (azar() < H.aplaude) { this.charlar(x, 'bien', callados() ? this.repertorio.sortear('bien') : null, P.dura); continue; }
   }
   for (const o of j.amedias ?? []) {
    const clave = `a-medias:${o.id}`;
    if (x.vistas.has(clave) || lejos(a.p, o.p) > H.amedias || !callados()) continue;
    x.vistas.add(clave);
    if (azar() < H.comenta) { this.charlar(x, 'nada', { que: 'normal', frase: DE_AMEDIAS[Math.floor(azar() * DE_AMEDIAS.length) % DE_AMEDIAS.length], t: 0 }, P.dura); break; }
   }
  }
 }
 private gestoVisto: Emote | null = null;

 /** Alguien grita en `p`: quien pasea a menos de `radio` metros mira y te ve, y decide como siempre. Devuelve a cuántos. */
 alertar(p: Punto, radio: number): number {
  const l = this.todos.filter(x => x.a.animo === 'pasea' && lejos(x.a.p, p) < radio);
  for (const x of l) x.avisado = true;
  return l.length;
 }
 /** Le das a su carrito: vuelca, y quien lo lleva se queda confuso al lado. Devuelve de dónde salen las latas (`suelta`, si aún las llevaba), o null si ya estaba en el suelo. */
 volcar(id: number): { p: Punto; suelta: boolean; olvida: boolean } | null {
  const x = this.busca(id), c = x?.a.carro;
  if (!x || !c || c.cae || x.a.rol !== 'carrito') return null;
  const suelta = !c.vacio, olvida = this.golpear(id, 'confuso', [0, 0], T.confunde);
  c.cae = c.vacio = true;
  return { p: [c.p[0], c.p[1]], suelta, olvida };
 }
 /** Dónde ha quedado el cuerpo de quien está en el suelo, y hacia dónde mirará al levantarse. */
 yace(id: number, p: Punto, rumbo: number): void { const x = this.busca(id); if (x?.a.animo === 'caido' && x.a.levanta === undefined) { this.ponerEn(x.a, [p[0], p[1]]); x.a.rumbo = x.rumbo = rumbo; } }
 private ponerEn(a: Transeunte, p: Punto) { a.p = p; a.y = alturaSuelo(this.m, p); }

 /** El más cercano de los que pueden verte ahora mismo y aún no han decidido: conviene parar. */
 testigo(p: Punto, agachado = false, y?: number, alcance?: number): Transeunte | null {
  const r = this.todos.filter(x => x.a.animo === 'visto' || x.a.animo === 'llama' || (x.a.animo === 'pasea' && this.puedeVer(x.a, p, agachado, y, alcance)));
  const grado = (x: Interno) => (x.a.animo === 'llama' ? 0 : x.a.animo === 'visto' ? 1 : 2);
  return r.sort((a, b) => grado(a) - grado(b) || b.a.nota - a.a.nota || lejos(a.a.p, p) - lejos(b.a.p, p))[0]?.a ?? null;
 }

 avanzar(dt: number, j: Jugando): SucesoGente[] {
  const sucesos: SucesoGente[] = [];
  dt = Math.min(dt, 0.1);
  if (this.aqui && lejos(this.aqui, j.p) > SALTO) this.t = this.contar = 0;
  this.aqui = [j.p[0], j.p[1]];
  this.t += dt;
  if ((this.contar -= dt) <= 0) { this.contar = 1; this.cuantos = this.fijos ?? cuantosEn(this.m, j.p); }
  this.faltaBarrendero -= dt;
  this.poblar(j.p, j.y);
  if (dt > 0) this.reaccionar(j);
  if (dt > 0) for (const x of this.todos.slice()) { this.uno(x, dt, j, sucesos); this.llevar(x, dt, j); } // sin tiempo no hay velocidad: sería dividir entre cero
  return sucesos;
 }

 /** Lo que lleva consigo, tras andar él. */
 private llevar(x: Interno, dt: number, j: Jugando) {
  const { a } = x;
  const c = a.carro;
  if (c && a.rol === 'carrito') {
   if (c.cae && a.animo !== 'confuso' && c.vuelca >= 1) c.cae = false; // se le ha pasado: lo levanta
   c.vuelca = a0(c.vuelca, c.cae ? 1 : 0, dt / (c.cae ? C.vuelca : C.levanta));
   if (!c.vuelca) { c.p = enRumbo(a.p, a.rumbo, C.delante); c.rumbo = a.rumbo; c.y = alturaSuelo(this.m, c.p); }
  } else if (c && a.frota === undefined) {
   // El del barrendero va delante; donde no quepa, a un lado o detrás. Mientras limpia, se queda donde está.
   const vale = (q: Punto) => libre(this.m, q) && !sobreCalzada(this.m, q), meta = [0, 0.7, -0.7, 1.4, -1.4, Math.PI].map(g => enRumbo(a.p, a.rumbo + g, C.delante)).find(vale);
   if (meta) {
    const d = lejos(c.p, meta), k = d > 3 ? 1 : Math.min(1, (2.2 * dt) / (d || 1)), q: Punto = [c.p[0] + (meta[0] - c.p[0]) * k, c.p[1] + (meta[1] - c.p[1]) * k];
    c.p = vale(q) ? q : meta; c.y = alturaSuelo(this.m, c.p); c.rumbo += a0(0, corto(a.rumbo - c.rumbo), 4 * dt);
   }
  }
  if (a.perro) pasoPerro(this.m, a.perro, { p: a.p, rumbo: a.rumbo, quieto: a.animo !== 'pasea' && a.animo !== 'pasa' }, dt, a.animo === 'visto' || a.animo === 'llama' ? j.p : null, j.p, this.roles ?? this.azar);
 }

 private uno(x: Interno, dt: number, j: Jugando, sucesos: SucesoGente[]) {
  const a = x.a = { ...x.a }, di = (tipo: SucesoGente['tipo']) => sucesos.push({ tipo, quien: a });
  x.t += dt;
  if (a.animo === 'confuso' || a.animo === 'caido') { this.fueraDeSi(x, dt); return; }
  if (j.espera && (a.animo === 'visto' || a.animo === 'llama')) x.t -= dt;
  if (x.visita && !(a.rol === 'barrendero' ? j.borrables?.some(o => o.pieza === x.visita!.pieza) : this.sigue(x.visita.obra, j))) this.dejar(x);
  if (a.animo === 'pasea') {
   if ((x.mira -= dt) <= 0) { x.mira = 0.1; x.ve = this.puedeVer(a, j.p, j.agachado, j.y, j.alcance); this.curiosear(x, j); }
   a.nota = Math.max(0, Math.min(1, a.nota + (x.ve && j.delinque && j.atento && !j.espera ? dt / G.darseCuenta : (-dt / 3) * (j.gesto === 'disimula' ? H.disimula : 1))));
   if (x.avisado) { x.avisado = false; if (j.atento) a.nota = 1; }
   if (a.animo === 'pasea' && a.nota >= 1) { a.animo = 'visto'; x.t = 0; di('visto'); }
  } else if (!j.atento && (a.animo !== 'pasa' || x.visita)) { this.dejar(x); a.animo = 'pasa'; } // ya hay policía: no se mete
  else if (a.animo === 'visto' && (x.t >= G.visto || (j.gesto === 'disimula' && x.t >= G.visto / 2 && (x.decidido ??= decidir(this.suerte ?? this.azar())) === 'pasa'))) {
   let que = x.decidido ?? decidir(this.suerte ?? this.azar());
   x.decidido = undefined;
   if (que === 'secreta' && (this.m.gente || a.rol)) que = 'llama'; // en el metro no hay secretas: se avisa al guardia. Y quien lleva algo tampoco lo es
   a.animo = que === 'llama' ? 'llama' : 'pasa';
   this.callar(x);
   x.t = 0;
   di(que);
   if (que === 'pasa' && j.obra) this.interesar(x, j.obra, 'pasa');
   if (que === 'secreta') { this.fuera.add(a.id); this.todos.splice(this.todos.indexOf(x), 1); return; }
  } else if (a.animo === 'llama' && x.t >= G.llamar) { a.animo = 'pasa'; di('avisa'); }
  if (x.visita) this.visitar(x, dt, j, sucesos);
  if (x.charla) {
   const c = x.charla;
   if ((c.t += dt) >= c.dura || a.animo !== c.animo) this.callar(x);
   else { if (c.dicho) a.dicho = { ...c.dicho, t: c.t }; a.gesto = { cual: c.gesto, t: c.t }; }
  }
  const v0 = x.visita, yendo = a.animo === 'va' && v0 && v0.camino.length > 0;
  a.telefono = a0(a.telefono, a.animo === 'llama' ? 1 : 0, 4 * dt);
  const espera = a.perro?.estado === 'olfatea', parado = a.animo === 'visto' || a.animo === 'llama' || (!!v0 && !yendo) || espera || (!!x.charla && x.charla.gesto !== 'nada') || (a.carro?.vuelca ?? 0) > 0;
  const mirando = x.charla ? j.p : v0 && a.animo !== 'pasa' ? v0.obra.p : espera ? a.perro!.p : j.p;
  if (yendo) x.rumbo = hacia(a.p, v0.camino[0]);
  else if (!parado && (x.piensa -= dt) <= 0) { x.piensa = PENSAR_S; x.rumbo = this.elegir(x, j.p); }
  a.rumbo += a0(0, corto((parado ? hacia(a.p, mirando) : x.rumbo) - a.rumbo), GIRAR * dt * (parado ? 1.5 : 1));
  // Mientras se da la vuelta casi no avanza: si no, se saldría de la acera describiendo un arco.
  const rapidez = parado ? 0 : x.paso * Math.max(0, Math.cos(corto(x.rumbo - a.rumbo)) ** 3), antes = Math.hypot(a.v[0], a.v[1]);
  const v = a0(antes, rapidez, 5 * dt), p = this.hasta(a, moverCuerpo(this.m, a.p, [Math.sin(a.rumbo) * v * dt, Math.cos(a.rumbo) * v * dt]));
  a.v = [(p[0] - a.p[0]) / dt, (p[1] - a.p[1]) / dt];
  a.p = p;
  a.y = alturaSuelo(this.m, p);
  a.t += dt;
 }

 /** Confuso o en el suelo: el golpe lo lleva un poco, y no hace nada hasta que se le pasa. */
 private fueraDeSi(x: Interno, dt: number) {
  this.callar(x);
  const a = x.a, v = a.empujon ?? [0, 0], de = a.p;
  a.telefono = a0(a.telefono, 0, 8 * dt);
  a.t += dt;
  if (a.animo === 'confuso') {
   this.ponerEn(a, this.hasta(a, moverCuerpo(this.m, de, [v[0] * dt, v[1] * dt])));
   const queda = Math.exp(-TROPIEZA * dt);
   a.empujon = [v[0] * queda, v[1] * queda];
   a.aturdido = Math.max(0, x.dura - x.t);
   a.v = [(a.p[0] - de[0]) / dt, (a.p[1] - de[1]) / dt];
   if (x.t < x.dura) return;
  } else {
   a.v = [0, 0];
   if (x.t < x.dura) return;
   if (a.levanta === undefined) this.ponerEn(a, sitioDePie(this.m, a.p));
   a.levanta = Math.min(1, (x.t - x.dura) / T.levanta);
   if (a.levanta < 1) return;
  }
  a.animo = 'pasea'; a.aturdido = a.empujon = a.levanta = undefined; a.nota = 0;
  x.t = 0; x.piensa = 0;
 }

 // ---------- el público ----------

 /** ¿Sigue ahí la obra? La que se está pintando aún no está entre las hechas. */
 private sigue(o: Obra, j: Jugando): boolean { return j.obra?.id === o.id || !!j.obras?.some(x => x.id === o.id) || !!j.tuyas?.some(x => x.id === o.id); }

 private dejar(x: Interno) {
  if (!x.visita) return;
  if (x.a.animo !== 'visto' && x.a.animo !== 'llama') x.a.animo = x.visita.vuelve;
  x.visita = null; x.a.dicho = null; x.a.foto = x.a.frota = undefined; x.piensa = 0;
 }

 private interesar(x: Interno, obra: Obra, vuelve: Visita['vuelve'], pieza?: string) {
  if (x.vistas.has(obra.id) || x.a.rol === 'carrito' || (x.a.rol === 'barrendero' && !pieza)) return; // con el carrito no se mete entre la gente
  if (this.todos.filter(o => o.visita?.obra.id === obra.id).length >= P.aLaVez) return;
  x.vistas.add(obra.id);
  x.visita = { obra, vuelve, puesto: null, busca: null, camino: [], escupido: false, pieza, lleva: 0 };
  x.t = 0;
 }

 /** Quien pasa junto a una pintada terminada a veces se para; se decide una vez por pintada. */
 private curiosear(x: Interno, j: Jugando) {
  if (j.pintando || j.delinque || !j.atento || x.visita) return;
  if (x.a.rol === 'barrendero' || x.a.rol === 'turista') { this.irALaTuya(x, j); return; }
  for (const o of j.obras ?? []) {
   if (x.vistas.has(o.id) || lejos(x.a.p, o.p) > P.cerca || !seVe(this.m, x.a.p, delante(o), P.cerca)) continue;
   if (this.opinion === null && this.azar() >= P.curiosos) { x.vistas.add(o.id); continue; }
   this.interesar(x, o, 'pasea');
   x.vistas.add(o.id);
   if (x.visita) { x.a.animo = 'va'; x.t = P.piensa; x.a.nota = 0; return; }
  }
 }

 /** El turista va a fotografiar cada pieza tuya por la que pasa, y el barrendero, a borrarla. */
 private irALaTuya(x: Interno, j: Jugando) {
  const barre = x.a.rol === 'barrendero', cerca = barre ? B.cerca : P.cerca;
  if (barre && x.borradas >= B.porPasada) return;
  for (const o of (barre ? j.borrables : j.tuyas) ?? []) {
   if (x.vistas.has(o.id) || lejos(x.a.p, o.p) > cerca || !seVe(this.m, x.a.p, delante(o), cerca)) continue;
   this.interesar(x, o, 'pasea', o.pieza);
   if (!x.visita) continue;
   x.a.animo = 'va'; x.t = P.piensa; x.a.nota = 0;
   return;
  }
 }

 /** Delante de la pieza: la foto del turista o el cepillo del barrendero. */
 private conLaTuya(x: Interno, dt: number, sucesos: SucesoGente[]) {
  const { a } = x, { pieza } = x.visita!;
  if (a.rol === 'turista') {
   if (x.t < 0.6) return;
   const antes = a.foto ?? 0;
   a.foto = antes + dt;
   if (antes < F.flash && a.foto >= F.flash) sucesos.push({ tipo: 'foto', quien: a, pieza });
   if (a.foto >= F.dura) this.dejar(x);
   return;
  }
  a.frota = (a.frota ?? 0) + dt;
  if (a.frota < B.limpia || x.visita!.lleva < B.avisa) return;
  x.borradas++;
  this.dejar(x);
  sucesos.push({ tipo: 'borra', quien: a, pieza });
 }

 /** Un paso de la visita: busca sitio y camino, va, mira y opina. */
 private visitar(x: Interno, dt: number, j: Jugando, sucesos: SucesoGente[]) {
  const a = x.a, v = x.visita!;
  v.lleva += dt;
  if (a.animo === 'pasa') { if (x.t >= P.piensa) a.animo = 'va'; else return; }
  if (a.animo === 'va') {
   if (!v.puesto) {
    v.puesto = this.puestoLibre(x, v.obra);
    if (!v.puesto) { this.dejar(x); return; }
    const meta = v.puesto, yo: Punto = [j.p[0], j.p[1]];
    v.busca = buscarAndando(this.m, a.p, P.camino, q => lejos(q, meta) < 0.4, q => Math.max(0, lejos(q, meta) - 0.4), q => this.acera(q) && lejos(q, yo) > 0.7);
   }
   for (let k = 0; k < TURNOS && v.busca; k++) {
    const r = v.busca.next();
    if (!r.done) continue;
    v.busca = null;
    if (!r.value) { this.dejar(x); return; }
    v.camino = [...r.value.camino.slice(1), v.puesto];
    if (a.rol === 'barrendero') { v.lleva = 0; sucesos.push({ tipo: 'va-a-borrar', quien: a, pieza: v.pieza }); } // ya sabe por dónde: se avisa
   }
   while (v.camino.length && lejos(a.p, v.camino[0]) < (v.camino.length > 1 ? 0.4 : 0.2)) v.camino.shift();
   if (!v.busca && !v.camino.length) { a.animo = 'mira'; x.t = 0; }
   else if (x.t > TARDA) this.dejar(x);
  } else if (a.animo === 'mira') {
   if (v.pieza !== undefined) { this.conLaTuya(x, dt, sucesos); return; }
   // De uno en uno, para que se lea lo que dice cada cual.
   if (x.t < P.mira || (j.pintando && j.obra?.id === v.obra.id && x.t < P.espera) || this.todos.some(o => o.a.dicho)) return;
   a.animo = 'opina'; x.t = 0;
   a.dicho = this.repertorio.sortear(this.opinion);
   sucesos.push({ tipo: 'opina', quien: a });
  } else if (a.animo === 'opina') {
   a.dicho = { ...a.dicho!, t: x.t };
   if (a.dicho.que === 'mal' && !v.escupido && x.t >= ESCUPE_S) {
    v.escupido = true;
    sucesos.push({ tipo: 'escupe', quien: a, blanco: blanco(v.obra, a.p, this.azar() < P.aLaPared, q => alturaSuelo(this.m, q)) });
   }
   if (x.t >= P.dura) this.dejar(x);
  }
 }

 private puestoLibre(x: Interno, o: Obra): Punto | null {
  const otros = this.todos.filter(y => y !== x && y.visita?.puesto).map(y => y.visita!.puesto!);
  const sitios = x.visita!.pieza === undefined ? puestos(o, x.a.p) : x.a.rol === 'barrendero' ? alPie(o) : deFrente(o, x.a.p);
  for (const q of sitios) if (this.acera(q) && otros.every(p => lejos(p, q) >= 0.65) && seVe(this.m, q, delante(o), 8)) return q;
  return null;
 }

 /** Te ve si te tiene delante, cerca y sin un edificio en medio. */
 private puedeVer(a: Jugador, p: Punto, agachado = false, y?: number, alcance: number = G.ve): boolean {
  const d = lejos(a.p, p);
  return d < alcance * (agachado ? AJUSTES.sigilo.veAgachado : 1) && (d < 1.5 || Math.abs(corto(hacia(a.p, p) - a.rumbo)) < G.angulo * GRADO) && seVe(this.m, a.p, p, alcance, a.y, y);
 }

 private acera(p: Punto): boolean { return libre(this.m, p) && (this.m.gente?.vale(p) ?? true) && !sobreCalzada(this.m, p) && !pegadoAPoste(this.m, p, 0.55) && !estorbo(this.m, p, 0.45); }

 /** De frente si se puede; si no, lo que menos se desvíe y siga siendo acera, sin echarse encima de nadie. */
 private elegir(x: Interno, jugador: Punto): number {
  const { p } = x.a, otros = [jugador, ...this.todos.filter(o => o !== x).map(o => o.a.p)].filter(q => lejos(q, p) < 3);
  // Un golpe lo ha dejado en la calzada: a la acera más cercana.
  if (sobreCalzada(this.m, p)) { const [q] = puntosDeAcera(this.m, p, A_LA_ACERA); if (q) return hacia(p, q); }
  let mejor = x.rumbo + Math.PI, nota = 0;
  for (let k = 0; k < 24; k++) {
   const giro = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 15 * GRADO, r = x.rumbo + giro;
   let hasta = 0;
   for (const d of PASOS) {
    const q: Punto = [p[0] + Math.sin(r) * d, p[1] + Math.cos(r) * d];
    if (!this.acera(q) || !this.cabe(x.a.rol, q) || otros.some(o => lejos(o, q) < Math.min(APARTE, lejos(o, p)))) break;
    hasta = d;
   }
   if (hasta === PASOS[2]) return r;
   const n = hasta * (1.2 + Math.cos(giro));
   if (n > nota) { nota = n; mejor = r; }
  }
  return mejor;
 }

 /** Se bajan de un tren por esas puertas, andando hacia `rumbo`, hasta los que caben en la estación; a quien está al lado no se le aparece nadie delante. */
 bajan(puertas: readonly Punto[], rumbo: number, yo: Punto): void {
  const l = puertas.filter(q => lejos(q, yo) > 7 && this.acera(q) && this.todos.every(x => lejos(x.a.p, q) > 1));
  for (let faltan = this.cuantos - this.todos.length; faltan > 0 && l.length; faltan--) {
   const [q] = l.splice(Math.floor(this.azar() * l.length), 1);
   this.meter(crearJugador(this.m, q, rumbo));
  }
 }

 /** Se deja de mirar a esta gente (el jugador cambia de suelo): lo que estuvieran haciendo por ti se queda en nada. Devuelve si alguien iba a avisar. */
 cortar(): boolean {
  let avisaba = false;
  for (const x of this.todos) if (x.a.animo === 'llama' || x.a.animo === 'visto') { avisaba ||= x.a.animo === 'llama'; this.dejar(x); x.a = { ...x.a, animo: 'pasa', nota: 0 }; x.t = 0; }
  return avisaba;
 }

 private hueco(): number { for (let id = 0; ; id++) if (!this.fuera.has(id) && !this.todos.some(x => x.a.id === id)) return id; }

 /** Quita a los que ya quedan lejos y trae a otros, donde no se los vea aparecer (al principio, donde sea). */
 private poblar(p: Punto, y?: number) {
  if (this.fijos === 0) return;
  if (!sobreLaCalle(this.m, p, y)) y = undefined; // en la calle no hace falta contar alturas
  this.todos = this.todos.filter(x => { const d = lejos(x.a.p, p); return d < G.lejos || (d < G.lejos * 1.6 && seVe(this.m, p, x.a.p, G.lejos * 1.6, y, x.a.y)); });
  if (this.hayBarrendero && !this.todos.some(x => x.a.rol === 'barrendero')) this.faltaBarrendero = entre(B.cada, this.roles!);
  this.hayBarrendero = this.todos.some(x => x.a.rol === 'barrendero');
  const alEmpezar = this.t < 1;
  for (let k = 0; k < (alEmpezar ? 12 : 2) && this.todos.length + this.fuera.size < this.cuantos; k++) {
   const g = this.azar() * 2 * Math.PI, d = (alEmpezar ? 10 : 22) + this.azar() * (G.lejos - 24);
   const l = this.m.gente?.sitios, a = l?.[Math.floor(this.azar() * l.length)], [q] = l ? (a && lejos(a, p) > (alEmpezar ? 6 : 12) && lejos(a, p) < G.lejos ? [a] : []) : [...puntosDeAcera(this.m, [p[0] + Math.sin(g) * d, p[1] + Math.cos(g) * d], 0)];
   if (!q || !this.acera(q) || this.todos.some(x => lejos(x.a.p, q) < 3) || (!alEmpezar && seVe(this.m, p, q, 60, y, y === undefined ? y : alturaSuelo(this.m, q)))) continue;
   if (!l && this.azar() > anchoCalle(this.m, q) * G.porMetro / G.max) continue; // en las calles anchas, más
   this.meter(crearJugador(this.m, q, hacia(q, p) + (this.azar() - 0.5)), undefined, undefined, this.rolNuevo(q));
  }
 }

 /** Lo que llevará el siguiente que aparezca. En el metro, nada. */
 private rolNuevo(p: Punto): Rol | undefined {
  if (!this.roles || this.m.gente) return undefined;
  const hay = (rol: Rol) => this.todos.filter(x => x.a.rol === rol).length;
  if (this.faltaBarrendero <= 0 && !hay('barrendero')) { this.hayBarrendero = true; return 'barrendero'; }
  let u = this.roles();
  for (const [rol, deCada, tope] of [['perro', AJUSTES.perros.deCada, AJUSTES.perros.maximo], ['carrito', C.deCada, 1], ['turista', F.deCada, 1]] as const) {
   if (u < 1 / deCada) return hay(rol) < tope && this.cabe(rol, p) ? rol : undefined;
   u -= 1 / deCada;
  }
  return undefined;
 }
 private hayBarrendero = false;
}
