// Lo que queda de la patrulla al recargar o en otra pestaña: la zona vigilada, si venía o te perseguía, y cuánto faltaba
// para la siguiente. Se guarda con la hora real, así que cuenta también en la vista aérea y con la web cerrada.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { alCogerte, type Calor } from './calor.ts';
import type { Partida } from './partida.ts';
import type { Vigilada } from './patrulla.ts';

/** `radio`: a cuántos metros no se pinta, si no es el de siempre. `secreta`: en la alerta, quien te persigue es uno. */
type Zona = { p: Punto; hasta: number; radio?: number; secreta?: true };
type Guardado = { version: 1; vigilada?: Zona | null; alerta?: Zona | null; espera?: { quedan: number; hasta: number } | null };
export type Pendiente = { vigilada: Vigilada | null; espera: number | null };

const OLVIDO_S = 600;       // lo que se recuerda la espera

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const numero = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const RADIO_MAX = Math.max(...AJUSTES.calor.niveles.map(n => n.vigilada));
const conRadio = (r: unknown) => (numero(r) && r > 0 && r <= RADIO_MAX ? { radio: r } : null);
const zona = (x: unknown): Zona | null => (esObjeto(x) && Array.isArray(x.p) && x.p.length === 2 && x.p.every(numero) && numero(x.hasta) ? { p: [x.p[0], x.p[1]], hasta: x.hasta, ...conRadio(x.radio), ...(x.secreta === true && { secreta: true }) } : null);

export class Castigo {
 private almacen: Storage | null;
 private clave: string;
 private reloj: () => number;
 /** Lo último sabido, por si el almacén no funciona. */
 private memoria: Guardado = { version: 1 };

 constructor(almacen: Storage | null, clave: string, reloj: () => number = Date.now) { this.almacen = almacen; this.clave = clave; this.reloj = reloj; }

 /** Te han cogido en `p`: `segundos` sin pintar cerca, a `radio` metros o menos. */
 vigilar(p: Punto, segundos: number, radio?: number): void { this.cambiar({ vigilada: { p: [p[0], p[1]], hasta: this.reloj() + segundos * 1000, ...conRadio(radio) }, alerta: null }); }

 /** Viene la patrulla o te persiguen, y pintabas en `p`; null: ya no. `radio`: el de la zona si te cogen. `secreta`: es uno de esos, no la patrulla. */
 alerta(p: Punto | null, radio?: number, secreta = false): void {
  const { aviso, policia, detencion } = AJUSTES;
  this.cambiar({ alerta: p && { p: [p[0], p[1]], hasta: this.reloj() + (aviso + policia.maximo + detencion) * 1000, ...conRadio(radio), ...(secreta && { secreta: true }) } });
 }

 /** Segundos pintando que faltan para la próxima patrulla. */
 esperar(quedan: number): void { this.cambiar({ espera: { quedan, hasta: this.reloj() + OLVIDO_S * 1000 } }); }

 /** Lo que hay ahora, contando con otras pestañas: una alerta en cualquiera cuenta como zona vigilada. */
 ahora(): Pendiente {
  const { vigilada: v, alerta: a, espera: e } = this.leer(), t = this.reloj();
  const viva = (z: Zona | null | undefined): z is Zona => !!z && z.hasta > t;
  return {
   vigilada: viva(a) ? { p: a.p, cuenta: AJUSTES.vigilada, ...conRadio(a.radio) } : viva(v) ? { p: v.p, cuenta: Math.min(AJUSTES.vigilada, (v.hasta - t) / 1000), ...conRadio(v.radio) } : null,
   espera: e && e.hasta > t ? e.quedan : null,
  };
 }

 /** Quién te perseguía al dejarlo, haga lo que haga, y el radio de su zona: en pausa la alerta caduca, porque va con la hora real, pero la persecución sigue. */
 get enAlerta(): { quien: 'patrulla' | 'secreta'; radio?: number } | null { const { alerta: a } = this.leer(); return a ? { quien: a.secreta ? 'secreta' : 'patrulla', ...conRadio(a.radio) } : null; }

 /** Al abrir la web. Si se cerró con la patrulla encima (`cogido`), es como si te hubieran cogido. */
 alCargar(): Pendiente & { cogido: boolean } {
  const x = this.ahora(), a = this.leer().alerta, cogido = !!x.vigilada && !!a && a.hasta > this.reloj();
  if (cogido) this.vigilar(x.vigilada!.p, x.vigilada!.cuenta, x.vigilada!.radio);
  return { ...x, cogido };
 }

 private leer(): Guardado {
  let texto: string | null;
  try {
   if (!this.almacen) return this.memoria;
   texto = this.almacen.getItem(this.clave);
  } catch { return this.memoria; }
  let x: unknown;
  try { x = JSON.parse(texto ?? 'null'); } catch { /* ilegible: como si no hubiera nada */ }
  if (!esObjeto(x) || x.version !== 1) return { version: 1 };
  const e = x.espera;
  return { version: 1, vigilada: zona(x.vigilada), alerta: zona(x.alerta), espera: esObjeto(e) && numero(e.quedan) && e.quedan >= 0 && numero(e.hasta) ? { quedan: Math.min(e.quedan, AJUSTES.siguientes[1]), hasta: e.hasta } : null };
 }

 /** Cambia solo lo suyo: lo demás puede ser de otra pestaña. */
 private cambiar(c: Partial<Guardado>): void {
  const x = this.memoria = { ...this.leer(), ...c };
  try { this.almacen?.setItem(this.clave, JSON.stringify(x)); } catch { this.almacen = null; } // sin sitio: vale lo de esta pestaña
 }
}

/** Al coger el turno: si se dejó a media persecución, es como si te hubieran cogido. Solo la patrulla cambia el calor; ni el secreta ni quien vigila un recinto o el metro. */
export function alVolver(x: Castigo, calor: Calor, partida: Pick<Partida, 'estado' | 'p' | 't'> | null, ahora = Date.now()): { cogido: boolean; calor: Calor } {
 const alerta = x.enAlerta, { cogido, vigilada } = x.alCargar(), seguian = partida?.estado === 'cogido';
 // El guardia no sale en la alerta de la patrulla: la zona vigilada, solo si acaba de pasar.
 if (seguian && !cogido && ahora - partida.t < 60_000) x.vigilar(partida.p, AJUSTES.vigilada, alerta ? alerta.radio : vigilada?.radio);
 if (alerta && !cogido) x.alerta(null); // ya está cobrada
 return { cogido, calor: alerta?.quien === 'patrulla' && (cogido || seguian) ? alCogerte(calor) : calor };
}
