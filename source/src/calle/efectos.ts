// Los efectos grabados (assets/fx): cuándo suena cada uno, con qué fuerza y cada cuánto, para que no se repitan ni se pisen. Quien los hace sonar es Sonidos.
// La escena cuenta lo que pasa y aquí se decide. Cuentas puras, sin escena ni audio.
import { AJUSTES } from './ajustes.ts';

/** Los ficheros de assets/fx, preparados con herramientas/efectos.sh. */
export const MUESTRAS = ['cuerpo-a', 'cuerpo-b', 'seco', 'esquinazo-a', 'esquinazo-b', 'ohno', 'llamada', 'sirena', 'porra-a', 'porra-b', 'secreta', 'privado'] as const;
export type Muestra = (typeof MUESTRAS)[number];
/** `efecto`: un golpe suelto. `voz`: solo una a la vez, la nueva calla a la anterior. `sirena` y `rotor`: de 0 (nada) a 1, en cada fotograma. */
export type Altavoz = { efecto(m: Muestra, fuerza: number, tono?: number): void; voz(m: Muestra, fuerza?: number): void; callarVoz(): void; sirena(fuerza: number): void; rotor(fuerza: number): void; sonar(s: 'radio', fuerza: number, n?: number): void };

const { efectos: E, atropello: A } = AJUSTES;
const entre = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Lo fuerte que suena un coche al darte a `kmh`: apenas un toque si solo te aparta, y de ahí a todo cuando te mata. */
export const fuerzaDe = (kmh: number): number =>
 kmh < A.empujon ? E.roce * entre(kmh / A.empujon, 0.3, 1) : E.minimo + (1 - E.minimo) * entre((kmh - A.empujon) / (A.muerte - A.empujon), 0, 1);
/** Lo que se oye la sirena a `d` metros: con calor, desde más lejos. */
export const sirenaA = (d: number, calor = 0): number => Math.max(E.lejos, 1 / (1 + (d / (E.mitad * E.conCalor[calor])) ** 2));
/** Lo que se oye el rotor a `d` metros. */
export const rotorA = (d: number): number => 1 / (1 + (d / E.rotor.mitad) ** 2);

export class Efectos {
 private altavoz: () => Altavoz | null;
 private azar: () => number;
 private ahora: () => number;
 /** Cuándo sonó (o pasó) cada cosa por última vez, en segundos. */
 private ultima = new Map<string, number>();
 private turnos = new Map<string, number>();
 private golpes: number[] = [];
 private detenido = Infinity;
 private dados = 0;
 /** Cuándo vuelve a hablar la radio de la policía, y cuántas veces lo ha hecho. */
 private hablara = 0;
 private charlas = 0;
 /** La voz que suena es de quien está llamando: se corta con la llamada. */
 private deLlamada = false;

 constructor(altavoz: () => Altavoz | null, azar: () => number = Math.random, ahora: () => number = () => performance.now() / 1000) {
  this.altavoz = altavoz; this.azar = azar; this.ahora = ahora;
 }

 /** ¿Han pasado `s` segundos desde la última vez? Si sí, cuenta desde ahora. */
 private toca(que: string, s: number): boolean {
  const t = this.ahora();
  if (t - (this.ultima.get(que) ?? -Infinity) < s) return false;
  this.ultima.set(que, t);
  return true;
 }
 /** Una y otra, por turnos; la primera, a suertes. */
 private alterna(x: 'cuerpo' | 'esquinazo' | 'porra'): Muestra {
  const n = this.turnos.get(x) ?? (this.azar() < 0.5 ? 0 : 1);
  this.turnos.set(x, n + 1);
  return `${x}-${n % 2 ? 'b' : 'a'}`;
 }
 /** Un poco más grave o más agudo cada vez. */
 private tono(): number { return 0.94 + 0.12 * this.azar(); }
 private voz(m: Muestra, fuerza?: number) { this.deLlamada = false; this.altavoz()?.voz(m, fuerza); }

 /** Un coche (o un tren) te tira. */
 atropello(kmh: number): void { this.ultima.set('roce', this.ahora()); this.altavoz()?.efecto(this.alterna('cuerpo'), fuerzaDe(kmh), this.tono()); }
 /** Un coche te toca sin tirarte, en cada fotograma: suena al empezar, no mientras te lleva por delante. */
 roce(kmh: number): void {
  const t = this.ahora(), antes = this.ultima.get('roce') ?? -Infinity;
  this.ultima.set('roce', t);
  if (t - antes > 1 && kmh >= 2) this.altavoz()?.efecto(this.alterna('cuerpo'), fuerzaDe(Math.min(kmh, A.empujon - 0.1)), this.tono());
 }
 /** En bici o en patinete, contra algo: `pierde`, los m/s que se ha dejado de golpe. */
 pared(pierde: number): void {
  if (pierde >= E.choca && this.toca('pared', 0.6)) this.altavoz()?.efecto('seco', entre(pierde / 8, 0.35, 1), this.tono());
 }
 /** Les has dado esquinazo. */
 esquinazo(): void { if (this.toca('esquinazo', 5)) this.voz(this.alterna('esquinazo')); }
 /** Te tienen en el suelo desde hace `detenido` segundos: `golpes`, por dónde va la porra de cada uno (1, abajo). Con el segundo porrazo, el «oh, no». */
 porrazos(detenido: number, golpes: readonly number[]): void {
  if (detenido < this.detenido) { this.golpes = []; this.dados = 0; }
  this.detenido = detenido;
  golpes.forEach((g, k) => {
   if (g < 0.5 || (this.golpes[k] ?? 0) >= 0.5) return;
   this.altavoz()?.efecto(this.alterna('porra'), 0.8 + 0.2 * this.azar(), this.tono());
   if (++this.dados === 2) this.voz('ohno');
  });
  this.golpes = [...golpes];
 }
 /** Alguien se pone a llamar a la policía. `colado`: porque te ha visto en un sitio privado, y te lo dice; si no, solo a veces, para no machacar. */
 llaman(colado: boolean): void {
  if (colado) { if (!this.toca('privado', E.cadaPrivado)) return; this.voz('privado'); }
  else { if (this.azar() >= E.aVeces || !this.toca('llamada', E.cadaLlamada)) return; this.voz('llamada'); }
  this.deLlamada = true;
 }
 /** En cada fotograma: si alguien sigue al teléfono. Al colgar (o al dejarlo seco de un latazo) se calla. */
 alTelefono(si: boolean): void { if (!si && this.deLlamada) { this.deLlamada = false; this.altavoz()?.callarVoz(); } }
 /** El que paseaba era policía. */
 secreta(): void { this.voz('secreta'); }
 /** En cada fotograma: a cuántos metros viene la patrulla sobre ruedas; null, si no viene o ya se han bajado. */
 sirena(d: number | null, calor = 0): void { this.altavoz()?.sirena(d === null ? 0 : sirenaA(d, calor)); }
 /** En cada fotograma: a cuántos metros está el helicóptero; null, no hay. */
 rotor(d: number | null): void { this.altavoz()?.rotor(d === null ? 0 : rotorA(d)); }
 /** En cada fotograma: a cuántos metros está el policía de la patrulla más cercano, si vienen o te persiguen. Con calor se les oye la radio de vez en cuando. */
 radio(d: number | null, calor: number): void {
  const R = E.radio;
  if (d === null || calor < R.desde) return;
  const fuerza = 1 / (1 + (d / R.mitad) ** 2), t = this.ahora();
  if (fuerza < R.minimo || t < this.hablara) return;
  this.hablara = t + R.cada[0] + (R.cada[1] - R.cada[0]) * this.azar();
  this.altavoz()?.sonar('radio', fuerza, this.charlas++);
 }
}

type Rodando = { p: readonly [number, number]; sola?: boolean };
/** A cuántos metros de `p` está el vehículo de la patrulla que lleva la sirena: viniendo a por ti, o persiguiéndote en moto. null: ninguno. */
export function lejosSirena(e: { fase: string; coche: Rodando | null; motos: readonly Rodando[] | null } | undefined, p: readonly [number, number]): number | null {
 if (!e || (e.fase !== 'aviso' && e.fase !== 'persecucion')) return null;
 const van = e.motos ? e.motos.filter(w => !w.sola) : e.fase === 'aviso' && e.coche ? [e.coche] : [];
 return van.length ? Math.min(...van.map(w => Math.hypot(w.p[0] - p[0], w.p[1] - p[1]))) : null;
}
/** A cuántos metros de `p` está el policía de la patrulla más cercano, venga o te persiga. null: ninguno, o es un secreta, que no lleva radio. */
export function lejosRadio(e: { fase: string; secreta: boolean; agentes: readonly Rodando[]; coche: Rodando | null; motos: readonly Rodando[] | null } | undefined, p: readonly [number, number]): number | null {
 if (!e || e.secreta || (e.fase !== 'aviso' && e.fase !== 'persecucion')) return null;
 const van = e.agentes.length ? e.agentes : e.motos ?? (e.coche ? [e.coche] : []);
 return van.length ? Math.min(...van.map(w => Math.hypot(w.p[0] - p[0], w.p[1] - p[1]))) : null;
}
/** A cuántos metros de quien está en `p`, con los pies a la altura `y`, vuela el helicóptero. null: no hay. */
export function lejosRotor(e: { helicoptero: { p: readonly [number, number]; y: number } | null } | undefined, p: readonly [number, number], y: number): number | null {
 const h = e?.helicoptero;
 return h ? Math.hypot(h.p[0] - p[0], h.y - y, h.p[1] - p[1]) : null;
}
