// El sonido del juego, con Web Audio. Lo de la mochila, el spray y los trenes se sintetiza, y los golpes, las voces y la sirena son ficheros (assets/fx) que se
// descargan al despertar; cuándo suenan lo dice efectos.ts. Todo sale por un limitador, para que nada se dispare al juntarse. Sintetizado: el paso (con las latas de la mochila, si lleva más de una), el roce de sacar y guardar
// la lata, la bolita al agitarla, el clic del tapón y el siseo del spray. Hay un solo AudioContext, que no se crea hasta el primer toque
// o la primera tecla; calla con la pestaña oculta y con el silencio puesto, que se recuerda.
import { AJUSTES } from './ajustes.ts';
import { type Altavoz, type Muestra, MUESTRAS } from './efectos.ts';

export type Sonido = 'suela' | 'paso' | 'lleno' | 'asienta' | 'sacar' | 'guardar' | 'bolita' | 'clic' | 'lanza' | 'golpe' | 'rueda' | 'puertas' | 'pitido' | 'aire' | 'radio' | 'hoja';
/** Dónde se recuerda el silencio: aparte de lo pintado y lo pegado (estrato.v2:…), que no se toca. */
export const CLAVE_SILENCIO = 'agua.silencio';
const { sonido: S, efectos: E } = AJUSTES;
/** El limitador: de TECHO dB no pasa casi nada. El navegador sube por su cuenta lo que sale de él ((techo a plena escala)^0,6): `COMPENSA` lo deja como entró. */
const TECHO = -8, RAZON = 20, COMPENSA = Math.pow(10, (0.6 * TECHO * (1 - 1 / RAZON)) / 20);
const traerDeLaWeb = async (m: Muestra): Promise<ArrayBuffer> => {
 const r = await fetch(new URL(`assets/fx/${m}.mp3`, document.baseURI));
 if (!r.ok) throw new Error(`${m}: ${r.status}`);
 return r.arrayBuffer();
};

/** Cómo suena el spray con una boquilla de `grosor` mm: más agudo y estrecho la fina, más grave, ancho y fuerte la ancha. */
export function siseoDe(grosor: number): { hz: number; q: number; fuerza: number } {
 const [fina, , ancha] = AJUSTES.boquillas.map(b => b.grosor), k = Math.max(0, Math.min(1, Math.log(grosor / fina) / Math.log(ancha / fina)));
 return { hz: S.siseo.fina * Math.pow(S.siseo.ancha / S.siseo.fina, k), q: 2.4 - 1.4 * k, fuerza: 0.55 + 0.45 * k };
}
/** Lo fuerte que suena un paso a `v` m/s: nada parado, a medias andando y del todo corriendo. */
export const golpeDe = (v: number): number => (v < 0.3 ? 0 : Math.max(0.25, Math.min(1, v / 7)));

/** Cómo suena una pisada con `latas` en la mochila: el metal es de dos que se tocan; con una o ninguna queda la suela. */
export const pasoDe = (latas: number): Sonido => (latas < 2 ? 'suela' : latas < 3 ? 'paso' : 'lleno');

type Almacen = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;

export class Sonidos implements Altavoz {
 private ctx: AudioContext | null = null;
 private salida: GainNode | null = null;
 private ruido: AudioBuffer | null = null;
 private spray: { fuente: AudioBufferSourceNode; filtro: BiquadFilterNode; gana: GainNode } | null = null;
 private tren: Sonidos['spray'] = null;
 private aspas: { fuente: AudioBufferSourceNode; pulso: OscillatorNode; gana: GainNode } | null = null;
 private rocia = 0;
 /** Por cuánto se multiplica lo que suena en `sonar`. */
 private sube = 1;
 private muestras = new Map<Muestra, AudioBuffer>();
 /** Cuándo se pidió cada una por última vez (s del reloj del sonido); Infinity, mientras llega. */
 private pedidas = new Map<Muestra, number>();
 /** Cuando están todas (o han fallado). */
 cargadas: Promise<unknown> | null = null;
 private traer: (m: Muestra) => Promise<ArrayBuffer>;
 private hablando: { fuente: AudioBufferSourceNode; gana: GainNode } | null = null;
 private ulula: { fuente: AudioBufferSourceNode; gana: GainNode } | null = null;
 private callado: boolean;
 private almacen: Almacen;
 private crear: () => AudioContext;
 private oculta: () => boolean;
 private enDiferido: boolean;

 /** `crear`, `almacen` y `oculta` se pueden dar desde fuera (las pruebas); si no, los del navegador. `enDiferido`: el contexto no suena en vivo, se graba (OfflineAudioContext). `traer`: de dónde sale cada fichero. */
 constructor(o: { crear?: () => AudioContext; almacen?: Almacen; oculta?: () => boolean; enDiferido?: boolean; traer?: (m: Muestra) => Promise<ArrayBuffer> } = {}) {
  this.traer = o.traer ?? traerDeLaWeb;
  this.enDiferido = !!o.enDiferido;
  this.crear = o.crear ?? (() => new AudioContext());
  this.oculta = o.oculta ?? (() => document.hidden);
  let a: Almacen = null;
  try { a = o.almacen !== undefined ? o.almacen : localStorage; } catch { /* sin permiso para guardar: no se recuerda */ }
  this.almacen = a;
  let guardado: string | null = null;
  try { guardado = a?.getItem(CLAVE_SILENCIO) ?? null; } catch { /* como si no hubiera nada */ }
  this.callado = guardado === '1';
 }

 get silencio(): boolean { return this.callado; }

 /** El primer toque o la primera tecla: desde aquí puede sonar. Llamarlo más veces no hace nada (ni otro AudioContext). */
 despertar(): void {
  if (this.callado) return;
  if (!this.ctx) {
   try { this.ctx = this.crear(); } catch { return; } // sin Web Audio no suena, y nada más
   const c = this.ctx, n = c.sampleRate;
   this.salida = c.createGain();
   this.salida.gain.value = S.volumen;
   const limite = c.createDynamicsCompressor(), compensa = c.createGain();
   limite.threshold.value = TECHO; limite.knee.value = 0; limite.ratio.value = RAZON; limite.attack.value = 0.002; limite.release.value = 0.12;
   compensa.gain.value = COMPENSA;
   this.salida.connect(limite).connect(compensa).connect(c.destination);
   this.cargadas = Promise.all(MUESTRAS.map(m => this.cargar(m)));
   // Un segundo de ruido blanco: de él salen el siseo, el roce y el golpe de cada cosa.
   this.ruido = c.createBuffer(1, n, n);
   const d = this.ruido.getChannelData(0);
   let x = 22222;
   for (let i = 0; i < n; i++) { x = (x * 16807) % 2147483647; d[i] = x / 1073741823.5 - 1; }
  }
  this.alVer();
 }

 /** Con la pestaña oculta (o en silencio) el reloj del sonido se para; al volver, sigue. */
 alVer(): void {
  const c = this.ctx;
  if (!c) return;
  if (this.enDiferido) return;
  if (this.oculta() || this.callado) { this.cortar(); this.pararTren(); this.pararRotor(); this.sirena(0); if (this.callado) this.callarVoz(); if (c.state === 'running') void c.suspend(); } else if (c.state === 'suspended') void c.resume();
 }

 /** Pone o quita el silencio, y lo recuerda. */
 silenciar(si: boolean): void {
  this.callado = si;
  try { if (si) this.almacen?.setItem(CLAVE_SILENCIO, '1'); else this.almacen?.removeItem(CLAVE_SILENCIO); } catch { /* no se recuerda */ }
  if (si) this.alVer(); else this.despertar();
 }

 private get suena(): boolean { return !!this.ctx && !this.callado && !this.oculta() && (this.enDiferido || this.ctx.state === 'running'); }

 /** Un golpe de ruido filtrado que se apaga: `hz` puede ir de una nota a otra (el roce). `sube`: lo que tarda en llegar a lo más fuerte. */
 private soplo(t: number, dura: number, hz: number | [number, number], q: number, fuerza: number, tipo: BiquadFilterType = 'bandpass', sube = Math.min(0.012, dura / 4)): void {
  const c = this.ctx!, f = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), [de, a] = typeof hz === 'number' ? [hz, hz] : hz;
  f.buffer = this.ruido; f.loop = true;
  b.type = tipo; b.Q.value = q;
  b.frequency.setValueAtTime(de, t); b.frequency.exponentialRampToValueAtTime(a, t + dura);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(fuerza * this.sube, t + sube); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  f.connect(b).connect(g).connect(this.salida!);
  f.start(t, (t * 7.3) % 0.8); f.stop(t + dura + 0.02);
 }
 /** Una nota que se apaga enseguida: el metal de una lata. */
 private tin(t: number, hz: number, dura: number, fuerza: number): void {
  const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * 0.985, t + dura);
  g.gain.setValueAtTime(fuerza * this.sube, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  o.connect(g).connect(this.salida!);
  o.start(t); o.stop(t + dura + 0.02);
 }

 /** La radio de un policía: se abre con un chasquido, alguien dice algo que no se entiende (una voz grave pasada por un altavoz pequeño, sílaba a sílaba) y se cierra con un pitido y un soplido. `n`: cuál, para que no diga siempre lo mismo. */
 private hablar(t: number, fuerza: number, n: number): void {
  const c = this.ctx!, vario = (k: number) => { const x = Math.sin((n + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  this.soplo(t, 0.05, 2300, 0.8, 0.5 * fuerza);
  const o = c.createOscillator(), boca = c.createBiquadFilter(), altavoz = c.createBiquadFilter(), g = c.createGain(), silabas = 5 + Math.floor(vario(0) * 4);
  o.type = 'sawtooth'; boca.type = 'bandpass'; boca.Q.value = 3; altavoz.type = 'highpass'; altavoz.frequency.value = 450;
  g.gain.setValueAtTime(0.0001, t);
  let en = t + 0.08;
  for (let k = 1; k <= silabas; k++) {
   const dura = 0.08 + 0.09 * vario(k), hasta = en + dura;
   o.frequency.setValueAtTime(105 + 45 * vario(k + 20) - 3 * k, en);
   boca.frequency.setValueAtTime(700 + 1100 * vario(k + 40), en); boca.frequency.exponentialRampToValueAtTime(700 + 1100 * vario(k + 60), hasta);
   g.gain.exponentialRampToValueAtTime(0.9 * fuerza, en + 0.02); g.gain.setValueAtTime(0.9 * fuerza, hasta - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, hasta);
   if (vario(k + 80) < 0.4) this.soplo(hasta - 0.02, 0.05, 2600, 1.2, 0.3 * fuerza); // una ese
   en = hasta + (vario(k + 100) < 0.25 ? 0.12 : 0.015);
  }
  o.connect(boca).connect(altavoz).connect(g).connect(this.salida!);
  o.start(t); o.stop(en + 0.02);
  this.soplo(t + 0.05, en - t, 1500, 0.7, 0.07 * fuerza); // el fondo de la emisora
  this.tin(en + 0.04, 1050, 0.11, 0.25 * fuerza);
  this.soplo(en + 0.15, 0.14, 1900, 0.7, 0.45 * fuerza);
 }

 /** Un sonido suelto. `fuerza`, de 0 a 1 (los pasos: golpeDe). `n`: cuál de la serie, para que no suenen todos iguales. */
 sonar(s: Sonido, fuerza = 1, n = 0): void {
  if (!this.suena || fuerza <= 0) return;
  this.sube = s === 'puertas' || s === 'pitido' || s === 'radio' ? 1 : S.gestos; // los trenes ya se oyen
  const t = this.ctx!.currentTime + 0.005, vario = 1 + 0.07 * Math.sin(n * 2.4);
  if (s === 'suela') this.soplo(t, S.suela.dura, S.suela.hz * vario, 0.7, S.suela.fuerza * fuerza, 'lowpass');
  else if (s === 'paso' || s === 'lleno' || s === 'asienta') {
   // Las latas, apretadas en la mochila: un solo golpe seco y sordo, con un toque de metal que no llega a sonar como nota.
   const f = S.paso.fuerza * fuerza * (s === 'lleno' ? S.lleno.paso : s === 'asienta' ? S.asienta : 1);
   this.soplo(t, S.paso.dura, S.paso.hz * vario, 0.9, f);
   this.tin(t, 1300 * vario, 0.012, 0.12 * f);
   // Con tres pesa más: el mismo golpe con algo de grave debajo, no más fuerte.
   if (s === 'lleno') this.soplo(t, S.lleno.dura, S.lleno.hz * vario, 0.9, S.lleno.fuerza * fuerza);
  } else if (s === 'sacar' || s === 'guardar') {
   // La tela de la mochila: un roce que sube al sacar y baja al guardar, y la lata que toca a las otras.
   this.soplo(t, 0.2, s === 'sacar' ? [700, 2600] : [2400, 600], 0.9, 0.8);
   this.tin(t + (s === 'sacar' ? 0.02 : 0.17), 2700, 0.05, 0.12);
  } else if (s === 'bolita') {
   // La bolita contra el fondo de la lata: seca, con el eco corto del bote medio lleno.
   this.soplo(t, 0.03, 2100 * vario, 5, 1.6);
   this.tin(t, 1250 * vario, 0.045, 0.35);
  } else if (s === 'lanza') {
   // El brazo que la tira: un soplo que sube.
   this.soplo(t, 0.16, [500, 1900], 0.8, 0.5);
  } else if (s === 'golpe' || s === 'rueda') {
   // La lata da en alguien (hueco, sordo y con su nota) o en el suelo (rebota dos veces, más fina).
   const da = s === 'golpe';
   this.soplo(t, da ? 0.09 : 0.04, da ? 420 : 1500, 1.4, da ? 1.6 : 0.7);
   this.tin(t, da ? 880 : 2500, da ? 0.16 : 0.06, da ? 0.4 : 0.2);
   this.tin(t + (da ? 0.012 : 0.14), da ? 1330 : 2900, da ? 0.1 : 0.05, da ? 0.2 : 0.12);
  } else if (s === 'hoja') {
   // Una hoja que se pasa: se despega de la esquina, el papel cruje al doblarse y cae detrás con un golpe de aire.
   this.soplo(t, 0.05, [5200 * vario, 3400], 1.1, 0.5 * fuerza, 'highpass');
   this.soplo(t + 0.05, 0.34, [1500 * vario, 4600], 0.7, 0.75 * fuerza);
   for (let k = 0; k < 4; k++) this.soplo(t + 0.09 + k * 0.06 + 0.012 * Math.sin(n + k * 3), 0.022, 3000 + 900 * Math.sin(n * 1.7 + k * 2.3), 2.2, 0.55 * fuerza);
   this.soplo(t + 0.42, 0.08, [1100, 420], 0.8, 0.8 * fuerza, 'lowpass');
  } else if (s === 'puertas') {
   // Las puertas del tren: el aire y las hojas que corren.
   this.soplo(t, 0.35, [2600, 900], 0.8, 0.5 * fuerza);
   this.soplo(t + 0.3, 0.7, [260, 180], 1.2, 0.7 * fuerza);
  } else if (s === 'pitido') {
   // Van a cerrarse: tres avisos cortos.
   for (let k = 0; k < 3; k++) this.tin(t + k * 0.24, 1180, 0.15, 0.3 * fuerza);
   this.soplo(t + 0.75, 0.6, [180, 260], 1.2, 0.7 * fuerza);
  } else if (s === 'radio') {
   this.hablar(t, S.radio * fuerza, n);
  } else if (s === 'aire') {
   // El vacío al otro lado del borde: una racha que llega poco a poco y se va, con un silbido fino por encima.
   this.soplo(t, 1.1, [260, 620], 0.8, 0.45 * fuerza, 'bandpass', 0.35);
   this.soplo(t + 0.15, 0.8, [900, 1500], 2.5, 0.12 * fuerza, 'bandpass', 0.3);
  } else {
   // El tapón: sale y entra.
   this.soplo(t, 0.012, 3800, 1.5, 0.45, 'highpass');
   this.soplo(t + 0.09, 0.016, 2600, 2, 0.6);
   this.tin(t + 0.09, 1500, 0.03, 0.1);
  }
 }

 /** El siseo del spray mientras se pinta con una boquilla de `grosor` mm; 0 lo corta. Se puede llamar en cada fotograma. */
 rociar(grosor: number): void {
  if (grosor === this.rocia) return;
  if (!grosor || !this.suena) { this.cortar(); return; }
  const c = this.ctx!, t = c.currentTime, x = siseoDe(grosor);
  if (!this.spray) {
   const fuente = c.createBufferSource(), filtro = c.createBiquadFilter(), gana = c.createGain();
   fuente.buffer = this.ruido; fuente.loop = true;
   filtro.type = 'bandpass';
   gana.gain.setValueAtTime(0.0001, t);
   fuente.connect(filtro).connect(gana).connect(this.salida!);
   fuente.start(t);
   this.spray = { fuente, filtro, gana };
  }
  this.rocia = grosor;
  this.spray.filtro.frequency.setTargetAtTime(x.hz, t, 0.01); this.spray.filtro.Q.setTargetAtTime(x.q, t, 0.01);
  this.spray.gana.gain.setTargetAtTime(S.siseo.fuerza * x.fuerza, t, 0.012);
 }
 /** El rodar de los trenes, de 0 (nada) a 1. Se puede llamar en cada fotograma. */
 traqueteo(fuerza: number): void {
  if (fuerza < 0.01 || !this.suena) { this.pararTren(); return; }
  const c = this.ctx!, t = c.currentTime;
  if (!this.tren) {
   const fuente = c.createBufferSource(), filtro = c.createBiquadFilter(), gana = c.createGain();
   fuente.buffer = this.ruido; fuente.loop = true;
   filtro.type = 'lowpass'; filtro.Q.value = 1.1;
   gana.gain.setValueAtTime(0.0001, t);
   fuente.connect(filtro).connect(gana).connect(this.salida!);
   fuente.start(t);
   this.tren = { fuente, filtro, gana };
  }
  this.tren.filtro.frequency.setTargetAtTime(110 + 420 * fuerza, t, 0.08);
  this.tren.gana.gain.setTargetAtTime(1.3 * fuerza, t, 0.08);
 }
 private pararTren(): void {
  const s = this.tren;
  this.tren = null;
  if (!s || !this.ctx) return;
  const t = this.ctx.currentTime;
  s.gana.gain.cancelScheduledValues(t); s.gana.gain.setTargetAtTime(0, t, 0.05);
  s.fuente.stop(t + 0.4);
 }

 /** El rotor del helicóptero, de 0 (nada) a 1: ruido grave que sube y baja con cada pala. Se puede llamar en cada fotograma. */
 rotor(fuerza: number): void {
  if (fuerza < 0.01 || !this.suena) { this.pararRotor(); return; }
  const c = this.ctx!, t = c.currentTime, R = E.rotor;
  if (!this.aspas) {
   const fuente = c.createBufferSource(), filtro = c.createBiquadFilter(), corte = c.createGain(), pulso = c.createOscillator(), hondo = c.createGain(), gana = c.createGain();
   fuente.buffer = this.ruido; fuente.loop = true;
   filtro.type = 'lowpass'; filtro.frequency.value = R.hz; filtro.Q.value = 0.9;
   pulso.type = 'sawtooth'; pulso.frequency.value = R.palas;
   corte.gain.value = 0.5; hondo.gain.value = 0.45;
   gana.gain.setValueAtTime(0.0001, t);
   pulso.connect(hondo).connect(corte.gain);
   fuente.connect(filtro).connect(corte).connect(gana).connect(this.salida!);
   fuente.start(t); pulso.start(t);
   this.aspas = { fuente, pulso, gana };
  }
  this.aspas.gana.gain.setTargetAtTime(R.volumen * fuerza, t, 0.12);
 }
 private pararRotor(): void {
  const s = this.aspas;
  this.aspas = null;
  if (!s || !this.ctx) return;
  const t = this.ctx.currentTime;
  s.gana.gain.cancelScheduledValues(t); s.gana.gain.setTargetAtTime(0, t, 0.08);
  s.fuente.stop(t + 0.5); s.pulso.stop(t + 0.5);
 }

 /** Se suelta: el siseo se apaga en un momento, sin chasquido. */
 private cortar(): void {
  const s = this.spray;
  this.spray = null; this.rocia = 0;
  if (!s || !this.ctx) return;
  const t = this.ctx.currentTime;
  s.gana.gain.cancelScheduledValues(t); s.gana.gain.setTargetAtTime(0, t, 0.012);
  s.fuente.stop(t + 0.1);
 }

 // ---------- los ficheros ----------

 /** La que no llega (sin cobertura, por ejemplo) no suena, y se vuelve a pedir cuando haga falta. */
 private async cargar(m: Muestra): Promise<void> {
  const c = this.ctx!;
  this.pedidas.set(m, Infinity);
  try { this.muestras.set(m, await c.decodeAudioData(await this.traer(m))); } catch { this.pedidas.set(m, c.currentTime); }
 }
 private lanzar(m: Muestra, fuerza: number, tono = 1, vuelta = false): { fuente: AudioBufferSourceNode; gana: GainNode } | null {
  const b = this.muestras.get(m);
  if (!this.suena || fuerza <= 0) return null;
  if (!b) { if (this.ctx!.currentTime - this.pedidas.get(m)! > 10) void this.cargar(m); return null; }
  const c = this.ctx!, fuente = c.createBufferSource(), gana = c.createGain();
  fuente.buffer = b;
  fuente.playbackRate.value = tono;
  gana.gain.value = E.volumen[m] * fuerza;
  // El fichero trae un trozo de más a cada lado: da la vuelta por dentro, donde no hay silencio.
  if (vuelta) { fuente.loop = true; fuente.loopStart = 0.2; fuente.loopEnd = 0.2 + E.vuelta; }
  fuente.connect(gana).connect(this.salida!);
  fuente.start(c.currentTime, vuelta ? 0.2 : 0);
  return { fuente, gana };
 }
 private apagar(x: { fuente: AudioBufferSourceNode; gana: GainNode } | null, s: number): void {
  if (!x || !this.ctx) return;
  const t = this.ctx.currentTime;
  x.gana.gain.cancelScheduledValues(t); x.gana.gain.setTargetAtTime(0, t, s / 4);
  x.fuente.stop(t + s);
 }
 /** Un golpe grabado. `tono`: más grave (menos de 1) o más agudo. */
 efecto(m: Muestra, fuerza: number, tono = 1): void { this.lanzar(m, fuerza, tono); }
 /** Una voz o una sintonía: la que sonara se calla. */
 voz(m: Muestra, fuerza = 1): void {
  this.callarVoz();
  const x = this.hablando = this.lanzar(m, fuerza);
  if (x) x.fuente.onended = () => { if (this.hablando === x) this.hablando = null; };
 }
 callarVoz(): void { this.apagar(this.hablando, 0.5); this.hablando = null; }
 /** La sirena, de 0 (nada) a 1. Se puede llamar en cada fotograma. */
 sirena(fuerza: number): void {
  if (fuerza <= 0 || !this.suena) { this.apagar(this.ulula, 0.6); this.ulula = null; return; }
  // Entra desde nada: no arranca de golpe.
  if (!this.ulula) { this.ulula = this.lanzar('sirena', 0.01, 1, true); if (!this.ulula) return; }
  this.ulula.gana.gain.setTargetAtTime(E.volumen.sirena * fuerza, this.ctx!.currentTime, 0.15);
 }

 destruir(): void { this.cortar(); this.pararTren(); this.pararRotor(); this.sirena(0); this.callarVoz(); void this.ctx?.close(); this.ctx = null; }
}
