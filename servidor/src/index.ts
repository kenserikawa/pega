// La capa de Cloudflare: el Worker mira quién llama y se lo pasa al objeto de la zona, que guarda los datos y las
// conexiones. Lo que hace el servidor está en barrio.ts.
import { DurableObject } from 'cloudflare:workers';
import textoZona from '../../assets/zonas/malasana.json';
import { expandirZona, type ZonaCompacta } from '../../source/datos/lib/compacto.ts';
import { leerDelNavegador } from '../../source/src/comun/protocolo.ts';
import { indiceDe, type Indice } from '../../source/src/comun/sitio.ts';
import { Barrio, type Conexion, type Ficha, type Sql } from './barrio.ts';

interface Env {
 ZONA: DurableObjectNamespace<Zona>;
 /** Sin ella no entra nadie, salvo con ABIERTO. */
 CLAVE?: string;
 ABIERTO?: string;
 /** Desde qué webs se puede entrar, separadas por comas. */
 ORIGENES?: string;
 DEPURAR?: string;
 /** «ninguna», solo en local: wrangler dev no sabe de jurisdicciones. */
 JURISDICCION?: string;
}
/** Lo que se guarda con cada socket mientras el objeto duerme. */
type Guardado = Ficha & { sal: string };

const ZONA = 'malasana';
const CABECERA_IP = 'x-ip';
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const IP_LOCAL = ['127.0.0.1', '::1'];
const MAX_POR_IP = 20;

export default {
 async fetch(peticion: Request, env: Env): Promise<Response> {
  if (new URL(peticion.url).pathname !== '/' + ZONA) return new Response('No existe', { status: 404 });
  if (peticion.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response('Solo WebSocket', { status: 426 });
  const origen = peticion.headers.get('origin') ?? '';
  const origenes = (env.ORIGENES ?? '').split(',').map(o => o.trim()).filter(Boolean);
  if (!origenes.includes(origen) && !LOCAL.test(origen)) return new Response('Origen no permitido', { status: 403 });
  const dentro = new Request(peticion);
  // siempre, para que nadie pueda traerla puesta
  dentro.headers.set(CABECERA_IP, peticion.headers.get('cf-connecting-ip') ?? '');
  // los datos, en la Unión Europea salvo que se diga lo contrario
  const zonas = env.JURISDICCION === 'ninguna' ? env.ZONA : env.ZONA.jurisdiction('eu');
  return zonas.get(zonas.idFromName(ZONA)).fetch(dentro);
 },
};

async function huella(sal: string, ip: string): Promise<string> {
 const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sal + ip)));
 return Array.from(b.subarray(0, 16), x => x.toString(16).padStart(2, '0')).join('');
}

/** La zona, que se lee la primera vez que se busca algo en ella: solo hace falta para saber dónde cae una marca. */
function zonaPerezosa(): Indice {
 let indice: Indice | null = null;
 const leer = () => indice ??= indiceDe(expandirZona(JSON.parse(textoZona as unknown as string) as ZonaCompacta));
 return { get edificios() { return leer().edificios; }, get pegables() { return leer().pegables; } };
}

export class Zona extends DurableObject<Env> {
 private barrio: Barrio;
 private conexiones = new WeakMap<WebSocket, Conexion>();
 /** Para no guardar la IP. Es la misma mientras quede alguien conectado, aunque el objeto se duerma. */
 private sal: string;
 private depurar: boolean;
 private filas = { leidas: 0, escritas: 0 };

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
   transaccion: f => ctx.storage.transactionSync(f),
  };
  this.barrio = new Barrio(sql, zonaPerezosa(), {
   clave: env.ABIERTO === 'si' ? null : env.CLAVE ?? '',
   ahora: () => Date.now(),
   conexiones: () => this.abiertas(),
  });
  this.apuntar(`despierta con ${sockets.length} conexiones`);
 }

 async fetch(peticion: Request): Promise<Response> {
  const ip = peticion.headers.get(CABECERA_IP) ?? '';
  const ficha: Ficha = { autor: null, cuadros: [], ip: await huella(this.sal, ip) };
  const { 0: cliente, 1: ws } = new WebSocketPair();
  // sin ningún await desde aquí: dos que llegan a la vez se cuentan bien
  const lleno = !IP_LOCAL.includes(ip) && this.abiertas().filter(c => c.ficha.ip === ficha.ip).length >= MAX_POR_IP;
  if (lleno) {
   ws.accept();
   ws.send(JSON.stringify({ t: 'fuera', motivo: 'lleno' }));
   ws.close(1000);
  } else {
   this.ctx.acceptWebSocket(ws);
   this.conectar(ws, ficha).guardarFicha();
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
  const c: Conexion = {
   ficha,
   guardarFicha: () => ws.serializeAttachment({ ...ficha, sal: this.sal } satisfies Guardado),
   enviar: m => ws.send(JSON.stringify(m)), // si está rota lanza, y Barrio la echa
   cerrar: () => ws.close(1000),
  };
  this.conexiones.set(ws, c);
  return c;
 }

 /** Las filas desde el apunte anterior: el total es exacto, aunque dos mensajes a la vez se las pueden repartir mal. Sin autores, claves ni IP. */
 private apuntar(que: string) {
  if (this.depurar) console.log(`${que}: ${this.filas.leidas} leídas, ${this.filas.escritas} escritas`);
  this.filas = { leidas: 0, escritas: 0 };
 }
}
