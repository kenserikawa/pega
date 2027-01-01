// Lo que se cuenta a los demás del recorrido propio, y de la policía que se tiene encima: se graba entero y se manda de tarde en
// tarde, en un solo mensaje.
import { escribirPolicia, MAX_POLIS, type Fase, type Hace, type Ocupa, type PoliciaViaja } from '../../comun/policia.ts';
import { type Con, escribirRuta, MAX_MUESTRAS, type Muestra, type Tramo } from '../../comun/recorrido.ts';
import type { Foto } from './fotoPolicia.ts';

const ERROR = 0.05, ERROR_RUMBO = 0.1; // m y rad que se pueden perder al quitar muestras
const MOVERSE = 0.01, GIRARSE = 0.02;  // por debajo, se está quieto
const CORTE_MS = 1000;                 // sin apuntar nada este rato (pestaña congelada), lo de en medio no se sabe
/** El ritmo de quien huye, en segundos. */
export const DEPRISA = 0.5;
/** Al frenar el ritmo, lo que se conserva el de antes por cada segundo de diferencia (ms): a los demás les da tiempo a verlo más por detrás. */
const COLA_MS = 4000;

const MIRAR = 50;                      // milirradianes: señalando, mover menos la mirada no se cuenta
const giro = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
/** A dónde se señala, [giro, alto] en milirradianes (emotes.ts). */
export type Mira = [number, number];
const otraMira = (a: Mira | null, b: Mira | null) => !!b && (!a || Math.abs(b[0] - a[0]) > MIRAR || Math.abs(b[1] - a[1]) > MIRAR);
const igual = (a: Muestra, b: Muestra) =>
 a.gesto === b.gesto && giro(a.rumbo, b.rumbo) < GIRARSE && Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) < MOVERSE;

/** Quita las muestras que se adivinan por las de al lado, con `k` veces el error permitido. */
function resumir<N extends string>(m: readonly Con<N>[], k: number): Con<N>[] {
 const quedan = new Set([0, m.length - 1]), porVer: [number, number][] = [[0, m.length - 1]];
 for (let par = porVer.pop(); par; par = porVer.pop()) {
  const [i, j] = par, a = m[i], b = m[j];
  let peor = 1, cual = -1;
  for (let n = i + 1; n < j; n++) {
   const q = m[n], u = (q.t - a.t) / (b.t - a.t), vuelta = Math.atan2(Math.sin(b.rumbo - a.rumbo), Math.cos(b.rumbo - a.rumbo));
   if (q.gesto !== a.gesto) { cual = n; break; } // ahí empieza otro gesto
   const e = Math.max(Math.hypot(a.x + (b.x - a.x) * u - q.x, a.y + (b.y - a.y) * u - q.y, a.z + (b.z - a.z) * u - q.z) / (ERROR * k), giro(a.rumbo + vuelta * u, q.rumbo) / (ERROR_RUMBO * k));
   if (e > peor) { peor = e; cual = n; }
  }
  if (cual < 0) continue;
  quedan.add(cual);
  porVer.push([i, cual], [cual, j]);
 }
 return m.filter((_, i) => quedan.has(i));
}

/** Las que hay que mandar: las justas y, si aún son demasiadas, con más error. */
function lasJustas<N extends string>(m: readonly Con<N>[]): Con<N>[] {
 let r = resumir(m, 1);
 for (let k = 2; r.length > MAX_MUESTRAS && k < 1000; k *= 2) r = resumir(m, k);
 return r.length > MAX_MUESTRAS ? r.slice(-MAX_MUESTRAS) : r;
}

/** Un mensaje: `cada`, el ritmo al que se va a seguir. `mira`: a dónde se señala, si se acaba señalando. */
export type Recorrido = { tramo: Tramo; cada: number; policia?: PoliciaViaja; mira?: Mira };
type Pistas<N extends string> = Map<number, Con<N>[]>;

/** Añade a cada pista dónde está ahora. */
function seguir<N extends string>(pistas: Pistas<N>, ahora: readonly (Omit<Con<N>, 't'> & { id: number })[], t: number): void {
 for (const { id, x, y, z, rumbo, gesto } of ahora) {
  const l = pistas.get(id), q = { t, x, y, z, rumbo, gesto };
  if (l) l.push(q); else pistas.set(id, [q]);
 }
}
/** Tras mandarlas: de las que siguen queda la última muestra, y las demás se olvidan. */
function cortar<N extends string>(pistas: Pistas<N>, t: number): void {
 for (const [id, l] of pistas) if (l[l.length - 1].t === t) pistas.set(id, l.slice(-1)); else pistas.delete(id);
}

export class Grabador {
 /** Cada cuántos segundos se manda; 0, nunca. */
 private cada = 0;
 /** Hay que decir ya dónde se está, aunque se esté quieto. */
 private avisar = false;
 /** Hasta cuándo se sigue deprisa tras frenar: `null`, no se sigue; `Infinity`, desde la próxima muestra. */
 private cola: number | null = null;
 /** El ritmo de esa cola. */
 private deAntes = DEPRISA;
 /** Se va deprisa sin esperar a que lo diga el servidor, mientras haya policía o hasta que diga otra cosa. */
 private prisa = false;
 /** Desde lo último que se mandó o, si se está quieto, solo la de ahora. */
 private hechas: Muestra[] = [];
 private polis: Pistas<Hace> = new Map();
 private vehiculos: Pistas<Ocupa> = new Map();
 private clases = new Map<number, 'coche' | 'moto'>();
 private fase: Fase = 'vuelta';
 private secreta = false;
 /** Los demás creen que hay policía. */
 private contada = false;
 /** A dónde se señalaba en lo último que se mandó; null si no se señalaba. */
 private mirada: Mira | null = null;

 ritmo(cada: number): void {
  if (this.prisa) { this.prisa = false; if (this.cada) this.cada = DEPRISA; }
  if (!this.cada && cada) this.avisar = true;
  if (!cada) { this.olvidar(); this.contada = false; }
  const iba = this.cola === null ? this.cada : Math.min(this.cada, this.deAntes);
  if (!cada || !iba || cada <= iba) this.cola = null;
  else if (cada !== this.cada) { this.cola = Infinity; this.deAntes = iba; }
  this.cada = cada;
 }

 /** Te acaban de echar un policía: que los demás lo vean cuanto antes. */
 deprisa(): void { this.prisa = this.cada > 0; }

 private olvidar() {
  this.hechas = [];
  this.polis.clear();
  this.vehiculos.clear();
 }

 /** Se llama cada 100 ms. `foto`: la policía que se tiene encima. `mira`: a dónde se señala ahora. Devuelve lo que hay que mandar ya, o null. */
 apuntar(m: Muestra, foto: Foto | null = null, mira: Mira | null = null): Recorrido | null {
  if (m.gesto !== 'senala') mira = null;
  if (!this.cada) return null;
  const antes = this.hechas.at(-1);
  if (antes && m.t <= antes.t) return null;
  if (antes && m.t - antes.t > CORTE_MS) {
   this.avisar ||= this.hechas.length > 1 || !igual(antes, m);
   this.olvidar();
  }
  if (this.cola === Infinity) this.cola = m.t + (this.cada - this.deAntes) * COLA_MS;
  else if (this.cola !== null && m.t > this.cola) this.cola = null;
  // Aparece o desaparece la policía: se dice ya.
  const cambia = !!foto !== this.contada;
  if (foto) {
   this.fase = foto.fase;
   this.secreta = foto.secreta;
   for (const v of foto.vehiculos) this.clases.set(v.id, v.clase);
   seguir(this.polis, foto.polis, m.t);
   seguir(this.vehiculos, foto.vehiculos, m.t);
  }
  if (this.prisa && (!foto || foto.fase === 'vuelta')) { this.prisa = false; this.cola = Infinity; this.deAntes = DEPRISA; }
  if (this.avisar) {
   this.avisar = false;
   this.hechas = [m];
   return this.mandar(m, foto, mira);
  }
  // Quieto, pero señalando a otro sitio: es moverse, y se cuenta al ritmo de siempre.
  if (!foto && !cambia && this.hechas.length <= 1 && (!antes || igual(antes, m)) && !otraMira(this.mirada, mira)) {
   // la posición se queda la de antes: así, moviéndose muy despacio, acaba notándose
   this.hechas = [antes ? { ...antes, t: m.t } : m];
   return null;
  }
  this.hechas.push(m);
  return cambia || m.t - this.hechas[0].t >= (this.prisa ? DEPRISA : this.cola === null ? this.cada : this.deAntes) * 1000 ? this.mandar(m, foto, mira) : null;
 }

 private mandar(m: Muestra, foto: Foto | null, mira: Mira | null): Recorrido {
  const r: Recorrido = { tramo: escribirRuta(lasJustas(this.hechas)), cada: this.prisa ? DEPRISA : this.cada };
  if (mira) r.mira = mira;
  this.mirada = mira;
  if (foto) r.policia = escribirPolicia({
   fase: this.fase, secreta: this.secreta,
   // si entre dos mensajes se van unos y llegan otros, los últimos: no caben más
   polis: [...this.polis].slice(-MAX_POLIS).map(([id, l]) => ({ id, muestras: lasJustas(l) })),
   vehiculos: [...this.vehiculos].map(([id, l]) => ({ id, clase: this.clases.get(id)!, muestras: lasJustas(l) })),
  });
  else if (this.contada) r.policia = escribirPolicia({ fase: 'vuelta', secreta: false, polis: [], vehiculos: [] });
  this.contada = !!foto;
  this.hechas = [m];
  cortar(this.polis, m.t);
  cortar(this.vehiculos, m.t);
  return r;
 }
}
