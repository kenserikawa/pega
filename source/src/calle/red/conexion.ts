// La conexión con el servidor: se abre, se presenta y, si se corta, vuelve a intentarlo cada vez más tarde. No sabe de marcas.
import { type DelNavegador, type DelServidor, leerDelServidor } from '../../comun/protocolo.ts';

export type EstadoRed = 'apagada' | 'conectando' | 'conectada' | 'sin-conexion' | 'rechazada';
export interface Reloj { ahora(): number; poner(f: () => void, ms: number): unknown; quitar(id: unknown): void }
export const RELOJ: Reloj = { ahora: () => Date.now(), poner: (f, ms) => setTimeout(f, ms), quitar: id => clearTimeout(id as number) };

const ESPERA_MAX = 60;                      // segundos
const RITMO = { mensajes: 40, ms: 10_000 }; // el servidor echa a quien pasa de 60
/** Si en este rato no se abre, o no contesta a lo que siempre contesta, está muerta: el navegador puede tardar minutos en notarlo. */
const RESPUESTA_MS = 20_000;
/** Cada uno, una respuesta. A «ver» contesta con varios «cuadro», y va aparte. */
const CON_RESPUESTA = ['hola', 'firma', 'marca', 'quitar'], RESPUESTAS = ['hola', 'hecho', 'cupo', 'no'];

export class Conexion {
 alEstado: (e: EstadoRed) => void = () => {};
 alRecibir: (m: DelServidor) => void = () => {};
 private url: string;
 private hola: () => DelNavegador;
 private crear: (url: string) => WebSocket;
 private reloj: Reloj;
 private azar: () => number;

 private estado: EstadoRed = 'apagada';
 private ws: WebSocket | null = null;
 /** Intentos seguidos sin que el servidor conteste al «hola», y desde cuándo se puede hacer otro. */
 private intentos = 0;
 private proximo = 0;
 private reintento: unknown = null;
 private vigia: unknown = null;
 private sinRespuesta = 0;
 private esperaCuadros = false;
 private envios: number[] = [];

 constructor(url: string, hola: () => DelNavegador, { crear = u => new WebSocket(u), reloj = RELOJ, azar = Math.random }:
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

 /** Lo rechazado se queda rechazado: hasta recargar no va a cambiar. */
 apagar(): void {
  if (this.estado === 'rechazada') return;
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
    this.mandar(this.hola());
    this.vigilar();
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
  if (CON_RESPUESTA.includes(m.t)) this.sinRespuesta++;
  if (m.t === 'ver') this.esperaCuadros = true;
  if (this.vigia === null) this.vigilar();
  return true;
 }

 private vigilar() {
  this.reloj.quitar(this.vigia);
  this.vigia = this.sinRespuesta > 0 || this.esperaCuadros ? this.reloj.poner(() => this.reintentar(), RESPUESTA_MS) : null;
 }

 private recibir(datos: unknown) {
  const m = typeof datos === 'string' ? leerDelServidor(datos) : null;
  if (!m) return;
  if (m.t === 'fuera') {
   if (m.motivo === 'clave' || m.motivo === 'version') {
    this.soltar();
    return this.cambiar('rechazada');
   }
   this.intentos = Math.ceil(Math.log2(ESPERA_MAX));
   return this.reintentar();
  }
  if (RESPUESTAS.includes(m.t)) this.sinRespuesta = Math.max(0, this.sinRespuesta - 1);
  if (m.t === 'cuadro') this.esperaCuadros = false;
  this.vigilar();
  if (m.t === 'hola') {
   this.intentos = this.proximo = 0;
   this.cambiar('conectada');
  }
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
  this.sinRespuesta = 0;
  this.esperaCuadros = false;
  const { ws } = this;
  this.ws = null;
  if (!ws) return;
  ws.onopen = ws.onmessage = ws.onclose = null;
  try { ws.close(); } catch { /* ya lo estaba */ }
 }
}
