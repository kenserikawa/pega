// El servidor entero sobre un SQLite en memoria y con conexiones de mentira: qué guarda, a quién se lo manda y qué rechaza.
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { type Cuadro, avanzar, type Seguido, vacio } from '../../source/src/comun/cuadros.ts';
import { idFirma, idMarca, LIMITES, type Marca, type MarcaPegatina, type MarcaPoster, type MarcaTrazo } from '../../source/src/comun/marcas.ts';
import { type DelNavegador, type DelServidor, leerDelNavegador, leerDelServidor, VERSION } from '../../source/src/comun/protocolo.ts';
import { escribirPolicia } from '../../source/src/comun/policia.ts';
import { escribirRuta } from '../../source/src/comun/recorrido.ts';
import { indiceDe } from '../../source/src/comun/sitio.ts';
import { caja4, edificio, farola } from '../../source/src/test/zonaPrueba.ts';
import { Barrio, type Conexion, type Ficha, type Filas, type Sql } from '../src/barrio.ts';
import type { Entrada } from '../src/cuenta.ts';

const ZONA = indiceDe({
 edificios: [edificio('a', caja4(10, 10, 110, 110)), edificio('b', caja4(410, 10, 510, 110))],
 pegables: [farola([20, 5], 'fa'), farola([420, 5], 'fb')],
});
/** Los cuadros de 'a' y 'fa', y de 'b' y 'fb'. */
const A = '0,0', B = '2,0';
const HORA = 3_600_000, DIA = 24 * HORA;

/** SQLite de Node con la forma de `Sql`; cuenta las filas y puede fallar a propósito. */
class Base implements Sql {
 readonly db = new DatabaseSync(':memory:');
 fallar: RegExp | null = null;
 leidas = 0;
 exec(sql: string, ...valores: (string | number | Uint8Array | null)[]): Record<string, unknown>[] {
  if (this.fallar?.test(sql)) throw new Error('fallo de prueba');
  const filas = this.db.prepare(sql).all(...valores) as Record<string, unknown>[];
  this.leidas += filas.length;
  return filas;
 }
 filas() { return { leidas: this.leidas, escritas: Number((this.db.prepare('SELECT total_changes() AS t').get() as { t: number }).t) }; }
 transaccion<T>(f: () => T): T {
  this.db.exec('BEGIN');
  try { const r = f(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; }
 }
 escritas(): number { return Number(this.exec('SELECT total_changes() AS t')[0].t); }
 cuenta(tabla: string): number { return Number(this.exec(`SELECT COUNT(*) AS c FROM ${tabla}`)[0].c); }
 /** Todo lo guardado, en un texto. */
 todo(): string {
  return ['marcas', 'lotes', 'cuadros', 'firmas', 'autores', 'ajustes'].map(t => JSON.stringify(this.exec(`SELECT * FROM ${t}`))).join('\n');
 }
}

/** Un navegador de mentira: apunta lo que recibe y sigue los cuadros como lo hará el de verdad. */
class Cliente implements Conexion {
 ficha: Ficha = { autor: null, cuadros: [], ip: '', presente: null };
 fichas = 0;
 textos: string[] = [];
 cerrada = false;
 vistos = new Map<string, Seguido>();
 readonly secreto = idMarca('p').slice(1);
 private mundo: Mundo;
 constructor(mundo: Mundo) { this.mundo = mundo; }

 guardarFicha() { this.fichas++; }
 cerrar() { this.cerrada = true; }
 enviar(m: DelServidor) {
  // el servidor da por rota la conexión que lanza: lo que no cuadre se guarda y salta en `manda`
  try { this.recibe(m); } catch (e) { this.mundo.fallos.push(e); }
 }
 private recibe(m: DelServidor) {
  const texto = JSON.stringify(m);
  this.textos.push(texto);
  assert.deepEqual(leerDelServidor(texto), JSON.parse(texto), 'el navegador entiende todo lo que se le manda');
  const x = JSON.parse(texto) as DelServidor;
  if (x.t === 'cuadro') {
   const s = x.completo ? { n: x.n, cuadro: x.completo } : this.vistos.get(x.cuadro) ?? { n: 0, cuadro: vacio() };
   for (const nueva of x.novedades) this.avanzar(s, nueva);
   assert.equal(s.n, x.n);
   this.vistos.set(x.cuadro, s);
  } else if ((x.t === 'novedad' || x.t === 'hecho') && x.novedad) {
   const s = this.vistos.get(x.cuadro);
   assert.ok(s, 'solo llegan novedades de lo que se sigue');
   this.avanzar(s, x.novedad);
  }
 }
 private avanzar(s: Seguido, x: Parameters<typeof avanzar>[1]) {
  assert.ok(x.n > s.n, `n siempre creciente: ${x.n} tras ${s.n}`);
  avanzar(s, x);
 }

 get mensajes(): DelServidor[] { return this.textos.map(t => JSON.parse(t)); }
 de<T extends DelServidor['t']>(t: T): Extract<DelServidor, { t: T }>[] {
  return this.mensajes.filter((m): m is Extract<DelServidor, { t: T }> => m.t === t);
 }
 olvidar() { this.textos = []; }
 cuadro(k: string): Cuadro { return this.vistos.get(k)!.cuadro; }

 /** Manda uno y devuelve lo último recibido por ello. Entre mensaje y mensaje pasan 0,2 s, para no ir con prisa. */
 async manda(m: DelNavegador | string): Promise<DelServidor | undefined> {
  this.mundo.ahora += 200;
  const antes = this.textos.length;
  await this.mundo.barrio.recibir(this, typeof m === 'string' ? m : JSON.stringify(m));
  this.mundo.comprobar();
  return this.textos.length > antes ? this.mensajes.at(-1) : undefined;
 }
 async entra(...cuadros: string[]): Promise<this> {
  if (!this.mundo.conexiones.includes(this)) this.mundo.conexiones.push(this);
  await this.manda({ t: 'hola', version: VERSION, secreto: this.secreto, clave: this.mundo.clave ?? '' });
  if (cuadros.length) await this.mira(...cuadros);
  return this;
 }
 mira(...cuadros: string[]) {
  return this.manda({ t: 'ver', cuadros: Object.fromEntries(cuadros.map(k => [k, this.vistos.get(k)?.n ?? 0])) });
 }
 marca(marca: Marca) { return this.manda({ t: 'marca', marca }); }
 quita(de: string, cuadro = A) { return this.manda({ t: 'quitar', id: 'q-' + de, de, cuadro }); }
 firma(bytes: Uint8Array, id: string) { return this.manda({ t: 'firma', id, imagen: Buffer.from(bytes).toString('base64') }); }
 async conFirma(bytes = png()): Promise<string> {
  const id = await idFirma(bytes);
  assert.equal((await this.firma(bytes, id))?.t, 'hecho');
  return id;
 }
 /** Se corta: sale de la lista y se avisa. */
 sale() {
  this.mundo.conexiones = this.mundo.conexiones.filter(c => c !== this);
  this.mundo.barrio.alCerrar(this);
 }
 /** Otro navegador con el mismo secreto y lo que este tenía guardado. */
 vuelve(): Cliente {
  const c = new Cliente(this.mundo);
  Object.assign(c, { secreto: this.secreto, vistos: structuredClone(this.vistos) });
  return c;
 }
}

class Mundo {
 ahora = Date.UTC(2026, 11, 28, 10);
 /** El temporizador para guardar, si está puesto. */
 alarma: { cuando: number; f: () => void } | null = null;
 conexiones: Cliente[] = [];
 fallos: unknown[] = [];
 base = new Base();
 barrio: Barrio;
 readonly clave: string | null;
 /** Lo que admite un cuadro, si no es lo normal. */
 maxCuadro: number | undefined;
 tope: Filas | undefined;
 maxLeidas: number | undefined;
 /** Con 1, la cuenta del día no apunta nada; con 0, en cada mensaje. */
 azar: () => number = () => 1;
 constructor(clave: string | null = 'abc') { this.clave = clave; this.barrio = this.abrir(); }
 private abrir() {
  return new Barrio(this.base, ZONA, { clave: this.clave, ahora: () => this.ahora, conexiones: () => this.conexiones, maxCuadro: this.maxCuadro, tope: this.tope, maxLeidas: this.maxLeidas, azar: () => this.azar(),
   reloj: { poner: (f, ms) => this.alarma = { cuando: this.ahora + ms, f }, quitar: id => { if (this.alarma === id) this.alarma = null; } } });
 }
 /** El objeto se cae: queda lo que hubiera en la base de datos, y nadie conectado. */
 caer() { this.conexiones = []; this.alarma = null; this.barrio = this.abrir(); }
 /** Lo mismo, con todo ya guardado. */
 reiniciar() { this.guardar(); this.caer(); }
 private guardar() { if (this.alarma) this.pasa(this.alarma.cuando - this.ahora); }
 /** El objeto se duerme y despierta: las conexiones siguen, con su ficha. Con el temporizador puesto no se puede dormir: antes guarda. */
 despertar() { this.guardar(); this.barrio = this.abrir(); }
 pasa(ms: number) {
  this.ahora += ms;
  const a = this.alarma;
  if (a && a.cuando <= this.ahora) { this.alarma = null; a.f(); }
  this.comprobar();
 }
 cliente() { return new Cliente(this); }
 comprobar() { if (this.fallos.length) throw this.fallos[0]; }
}

/** Cabecera de un PNG de `lado` px y relleno hasta `peso` bytes. */
function png(lado = 256, peso = 100, distinto = 0): Uint8Array {
 const b = new Uint8Array(peso);
 b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
 new DataView(b.buffer).setUint32(16, lado);
 new DataView(b.buffer).setUint32(20, lado);
 b[30] = distinto;
 return b;
}
const poster = (firma: string, mas: Partial<MarcaPoster> = {}): MarcaPoster =>
 ({ tipo: 'poster', id: idMarca('p'), firma, edificio: 'a', tramo: 0, s: 5, y: 1.5, giro: 0, ...mas });
const pegatina = (firma: string, mas: Partial<MarcaPegatina> = {}): MarcaPegatina =>
 ({ tipo: 'pegatina', id: idMarca('s'), firma, objeto: 'fa', parte: 'columna', cara: 0, u: 1, v: 1.5, giro: 0, ...mas });
const trazo = (pieza: string, mas: Partial<MarcaTrazo> = {}): MarcaTrazo =>
 ({ tipo: 'trazo', id: idMarca('t'), pieza, edificio: 'a', tramo: 0, s: 5, y: 1.45, ancho: 3, alto: 1.9, color: '#ff00aa', grosor: 40, puntos: [0, 0, 100, 50], ...mas });
const ids = (lista: { id: string }[]) => lista.map(m => m.id);

/** Lo que recibe quien entra de cero: siempre el cuadro entero. */
async function deCero(m: Mundo, k = A): Promise<Cuadro> {
 const c = await m.cliente().entra(k);
 c.sale();
 return c.cuadro(k);
}

/** `cuantos` trazos en una pieza, cambiando de autor cada 300: hay pruebas que cuentan con que sean varios. */
async function pintar(m: Mundo, pieza: string, cuantos: number, mas: Partial<MarcaTrazo> = {}): Promise<{ autor: Cliente; trazos: MarcaTrazo[] }> {
 const trazos = Array.from({ length: cuantos }, () => trazo(pieza, mas));
 let autor!: Cliente;
 for (const [i, t] of trazos.entries()) {
  if (i % 300 === 0) autor = await m.cliente().entra(A);
  assert.equal((await autor.marca(t))?.t, 'hecho');
 }
 return { autor, trazos };
}

/** El servidor escribe el fallo en la consola: aquí se recoge para comprobarlo. */
const callar = (t: TestContext) => t.mock.method(console, 'error', () => {});

test('lo que pega uno le llega al que mira ese cuadro y no al que mira otro', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), carlos = await m.cliente().entra(B);
 const p = poster(await ana.conFirma());
 for (const c of [ana, berta, carlos]) c.olvidar();
 const hecho = await ana.marca(p);
 assert.ok(hecho?.t === 'hecho' && hecho.novedad && 'marca' in hecho.novedad);
 assert.deepEqual([hecho.id, hecho.cuadro, hecho.novedad.marca], [p.id, A, p]);
 assert.deepEqual(berta.mensajes, [{ t: 'novedad', cuadro: A, novedad: hecho.novedad }]);
 assert.equal(ana.mensajes.length, 1); // a su autor, solo el «hecho»
 assert.deepEqual(carlos.mensajes, []);
 assert.deepEqual(ana.cuadro(A), berta.cuadro(A));
});

test('ver sustituye a los cuadros de antes', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A, B), berta = await m.cliente().entra(A);
 await berta.mira(B);
 assert.deepEqual(berta.ficha.cuadros, [B]);
 berta.olvidar();
 const firma = await ana.conFirma(), enB = pegatina(firma, { objeto: 'fb' });
 await ana.marca(pegatina(firma));
 await ana.marca(enB);
 assert.deepEqual(berta.de('novedad').map(x => x.cuadro), [B]);
 assert.deepEqual(ids(berta.cuadro(B).pegatinas), [enB.id]);
});

test('quien marca un cuadro que no sigue no recibe la novedad, para no saltarse otras', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(B);
 const p = poster(await ana.conFirma());
 assert.deepEqual(await ana.marca(p), { t: 'hecho', id: p.id, cuadro: A, novedad: null });
 assert.deepEqual(ids((await deCero(m)).posters), [p.id]);
});

test('nadie recibe nunca un autor', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), pieza = idMarca('g');
 const firma = await ana.conFirma(), p = poster(firma);
 await ana.marca(p);
 await ana.marca(pegatina(firma));
 for (let i = 0; i < 60; i++) await ana.marca(trazo(pieza));
 await ana.quita(p.id);
 const nueva = await m.cliente().entra(A); // el cuadro entero, ya rehecho
 await nueva.manda({ t: 'firmas', ids: [firma] });
 await berta.quita(pieza);
 const autores = m.base.exec('SELECT autor FROM autores').map(f => String(f.autor));
 assert.equal(autores.length, 1);
 assert.equal(autores[0], ana.ficha.autor);
 assert.match(m.base.todo(), /\\"autor\\"/); // en la base sí está
 for (const texto of [ana, berta, nueva].flatMap(c => c.textos)) {
  assert.ok(!texto.includes('"autor"'));
  for (const c of [ana, berta, nueva]) assert.ok(!texto.includes(c.ficha.autor!) && !texto.includes(c.secreto));
 }
 for (const c of [ana, berta, nueva]) assert.ok(!m.base.todo().includes(c.secreto), 'el secreto no se guarda');
});

test('sin clave no se entra', async () => {
 const m = new Mundo(), hola = { t: 'hola', version: VERSION, secreto: idMarca('p').slice(1), clave: 'otra' } as const;
 const mala = m.cliente();
 assert.deepEqual(await mala.manda(hola), { t: 'fuera', motivo: 'clave' });
 assert.ok(mala.cerrada);
 await mala.manda({ ...hola, clave: 'abc' }); // ya está fuera: ni con la buena
 assert.equal(mala.ficha.autor, null);
 assert.equal(mala.mensajes.length, 1);

 const vieja = m.cliente();
 assert.deepEqual(await vieja.manda(JSON.stringify({ ...hola, clave: 'abc', version: VERSION + 1 })), { t: 'fuera', motivo: 'version' });
 assert.ok(vieja.cerrada);

 for (const antes of [{ t: 'ver', cuadros: { [A]: 0 } }, { t: 'nada' }, { t: 'marca', marca: poster('f' + 'A'.repeat(43)) }, { t: 'hola' }]) {
  const c = m.cliente();
  await c.manda(JSON.stringify(antes));
  assert.ok(c.cerrada, antes.t);
  assert.deepEqual(c.mensajes.map(x => x.t), ['fuera']);
 }

 const abierto = new Mundo(null), libre = abierto.cliente();
 await libre.manda({ ...hola, clave: '' });
 assert.equal(libre.mensajes[0].t, 'hola');
 const vacia = new Mundo(''), nadie = vacia.cliente();
 assert.deepEqual(await nadie.manda({ ...hola, clave: '' }), { t: 'fuera', motivo: 'clave' });
});

test('el servidor dice quién es: el mismo mientras dure la base, sin escribir por conexión', async () => {
 const m = new Mundo(), quien = (c: Cliente) => c.de('hola').map(x => x.servidor), ana = await m.cliente().entra();
 const [id] = quien(ana);
 assert.match(id, /^[\w-]{22}$/);
 const escritas = m.base.escritas();
 let leidas = m.base.leidas;
 assert.deepEqual(quien(await m.cliente().entra()), [id]);
 assert.equal(m.base.leidas, leidas, 'despierto ya lo sabe');
 for (const vez of ['despertar', 'reiniciar'] as const) {
  m[vez]();
  leidas = m.base.leidas;
  for (let i = 0; i < 3; i++) assert.deepEqual(quien(await m.cliente().entra()), [id]);
  assert.equal(m.base.leidas - leidas, 1, vez);
 }
 assert.equal(m.base.escritas(), escritas);
 assert.notDeepEqual(quien(await new Mundo().cliente().entra()), [id]);
});

test('reenviar la misma marca no la repite', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A);
 const p = poster(await ana.conFirma());
 await ana.marca(p);
 const cupo = m.base.exec('SELECT cupo FROM autores')[0].cupo;
 berta.olvidar();
 assert.deepEqual(await ana.marca(p), { t: 'hecho', id: p.id, cuadro: A, novedad: null });
 assert.equal(m.base.cuenta('marcas'), 1);
 assert.equal(m.base.exec('SELECT cupo FROM autores')[0].cupo, cupo);
 assert.deepEqual(berta.mensajes, []);
});

test('el id de una marca ajena se rechaza', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A);
 const p = poster(await ana.conFirma());
 await ana.marca(p);
 const antes = m.base.todo();
 assert.deepEqual(await berta.marca({ ...p, s: 20 }), { t: 'no', id: p.id, motivo: 'ajena' });
 assert.equal(m.base.todo(), antes);
 assert.equal((await deCero(m)).posters[0].s, p.s);
});

test('un póster cuesta dos filas escritas, y la n se reserva de cien en cien', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), firma = await ana.conFirma();
 const costes: number[] = [];
 for (let i = 0; i < 9; i++) {
  const antes = m.base.escritas();
  await ana.marca(poster(firma, { s: 5 + i * 5 }));
  costes.push(m.base.escritas() - antes);
 }
 assert.deepEqual(costes, [3, ...Array(8).fill(2)]);
 assert.equal(m.base.exec("SELECT valor FROM ajustes WHERE clave = 'n'")[0].valor, '100');
});

const enLotes = (m: Mundo) => m.base.exec('SELECT datos FROM lotes').flatMap(f => (JSON.parse(String(f.datos)) as { marca: Marca }[]).map(x => x.marca.id));

test('un trazo llega ya a los demás, y no se guarda hasta los 30 s, con los de después', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), pieza = idMarca('g'), t = [trazo(pieza), trazo(pieza), trazo(pieza)];
 const r = await ana.marca(t[0]);
 assert.ok(r?.t === 'hecho' && r.pronto === ana.vistos.get(A)!.n);
 assert.deepEqual(ids(berta.cuadro(A).trazos), [t[0].id]);
 await ana.marca(t[1]);
 await berta.marca(t[2]);
 m.pasa(29_000);
 assert.deepEqual([enLotes(m), m.base.cuenta('marcas')], [[], 0]);
 ana.olvidar();
 const antes = m.base.escritas();
 m.pasa(1000);
 assert.equal(m.base.escritas() - antes, 1);
 assert.deepEqual(enLotes(m), ids(t));
 assert.deepEqual(ana.mensajes, [{ t: 'guardado', hasta: ana.vistos.get(A)!.n }]);
 assert.equal(berta.de('guardado').length, 1);
 // y los siguientes, con los de antes: la misma fila
 await ana.marca(trazo(pieza));
 m.pasa(30_000);
 assert.deepEqual([m.base.cuenta('lotes'), enLotes(m).length, berta.de('guardado').length], [1, 4, 1]);
 m.despertar();
 assert.deepEqual(await deCero(m), ana.cuadro(A));
});

test('con 100 trazos, o con 256 KB, se guarda sin esperar', async () => {
 for (const [puntos, cuantos] of [[[0, 0, 100, 50], 100], [Array.from({ length: 2000 }, (_, i) => i % 2 ? 100 : 100 + i % 3), 33]] as const) {
  const m = new Mundo(), ana = await m.cliente().entra(A);
  for (let i = 0; i < 300 && !ana.de('guardado').length; i++) {
   await ana.marca(trazo(idMarca('g'), { puntos: [...puntos] }));
   if (ana.de('guardado').length) assert.ok(Math.abs(i + 1 - cuantos) <= 5, `${i + 1} trazos`);
  }
  assert.equal(ana.de('guardado').length, 1);
  assert.equal(m.alarma, null);
 }
});

test('un póster, un borrado o irse el último guardan lo que hubiera; irse otro, no', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), firma = await ana.conFirma(), dicho = () => ana.de('guardado').length;
 await ana.marca(trazo(idMarca('g')));
 await berta.marca(poster(firma));
 assert.equal(dicho(), 1);
 const t = trazo(idMarca('g'));
 await ana.marca(t);
 ana.olvidar();
 assert.equal((await ana.quita(t.pieza))?.t, 'hecho');
 assert.deepEqual(ana.mensajes.map(x => x.t), ['guardado', 'hecho']); // primero que está, y luego que se ha ido
 const u = trazo(idMarca('g'));
 await ana.marca(u);
 berta.sale();
 assert.ok(!m.base.todo().includes(u.id));
 ana.sale();
 assert.ok(m.base.todo().includes(u.id));
 assert.equal(m.alarma, null);
});

test('si se cae, lo guardado sigue y lo demás vuelve al reenviarlo, una sola vez', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), pieza = idMarca('g'), t = [trazo(pieza), trazo(pieza)];
 await ana.marca(t[0]);
 m.pasa(30_000);
 await ana.marca(t[1]);
 m.caer();
 const otra = await ana.vuelve().entra(A);
 for (const x of t) assert.equal((await otra.marca(x))?.t, 'hecho');
 assert.deepEqual(otra.de('hecho').map(x => x.pronto !== undefined), [false, true]); // el primero ya estaba guardado
 assert.deepEqual(ids((await deCero(m)).trazos), ids(t));
 // sin caerse, reenviar uno sin guardar dice que sigue sin estarlo
 const r = await otra.marca(t[1]);
 assert.ok(r?.t === 'hecho' && r.pronto! > 0);
});

test('quien vio un trazo perdido deja de verlo al volver', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), firma = await ana.conFirma();
 await ana.marca(poster(firma));
 await ana.marca(trazo(idMarca('g')));
 assert.equal(berta.cuadro(A).trazos.length, 1);
 m.caer();
 const carla = await m.cliente().entra(A), t = trazo(idMarca('g'));
 await carla.marca(t); // la n de lo perdido ya queda por debajo
 const otra = await berta.vuelve().entra(A);
 assert.ok(otra.de('cuadro')[0].completo);
 assert.deepEqual(ids(otra.cuadro(A).trazos), [t.id]);
});

test('si falla al guardar, se corta a todos para que lo reenvíen, y no se dice que está', async t => {
 callar(t);
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), x = trazo(idMarca('g'));
 await ana.marca(x);
 m.base.fallar = /INTO lotes/;
 m.pasa(30_000);
 assert.deepEqual([ana.cerrada, berta.cerrada, ana.de('guardado').length], [true, true, 0]);
 m.base.fallar = null;
 m.conexiones = [];
 const otra = await ana.vuelve().entra(A);
 assert.equal(otra.cuadro(A).trazos.length, 0);
 await otra.marca(x);
 m.pasa(30_000);
 assert.deepEqual(enLotes(m), [x.id]);
});

test('varios trazos en un mensaje: cada uno con su respuesta, y si uno no vale los demás entran', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), pieza = idMarca('g');
 const t = [trazo(pieza), trazo(pieza, { s: 9 }), trazo(pieza)], mala = { ...trazo(pieza), color: 'rojo' };
 ana.olvidar();
 await ana.manda(JSON.stringify({ t: 'marcas', marcas: [t[0], mala, t[1], t[2]] }));
 assert.deepEqual(ana.mensajes.map(x => [x.t, 'id' in x && x.id]), [['no', mala.id], ['hecho', t[0].id], ['no', t[1].id], ['hecho', t[2].id]]);
 assert.deepEqual(ids(berta.cuadro(A).trazos), [t[0].id, t[2].id]);
 // ni vacío, ni más de 50, ni otra cosa que trazos
 for (const marcas of [[], Array.from({ length: 51 }, () => trazo(pieza)), [7]]) assert.equal(leerDelNavegador(JSON.stringify({ t: 'marcas', marcas })), null);
 assert.deepEqual(leerDelNavegador(JSON.stringify({ t: 'marcas', marcas: [t[0], poster('f' + 'x'.repeat(43))], malas: ['inventada'] }))!.t, 'marcas');
});

test('una pieza alta, con el chorro del extintor, se acepta hasta 6 m de alto', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), alta = { ancho: 6, alto: 6, y: 3.5, grosor: 240 };
 const buena = trazo(idMarca('g'), alta), mala = trazo(idMarca('g'), { ...alta, s: 20, alto: 6.1 });
 assert.equal((await ana.marca(buena))?.t, 'hecho');
 ana.olvidar();
 await ana.manda(JSON.stringify({ t: 'marcas', marcas: [mala] }));
 assert.deepEqual(ana.mensajes.map(x => [x.t, 'id' in x && x.id]), [['no', mala.id]]);
 assert.deepEqual(ids((await deCero(m)).trazos), [buena.id]);
});

test('volver con 200 trazos no es ir con prisa', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 for (let k = 0; k < 4; k++) { const pieza = idMarca('g'); await ana.manda({ t: 'marcas', marcas: Array.from({ length: 50 }, () => trazo(pieza)) }); }
 assert.deepEqual([ana.cerrada, ana.cuadro(A).trazos.length], [false, 200]);
});

test('con 90.000 mensajes se pide que los trazos salgan juntos, y al día siguiente ya no', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 m.base.exec("INSERT INTO ajustes (clave, valor) VALUES ('gasto', ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor", JSON.stringify({ dia: Math.floor(m.ahora / DIA), mensajes: 90_000, leidas: 0, escritas: 0 }));
 m.despertar();
 for (let i = 0; i < 2; i++) await ana.marca(trazo(idMarca('g')));
 assert.deepEqual(ana.de('ahorro'), [{ t: 'ahorro', segundos: 10 }]);
 assert.deepEqual((await m.cliente().entra()).de('ahorro'), [{ t: 'ahorro', segundos: 10 }]);
 m.ahora += DIA;
 for (let i = 0; i < 2; i++) await ana.marca(trazo(idMarca('g')));
 assert.deepEqual(ana.de('ahorro').at(-1), { t: 'ahorro', segundos: 0 });
 assert.equal(ana.de('ahorro').length, 2);
});

test('un trazo reenviado que ya no cabía en su pieza no vuelve a entrar', async () => {
 const m = new Mundo(), pieza = idMarca('g'), { trazos } = await pintar(m, pieza, LIMITES.porPieza);
 const primero = m.conexiones[0], ana = await m.cliente().entra(A);
 m.pasa(30_000);
 await ana.marca(trazo(pieza)); // echa al primero
 const antes = structuredClone(ana.cuadro(A));
 assert.ok(!ids(antes.trazos).includes(trazos[0].id));
 const r = await primero.marca(trazos[0]);
 assert.ok(r?.t === 'hecho' && r.pronto === undefined);
 assert.deepEqual(ana.cuadro(A), antes);
});

test('borrar una pieza no deja nada suyo en la base', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), pieza = idMarca('g'), otra = trazo(idMarca('g')), t = [trazo(pieza), trazo(pieza)];
 await ana.marca(t[0]);
 await ana.marca(otra);
 m.pasa(30_000);
 await ana.marca(t[1]); // uno guardado y otro no
 await ana.quita(pieza);
 const texto = m.base.exec('SELECT datos FROM lotes').concat(m.base.exec('SELECT datos FROM cuadros'), m.base.exec("SELECT datos FROM marcas WHERE tipo = 'trazo'")).map(f => f.datos).join();
 for (const x of t) assert.ok(!texto.includes(x.id));
 m.caer();
 assert.deepEqual(ids((await deCero(m)).trazos), [otra.id]);
});

test('una base de antes, con los trazos de uno en uno, se lee y se borra igual', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), pieza = idMarca('g'), t = [trazo(pieza), trazo(pieza)];
 m.base.exec("INSERT INTO ajustes (clave, valor) VALUES ('n', '100')");
 for (const [i, x] of t.entries()) m.base.exec('INSERT INTO marcas (cuadro, n, tipo, id, autor, fecha, datos) VALUES (?, ?, ?, ?, ?, ?, ?)', A, i + 1, 'trazo', x.id, ana.ficha.autor, 0, JSON.stringify(x));
 m.base.exec('DROP TABLE lotes');
 m.caer();
 const otra = await ana.vuelve().entra(A);
 assert.equal((await deCero(m)).trazos.length, 2);
 const c = m.cliente();
 Object.assign(c, { secreto: ana.secreto });
 await c.entra(A);
 const nuevo = trazo(idMarca('g'));
 await c.marca(nuevo);
 await c.quita(pieza);
 assert.deepEqual(ids((await deCero(m)).trazos), [nuevo.id]);
 assert.ok(otra);
 m.caer();
 assert.deepEqual(ids((await deCero(m)).trazos), [nuevo.id]);
});

test('quien vuelve recibe solo lo nuevo', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A);
 const firma = await ana.conFirma();
 await ana.marca(poster(firma));
 berta.sale();
 const p = poster(firma, { s: 20 });
 await ana.marca(p);
 const otra = await berta.vuelve().entra(A), [r] = otra.de('cuadro');
 assert.equal(r.completo, null);
 assert.equal(r.novedades.length, 1);
 assert.deepEqual('marca' in r.novedades[0] && r.novedades[0].marca, p);
 assert.deepEqual(otra.cuadro(A), ana.cuadro(A));
 // y si no hay nada nuevo, nada
 otra.olvidar();
 await otra.mira(A);
 assert.deepEqual(otra.mensajes, [{ t: 'cuadro', cuadro: A, n: ana.vistos.get(A)!.n, completo: null, novedades: [] }]);
});

test('volver sin novedades con el objeto recién despierto lee una fila por cuadro', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A, B), firma = await ana.conFirma();
 for (let i = 0; i < 3; i++) await ana.marca(poster(firma));
 await ana.marca(poster(firma, { edificio: 'b' }));
 const antes = structuredClone(ana.vistos);
 m.despertar();
 const leidas = m.base.leidas;
 await ana.mira(A, B, '5,5');
 assert.equal(m.base.leidas - leidas, 2, 'una por cuadro con marcas');
 assert.deepEqual(ana.de('cuadro').slice(-3).map(c => [c.completo, c.novedades]), [[null, []], [null, []], [null, []]]);
 // y desde ahí todo sigue: lo nuevo, y lo que ya había
 await ana.marca(poster(firma));
 assert.equal(ana.cuadro(A).posters.length, 4);
 assert.deepEqual(ana.cuadro(A), await deCero(m));
 assert.deepEqual(ana.cuadro(B), antes.get(B)!.cuadro);
});

for (const [que, hacer] of Object.entries({
 'que alguien borre algo': async (m: Mundo, ana: Cliente) => {
  const firma = await ana.conFirma(), p = poster(firma);
  await ana.marca(poster(firma, { s: 20 }));
  await ana.marca(p);
  assert.equal((await ana.quita(p.id))?.t, 'hecho');
 },
 'que un tope eche algo': async (m: Mundo, ana: Cliente) => {
  const firma = await ana.conFirma();
  for (let i = 0; i < 10; i++) assert.equal((await ana.marca(poster(firma)))?.t, 'hecho');
  const berta = await m.cliente().entra(A);
  assert.equal((await berta.marca(poster(firma)))?.t, 'hecho');
  assert.equal(ana.cuadro(A).posters.length, 10);
  berta.sale();
 },
 'borrar algo ya tapado': async (m: Mundo, ana: Cliente) => {
  const firma = await ana.conFirma(), p = poster(firma), berta = await m.cliente().entra(A);
  await ana.marca(p);
  for (let i = 0; i < 10; i++) assert.equal((await berta.marca(poster(firma)))?.t, 'hecho');
  assert.equal((await ana.quita(p.id))?.t, 'hecho');
  berta.sale();
 },
})) test(`tras ${que} y un reinicio, volver sin novedades lee dos filas como mucho, y con el cuadro atrasado llega bien`, async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 await ana.marca(trazo(idMarca('g')));
 const atrasada = ana.vuelve();
 await hacer(m, ana);
 const alDia = structuredClone(ana.vistos.get(A)!);
 m.reiniciar();
 const otra = await ana.vuelve().entra(), leidas = m.base.leidas;
 await otra.mira(A);
 assert.equal(m.base.leidas - leidas, 2); // la última marca y la última de los trazos
 assert.deepEqual(otra.de('cuadro'), [{ t: 'cuadro', cuadro: A, n: alDia.n, completo: null, novedades: [] }]);
 assert.deepEqual(otra.vistos.get(A), alDia);
 for (const c of [atrasada, m.cliente()]) assert.deepEqual((await c.entra(A)).vistos.get(A), alDia);
});

test('quien llevaba mucho sin venir recibe el cuadro entero', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), pieza = idMarca('g');
 await ana.marca(trazo(pieza));
 berta.sale();
 for (let i = 0; i < 60; i++) await ana.marca(trazo(pieza));
 m.pasa(30_000);
 const otra = await berta.vuelve().entra(A);
 assert.notEqual(otra.de('cuadro')[0].completo, null);
 assert.equal(otra.cuadro(A).trazos.length, 61);
 assert.deepEqual(otra.vistos.get(A), ana.vistos.get(A));
 // y lo que venga después le vale igual que al que no se fue
 await ana.marca(trazo(pieza));
 assert.deepEqual(otra.vistos.get(A), ana.vistos.get(A));
});

test('una n que el servidor no ha dado se corrige con el cuadro entero', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 const p = poster(await ana.conFirma());
 await ana.marca(p);
 const c = await m.cliente().entra();
 await c.manda({ t: 'ver', cuadros: { [A]: 99_999 } });
 const [r] = c.de('cuadro');
 assert.ok(r.completo);
 assert.deepEqual(ids(r.completo.posters), [p.id]);
 assert.equal(r.n, ana.vistos.get(A)!.n);
});

test('lo borrado no vuelve', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A);
 const firma = await ana.conFirma(), p = poster(firma, { s: 33.125 }), queda = poster(firma, { s: 60 });
 await ana.marca(queda);
 const antes = berta.vuelve(); // sin haber visto el que se borra
 await ana.marca(p);
 const vista = berta.vuelve(); // con él puesto
 assert.ok(m.base.todo().includes('33.125'));
 const r = await ana.quita(p.id);
 assert.ok(r?.t === 'hecho' && r.novedad && 'quita' in r.novedad);
 assert.deepEqual([r.id, r.novedad.quita], ['q-' + p.id, [p.id]]);
 assert.deepEqual(berta.de('novedad').at(-1), { t: 'novedad', cuadro: A, novedad: r.novedad });
 for (const c of [antes, vista, m.cliente()]) {
  await c.entra(A);
  assert.deepEqual(ids(c.cuadro(A).posters), [queda.id]);
 }
 assert.ok(!m.base.todo().includes('33.125'), 'el contenido desaparece de la base');
 assert.equal(m.base.exec('SELECT datos FROM marcas WHERE id = ?', p.id).filter(f => f.datos === null).length, 1);
 // quien estaba al día en el borrado recibe solo lo de después
 const alDia = berta.vuelve();
 await ana.marca(poster(firma, { s: 80 }));
 await alDia.entra(A);
 assert.equal(alDia.de('cuadro')[0].completo, null);
 assert.deepEqual(alDia.cuadro(A), ana.cuadro(A));
 m.reiniciar();
 assert.equal((await deCero(m)).posters.length, 2);
});

test('quitar lo que ya no está es «hecho», sin nada nuevo', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 const p = poster(await ana.conFirma());
 await ana.marca(p);
 await ana.quita(p.id);
 const antes = m.base.todo();
 assert.deepEqual(await ana.quita(p.id), { t: 'hecho', id: 'q-' + p.id, cuadro: A, novedad: null });
 assert.equal(m.base.todo(), antes);
 // reenviar una que se quitó cuenta como nueva
 const r = await ana.marca(p);
 assert.ok(r?.t === 'hecho' && r.novedad);
 assert.deepEqual(ids(ana.cuadro(A).posters), [p.id]);
});

test('cada uno borra solo lo suyo', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), pieza = idMarca('g');
 const p = poster(await ana.conFirma()), deAna = [trazo(pieza), trazo(pieza)], deBerta = [trazo(pieza), trazo(pieza)];
 await ana.marca(p);
 await ana.marca(deAna[0]);
 await berta.marca(deBerta[0]);
 await ana.marca(deAna[1]);
 await berta.marca(deBerta[1]);
 const filas = m.base.cuenta('marcas');
 const r = await berta.quita(pieza);
 assert.ok(r?.t === 'hecho' && r.novedad && 'quita' in r.novedad);
 assert.deepEqual(r.novedad.quita, ids(deBerta));
 assert.equal(m.base.cuenta('marcas'), filas + 1); // una sola fila «quita»
 for (const c of [ana.cuadro(A), berta.cuadro(A), await deCero(m)]) assert.deepEqual(ids(c.trazos), ids(deAna));

 const antes = m.base.todo();
 assert.deepEqual(await berta.quita(p.id), { t: 'no', id: 'q-' + p.id, motivo: 'ajena' });
 assert.deepEqual(await berta.quita(pieza), { t: 'no', id: 'q-' + pieza, motivo: 'ajena' });
 assert.equal(m.base.todo(), antes);
 assert.deepEqual(ids((await deCero(m)).posters), [p.id]);
});

test('con 301 trazos y uno borrado, el primero no resucita', async () => {
 const m = new Mundo(), pieza = idMarca('g');
 const { trazos } = await pintar(m, pieza, 300);
 const mirona = await m.cliente().entra(A), vieja = mirona.vuelve(); // se queda en los 300, con el primero
 const autor = await m.cliente().entra(A), ultimo = trazo(pieza);
 await autor.marca(ultimo);
 const llena = mirona.vuelve(); // en los 301, ya sin él
 await autor.quita(pieza);
 const quedan = ids(trazos.slice(1));
 assert.equal(quedan.length, 299);
 for (const c of [vieja, llena]) {
  await c.entra(A);
  assert.deepEqual(ids(c.cuadro(A).trazos), quedan);
 }
 for (const c of [mirona, autor]) assert.deepEqual(ids(c.cuadro(A).trazos), quedan);
 m.reiniciar();
 for (const c of [vieja.vuelve(), m.cliente()]) {
  await c.entra(A);
  assert.deepEqual(ids(c.cuadro(A).trazos), quedan);
 }
 // la fila del que tapó el 301 ya no está, y al llenarse otra vez todos quitan el mismo
 assert.equal(m.base.exec('SELECT n FROM marcas WHERE id = ?', trazos[0].id).length, 0);
 const [x, y] = [await m.cliente().entra(A), await m.cliente().entra(A)];
 await x.marca(trazo(pieza));
 await x.marca(trazo(pieza));
 assert.ok(!ids(x.cuadro(A).trazos).includes(trazos[1].id));
 assert.deepEqual(y.cuadro(A), x.cuadro(A));
 m.reiniciar();
 assert.deepEqual(await deCero(m), x.cuadro(A));
});

for (const reinicio of [false, true]) test(`quitar un póster ya tapado lo borra de verdad${reinicio ? ', también tras un reinicio' : ''}`, async () => {
 const m = new Mundo();
 let ana = await m.cliente().entra(A);
 const firma = await ana.conFirma(), suyo = poster(firma, { s: 33.125 });
 await ana.marca(suyo);
 const berta = await m.cliente().entra(A), encima = Array.from({ length: 10 }, () => poster(firma, { s: 33 }));
 for (const p of encima) assert.equal((await berta.marca(p))?.t, 'hecho');
 assert.deepEqual(ids(ana.cuadro(A).posters), ids(encima));
 if (reinicio) { m.reiniciar(); ana = await ana.vuelve().entra(A); }
 // a quien no es su autor no le vale, y no toca nada
 const antes = m.base.todo(), carlos = await m.cliente().entra(A);
 assert.equal((await carlos.quita(suyo.id))?.t, 'hecho');
 assert.equal(m.base.todo(), antes);
 assert.deepEqual(await ana.quita(suyo.id), { t: 'hecho', id: 'q-' + suyo.id, cuadro: A, novedad: null });
 assert.ok(!m.base.todo().includes('33.125'));
 const nueva = await m.cliente().entra(A);
 assert.ok(!nueva.textos.join().includes(suyo.id));
 assert.deepEqual(ids(nueva.cuadro(A).posters), ids(encima));
 assert.deepEqual(ana.cuadro(A), nueva.cuadro(A));
 // y lo siguiente les llega igual a todos
 await ana.marca(poster(firma, { s: 33 }));
 assert.deepEqual(ana.cuadro(A), nueva.cuadro(A));
 assert.ok(!ids(nueva.cuadro(A).posters).includes(encima[0].id));
});

for (const reinicio of [false, true]) test(`quitar de una pieza los trazos propios ya tapados los borra de verdad${reinicio ? ', también tras un reinicio' : ''}`, async () => {
 const m = new Mundo(), pieza = idMarca('g');
 let ana = await m.cliente().entra(A);
 const suyo = trazo(pieza, { puntos: [1437, -913] });
 await ana.marca(suyo);
 await pintar(m, pieza, 300);
 assert.equal(ana.cuadro(A).trazos.length, 300);
 assert.ok(!ids(ana.cuadro(A).trazos).includes(suyo.id));
 if (reinicio) { m.reiniciar(); ana = await ana.vuelve().entra(A); }
 assert.ok(m.base.todo().includes('1437,-913'));
 assert.deepEqual(await ana.quita(pieza), { t: 'hecho', id: 'q-' + pieza, cuadro: A, novedad: null });
 assert.ok(!m.base.todo().includes('1437,-913'));
 const nueva = await m.cliente().entra(A);
 assert.ok(!nueva.textos.join().includes(suyo.id));
 assert.equal(nueva.cuadro(A).trazos.length, 300);
 assert.deepEqual(nueva.cuadro(A), ana.cuadro(A));
});

test('en un cuadro lleno sale lo más antiguo, y todos acaban viendo lo mismo', async () => {
 const m = new Mundo(), pieza = idMarca('g');
 m.maxCuadro = 20_000;
 m.reiniciar();
 const ana = await m.cliente().entra(A, B), berta = await m.cliente().entra(A), grande = { puntos: Array(1200).fill(-900) }; // unos 6 KB
 const puestos = Array.from({ length: 3 }, () => trazo(pieza, grande));
 for (const t of puestos) assert.equal((await ana.marca(t))?.t, 'hecho');
 const otro = trazo(idMarca('g'), { ...grande, s: 50 });
 assert.equal((await berta.marca(otro))?.t, 'hecho');
 const quedan = [...puestos.slice(1), otro].map(t => t.id);
 for (const c of [ana, berta]) assert.deepEqual(ids(c.cuadro(A).trazos), quedan);
 assert.ok(!JSON.stringify(m.base.exec('SELECT datos FROM marcas WHERE tipo = ?', 'trazo')).includes(puestos[0].id), 'lo que sale se borra de la base');
 m.reiniciar();
 assert.deepEqual(ids((await deCero(m)).trazos), quedan);
 const vuelve = await ana.vuelve().entra(A);
 assert.deepEqual(ids(vuelve.cuadro(A).trazos), quedan);
 assert.equal((await vuelve.marca(trazo(pieza, grande)))?.t, 'hecho', 'el tamaño se sabe también al leerlo');
 assert.equal(vuelve.cuadro(A).trazos.length, 3);
});

test('sin cupo no se quita nada para hacer sitio, y lo que no cabría ni solo se rechaza', async () => {
 const m = new Mundo();
 m.maxCuadro = 3000;
 m.reiniciar();
 const ana = await m.cliente().entra(A), firma = await ana.conFirma();
 for (let i = 0; i < LIMITES.pegar; i++) await ana.marca(poster(firma));
 const antes = m.base.todo(), sobra = trazo(idMarca('g'), { puntos: Array(1200).fill(-900) });
 assert.equal((await ana.marca(poster(firma)))?.t, 'cupo');
 assert.deepEqual(await ana.marca(sobra), { t: 'no', id: sobra.id, motivo: 'lleno' });
 assert.equal(m.base.todo(), antes);
});

test('lo tapado no cuenta para el tope del cuadro', async () => {
 const m = new Mundo();
 m.maxCuadro = 4000; // caben unos doce pósters
 m.reiniciar();
 const ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), firma = await ana.conFirma();
 for (const c of [ana, berta]) for (let i = 0; i < 10; i++) assert.equal((await c.marca(poster(firma)))?.t, 'hecho');
 assert.equal(ana.cuadro(A).posters.length, 10);
});

test('el póster 11 de la hora espera', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 const firma = await ana.conFirma();
 for (let i = 0; i < 10; i++) assert.equal((await ana.marca(i % 2 ? pegatina(firma) : poster(firma, { s: 3 + i * 5 })))?.t, 'hecho');
 const once = poster(firma, { s: 80 }), filas = m.base.cuenta('marcas'), r = await ana.marca(once);
 assert.ok(r?.t === 'cupo' && r.id === once.id && r.espera > 0 && r.espera <= 3600);
 assert.equal(m.base.cuenta('marcas'), filas);
 // un trazo va por otra cuenta, y otro autor también
 assert.equal((await ana.marca(trazo(idMarca('g'))))?.t, 'hecho');
 assert.equal((await (await m.cliente().entra(A)).marca(poster(firma, { s: 90 })))?.t, 'hecho');
 m.ahora += r.espera * 1000;
 assert.equal((await ana.marca(once))?.t, 'hecho');
});

/** Pinta en piezas nuevas de 40 hasta que le digan que espere: cuántos ha podido. */
async function hastaElTope(c: Cliente, mas = 2000): Promise<number> {
 let pieza = '';
 for (let i = 0; i < mas; i++) {
  if (i % 40 === 0) pieza = idMarca('g');
  const r = await c.marca(trazo(pieza));
  c.olvidar();
  if (r?.t !== 'cupo') continue;
  assert.ok(r.espera > 0 && r.espera <= 3600);
  return i;
 }
 return mas;
}

test('1.500 trazos por hora, y a la siguiente otra vez', async () => {
 const m = new Mundo(), ana = await m.cliente().entra();
 assert.equal(LIMITES.trazos, 1500);
 assert.equal(await hastaElTope(ana), 1500);
 m.ahora = Math.ceil(m.ahora / HORA) * HORA;
 assert.equal((await ana.marca(trazo(idMarca('g'))))?.t, 'hecho');
});

test('el tope de trazos sobrevive a dormirse y a reconectar, y con dos conexiones es uno solo', async () => {
 const m = new Mundo(), ana = await m.cliente().entra();
 await hastaElTope(ana, 500);
 m.base.exec('UPDATE autores SET cupo = cupo'); // no hay nada que perder: aún no se ha apuntado
 assert.equal(m.base.cuenta('autores'), 0, 'pintar no escribe en autores');
 m.despertar();
 const otra = await ana.vuelve().entra();
 await hastaElTope(otra, 500);
 ana.sale();
 assert.equal(m.base.cuenta('autores'), 0, 'le queda otra conexión');
 otra.sale();
 assert.equal(m.base.cuenta('autores'), 1);
 assert.equal(await hastaElTope(await ana.vuelve().entra()), 500);
});

test('abrir otra conexión antes de cerrar la primera no estrena cupo de trazos', async () => {
 const m = new Mundo();
 let c = await m.cliente().entra(), total = 0;
 for (let v = 0; v < 3; v++) {
  total += await hastaElTope(c);
  const otra = await c.vuelve().entra();
  c.sale();
  c = otra;
 }
 assert.equal(total, 1500);
});

test('un cuadro recién abierto no se suelta aunque los demás estén por guardar', async () => {
 const m = new Mundo(), relleno = 'x'.repeat(8 * 2 ** 20 - 6000);
 for (let i = 0; i < 7; i++) m.base.exec('INSERT INTO cuadros VALUES (?, 0, 1, ?)', `${i},0`, `{"posters":[],"pegatinas":[],"trazos":[],"x":"${relleno}"}`);
 m.base.exec("INSERT INTO ajustes VALUES ('n', '1')");
 const zona = indiceDe({ edificios: Array.from({ length: 7 }, (_, i) => edificio(`e${i}`, caja4(10 + 200 * i, 10, 110 + 200 * i, 110))), pegables: [] });
 Object.assign(m.barrio, { zona });
 Object.assign((m.barrio as unknown as { opciones: object }).opciones, { maxCuadro: 20 * 2 ** 20 });
 const c = await m.cliente().entra(), hechos: string[] = [];
 for (const i of [0, 1, 2, 3, 4, 5, 6, 6]) { const t = trazo(idMarca('g'), { edificio: `e${i}` }); assert.equal((await c.marca(t))?.t, 'hecho'); hechos.push(t.id); }
 m.pasa(31_000);
 const todo = m.base.exec('SELECT datos FROM lotes').map(f => String(f.datos)).join('');
 assert.deepEqual([c.cerrada, hechos.filter(id => !todo.includes(id))], [false, []]);
});

test('si no se puede guardar, se corta una sola vez: después cada trazo espera por su cuenta y los demás siguen', async t => {
 callar(t);
 const m = new Mundo(), ana = await m.cliente().entra(A);
 await ana.marca(trazo(idMarca('g')));
 const exec = m.base.exec.bind(m.base);
 let falla = true;
 m.base.exec = (sql, ...v) => { if (falla && /INTO lotes/.test(sql)) throw new Error('disco'); return exec(sql, ...v); };
 m.pasa(31_000);
 assert.equal(ana.cerrada, true);
 ana.sale();
 const otra = await ana.vuelve().entra(A), berta = await m.cliente().entra(A);
 for (let i = 0; i < 2; i++) { assert.equal((await otra.marca(trazo(idMarca('g'))))?.t, 'cupo'); m.pasa(31_000); }
 assert.deepEqual([otra.cerrada, berta.cerrada], [false, false]);
 falla = false;
 assert.equal((await otra.marca(trazo(idMarca('g'))))?.pronto, undefined, 'el primero se guarda ya');
 assert.ok((await otra.marca(trazo(idMarca('g'))) as { pronto?: number }).pronto, 'y desde ahí, otra vez en grupo');
});

test('lo que se quitó no vuelve al reenviarlo, ni tras rehacer el cuadro; lo que nunca llegó, sí entra', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), pieza = idMarca('g'), t = trazo(pieza), nuevo = trazo(pieza);
 const n = ((await ana.marca(t)) as { pronto: number }).pronto;
 await ana.quita(pieza);
 m.reiniciar();
 const otra = await ana.vuelve().entra(A);
 for (const [marca, ya, quedan] of [[t, 0, 0], [t, n, 0], [trazo(pieza), n, 0], [nuevo, 0, 1]] as const) {
  otra.olvidar();
  await otra.manda({ t: 'marca', marca, otra: ya });
  assert.deepEqual([otra.mensajes[0].t, (await deCero(m)).trazos.length], ['hecho', quedan]);
 }
 // lo que sale por el tope de la pieza tampoco
 const g = idMarca('g'), primero = trazo(g, { s: 20 });
 await otra.marca(primero);
 for (let i = 0; i < LIMITES.porPieza + 60; i++) await otra.marca(trazo(g, { s: 20 }));
 m.reiniciar();
 const tarde = await ana.vuelve().entra(A);
 await tarde.manda({ t: 'marca', marca: primero, otra: 0 });
 const quedan = (await deCero(m)).trazos.filter(x => x.pieza === g);
 assert.deepEqual([quedan.length, quedan.some(x => x.id === primero.id)], [LIMITES.porPieza, false]);
});

test('firmas: 5 por día', async () => {
 const m = new Mundo(), autor = await m.cliente().entra();
 for (let i = 0; i < 5; i++) await autor.conFirma(png(256, 100, i));
 const sexta = png(256, 100, 5), id = await idFirma(sexta);
 const espera = await autor.firma(sexta, id);
 assert.ok(espera?.t === 'cupo' && espera.id === id && espera.espera > 3600 && espera.espera <= DIA / 1000);
 // una que ya está no gasta ni espera
 assert.deepEqual(await autor.firma(png(256, 100, 0), await idFirma(png(256, 100, 0))), { t: 'hecho', id: await idFirma(png(256, 100, 0)), cuadro: '', novedad: null });
 m.ahora += HORA;
 assert.equal((await autor.firma(sexta, id))?.t, 'cupo'); // no es por horas
 m.ahora += DIA - HORA;
 assert.equal((await autor.firma(sexta, id))?.t, 'hecho');
 assert.equal(m.base.cuenta('firmas'), 6);
});

test('lo rechazado no gasta cupo', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 const firma = await ana.conFirma();
 for (let i = 0; i < 12; i++) assert.equal((await ana.marca(poster('f' + 'A'.repeat(43))))?.t, 'no');
 for (let i = 0; i < 6; i++) assert.equal((await ana.firma(png(300), await idFirma(png(300))))?.t, 'no');
 assert.equal((await ana.marca(poster(firma)))?.t, 'hecho');
 await ana.conFirma(png(256, 100, 1));
});

test('una firma que no es lo que dice se rechaza', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>');
 const casos: [Uint8Array, string, string][] = [
  [png(), await idFirma(png(256, 100, 1)), 'id'],
  [png(256, 41 * 1024), await idFirma(png(256, 41 * 1024)), 'peso'],
  [png(256, LIMITES.firmaBytes + 1), await idFirma(png(256, LIMITES.firmaBytes + 1)), 'peso'],
  [png(20_000), await idFirma(png(20_000)), 'lado'],
  [png(257), await idFirma(png(257)), 'lado'],
  [svg, await idFirma(svg), 'formato'],
 ];
 for (const [bytes, id, motivo] of casos) assert.deepEqual(await ana.firma(bytes, id), { t: 'no', id, motivo });
 assert.deepEqual(await ana.manda({ t: 'firma', id: 'x', imagen: '¡esto no es base64!' }), { t: 'no', id: 'x', motivo: 'formato' });
 assert.equal(m.base.cuenta('firmas'), 0);
 await ana.conFirma(png(256, LIMITES.firmaBytes)); // justo en el límite, sí
});

test('las firmas se piden por su id y llegan enteras', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), bytes = png(256, 3000);
 const id = await ana.conFirma(bytes);
 berta.olvidar();
 await berta.manda({ t: 'firmas', ids: [id, id, 'f' + 'B'.repeat(43)] });
 assert.deepEqual(berta.mensajes, [{ t: 'firma', id, imagen: Buffer.from(bytes).toString('base64') }]);
});

test('una marca con una firma desconocida se rechaza', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 for (const x of [poster('f' + 'A'.repeat(43)), pegatina('f' + 'A'.repeat(43))]) assert.deepEqual(await ana.marca(x), { t: 'no', id: x.id, motivo: 'firma' });
 assert.equal(m.base.cuenta('marcas'), 0);
});

test('una marca enviada justo detrás de su firma la encuentra', async () => {
 const m = new Mundo(), ana = m.cliente(), bytes = png(), id = await idFirma(bytes), p = poster(id);
 m.conexiones.push(ana);
 // sin esperar a nada, desde el saludo
 await Promise.all([
  { t: 'hola', version: VERSION, secreto: ana.secreto, clave: 'abc' }, { t: 'ver', cuadros: { [A]: 0 } },
  { t: 'firma', id, imagen: Buffer.from(bytes).toString('base64') }, { t: 'marca', marca: p }, { t: 'quitar', id: 'q', de: p.id, cuadro: A },
 ].map(x => m.barrio.recibir(ana, JSON.stringify(x))));
 m.comprobar();
 assert.deepEqual(ana.mensajes.map(x => x.t), ['hola', 'gente', 'cuadro', 'hecho', 'hecho', 'hecho']);
 assert.deepEqual(ana.de('hecho').map(x => x.id), [id, p.id, 'q']);
});

test('una marca que no cabe donde dice se rechaza', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 const firma = await ana.conFirma();
 for (const x of [poster(firma, { edificio: 'no' }), poster(firma, { s: 500 }), pegatina(firma, { objeto: 'no' }), trazo(idMarca('g'), { s: 0 })])
  assert.deepEqual(await ana.marca(x), { t: 'no', id: x.id, motivo: 'sitio' });
 // y si ni siquiera tiene forma de marca, también se contesta
 const rota = { ...poster(firma), giro: 9 };
 assert.deepEqual(await ana.manda(JSON.stringify({ t: 'marca', marca: rota })), { t: 'no', id: rota.id, motivo: 'formato' });
 assert.equal(m.base.cuenta('marcas'), 0);
});

test('un trazo que cambia el sitio de su pieza se rechaza', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), pieza = idMarca('g');
 await ana.marca(trazo(pieza));
 for (const mas of [{ s: 6 }, { y: 1.5 }, { ancho: 2.5 }, { alto: 1.5 }, { tramo: 1 }]) {
  const t = trazo(pieza, mas);
  assert.deepEqual(await berta.marca(t), { t: 'no', id: t.id, motivo: 'pieza' }, JSON.stringify(mas));
 }
 assert.equal((await berta.marca(trazo(pieza)))?.t, 'hecho');
 assert.equal(ana.cuadro(A).trazos.length, 2);
});

test('un cuadro de más de 1 MB se parte y se lee igual', async () => {
 const m = new Mundo(), pieza = idMarca('g');
 const { autor } = await pintar(m, pieza, 160, { puntos: Array(1560).fill(-900) });
 const partes = m.base.exec('SELECT parte, hasta, LENGTH(CAST(datos AS BLOB)) AS peso FROM cuadros WHERE cuadro = ? ORDER BY parte', A);
 assert.ok(partes.length >= 2);
 assert.deepEqual(partes.map(p => p.parte), partes.map((_, i) => i));
 for (const p of partes) assert.ok(Number(p.peso) <= 2 ** 20);
 assert.equal(new Set(partes.map(p => p.hasta)).size, 1);
 m.reiniciar();
 const leido = await deCero(m);
 assert.equal(leido.trazos.length, 160);
 assert.deepEqual(leido, autor.cuadro(A));
 // al encoger no quedan partes de antes
 await (await autor.vuelve().entra(A)).quita(pieza);
 assert.equal(m.base.exec('SELECT parte FROM cuadros WHERE cuadro = ?', A).length, 1);
 m.reiniciar();
 assert.deepEqual(await deCero(m), vacio());
});

test('al reiniciar sigue todo', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A, B), pieza = idMarca('g');
 const firma = await ana.conFirma();
 for (let i = 0; i < 55; i++) await ana.marca(trazo(pieza));
 await ana.marca(poster(firma));
 await ana.marca(pegatina(firma, { objeto: 'fb' }));
 const mayor = Math.max(ana.vistos.get(A)!.n, ana.vistos.get(B)!.n);
 m.reiniciar();
 const nueva = await m.cliente().entra(A, B);
 assert.deepEqual(nueva.vistos, ana.vistos);
 // el autor sigue siendo el mismo, y su cupo también
 const otra = await ana.vuelve().entra(A, B);
 const r = await otra.quita(pieza);
 assert.ok(r?.t === 'hecho' && r.novedad && r.novedad.n > mayor);
 assert.equal(JSON.parse(String(m.base.exec('SELECT cupo FROM autores WHERE autor = ?', ana.ficha.autor)[0].cupo)).pegar, 2);
 assert.deepEqual(nueva.cuadro(A).trazos, []);
});

test('al despertar siguen las conexiones de antes', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), carlos = await m.cliente().entra(B);
 const firma = await ana.conFirma(), antes = poster(firma), despues = poster(firma, { s: 20 });
 await ana.marca(antes);
 m.despertar();
 for (const c of [ana, berta, carlos]) c.olvidar();
 assert.equal((await ana.marca(despues))?.t, 'hecho');
 assert.deepEqual(ids(berta.cuadro(A).posters), [antes.id, despues.id]);
 m.despertar();
 const r = await ana.quita(antes.id);
 assert.ok(r?.t === 'hecho' && r.novedad);
 assert.deepEqual(ids(berta.cuadro(A).posters), [despues.id]);
 assert.deepEqual(berta.cuadro(A), ana.cuadro(A));
 assert.deepEqual(carlos.mensajes, []);
 m.despertar();
 carlos.sale();
 for (const c of [ana, berta]) assert.deepEqual(c.de('gente'), [{ t: 'gente', cuantos: 2 }]);
});

test('basura no lo tumba', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 const basura = ['', '{', '[]', 'null', '3', '{"t":"ver","cuadros":{"__proto__":1}}', 'x'.repeat(1e6), '{"t":"__proto__"}', '{"t":"ver"}',
  '{"t":"ver","cuadros":{"0,0":-1}}', '{"t":"ver","cuadros":{"0,0":1.5}}', '{"t":"ver","cuadros":{"0,0":1e300}}', '{"t":"ver","cuadros":{"00000,0":1}}',
  '{"t":"ver","cuadros":{"-0,0":1}}', '{"t":"ver","cuadros":{"0,007":1}}', '{"t":"ver","cuadros":{"10000,0":1}}',
  JSON.stringify({ t: 'ver', cuadros: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`${i},0`, 0])) }),
  JSON.stringify({ t: 'firmas', ids: Array(101).fill('f' + 'A'.repeat(43)) }), '{"t":"firmas","ids":[1]}', '{"t":"firma"}', '{"t":"marca"}',
  '{"t":"quitar","id":"q","de":3,"cuadro":"0,0"}'];
 for (const x of basura) {
  assert.equal(leerDelNavegador(x), null, x.slice(0, 60));
  await ana.manda(x);
  assert.equal(leerDelServidor(x), null, x.slice(0, 60));
 }
 assert.ok(!ana.cerrada);
 assert.deepEqual(ana.ficha.cuadros, [A]);
 assert.equal((await ana.marca(poster(await ana.conFirma())))?.t, 'hecho');
 // más de 64 KB ni se lee, aunque sea correcto
 assert.equal(leerDelNavegador(JSON.stringify({ t: 'nada', relleno: 'x'.repeat(65_536) })), null);
});

test('más de 60 mensajes en 10 s es ir con prisa', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A);
 m.ahora += 10_000;
 const seguidos = async (c: Cliente, cuantos: number, x: DelNavegador) => { for (let i = 0; i < cuantos; i++) await m.barrio.recibir(c, JSON.stringify(x)); };
 await seguidos(ana, 30, { t: 'nada' });
 await seguidos(ana, 30, { t: 'firmas', ids: [] });
 assert.ok(!ana.cerrada);
 await seguidos(berta, 60, { t: 'firmas', ids: [] });
 m.ahora += 10_000;
 await seguidos(berta, 60, { t: 'firmas', ids: [] });
 assert.ok(!berta.cerrada);
 await seguidos(berta, 3, { t: 'firmas', ids: [] });
 assert.ok(berta.cerrada);
 assert.deepEqual(berta.de('fuera'), [{ t: 'fuera', motivo: 'prisa' }]);
 assert.deepEqual(ana.de('gente').at(-1), { t: 'gente', cuantos: 1 });
});

test('dice cuánta gente hay al entrar y al salir', async () => {
 const m = new Mundo(), cuantos = (c: Cliente) => c.de('gente').map(x => x.cuantos);
 const ana = await m.cliente().entra(), berta = await m.cliente().entra();
 m.conexiones.push(m.cliente()); // conectada, pero sin haber entrado
 assert.deepEqual([cuantos(ana), cuantos(berta)], [[1, 2], [2]]);
 m.barrio.alCerrar(berta); // todavía en la lista, como puede pasar en Cloudflare
 berta.sale();             // y avisado dos veces
 assert.deepEqual([cuantos(ana), cuantos(berta)], [[1, 2, 1], [2]]);
});

test('si falla al escribir, no queda nada a medias y lo siguiente funciona', async t => {
 const consola = callar(t), m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), pieza = idMarca('g');
 for (let i = 0; i < 49; i++) await ana.marca(trazo(pieza));
 m.pasa(30_000);
 const firma = await ana.conFirma(), antes = m.base.todo(), visto = structuredClone(berta.vistos);
 const t50 = poster(firma);
 // en lo último de la transacción: rehacer el cuadro
 m.base.fallar = /INTO cuadros/;
 const r = await ana.marca(t50);
 assert.ok(r?.t === 'cupo' && r.id === t50.id && r.espera > 0); // que lo intente más tarde
 assert.equal(m.base.todo(), antes);
 assert.deepEqual(berta.vistos, visto);
 assert.equal(consola.mock.callCount(), 1);
 assert.ok(!JSON.stringify(consola.mock.calls[0].arguments).includes(ana.ficha.autor!));
 m.base.fallar = null;
 assert.equal((await ana.marca(t50))?.t, 'hecho');
 assert.deepEqual([berta.cuadro(A).trazos.length, berta.cuadro(A).posters.length], [49, 1]);
 assert.deepEqual(await deCero(m), berta.cuadro(A));
});

test('si falla al leer un cuadro, no se sigue a medias', async t => {
 callar(t);
 const m = new Mundo(), ana = await m.cliente().entra(A);
 m.base.fallar = /FROM marcas/;
 await ana.mira(A, B);
 assert.deepEqual(ana.ficha.cuadros, [A]);
 assert.ok(ana.cerrada); // que vuelva a conectar
 m.base.fallar = null;
 const berta = await m.cliente().entra(A);
 assert.deepEqual(berta.mensajes.find(x => x.t === 'gente'), { t: 'gente', cuantos: 1 }); // ya no cuenta, aunque siga en la lista
 ana.olvidar();
 await ana.mira(A);
 assert.deepEqual(ana.mensajes, []);
});

test('una conexión rota no deja sin novedades a las demás', async () => {
 const m = new Mundo(), rota = await m.cliente().entra(A), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A);
 rota.enviar = () => { throw new Error('cerrada'); };
 const p = poster(await ana.conFirma());
 await ana.marca(p);
 assert.equal(ana.de('hecho').at(-1)?.id, p.id);
 assert.deepEqual(ids(berta.cuadro(A).posters), [p.id]);
 assert.ok(rota.cerrada);
 for (const c of [ana, berta]) assert.deepEqual(c.de('gente').at(-1), { t: 'gente', cuantos: 2 });
 // y si se descubre al contar gente, el número de los que quedan es el bueno
 const otra = await m.cliente().entra(A);
 ana.enviar = rota.enviar;
 await m.cliente().entra(A);
 for (const c of [berta, otra]) assert.deepEqual(c.de('gente').at(-1), { t: 'gente', cuantos: 3 });
});

test('con más de 40 MB en memoria se sueltan cuadros, y se vuelven a leer', async () => {
 // un cuadro leído ocupa lo que su texto: seis de 8 MB no caben a la vez
 const m = new Mundo(), relleno = 'x'.repeat(2 ** 20), leidos: string[] = [];
 for (let i = 0; i < 6; i++) for (let parte = 0; parte < 8; parte++)
  m.base.exec('INSERT INTO cuadros VALUES (?, ?, 1, ?)', `${i},9`, parte, (parte ? '' : '{"posters":[],"pegatinas":[],"trazos":[],"x":"') + (parte === 7 ? '"}' : relleno.slice(50)));
 const exec = m.base.exec.bind(m.base);
 m.base.exec = (sql, ...v) => { if (/FROM cuadros/.test(sql)) leidos.push(String(v[0])); return exec(sql, ...v); };
 const c = await m.cliente().entra();
 const mira = (i: number) => { c.vistos.set(`${i},9`, { n: 1, cuadro: vacio() }); return c.mira(`${i},9`); };
 for (const i of [0, 1, 2, 3, 0, 4, 5, 0, 1]) await mira(i);
 // el 0 se usó hace poco y sigue; el 1 se soltó
 assert.deepEqual(leidos, [0, 1, 2, 3, 4, 5, 1].map(i => `${i},9`));
});

test('un cuadro con trazos sin guardar no se suelta de la memoria', async () => {
 const m = new Mundo(), relleno = 'x'.repeat(8 * 2 ** 20 - 6000), c = await m.cliente().entra(A), t = trazo(idMarca('g'));
 for (let i = 0; i < 6; i++) m.base.exec('INSERT INTO cuadros VALUES (?, 0, 1, ?)', `${i},9`, `{"posters":[],"pegatinas":[],"trazos":[],"x":"${relleno}"}`);
 await c.marca(t);
 assert.equal(m.base.cuenta('lotes'), 0);
 for (let i = 0; i < 6; i++) { c.vistos.set(`${i},9`, { n: 1, cuadro: vacio() }); await c.mira(`${i},9`); }
 assert.deepEqual(ids((await m.cliente().entra(A)).cuadro(A).trazos), [t.id]);
 m.reiniciar();
 assert.deepEqual(ids((await m.cliente().entra(A)).cuadro(A).trazos), [t.id]);
});

test('lo que se escribe también cuenta para los 40 MB', async () => {
 // cinco cuadros leídos dejan sitio para tres trazos de 8 KB en otro, y no para cinco
 const m = new Mundo(), leidos: string[] = [], pieza = idMarca('g'), cabeza = '{"posters":[],"pegatinas":[],"trazos":[],"x":"';
 for (let i = 0; i < 5; i++) m.base.exec('INSERT INTO cuadros VALUES (?, 0, 1, ?)', `${i},9`, (cabeza + 'x'.repeat(8 * 2 ** 20 - 6000)) + '"}');
 const exec = m.base.exec.bind(m.base);
 m.base.exec = (sql, ...v) => { if (/FROM cuadros/.test(sql)) leidos.push(String(v[0])); return exec(sql, ...v); };
 const c = await m.cliente().entra(), mira = (i: number) => { c.vistos.set(`${i},9`, { n: 1, cuadro: vacio() }); return c.mira(`${i},9`); };
 for (let i = 0; i < 5; i++) await mira(i);
 await c.mira(A);
 for (let i = 0; i < 5; i++) assert.equal((await c.marca(trazo(pieza, { puntos: Array(1560).fill(-900) })))?.t, 'hecho');
 leidos.length = 0;
 await mira(4);
 await mira(0);
 assert.deepEqual(leidos, ['0,9']);
});

test('los cuadros que se piden juntos se leen y se mandan de uno en uno', async () => {
 const m = new Mundo(), c = await m.cliente().entra(), pasos: string[] = [];
 const exec = m.base.exec.bind(m.base), enviar = c.enviar.bind(c);
 m.base.exec = (sql, ...v) => { if (/FROM cuadros/.test(sql)) pasos.push('lee ' + v[0]); return exec(sql, ...v); };
 c.enviar = x => { if (x.t === 'cuadro') pasos.push('manda ' + x.cuadro); enviar(x); };
 await c.manda({ t: 'ver', cuadros: { [A]: 1, [B]: 1 } }); // una n que no es la última: hay que leerlos
 assert.deepEqual(pasos, ['lee ' + A, 'manda ' + A, 'lee ' + B, 'manda ' + B]);
});

test('la cuenta de mensajes del día sobrevive a dormirse y empieza de cero a las 00:00 UTC', async () => {
 const m = new Mundo();
 assert.equal(m.barrio.gastado, 0);
 m.azar = () => 0;
 const c = await m.cliente().entra(A); // hola y ver
 await c.manda({ t: 'nada' });
 await c.manda('esto no se entiende');
 assert.equal(m.barrio.gastado, 200, 'cuentan todos');
 m.barrio.contar();
 assert.equal(m.barrio.gastado, 250);
 m.despertar();
 assert.equal(m.barrio.gastado, 250);
 const { leidas } = m.base;
 for (let i = 0; i < 5; i++) assert.equal(m.barrio.gastado, 250);
 assert.equal(m.base.leidas, leidas, 'ya está en memoria');
 m.ahora = Date.UTC(2026, 11, 28, 23, 59, 59);
 assert.equal(m.barrio.gastado, 250);
 m.ahora = Date.UTC(2026, 11, 29);
 assert.equal(m.barrio.gastado, 0);
 m.barrio.contar();
 m.despertar();
 assert.equal(m.barrio.gastado, 50);
});

test('la cuenta del día acierta aunque se duerma a menudo, y casi no escribe', () => {
 const m = new Mundo();
 let x = 7;
 m.azar = () => (x = (x * 48271) % 2147483647) / 2147483647;
 const antes = m.base.escritas();
 for (let i = 0; i < 80_000; i++) {
  if (i % 40 === 0) m.despertar();
  m.barrio.contar();
 }
 assert.ok(Math.abs(m.barrio.gastado - 80_000) < 6000, `${m.barrio.gastado}`);
 assert.ok(m.base.escritas() - antes < 1800, `${m.base.escritas() - antes}`);
});

test('si la cuenta del día no se puede apuntar, lo demás sigue', async () => {
 const m = new Mundo(), c = await m.cliente().entra(A);
 m.azar = () => 0;
 m.base.fallar = /gasto/;
 assert.equal((await c.marca(trazo(idMarca('g'))))?.t, 'hecho');
});

test('sin filas para hoy, lo que se pega espera a mañana, y borrar se puede siempre', async () => {
 const m = new Mundo();
 m.tope = { leidas: 1e9, escritas: 100 };
 m.reiniciar();
 const ana = await m.cliente().entra(A), firma = await ana.conFirma(), puesto = poster(firma);
 assert.equal((await ana.marca(puesto))?.t, 'hecho');
 m.azar = () => 0; // apunta 50 filas por cada una que se escriba
 await ana.marca(poster(firma));
 await ana.marca(poster(firma));
 const p = poster(firma), r = await ana.marca(p);
 const espera = (Date.UTC(2026, 11, 29) - m.ahora) / 1000;
 assert.deepEqual(r, { t: 'cupo', id: p.id, espera: Math.ceil(espera) });
 assert.equal((await ana.firma(png(256, 100, 9), await idFirma(png(256, 100, 9))))?.t, 'cupo');
 assert.equal((await ana.quita(puesto.id))?.t, 'hecho');
 m.despertar();
 assert.equal((await ana.marca(p))?.t, 'cupo', 'dormirse no lo pone a cero');
 m.ahora = Date.UTC(2026, 11, 29);
 assert.equal((await ana.marca(p))?.t, 'hecho');
 assert.equal((await ana.marca(p))?.t, 'hecho');
 assert.equal(ana.cuadro(A).posters.filter(x => x.id === p.id).length, 1, 'una sola vez');
});

test('sin filas que leer hoy no entra nadie más, y quien está sigue', async () => {
 const m = new Mundo();
 m.tope = { leidas: 1000, escritas: 1e9 };
 m.reiniciar();
 const ana = await m.cliente().entra(A), firma = await ana.conFirma();
 m.azar = () => 0;
 for (let i = 0; i < 2; i++) await ana.marca(poster(firma)); // la segunda ya lee lo que dejó la primera
 const berta = await m.cliente().entra();
 assert.deepEqual(berta.de('fuera'), [{ t: 'fuera', motivo: 'lleno' }]);
 assert.equal((await ana.marca(trazo(idMarca('g'))))?.t, 'hecho');
 m.ahora = Date.UTC(2026, 11, 29);
 assert.equal((await m.cliente().entra()).de('hola').length, 1);
});

test('a quien pide firmas sin parar se le echa, aunque el objeto se duerma, y los demás siguen', async () => {
 const m = new Mundo();
 m.maxLeidas = 200;
 m.reiniciar();
 const ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), firma = await ana.conFirma();
 const pide = () => berta.manda({ t: 'firmas', ids: [firma] });
 for (let i = 0; i < 100; i++) await pide();
 assert.equal(berta.cerrada, false);
 berta.ficha = structuredClone(berta.ficha);
 m.despertar();
 for (let i = 0; i < 101 && !berta.cerrada; i++) await pide();
 assert.equal(berta.cerrada, true);
 assert.deepEqual(berta.de('fuera'), [{ t: 'fuera', motivo: 'prisa' }]);
 assert.equal((await ana.marca(poster(firma)))?.t, 'hecho');
});

test('los «nada» seguidos también son ir con prisa', async () => {
 const m = new Mundo(), c = await m.cliente().entra();
 for (let i = 0; i < 70; i++) await m.barrio.recibir(c, '{"t":"nada"}');
 assert.deepEqual(c.de('fuera'), [{ t: 'fuera', motivo: 'prisa' }]);
});

test('la cuenta de filas del día acierta aunque se apunte de vez en cuando', async () => {
 const m = new Mundo();
 let x = 7;
 m.azar = () => (x = (x * 48271) % 2147483647) / 2147483647;
 m.reiniciar();
 const antes = m.base.filas().escritas;
 for (let v = 0; v < 200; v++) {
  const c = await m.cliente().entra(A), firma = await c.conFirma();
  for (let i = 0; i < 10; i++) await c.marca(poster(firma, { s: 5 + i * 5 }));
  c.sale();
 }
 const de = m.base.filas().escritas - antes, cuenta = JSON.parse(String(m.base.exec("SELECT valor FROM ajustes WHERE clave = 'gasto'")[0].valor)).escritas;
 assert.ok(Math.abs(cuenta - de) < de * 0.2, `${cuenta} de ${de}`);
});

test('las firmas sin uso se borran al segundo repaso, y las usadas no', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A, B);
 const firmas = [];
 for (let i = 1; i <= 4; i++) firmas.push(await ana.conFirma(png(256, 100, i)));
 const [hecha, suelta, quitada, sinUsar] = firmas, hay = () => m.base.exec('SELECT id FROM firmas').map(f => f.id).sort();
 await ana.marca(poster(hecha));
 const fuera = poster(quitada, { s: 20 });
 await ana.marca(fuera);
 await ana.quita(fuera.id); // rehace el cuadro: `hecha` ya solo se ve en él
 await ana.marca(pegatina(suelta, { objeto: 'fb' }));
 ana.sale();
 assert.deepEqual(hay(), [...firmas].sort(), 'el primer repaso solo apunta');
 const pasa = async (dias: number) => { m.ahora += dias * DIA; m.reiniciar(); (await m.cliente().entra(A)).sale(); };
 await pasa(6);
 assert.equal(hay().length, 4);
 // una de las apuntadas se usa antes del segundo repaso
 const berta = await m.cliente().entra(A);
 await berta.marca(poster(sinUsar, { s: 40 }));
 m.ahora += DIA;
 berta.sale();
 assert.deepEqual(hay(), [hecha, suelta, sinUsar].sort());
 const carla = await m.cliente().entra(A), otra = poster(quitada, { s: 60 });
 assert.deepEqual(await carla.marca(otra), { t: 'no', id: otra.id, motivo: 'firma' });
 await carla.conFirma(png(256, 100, 3));
 assert.equal((await carla.marca(otra))?.t, 'hecho', 'subiéndola otra vez');
});

test('si el repaso de las firmas falla, no se borra nada y lo demás sigue', async t => {
 callar(t);
 const m = new Mundo(), ana = await m.cliente().entra(A);
 await ana.conFirma();
 m.base.fallar = /sobran/;
 ana.sale();
 assert.equal(m.base.cuenta('firmas'), 1);
 m.base.fallar = null;
 assert.equal((await m.cliente().entra(A)).de('hola').length, 1);
});

// ---------- los demás jugadores ----------
const por = (x: number, t = 0) => escribirRuta([{ t, x, y: 0, z: 10, rumbo: 0, gesto: 'pie' }]);
const ritmos = (c: Cliente) => c.de('ritmo').map(m => m.cada);

test('solo no se manda nada; con alguien cerca, los recorridos llegan a los demás y no a uno mismo', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 assert.deepEqual(ritmos(ana), []);
 const berta = await m.cliente().entra(A), lejos = await m.cliente().entra(B);
 assert.deepEqual([ritmos(ana), ritmos(berta), ritmos(lejos)], [[2], [2], []]);
 const filas = [m.base.leidas, m.base.escritas()];
 await ana.manda({ t: 'ruta', tramo: por(10) });
 assert.deepEqual([m.base.leidas - filas[0], m.base.escritas() - filas[1] ], [1, 0], 'ni lee ni escribe: la leída es la de contar lo escrito');
 const [r] = berta.de('ruta');
 assert.deepEqual(r.tramo, por(10));
 assert.deepEqual([ana.de('ruta'), lejos.de('ruta')], [[], []]);
 assert.ok(!berta.textos.join().includes(ana.ficha.autor!), 'no se dice de quién es');
 berta.cerrada = true;
 m.conexiones = m.conexiones.filter(c => c !== berta);
 m.barrio.alCerrar(berta);
 assert.deepEqual([ritmos(ana), ana.de('sefue').length], [[2, 0], 1]);
});

test('al despertar los recorridos siguen llegando, y quien entra ve dónde está cada cual', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A);
 await ana.manda({ t: 'ruta', tramo: por(10) });
 for (const c of m.conexiones) c.ficha = structuredClone(c.ficha); // lo que queda de cada socket
 m.despertar();
 await ana.manda({ t: 'ruta', tramo: por(12, 2000) });
 assert.deepEqual(berta.de('ruta').map(r => r.tramo), [por(10), por(12, 2000)]);
 const carla = await m.cliente().entra(A);
 assert.deepEqual(carla.de('ruta').map(r => r.tramo), [por(12, 2000)]);
});

test('la persona 51 pega y pinta, pero ni se ve ni ve a nadie; cuando se va otra, sí', async () => {
 const m = new Mundo(), cincuenta: Cliente[] = [];
 for (let i = 0; i < 50; i++) cincuenta.push(await m.cliente().entra(A));
 const otra = await m.cliente().entra(A);
 await otra.manda({ t: 'ruta', tramo: por(10) });
 await cincuenta[0].manda({ t: 'ruta', tramo: por(11) });
 assert.deepEqual([otra.de('ritmo'), otra.de('ruta')], [[], []]);
 assert.equal(cincuenta[1].de('ruta').length, 1);
 assert.equal((await otra.marca(trazo(idMarca('g'))))?.t, 'hecho');
 const fuera = cincuenta.pop()!;
 m.conexiones = m.conexiones.filter(c => c !== fuera);
 m.barrio.alCerrar(fuera);
 await otra.mira(A);
 assert.deepEqual([ritmos(otra), otra.de('ruta').length], [[2], 1]);
});

test('con el cupo casi gastado se apagan los muñecos, y se sigue pudiendo pintar', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A);
 m.azar = () => 0;
 while (m.barrio.gastado < 65_000) m.barrio.contar();
 await ana.manda({ t: 'ruta', tramo: por(10) });
 while (m.barrio.gastado < 80_000) m.barrio.contar();
 m.azar = () => 1;
 await ana.manda({ t: 'ruta', tramo: por(11, 100) });
 assert.deepEqual([ritmos(ana), ritmos(berta)], [[2, 4, 0], [2, 4, 0]]);
 assert.equal(berta.de('ruta').length, 1);
 assert.equal(berta.de('sefue').length, 1);
 assert.equal((await ana.marca(trazo(idMarca('g'))))?.t, 'hecho');
 m.ahora += DIA;
 await ana.mira(A);
 assert.deepEqual(ritmos(berta), [2, 4, 0, 2]);
});

test('una conexión rota no deja a los demás sin recorridos', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), rota = await m.cliente().entra(A), carla = await m.cliente().entra(A);
 rota.enviar = () => { throw new Error('rota'); };
 await ana.manda({ t: 'ruta', tramo: por(10) });
 assert.ok(rota.cerrada);
 assert.equal(carla.de('ruta').length, 1);
});

test('si no se puede leer la cuenta del día, irse no falla y luego todo se pone al día', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A);
 m.despertar();
 m.base.fallar = /gasto/;
 m.conexiones = [ana];
 m.barrio.alCerrar(berta);
 assert.deepEqual(ana.de('sefue'), []);
 m.base.fallar = null;
 await ana.mira(A);
 assert.equal(ana.de('sefue').length, 1);
});

test('una persecución con el servidor recién despertado: a medio segundo, y la lata llega a quien huye', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A);
 const policia = escribirPolicia({ fase: 'persecucion', secreta: false, polis: [{ id: 77, muestras: [{ t: 0, x: 9, y: 0, z: 10, rumbo: 0, gesto: 'corre' }] }], vehiculos: [] });
 await berta.manda({ t: 'ruta', tramo: por(20) });
 await ana.manda({ t: 'ruta', tramo: por(10), cada: 2, policia });
 assert.deepEqual([ritmos(ana), ritmos(berta)], [[2, 0.5], [2]]);
 assert.deepEqual(berta.de('ruta').at(-1), { t: 'ruta', quien: ana.ficha.presente!.quien, tramo: por(10), cada: 2, policia });
 for (const c of m.conexiones) c.ficha = JSON.parse(JSON.stringify(c.ficha));
 m.despertar();
 const escritas = m.base.escritas();
 await berta.manda({ t: 'lata', a: ana.ficha.presente!.quien, poli: 77 });
 assert.deepEqual(ana.de('lata'), [{ t: 'lata', de: berta.ficha.presente!.quien, poli: 77 }]);
 assert.deepEqual([berta.de('lata'), m.base.escritas() - escritas], [[], 0]);
 await ana.manda({ t: 'ruta', tramo: por(10, 100), cada: 0.5, policia });
 assert.deepEqual(ritmos(ana), [2, 0.5]);
});

test('pedir un policía y darlo: solo lo saben los dos, sin escribir en la base', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), carla = await m.cliente().entra(A), q = (c: typeof ana) => c.ficha.presente!.quien;
 const escritas = m.base.escritas();
 await berta.manda({ t: 'coger', a: q(ana), poli: 77 });
 await ana.manda({ t: 'dado', a: q(berta), poli: 77, si: true });
 assert.deepEqual([ana.de('coger'), berta.de('dado')], [[{ t: 'coger', de: q(berta), poli: 77 }], [{ t: 'dado', de: q(ana), poli: 77, si: true }]]);
 assert.deepEqual([carla.de('coger'), carla.de('dado'), m.base.escritas() - escritas], [[], [], 0]);
});

test('huir a medio segundo un minuto seguido no es ir con prisa', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A);
 for (let i = 0; i < 120; i++) { m.ahora += 500; await ana.manda({ t: 'ruta', tramo: por(10, i * 500) }); }
 assert.deepEqual(ana.de('fuera'), []);
});

test('el tamaño de pósters y pegatinas llega a los demás, y sigue ahí con el cuadro rehecho y tras despertar', async () => {
 const m = new Mundo(), ana = await m.cliente().entra(A), berta = await m.cliente().entra(A), firma = await ana.conFirma();
 const marcas = [poster(firma, { tam: 'g' }), poster(firma, { s: 8, tam: 'p' }), poster(firma, { s: 11 })], chica = pegatina(firma, { tam: 'p' });
 for (const x of [...marcas, chica]) assert.equal((await ana.marca(x))?.t, 'hecho');
 const tams = (c: Cuadro) => [...c.posters, ...c.pegatinas].map(x => x.tam);
 assert.deepEqual(tams(berta.cuadro(A)), ['g', 'p', undefined, 'p']);
 const sobra = poster(firma, { s: 14 });
 await ana.marca(sobra);
 await ana.quita(sobra.id); // quitar rehace el cuadro
 m.despertar();
 assert.deepEqual(tams(await deCero(m)), ['g', 'p', undefined, 'p']);
});

test('con cuentas: se entra con el token y no con la clave, y el autor es la cuenta', async () => {
 const m = new Mundo('abc');
 const quien: Record<string, Entrada> = { ana: { si: true, autor: 'u:ana', apodo: 'ana', aspecto: '120', crew: '' }, berta: { si: true, autor: 'u:berta', apodo: 'berta', aspecto: '', crew: '' }, fuera: { si: false, motivo: 'invitado' } };
 const pedidos: string[] = [];
 m.barrio = new Barrio(m.base, ZONA, { clave: 'abc', ahora: () => m.ahora, conexiones: () => m.conexiones,
  cuentas: async token => { pedidos.push(token); if (token === 'caida') throw new Error('sin red'); return quien[token] ?? { si: false, motivo: 'cuenta' }; } });
 const con = async (token: string | undefined, clave = '') => {
  const c = m.cliente();
  m.conexiones.push(c);
  const r = await c.manda({ t: 'hola', version: VERSION, secreto: c.secreto, clave, ...(token !== undefined && { token }) });
  return { c, r };
 };
 // ni la clave buena vale sin token
 for (const [token, motivo] of [[undefined, 'cuenta'], ['', 'cuenta'], ['falso', 'cuenta'], ['fuera', 'invitado']] as const) {
  const { c, r } = await con(token, 'abc');
  assert.deepEqual(r, { t: 'fuera', motivo }, String(token));
  assert.ok(c.cerrada);
  assert.equal(c.ficha.autor, null);
 }
 // si no se ha podido preguntar, se le cierra sin decirle que su cuenta no vale
 const caida = await con('caida');
 assert.ok(caida.c.cerrada);
 assert.equal(caida.c.mensajes.length, 0);

 const ana = (await con('ana')).c, otraAna = (await con('ana')).c, berta = (await con('berta')).c;
 assert.equal(ana.mensajes[0].t, 'hola');
 assert.equal(ana.ficha.autor, otraAna.ficha.autor, 'la misma cuenta desde dos navegadores es el mismo autor');
 assert.notEqual(ana.ficha.autor, berta.ficha.autor);
 assert.equal(ana.ficha.aspecto, '120');
 assert.equal(berta.ficha.aspecto, undefined);
 assert.ok(!m.base.todo().includes('u:ana'), 'en la base no queda de qué cuenta es');
 // lo que pega desde un navegador lo quita desde el otro
 await ana.mira(A); await otraAna.mira(A); await berta.mira(A);
 const p = poster(await ana.conFirma());
 assert.equal((await ana.marca(p))?.t, 'hecho');
 assert.deepEqual(await berta.quita(p.id), { t: 'no', id: 'q-' + p.id, motivo: 'ajena' });
 assert.equal((await otraAna.quita(p.id))?.t, 'hecho');
 assert.equal(ana.cuadro(A).posters.length, 0);
});

test('con cuentas: los demás reciben el recorrido con su nombre y lo que lleva puesto', async () => {
 const m = new Mundo();
 m.barrio = new Barrio(m.base, ZONA, { clave: null, ahora: () => m.ahora, conexiones: () => m.conexiones,
  cuentas: async token => ({ si: true, autor: 'u:' + token, apodo: token, aspecto: token === 'ana' ? '120' : '', crew: '' }) });
 const entra = async (token: string) => {
  const c = m.cliente();
  m.conexiones.push(c);
  await c.manda({ t: 'hola', version: VERSION, secreto: c.secreto, clave: '', token });
  await c.mira(A);
  return c;
 };
 const ana = await entra('ana'), berta = await entra('berta');
 const tramo = por(20);
 await ana.manda({ t: 'ruta', tramo, aspecto: '555', apodo: 'otra' } as DelNavegador); // lo que diga el navegador no cuenta
 await berta.manda({ t: 'ruta', tramo });
 const deAna = berta.mensajes.filter(x => x.t === 'ruta'), deBerta = ana.mensajes.filter(x => x.t === 'ruta');
 assert.ok(deAna.length > 0 && deAna.every(x => x.aspecto === '120' && x.apodo === 'ana'));
 assert.ok(deBerta.length > 0 && deBerta.every(x => !('aspecto' in x) && x.apodo === 'berta'));
 // tras dormirse el objeto sigue llevándolo: va en la ficha
 m.despertar();
 await ana.manda({ t: 'ruta', tramo });
 const ultima = berta.mensajes.filter(x => x.t === 'ruta').at(-1);
 assert.deepEqual([ultima?.aspecto, ultima?.apodo], ['120', 'ana']);
});
