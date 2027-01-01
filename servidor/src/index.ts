// La capa de Cloudflare: el Worker mira quién llama y se lo pasa al objeto de la zona, que guarda los datos y las
// conexiones. Quién puede entrar está en puerta.ts, y lo que hace el servidor, en barrio.ts.
import { DurableObject } from 'cloudflare:workers';
import textoZona from '../../assets/zonas/malasana.json';
import { expandirZona, type ZonaCompacta } from '../../source/datos/lib/compacto.ts';
import { leerDelNavegador } from '../../source/src/comun/protocolo.ts';
import { crewActiva } from '../../source/src/comun/crews.ts';
import { calleEn } from '../../source/src/calle/minimapa.ts';
import type { Calle, Punto } from '../../source/datos/lib/tipos.ts';
import { indiceDe, type Indice } from '../../source/src/comun/sitio.ts';
import { Barrio, type Conexion, type Ficha, type Sql } from './barrio.ts';
import { correos, Cuentas } from './cuenta.ts';
import { type AjustesMetricas, metricas, RUTA } from './metricas.ts';
import { type AjustesModeracion, deModeracion, moderacion, RUTA as RUTA_MODERACION } from './moderacion.ts';
import { panel, RUTA as RUTA_PANEL } from './panel.ts';
import { type Ajustes, claveDe, llenaPara, Llegadas, rechazo, redDe, ZONA } from './puerta.ts';

interface Env extends Ajustes, AjustesMetricas, AjustesModeracion {
 ZONA: DurableObjectNamespace<Zona>;
 DEPURAR?: string;
 /** «ninguna», solo en local: wrangler dev no sabe de jurisdicciones. */
 JURISDICCION?: string;
}
/** Lo que se guarda con cada socket mientras el objeto duerme. */
type Guardado = Ficha & { sal: string };

const CABECERA_IP = 'x-ip';

export default {
 async fetch(peticion: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(peticion.url);
  if (pathname === RUTA) return metricas(peticion, env); // sin despertar al objeto
  const con = { zona: (ruta: string, init?: { method: string; body: string }) => laZona(env).fetch('https://zona' + ruta, init) };
  if (pathname === RUTA_MODERACION) return moderacion(peticion, env, con);
  if (pathname === RUTA_PANEL) return panel(peticion, env, con);
  const no = rechazo(peticion.url, peticion.headers, env);
  if (no) return new Response(no.texto, { status: no.status });
  const dentro = new Request(peticion);
  // siempre, para que nadie pueda traerla puesta
  dentro.headers.set(CABECERA_IP, peticion.headers.get('cf-connecting-ip') ?? '');
  return laZona(env).fetch(dentro);
 },
};

function laZona(env: Env) {
 // los datos, en la Unión Europea salvo que se diga lo contrario
 const zonas = env.JURISDICCION === 'ninguna' ? env.ZONA : env.ZONA.jurisdiction('eu');
 return zonas.get(zonas.idFromName(ZONA));
}

async function huella(sal: string, ip: string): Promise<string> {
 const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sal + ip)));
 return Array.from(b.subarray(0, 16), x => x.toString(16).padStart(2, '0')).join('');
}

/** La zona, que se lee la primera vez que se busca algo en ella: solo hace falta para saber dónde cae una marca. */
function zonaPerezosa(): Indice & { calles: Calle[] } {
 let indice: Indice & { calles: Calle[] } | null = null;
 const leer = () => {
  if (indice) return indice;
  const zona = expandirZona(JSON.parse(textoZona as unknown as string) as ZonaCompacta);
  return indice = { ...indiceDe(zona), calles: zona.calles };
 };
 return { get edificios() { return leer().edificios; }, get pegables() { return leer().pegables; }, terreno: () => leer().terreno(), get calles() { return leer().calles; } };
}

export class Zona extends DurableObject<Env> {
 private barrio: Barrio;
 private conexiones = new WeakMap<WebSocket, Conexion>();
 /** Para no guardar la IP. Es la misma mientras quede alguien conectado, aunque el objeto se duerma. */
 private sal: string;
 private depurar: boolean;
 private filas = { leidas: 0, escritas: 0 };
 /** Las de antes del último `apuntar`. */
 private anteriores = { leidas: 0, escritas: 0 };
 private llegadas = new Llegadas();

 constructor(ctx: DurableObjectState, env: Env) {
  super(ctx, env);
  this.depurar = env.DEPURAR === 'si';
  const sockets = ctx.getWebSockets();
  this.sal = sockets.map(ws => (ws.deserializeAttachment() as Guardado | null)?.sal).find(Boolean) ?? crypto.randomUUID();
  const sql: Sql = {
   exec: (texto, ...valores) => {
    const cursor = ctx.storage.sql.exec(texto, ...valores), filas = cursor.toArray();
    this.filas.leidas += cursor.rowsRead;
    this.filas.escritas += cursor.rowsWritten;
    return filas;
   },
   filas: () => this.filas,
   transaccion: f => ctx.storage.transactionSync(f),
  };
  const cuentas = env.SUPABASE_URL && env.SUPABASE_CLAVE ? new Cuentas({ url: env.SUPABASE_URL, clave: env.SUPABASE_CLAVE, invitados: correos(env.INVITADOS) }) : null;
  const zona = zonaPerezosa();
  this.barrio = new Barrio(sql, zona, {
   clave: claveDe(env),
   ...(cuentas && { cuentas: (token: string) => cuentas.entrar(token), calleDe: (p: Punto) => calleEn(zona.calles, p), vale: (crew: string) => crewActiva(crew) !== null }),
   ahora: () => Date.now(),
   reloj: { poner: (f, ms) => setTimeout(f, ms), quitar: id => clearTimeout(id as number) },
   conexiones: () => this.abiertas(),
  });
  this.apuntar(`despierta con ${sockets.length} conexiones`);
 }

 async fetch(peticion: Request): Promise<Response> {
  this.barrio.contar(); // conectar también es una petición, y mirar quién hay
  const moderada = await deModeracion(this.barrio, peticion);
  if (moderada) return moderada;
  const ip = redDe(peticion.headers.get(CABECERA_IP) ?? '');
  const ficha: Ficha = { autor: null, cuadros: [], ip: await huella(this.sal, ip), presente: null };
  const { 0: cliente, 1: ws } = new WebSocketPair();
  // sin ningún await desde aquí: dos que llegan a la vez se cuentan bien
  if (llenaPara(ip, ficha.ip, this.abiertas()) || this.llegadas.demasiadas(ip, ficha.ip, Date.now())) {
   ws.accept();
   ws.send(JSON.stringify({ t: 'fuera', motivo: 'lleno' }));
   ws.close(1000);
  } else {
   this.ctx.acceptWebSocket(ws);
   this.conectar(ws, ficha);
  }
  return new Response(null, { status: 101, webSocket: cliente });
 }

 async webSocketMessage(ws: WebSocket, mensaje: string | ArrayBuffer): Promise<void> {
  const c = this.conexion(ws);
  if (!c || ws.readyState !== WebSocket.OPEN) return;
  const texto = typeof mensaje === 'string' ? mensaje : ''; // en binario todavía no hay nada
  await this.barrio.recibir(c, texto);
  if (this.depurar) this.apuntar(leerDelNavegador(texto)?.t ?? 'no se entiende');
 }

 async webSocketClose(ws: WebSocket): Promise<void> {
  this.seFue(ws);
  try { ws.close(); } catch { /* ya lo estaba */ }
 }

 async webSocketError(ws: WebSocket): Promise<void> {
  this.seFue(ws);
 }

 private seFue(ws: WebSocket) {
  const c = this.conexion(ws);
  if (c) this.barrio.alCerrar(c);
 }

 /** Las que siguen abiertas; `getWebSockets` puede dar también las que se están cerrando. */
 private abiertas(): Conexion[] {
  return this.ctx.getWebSockets().filter(ws => ws.readyState === WebSocket.OPEN).map(ws => this.conexion(ws)).filter(c => c !== null);
 }

 /** Siempre la misma para el mismo socket; tras dormir se rehace con lo guardado. Es null si se rechazó al llegar. */
 private conexion(ws: WebSocket): Conexion | null {
  const ya = this.conexiones.get(ws);
  if (ya) return ya;
  const guardado = ws.deserializeAttachment() as Guardado | null;
  if (!guardado) return null;
  const { sal, ...ficha } = guardado;
  return this.conectar(ws, ficha);
 }

 private conectar(ws: WebSocket, ficha: Ficha): Conexion {
  const nueva = !ficha.id;
  ficha.id ??= Array.from(crypto.getRandomValues(new Uint8Array(8)), x => x.toString(16).padStart(2, '0')).join('');
  ficha.desde ??= Date.now();
  const c: Conexion = {
   ficha,
   guardarFicha: () => ws.serializeAttachment({ ...ficha, sal: this.sal } satisfies Guardado),
   enviar: m => ws.send(JSON.stringify(m)), // si está rota lanza, y Barrio la echa
   cerrar: () => ws.close(1000),
  };
  this.conexiones.set(ws, c);
  if (nueva) c.guardarFicha();
  return c;
 }

 /** Las filas desde el apunte anterior: el total es exacto, aunque dos mensajes a la vez se las pueden repartir mal. Sin autores, claves ni IP. */
 private apuntar(que: string) {
  if (this.depurar) console.log(`${que}: ${this.filas.leidas - this.anteriores.leidas} leídas, ${this.filas.escritas - this.anteriores.escritas} escritas`);
  this.anteriores = { ...this.filas };
 }
}
