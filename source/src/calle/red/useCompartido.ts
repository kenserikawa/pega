// La calle compartida, para React: monta la conexión y lo compartido, y dice cuándo se conecta.
import { useEffect, useRef, useState } from 'react';
import type { Punto, Zona } from '../../../datos/lib/tipos.ts';
import { VERSION } from '../../comun/protocolo.ts';
import { indiceDe } from '../../comun/sitio.ts';
import type { Modo } from '../escena.ts';
import { abrirAlmacen, type Almacen, sinEnviar } from './almacen.ts';
import { Compartido, type Vista } from './compartido.ts';
import { Directo } from './directo.ts';
import type { Foto } from './fotoPolicia.ts';
import type { DeQuien } from './turno.ts';
import type { Muestra } from '../../comun/recorrido.ts';
import { Conexion, RELOJ, type Reloj } from './conexion.ts';
import { claveDeAcceso, enLinea, secretoPropio, SERVIDOR } from './servidor.ts';
import { HAY_CUENTAS } from '../../cuenta/config.ts';

const AIRE_MS = 30_000, OCULTA_MS = 30_000, QUIETO_MS = 180_000, OCUPADO_MS = 10_000, MOVER_MS = 1000, APUNTAR_MS = 100;
/** Lo que hay que moverse para que cuente como estar jugando (m). */
const ANDAR = 0.5;
/** Lo que dice que hay alguien delante. */
const TOQUES = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const;
const NADA: Vista = { posters: [], pegatinas: [], piezas: [], firmas: {}, calles: {}, crew: null, estado: 'apagada', gente: 0, pendientes: 0, esperandoCupo: false };

/**
 * Se conecta a pie de calle y con la pestaña a la vista; se corta tras un rato en el aire, con la pestaña oculta o sin nadie
 * jugando, y entonces vuelve en cuanto se toca algo. Quien no está hace que los de al lado sigan contando por dónde van.
 */
export class Presencia {
 private conexion: Pick<Conexion, 'encender' | 'apagar'>;
 private reloj: Reloj;
 private aire: unknown = null;
 private oculta: unknown = null;
 private quieto: unknown = null;
 /** Cuándo se tocó algo por última vez, y si se ha cortado por no tocar nada. */
 private ultima = 0;
 private dormida = false;
 private ocupado: () => boolean;

 /** `ocupado`: aunque no se toque nada, todavía no se puede cortar. */
 constructor(conexion: Pick<Conexion, 'encender' | 'apagar'>, reloj: Reloj = RELOJ, ocupado: () => boolean = () => false) {
  this.conexion = conexion;
  this.reloj = reloj;
  this.ocupado = ocupado;
 }

 poner(enCalle: boolean, aLaVista: boolean): void {
  this.aire = this.cuenta(this.aire, !enCalle, AIRE_MS);
  this.oculta = this.cuenta(this.oculta, !aLaVista, OCULTA_MS);
  this.reloj.quitar(this.quieto);
  this.quieto = null;
  this.dormida = false;
  if (!enCalle || !aLaVista) return;
  this.ultima = this.reloj.ahora();
  this.vigilar(QUIETO_MS);
  this.conexion.encender();
 }

 /** Se ha tocado algo. Se llama muchísimo: solo apunta la hora, salvo que haya que volver. */
 toca(): void {
  this.ultima = this.reloj.ahora();
  if (!this.dormida) return;
  this.dormida = false;
  this.vigilar(QUIETO_MS);
  this.conexion.encender();
 }

 /** El navegador va a parar la página: la cuenta de la pestaña oculta ya no llegaría a su hora. Vuelve al verla. */
 congelar(): void {
  this.soltar();
  this.conexion.apagar();
 }

 private vigilar(ms: number): void {
  this.quieto = this.reloj.poner(() => {
   this.quieto = null;
   const falta = this.ultima + QUIETO_MS - this.reloj.ahora();
   if (falta > 0) return this.vigilar(falta);
   if (this.ocupado()) return this.vigilar(OCUPADO_MS);
   this.dormida = true;
   this.conexion.apagar();
  }, ms);
 }

 soltar(): void {
  this.aire = this.cuenta(this.aire, false, 0);
  this.oculta = this.cuenta(this.oculta, false, 0);
  this.reloj.quitar(this.quieto);
  this.quieto = null;
  this.dormida = false;
 }

 /** Empieza la cuenta para cortar, sin reiniciar la que ya iba, o la quita. */
 private cuenta(va: unknown, si: boolean, ms: number): unknown {
  if (si) return va ?? this.reloj.poner(() => this.conexion.apagar(), ms);
  if (va !== null) this.reloj.quitar(va);
  return null;
 }
}

/** `corto`: lo que se ve en una pantalla estrecha, donde el texto entero taparía otras cosas; quien no ve lo oye entero. */
export type Letrero = { tipo: 'gente' | 'espera' | 'corte' | 'clave' | 'vieja'; texto: string; corto?: string };
/** Quién entra, con cuentas: `id`, el de la cuenta, y `crew`, la suya (si cambian, se vuelve a conectar); `token`, el de la sesión, o null si ya no hay. */
export type Acceso = { id: string; crew: string; token: () => Promise<string | null> };

/** Lo que dice el indicador; null si nada. `antes`: lo que decía. */
export function letrero(v: Pick<Vista, 'estado' | 'gente' | 'esperandoCupo'>, antes: Letrero | null): Letrero | null {
 switch (v.estado) {
  case 'rechazada': return { tipo: 'clave', texto: 'Clave incorrecta' };
  case 'sin-cuenta': return { tipo: 'clave', texto: 'La sesión ha caducado: vuelve a iniciarla en el menú', corto: 'Sesión caducada' };
  case 'no-invitada': return { tipo: 'clave', texto: 'El online todavía no está abierto para tu cuenta', corto: 'Aún no está abierto' };
  case 'sin-crew': return { tipo: 'clave', texto: 'Elige tu crew en el menú para jugar online', corto: 'Elige tu crew' };
  case 'en-calabozo': return { tipo: 'clave', texto: 'Estás en el calabozo: hoy ya no se vuelve a la calle', corto: 'En el calabozo' };
  case 'moderado': return { tipo: 'clave', texto: 'Te han sacado de la calle compartida', corto: 'Fuera de la calle' };
  case 'vieja': return { tipo: 'vieja', texto: 'Hay una versión nueva: recarga la página', corto: 'Recarga la página' };
  case 'sin-conexion': return { tipo: 'corte', texto: 'Sin conexión: se guarda aquí y se enviará luego', corto: 'Sin conexión' };
  case 'conectando': return antes?.tipo === 'corte' ? antes : null; // lo está reintentando
  case 'conectada':
   if (v.esperandoCupo) return { tipo: 'espera', texto: 'Se compartirá más tarde', corto: 'En espera' };
   return v.gente > 0 ? { tipo: 'gente', texto: `${v.gente} en la calle` } : null;
  default: return null;
 }
}

/** `ahora`, o `antes` si tienen lo mismo: así la escena no rehace lo que no ha cambiado. */
export function igualQue<T extends object>(antes: T, ahora: T): T {
 const a = Object.entries(antes), b = Object.entries(ahora);
 return a.length === b.length && a.every(([k, v], i) => b[i][0] === k && b[i][1] === v) ? antes : ahora;
}

/** El almacén tarda en abrirse, y mientras tanto ya se puede pegar: lo que se le pida espera a que esté. */
function almacenAlAbrirse(): Almacen {
 const abierto = abrirAlmacen();
 return new Proxy({} as Almacen, {
  get: (_, nombre) => async (...x: unknown[]) => (await abierto as unknown as Record<PropertyKey, (...x: unknown[]) => unknown>)[nombre](...x),
 });
}

/** Lo pintado online que sigue guardado sin enviar, para saberlo también jugando en local. */
export const guardadoSinEnviar = async (cuenta: string): Promise<number> => { try { return (await almacenAlAbrirse().pendientes()).filter(p => sinEnviar(p) && (p.cuenta ?? cuenta) === cuenta).length; } catch { return 0; } };

const almacenLocal = (): Storage | null => { try { return localStorage; } catch { return null; } };

export type Compartida = { vista: Vista; red: Compartido; directo: Directo };

/**
 * null si todo se queda en este navegador: sin servidor; con cuentas, sin `acceso` (no se ha elegido jugar online, o no hay sesión); sin
 * cuentas, sin ?online=1 o sin clave. `deQuien`: qué pestaña juega (useTurno).
 */
export function useCompartido(zona: Zona | null, modo: Modo, donde: () => Punto | null, deMi: () => Omit<Muestra, 't'> | null, miPolicia: () => Foto | null, deQuien: DeQuien, acceso: Acceso | null = null): Compartida | null {
 const [clave] = useState(() => {
  const clave = SERVIDOR ? claveDeAcceso() : ''; // se quita de la dirección aunque no se vaya a usar
  return !HAY_CUENTAS && enLinea() ? clave : '';
 });
 const cuenta = HAY_CUENTAS && SERVIDOR && acceso ? `${acceso.id} ${acceso.crew}` : '', pide = useRef(acceso);
 pide.current = acceso;
 const [partes, setPartes] = useState<{ red: Compartido; conexion: Conexion; directo: Directo } | null>(null);
 const [vista, setVista] = useState(NADA);
 const estoy = useRef(donde), pendiente = useRef(false), soy = useRef(deMi), llevo = useRef(miPolicia);
 estoy.current = donde;
 // sin cupo pueden pasar horas: a eso no se espera, que está guardado y sale al volver
 pendiente.current = vista.pendientes > 0 && !vista.esperandoCupo;
 soy.current = deMi;
 llevo.current = miPolicia;

 useEffect(() => {
  if (!zona || !(clave || cuenta)) return;
  const secreto = secretoPropio(almacenLocal());
  const conexion = new Conexion(SERVIDOR, cuenta
   ? async () => { const token = await pide.current?.token(); return token ? { t: 'hola', version: VERSION, secreto, clave: '', token } : null; }
   : () => ({ t: 'hola', version: VERSION, secreto, clave }));
  const red = new Compartido(almacenAlAbrirse(), conexion, indiceDe(zona), { cuenta: cuenta && pide.current!.id });
  red.alCambiar = v => setVista(a => ({
   ...v, posters: igualQue(a.posters, v.posters), pegatinas: igualQue(a.pegatinas, v.pegatinas), piezas: igualQue(a.piezas, v.piezas), firmas: igualQue(a.firmas, v.firmas),
  }));
  const directo = new Directo(m => conexion.enviar(m));
  red.alMoverse = m => directo.recibir(m);
  red.retraso = () => directo.retraso;
  setPartes({ red, conexion, directo });
  return () => {
   red.alCambiar = red.alAvisar = () => {};
   conexion.apagar();
   setPartes(null);
   setVista(NADA);
  };
 }, [zona, clave, cuenta]);

 useEffect(() => {
  if (!partes || deQuien !== 'mio' || modo !== 'calle') return;
  const t = setInterval(() => partes.directo.apuntar(soy.current(), llevo.current()), APUNTAR_MS);
  return () => clearInterval(t);
 }, [partes, modo, deQuien]);

 // Uno por conexión, y no por modo: la cuenta de la pestaña oculta sigue aunque se cambie de modo.
 const presencia = useRef<Presencia | null>(null);
 useEffect(() => {
  if (!partes) return;
  const p = presencia.current = new Presencia(partes.conexion, RELOJ, () => pendiente.current || !!llevo.current());
  return () => { p.soltar(); presencia.current = null; };
 }, [partes]);
 useEffect(() => {
  if (!partes) return;
  if (deQuien === 'otra') { partes.conexion.apagar(); return; }
  const enCalle = modo === 'calle' && deQuien === 'mio', toca = () => presencia.current?.toca();
  let antes: Punto | null = null;
  const mover = () => {
   const p = enCalle ? estoy.current() : null;
   if (!p) return;
   partes.red.mover(p);
   // andar con el dedo o la tecla sin moverlos no da ningún toque
   if (antes && Math.hypot(p[0] - antes[0], p[1] - antes[1]) < ANDAR) return;
   if (antes) toca();
   antes = [p[0], p[1]];
  };
  const mirar = () => presencia.current?.poner(enCalle, document.visibilityState !== 'hidden');
  const congelar = () => presencia.current?.congelar();
  mover(); // antes de conectar: sin saber dónde se está no se envía nada
  mirar();
  document.addEventListener('visibilitychange', mirar); addEventListener('pageshow', mirar);
  document.addEventListener('freeze', congelar); addEventListener('pagehide', congelar);
  if (enCalle) for (const x of TOQUES) addEventListener(x, toca, { capture: true, passive: true });
  const t = enCalle ? setInterval(mover, MOVER_MS) : undefined;
  return () => {
   document.removeEventListener('visibilitychange', mirar); removeEventListener('pageshow', mirar);
   document.removeEventListener('freeze', congelar); removeEventListener('pagehide', congelar);
   for (const x of TOQUES) removeEventListener(x, toca, { capture: true });
   clearInterval(t);
  };
 }, [partes, modo, deQuien]);

 return partes && { vista, red: partes.red, directo: partes.directo };
}
