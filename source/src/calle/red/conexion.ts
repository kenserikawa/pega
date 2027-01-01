// La conexión con el servidor: se abre, se presenta y, si se corta, vuelve a intentarlo cada vez más tarde. No sabe de marcas.
import { type DelNavegador, type DelServidor, leerDelServidor } from '../../comun/protocolo.ts';

/** `rechazada`: por la clave. `vieja`: la página habla otra versión que el servidor. `sin-cuenta`: la sesión no vale. `no-invitada`: la cuenta aún no puede entrar. `sin-crew`: no ha elegido, o la suya ya no está. `en-calabozo`: hoy ya no puede (calabozo.ts). `moderado`: le ha echado quien lleva el juego. */
export type EstadoRed = 'apagada' | 'conectando' | 'conectada' | 'sin-conexion' | 'rechazada' | 'vieja' | 'sin-cuenta' | 'no-invitada' | 'sin-crew' | 'en-calabozo' | 'moderado';
/** Con los que ya no se reintenta: hasta recargar, o hasta entrar con otra cuenta, no va a cambiar. */
const FINALES: EstadoRed[] = ['rechazada', 'vieja', 'sin-cuenta', 'no-invitada', 'sin-crew', 'en-calabozo', 'moderado'];
const POR_MOTIVO: Partial<Record<string, EstadoRed>> = { clave: 'rechazada', version: 'vieja', cuenta: 'sin-cuenta', invitado: 'no-invitada', crew: 'sin-crew', calabozo: 'en-calabozo', moderado: 'moderado' };
export interface Reloj { ahora(): number; poner(f: () => void, ms: number): unknown; quitar(id: unknown): void }
export const RELOJ: Reloj = { ahora: () => Date.now(), poner: (f, ms) => setTimeout(f, ms), quitar: id => clearTimeout(id as number) };

const ESPERA_MAX = 60;                      // segundos
const RITMO = { mensajes: 40, ms: 10_000 }; // el servidor echa a quien pasa de 60
/** Si en este rato no se abre, o no contesta a lo que siempre contesta, está muerta: el navegador puede tardar minutos en notarlo. */
const RESPUESTA_MS = 20_000;
/** Lo mismo para cada cuadro de «ver»: con una red lenta, uno de varios megas tarda, y cortar sería empezar a bajarlo otra vez. */
const CUADRO_MS = 60_000;
/** Cada uno, una respuesta. A «ver» contesta con un «cuadro» por cada uno que se pide, y va aparte. */
const CON_RESPUESTA = ['hola', 'firma', 'marca', 'quitar'], RESPUESTAS = ['hola', 'hecho', 'cupo', 'no'];

export class Conexion {
 alEstado: (e: EstadoRed) => void = () => {};
 alRecibir: (m: DelServidor) => void = () => {};
 private url: string;
 private hola: () => DelNavegador | Promise<DelNavegador | null>;
 private crear: (url: string) => WebSocket;
 private reloj: Reloj;
 private azar: () => number;

 private estado: EstadoRed = 'apagada';
 private ws: WebSocket | null = null;
 /** Intentos seguidos sin que el servidor llegue a dar ningún cuadro (con el «hola» no basta: puede fallar después), y desde cuándo se puede hacer otro. */
 private intentos = 0;
 private proximo = 0;
 private reintento: unknown = null;
 private vigia: unknown = null;
 /** Las respuestas que faltan, en el orden en que van a llegar: true, un «cuadro». */
 private faltan: boolean[] = [];
 private envios: number[] = [];

 /** `hola`: con lo que se presenta. Si tarda (hay que renovar la sesión), se espera; null, no hay sesión; si lanza, se reintenta. */
 constructor(url: string, hola: () => DelNavegador | Promise<DelNavegador | null>, { crear = u => new WebSocket(u), reloj = RELOJ, azar = Math.random }:
 { crear?: (url: string) => WebSocket; reloj?: Reloj; azar?: () => number } = {}) {
  this.url = url;
  this.hola = hola;
  this.crear = crear;
  this.reloj = reloj;
  this.azar = azar;
 }

 encender(): void {
  if (this.estado === 'apagada') this.abrirCuandoToque();
 }

 /** Lo rechazado se queda rechazado: hasta recargar no va a cambiar. Del calabozo, en cambio, se sale a medianoche. */
 apagar(): void {
  if (FINALES.includes(this.estado) && this.estado !== 'en-calabozo') return;
  this.soltar();
  this.cambiar('apagada');
 }

 /** False si no hay conexión o si se va demasiado deprisa (`espera`): no se guarda para luego. */
 enviar(m: DelNavegador): boolean {
  return this.estado === 'conectada' && this.espera() === 0 && this.mandar(m);
 }

 /** Los ms que faltan para poder enviar otro mensaje. */
 espera(): number {
  const ahora = this.reloj.ahora();
  this.envios = this.envios.filter(t => ahora - t < RITMO.ms);
  return this.envios.length < RITMO.mensajes ? 0 : this.envios[0] + RITMO.ms - ahora;
 }

 private cambiar(e: EstadoRed) {
  if (e === this.estado) return;
  this.estado = e;
  this.alEstado(e);
 }

 private abrirCuandoToque() {
  const falta = this.proximo - this.reloj.ahora();
  if (falta <= 0) return this.abrir();
  this.reintento = this.reloj.poner(() => this.abrir(), falta);
  this.cambiar('sin-conexion');
 }

 private abrir() {
  this.reintento = null;
  this.envios = [];
  this.cambiar('conectando');
  try {
   const ws = this.ws = this.crear(this.url);
   ws.onopen = () => {
    const presentar = (m: DelNavegador | null) => {
     if (this.ws !== ws) return;
     if (!m) { this.soltar(); return this.cambiar('sin-cuenta'); }
     this.mandar(m);
     this.vigilar();
    };
    let hola;
    try { hola = this.hola(); } catch { return this.reintentar(); }
    if (hola instanceof Promise) hola.then(presentar, () => { if (this.ws === ws) this.reintentar(); });
    else presentar(hola);
   };
   ws.onmessage = e => this.recibir(e.data);
   ws.onclose = () => this.reintentar();
   this.vigia = this.reloj.poner(() => this.reintentar(), RESPUESTA_MS);
  } catch { this.reintentar(); }
 }

 private mandar(m: DelNavegador): boolean {
  if (this.ws?.readyState !== 1) return false;
  try { this.ws.send(JSON.stringify(m)); } catch { return false; }
  this.envios.push(this.reloj.ahora());
  if (CON_RESPUESTA.includes(m.t)) this.faltan.push(false);
  if (m.t === 'marcas') for (const _ of m.marcas) this.faltan.push(false);
  if (m.t === 'ver') for (const _ in m.cuadros) this.faltan.push(true);
  if (this.vigia === null) this.vigilar();
  return true;
 }

 private vigilar() {
  this.reloj.quitar(this.vigia);
  this.vigia = this.faltan.length ? this.reloj.poner(() => this.reintentar(), this.faltan[0] ? CUADRO_MS : RESPUESTA_MS) : null;
 }

 private recibir(datos: unknown) {
  const m = typeof datos === 'string' ? leerDelServidor(datos) : null;
  if (!m) return;
  if (m.t === 'fuera') {
   const final = POR_MOTIVO[m.motivo];
   if (final) {
    this.soltar();
    return this.cambiar(final);
   }
   this.intentos = Math.ceil(Math.log2(ESPERA_MAX));
   return this.reintentar();
  }
  const esCuadro = m.t === 'cuadro', i = esCuadro || RESPUESTAS.includes(m.t) ? this.faltan.indexOf(esCuadro) : -1;
  if (i >= 0) this.faltan.splice(i, 1);
  this.vigilar();
  // solo si han llegado todos los pedidos: puede fallar siempre el mismo y contestarse los demás
  if (esCuadro && !this.faltan.includes(true)) this.intentos = this.proximo = 0;
  if (m.t === 'hola') this.cambiar('conectada');
  this.alRecibir(m);
 }

 private reintentar() {
  this.soltar();
  // con algo de azar, para que no vuelvan todos a la vez
  this.proximo = this.reloj.ahora() + Math.min(ESPERA_MAX, 2 ** this.intentos++) * 1000 * (0.75 + this.azar() / 4);
  this.abrirCuandoToque();
 }

 private soltar() {
  this.reloj.quitar(this.reintento);
  this.reloj.quitar(this.vigia);
  this.reintento = this.vigia = null;
  this.faltan = [];
  const { ws } = this;
  this.ws = null;
  if (!ws) return;
  ws.onopen = ws.onmessage = ws.onclose = null;
  try { ws.close(); } catch { /* ya lo estaba */ }
 }
}
