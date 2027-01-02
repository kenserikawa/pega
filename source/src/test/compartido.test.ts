// Lo compartido visto desde el navegador, contra el servidor de verdad (`Barrio`) sobre un SQLite en memoria: el reloj, la red
// y el azar son de mentira, así que no se espera nunca de verdad.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Barrio, type Conexion as DelBarrio, type Ficha, type Sql } from '../../../servidor/src/barrio.ts';
import type { Punto } from '../../datos/lib/tipos.ts';
import { type Almacen, almacenEnMemoria, conRespaldo, nombreDeBase, type Pendiente, sinEnviar, sobrantes } from '../calle/red/almacen.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Cebo, quienMeVe } from '../calle/cebo.ts';
import { crearJugador } from '../calle/fisica.ts';
import { Patrulla } from '../calle/patrulla.ts';
import { Relevo } from '../calle/relevo.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { fotoPolicia } from '../calle/red/fotoPolicia.ts';
import { alFotograma, Compartido, type Vista } from '../calle/red/compartido.ts';
import { urlDeFirma } from '../calle/red/firmas.ts';
import { idDeMarca, idEnCalle } from '../calle/red/mostrado.ts';
import { Conexion, type EstadoRed, type Reloj } from '../calle/red/conexion.ts';
import { Directo } from '../calle/red/directo.ts';
import { vacio } from '../comun/cuadros.ts';
import { idFirma, idMarca, LIMITES, type MarcaPegatina, type MarcaPoster, type MarcaTrazo } from '../comun/marcas.ts';
import { type DelNavegador, type DelServidor, VERSION } from '../comun/protocolo.ts';
import { indiceDe } from '../comun/sitio.ts';
import { caja4, edificio, farola } from './zonaPrueba.ts';
import { zonaReal } from './zonaReal.ts';

const ZONA = indiceDe({
 edificios: [edificio('a', caja4(10, 10, 110, 110)), edificio('b', caja4(410, 10, 510, 110)), edificio('c', caja4(1010, 10, 1110, 110))],
 pegables: [farola([20, 5], 'fa'), farola([420, 5], 'fb')],
});
/** Delante de 'a', de 'b' y de 'c'. Desde EN_A no se sigue el cuadro de 'b', y desde EN_C ninguno de los otros. */
const EN_A: Punto = [50, 5], EN_B: Punto = [450, 5], EN_C: Punto = [1050, 5];
const A = '0,0', B = '2,0';
const HORA = 3_600_000;

// los hash van por otro hilo: se cuentan para saber cuándo ha acabado todo lo que estaba en marcha
let hashes = 0;
const digest = crypto.subtle.digest.bind(crypto.subtle);
crypto.subtle.digest = async (...a: Parameters<SubtleCrypto['digest']>) => {
 hashes++;
 try { return await digest(...a); } finally { hashes--; }
};
async function asentar() {
 for (let quietas = 0; quietas < 4; quietas = hashes ? 0 : quietas + 1) await new Promise(r => setImmediate(r));
}

/** Azar con semilla (mulberry32). */
function azar(semilla: number) {
 return () => {
  let t = (semilla = (semilla + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 };
}

class RelojFalso implements Reloj {
 ms = Date.UTC(2026, 11, 28, 10);
 private tareas = new Map<number, { cuando: number; f: () => void }>();
 private ultima = 0;
 ahora() { return this.ms; }
 poner(f: () => void, ms: number) { this.tareas.set(++this.ultima, { cuando: this.ms + ms, f }); return this.ultima; }
 quitar(id: unknown) { this.tareas.delete(id as number); }
 async avanza(ms: number) {
  const fin = this.ms + ms;
  for (;;) {
   await asentar();
   const [id, t] = [...this.tareas].filter(([, x]) => x.cuando <= fin).sort(([i, x], [j, y]) => x.cuando - y.cuando || i - j)[0] ?? [];
   if (!t) break;
   this.tareas.delete(id!);
   this.ms = Math.max(this.ms, t.cuando);
   t.f();
  }
  this.ms = fin;
 }
}

/** Los dos extremos de un WebSocket: el del navegador y, para `Barrio`, el del servidor. */
class Enchufe implements DelBarrio {
 readyState = 0;
 onopen: (() => void) | null = null;
 onclose: (() => void) | null = null;
 onmessage: ((e: { data: unknown }) => void) | null = null;
 ficha: Ficha = { autor: null, cuadros: [], ip: '', presente: null };
 /** Lo que ha mandado el navegador, y cuándo. */
 enviados: { cuando: number; m: DelNavegador }[] = [];
 readonly nacido: number;
 private s: Servidor;
 constructor(s: Servidor) {
  this.s = s;
  this.nacido = s.reloj.ms;
  queueMicrotask(() => {
   if (this.readyState !== 0) return;
   if (s.caido) return this.cortar();
   if (s.mudo) return;
   this.readyState = 1;
   s.dentro.push(this);
   this.onopen?.();
  });
 }
 send(texto: string) {
  assert.equal(this.readyState, 1);
  const m = JSON.parse(texto) as DelNavegador;
  this.enviados.push({ cuando: this.s.reloj.ms, m });
  if (!this.s.traga?.(m)) void this.s.barrio.recibir(this, texto);
 }
 close() { this.cortar(); }
 cortar() {
  if (this.readyState === 3) return;
  this.readyState = 3;
  this.s.dentro = this.s.dentro.filter(c => c !== this);
  this.s.barrio.alCerrar(this);
  queueMicrotask(() => this.onclose?.());
 }
 // lo que usa Barrio
 guardarFicha() {}
 enviar(m: DelServidor) { this.llega(JSON.stringify(m), m); }
 cerrar() { queueMicrotask(() => this.cortar()); }
 llega(texto: string, m?: DelServidor) {
  if (m && this.s.pierde?.(m)) return;
  queueMicrotask(() => { if (this.readyState === 1) this.onmessage?.({ data: texto }); });
 }
}

class Servidor {
 readonly reloj: RelojFalso;
 readonly db = new DatabaseSync(':memory:');
 barrio: Barrio;
 private abrir: () => Barrio;
 dentro: Enchufe[] = [];
 enchufes: Enchufe[] = [];
 caido = false;
 /** Quien contesta ahora en su dirección. */
 sustituto: Servidor | null = null;
 /** Ni acepta ni rechaza a quien llama. */
 mudo = false;
 /** Lo que se pierde por el camino, a la vuelta y a la ida. */
 pierde: ((m: DelServidor) => boolean) | null = null;
 traga: ((m: DelNavegador) => boolean) | null = null;
 fallar: RegExp | null = null;
 /** Un cuadro que no se puede leer. */
 roto: string | null = null;
 constructor(reloj = new RelojFalso(), opciones: { clave?: string; maxCuadro?: number } = {}) {
  this.reloj = reloj;
  const sql: Sql = {
   exec: (texto, ...valores) => {
    if (this.fallar?.test(texto) || (this.roto && valores[0] === this.roto && /FROM (cuadros|marcas)/.test(texto))) throw new Error('fallo de prueba');
    return this.db.prepare(texto).all(...valores) as Record<string, unknown>[];
   },
   filas: () => ({ leidas: 0, escritas: 0 }),
   transaccion: f => {
    this.db.exec('BEGIN');
    try { const r = f(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; }
   },
  };
  this.abrir = () => new Barrio(sql, ZONA, { clave: opciones.clave ?? null, maxCuadro: opciones.maxCuadro, ahora: () => reloj.ms, conexiones: () => this.dentro, azar: () => 1, reloj });
  this.barrio = this.abrir();
 }
 /** El objeto se cae, con todas sus conexiones: queda la base de datos. */
 reiniciar() { this.cortar(); this.barrio = this.abrir(); }
 crear = (): WebSocket => {
  if (this.sustituto) return this.sustituto.crear();
  const e = new Enchufe(this);
  this.enchufes.push(e);
  return e as unknown as WebSocket;
 };
 cortar() { for (const c of [...this.dentro]) c.cortar(); }
 /** El objeto se cae sin tiempo de guardar nada. */
 caer() {
  const { barrio } = this;
  barrio.guardar = () => {}; // el que tenía sus temporizadores ya no existe
  this.reiniciar();
 }
 /** Las marcas aceptadas, en orden, guardadas o por guardar. */
 guardadas(): string[] {
  this.barrio.guardar();
  return this.enBase();
 }
 /** Las que están en la base. */
 enBase(): string[] {
  const lee = (sql: string) => this.db.prepare(sql).all() as Record<string, string>[], n = new Map<string, number>();
  for (const f of lee("SELECT n, id FROM marcas WHERE tipo <> 'quita'")) n.set(f.id, Number(f.n));
  for (const f of lee('SELECT datos FROM lotes')) for (const x of JSON.parse(f.datos) as { n: number; marca: { id: string } }[]) n.set(x.marca.id, x.n);
  const cuadros = new Map<string, string>();
  for (const f of lee('SELECT cuadro, datos FROM cuadros ORDER BY cuadro, parte')) cuadros.set(f.cuadro, (cuadros.get(f.cuadro) ?? '') + f.datos);
  for (const texto of cuadros.values()) for (const t of (JSON.parse(texto) as { trazos: { id: string; n: number }[] }).trazos) n.set(t.id, t.n);
  return [...n].sort((x, y) => x[1] - y[1]).map(([id]) => id);
 }
}

class Navegador {
 readonly s: Servidor;
 readonly almacen: Almacen;
 readonly secreto: string;
 readonly conexion: Conexion;
 readonly red: Compartido;
 vistas: Vista[] = [];
 avisos: string[] = [];
 estados: EstadoRed[] = [];
 enchufes: Enchufe[] = [];
 constructor(s: Servidor, { almacen = almacenEnMemoria(), secreto = idMarca('p').slice(1), clave = '', cuenta = '' } = {}) {
  this.s = s;
  this.almacen = almacen;
  this.secreto = secreto;
  this.conexion = new Conexion('wss://prueba', () => ({ t: 'hola', version: VERSION, secreto, clave }), {
   crear: () => { const e = s.crear(); this.enchufes.push(e as unknown as Enchufe); return e; }, reloj: s.reloj, azar: azar(7),
  });
  this.red = new Compartido(almacen, this.conexion, ZONA, { reloj: s.reloj, fotograma: f => { s.reloj.poner(f, 16); }, cuenta });
  this.red.alCambiar = v => { this.vistas.push(v); if (v.estado !== this.estados.at(-1)) this.estados.push(v.estado); };
  this.red.alAvisar = t => this.avisos.push(t);
 }
 get v(): Vista { return this.vistas.at(-1)!; }
 get enviados(): DelNavegador[] { return this.enchufes.flatMap(e => e.enviados.map(x => x.m)); }
 de<T extends DelNavegador['t']>(t: T) { return this.enviados.filter((m): m is Extract<DelNavegador, { t: T }> => m.t === t); }
 olvidar() { for (const e of this.enchufes) e.enviados = []; this.vistas = this.vistas.slice(-1); this.avisos = []; }
 async entra(p: Punto = EN_A) {
  this.red.mover(p);
  this.conexion.encender();
  await this.s.reloj.avanza(100);
  assert.equal(this.v.estado, 'conectada');
  return this;
 }
 /** Se cierra la pestaña. */
 cierra() { this.conexion.apagar(); this.red.alCambiar = () => {}; }
 /** Se vuelve a abrir la web en el mismo navegador. */
 recarga(s = this.s) { this.cierra(); return new Navegador(s, { almacen: this.almacen, secreto: this.secreto }); }
 pasa(ms = 100) { return this.s.reloj.avanza(ms); }
}

/** Cabecera de un PNG de `lado` px, distinto según `i`. */
function png(i = 0, lado = 256): Uint8Array {
 const b = new Uint8Array(100);
 b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
 new DataView(b.buffer).setUint32(16, lado);
 new DataView(b.buffer).setUint32(20, lado);
 b[30] = i;
 return b;
}
const enBase64 = (b: Uint8Array) => Buffer.from(b).toString('base64');
async function firmaDe(i = 0, lado = 256) {
 const bytes = png(i, lado);
 return { id: await idFirma(bytes), imagen: 'data:image/png;base64,' + enBase64(bytes) };
}
const poster = (firma: string, mas: Partial<MarcaPoster> = {}): MarcaPoster =>
 ({ tipo: 'poster', id: idMarca('p'), firma, edificio: 'a', tramo: 0, s: 5, y: 1.5, giro: 0, ...mas });
const pegatina = (firma: string, mas: Partial<MarcaPegatina> = {}): MarcaPegatina =>
 ({ tipo: 'pegatina', id: idMarca('s'), firma, objeto: 'fa', parte: 'columna', cara: 0, u: 1, v: 1.5, giro: 0, ...mas });
const trazo = (pieza: string, mas: Partial<MarcaTrazo> = {}): MarcaTrazo =>
 ({ tipo: 'trazo', id: idMarca('t'), pieza, edificio: 'a', tramo: 0, s: 5, y: 1.45, ancho: 3, alto: 1.9, color: '#ff00aa', grosor: 40, puntos: [0, 0, 100, 50], ...mas });
const trazosDe = (v: Vista) => v.piezas.flatMap(p => p.trazos.map(t => t.id));
const ids = (lista: { id: string }[]) => lista.map(m => m.id);

test('lo que pego se ve ya, sin esperar al servidor', async () => {
 const s = new Servidor(), n = new Navegador(s), f = await firmaDe();
 n.red.mover(EN_A);
 await n.pasa();
 const p = poster(f.id), g = pegatina(f.id), t = trazo(idMarca('g'));
 await Promise.all([n.red.marcar(p, f.imagen), n.red.marcar(g, f.imagen), n.red.marcar(t)]);
 await n.pasa(16);
 assert.deepEqual(n.v.posters, [{ id: `${A}:${p.id}`, firma: f.id, edificio: 'a', tramo: 0, s: 5, y: 1.5, giro: 0, fecha: '' }]);
 assert.deepEqual(ids(n.v.pegatinas), [idEnCalle(A, g.id)]);
 assert.deepEqual(ids(n.v.piezas), [idEnCalle(A, t.pieza)]);
 assert.deepEqual(n.v.firmas, { [f.id]: f.imagen });
 assert.equal(n.v.pendientes, 3);
 assert.equal(n.v.estado, 'apagada');
 for (const { id } of [...n.v.posters, ...n.v.pegatinas, ...n.v.piezas]) assert.ok(n.red.esMia(id));
 assert.equal(idDeMarca(n.v.piezas[0].id), t.pieza);
});

test('no parpadea al pasar de pendiente a hecho, y lo ve otro', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), otro = await new Navegador(s).entra(), f = await firmaDe();
 const p = poster(f.id);
 n.olvidar();
 await n.red.marcar(p, f.imagen);
 await n.pasa();
 assert.ok(n.vistas.slice(1).every(v => v.posters.length === 1), 'siempre a la vista');
 assert.equal(n.v.pendientes, 0);
 assert.deepEqual(ids(otro.v.posters), [idEnCalle(A, p.id)]);
 assert.deepEqual(otro.v.firmas, { [f.id]: f.imagen });
 assert.equal(otro.red.esMia(otro.v.posters[0].id), false);
 assert.equal(otro.v.gente, 2);
});

test('la firma va antes que su primera marca, y una sola vez', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), f = await firmaDe();
 await n.red.marcar(poster(f.id), f.imagen);
 await n.red.marcar(poster(f.id, { s: 8 }), f.imagen);
 await n.pasa();
 assert.deepEqual(n.enviados.map(m => m.t), ['hola', 'ver', 'firma', 'marca', 'marca']);
 const m = n.recarga();
 await m.entra();
 await m.red.marcar(poster(f.id, { s: 11 }), f.imagen);
 await m.pasa();
 assert.equal(m.de('firma').length, 0);
 assert.equal(s.guardadas().length, 3);
});

test('si el servidor ya no conoce la firma, se vuelve a subir', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), f = await firmaDe();
 await n.red.marcar(poster(f.id), f.imagen);
 await n.pasa();
 s.db.exec('DELETE FROM firmas');
 n.olvidar();
 await n.red.marcar(poster(f.id, { s: 8 }), f.imagen);
 await n.pasa();
 assert.deepEqual(n.enviados.map(m => m.t), ['marca', 'firma', 'marca']);
 assert.equal(s.guardadas().length, 2);
 assert.deepEqual(n.avisos, []);
});

test('lo pintado sin conexión se envía al volver, una sola vez y en orden', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), f = await firmaDe();
 s.caido = true;
 s.cortar();
 await n.pasa();
 assert.equal(n.v.estado, 'sin-conexion');
 n.olvidar();
 const pieza = idMarca('g'), marcas = [trazo(pieza), trazo(pieza), trazo(pieza), trazo(pieza)], p = poster(f.id);
 for (const m of marcas) await n.red.marcar(m);
 await n.red.marcar(p, f.imagen);
 await n.pasa(120_000);
 assert.equal(s.guardadas().length, 0);
 assert.equal(n.v.pendientes, 5);
 s.caido = false;
 await n.pasa(61_000);
 assert.deepEqual(s.guardadas().filter(id => id[0] === 't'), ids(marcas));
 assert.equal(s.guardadas().length, 5);
 assert.deepEqual([n.de('marca').length, n.de('marcas').map(m => m.marcas.length)], [1, [4]]); // el póster, y los trazos juntos
 assert.deepEqual(trazosDe(n.v), ids(marcas));
 await n.pasa(3000);
 assert.deepEqual([n.v.pendientes, (await n.almacen.pendientes()).length], [0, 0]);
 // primero, qué hay; después, lo pendiente
 assert.deepEqual(n.enviados.slice(0, 2).map(m => m.t), ['hola', 'ver']);
});

test('si se corta entre enviar y «hecho», no sale dos veces', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), t = trazo(idMarca('g'));
 s.pierde = m => m.t === 'hecho';
 await n.red.marcar(t);
 await n.pasa();
 assert.deepEqual(s.guardadas(), [t.id]);
 assert.equal(n.v.pendientes, 1);
 s.pierde = null;
 s.cortar();
 n.olvidar();
 await n.pasa(5000);
 assert.deepEqual(n.de('marca').map(m => m.marca.id), [t.id], 'se reenvía con el mismo id');
 assert.deepEqual(s.guardadas(), [t.id]);
 assert.deepEqual(trazosDe(n.v), [t.id]);
 assert.ok(n.vistas.every(v => trazosDe(v).length === 1));
 assert.equal(n.v.pendientes, 0);
});

const pendientes = async (n: Navegador) => ids(await n.almacen.pendientes());

test('lo que se pinta sin conexión sale junto, en orden y sin adelantar a su borrado', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), otro = await new Navegador(s).entra();
 await n.pasa(11_000);
 s.caido = true;
 s.cortar();
 await n.pasa();
 const piezas = [0, 1, 2].map(() => idMarca('g')), t = Array.from({ length: 120 }, (_, i) => trazo(piezas[i % 3], { s: 5 + 5 * (i % 3) }));
 for (const x of t) await n.red.marcar(x);
 n.olvidar();
 s.caido = false;
 await n.pasa(70_000);
 assert.deepEqual(n.de('marcas').map(m => m.marcas.length), [50, 50, 20]);
 assert.equal(n.de('marca').length, 0);
 assert.deepEqual([s.guardadas(), n.v.pendientes], [ids(t), 0]);
 assert.equal(trazosDe(otro.v).length, 120);
});

test('con buena red cada trazo sale solo y al momento', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), pieza = idMarca('g');
 for (let i = 0; i < 5; i++) { await n.red.marcar(trazo(pieza)); await n.pasa(500); }
 assert.deepEqual([n.de('marca').length, n.de('marcas').length], [5, 0]);
});

test('lo que se pinta tras borrar una pieza sin contestar no adelanta al borrado', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), pieza = idMarca('g'), t = [trazo(pieza), trazo(pieza), trazo(pieza)];
 await n.red.marcar(t[0]);
 await n.pasa(1000);
 n.olvidar();
 const borrado = n.red.quitar(idEnCalle(A, pieza));
 void n.red.marcar(t[1]);
 void n.red.marcar(t[2]);
 await borrado;
 await n.pasa(1000);
 assert.deepEqual(n.enviados.map(m => m.t), ['quitar', 'marcas']);
 assert.deepEqual([s.guardadas().filter(id => id !== t[0].id), trazosDe(n.v)], [ids(t.slice(1)), ids(t.slice(1))]);
});

test('con poco cupo los trazos salen juntos cada 10 s, y luego vuelven a salir solos', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), pieza = idMarca('g');
 s.dentro[0].enviar({ t: 'ahorro', segundos: 10 });
 await n.pasa();
 for (let i = 0; i < 20; i++) { await n.red.marcar(trazo(pieza)); await n.pasa(1000); }
 await n.pasa(10_000);
 assert.ok(n.de('marca').length + n.de('marcas').length <= 4);
 assert.deepEqual([trazosDe(n.v).length, s.guardadas().length], [20, 20]);
 await n.red.marcar(trazo(pieza));
 await n.pasa(500);
 await n.red.marcar(trazo(pieza));
 s.dentro[0].enviar({ t: 'ahorro', segundos: 0 });
 await n.pasa(500);
 assert.equal(s.guardadas().length, 22);
});

test('un trazo hecho sigue en el almacén hasta que el servidor lo guarda, y no cuenta como pendiente', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), t = trazo(idMarca('g'));
 await n.red.marcar(t);
 await n.pasa(10_000);
 assert.deepEqual([s.enBase(), await pendientes(n), n.v.pendientes], [[], [t.id], 0]);
 await n.pasa(23_000);
 assert.deepEqual([s.enBase(), await pendientes(n)], [[t.id], []]);
 assert.equal(n.de('marca').length, 1);
});

test('si el servidor se cae antes de guardar, se reenvía, y nadie lo ve dos veces ni deja de verlo su autor', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), otro = await new Navegador(s).entra(), pieza = idMarca('g'), t = [trazo(pieza), trazo(pieza)];
 await n.red.marcar(t[0]);
 await n.pasa(35_000);
 await n.red.marcar(t[1]);
 await n.pasa(1000);
 assert.deepEqual(trazosDe(otro.v), ids(t));
 n.olvidar();
 s.caer();
 assert.deepEqual(s.enBase(), [t[0].id]);
 await n.pasa(10_000);
 assert.deepEqual(n.de('marca').map(m => m.marca.id), [t[1].id]);
 assert.ok(n.vistas.every(v => trazosDe(v).length === 2));
 assert.deepEqual([trazosDe(otro.v), s.guardadas()], [ids(t), ids(t)]);
 await n.pasa(5000);
 assert.deepEqual([await pendientes(n), n.v.pendientes], [[], 0]);
});

test('recargar antes de que se guarde no lo pierde, aunque el servidor también se caiga', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), t = trazo(idMarca('g'));
 await n.red.marcar(t);
 await n.pasa(3000);
 const otra = n.recarga();
 s.caer();
 await otra.entra();
 await otra.pasa(40_000);
 assert.deepEqual([s.enBase(), trazosDe(otra.v), await pendientes(otra)], [[t.id], [t.id], []]);
});

test('si se corta entre guardar y avisar, no se duplica', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), t = trazo(idMarca('g'));
 await n.red.marcar(t);
 s.pierde = m => m.t === 'guardado';
 await n.pasa(32_000);
 assert.deepEqual([s.enBase(), await pendientes(n)], [[t.id], [t.id]]);
 s.pierde = null;
 s.cortar();
 await n.pasa(10_000);
 assert.deepEqual([s.guardadas(), trazosDe(n.v), await pendientes(n)], [[t.id], [t.id], []]);
});

test('borrar una pieza sin guardar y caerse a mitad: no vuelve', async () => {
 for (const pierde of ['ida', 'vuelta']) {
  const s = new Servidor(), n = await new Navegador(s).entra(), t = trazo(idMarca('g'));
  await n.red.marcar(t);
  await n.pasa(1000);
  if (pierde === 'ida') s.traga = m => m.t === 'quitar'; else s.pierde = m => m.t === 'hecho';
  await n.red.quitar(idEnCalle(A, t.pieza));
  await n.pasa(1000);
  s.traga = s.pierde = null;
  s.caer();
  await n.pasa(10_000);
  assert.deepEqual([trazosDe(n.v), await pendientes(n), n.v.pendientes], [[], [], 0], pierde);
  assert.deepEqual(trazosDe((await new Navegador(s).entra()).v), [], pierde);
 }
});

test('lo borrado desde otro aparato no vuelve cuando el primero reenvía lo que no supo que se había guardado', async () => {
 const s = new Servidor(), otro = await new Navegador(s).entra(), pieza = idMarca('g'), t = [trazo(pieza), trazo(pieza)];
 const movil = await new Navegador(s).entra();
 for (const x of t) await movil.red.marcar(x);
 await movil.pasa(5000);
 movil.cierra();
 await otro.pasa(60_000);
 const casa = await new Navegador(s, { secreto: movil.secreto }).entra();
 await casa.red.quitar(idEnCalle(A, pieza), true);
 await casa.pasa(5000);
 casa.cierra();
 await otro.pasa(24 * HORA);
 const vuelve = await new Navegador(s, { almacen: movil.almacen, secreto: movil.secreto }).entra();
 await vuelve.pasa(5000);
 assert.deepEqual([otro, vuelve].map(x => trazosDe(x.v)), [[], []]);
 assert.deepEqual(await pendientes(vuelve), []);
 // y lo que se pinta después en la misma pieza, sí entra, aunque también se reenvíe
 const nuevo = trazo(pieza);
 await vuelve.red.marcar(nuevo);
 await vuelve.pasa(1000);
 s.caer();
 await vuelve.pasa(10_000);
 assert.deepEqual([otro, vuelve].map(x => trazosDe(x.v)), [[nuevo.id], [nuevo.id]]);
});

test('lo borrado en una pestaña no vuelve por la otra, se cayera o no el servidor entre medias', async () => {
 for (const cae of [false, true]) {
  const s = new Servidor(), otro = await new Navegador(s).entra(), t = trazo(idMarca('g')), n = await new Navegador(s).entra(), m = new Navegador(s, { almacen: n.almacen, secreto: n.secreto });
  await m.pasa(); // abierta, sin jugar
  await n.red.marcar(t);
  await n.pasa(5000);
  n.conexion.apagar();
  await m.pasa(1000);
  if (cae) s.caer();
  await m.entra();
  await m.pasa(1000);
  await m.red.quitar(idEnCalle(A, t.pieza), true);
  await m.pasa(5000);
  m.conexion.apagar();
  n.conexion.encender();
  await n.pasa(5000);
  assert.deepEqual([otro, n].map(x => trazosDe(x.v)), [[], []], `cae: ${cae}`);
 }
});

test('lo que el servidor ya ha aceptado no cuenta como sin enviar al irse', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra();
 await n.red.marcar(trazo(idMarca('g')));
 await n.pasa(5000);
 n.conexion.apagar();
 await n.pasa(1000);
 assert.deepEqual([n.v.pendientes, (await n.almacen.pendientes()).filter(sinEnviar).length], [0, 0]);
 await n.red.marcar(trazo(idMarca('g')));
 await n.pasa(1000);
 assert.deepEqual([n.v.pendientes, (await n.almacen.pendientes()).filter(sinEnviar).length], [1, 1]);
});

test('lo pendiente de una cuenta no lo envía otra en el mismo navegador, y espera a la suya', async () => {
 const s = new Servidor(), n = await new Navegador(s, { cuenta: 'ana' }).entra(), t = trazo(idMarca('g')), u = trazo(idMarca('g'), { s: 9 });
 await n.red.marcar(t);
 await n.pasa(1000);
 n.conexion.apagar();
 await n.red.marcar(u);
 n.cierra();
 const berta = await new Navegador(s, { almacen: n.almacen, cuenta: 'berta' }).entra();
 await berta.pasa(5000);
 assert.deepEqual([berta.de('marca'), berta.de('marcas'), berta.avisos, berta.v.pendientes], [[], [], [], 0]);
 berta.cierra();
 const ana = await new Navegador(s, { almacen: n.almacen, secreto: n.secreto, cuenta: 'ana' }).entra();
 await ana.pasa(40_000);
 assert.deepEqual([s.guardadas(), await pendientes(ana)], [[t.id, u.id], []]);
});

test('recargar no pierde lo pendiente', async () => {
 const s = new Servidor(), n = new Navegador(s), f = await firmaDe(), p = poster(f.id), t = trazo(idMarca('g'));
 n.red.mover(EN_A);
 await n.red.marcar(p, f.imagen);
 await n.red.marcar(t);
 const m = n.recarga();
 m.red.mover(EN_A);
 await m.pasa();
 assert.deepEqual([ids(m.v.posters), trazosDe(m.v), m.v.pendientes], [[idEnCalle(A, p.id)], [t.id], 2]);
 assert.deepEqual(m.v.firmas, { [f.id]: f.imagen });
 assert.ok(m.red.esMia(idEnCalle(A, t.pieza)));
 await m.entra();
 assert.deepEqual(s.guardadas().sort(), [p.id, t.id].sort());
 assert.equal(m.v.pendientes, 0);
});

test('al volver se dibuja lo guardado antes de conectar', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), otro = await new Navegador(s).entra(), f = await firmaDe();
 const p = poster(f.id);
 await otro.red.marcar(p, f.imagen);
 await n.pasa(5000);
 s.caido = true;
 const m = n.recarga();
 m.red.mover(EN_A);
 await m.pasa();
 assert.deepEqual([ids(m.v.posters), m.v.firmas, m.v.estado], [[idEnCalle(A, p.id)], { [f.id]: f.imagen }, 'apagada']);
 assert.equal(m.enviados.length, 0);
});

test('si el servidor dice que no, se retira y se avisa', async () => {
 const s = new Servidor(new RelojFalso(), { maxCuadro: 900 }), n = await new Navegador(s).entra(), pieza = idMarca('g');
 await n.red.marcar(trazo(pieza));
 // el mismo graffiti, en otro sitio de la pared
 await n.red.marcar(trazo(pieza, { s: 9 }));
 await n.pasa(35_000);
 assert.deepEqual([trazosDe(n.v).length, n.v.pendientes, n.avisos.length], [1, 0, 1]);
 assert.equal((await n.almacen.pendientes()).length, 0);
 n.avisos = [];
 // lleno, sale lo más antiguo, y aquí también
 for (let i = 0; i < 3; i++) await n.red.marcar(trazo(idMarca('g'), { s: 20 + 5 * i }));
 await n.pasa();
 assert.deepEqual(n.avisos, []);
 assert.ok(!n.v.piezas.some(x => x.id === pieza));
 assert.equal(trazosDe(n.v).length, s.guardadas().length);
 // lo que no cabría ni vacío
 await n.red.marcar(trazo(idMarca('g'), { s: 40, puntos: Array(400).fill(-900) }));
 await n.pasa();
 assert.deepEqual(n.avisos, ['En esta zona ya no cabe nada más.']);
 assert.equal(trazosDe(n.v).length, s.guardadas().length);
});

test('una firma que no vale se lleva sus marcas, con un solo aviso', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), f = await firmaDe(0, 512);
 await Promise.all([poster(f.id), poster(f.id, { s: 8 })].map(p => n.red.marcar(p, f.imagen)));
 await n.pasa();
 assert.deepEqual([n.v.posters.length, n.v.pendientes, n.avisos.length, s.guardadas().length], [0, 0, 1, 0]);
});

test('lo que no cabe en la zona ni se dibuja ni se envía', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra();
 await n.red.marcar(trazo(idMarca('g'), { edificio: 'no está' }));
 await n.pasa();
 assert.deepEqual([n.avisos.length, n.de('marca').length, n.v.piezas.length, n.v.pendientes], [1, 0, 0, 0]);
});

test('sin cupo se queda en mi calle y se reintenta pasada la espera', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), f = await firmaDe();
 const pegados = Array.from({ length: LIMITES.pegar + 3 }, (_, i) => poster(f.id, { s: 1 + i * 2 }));
 for (const p of pegados) await n.red.marcar(p, f.imagen);
 await n.pasa(1000);
 assert.equal(s.guardadas().length, LIMITES.pegar);
 assert.deepEqual([n.v.posters.length, n.v.pendientes, n.v.esperandoCupo], [pegados.length, 3, true]);
 assert.deepEqual(n.avisos, ['Se compartirá más tarde.']);
 const enviadas = n.de('marca').length;
 assert.equal(enviadas, LIMITES.pegar + 1, 'con uno basta para saberlo');
 // los trazos tienen su propio cupo
 const t = trazo(idMarca('g'));
 await n.red.marcar(t);
 await n.pasa(1000);
 assert.ok(s.guardadas().includes(t.id));
 await n.pasa(35_000);
 // ni volver a conectar lo adelanta
 s.cortar();
 await n.pasa(60_000);
 assert.equal(n.de('marca').length, enviadas + 1);
 await n.pasa(HORA);
 assert.deepEqual(s.guardadas().filter(id => id[0] === 'p'), ids(pegados));
 assert.deepEqual([n.v.pendientes, n.v.esperandoCupo, n.avisos.length], [0, false, 1]);
});

test('sin cupo de firmas espera la marca que la necesita, y no las demás', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), f = await firmaDe(0);
 for (let i = 0; i < LIMITES.firmas; i++) { const g = await firmaDe(i); await n.red.marcar(poster(g.id, { s: 1 + 2 * i }), g.imagen); }
 const nueva = await firmaDe(99), espera = poster(nueva.id, { s: 20 }), pasa = poster(f.id, { s: 25 });
 await n.red.marcar(espera, nueva.imagen);
 await n.red.marcar(pasa, f.imagen);
 await n.pasa(1000);
 assert.ok(s.guardadas().includes(pasa.id) && !s.guardadas().includes(espera.id));
 assert.deepEqual([n.v.esperandoCupo, n.v.pendientes, n.avisos], [true, 1, ['Se compartirá más tarde.']]);
 await n.pasa(24 * HORA);
 assert.ok(s.guardadas().includes(espera.id));
});

test('si el servidor no ha podido guardar, se reintenta al minuto', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), t = trazo(idMarca('g')), error = console.error;
 console.error = () => {};
 try {
  s.fallar = /INTO ajustes/;
  await n.red.marcar(t);
  await n.pasa(1000);
 } finally { console.error = error; }
 assert.deepEqual([s.guardadas(), n.v.pendientes, trazosDe(n.v)], [[], 1, [t.id]]);
 s.fallar = null;
 await n.pasa(60_000);
 assert.deepEqual([s.guardadas(), n.v.pendientes], [[t.id], 0]);
});

test('lo que borra otro mientras no estaba desaparece al volver', async () => {
 for (const muchas of [false, true]) {
  const s = new Servidor(), n = await new Navegador(s).entra(), otro = await new Navegador(s).entra(), t = trazo(idMarca('g'));
  await otro.red.marcar(t);
  await n.pasa(5000);
  assert.deepEqual(trazosDe(n.v), [t.id]);
  const m = n.recarga();
  await otro.red.quitar(idEnCalle(A, t.pieza));
  const pieza = idMarca('g');
  // con más de 50 el cuadro se rehace y llega entero
  for (let i = 0; i < (muchas ? 60 : 1); i++) await otro.red.marcar(trazo(pieza));
  await otro.pasa(30_000);
  await m.entra();
  assert.deepEqual(ids(m.v.piezas), [idEnCalle(A, pieza)]);
  assert.equal(trazosDe(m.v).length, muchas ? 60 : 1);
 }
});

test('quitar lo propio lo quita para todos; de un graffiti compartido, solo lo mío', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), otro = await new Navegador(s).entra(), mio = trazo(idMarca('g'));
 await n.red.marcar(mio);
 await n.pasa();
 const suyo = trazo(mio.pieza);
 await otro.red.marcar(suyo);
 await n.pasa();
 assert.ok(n.red.esMia(n.v.piezas[0].id) && otro.red.esMia(otro.v.piezas[0].id));
 n.olvidar();
 const hecho = n.red.quitar(n.v.piezas[0].id);
 await n.pasa(16);
 assert.deepEqual(trazosDe(n.v), [suyo.id], 'al momento');
 await hecho;
 await n.pasa(5000);
 assert.deepEqual([trazosDe(n.v), trazosDe(otro.v)], [[suyo.id], [suyo.id]]);
 assert.ok(n.vistas.slice(1).every(v => trazosDe(v).length === 1), 'no vuelve ni un momento');
 assert.equal(n.red.esMia(n.v.piezas[0].id), false);
 assert.deepEqual([n.v.pendientes, (await n.almacen.pendientes()).length], [0, 0]);
});

test('mis trazos de una pieza son solo los míos, y valen nada más pintarlos', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), otro = await new Navegador(s).entra(), suyo = trazo(idMarca('g'));
 await otro.red.marcar(suyo);
 await n.pasa();
 const id = n.v.piezas[0].id, mio = trazo(suyo.pieza, { puntos: [100, 100, 400, 100] });
 assert.deepEqual(n.red.misTrazos(id), []);
 void n.red.marcar(mio);
 assert.deepEqual(n.red.misTrazos(id).map(t => t.puntos), [mio.puntos], 'sin esperar a que se guarde');
 await n.pasa();
 assert.equal(n.v.piezas[0].trazos.length, 2);
 assert.deepEqual([n.red.misTrazos(id).length, otro.red.misTrazos(id).length], [1, 1]);
});

test('lo que se pinta justo después de borrar una pieza se queda', async () => {
 // lo de antes, según hasta dónde había llegado
 const casos: Record<string, (s: Servidor, n: Navegador) => Promise<Navegador>> = {
  'ya en el servidor': async (_, n) => { await n.pasa(3000); return n; },
  'recién confirmado': async (_, n) => { await n.pasa(50); return n; },
  'saliendo': async (_, n) => n,
  'enviado y sin contestar': async (s, n) => { s.pierde = m => m.t === 'hecho'; await n.pasa(); return n; },
  'sin salir': async (s, n) => { s.caido = true; s.cortar(); await n.pasa(); return n; },
  'sin salir, y recién recargado': async (s, n) => { s.caido = true; s.cortar(); await n.pasa(); const m = n.recarga(); m.red.mover(EN_A); m.conexion.encender(); return m; },
 };
 for (const [caso, llevar] of Object.entries(casos)) for (const pausa of [0, 1]) {
  const s = new Servidor(), otro = await new Navegador(s).entra(), g = idMarca('g'), b = trazo(g);
  let n = await new Navegador(s).entra();
  if (caso.startsWith('sin salir')) { s.caido = true; s.cortar(); }
  void n.red.marcar(trazo(g));
  void n.red.marcar(trazo(g));
  n = await llevar(s, n);
  const borrado = n.red.quitar(idEnCalle(A, g));
  if (pausa) await Promise.resolve();
  void n.red.marcar(b);
  assert.deepEqual(n.red.piezas().flatMap(p => p.trazos.map(t => t.id)).filter(id => id === b.id), [b.id], caso);
  await borrado;
  await n.pasa(200);
  assert.deepEqual(trazosDe(n.v), [b.id], `${caso}: al momento`);
  s.pierde = null;
  s.caido = false;
  s.cortar();
  await n.pasa(70_000);
  await otro.pasa(5000);
  for (const x of [n, otro]) assert.deepEqual(trazosDe(x.v), [b.id], `${caso}, ${pausa}`);
  assert.deepEqual([n.v.pendientes, (await n.almacen.pendientes()).length], [0, 0], caso);
  assert.deepEqual(trazosDe((await n.recarga().entra()).v), [b.id], `${caso}: al recargar`);
 }
});

test('borrar algo que aún no se había enviado no lo envía', async () => {
 const s = new Servidor(), n = new Navegador(s), t = trazo(idMarca('g')), queda = trazo(idMarca('g'), { s: 9 });
 n.red.mover(EN_A);
 await n.red.marcar(t);
 await n.red.marcar(queda);
 // tampoco si se recarga entre medias
 const m = n.recarga();
 m.red.mover(EN_A);
 await m.pasa();
 await m.red.quitar(idEnCalle(A, t.pieza));
 await m.entra();
 assert.deepEqual([m.de('marca').map(x => x.marca.id), m.de('quitar')], [[queda.id], []]);
 assert.deepEqual(trazosDe(m.v), [queda.id]);
});

test('borrar algo enviado y sin contestar lo borra también en el servidor', async () => {
 for (const llego of [true, false]) {
  const s = new Servidor(), n = await new Navegador(s).entra(), otro = await new Navegador(s).entra(), t = trazo(idMarca('g'));
  if (llego) s.pierde = m => m.t === 'hecho';
  else s.traga = m => m.t === 'marca';
  await n.red.marcar(t);
  await n.pasa();
  await n.red.quitar(idEnCalle(A, t.pieza));
  await n.pasa();
  assert.deepEqual(trazosDe(n.v), []);
  s.pierde = s.traga = null;
  s.cortar();
  await n.pasa(5000);
  assert.deepEqual([trazosDe(n.v), trazosDe(otro.v), n.v.pendientes], [[], [], 0]);
  assert.equal(n.de('quitar').length, 1);
  await n.pasa(5000);
  assert.equal((await n.almacen.pendientes()).length, 0);
 }
});

test('una marca sin cupo que ya se ha borrado no se vuelve a enviar', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), f = await firmaDe();
 for (let i = 0; i < LIMITES.pegar; i++) await n.red.marcar(poster(f.id, { s: 1 + 2 * i }), f.imagen);
 await n.pasa(1000);
 const p = poster(f.id, { s: 40 });
 s.pierde = m => m.t === 'cupo';
 await n.red.marcar(p, f.imagen);
 await n.pasa();
 s.pierde = null;
 await n.red.quitar(idEnCalle(A, p.id));
 s.cortar();
 await n.pasa(5000);
 assert.deepEqual([n.v.pendientes, n.v.posters.length, n.avisos], [0, LIMITES.pegar, []]);
 await n.pasa(2 * HORA);
 assert.ok(!s.guardadas().includes(p.id));
});

test('al cruzar de cuadro solo se piden los nuevos con n 0', async () => {
 const s = new Servidor(), otro = await new Navegador(s).entra(), b = await new Navegador(s).entra(EN_B);
 await otro.red.marcar(trazo(idMarca('g')));
 await b.red.marcar(trazo(idMarca('g'), { edificio: 'b' }));
 await otro.pasa();
 const n = await new Navegador(s).entra();
 assert.equal(Object.keys(n.de('ver')[0].cuadros).length, 9);
 assert.ok(Object.values(n.de('ver')[0].cuadros).every(x => x === 0));
 // un paso dentro del mismo cuadro no pide nada
 n.red.mover([60, 6]);
 n.red.mover(null);
 await n.pasa(5000);
 assert.equal(n.de('ver').length, 1);
 n.red.mover([250, 5]);
 await n.pasa();
 const { cuadros } = n.de('ver')[1];
 assert.equal(Object.keys(cuadros).length, 9);
 assert.ok(cuadros[A] > 0);
 assert.equal(cuadros[B], 0);
 assert.equal(n.v.piezas.length, 2);
 // al volver, con lo que ya se tenía de los dos
 n.red.mover(EN_C);
 await n.pasa(5000);
 assert.equal(n.v.piezas.length, 0);
 n.red.mover([250, 5]);
 await n.pasa();
 assert.ok(n.de('ver')[3].cuadros[A] > 0 && n.de('ver')[3].cuadros[B] > 0);
 assert.equal(n.v.piezas.length, 2);
});

test('una novedad que llega mientras se va y se vuelve no se pierde', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), otro = await new Navegador(s).entra(), pieza = idMarca('g');
 await otro.red.marcar(trazo(pieza));
 await n.pasa();
 // el servidor aún cree que se mira A, y aquí ya no: la segunda se ignora y la tercera no puede tapar el hueco
 s.traga = m => m.t === 'ver';
 n.red.mover(EN_C);
 await n.pasa();
 await otro.red.marcar(trazo(pieza));
 await n.pasa();
 n.red.mover(EN_A);
 await n.pasa();
 await otro.red.marcar(trazo(pieza));
 await n.pasa();
 s.traga = null;
 s.cortar();
 await n.pasa(5000);
 assert.equal(trazosDe(n.v).length, 3);
});

test('una respuesta a cuando se tenía más que ahora no deja un hueco', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), t = trazo(idMarca('g'));
 await n.red.marcar(t);
 await n.pasa(5000);
 const ultima = (await n.almacen.cuadro(A))!.n;
 s.traga = m => m.t === 'ver';
 const m = await n.recarga().entra();
 m.red.mover(EN_C);
 await m.pasa(5000);
 await m.almacen.ponerCuadro(A, 0, vacio(), 'uno'); // otra pestaña, que iba por detrás
 m.red.mover(EN_A);
 await m.pasa();
 m.enchufes[0].llega(JSON.stringify({ t: 'cuadro', cuadro: A, n: ultima, completo: null, novedades: [] }));
 await m.pasa();
 s.traga = null;
 s.cortar();
 await m.pasa(5000);
 assert.deepEqual(trazosDe(m.v), [t.id]);
});

test('lo que se marca donde el servidor aún no sabe que miro sigue a la vista', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), t = trazo(idMarca('g'), { edificio: 'b' });
 s.traga = m => m.t === 'ver';
 n.red.mover(EN_B);
 await n.pasa();
 n.olvidar();
 await n.red.marcar(t);
 await n.pasa(1000);
 assert.deepEqual([trazosDe(n.v), n.v.pendientes, s.guardadas()], [[t.id], 0, [t.id]]);
 s.traga = null;
 s.cortar();
 await n.pasa(5000);
 assert.deepEqual(trazosDe(n.v), [t.id]);
 assert.ok(n.vistas.slice(1).every(v => trazosDe(v).length === 1));
 // y ya es del cuadro, no un resto: si se quita, se va
 await n.red.quitar(idEnCalle(B, t.pieza));
 await n.pasa(1000);
 assert.deepEqual([trazosDe(n.v), n.v.pendientes], [[], 0]);
});

test('las firmas que faltan se piden juntas y una vez', async () => {
 const s = new Servidor(), otro = await new Navegador(s).entra(), firmas = await Promise.all([0, 1, 2].map(i => firmaDe(i)));
 for (const [i, f] of firmas.entries()) await otro.red.marcar(poster(f.id, { s: 1 + 2 * i }), f.imagen);
 await otro.red.marcar(pegatina(firmas[0].id), firmas[0].imagen);
 await otro.pasa(1000);
 const n = await new Navegador(s).entra();
 assert.deepEqual(n.de('firmas').map(m => [...m.ids].sort()), [ids(firmas).sort()]);
 assert.deepEqual(n.v.firmas, Object.fromEntries(firmas.map(f => [f.id, f.imagen])));
 // ya guardadas, no se piden más
 const m = await n.recarga().entra();
 assert.equal(m.de('firmas').length, 0);
 assert.equal(Object.keys(m.v.firmas).length, 3);
});

test('una imagen de otro solo vale si es la de su id y es una imagen', async () => {
 const buena = png(3), id = await idFirma(buena), texto = new TextEncoder().encode('<svg onload="alert(1)">'.padEnd(100));
 assert.equal(await urlDeFirma(id, enBase64(buena)), 'data:image/png;base64,' + enBase64(buena));
 assert.equal(await urlDeFirma(id, enBase64(png(4))), null);
 assert.equal(await urlDeFirma(await idFirma(texto), enBase64(texto)), null);
 assert.equal(await urlDeFirma(await idFirma(png(0, 512)), enBase64(png(0, 512))), null);
 assert.equal(await urlDeFirma(id, '"><script>'), null);
 const webp = new Uint8Array(40);
 webp.set(new TextEncoder().encode('RIFF....WEBPVP8X'));
 webp[24] = webp[27] = 99;
 assert.equal(await urlDeFirma(await idFirma(webp), enBase64(webp)), 'data:image/webp;base64,' + enBase64(webp));
});

test('dos marcas con el mismo id en cuadros distintos son dos', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), otro = await new Navegador(s).entra(EN_B), t = trazo(idMarca('g'));
 await n.red.marcar(t);
 await otro.red.marcar({ ...t, edificio: 'b' });
 await n.pasa();
 n.red.mover([250, 5]);
 await n.pasa();
 assert.deepEqual(ids(n.v.piezas).sort(), [idEnCalle(A, t.pieza), idEnCalle(B, t.pieza)]);
 assert.deepEqual([n.red.esMia(idEnCalle(A, t.pieza)), n.red.esMia(idEnCalle(B, t.pieza))], [true, false]);
});

test('los reintentos esperan 1, 2, 4… hasta 60 s, con azar', async () => {
 const s = new Servidor(), n = new Navegador(s);
 s.caido = true;
 n.red.mover(EN_A);
 n.conexion.encender();
 await n.pasa(400_000);
 const esperas = n.enchufes.slice(1).map((e, i) => (e.nacido - n.enchufes[i].nacido) / 1000);
 const topes = [1, 2, 4, 8, 16, 32, 60, 60, 60];
 for (const [i, tope] of topes.entries()) assert.ok(esperas[i] <= tope && esperas[i] >= tope * 0.75, `${i}: ${esperas[i]}`);
 assert.ok(new Set(esperas.slice(6).map(e => e.toFixed(3))).size > 1, 'no siempre lo mismo');
 // apagar y encender no se salta la espera, y tras un «hola» se empieza de nuevo
 const intentos = n.enchufes.length;
 n.conexion.apagar();
 n.conexion.encender();
 await n.pasa(10);
 assert.equal(n.enchufes.length, intentos);
 s.caido = false;
 await n.pasa(60_000);
 assert.equal(n.v.estado, 'conectada');
 s.cortar();
 await n.pasa(1100);
 assert.equal(n.v.estado, 'conectada');
});

test('con otra clave o versión no se insiste; si está lleno, se espera lo máximo', async () => {
 const s = new Servidor(new RelojFalso(), { clave: 'abc' }), n = new Navegador(s, { clave: 'otra' });
 n.red.mover(EN_A);
 n.conexion.encender();
 await n.pasa(200_000);
 assert.deepEqual([n.v.estado, n.enchufes.length], ['rechazada', 1]);
 n.conexion.apagar();
 n.conexion.encender();
 await n.pasa(200_000);
 assert.deepEqual([n.v.estado, n.enchufes.length], ['rechazada', 1]);
 assert.ok(!n.estados.includes('conectada'));
 const m = await new Navegador(s, { clave: 'abc' }).entra();
 m.enchufes[0].llega('{"t":"fuera","motivo":"lleno"}');
 await m.pasa(44_000);
 assert.deepEqual([m.v.estado, m.enchufes.length], ['sin-conexion', 1]);
 await m.pasa(16_500);
 assert.deepEqual([m.v.estado, m.enchufes.length], ['conectada', 2]);
 m.enchufes[1].llega('{"t":"fuera","motivo":"version"}');
 await m.pasa(200_000);
 m.conexion.apagar();
 m.conexion.encender();
 await m.pasa(200_000);
 assert.deepEqual([m.v.estado, m.enchufes.length], ['vieja', 2], 'hasta que se recargue');
});

test('una respuesta ilegible no rompe nada', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), [e] = n.enchufes, t = trazo(idMarca('g'));
 for (const x of ['', '{', 'null', '[]', '{"t":"cuadro"}', '{"t":"novedad","cuadro":"0,0","novedad":{"n":-1}}', '{"t":"hecho","id":"no está","cuadro":"0,0","novedad":null}',
  '{"t":"no","id":"tampoco","motivo":"x"}', '{"t":"cupo","id":"ni este","espera":5}', '{"t":"firma","id":"x","imagen":"%%"}', '{"t":"cuadro","cuadro":"50,50","n":3,"completo":null,"novedades":[]}'])
  e.llega(x);
 e.onmessage!({ data: new ArrayBuffer(4) });
 await n.red.marcar(t);
 await n.pasa();
 assert.deepEqual([trazosDe(n.v), n.v.pendientes, n.v.estado, n.avisos], [[t.id], 0, 'conectada', []]);
});

test('si el servidor deja de contestar, se corta y se vuelve a empezar', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), t = trazo(idMarca('g'));
 s.traga = () => true;
 await n.red.marcar(t);
 await n.pasa(10_000);
 assert.deepEqual([n.v.pendientes, n.enchufes.length], [1, 1]);
 s.traga = null;
 await n.pasa(20_000);
 assert.deepEqual([s.guardadas(), n.v.pendientes, n.enchufes.length], [[t.id], 0, 2]);
});

test('lo acumulado se envía sin prisa y en orden', async () => {
 const s = new Servidor(), n = new Navegador(s), pieza = idMarca('g'), marcas = Array.from({ length: 150 }, () => trazo(pieza));
 for (const m of marcas) await n.red.marcar(m);
 await n.entra();
 await n.pasa(60_000);
 assert.deepEqual(s.guardadas(), ids(marcas));
 assert.equal(n.enchufes.length, 1);
 const cuando = n.enchufes[0].enviados.map(x => x.cuando);
 for (const c of cuando) assert.ok(cuando.filter(x => x >= c && x < c + 10_000).length <= 40);
});

test('dos pestañas con lo mismo pendiente no lo duplican, y lo borrado en una no vuelve por la otra', async () => {
 const s = new Servidor(), n = new Navegador(s), t = trazo(idMarca('g')), u = trazo(idMarca('g'), { s: 9 });
 n.red.mover(EN_A);
 await n.red.marcar(t);
 await n.red.marcar(u);
 const m = new Navegador(s, { almacen: n.almacen, secreto: n.secreto }), tarde = new Navegador(s, { almacen: n.almacen, secreto: n.secreto });
 tarde.red.mover(EN_A);
 await Promise.all([n.entra(), m.entra()]);
 assert.deepEqual(s.guardadas().sort(), [t.id, u.id].sort());
 assert.deepEqual([n.v.pendientes, m.v.pendientes, tarde.v.pendientes], [0, 0, 2]);
 await n.red.quitar(idEnCalle(A, t.pieza));
 await n.pasa(5000);
 await tarde.entra();
 assert.deepEqual([n, m, tarde].map(x => trazosDe(x.v)), [[u.id], [u.id], [u.id]]);
 assert.equal(tarde.de('marca').length, 0);
 assert.equal(tarde.v.pendientes, 0);
});

/** Dos pestañas del mismo navegador, conectadas todo el rato y sin cupo, con `p` esperando en las dos. */
async function dosSinCupo() {
 const s = new Servidor(), n = await new Navegador(s).entra(), f = await firmaDe(), p = poster(f.id, { s: 40 });
 for (let i = 0; i < LIMITES.pegar; i++) await n.red.marcar(poster(f.id, { s: 1 + 2 * i }), f.imagen);
 await n.pasa(5000);
 await n.red.marcar(p, f.imagen);
 await n.pasa(1000);
 const m = await new Navegador(s, { almacen: n.almacen, secreto: n.secreto }).entra();
 assert.deepEqual([n.v.esperandoCupo, m.v.esperandoCupo, n.v.pendientes, m.v.pendientes], [true, true, 1, 1]);
 return { s, n, m, p };
}

test('lo que espera cupo y se borra en una pestaña no lo publica la otra', async () => {
 const { s, n, m, p } = await dosSinCupo();
 await n.red.quitar(idEnCalle(A, p.id));
 await n.pasa(2 * HORA);
 assert.ok(!s.guardadas().includes(p.id));
 assert.deepEqual([n, m].map(x => [x.v.posters.length, x.v.pendientes, x.enchufes.length]), [[LIMITES.pegar, 0, 1], [LIMITES.pegar, 0, 1]]);
});

test('ni se sube la firma de algo borrado en otra pestaña, ni la marca al confirmarse la firma', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), f = await firmaDe(9), p = poster(f.id);
 for (let i = 0; i < LIMITES.firmas; i++) { const g = await firmaDe(i); await n.red.marcar(poster(g.id, { s: 11 + 2 * i }), g.imagen); }
 await n.pasa(5000);
 await n.red.marcar(p, f.imagen);
 const m = await new Navegador(s, { almacen: n.almacen, secreto: n.secreto }).entra();
 await n.red.quitar(idEnCalle(A, p.id));
 m.olvidar();
 await n.pasa(25 * HORA);
 assert.deepEqual([m.de('firma').length, m.de('marca').length, m.v.pendientes, m.v.posters.length], [0, 0, 0, LIMITES.firmas]);
 // y si se borra mientras la firma está subiendo
 const g = await firmaDe(10), q = poster(g.id);
 s.pierde = x => x.t === 'hecho' && x.id === g.id;
 await m.red.marcar(q, g.imagen);
 await m.pasa();
 await m.almacen.quitarPendiente(q.id);
 m.enchufes.at(-1)!.llega(JSON.stringify({ t: 'hecho', id: g.id, cuadro: '', novedad: null }));
 await m.pasa(1000);
 assert.ok(!s.guardadas().includes(q.id));
 assert.deepEqual([m.v.pendientes, m.v.posters.length], [0, LIMITES.firmas]);
});

test('borrar en una pestaña lo que otra ya ha enviado lo borra también en el servidor', async () => {
 const s = new Servidor(), n = new Navegador(s), t = trazo(idMarca('g'));
 n.red.mover(EN_A);
 await n.red.marcar(t);
 const m = new Navegador(s, { almacen: n.almacen, secreto: n.secreto });
 s.pierde = x => x.t === 'hecho' && x.id === t.id;
 await m.entra();
 assert.deepEqual(s.guardadas(), [t.id]);
 s.pierde = null;
 await n.red.quitar(idEnCalle(A, t.pieza)); // aquí parecía que no había salido
 await n.entra();
 await n.pasa(30_000);
 assert.deepEqual([n, m].map(x => [trazosDe(x.v), x.v.pendientes]), [[[], 0], [[], 0]]);
});

test('lo enviado y borrado enseguida en una pestaña no lo reenvía otra que lo tenía pendiente', async () => {
 const s = new Servidor(), n = new Navegador(s), t = trazo(idMarca('g'));
 n.red.mover(EN_A);
 await n.red.marcar(t);
 const m = new Navegador(s, { almacen: n.almacen, secreto: n.secreto });
 m.red.mover(EN_A);
 await n.entra();
 await n.red.quitar(idEnCalle(A, t.pieza));
 await n.pasa(50);
 assert.equal(n.v.pendientes, 0);
 await m.entra();
 await m.pasa(5000);
 assert.deepEqual([m.de('marca').length, trazosDe(n.v), trazosDe(m.v)], [0, [], []]);
});

/** El almacén, con lo que se escribe parado hasta que se suelte. */
function conFreno(disco: Almacen, metodos: (keyof Almacen)[]) {
 let soltar = () => {}, puerta: Promise<void> | null = null;
 const almacen = new Proxy(disco, { get: (o, k) => async (...a: unknown[]) => {
  if (metodos.includes(k as keyof Almacen)) await puerta;
  return (o as unknown as Record<PropertyKey, (...a: unknown[]) => unknown>)[k](...a);
 } });
 return { almacen, parar: () => { puerta = new Promise(r => { soltar = () => { puerta = null; r(); }; }); }, soltar: () => soltar() };
}

test('nada se envía antes de estar guardado, aunque se ve ya', async () => {
 for (const metodo of ['ponerMia', 'ponerPendiente'] as const) {
  const disco = almacenEnMemoria(), freno = conFreno(disco, [metodo]), s = new Servidor(), t = trazo(idMarca('g'));
  const n = await new Navegador(s, { almacen: freno.almacen }).entra();
  freno.parar();
  const guardada = n.red.marcar(t);
  await n.pasa(1000);
  assert.deepEqual([trazosDe(n.v), n.de('marca').length], [[t.id], 0]);
  // se cierra la pestaña a medias: no ha salido nada que luego no se pueda borrar
  const m = new Navegador(s, { almacen: disco, secreto: n.secreto });
  await m.entra();
  assert.deepEqual([trazosDe(m.v), s.guardadas()], [[], []]);
  m.cierra();
  freno.soltar();
  await guardada;
  await n.pasa(1000);
  assert.deepEqual([s.guardadas(), n.v.pendientes], [[t.id], 0]);
 }
});

test('al salir una marca ya está apuntado que ha salido, y al recargar se puede borrar', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), t = trazo(idMarca('g'));
 let apuntado: Promise<Pendiente[]> | null = null;
 s.traga = m => { if (m.t === 'marca') apuntado = n.almacen.pendientes(); return false; };
 s.pierde = m => m.t === 'hecho';
 await n.red.marcar(t);
 await n.pasa();
 assert.deepEqual((await apuntado!).map(p => [p.id, p.enviada]), [[t.id, true]]);
 s.traga = s.pierde = null;
 const m = n.recarga();
 m.red.mover(EN_A);
 await m.pasa();
 assert.ok(m.red.esMia(idEnCalle(A, t.pieza)));
 await m.red.quitar(idEnCalle(A, t.pieza));
 await m.entra();
 await m.pasa(5000);
 assert.deepEqual([trazosDe(m.v), m.v.pendientes, m.de('quitar').length], [[], 0, 1]);
 const nuevo = await new Navegador(s).entra();
 assert.deepEqual(trazosDe(nuevo.v), []);
});

test('una firma que el servidor ya no conoce no vuelve a darse por subida al reconectar', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), f = await firmaDe(), p = poster(f.id, { s: 8 });
 await n.red.marcar(poster(f.id), f.imagen);
 await n.pasa();
 s.db.exec('DELETE FROM firmas');
 s.traga = m => m.t === 'firma';
 await n.red.marcar(p, f.imagen);
 await n.pasa();
 assert.ok(!(await n.almacen.mias()).has(f.id));
 s.traga = null;
 s.cortar();
 await n.pasa(5000);
 assert.ok(s.guardadas().includes(p.id));
 assert.deepEqual([n.v.posters.length, n.v.pendientes, n.avisos], [2, 0, []]);
});

test('una marca confirmada y borrada antes de que llegue su cuadro no reaparece', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), t = trazo(idMarca('g'), { edificio: 'b' });
 s.traga = m => m.t === 'ver';
 n.red.mover(EN_B);
 await n.pasa();
 await n.red.marcar(t);
 await n.pasa(1000);
 await n.red.quitar(idEnCalle(B, t.pieza));
 await n.pasa(16);
 n.olvidar();
 await n.pasa(5000);
 s.traga = null;
 s.cortar();
 await n.pasa(5000);
 assert.ok(n.vistas.every(v => trazosDe(v).length === 0));
 assert.equal(n.v.pendientes, 0);
});

test('la firma de lo pendiente se vuelve a guardar aunque ya se tuviera a la vista', async () => {
 const f = await firmaDe(), p = poster(f.id, { s: 8 }), disco = almacenEnMemoria();
 let tirada = false;
 const almacen = new Proxy(disco, { get: (o, k) => (...a: unknown[]) => {
  if (k === 'ponerFirma') tirada = false;
  if (k === 'firma' && tirada) return Promise.resolve(null);
  return (o as unknown as Record<PropertyKey, (...a: unknown[]) => unknown>)[k](...a);
 } });
 const s = new Servidor(), n = new Navegador(s, { almacen });
 n.red.mover(EN_A);
 await n.red.marcar(poster(f.id), f.imagen);
 await n.pasa();
 tirada = true; // otra pestaña ha hecho sitio
 await n.red.marcar(p, f.imagen);
 const m = await n.recarga().entra();
 await m.pasa(1000);
 assert.ok(s.guardadas().includes(p.id));
 assert.deepEqual(m.v.firmas, { [f.id]: f.imagen });
});

test('abrir y «ver» también tienen un plazo', async () => {
 const s = new Servidor(), n = new Navegador(s);
 s.mudo = true;
 n.red.mover(EN_A);
 n.conexion.encender();
 await n.pasa(19_000);
 assert.deepEqual([n.v.estado, n.enchufes.length], ['conectando', 1]);
 await n.pasa(2100);
 assert.equal(n.enchufes.length, 2);
 assert.equal(n.enchufes[0].readyState, 3);
 await n.pasa(24_000);
 assert.equal(n.enchufes.length, 3, 'cada vez más tarde');
 s.mudo = false;
 s.traga = m => m.t === 'ver';
 await n.pasa(27_000);
 assert.deepEqual([n.v.estado, n.enchufes.length], ['conectada', 4]);
 s.traga = null;
 await n.pasa(30_000);
 assert.equal(n.enchufes.length, 4, 'a «ver» se le da más tiempo');
 await n.pasa(40_000);
 assert.equal(n.enchufes.length, 5);
 assert.equal(n.v.estado, 'conectada');
 await n.pasa(60_000);
 assert.equal(n.enchufes.length, 5, 'contestado todo, no se corta');
});

test('si «ver» falla siempre, se vuelve a conectar cada vez más tarde', async t => {
 t.mock.method(console, 'error', () => {});
 const s = new Servidor(), n = await new Navegador(s).entra();
 await n.red.marcar(trazo(idMarca('g')));
 await n.pasa(3000);
 s.fallar = /SELECT n FROM marcas|SELECT hasta/;
 // despierta sin nada leído
 s.reiniciar();
 const antes = n.enchufes.length;
 await n.pasa(600_000);
 const veces = n.enchufes.length - antes;
 assert.ok(veces >= 10 && veces <= 17, `${veces} conexiones en 10 minutos`);
 // en cuanto contesta, se olvida la espera
 s.fallar = null;
 await n.pasa(60_000);
 assert.equal(n.v.estado, 'conectada');
 s.cortar();
 await n.pasa(1100);
 assert.equal(n.v.estado, 'conectada');
});

test('si llegan unos cuadros pero siempre falla otro, también se espera cada vez más', async t => {
 t.mock.method(console, 'error', () => {});
 // el que falla, el último, uno de en medio o el primero; y la base entera, con el cuadro propio aún en la memoria del servidor
 for (const caso of ['1,1', '0,1', A, 'solo queda el propio']) {
  const s = new Servidor(), n = await new Navegador(s).entra();
  await n.red.marcar(trazo(idMarca('g')));
  await n.pasa(3000);
  if (caso.includes(',')) { s.roto = caso; s.reiniciar(); } else {
   const { abiertos } = s.barrio as unknown as { abiertos: Map<string, unknown> };
   assert.ok(abiertos.has(A));
   for (const k of [...abiertos.keys()]) if (k !== A) abiertos.delete(k);
   s.fallar = /SELECT/;
   s.cortar();
  }
  const antes = n.enchufes.length;
  await n.pasa(600_000);
  const veces = n.enchufes.length - antes;
  assert.ok(veces >= 10 && veces <= 17, `${caso}: ${veces} conexiones en 10 minutos`);
  s.roto = s.fallar = null;
  await n.pasa(60_000);
  assert.equal(n.v.estado, 'conectada', caso);
  s.cortar();
  await n.pasa(1100);
  assert.equal(n.v.estado, 'conectada', `${caso}: contestado todo, se olvida la espera`);
 }
});

test('un cuadro que tarda en llegar no se pide otra vez', async () => {
 const s = new Servidor(), n = new Navegador(s), t = trazo(idMarca('g'));
 const tarde: string[] = [];
 s.pierde = m => m.t === 'cuadro' && !!tarde.push(JSON.stringify(m));
 n.red.mover(EN_A);
 n.conexion.encender();
 await n.pasa(100);
 await n.red.marcar(t); // su respuesta va detrás de los cuadros: tampoco cuentan para ella los 20 s
 s.pierde = m => m.t === 'hecho' && !!tarde.push(JSON.stringify(m));
 for (let i = 0; i < 3; i++) {
  await n.pasa(50_000);
  assert.equal(n.enchufes.length, 1);
  n.enchufes[0].llega(tarde.shift()!);
 }
 s.pierde = null;
 await n.pasa(59_000);
 assert.equal(n.enchufes.length, 1, 'aún faltan seis');
 await n.pasa(3000);
 assert.equal(n.enchufes.length, 2);
});

test('como mucho un cambio por fotograma, y con la pestaña oculta no se pierde el último', async () => {
 const s = new Servidor(), n = new Navegador(s), pieza = idMarca('g');
 n.red.mover(EN_A);
 await n.pasa();
 const antes = n.vistas.length;
 for (let i = 0; i < 20; i++) await n.red.marcar(trazo(pieza));
 await n.pasa(16);
 assert.equal(n.vistas.length, antes + 1);
 assert.equal(trazosDe(n.v).length, 20);
 const reloj = new RelojFalso(), global = globalThis as { requestAnimationFrame?: unknown };
 let veces = 0, fotograma: (() => void) | null = null;
 global.requestAnimationFrame = (f: () => void) => { fotograma = f; return 1; };
 try {
  alFotograma(() => veces++, reloj);
  await reloj.avanza(1000); // oculta: el fotograma no llega
  assert.equal(veces, 1);
  fotograma!();
  alFotograma(() => veces++, reloj);
  fotograma!();
  await reloj.avanza(1000);
  assert.equal(veces, 2);
 } finally { delete global.requestAnimationFrame; }
});

test('de las firmas guardadas sobran las menos usadas, nunca las que esperan', () => {
 const fichas = [{ id: 'fa', peso: 5, uso: 1 }, { id: 'fb', peso: 5, uso: 3 }, { id: 'fc', peso: 5, uso: 2 }, { id: 'fd', peso: 5, uso: 4 }];
 assert.deepEqual(sobrantes(fichas, new Set(), 20), []);
 assert.deepEqual(sobrantes(fichas, new Set(), 11), ['fa', 'fc']);
 assert.deepEqual(sobrantes(fichas, new Set(['fa']), 11), ['fc', 'fb']);
 assert.deepEqual(sobrantes(fichas, new Set(ids(fichas)), 0), []);
});

test('si el disco falla, se sigue en memoria y sin perder nada', async () => {
 const disco = almacenEnMemoria(), marcas = [1, 2, 3].map(i => trazo(idMarca('g'), { s: 5 * i }));
 const pendiente = (i: number): Pendiente => ({ orden: i, id: marcas[i - 1].id, marca: marcas[i - 1] }), [, dos, tres] = ids(marcas);
 let roto = false;
 const fragil = new Proxy(disco, { get: (o, k) => (...a: unknown[]) => (roto ? Promise.reject(new Error('sin sitio')) : (o as unknown as Record<PropertyKey, (...a: unknown[]) => unknown>)[k](...a)) });
 const a = conRespaldo(fragil);
 await a.esDe('uno');
 await a.ponerPendiente(pendiente(1));
 await a.ponerPendiente(pendiente(2));
 await a.ponerCuadro(A, 3, vacio(), 'uno');
 roto = true;
 await a.ponerPendiente(pendiente(3));
 await a.quitarPendiente(marcas[0].id);
 await a.ponerCuadro(A, 7, vacio(), 'uno');
 await a.ponerFirma('f1', 'imagen');
 await a.ponerMia('x');
 assert.deepEqual([ids(await a.pendientes()), (await a.cuadro(A))?.n, await a.firma('f1'), [...await a.mias()]], [[dos, tres], 7, 'imagen', ['x']]);
 assert.equal(await a.cuadro(B), null);
 roto = false;
 assert.deepEqual([ids(await a.pendientes()), (await a.cuadro(A))?.n, await a.firma('f1'), [...await a.mias()]], [[dos, tres], 7, 'imagen', ['x']]);
 await a.ponerCuadro(A, 8, vacio(), 'uno');
 assert.equal((await a.cuadro(A))?.n, 8);

 // y con lo compartido encima, todo sigue funcionando
 roto = true;
 const s = new Servidor(), n = new Navegador(s, { almacen: a }), f = await firmaDe();
 await n.red.marcar(poster(f.id), f.imagen);
 await n.entra();
 assert.equal(n.v.posters.length, 1);
 assert.equal(s.guardadas().filter(id => id[0] === 'p').length, 1);
});

// ——— otro servidor en la misma dirección, o el mismo vacío ———

test('si el servidor es otro, lo que había deja de verse y lo pendiente se envía', async () => {
 for (const abierta of [false, true]) {
  const reloj = new RelojFalso(), s = new Servidor(reloj), n = await new Navegador(s).entra(), f = await firmaDe();
  const viejo = poster(f.id), pintado = trazo(idMarca('g'), { s: 12 });
  await n.red.marcar(viejo, f.imagen);
  await n.red.marcar(pintado);
  await n.pasa(3000);
  // otro ha llegado más lejos en la numeración que lo que este tenía
  const nuevo = new Servidor(reloj), otro = await new Navegador(nuevo).entra(), g = await firmaDe(2), suyo = poster(g.id, { s: 30 });
  for (let i = 0; i < 5; i++) await otro.red.marcar(trazo(idMarca('g'), { s: 40 + i * 4 }));
  await otro.red.marcar(suyo, g.imagen);
  await otro.pasa(3000);
  s.caido = true;
  s.cortar();
  const sinSalir = poster(f.id, { s: 20 }), otroTrazo = trazo(pintado.pieza, { s: 12 });
  await n.red.marcar(sinSalir, f.imagen);
  await n.red.marcar(otroTrazo);
  await n.pasa(100);
  assert.equal(n.v.posters.length, 2, 'sin conexión se sigue viendo lo de antes');
  let m = n;
  if (abierta) { s.sustituto = nuevo; s.caido = false; } else m = n.recarga(nuevo);
  if (!abierta) await m.entra(); else await m.pasa(5000);
  m.vistas = m.vistas.slice(-1);
  await m.pasa(5000);
  assert.deepEqual(ids(m.v.posters).sort(), [suyo, sinSalir].map(p => idEnCalle(A, p.id)).sort());
  assert.equal(trazosDe(m.v).length, 6);
  assert.ok(trazosDe(m.v).includes(otroTrazo.id) && !trazosDe(m.v).includes(pintado.id));
  assert.ok(m.vistas.every(v => !ids(v.posters).includes(idEnCalle(A, viejo.id))));
  assert.equal(m.v.pendientes, 0);
  assert.deepEqual(m.de('firma').filter(x => x.id === f.id).length, abierta ? 2 : 1, 'la firma se sube al nuevo');
  assert.deepEqual(m.avisos, []);
  assert.equal(m.red.esMia(idEnCalle(A, sinSalir.id)), true);
  // y lo guardado ya es solo lo nuevo
  await m.pasa(3000);
  const c = (await m.almacen.cuadro(A))!.cuadro;
  assert.deepEqual([c.posters.length, c.trazos.length], [2, 6]);
 }
});

test('el mismo servidor no obliga a bajar nada otra vez', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), t = trazo(idMarca('g'));
 await n.red.marcar(t);
 await n.pasa(3000);
 s.reiniciar();
 const m = await n.recarga().entra(), [pedido] = m.de('ver');
 assert.ok(pedido.cuadros[A] > 0);
 assert.deepEqual(trazosDe(m.v), [t.id]);
});

test('con dos pestañas, la segunda también se entera de que el servidor es otro', async () => {
 const reloj = new RelojFalso(), s = new Servidor(reloj), n = await new Navegador(s).entra(), t = trazo(idMarca('g'));
 const m = await new Navegador(s, { almacen: n.almacen, secreto: n.secreto }).entra();
 await n.red.marcar(t);
 await n.pasa(35_000);
 const nuevo = new Servidor(reloj);
 s.sustituto = nuevo;
 s.cortar();
 await n.pasa(10_000);
 for (const x of [n, m]) assert.deepEqual([x.v.estado, trazosDe(x.v)], ['conectada', []]);
 // lo que una pestaña guarde aún del de antes no se mezcla
 await n.almacen.ponerCuadro(A, 9, { ...vacio(), trazos: [{ ...t, n: 9 }] }, 'el de antes');
 assert.notEqual((await n.almacen.cuadro(A))?.n, 9);
});

test('si lo de otro servidor no se puede borrar del disco, no se usa', async () => {
 const disco = almacenEnMemoria();
 await disco.esDe('uno');
 await disco.ponerCuadro(A, 3, vacio(), 'uno');
 await disco.ponerMia('f1');
 await disco.ponerMia(A + ':t1');
 const fragil = new Proxy(disco, { get: (o, k) => (...a: unknown[]) => (k === 'esDe' ? Promise.reject(new Error('no')) : (o as unknown as Record<PropertyKey, (...a: unknown[]) => unknown>)[k](...a)) });
 const a = conRespaldo(fragil);
 assert.deepEqual([await a.servidor(), (await a.cuadro(A))?.n], ['uno', 3]);
 await a.mias();
 await a.esDe('dos');
 assert.deepEqual([await a.servidor(), await a.cuadro(A), [...await a.mias()]], ['dos', null, [A + ':t1']]);
 await a.ponerCuadro(A, 1, vacio(), 'dos');
 assert.equal((await a.cuadro(A))?.n, 1);
});

test('la base de datos del navegador es de esta web y de ese servidor', () => {
 const a = nombreDeBase('/pega/', 'wss://uno/malasana');
 assert.equal(nombreDeBase('/pega/index.html', 'wss://uno/malasana'), a);
 assert.equal(new Set([a, nombreDeBase('/otra/', 'wss://uno/malasana'), nombreDeBase('/pega/', 'wss://dos/malasana')]).size, 3);
});

// ---------- los demás jugadores ----------
type Yo = Parameters<Directo['apuntar']>[0];
/** Con los muñecos encendidos, como en `useCompartido`. */
async function conMuneco(s: Servidor, p: Punto = EN_A) {
 const n = new Navegador(s), d = new Directo(m => n.conexion.enviar(m), () => s.reloj.ms);
 n.red.alMoverse = m => d.recibir(m);
 n.red.retraso = () => d.retraso;
 await n.entra(p);
 return { n, d };
}
const de = (x: number): Yo => ({ x, y: 0, z: 5, rumbo: 0, gesto: 'pie' });

test('dos que andan se ven por detrás, con un mensaje cada 2 s cada uno; solo, ninguno', async () => {
 const s = new Servidor(), a = await conMuneco(s);
 const andar = async (ms: number, ...quien: { d: Directo }[]) => { const t0 = s.reloj.ms; for (let t = 0; t < ms; t += 100) { quien.forEach((q, i) => q.d.apuntar(de(50 + i + (s.reloj.ms - t0) * 0.002))); await s.reloj.avanza(100); } };
 await andar(10_000, a);
 assert.equal(a.n.de('ruta').length, 0);
 const b = await conMuneco(s);
 await andar(60_000, a, b);
 for (const { n } of [a, b]) assert.ok(n.de('ruta').length >= 29 && n.de('ruta').length <= 31, `${n.de('ruta').length}`);
 const [visto] = b.d.en();
 assert.equal(b.d.en().length, 1);
 assert.ok(Math.abs(visto.x - (50 + (60_000 - 2300) * 0.002)) < 0.5, `${visto.x}`);
 a.n.cierra();
 await s.reloj.avanza(3000);
 b.d.en();
 assert.deepEqual(b.d.en(), []);
});

test('al cortarse la conexión no queda nadie, y al volver se le ve otra vez', async () => {
 const s = new Servidor(), a = await conMuneco(s), b = await conMuneco(s);
 for (const t of [1, 2]) { a.d.apuntar(de(50 + t)); await s.reloj.avanza(100); }
 assert.equal(b.d.en().length, 1);
 s.cortar();
 await s.reloj.avanza(1);
 assert.deepEqual(b.d.en(), []);
 assert.equal(b.d.retraso, 0);
 await s.reloj.avanza(5000);
 a.d.apuntar(de(60));
 await s.reloj.avanza(100);
 assert.deepEqual(b.d.en().map(v => v.x), [60]);
});

test('la marca de otro espera a su muñeco; la propia sale ya, y no hace perder la ajena', async () => {
 const s = new Servidor(), a = await conMuneco(s), b = await conMuneco(s), ajena = trazo(idMarca('g')), propia = trazo(idMarca('g'), { s: 9 });
 await a.n.red.marcar(ajena);
 await s.reloj.avanza(200);
 assert.deepEqual([trazosDe(a.n.v), trazosDe(b.n.v)], [[ajena.id], []]);
 await b.n.red.marcar(propia); // se confirma con una n mayor
 await s.reloj.avanza(200);
 assert.deepEqual(trazosDe(b.n.v), [propia.id]);
 await s.reloj.avanza(1600);
 assert.deepEqual(trazosDe(b.n.v), [propia.id]);
 await s.reloj.avanza(500);
 assert.deepEqual(trazosDe(b.n.v).sort(), [ajena.id, propia.id].sort());
});

test('a quien persiguen se le ve con su policía, y la lata de otro la para en los dos sitios', async () => {
 const Z = zonaReal(), M = crearMundo(Z), RED = crearRed(Z), PARED: Punto = [81.7, 225.3];
 const patrulla = new Patrulla(M, p => rutaHasta(RED, M, p), () => 0);
 const huir = (dt: number) => patrulla.avanzar(dt, { p: PARED, v: [0, 0], creando: true, caido: true }); // en el suelo no lo detienen
 for (let i = 0; i < 3000 && patrulla.estado.fase !== 'persecucion'; i++) huir(1 / 60);
 assert.equal(patrulla.estado.fase, 'persecucion');
 const s = new Servidor(), a = await conMuneco(s), b = await conMuneco(s), c = await conMuneco(s, EN_C), latas: [number, number][] = [];
 a.d.alLata = (de, poli) => { latas.push([de, poli]); patrulla.aturdirA(poli, 10); };
 const en = (dx: number): Yo => ({ x: PARED[0] + dx, y: 0, z: PARED[1], rumbo: 0, gesto: 'pie' });
 const pasar = async (ms: number, cada = () => {}) => { for (let t = 0; t < ms; t += 100) { huir(0.1); a.d.apuntar(en(0), fotoPolicia(patrulla.estado, () => 0)); b.d.apuntar(en(8)); await s.reloj.avanza(100); cada(); } };
 let vistos = b.d.en();
 await pasar(3000, () => { vistos = b.d.en(); });
 const [ella] = vistos, poli = ella.policia!.polis[0].id;
 assert.deepEqual([ella.policia!.fase, ella.policia!.polis.map(p => p.id).sort()], ['persecucion', [...patrulla.estado.polis].sort()]);
 assert.ok(b.d.retrasoDe(ella.quien) < 2300, 'ya se le acorta el retraso');
 c.d.tirar(ella.quien, poli);
 await pasar(300);
 assert.deepEqual(latas, []);
 b.d.tirar(ella.quien, poli);
 let tarda = 0;
 await pasar(4000, () => { const x = b.d.en()[0].policia!.polis.find(p => p.id === poli)!; if (x.gesto !== 'aturdido' && !tarda) return; tarda ||= s.reloj.ms; });
 assert.equal(latas.length, 1);
 assert.equal(latas[0][1], poli);
 const suyo = patrulla.estado.agentes.find(x => x.poli === poli)!, visto = b.d.en()[0].policia!.polis.find(p => p.id === poli)!;
 assert.equal(visto.gesto, 'aturdido');
 assert.ok(Math.hypot(visto.x - suyo.p[0], visto.z - suyo.p[1]) < 0.5);
 assert.ok(tarda, 'se le ve parado');
});

// ---------- el cebo ----------
/** A, perseguido y en el suelo (no lo detienen), y los demás a unos metros, con su patrulla cada uno. */
async function conCebo(...otros: number[]) {
 const Z = zonaReal(), M = crearMundo(Z), RED = crearRed(Z), PARED: Punto = [81.7, 225.3], s = new Servidor();
 const jugador = async (dz: number) => {
  const { n, d } = await conMuneco(s), p: Punto = [PARED[0] - (dz && 2), PARED[1] + dz], patrulla = new Patrulla(M, q => rutaHasta(RED, M, q), () => 0), cebo = new Cebo(), relevo = new Relevo();
  const j = { n, d, p, patrulla, cebo, relevo, pinta: false, vistos: d.en(), contestan: [] as (string | null)[], da: [] as boolean[], quien: 0 };
  d.alPedir = (de, poli) => {
   const a = patrulla.ceder(poli);
   if (a) relevo.cedido(de, poli, { id: poli, x: a.p[0], y: a.y, z: a.p[1], rumbo: a.rumbo, gesto: 'corre', velocidad: 7 });
   j.da.push(!!a);
   return !!a;
  };
  d.alContestar = (de, poli, si) => {
   const r = cebo.contesta(de, poli, si), v = j.vistos.flatMap(x => x.policia?.polis ?? []).find(x => x.id === poli);
   j.contestan.push(r);
   if (r === 'mio' && v && patrulla.prestar(crearJugador(M, [v.x, v.z], v.rumbo), poli, p)) d.deprisa();
  };
  return j;
 };
 const a = await jugador(0), resto = [];
 for (const dz of otros) resto.push(await jugador(dz));
 const todos = [a, ...resto];
 for (let i = 0; i < 3000 && a.patrulla.estado.fase !== 'persecucion'; i++) a.patrulla.avanzar(1 / 60, { p: a.p, v: [0, 0], creando: true, caido: true });
 const pasar = async (ms: number, cada = () => {}) => {
  for (let t = 0; t < ms; t += 100) {
   for (const j of todos) {
    j.patrulla.esperandoPrestado = j.cebo.esperando;
    j.patrulla.avanzar(0.1, { p: j.p, v: [0, 0], creando: j === a, caido: true });
    j.d.apuntar({ x: j.p[0], y: 0, z: j.p[1], rumbo: 0, gesto: 'pie' }, fotoPolicia(j.patrulla.estado, () => 0));
    j.vistos = j.relevo.unir(j.d.en(), j.patrulla.estado.agentes.map(x => x.poli!), 0.1, () => true);
    const pide = j.cebo.avanzar(0.1, j.pinta && j.patrulla.libreDelTodo, () => quienMeVe(j.p, j.vistos, () => true, () => 0, q => j.d.retrasoDe(q), q => j.cebo.vetado(q)));
    if (pide) j.d.pedir(pide.quien, pide.poli);
   }
   cada();
   await s.reloj.avanza(100);
  }
 };
 await pasar(8000);
 return { s, a, resto, pasar };
}
const polisDe = (j: { vistos: ReturnType<Directo['en']> }) => j.vistos.flatMap(x => x.policia?.polis.map(p => p.id) ?? []).sort();

test('uno pinta delante y se lleva a uno: cada cual con el suyo, y un tercero ve siempre a los dos', async () => {
 const { a, resto: [b, c], pasar } = await conCebo(9, -9), dos = [...a.patrulla.estado.polis].sort();
 assert.deepEqual([polisDe(b), polisDe(c)], [dos, dos]);
 b.pinta = true;
 let tarda = 0, t = 0;
 await pasar(10_000, () => {
  t += 100;
  assert.deepEqual(polisDe(c), dos, `C, a los ${t} ms`);
  assert.deepEqual([...polisDe(a), ...a.patrulla.estado.agentes.map(x => x.poli!)].sort(), dos, `A, a los ${t} ms`);
  assert.deepEqual([...polisDe(b), ...b.patrulla.estado.agentes.map(x => x.poli!)].sort(), dos, `B, a los ${t} ms`);
  if (b.patrulla.estado.agentes.length && !tarda) tarda = t;
 });
 assert.ok(tarda && tarda <= 1000, `${tarda} ms`);
 assert.deepEqual([a.patrulla.estado.agentes.length, b.patrulla.estado.agentes.length, a.da, b.contestan], [1, 1, [true], ['mio']]);
 assert.equal(a.patrulla.estado.fase, 'persecucion');
});

test('dos lo piden a la vez: uno se lo lleva y el otro no', async () => {
 const { a, resto: [b, c], pasar } = await conCebo(9, 9.5);
 b.pinta = c.pinta = true;
 await pasar(4000);
 assert.equal(a.da.filter(Boolean).length, 1);
 assert.ok(a.da.length >= 2);
 assert.deepEqual([a.patrulla.estado.agentes.length, b.patrulla.estado.agentes.length + c.patrulla.estado.agentes.length], [1, 1]);
});

test('si el perseguido se cae antes de contestar, se le deja de esperar', async () => {
 const { s, a, resto: [b], pasar } = await conCebo(9);
 s.traga = m => m.t === 'coger';
 b.pinta = true;
 await pasar(300);
 a.n.cierra();
 assert.equal(b.cebo.esperando, true);
 b.pinta = false;
 await pasar(5200);
 assert.deepEqual([b.cebo.esperando, b.patrulla.libreDelTodo], [false, true]);
});

test('si el cebo se cae con el policía, el otro sigue con uno y los demás dejan de ver al que se fue', async () => {
 const { a, resto: [b, c], pasar } = await conCebo(9, -9);
 b.pinta = true;
 await pasar(3000);
 assert.equal(b.patrulla.estado.agentes.length, 1);
 b.n.cierra();
 b.d.apuntar = () => {};
 await pasar(8000);
 assert.deepEqual([a.patrulla.estado.agentes.length, polisDe(a), polisDe(c)], [1, [], a.patrulla.estado.agentes.map(x => x.poli!)]);
});

test('una pieza a medias propia se puede quitar desde lejos, y desde otro aparato con la misma cuenta', async () => {
 const s = new Servidor(), pieza = idMarca('g'), id = idEnCalle(A, pieza), mio = trazo(pieza), ajeno = trazo(pieza);
 const movil = await new Navegador(s).entra(), otro = await new Navegador(s).entra();
 await movil.red.marcar(mio); await otro.red.marcar(ajeno); await movil.pasa();
 const casa = await new Navegador(s, { secreto: movil.secreto }).entra(EN_C);
 assert.equal(casa.red.sabeDe(id), false);
 await casa.red.quitar(id);
 assert.equal(casa.de('quitar').length, 0, 'sin decírselo, lo que no se ve no se pide');
 await casa.red.quitar(id, true); await casa.pasa();
 assert.deepEqual(trazosDe(movil.v), [ajeno.id], 'solo lo mío');
});
test('lo pintado con la misma cuenta en otro aparato se reconoce, y entonces es mío', async () => {
 const s = new Servidor(), pieza = idMarca('g'), id = idEnCalle(A, pieza), mio = trazo(pieza), ajeno = trazo(pieza);
 const movil = await new Navegador(s).entra(), otro = await new Navegador(s).entra();
 await movil.red.marcar(mio); await otro.red.marcar(ajeno); await movil.pasa();
 const casa = await new Navegador(s, { secreto: movil.secreto }).entra();
 assert.equal(casa.red.sabeDe(id), true); assert.equal(casa.red.esMia(id), false);
 casa.red.reconocer(id, t => t === mio.id); await casa.pasa();
 assert.deepEqual(casa.red.misTrazos(id).map(t => t.id), [mio.id]); assert.equal(casa.red.todaMia(id), false);
 assert.ok((await casa.almacen.mias()).has(idEnCalle(A, mio.id)), 'y sigue siéndolo al recargar');
});

test('en el calabozo no se insiste; al día siguiente, tras salir de la calle, se vuelve a entrar sin recargar', async () => {
 const n = await new Navegador(new Servidor(new RelojFalso(), { clave: 'abc' }), { clave: 'abc' }).entra();
 n.enchufes[0].llega('{"t":"fuera","motivo":"calabozo"}');
 await n.pasa(200_000);
 n.conexion.encender();
 await n.pasa(200_000);
 assert.deepEqual([n.v.estado, n.enchufes.length], ['en-calabozo', 1]);
 n.conexion.apagar();
 n.conexion.encender();
 await n.pasa(1000);
 assert.deepEqual([n.v.estado, n.enchufes.length], ['conectada', 2]);
});

test('a quien se echa por moderación no insiste hasta recargar, ni saliendo de la calle', async () => {
 const n = await new Navegador(new Servidor(new RelojFalso(), { clave: 'abc' }), { clave: 'abc' }).entra();
 n.enchufes[0].llega('{"t":"fuera","motivo":"moderado"}');
 await n.pasa(200_000);
 n.conexion.apagar();
 n.conexion.encender();
 await n.pasa(200_000);
 assert.deepEqual([n.v.estado, n.enchufes.length], ['moderado', 1]);
});

test('denunciar: lo ajeno desaparece para todos a la tercera persona; lo ya revisado y el tope se dicen, y sin conexión no se queda esperando', async () => {
 const s = new Servidor(), n = await new Navegador(s).entra(), otro = await new Navegador(s).entra(), piezas = Array.from({ length: LIMITES.denuncias + 1 }, () => idMarca('g'));
 for (const [i, g] of piezas.entries()) await n.red.marcar(trazo(g, { s: 5 + 4 * i }));
 await n.pasa();
 const denuncia = async (g: string) => { const r = otro.red.denunciar(idEnCalle(A, g)); await otro.pasa(); return r; };
 for (let i = 1; i < LIMITES.ocultar; i++) {
  const x = await new Navegador(s).entra(), r = x.red.denunciar(idEnCalle(A, piezas[0]));
  await x.pasa();
  assert.equal(await r, 'apuntada');
 }
 assert.equal(n.v.piezas.length, piezas.length, 'con menos se sigue viendo');
 assert.equal(await denuncia(piezas[0]), 'hecho');
 assert.deepEqual([n, otro].map(x => x.v.piezas.length), [LIMITES.denuncias, LIMITES.denuncias]);
 const m = otro.recarga();
 await m.entra();
 assert.equal(m.v.piezas.length, LIMITES.denuncias, 'tampoco al volver');
 assert.equal(await n.red.denunciar(idEnCalle(A, piezas[1])), 'fallo', 'lo propio, no');
 for (const g of piezas.slice(1, LIMITES.denuncias)) { const r = m.red.denunciar(idEnCalle(A, g)); await m.pasa(1000); assert.equal(await r, 'apuntada'); }
 const r = m.red.denunciar(idEnCalle(A, piezas.at(-1)!)); await m.pasa(1000);
 assert.equal(await r, 'cupo');
 s.pierde = x => x.t === 'cupo';
 const sin = m.red.denunciar(idEnCalle(A, piezas.at(-1)!));
 await m.pasa(); s.caido = true; s.cortar(); await m.pasa();
 assert.equal(await sin, 'fallo');
 assert.equal(await m.red.denunciar(idEnCalle(A, piezas.at(-1)!)), 'fallo');
});
