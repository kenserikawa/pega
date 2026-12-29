// Los jugadores en directo, vistos desde este navegador: cuenta por dónde va uno, cuando el servidor lo pide, y sabe dónde están los demás.
import type { DelNavegador, DelServidor } from '../../comun/protocolo.ts';
import { leerRuta, type Muestra } from '../../comun/recorrido.ts';
import { Grabador } from './grabador.ts';
import { Reproductor, type Visto } from './reproductor.ts';

export type DeDirecto = Extract<DelServidor, { t: 'ritmo' | 'ruta' | 'sefue' }>;
/** Además de lo que se tarda en mandar, lo que puede tardar en llegar (ms). */
const MARGEN = 300;

export class Directo {
 private grabador = new Grabador();
 private reproductor = new Reproductor();
 private cada = 0;
 private enviar: (m: DelNavegador) => unknown;
 private ahora: () => number;

 constructor(enviar: (m: DelNavegador) => unknown, ahora: () => number = () => performance.now()) {
  this.enviar = enviar;
  this.ahora = ahora;
 }

 /** null: se ha cortado la conexión, y ya no se sabe dónde está nadie. */
 recibir(m: DeDirecto | null): void {
  if (!m) {
   this.ritmo(0);
   this.reproductor.vaciar();
  } else if (m.t === 'ritmo') this.ritmo(m.cada);
  else if (m.t === 'sefue') this.reproductor.sefue(m.quien);
  else this.reproductor.recibir(m.quien, leerRuta(m.tramo) ?? [], this.ahora());
 }

 private ritmo(cada: number) {
  this.cada = cada;
  this.grabador.ritmo(cada);
  // a quien va cada 10 s no se le ve de lejos que está: su retraso no importa
  if (cada) this.reproductor.retraso = (cada === 4 ? 4000 : 2000) + MARGEN;
 }

 /** Lo que tienen que esperar las marcas de los demás para no salir antes que su muñeco (ms). */
 get retraso(): number { return this.cada ? this.reproductor.retraso : 0; }

 /** Se llama cada 100 ms, también con la escena parada. `yo`: null si no se está en la calle. */
 apuntar(yo: Omit<Muestra, 't'> | null): void {
  const tramo = yo && this.grabador.apuntar({ ...yo, t: Math.round(this.ahora()) });
  if (tramo) this.enviar({ t: 'ruta', tramo });
 }

 /** Dónde se ve ahora a cada cual. */
 en(): Visto[] { return this.reproductor.en(this.ahora()); }
}
