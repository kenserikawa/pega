// Los jugadores en directo, vistos desde este navegador: cuenta por dónde va uno, cuando el servidor lo pide, y sabe dónde están los demás.
import type { DelNavegador, DelServidor } from '../../comun/protocolo.ts';
import { leerRuta, type Muestra } from '../../comun/recorrido.ts';
import { leerPolicia } from '../../comun/policia.ts';
import type { Foto } from './fotoPolicia.ts';
import { Grabador, type Mira } from './grabador.ts';
import { Reproductor, retrasoDe, type Visto } from './reproductor.ts';

/** Lo que se cuenta de uno mismo: dónde está, qué hace y, si señala, a dónde. */
export type DeMi = Omit<Muestra, 't'> & { mira?: Mira };
export type DeDirecto = Extract<DelServidor, { t: 'ritmo' | 'ruta' | 'sefue' | 'lata' | 'coger' | 'dado' }>;

export class Directo {
 private grabador = new Grabador();
 private reproductor = new Reproductor();
 private cada = 0;
 /** Lo que lleva puesto cada cual, que llega con su recorrido. */
 private aspectos = new Map<number, string>();
 /** Su nombre, que llega igual. */
 private apodos = new Map<number, string>();
 private enviar: (m: DelNavegador) => unknown;
 private ahora: () => number;
 /** `de` le ha tirado una lata a tu policía `poli`. */
 alLata: ((de: number, poli: number) => void) | null = null;
 /** `de` pide tu policía `poli`. Devuelve si se le da, y eso se le contesta. */
 alPedir: ((de: number, poli: number) => boolean) | null = null;
 /** Lo que ha contestado `de` a lo que se le pidió. */
 alContestar: ((de: number, poli: number, si: boolean) => void) | null = null;

 /** Se ha cortado la conexión: lo que estuviera a medias con otro, se queda así. */
 alCortar: (() => void) | null = null;

 constructor(enviar: (m: DelNavegador) => unknown, ahora: () => number = () => performance.now()) {
  this.enviar = enviar;
  this.ahora = ahora;
 }

 /** null: se ha cortado la conexión, y ya no se sabe dónde está nadie. */
 recibir(m: DeDirecto | null): void {
  if (!m) {
   this.ritmo(0);
   this.reproductor.vaciar();
   this.aspectos.clear();
   this.apodos.clear();
   this.alCortar?.();
  } else if (m.t === 'ritmo') this.ritmo(m.cada);
  else if (m.t === 'sefue') { this.reproductor.sefue(m.quien); this.aspectos.delete(m.quien); this.apodos.delete(m.quien); }
  else if (m.t === 'lata') this.alLata?.(m.de, m.poli);
  else if (m.t === 'coger') this.enviar({ t: 'dado', a: m.de, poli: m.poli, si: this.alPedir?.(m.de, m.poli) ?? false });
  else if (m.t === 'dado') this.alContestar?.(m.de, m.poli, m.si);
  else {
   if (m.aspecto) this.aspectos.set(m.quien, m.aspecto); else this.aspectos.delete(m.quien);
   if (m.apodo) this.apodos.set(m.quien, m.apodo); else this.apodos.delete(m.quien);
   this.reproductor.recibir(m.quien, leerRuta(m.tramo) ?? [], this.ahora(), { cada: m.cada, policia: leerPolicia(m.policia), mira: m.mira });
  }
 }

 private ritmo(cada: number) {
  this.cada = cada;
  this.grabador.ritmo(cada);
  // el de quien no dice el suyo, y el de las marcas: las hace gente que no huye, aunque uno huya
  if (cada) this.reproductor.retraso = retrasoDe(cada >= 4 ? 4 : 2);
 }

 /** Lo que tienen que esperar las marcas de los demás para no salir antes que su muñeco (ms). */
 get retraso(): number { return this.cada ? this.reproductor.retraso : 0; }

 /** Se llama cada 100 ms, también con la escena parada. `yo`: null si no se está en la calle; con `mira`, a dónde señala. `foto`: la policía que se tiene encima. */
 apuntar(yo: DeMi | null, foto: Foto | null = null): void {
  const { mira = null, ...m } = yo ?? {};
  const r = yo && this.grabador.apuntar({ ...m as Omit<Muestra, 't'>, t: Math.round(this.ahora()) }, foto, mira);
  if (r) this.enviar({ t: 'ruta', ...r });
 }

 /** Le has tirado una lata al policía `poli` de los que persiguen a `a`. */
 tirar(a: number, poli: number): void { this.enviar({ t: 'lata', a, poli }); }

 /** Te ve pintar el policía `poli` de los que persiguen a `a`: que te lo dé. */
 pedir(a: number, poli: number): void { this.enviar({ t: 'coger', a, poli }); }
 /** Tienes un policía que era de otro: que se vea cuanto antes. */
 deprisa(): void { this.grabador.deprisa(); }

 /** Cuánto por detrás se ve a uno (ms). */
 retrasoDe(quien: number): number { return this.reproductor.retrasoDe(quien); }

 /** Dónde se ve ahora a cada cual. */
 en(): Visto[] {
  const vistos = this.reproductor.en(this.ahora());
  for (const v of vistos) {
   const a = this.aspectos.get(v.quien), n = this.apodos.get(v.quien);
   if (a) v.aspecto = a;
   if (n) v.apodo = n;
  }
  return vistos;
 }
}
