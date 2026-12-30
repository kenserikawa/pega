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
import { type DeQuien, Turno } from './turno.ts';
import type { Muestra } from '../../comun/recorrido.ts';
import { Conexion, RELOJ, type Reloj } from './conexion.ts';
import { claveDeAcceso, enLinea, secretoPropio, SERVIDOR } from './servidor.ts';
import { HAY_CUENTAS } from '../../cuenta/config.ts';

const AIRE_MS = 30_000, OCULTA_MS = 60_000, MOVER_MS = 1000, APUNTAR_MS = 100;
const NADA: Vista = { posters: [], pegatinas: [], piezas: [], firmas: {}, calles: {}, crew: null, estado: 'apagada', gente: 0, pendientes: 0, esperandoCupo: false };

/** Se conecta a pie de calle y con la pestaña a la vista; se corta tras un rato en el aire o con la pestaña oculta. */
export class Presencia {
 private conexion: Pick<Conexion, 'encender' | 'apagar'>;
 private reloj: Reloj;
 private aire: unknown = null;
 private oculta: unknown = null;

 constructor(conexion: Pick<Conexion, 'encender' | 'apagar'>, reloj: Reloj = RELOJ) {
  this.conexion = conexion;
  this.reloj = reloj;
 }

 poner(enCalle: boolean, aLaVista: boolean): void {
  this.aire = this.cuenta(this.aire, !enCalle, AIRE_MS);
  this.oculta = this.cuenta(this.oculta, !aLaVista, OCULTA_MS);
  if (enCalle && aLaVista) this.conexion.encender();
 }

 soltar(): void {
  this.aire = this.cuenta(this.aire, false, 0);
  this.oculta = this.cuenta(this.oculta, false, 0);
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

/** `otra`: juega otra pestaña; `jugarAqui` se lo quita. */
export type Compartida = { vista: Vista; red: Compartido; directo: Directo; otra: boolean; jugarAqui: () => void };

/**
 * null si todo se queda en este navegador: sin servidor; con cuentas, sin `acceso` (no se ha elegido jugar online, o no hay sesión); sin
 * cuentas, sin ?online=1 o sin clave.
 */
export function useCompartido(zona: Zona | null, modo: Modo, donde: () => Punto | null, deMi: () => Omit<Muestra, 't'> | null, miPolicia: () => Foto | null, acceso: Acceso | null = null): Compartida | null {
 const [clave] = useState(() => {
  const clave = SERVIDOR ? claveDeAcceso() : ''; // se quita de la dirección aunque no se vaya a usar
  return !HAY_CUENTAS && enLinea() ? clave : '';
 });
 const cuenta = HAY_CUENTAS && SERVIDOR && acceso ? `${acceso.id} ${acceso.crew}` : '', pide = useRef(acceso);
 pide.current = acceso;
 const [partes, setPartes] = useState<{ red: Compartido; conexion: Conexion; directo: Directo } | null>(null);
 const [turno] = useState(() => new Turno()), [deQuien, setDeQuien] = useState<DeQuien>('libre');
 const [vista, setVista] = useState(NADA);
 const estoy = useRef(donde), soy = useRef(deMi), llevo = useRef(miPolicia);
 estoy.current = donde;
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

 // En la calle juega una sola pestaña.
 useEffect(() => {
  if (!partes || modo !== 'calle') return;
  turno.alCambiar = setDeQuien;
  turno.pedir();
  return () => turno.soltar();
 }, [partes, modo, turno]);
 useEffect(() => {
  if (!partes || deQuien !== 'mio') return;
  const t = setInterval(() => partes.directo.apuntar(soy.current(), llevo.current()), APUNTAR_MS);
  return () => clearInterval(t);
 }, [partes, deQuien]);

 // Uno por conexión, y no por modo: la cuenta de la pestaña oculta sigue aunque se cambie de modo.
 const presencia = useRef<Presencia | null>(null);
 useEffect(() => {
  if (!partes) return;
  const p = presencia.current = new Presencia(partes.conexion);
  return () => { p.soltar(); presencia.current = null; };
 }, [partes]);
 useEffect(() => {
  if (!partes) return;
  if (deQuien === 'otra') { partes.conexion.apagar(); return; }
  const enCalle = modo === 'calle' && deQuien === 'mio', mover = () => { if (enCalle) partes.red.mover(estoy.current()); };
  const mirar = () => presencia.current?.poner(enCalle, document.visibilityState !== 'hidden');
  mover(); // antes de conectar: sin saber dónde se está no se envía nada
  mirar();
  document.addEventListener('visibilitychange', mirar);
  const t = enCalle ? setInterval(mover, MOVER_MS) : undefined;
  return () => { document.removeEventListener('visibilitychange', mirar); clearInterval(t); };
 }, [partes, modo, deQuien]);

 return partes && { vista, red: partes.red, directo: partes.directo, otra: deQuien === 'otra', jugarAqui: () => turno.quitar() };
}
