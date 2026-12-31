// Los dos policías a pie: corren con el mismo cuerpo y los mismos choques que el jugador. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { ANDAR, CORRER, crearJugador, type Jugador, type Orden, pasoJugador, QUIETO } from './fisica.ts';
import { alturaPiso, alturaSuelo, cruzaValla, edificioBajo, enTejado, estorbo, libre, moverCuerpo, type Mundo, sitioDePie, sobreLaCalle, vistaLibre, vistaLibreAlta } from './mundo.ts';
import { pasoRodar, RODADAS } from './rodar.ts';
import { avance, pasoTrepar, suave, type Trepada, vallaDelante } from './trepar.ts';
import { bordeDelante, darMediaVuelta, enEscalera, type Escalada, type Escalera, escalerasA, pasoBorde, pasoSubida, posturaSubida, type Subida } from './vertical.ts';

/** `porra`: de 0 (abajo) a 1 (en alto, a punto de alcanzarte). `golpe`: de 0 (en alto) a 1 (abajo del todo). */
/** `poli`: su número al azar, que lo distingue también en los demás navegadores; el vigilante no lleva. `aturdido`: segundos que le quedan sin poder correr ni ver, tras darle una lata. `tirado`: está en el suelo, inconsciente, mientras le dure `aturdido`; `empujon`, la velocidad del golpe, y `levanta`, de 0 a 1, lo que lleva de ponerse en pie. `trepa`: de 0 a 1, lo que lleva de pasar una reja; sin él, no está en ninguna. `moto`: la suya, dónde está y si va en ella. `sube`: la escalera de incendios en la que está; mientras tanto, ni ve ni coge. `cabo`: baja del helicóptero por una cuerda hasta esa altura; tampoco. */
export type Agente = Jugador & { porra: number; golpe: number; poli?: number; aturdido?: number; tirado?: boolean; empujon?: Punto; levanta?: number; trepa?: number; moto?: { p: Punto; rumbo: number; montada: boolean }; sube?: Subida; cabo?: number };
const GOLPE_S = 0.75;      // un porrazo de cada uno; van alternos
const AL_LADO = 0.8;       // m de quien está en el suelo

const MIGA = 0.5;          // m entre dos puntos apuntados del camino
const MIRAR_S = 0.1;       // cada cuánto mira cada uno si te ve
const LLEGAR = 0.6;        // m a los que se da por pisado un punto
const ATASCO_S = 0.35;     // sin avanzar: se rodea lo que haya
const RODEO_S = 0.5;        // el primero; si sigue atascado en lo mismo, el doble cada vez, a un lado y al otro
const MISMO = { m: 8, veces: 4 }; // a cuántos metros de donde se atascó sigue siendo lo mismo, y cuántas veces se dobla
const largoRodeo = (van: number) => RODEO_S * 2 ** Math.min(van, MISMO.veces);
const LLEGAN = 2.5;        // m a los que ya han mirado bien donde pintabas
const REJA = 2;            // m por delante en que una reja le corta el paso: la trepa
const HUECO_REJA = 0.7;    // m entre dos que trepan a la vez
const EN_MOTO = { frena: 9, llega: 1.3, vuelve: 5, miga: 1.6, atasco: 1.2 }; // m antes de una reja en que frena; m a los que se sube a ella; m/s de vuelta; m a los que da por pisado un punto; s atascado hasta que la deja
const EN_ESCALERA = { detras: 1.7, arrima: 0.25, baja: 3 }; // s que le saca el de delante, y en que se arrima a ella desde donde estaba; m del pie a los que se baja de la moto
const EN_TEJADO = { mira: 0.6, giros: [0, 30, 60, 90].map(g => (g * Math.PI) / 180), recto: 15 }; // m por delante en que mira si hay tejado, y lo que se desvía si no; m a los que va derecho a la escalera si puede
const AL_PIE = 20;         // m en planta de quien está arriba, sin escalera por la que ir: contra la pared, se para y espera
const RECUERDAN = 200;     // puntos del rastro que miran, del último hacia atrás

const T = AJUSTES.topar;
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** ¿Se ve b desde a, a `max` metros como mucho, sin un edificio en medio? `ya`, `yb`: la altura de los pies; si alguno está bien alto sobre la calle, se ve por encima de los tejados más bajos. A menos de medio metro se ven siempre, salvo con mucha altura de por medio. */
export function seVe(m: Mundo, a: Punto, b: Punto, max: number, ya?: number, yb?: number): boolean {
 const d = lejos(a, b);
 if (d > max) return false;
 const alta = ya !== undefined && yb !== undefined && (sobreLaCalle(m, a, ya) || sobreLaCalle(m, b, yb));
 if (d < 0.5) return !alta || Math.abs(ya - yb) < AJUSTES.vertical.vistaAlta || vistaLibreAlta(m, a, ya, b, yb, d) >= d;
 return (alta ? vistaLibreAlta(m, a, ya, b, yb, d) : vistaLibre(m, a, b, d)) >= d - 0.5;
}

/** `yMeta`: la altura de su meta, si se sabe. `por`: la escalera por la que ha subido (también mientras está en ella) y cuántos puntos de su camino había hecho hasta ahí. `desde`: dónde estaba al echarse a ella. `guia`: de camino a una, por dónde ir. `fuera`: te tienen, y él no ha llegado. `espera`: está al pie de un tejado al que no se sube. */
type Interno = { yMeta?: number; por?: { e: Escalera; n: number } | null; desde?: { p: Punto; y: number } | null; guia?: Punto; fuera?: boolean; espera?: boolean; delante?: boolean; a: Agente; camino: Punto[]; ve: boolean; mira: number; meta: Punto; atasco: number; rodeo: number; lado: number; atascos?: { en: Punto; van: number }; trepada?: Trepada | Escalada | null; hecho?: boolean };

export class Persecucion {
 private m: Mundo;
 private ritmo: typeof AJUSTES.policia;
 /** Los policías saltan las rejas; el vigilante no sale de su recinto. */
 private trepan: boolean;
 private dos: Interno[] = [];
 /** Por dónde ha ido el jugador, y hasta qué punto lo saben ellos: cuando dejan de verlo, un poco más allá. */
 private rastro: Punto[];
 /** La altura de los pies en cada punto del rastro, si se sabe. */
 private alturas: (number | undefined)[];
 private saben = 0;
 private pintaba: Punto;
 private yPintaba: number | undefined;
 private t = 0;
 private oculto = 0;
 /** Los segundos sin verte a los que se rinden. */
 seRinden: number;
 /** Aún van de camino a donde pintabas, que no se veía desde el coche: hasta verlo no empiezan a rendirse. */
 private yendo = false;
 /** Lo que llevabas oculto cuando por fin miraron ahí: se cuenta desde entonces. */
 private descuento = 0;
 /** Dónde se pondrá cada uno desde que te cogen. */
 puestos: Punto[] | null = null;
 /** Dónde te cogieron. */
 cogidoEn: { p: Punto; y?: number } | null = null;
 private detenido = 0;
 /** La altura del jugador en el paso anterior, y si va hacia abajo. */
 private yAntes: number | undefined;
 private jugador: Punto = [0, 0];
 private baja = false;
 /** Ha estado en lo alto y aún no ha pisado la calle. */
 private deAlto = false;
 /** Desde dónde alumbra el helicóptero, si lo hay: a quien alcanza su foco lo ven todos. */
 foco: { p: Punto; y: number } | null = null;
 /** Si el foco te da, y lo que falta para volver a mirarlo. */
 alumbrado = false;
 private miraFoco = 0;

 /** `ritmo`: cómo corren y cuándo se rinden. `trepan`: si pasan al otro lado de las rejas. `y`: la altura de los pies de quien pintaba. */
 constructor(m: Mundo, pintaba: Punto, ritmo: typeof AJUSTES.policia = AJUSTES.policia, trepan = true, y?: number) { this.m = m; this.ritmo = ritmo; this.seRinden = ritmo.sinVerte; this.trepan = trepan; this.pintaba = [pintaba[0], pintaba[1]]; this.yPintaba = y; this.rastro = [this.pintaba]; this.alturas = [y]; }

 get agentes(): Agente[] { return this.dos.map(x => x.a); }
 /** ¿Hay alguno en un tejado o en una escalera? */
 get enAlto(): boolean { return this.dos.some(x => x.por); }
 /** Segundos seguidos sin que te vea ninguno. */
 get sinVerte(): number { return this.yendo ? 0 : this.oculto - this.descuento; }
 /** Lo último que saben de dónde estás. */
 get sabido(): { p: Punto; y?: number } { return { p: this.rastro[this.saben], y: this.alturas[this.saben] }; }
 /** ¿Te da el foco? Un tejado más alto que la línea entre el helicóptero y tú lo tapa. `cuelga`: como en `avanzar`. */
 alumbrar(dt: number, p: Punto, y?: number, cuelga?: { p: Punto; y: number } | null): boolean {
  const { foco } = this;
  if (!foco) return (this.alumbrado = false);
  if ((this.miraFoco -= dt) > 0) return this.alumbrado;
  this.miraFoco = MIRAR_S;
  const en = cuelga ?? { p, y: y ?? alturaSuelo(this.m, p) };
  return (this.alumbrado = seVe(this.m, foco.p, en.p, AJUSTES.helicoptero.vista, foco.y, en.y));
 }
 cerca(p: Punto): number { return Math.min(...this.dos.map(x => lejos(x.a.p, p))); }

 /** Apunta por dónde va el jugador; `visto`, si alguien lo está viendo; `y`, la altura de sus pies. */
 mirar(p: Punto, dt: number, visto: boolean, y?: number): void {
  const ultima = this.alturas[this.alturas.length - 1];
  // En una escalera se sube sin moverse apenas en planta: bien alto sobre la calle cuenta también la altura.
  const sube = y !== undefined && Math.abs(y - (ultima ?? Infinity)) >= MIGA && sobreLaCalle(this.m, p, y);
  if (sube || lejos(this.rastro[this.rastro.length - 1], p) >= MIGA) { this.rastro.push([p[0], p[1]]); this.alturas.push(y); }
  this.oculto = visto ? 0 : this.oculto + dt;
  if (visto) { this.yendo = false; this.descuento = 0; }
  if (this.oculto <= this.ritmo.intuye) this.saben = this.rastro.length - 1;
 }

 /**
  * Se bajan los dos por el lado del coche que da a donde pintabas. `camino`: por dónde se va andando hasta ahí, si no se ve
  * desde el coche; lo siguen como si fuera tu rastro. `motos`: si vienen en ellas, dónde están; empiezan ya montados. `polis`: el número de cada uno.
  */
 bajar(coche: { p: Punto; rumbo: number }, camino: Punto[] = [], motos: { p: Punto; rumbo: number }[] | null = null, polis: readonly number[] = []): void {
  const s = Math.sin(coche.rumbo), c = Math.cos(coche.rumbo), p0 = camino[0] ?? this.rastro[0];
  const lado = Math.sign(c * (p0[0] - coche.p[0]) - s * (p0[1] - coche.p[1])) || 1;
  this.dos = [0.8, -0.8].map((largo, k) => {
   const q = [1.4, -1.4].map(x => [coche.p[0] + c * lado * x + s * largo, coche.p[1] - s * lado * x + c * largo] as Punto).find(x => libre(this.m, x)) ?? coche.p;
   const w = motos?.[k], a: Agente = { ...(w ? crearJugador(this.m, w.p, w.rumbo) : crearJugador(this.m, q, Math.atan2(p0[0] - q[0], p0[1] - q[1]))), porra: 0, golpe: 0, poli: polis[k], ...(w && { moto: { p: w.p, rumbo: w.rumbo, montada: true } }) };
   return { a, camino: [a.p], ve: false, mira: (k * MIRAR_S) / 2, meta: p0, yMeta: camino.length ? alturaSuelo(this.m, p0) : this.alturas[0], atasco: 0, rodeo: 0, lado: k ? 1 : -1 };
  });
  this.pintaba = this.rastro[0];
  this.yPintaba = this.alturas[0];
  this.rastro = [...camino, ...this.rastro];
  this.alturas = [...camino.map(q => alturaSuelo(this.m, q)), ...this.alturas];
  this.saben += camino.length;
  this.yendo = camino.length > 0;
  this.t = this.oculto = this.descuento = 0;
 }

 /** Han llegado en helicóptero. Uno baja por una cuerda desde la altura `de` hasta `p`, en el tejado, junto a la escalera `e`; el otro no sale de él. null: no baja nadie. */
 descolgar(x: { e: Escalera; p: Punto; de: number; poli?: number } | null): void {
  const j = this.rastro[this.saben];
  // Como si hubiera subido por ella: por ahí te sigue si bajas y por ahí se va.
  this.dos = x ? [{ a: { ...crearJugador(this.m, x.p, Math.atan2(j[0] - x.p[0], j[1] - x.p[1])), y: x.de, porra: 0, golpe: 0, poli: x.poli, cabo: alturaPiso(this.m, x.p, x.e.yArriba) }, camino: [x.e.pie], por: { e: x.e, n: 1 }, ve: false, mira: 0, meta: j, yMeta: this.alturas[this.saben], atasco: 0, rodeo: 0, lado: 1 }] : [];
  this.yendo = false;
  this.t = this.oculto = this.descuento = 0;
 }
 /** Ya no hay helicóptero, ni foco; y quien aún bajaba por su cuerda se va con él. */
 sinHelicoptero(): void { this.foco = null; this.alumbrado = false; this.dos = this.dos.filter(x => x.a.cabo === undefined); }
 private bajarDelCabo(x: Interno, dt: number) {
  const { cabo, y } = x.a, queda = Math.max(cabo!, y - AJUSTES.helicoptero.baja * dt);
  x.a = { ...x.a, y: queda, v: [0, 0], cabo: queda > cabo! ? cabo : undefined };
  if (queda <= cabo!) x.mira = 0;
 }

 /** Uno solo, a pie desde donde está: tarda un instante en arrancar. */
 desde(j: Jugador, poli?: number): void {
  this.dos = [{ a: { ...j, porra: 0, golpe: 0, poli }, camino: [j.p], ve: true, mira: 0, meta: this.rastro[0], yMeta: this.alturas[0], atasco: 0, rodeo: 0, lado: 1 }];
  this.t = -this.ritmo.reaccion;
  this.oculto = 0;
 }

 /** Se lo lleva otro: deja de perseguirte. */
 quitar(poli: number): Agente | null {
  const k = this.dos.findIndex(x => x.a.poli === poli);
  return k < 0 ? null : this.dos.splice(k, 1)[0].a;
 }

 /** Acaba lo que tenga a medias (una reja, un golpe) y se queda donde está. Devuelve si ya puede echar a andar. */
 parar(dt: number): boolean {
  let listo = true;
  for (const x of this.dos) {
   if (x.a.cabo !== undefined) { this.bajarDelCabo(x, dt); listo = false; }
   else if (x.trepada) { this.trepar(x, dt); listo = false; }
   else if (x.por && !x.a.aturdido) { this.aLaEscalera(x, dt); listo = false; }
   else if (x.a.aturdido) { this.fueraDeSi(x, -1, dt); listo = false; }
   else { x.a.porra = Math.max(0, x.a.porra - 4 * dt); x.a.golpe = Math.max(0, x.a.golpe - 4 * dt); this.correr(x, -1, null, 0, dt); }
  }
  return listo;
 }
 /** Al `volver`, en vez de por donde vino, por `camino` y hasta su final. */
 irse(camino: readonly Punto[]): void { for (const x of this.dos) x.camino = camino.slice().reverse(); }

 /** Le han dado con una lata al agente `i`: `s` segundos fuera de juego. */
 aturdir(i: number, s: number): void { const x = this.dos[i]; if (x) { x.a = { ...x.a, aturdido: s }; x.ve = false; } }

 /** Lo tumba un golpe que lo manda a `v` m/s. Devuelve si le ha hecho efecto: subido a una reja, a la moto o a un tejado, o ya en el suelo, no. */
 tumbar(i: number, v: Punto): boolean {
  const x = this.dos[i];
  if (!x || x.trepada || x.por || x.a.moto?.montada || x.a.tirado) return false;
  x.a = { ...x.a, v: [0, 0], golpe: 0, aturdido: T.inconsciente + T.levanta, tirado: true, empujon: [v[0], v[1]], levanta: undefined }; x.ve = false;
  return true;
 }
 /** Se aparta al rozarse contigo. */
 empujar(i: number, d: Punto): void { const x = this.dos[i]; if (x && !x.trepada && !x.por && !x.a.moto?.montada && !x.a.tirado) this.ponerEn(x, moverCuerpo(this.m, x.a.p, d)); }
 /** Dónde ha quedado el cuerpo de quien está en el suelo, y hacia dónde mirará al levantarse. */
 yace(i: number, p: Punto, rumbo: number): void { const x = this.dos[i]; if (x?.a.tirado && x.a.levanta === undefined) { this.ponerEn(x, [p[0], p[1]]); x.a.rumbo = rumbo; } }
 private ponerEn(x: Interno, p: Punto) { x.a = { ...x.a, p, y: alturaSuelo(this.m, p) }; }

 /** Aturdido o en el suelo: se queda donde está, con la porra baja, hasta que se le pasa; luego sigue por tu rastro. */
 private fueraDeSi(x: Interno, i: number, dt: number) {
  if (!x.a.tirado) this.correr(x, i, null, 0, dt);
  const queda = Math.max(0, x.a.aturdido! - dt);
  if (x.a.tirado && queda <= T.levanta) {
   if (x.a.levanta === undefined) this.ponerEn(x, sitioDePie(this.m, x.a.p));
   x.a.levanta = 1 - queda / T.levanta;
  }
  x.a.porra = Math.max(0, x.a.porra - 4 * dt); x.a.golpe = Math.max(0, x.a.golpe - 4 * dt); x.ve = false;
  x.a.aturdido = queda || undefined;
  if (!queda) { x.a.tirado = x.a.empujon = x.a.levanta = undefined; x.mira = 0; x.meta = this.porElRastro(x); }
 }

 /** `v`: la velocidad del jugador, para cortarle el paso. `y`: la altura de sus pies. `cuelga`: colgado de una cuerda, dónde se le ve; `p` es entonces el tejado al que está atada, que es a donde van. `ata`: colgado con los pies a mano desde la calle, ese tejado: desde él también lo cogen. */
 avanzar(dt: number, p: Punto, v: Punto, y?: number, cuelga?: { p: Punto; y: number } | null, ata?: { p: Punto; y: number } | null): 'atrapado' | 'perdido' | null {
  const { velocidad, cansado, aguante, vista, alcance, maximo } = this.ritmo;
  this.t += dt;
  this.jugador = p;
  for (const x of this.dos) if ((x.mira -= dt) <= 0) {
   x.mira = MIRAR_S;
   // Aturdido no te sigue, pero si te tiene delante sabe que sigues ahí: para que te pierdan hay que quitarse de su vista.
   x.delante = !x.a.sube && x.a.cabo === undefined && (this.alcanza(x.a, p, vista, y) || (!!cuelga && this.alcanza(x.a, cuelga.p, vista, cuelga.y)));
   x.ve = !x.a.aturdido && x.delante;
   if (!x.ve) x.meta = this.porElRastro(x);
  }
  if (y !== this.yAntes) { this.baja = y !== undefined && this.yAntes !== undefined && y < this.yAntes; this.yAntes = y; }
  const visto = this.alumbrar(dt, p, y, cuelga) || this.dos.some(x => x.ve || (x.a.aturdido && x.delante));
  this.mirar(p, dt, visto, y);
  // Subiendo, o bajando del helicóptero, no miran: lo que tardan en llegar arriba no cuenta para perderte, si sigues en alto.
  if (!visto && this.dos.some(x => x.a.sube?.sube || x.a.cabo !== undefined) && this.alta(p, y)) this.descuento += dt;
  // Si dejas lo alto con alguno en la escalera, para perderte se cuenta desde que pisas la calle.
  if (this.alta(p, y)) this.deAlto = true;
  else if (this.deAlto) {
   if (this.dos.some(x => x.a.sube)) this.descuento = this.oculto;
   this.deAlto = y !== undefined && y > alturaSuelo(this.m, p) + AJUSTES.vertical.apoyo;
  }
  if (this.enAlto) this.cambiarDeIdea(visto);
  if (this.yendo && this.dos.some(x => !x.a.sube && seVe(this.m, x.a.p, this.pintaba, LLEGAN, x.a.y, this.yPintaba))) { this.yendo = false; this.descuento = this.oculto; }
  if (this.t < 0) {
   for (const x of this.dos) { this.correr(x, -1, null, 0, dt); x.a.porra = Math.min(1, x.a.porra + 3 * dt); x.a.rumbo = Math.atan2(p[0] - x.a.p[0], p[1] - x.a.p[1]); }
   return null;
  }
  // Aguantan un rato a tope y luego aflojan poco a poco.
  const k = Math.min(1, Math.max(0, (this.t - aguante) / 3)), rapidez = velocidad + (cansado - velocidad) * k;
  this.dos.forEach((x, i) => {
   if (x.a.cabo !== undefined) { this.bajarDelCabo(x, dt); return; }
   if (x.a.aturdido) { this.fueraDeSi(x, i, dt); return; }
   const d = lejos(x.a.p, p);
   if (x.ve) { x.meta = this.atajo(x, i, p, v, d, y); x.yMeta = y; }
   if (!this.trepan || !this.porLoAlto(x, i, p, v, d, i ? rapidez * this.ritmo.segundo : rapidez, dt)) this.porLaCalle(x, i, p, v, d, rapidez, dt);
   const sube = x.ve && d < 3.5 && !x.trepada && !x.a.moto?.montada ? 1 : 0;
   x.a.porra += Math.max(-4 * dt, Math.min(5 * dt, sube - x.a.porra));
  });
  for (const q of ata ? [{ p, y }, ata] : [{ p, y }]) if (this.dos.some(x => !x.a.aturdido && !x.trepada && !x.a.sube && x.a.cabo === undefined && lejos(x.a.p, q.p) < (x.a.moto?.montada ? AJUSTES.moto.alcance : alcance) && this.aSuAltura(x.a, q.p, q.y) && (x.por || !cruzaValla(this.m, x.a.p, q.p)))) { this.puestos = this.repartir(q.p, q.y); this.cogidoEn = q; return 'atrapado'; }
  return this.sinVerte >= this.seRinden || this.t >= maximo ? 'perdido' : null;
 }

 /** Lo de siempre: a por ti o a por la moto que dejó. */
 private porLaCalle(x: Interno, i: number, p: Punto, v: Punto, d: number, rapidez: number, dt: number) {
  this.subirOBajar(x, p, v, d);
  const w = x.a.moto, aPorElla = !!w && !w.montada && this.leCompensa(x, d), meta = aPorElla ? w.p : x.meta;
  this.correr(x, i, x.ve || aPorElla || lejos(x.a.p, meta) > LLEGAR ? meta : null, w?.montada ? AJUSTES.moto.velocidad * (i ? this.ritmo.segundo : 1) : i ? rapidez * this.ritmo.segundo : rapidez, dt);
 }

 /** Te tienen en el suelo, en `p`: se pone uno a cada lado y te dan con la porra por turnos. */
 reducir(dt: number, p: Punto): void {
  this.puestos ??= this.repartir(p);
  this.detenido += dt;
  this.dos.forEach((x, i) => {
   if (x.a.aturdido) { this.fueraDeSi(x, -1, dt); return; }
   this.apearse(x);
   const meta = this.puestos![i], llega = !x.trepada && !x.a.sube && (lejos(x.a.p, meta) < 0.15 || (this.detenido > 0.9 && !cruzaValla(this.m, x.a.p, meta)));
   this.correr(x, -1, llega ? null : meta, ANDAR, dt);
   const giro = Math.atan2(p[0] - x.a.p[0], p[1] - x.a.p[1]) - x.a.rumbo, corto = Math.atan2(Math.sin(giro), Math.cos(giro));
   if (llega) x.a.rumbo += Math.max(-12 * dt, Math.min(12 * dt, corto));
   x.a.porra = Math.min(1, x.a.porra + 5 * dt);
   const u = (this.detenido - 0.6) / GOLPE_S + i * 0.5, v = u % 1;
   x.a.golpe = u < i * 0.5 || !llega || x.fuera ? 0 : v < 0.15 ? v / 0.15 : v < 0.3 ? 1 : Math.max(0, 1 - (v - 0.3) / 0.45);
  });
 }

 /** ¿Lo ve y puede ir hacia allí? Quien no trepa ve a través de una reja, pero no la pasa: cuenta como perdido. */
 private alcanza(a: Agente, b: Punto, max: number, yb?: number): boolean { return seVe(this.m, a.p, b, max, a.y, yb) && (this.trepan || !cruzaValla(this.m, a.p, b)); }

 /** ¿Tiene a mano a quien está en p con los pies a la altura `y`? Solo cuenta si alguno está bien alto sobre la calle: subido a una reja, lo coge. */
 private aSuAltura(a: Agente, p: Punto, y?: number): boolean { return y === undefined || Math.abs(a.y - y) < AJUSTES.vertical.alcanceAlto || !(sobreLaCalle(this.m, p, y) || sobreLaCalle(this.m, a.p, a.y)); }

 /** Un sitio libre para cada uno alrededor de `p`, lo más cerca posible de por donde llegan y sin ponerse juntos. Quien no está a la altura `y` se queda donde está. */
 private repartir(p: Punto, y?: number): Punto[] {
  const r: Punto[] = [], alta = this.alta(p, y);
  for (const x of this.dos) {
   const { a } = x;
   if ((x.fuera = (alta || !!x.por) && !(x.por && !a.sube && this.aSuAltura(a, p, y)))) { r.push(a.p); continue; }
   const suyo = Math.atan2(a.p[0] - p[0], a.p[1] - p[1]);
   const sitios = Array.from({ length: 24 }, (_, k) => suyo + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12)).map(g => [p[0] + Math.sin(g) * AL_LADO, p[1] + Math.cos(g) * AL_LADO] as Punto);
   const libres = sitios.filter(x.por ? q => this.pisa(q, a.y) && libre(this.m, q, true, a.y) && Math.abs(alturaPiso(this.m, q, a.y) - a.y) < AJUSTES.vertical.apoyo : q => libre(this.m, q) && !cruzaValla(this.m, p, q));
   r.push(libres.find(q => r.every(o => lejos(o, q) >= 1.2)) ?? libres[0] ?? a.p);
  }
  return r;
 }

 /** De vuelta al coche por donde vinieron. Devuelve true cuando ya no queda nadie en la calle. */
 volver(dt: number): boolean {
  for (const x of this.dos) {
   if (x.a.cabo !== undefined) { this.bajarDelCabo(x, dt); continue; }
   if (x.trepada) { this.trepar(x, dt); continue; }
   if (x.a.aturdido) { this.fueraDeSi(x, -1, dt); continue; }
   if (x.por) { this.aLaEscalera(x, dt); continue; }
   const w = x.a.moto;
   if (w && !w.montada && lejos(x.a.p, w.p) < EN_MOTO.llega && !cruzaValla(this.m, x.a.p, w.p)) this.montarse(x);
   while (x.camino.length && lejos(x.a.p, x.camino[x.camino.length - 1]) < (w?.montada ? EN_MOTO.miga : LLEGAR)) x.camino.pop();
   x.a.porra = Math.max(0, x.a.porra - 4 * dt);
   x.a.golpe = Math.max(0, x.a.golpe - 4 * dt);
   const meta = x.camino[x.camino.length - 1];
   // En moto esperan a que lleguen los dos para irse juntos.
   if (!meta) { x.hecho = true; if (w) this.correr(x, -1, null, 0, dt); continue; }
   if (x.atasco > 2) { x.camino.pop(); x.atasco = 0; }
   this.correr(x, -1, meta, w?.montada ? EN_MOTO.vuelve : ANDAR * 1.8, dt);
  }
  if (this.dos.some(x => x.a.moto) && !this.dos.every(x => x.hecho)) return false;
  this.dos = this.dos.filter(x => (x.camino.length || x.trepada || x.por) && !x.hecho);
  return !this.dos.length;
 }

 /** El primero va derecho a ti; el segundo, a donde vas a estar. De cerca, los dos a por ti. */
 private atajo(x: Interno, i: number, p: Punto, v: Punto, d: number, y?: number): Punto {
  if (!i || d < 4 || this.alta(p, y)) return p;
  const s = Math.min(1.5, d / 8), q: Punto = [p[0] + v[0] * s, p[1] + v[1] * s];
  return libre(this.m, q) && !cruzaValla(this.m, p, q) && seVe(this.m, x.a.p, q, 60, x.a.y, y === undefined ? y : alturaPiso(this.m, q, y)) ? q : p;
 }

 /** El punto más avanzado del rastro que conocen y que tienen a la vista; si ninguno, siguen hacia donde iban. */
 private porElRastro(x: Interno): Punto {
  for (let k = this.saben; k >= Math.max(0, this.saben - RECUERDAN); k--) if (this.alcanza(x.a, this.rastro[k], 30, this.alturas[k])) {
   // Al pie de donde subiste, lo siguiente está arriba aunque no se vea.
   if (k < this.saben && !x.por && lejos(x.a.p, this.rastro[k]) < REJA && this.alta(this.rastro[k + 1], this.alturas[k + 1])) k++;
   x.yMeta = this.alturas[k];
   return this.rastro[k];
  }
  return x.meta;
 }

 private correr(x: Interno, i: number, meta: Punto | null, velocidad: number, dt: number) {
  if (x.a.sube) { this.subir(x, x.a.sube, dt); return; }
  if (x.trepada) { this.trepar(x, dt); return; }
  const a = x.a, antes = a.p;
  if (!meta) { if (a.moto?.montada) this.conducir(x, [0, 0], 0, dt); else x.a = { ...a, ...this.paso(x, QUIETO, dt) }; return; }
  let dx = meta[0] - a.p[0], dz = meta[1] - a.p[1];
  const l = Math.hypot(dx, dz) || 1;
  dx /= l; dz /= l;
  if (this.trepan && !a.moto?.montada && (x.trepada = x.por ? this.borde(x, [dx, dz], l) : this.reja(x, [dx, dz], l))) { this.trepar(x, dt); return; }
  // El segundo se aparta para no ir metido dentro del primero.
  const otro = i === 1 ? this.dos[0].a.p : null, hueco = otro ? lejos(otro, a.p) : 9;
  if (otro && hueco < 1 && hueco > 0) { dx += ((a.p[0] - otro[0]) / hueco) * (1 - hueco); dz += ((a.p[1] - otro[1]) / hueco) * (1 - hueco); }
  // Un rodeo largo se acaba en cuanto se le abre el paso.
  if (x.rodeo > 0 && x.atascos?.van && x.rodeo < largoRodeo(x.atascos.van) - RODEO_S && this.despejado(x, [dx, dz], l)) x.rodeo = 0;
  if (x.rodeo > 0) { x.rodeo -= dt; [dx, dz] = [dx * 0.3 + dz * x.lado, dz * 0.3 - dx * x.lado]; }
  const n = Math.hypot(dx, dz) || 1;
  if (a.moto?.montada) this.conducir(x, [dx / n, dz / n], velocidad, dt);
  else x.a = { ...a, ...this.paso(x, { dir: x.por ? this.porElTejado(x, [dx / n, dz / n]) : [dx / n, dz / n], corre: true, saltar: false, velocidad }, dt) };
  x.atasco = lejos(x.a.p, antes) < velocidad * dt * 0.25 ? x.atasco + dt : Math.max(0, x.atasco - dt);
  if (x.rodeo <= 0 && x.atasco > ATASCO_S && i >= 0) {
   const van = x.atascos && lejos(x.atascos.en, x.a.p) < MISMO.m ? x.atascos.van + 1 : 0;
   x.atascos = { en: van ? x.atascos!.en : [x.a.p[0], x.a.p[1]], van };
   x.rodeo = largoRodeo(van); x.lado = -x.lado; x.atasco = 0;
  }
  if (i >= 0 && lejos(x.camino[x.camino.length - 1], x.a.p) >= MIGA) x.camino.push([x.a.p[0], x.a.p[1]]);
 }

 /** ¿Puede ir derecho hacia `dir` los próximos metros (`l`, los que le quedan)? */
 private despejado(x: Interno, dir: Punto, l: number): boolean {
  const { p } = x.a;
  if (x.por) return this.recto(x, [p[0] + dir[0] * Math.min(l, 3), p[1] + dir[1] * Math.min(l, 3)]);
  for (let d = 0.4; d < Math.min(l, 3); d += 0.4) { const q: Punto = [p[0] + dir[0] * d, p[1] + dir[1] * d]; if (!libre(this.m, q) || estorbo(this.m, q, 0.3)) return false; }
  return true;
 }

 /** Se baja si te tiene al lado y no vas deprisa, si hay una reja en medio o si se ha atascado; se vuelve a subir si te alejas y la tiene a mano. */
 private subirOBajar(x: Interno, p: Punto, v: Punto, d: number) {
  const w = x.a.moto;
  if (!w || x.trepada) return;
  if (!w.montada) { if (lejos(x.a.p, w.p) < EN_MOTO.llega && this.leCompensa(x, d)) this.montarse(x); return; }
  const l = lejos(x.a.p, x.meta), k = Math.min(1, EN_MOTO.frena / (l || 1)), q: Punto = [x.a.p[0] + (x.meta[0] - x.a.p[0]) * k, x.a.p[1] + (x.meta[1] - x.a.p[1]) * k];
  const reja = cruzaValla(this.m, x.a.p, q);
  if (reja || x.atasco > EN_MOTO.atasco || (x.ve && d < AJUSTES.moto.baja && Math.hypot(v[0], v[1]) < AJUSTES.moto.quieto)) this.apearse(x);
 }

 /** Te has ido lejos y la moto le queda más cerca que tú, sin rejas por medio ni para ella ni para él. */
 private leCompensa(x: Interno, d: number): boolean {
  const w = x.a.moto!, l = lejos(x.a.p, w.p);
  return d > AJUSTES.moto.sube && l < d * 0.6 && seVe(this.m, x.a.p, w.p, 40, x.a.y, alturaSuelo(this.m, w.p)) && !cruzaValla(this.m, x.a.p, w.p) && !cruzaValla(this.m, x.a.p, x.meta);
 }

 private montarse(x: Interno) {
  const w = x.a.moto!;
  x.a = { ...x.a, p: [w.p[0], w.p[1]], v: [0, 0], rumbo: w.rumbo, moto: { ...w, montada: true } };
  x.atasco = x.rodeo = 0;
 }

 /** La moto se queda donde está, y él sigue a pie. */
 private apearse(x: Interno) {
  const { p, rumbo, moto } = x.a;
  if (!moto?.montada) return;
  x.a = { ...x.a, v: [0, 0], moto: { p: [p[0], p[1]], rumbo, montada: false } };
  x.atasco = x.rodeo = 0;
 }

 private conducir(x: Interno, dir: Punto, velocidad: number, dt: number) {
  const j = pasoRodar(this.m, x.a, dir, velocidad, RODADAS.moto, dt);
  x.a = { ...x.a, ...j, moto: { p: [j.p[0], j.p[1]], rumbo: j.rumbo, montada: true } };
 }

 /** La reja que le corta el paso hacia `dir`, si la tiene a mano y nadie la está trepando por ahí. */
 private reja(x: Interno, dir: Punto, l: number): Trepada | null {
  const { p } = x.a, k = Math.min(l, REJA);
  if (!cruzaValla(this.m, p, [p[0] + dir[0] * k, p[1] + dir[1] * k])) return null;
  const v = vallaDelante(this.m, p, Math.atan2(dir[0], dir[1]));
  return v && !this.m.peligro?.(v.a) && this.dos.every(o => o === x || !o.trepada || lejos(o.trepada.a, v.a) >= HUECO_REJA) ? v : null;
 }

 // ---------- en los tejados ----------

 /** ¿Está bien alto sobre la calle quien tiene ahí los pies? */
 private alta(p: Punto, y?: number): boolean { return y !== undefined && sobreLaCalle(this.m, p, y); }

 /** Desde un tejado a la altura `y`, ¿hay ahí otro al que pasar? Ni un alero ni más abajo de lo que luego podría trepar. */
 private pisa(p: Punto, y: number): boolean {
  const e = edificioBajo(this.m, p, y);
  return !!e && y - this.m.terreno.base(e) - e.altura <= AJUSTES.vertical.borde + 1e-6;
 }

 /** ¿Puede ir derecho por los tejados hasta `q`? */
 private recto({ a: { p, y } }: Interno, q: Punto): boolean {
  const d = lejos(p, q);
  for (let k = 0.4; k < d; k += 0.4) { const o: Punto = [p[0] + ((q[0] - p[0]) * k) / d, p[1] + ((q[1] - p[1]) * k) / d]; if (!this.pisa(o, y) || !libre(this.m, o, true, y)) return false; }
  return true;
 }

 /** Un paso a pie. De un tejado no sale: en el borde se para en seco. */
 private paso(x: Interno, o: Orden, dt: number): Jugador {
  const r = pasoJugador(this.m, x.a, o, dt);
  return !x.por || this.pisa(r.p, x.a.y) ? r : pasoJugador(this.m, { ...x.a, v: [0, 0] }, QUIETO, dt);
 }

 /** Hacia `dir` o, si por ahí se acaba el tejado, lo que menos se desvíe siguiendo el borde. */
 private porElTejado(x: Interno, dir: Punto): Punto {
  const { p, y } = x.a;
  for (const g of EN_TEJADO.giros) for (const s of g ? [x.lado, -x.lado] : [1]) {
   const c = Math.cos(g * s), k = Math.sin(g * s), u: Punto = [dir[0] * c - dir[1] * k, dir[0] * k + dir[1] * c];
   if (this.pisa([p[0] + u[0] * EN_TEJADO.mira, p[1] + u[1] * EN_TEJADO.mira], y)) return u;
  }
  return dir;
 }

 /** El borde que le corta el paso hacia `dir`, si lo puede trepar y nadie lo está trepando por ahí. */
 private borde(x: Interno, dir: Punto, l: number): Escalada | null {
  const { p, y, estado } = x.a, k = Math.min(l, 2 * EN_TEJADO.mira);
  if (estado !== 'suelo' || alturaPiso(this.m, [p[0] + dir[0] * k, p[1] + dir[1] * k], Infinity) - y <= AJUSTES.vertical.apoyo) return null;
  const b = bordeDelante(this.m, p, y, Math.atan2(dir[0], dir[1]));
  return b && this.dos.every(o => o === x || !o.trepada || lejos(o.trepada.a, b.a) >= HUECO_REJA) ? b : null;
 }

 /** Se echa a la escalera, si no baja nadie por ella ni la tiene delante otro que acaba de entrar. */
 private entrar(x: Interno, e: Escalera, sube: boolean): boolean {
  if (this.dos.some(({ a: { sube: s } }) => s?.e === e && (s.sube !== sube || s.t < EN_ESCALERA.detras))) return false;
  x.desde = { p: x.a.p, y: x.a.y };
  if (sube) x.por = { e, n: x.camino.length };
  x.a = { ...x.a, v: [0, 0], vy: 0, estado: 'suelo', t: 0, bufer: 0, sube: { e, sube, t: 0 } };
  x.atasco = x.rodeo = 0; x.ve = x.delante = false;
  return true;
 }

 /** Un paso por la escalera, al ritmo del jugador. Una vez en ella no se para, ni aturdido. */
 private subir(x: Interno, s: Subida, dt: number) {
  const { p, y, acaba } = pasoSubida(s, dt), giro = posturaSubida(s).rumbo - x.a.rumbo, rumbo = x.a.rumbo + Math.atan2(Math.sin(giro), Math.cos(giro)) * (1 - Math.exp(-dt / 0.1));
  // Se ha echado a ella a unos pasos: se arrima sin dar un salto.
  const k = x.desde ? 1 - suave(s.t / EN_ESCALERA.arrima) : 0, q = s.sube ? s.e.pie : s.e.arriba, yq = s.sube ? s.e.yPie : s.e.yArriba, d = x.desde ?? { p: q, y: yq };
  x.a = { ...x.a, p: [p[0] + (d.p[0] - q[0]) * k, p[1] + (d.p[1] - q[1]) * k], y: y + (d.y - yq) * k, rumbo, sube: acaba ? undefined : s };
  if (!acaba) return;
  x.mira = 0; x.desde = null;
  if (s.sube) this.intuir(s.e); else { x.camino.length = Math.min(x.camino.length, x.por!.n); x.por = null; }
 }

 /** Al llegar arriba adivinan hacia dónde echaste a andar desde la escalera, como en la calle al doblar una esquina: si no, bastaría con quitarse de en medio mientras suben. */
 private intuir(e: Escalera) {
  let k = this.saben, anda = 0;
  if (!enEscalera(this.m, this.rastro[k], this.alturas[k] ?? 0) && lejos(this.rastro[k], e.arriba) > 1 && lejos(this.rastro[k], e.pie) > 1) return;
  for (; k + 1 < this.rastro.length && anda <= CORRER * this.ritmo.intuye; k++) {
   const y = this.alturas[k + 1] ?? 0;
   if (y >= e.yArriba - AJUSTES.vertical.apoyo) anda += lejos(this.rastro[k], this.rastro[k + 1]); else if (anda || enEscalera(this.m, this.rastro[k + 1], y) !== e) break;
  }
  this.saben = k;
 }

 /** Por lo que saben de ti, ¿ibas hacia abajo? */
 private bajaba(visto?: boolean): boolean { const k = this.saben; return visto ? this.baja : k > 0 && (this.alturas[k] ?? 0) < (this.alturas[k - 1] ?? 0); }

 /** Los que están en una escalera, si por lo que saben de ti toca ir al revés, dan la vuelta todos a la vez. */
 private cambiarDeIdea(visto: boolean) {
  const p = visto ? this.jugador : this.rastro[this.saben], y = visto ? this.yAntes : this.alturas[this.saben];
  const alta = this.alta(p, y), en = alta ? enEscalera(this.m, p, y!) : null, l = alta ? escalerasA(this.m, p, y!) : [];
  for (const e of new Set(this.dos.flatMap(x => x.a.sube?.e ?? []))) {
   const suyos = this.dos.filter(x => x.a.sube?.e === e), ys = suyos.map(x => x.a.y);
   // En la misma escalera, hacia ti; si estás entre los dos, o en el aire, siguen como iban. Si ahí te perdieron, hacia donde ibas.
   const sube = en === e ? (!visto ? !this.bajaba() : y! > Math.max(...ys) ? true : y! < Math.min(...ys) ? false : null) : alta ? (l.length ? l.includes(e) : null) : false;
   if (sube !== null) for (const x of suyos) if (x.a.sube!.sube !== sube) { darMediaVuelta(x.a.sube!); x.desde = null; }
  }
 }

 /** Si está en un tejado, o tú lo estás, por dónde va: a la escalera, por ella o por los tejados. Devuelve false si le toca lo de siempre, por la calle. */
 private porLoAlto(x: Interno, i: number, p: Punto, v: Punto, d: number, velocidad: number, dt: number): boolean {
  const alta = this.alta(x.meta, x.yMeta) || (!!x.por && x.yMeta !== undefined && enTejado(this.m, x.meta, x.yMeta));
  const l = alta ? escalerasA(this.m, x.meta, x.yMeta!) : [], en = alta ? enEscalera(this.m, x.meta, x.yMeta!) : null;
  // Ya no hay que esperar ahí: lo que llevaba parado no era un atasco.
  if (x.espera && (!alta || l.length || d > AL_PIE)) { x.espera = false; x.atasco = 0; }
  if (!x.por && !alta) return false;
  if (x.a.sube || x.trepada) { this.correr(x, i, null, 0, dt); return true; }
  if (x.por) {
   const { e } = x.por;
   if (!alta || (l.length && !l.includes(e)) || (en === e && this.bajaba(x.ve) && x.yMeta! < x.a.y - AJUSTES.vertical.alcanceAlto)) { this.aLaEscalera(x, dt, velocidad); return true; }
   const meta = en ? e.arriba : x.meta;
   this.correr(x, i, (x.ve && !en) || lejos(x.a.p, meta) > LLEGAR ? meta : null, velocidad, dt);
   return true;
  }
  const montada = x.a.moto?.montada, rapidez = montada ? AJUSTES.moto.velocidad : velocidad;
  if (!l.length) {
   // Sin escalera: hasta la pared, y ahí espera mirando.
   if (x.atasco <= ATASCO_S || montada || d > AL_PIE) { this.subirOBajar(x, p, v, d); this.correr(x, i, x.meta, x.a.moto?.montada ? AJUSTES.moto.velocidad : velocidad, dt); if (x.rodeo > 0 && d <= AL_PIE && this.contraLaPared(x)) { x.rodeo = 0; x.atasco = 1; x.espera = true; } return true; }
   this.correr(x, i, null, 0, dt);
   x.a.rumbo = Math.atan2(x.meta[0] - x.a.p[0], x.meta[1] - x.a.p[1]);
   return true;
  }
  const e = l.reduce((a, b) => (lejos(b.pie, x.a.p) < lejos(a.pie, x.a.p) ? b : a)), falta = lejos(x.a.p, e.pie);
  if (montada && (falta < EN_ESCALERA.baja || x.atasco > EN_MOTO.atasco || cruzaValla(this.m, x.a.p, this.haciaElPie(x, e)))) this.apearse(x);
  if (falta <= AJUSTES.sigilo.alcance && !x.a.moto?.montada && !cruzaValla(this.m, x.a.p, e.pie)) {
   // Si ya vienes hacia abajo, te espera.
   if (!(en && this.bajaba(x.ve)) && this.entrar(x, e, true)) this.subir(x, x.a.sube!, dt); else this.correr(x, i, null, 0, dt);
   return true;
  }
  this.correr(x, i, this.haciaElPie(x, e), rapidez, dt);
  return true;
 }

 /** Hacia el pie de la escalera: derecho si lo ve; si no, por donde fuiste tú. */
 private haciaElPie(x: Interno, e: Escalera): Punto {
  if (seVe(this.m, x.a.p, e.pie, 60, x.a.y, e.yPie)) return e.pie;
  if (!x.guia || lejos(x.a.p, x.guia) < LLEGAR || x.mira === MIRAR_S) {
   x.guia = e.pie;
   for (let k = this.saben; k >= Math.max(0, this.saben - RECUERDAN); k--) if (!this.alta(this.rastro[k], this.alturas[k]) && this.alcanza(x.a, this.rastro[k], 30, this.alturas[k])) { x.guia = this.rastro[k]; break; }
  }
  return x.guia;
 }

 /** ¿Lo que tiene delante es un edificio? */
 private contraLaPared({ a: { p }, meta }: Interno): boolean {
  const l = lejos(p, meta) || 1, q: Punto = [p[0] + (meta[0] - p[0]) / l, p[1] + (meta[1] - p[1]) / l];
  return !libre(this.m, q) && libre(this.m, q, true, Infinity);
 }

 /** De vuelta a la calle: por donde vino hasta lo alto de su escalera, y abajo. */
 private aLaEscalera(x: Interno, dt: number, velocidad = ANDAR * 1.8) {
  const { e, n } = x.por!, s = x.a.sube;
  x.a.porra = Math.max(0, x.a.porra - 4 * dt); x.a.golpe = Math.max(0, x.a.golpe - 4 * dt);
  if (s) { if (s.sube) { darMediaVuelta(s); x.desde = null; } this.subir(x, s, dt); return; }
  if (lejos(x.a.p, e.arriba) <= AJUSTES.sigilo.alcance && Math.abs(x.a.y - e.yArriba) <= AJUSTES.vertical.apoyo) {
   if (this.entrar(x, e, false)) this.subir(x, x.a.sube!, dt); else this.correr(x, -1, null, 0, dt);
   return;
  }
  while (x.camino.length > n && lejos(x.a.p, x.camino[x.camino.length - 1]) < LLEGAR) x.camino.pop();
  const queda = x.camino.length > n;
  // Arriba no se queda nadie para siempre: si no llega de ninguna manera, aparece junto a la escalera.
  if (x.atasco > 2) { x.atasco = 0; if (queda) x.camino.pop(); else x.a = { ...x.a, p: [e.arriba[0], e.arriba[1]], y: e.yArriba, v: [0, 0], estado: 'suelo' }; }
  this.correr(x, -1, !queda || (lejos(x.a.p, e.arriba) < EN_TEJADO.recto && this.recto(x, e.arriba)) ? e.arriba : x.camino[x.camino.length - 1], velocidad, dt);
 }

 /** Una vez arriba no se para: aturdido o no, acaba de pasar. */
 private trepar(x: Interno, dt: number) {
  const t = x.trepada!, { p, y, acaba } = 'sube' in t ? pasoBorde(this.m, t, dt) : pasoTrepar(this.m, t, dt), giro = t.rumbo - x.a.rumbo;
  const rumbo = x.a.rumbo + Math.atan2(Math.sin(giro), Math.cos(giro)) * (1 - Math.exp(-dt / 0.06));
  x.a = { ...x.a, p: [p[0], p[1]], y, v: [0, 0], vy: 0, estado: 'suelo', t: 0, bufer: 0, rumbo, trepa: acaba ? undefined : avance(t) };
  x.atasco = x.rodeo = 0;
  if (acaba) x.trepada = null;
 }
}
