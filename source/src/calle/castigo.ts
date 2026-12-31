// Lo que queda de la patrulla al recargar o en otra pestaña: la zona vigilada, si venía o te perseguía, y cuánto faltaba
// para la siguiente. Se guarda con la hora real, así que cuenta también en la vista aérea y con la web cerrada.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import type { Vigilada } from './patrulla.ts';

/** `radio`: a cuántos metros no se pinta, si no es el de siempre. */
type Zona = { p: Punto; hasta: number; radio?: number };
type Guardado = { version: 1; vigilada?: Zona | null; alerta?: Zona | null; espera?: { quedan: number; hasta: number } | null };
export type Pendiente = { vigilada: Vigilada | null; espera: number | null };

const OLVIDO_S = 600;       // lo que se recuerda la espera

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const numero = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const RADIO_MAX = Math.max(...AJUSTES.calor.niveles.map(n => n.vigilada));
const conRadio = (r: unknown) => (numero(r) && r > 0 && r <= RADIO_MAX ? { radio: r } : null);
const zona = (x: unknown): Zona | null => (esObjeto(x) && Array.isArray(x.p) && x.p.length === 2 && x.p.every(numero) && numero(x.hasta) ? { p: [x.p[0], x.p[1]], hasta: x.hasta, ...conRadio(x.radio) } : null);

export class Castigo {
 private almacen: Storage | null;
 private clave: string;
 private reloj: () => number;
 /** Lo último sabido, por si el almacén no funciona. */
 private memoria: Guardado = { version: 1 };

 constructor(almacen: Storage | null, clave: string, reloj: () => number = Date.now) { this.almacen = almacen; this.clave = clave; this.reloj = reloj; }

 /** Te han cogido en `p`: `segundos` sin pintar cerca, a `radio` metros o menos. */
 vigilar(p: Punto, segundos: number, radio?: number): void { this.cambiar({ vigilada: { p: [p[0], p[1]], hasta: this.reloj() + segundos * 1000, ...conRadio(radio) }, alerta: null }); }

 /** Viene la patrulla o te persiguen, y pintabas en `p`; null: ya no. */
 alerta(p: Punto | null): void {
  const { aviso, policia, detencion } = AJUSTES;
  this.cambiar({ alerta: p && { p: [p[0], p[1]], hasta: this.reloj() + (aviso + policia.maximo + detencion) * 1000 } });
 }

 /** Segundos pintando que faltan para la próxima patrulla. */
 esperar(quedan: number): void { this.cambiar({ espera: { quedan, hasta: this.reloj() + OLVIDO_S * 1000 } }); }

 /** Lo que hay ahora, contando con otras pestañas: una alerta en cualquiera cuenta como zona vigilada. */
 ahora(): Pendiente {
  const { vigilada: v, alerta: a, espera: e } = this.leer(), t = this.reloj();
  const viva = (z: Zona | null | undefined): z is Zona => !!z && z.hasta > t;
  return {
   vigilada: viva(a) ? { p: a.p, cuenta: AJUSTES.vigilada } : viva(v) ? { p: v.p, cuenta: Math.min(AJUSTES.vigilada, (v.hasta - t) / 1000), ...conRadio(v.radio) } : null,
   espera: e && e.hasta > t ? e.quedan : null,
  };
 }

 /** Se dejó con la patrulla encima, haga lo que haga: en pausa la alerta caduca, porque va con la hora real, pero la persecución sigue. */
 get enAlerta(): boolean { return !!this.leer().alerta; }

 /** Al abrir la web. Si se cerró con la patrulla encima (`cogido`), es como si te hubieran cogido: la zona, de `radio` metros. */
 alCargar(radio?: number): Pendiente & { cogido: boolean } {
  const x = this.ahora(), a = this.leer().alerta, cogido = !!x.vigilada && !!a && a.hasta > this.reloj();
  if (cogido) this.vigilar(x.vigilada!.p, x.vigilada!.cuenta, radio);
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
