// La ventana al directo para quien lleva el juego: quién puede mirar, qué se le enseña, y echar, vetar y quitar de verdad sobre un
// SQLite en memoria. Sin red, sin claves y sin Cloudflare.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { idFirma, idMarca, type Marca, type MarcaPegatina, type MarcaPoster, type MarcaTrazo } from '../../source/src/comun/marcas.ts';
import { type DelNavegador, type DelServidor, leerDelServidor, VERSION } from '../../source/src/comun/protocolo.ts';
import { GESTOS } from '../../source/src/comun/recorrido.ts';
import { indiceDe } from '../../source/src/comun/sitio.ts';
import { caja4, edificio, farola } from '../../source/src/test/zonaPrueba.ts';
import { Barrio, type Conexion, type Ficha, hash, type Sql } from '../src/barrio.ts';
import { type AjustesModeracion, deModeracion, moderacion, olvidar } from '../src/moderacion.ts';
import { momento, rato } from '../src/actividad.ts';
import { olvidarPanel, panel } from '../src/panel.ts';

const ORIGEN = 'https://kenserikawa.github.io', A = '0,0', HORA = 3_600_000;
const ENV: AjustesModeracion = { ORIGENES: ORIGEN, SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co', SUPABASE_CLAVE: 'publicable', MODERACION_DUENO: 'yo' };
const ZONA = indiceDe({ edificios: [edificio('a', caja4(10, 10, 110, 110))], pegables: [farola([20, 5], 'fa')] });

class Base implements Sql {
 readonly db = new DatabaseSync(':memory:');
 leidas = 0;
 dichas: { sql: string; valores: (string | number | Uint8Array | null)[] }[] = [];
 exec(sql: string, ...valores: (string | number | Uint8Array | null)[]) {
  this.dichas.push({ sql, valores });
  const filas = this.db.prepare(sql).all(...valores) as Record<string, unknown>[];
  this.leidas += filas.length;
  return filas;
 }
 filas() { return { leidas: this.leidas, escritas: Number((this.db.prepare('SELECT total_changes() AS t').get() as { t: number }).t) }; }
 transaccion<T>(f: () => T): T {
  this.db.exec('BEGIN');
  try { const r = f(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; }
 }
}
let ids = 0;
class Cliente implements Conexion {
 ficha: Ficha;
 dicho: DelServidor[] = [];
 cerrada = false;
 private m: Mundo;
 constructor(m: Mundo) { this.m = m; this.ficha = { autor: null, cuadros: [], ip: 'huella-ip', presente: null, id: (++ids).toString(16).padStart(16, '0'), desde: m.ahora }; }
 guardarFicha() {}
 cerrar() { this.cerrada = true; }
 enviar(x: DelServidor) { const t = JSON.stringify(x); assert.deepEqual(leerDelServidor(t), JSON.parse(t)); this.dicho.push(JSON.parse(t)); }
 async manda(x: DelNavegador) { this.m.ahora += 200; await this.m.barrio.recibir(this, JSON.stringify(x)); return this.dicho.at(-1); }
}
class Mundo {
 ahora = Date.UTC(2027, 0, 1, 10); base = new Base(); conexiones: Cliente[] = []; alarma: (() => void) | null = null; maxCuadro: number | undefined;
 barrio = this.abrir();
 private abrir(): Barrio {
  return new Barrio(this.base, ZONA, { clave: null, ahora: () => this.ahora, conexiones: () => this.conexiones, azar: () => 1, calleDe: () => 'Calle de la Palma',
   reloj: { poner: f => this.alarma = f, quitar: () => { this.alarma = null; } },
   cuentas: async t => ({ si: true, autor: 'u:' + t, apodo: t, aspecto: '', crew: 'zero' }) });
 }
 despertar() { const f = this.alarma; this.alarma = null; f?.(); this.barrio = this.abrir(); }
 async entra(quien: string, cuadro: string | null = A) {
  const c = new Cliente(this);
  this.conexiones.push(c);
  await c.manda({ t: 'hola', version: VERSION, secreto: 'x'.repeat(22), clave: '', token: quien });
  if (cuadro && !c.cerrada) await c.manda({ t: 'ver', cuadros: { [cuadro]: 0 } });
  return c;
 }
 /** Como lo llama el Worker, que es quien comprueba de quién es la cuenta. */
 zona = async (ruta: string, init?: RequestInit) => (await deModeracion(this.barrio, new Request('https://zona' + ruta, init)))!;
}
const quien = async (t: string) => { if (t === 'roto') throw new Error('x'); return t === 'malo' ? null : { id: t }; };
type Perfil = Record<string, unknown>;
function supabase(perfiles: Perfil[] | null = []) {
 const pedidas: { url: string; method?: string; headers?: Record<string, string>; body?: string }[] = [];
 return { pedidas, traer: async (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => { pedidas.push({ url, ...init }); return { ok: perfiles !== null, json: async () => perfiles }; } };
}
/** Una petición de la página. */
function pide(m: Mundo, token: string | null, { env = ENV, origin = ORIGEN, method = 'GET', q = '', cuerpo = undefined as unknown, s = supabase(), zona = m.zona } = {}) {
 return moderacion(new Request('https://x.example/moderacion' + q, { method, headers: { origin, ...(token && { authorization: `Bearer ${token}` }) }, ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }) }), env, { zona, quien, traer: s.traer });
}
const accion = (m: Mundo, cuerpo: unknown) => pide(m, 'yo', { method: 'POST', cuerpo });
const lista = async (m: Mundo) => { olvidar(); return (await (await pide(m, 'yo')).json() as { conectados: Record<string, unknown>[] }).conectados; };
const corto = (c: Cliente) => c.ficha.autor!.slice(0, 8);

function png(distinto = 0): Uint8Array {
 const b = new Uint8Array(100);
 b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 1, 0, 0, 0, 1, 0]);
 b[30] = distinto;
 return b;
}
async function firma(c: Cliente, bytes = png()) { const id = await idFirma(bytes); assert.equal((await c.manda({ t: 'firma', id, imagen: Buffer.from(bytes).toString('base64') }))?.t, 'hecho'); return id; }
const poster = (f: string): MarcaPoster => ({ tipo: 'poster', id: idMarca('p'), firma: f, edificio: 'a', tramo: 0, s: 5, y: 1.5, giro: 0 });
const pegatina = (f: string): MarcaPegatina => ({ tipo: 'pegatina', id: idMarca('s'), firma: f, objeto: 'fa', parte: 'columna', cara: 0, u: 1, v: 1.5, giro: 0 });
const trazo = (pieza: string): MarcaTrazo => ({ tipo: 'trazo', id: idMarca('t'), pieza, edificio: 'a', tramo: 0, s: 5, y: 1.45, ancho: 3, alto: 1.9, color: '#ff00aa', grosor: 40, puntos: [0, 0, 100, 50] });
async function marca(c: Cliente, marca: Marca) { assert.equal((await c.manda({ t: 'marca', marca }))?.t, 'hecho'); return marca; }
type Pintada = { tipo: string; de: string; cuadro: string; cuando: number | null; calle: string | null; firma?: string; trazos?: number };
const pintadas = async (m: Mundo, c: Cliente) => await (await pide(m, 'yo', { q: '?autor=' + corto(c) })).json() as { pintadas: Pintada[]; firmas: Record<string, string | null>; historial: { que: string; motivo: string }[] };

test('solo entra el dueño, y a los demás no se les despierta el objeto', async () => {
 const m = new Mundo();
 let veces = 0;
 const zona = async () => { veces++; return Response.json({ conectados: [] }); };
 for (const [token, estado] of [[null, 401], ['malo', 401], ['otro', 403], ['roto', 503]] as const)
  for (const method of ['GET', 'POST']) assert.equal((await pide(m, token, { zona, method })).status, estado, `${token} ${method}`);
 assert.equal((await pide(m, 'yo', { zona, env: { ...ENV, MODERACION_DUENO: '' } })).status, 404);
 assert.equal((await pide(m, 'yo', { zona, env: { ...ENV, MODERACION_DUENO: undefined, METRICAS_DUENO: 'yo' } as AjustesModeracion })).status, 404, 'ser dueño de los gastos no basta');
 const ajena = await pide(m, 'yo', { zona, origin: 'https://malo.example' });
 assert.equal(ajena.status, 403);
 assert.equal(ajena.headers.get('access-control-allow-origin'), null);
 assert.equal(veces, 0);
});

test('un token inventado no pasa la comprobación de verdad', async () => {
 const r = await moderacion(new Request('https://x.example/moderacion', { headers: { origin: ORIGEN, authorization: 'Bearer a.b.c' } }), ENV, { zona: new Mundo().zona });
 assert.equal(r.status, 401);
});

test('el permiso previo del navegador, y los métodos que no hay', async () => {
 const m = new Mundo(), r = await pide(m, null, { method: 'OPTIONS' });
 assert.equal(r.status, 204);
 assert.equal(r.headers.get('access-control-allow-headers'), 'authorization');
 assert.equal(r.headers.get('access-control-allow-origin'), ORIGEN);
 for (const method of ['PUT', 'DELETE']) assert.equal((await pide(m, 'yo', { method })).status, 405, method);
 assert.equal((await pide(m, 'yo', { method: 'POST', q: '?autor=00000000', cuerpo: {} })).status, 405, 'lo que solo se lee no admite POST');
});

test('la lista: sin correo, ni cuenta, ni IP, ni posición, con el autor recortado y la racha de Supabase', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), s = supabase([{ apodo: 'ana', racha: 4, correo: 'ana@example.com' }]);
 ana.ficha.presente!.donde = [1000, 2512, 0, 1234, 0, GESTOS.indexOf('pinta')];
 ana.ficha.presente!.huye = true;
 m.ahora += 60_000;
 olvidar();
 const r = await pide(m, 'yo', { s }), texto = await r.text(), x = JSON.parse(texto);
 assert.equal(r.status, 200);
 assert.equal(r.headers.get('cache-control'), 'no-store');
 assert.equal(x.limite, 50);
 assert.equal(typeof x.cuando, 'number');
 assert.deepEqual(x.conectados, [{ id: ana.ficha.id, autor: corto(ana), apodo: 'ana', crew: 'zero', desde: ana.ficha.desde, cuadros: [A], calle: 'Calle de la Palma', gesto: 'pinta', huye: true, conexiones: 1, cupo: { trazos: 0, leidas: 0 }, racha: 4 }]);
 for (const no of ['correo', '@', 'huella-ip', ana.ficha.autor!, 'publicable', 'Bearer', '2512', '1234']) assert.ok(!texto.includes(no), no);
 assert.equal(s.pedidas.length, 1);
 assert.deepEqual(s.pedidas[0].headers, { apikey: 'publicable', authorization: 'Bearer yo' }, 'con su propio token, sin clave de servicio');
 assert.match(s.pedidas[0].url, /\/rest\/v1\/perfiles\?select=apodo,racha&apodo=in\.\(ana\)$/);
});

test('si Supabase falla, la lista sale sin racha', async () => {
 const m = new Mundo();
 await m.entra('ana');
 olvidar();
 const r = await pide(m, 'yo', { s: supabase(null) });
 assert.equal(r.status, 200);
 assert.equal((await r.json()).conectados[0].racha, null);
});

test('dos miradas seguidas despiertan el objeto una vez, y tras una acción se vuelve a preguntar', async () => {
 const m = new Mundo(), ana = await m.entra('ana');
 let veces = 0;
 const zona: Mundo['zona'] = (...x) => { veces++; return m.zona(...x); };
 olvidar();
 await pide(m, 'yo', { zona });
 await pide(m, 'yo', { zona });
 assert.equal(veces, 1);
 assert.equal((await pide(m, 'otro', { zona })).status, 403, 'lo guardado tampoco es para otros');
 await pide(m, 'yo', { zona, method: 'POST', cuerpo: { accion: 'expulsar', autor: corto(ana) } });
 assert.deepEqual((await (await pide(m, 'yo', { zona })).json()).conectados, []);
});

test('una cuenta con dos pestañas es una fila, y quien aún no se ha presentado no sale', async () => {
 const m = new Mundo(), una = await m.entra('ana');
 m.ahora += 5000;
 await m.entra('ana');
 m.conexiones.push(new Cliente(m));
 const l = await lista(m);
 assert.deepEqual(l.map(x => [x.apodo, x.conexiones, x.desde]), [['ana', 2, una.ficha.desde]]);
});

test('de quien no tiene a nadie cerca se sabe el cuadro, y no se inventa ni la calle ni si huye', async () => {
 const m = new Mundo(), ana = await m.entra('ana');
 ana.ficha.presente!.huye = true; // lo último que dijo, antes de quedarse sin nadie
 assert.deepEqual((await lista(m)).map(x => [x.cuadros, x.calle, x.gesto, x.huye]), [[[A], null, null, false]]);
});

test('mirar la lista no lee ni escribe ninguna fila, tampoco recién despierto', async () => {
 const m = new Mundo();
 await m.entra('ana');
 m.despertar();
 const antes = m.base.filas(), dichas = m.base.dichas.length;
 assert.equal((await lista(m)).length, 1);
 assert.deepEqual(m.base.filas(), antes);
 assert.equal(m.base.dichas.length, dichas);
});

test('expulsar a una cuenta cierra todas sus pestañas y no toca a los demás; con el id, solo esa', async () => {
 const m = new Mundo(), una = await m.entra('ana'), dos = await m.entra('ana'), berta = await m.entra('berta');
 assert.deepEqual(await (await accion(m, { accion: 'expulsar', id: una.ficha.id })).json(), { hecho: true });
 assert.deepEqual([una.cerrada, dos.cerrada], [true, false]);
 const tres = await m.entra('ana');
 assert.equal((await accion(m, { accion: 'expulsar', autor: corto(dos) })).status, 200);
 assert.deepEqual([dos.cerrada, tres.cerrada, berta.cerrada], [true, true, false]);
 for (const c of [una, dos, tres]) assert.deepEqual(c.dicho.filter(x => x.t === 'fuera'), [{ t: 'fuera', motivo: 'moderado' }]);
 assert.equal((await m.entra('ana')).cerrada, false, 'expulsar no es vetar');
 assert.equal((await accion(m, { accion: 'expulsar', autor: '00000000' })).status, 404);
});

test('un veto echa, no deja volver hasta su hora, y aguanta que el objeto se duerma', async () => {
 const m = new Mundo(), ana = await m.entra('ana');
 await marca(ana, trazo(idMarca('g')));
 assert.equal((await accion(m, { accion: 'vetar', autor: corto(ana) })).status, 200);
 const fin = m.ahora + 24 * HORA;
 assert.ok(ana.cerrada);
 assert.equal(m.base.exec('SELECT vetado FROM autores WHERE autor = ?', ana.ficha.autor!)[0].vetado, fin);
 m.conexiones = [];
 m.despertar();
 const otra = await m.entra('ana');
 assert.deepEqual(otra.dicho, [{ t: 'fuera', motivo: 'moderado' }]);
 assert.equal(otra.ficha.autor, null);
 assert.equal((await m.entra('berta')).cerrada, false);
 m.ahora = fin;
 const vuelve = await m.entra('ana');
 assert.equal(vuelve.cerrada, false);
 assert.equal((await vuelve.manda({ t: 'marca', marca: trazo(idMarca('g')) }))?.t, 'hecho', 'y pinta como antes');
});

test('un veto de 1 h o de 7 días; otros plazos no valen', async () => {
 for (const horas of [1, 168]) {
  const m = new Mundo(), ana = await m.entra('ana');
  assert.equal((await accion(m, { accion: 'vetar', autor: corto(ana), horas })).status, 200);
  assert.equal(m.base.exec('SELECT vetado FROM autores')[0].vetado, m.ahora + horas * HORA);
 }
 const m = new Mundo(), ana = await m.entra('ana');
 for (const horas of [0, -1, 5000, '24', null]) assert.equal((await accion(m, { accion: 'vetar', autor: corto(ana), horas })).status, 400, String(horas));
 assert.equal(ana.cerrada, false);
});

test('lo que no se entiende se rechaza', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), autor = corto(ana);
 for (const x of [null, [], {}, { accion: 'tirar', autor }, { accion: 'expulsar' }, { accion: 'expulsar', autor: '%' }, { accion: 'expulsar', autor: [autor] }, { accion: 'quitar', autor }, { accion: 'quitar', autor, de: 'x', cuadro: 'nada' }, { accion: 'expulsar', autor, motivo: 'x'.repeat(201) }])
  assert.equal((await accion(m, x)).status, 400, JSON.stringify(x));
 const r = await moderacion(new Request('https://x.example/moderacion', { method: 'POST', headers: { origin: ORIGEN, authorization: 'Bearer yo' }, body: '{' }), ENV, { zona: m.zona, quien });
 assert.equal(r.status, 400);
 assert.equal(ana.cerrada, false);
});

test('quitar lo de otro le llega a todos como un borrado, su autor incluido; el de siempre sigue diciendo que es ajena', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), berta = await m.entra('berta'), pieza = idMarca('g');
 const p = await marca(ana, poster(await firma(ana))), t = [await marca(ana, trazo(pieza)), await marca(ana, trazo(pieza))], suyo = await marca(berta, trazo(pieza));
 assert.deepEqual(await berta.manda({ t: 'quitar', id: 'q', de: p.id, cuadro: A }), { t: 'no', id: 'q', motivo: 'ajena' });
 for (const [de, quita] of [[p.id, [p.id]], [pieza, t.map(x => x.id)]] as const) {
  ana.dicho = []; berta.dicho = [];
  assert.equal((await accion(m, { accion: 'quitar', autor: corto(ana), de, cuadro: A })).status, 200);
  for (const c of [ana, berta]) assert.deepEqual(c.dicho.filter(x => x.t === 'novedad').map(x => x.novedad).map(n => 'quita' in n && n.quita), [quita]);
 }
 assert.deepEqual(m.base.exec("SELECT autor FROM marcas WHERE tipo = 'quita'").map(f => f.autor), ['moderacion', 'moderacion']);
 m.despertar();
 const nueva = await m.entra('carla'), cuadro = nueva.dicho.find(x => x.t === 'cuadro')!;
 assert.ok(cuadro.t === 'cuadro' && cuadro.completo);
 assert.deepEqual([cuadro.completo.posters, cuadro.completo.trazos.map(x => x.id)], [[], [suyo.id]], 'lo de berta en la misma pieza se queda');
 assert.equal((await accion(m, { accion: 'quitar', autor: corto(ana), de: p.id, cuadro: A })).status, 404, 'ya no estaba');
});

test('las pintadas de uno: pósters, pegatinas y graffitis, lo último primero, con imagen y fecha', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), berta = await m.entra('berta'), pieza = idMarca('g');
 const f = await firma(ana), p = await marca(ana, poster(f)), s = await marca(ana, pegatina(f));
 const cuando = m.ahora;
 await marca(ana, trazo(pieza)); await marca(ana, trazo(pieza));
 await marca(berta, trazo(idMarca('g')));
 const x = await pintadas(m, ana);
 assert.deepEqual(x.pintadas.map(q => [q.tipo, q.de, q.cuadro, q.trazos]), [['trazo', pieza, A, 2], ['pegatina', s.id, A, undefined], ['poster', p.id, A, undefined]]);
 assert.equal(x.pintadas[1].cuando, cuando);
 assert.ok(x.pintadas.every(q => q.calle === 'Calle de la Palma'));
 assert.deepEqual(x.firmas, { [f]: Buffer.from(png()).toString('base64') });
 assert.ok(!JSON.stringify(x).includes(ana.ficha.autor!));
});

test('un graffiti se ve también sin guardar, ya guardado en grupo, y dentro del cuadro hecho', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), pieza = idMarca('g');
 await marca(ana, trazo(pieza));
 const ve = async () => (await pintadas(m, ana)).pintadas.map(q => [q.de, q.trazos]);
 assert.deepEqual(await ve(), [[pieza, 1]]);
 m.despertar();
 assert.deepEqual(await ve(), [[pieza, 1]]);
 for (let i = 0; i < 60; i++) { m.ahora += 1000; await marca(ana, trazo(pieza)); }
 m.despertar();
 assert.equal(m.base.exec('SELECT COUNT(*) AS c FROM cuadros')[0].c, 1);
 assert.deepEqual(await ve(), [[pieza, 61]]);
});

test('lo quitado no sale, y sin su imagen se dice', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), f = await firma(ana), p = await marca(ana, poster(f)), q = await marca(ana, poster(f));
 await ana.manda({ t: 'quitar', id: 'q', de: p.id, cuadro: A });
 m.base.exec('DELETE FROM firmas');
 const x = await pintadas(m, ana);
 assert.deepEqual(x.pintadas.map(y => y.de), [q.id]);
 assert.deepEqual(x.firmas, { [f]: null });
});

test('las pintadas se buscan con índice: no se recorre la tabla de marcas', async () => {
 const m = new Mundo(), ana = await m.entra('ana');
 m.base.dichas = [];
 await pintadas(m, ana);
 const suyas = m.base.dichas.filter(d => /FROM marcas WHERE autor/.test(d.sql));
 assert.equal(suyas.length, 1);
 const plan = m.base.db.prepare('EXPLAIN QUERY PLAN ' + suyas[0].sql).all(...suyas[0].valores).map(f => String((f as { detail: string }).detail)).join('\n');
 assert.match(plan, /SEARCH marcas USING INDEX marcas_autor/);
 assert.doesNotMatch(plan, /SCAN|TEMP B-TREE/);
});

test('cada acción queda apuntada con su motivo, y se olvida a los 90 días', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), p = await marca(ana, poster(await firma(ana))), autor = corto(ana);
 await accion(m, { accion: 'quitar', autor, de: p.id, cuadro: A, motivo: 'insulto' });
 await accion(m, { accion: 'expulsar', autor });
 const otra = await m.entra('ana');
 assert.deepEqual((await pintadas(m, otra)).historial.map(h => [h.que, h.motivo]), [['expulsar', ''], ['quitar', 'insulto']]);
 m.ahora += 91 * 24 * HORA;
 m.conexiones = [otra];
 m.barrio.alCerrar(otra);
 assert.equal(m.base.exec('SELECT COUNT(*) AS c FROM moderacion')[0].c, 0);
});

test('buscar a quien no está: en los perfiles, con el token del dueño y sin nada más que su partida', async () => {
 const m = new Mundo(), fila = { apodo: 'berta', racha: 1, record: 9, crew: 'asco', castigado_hasta: null, creado: '2026-12-30T10:00:00Z' }, s = supabase([{ ...fila, id: 'id-de-berta' }]);
 const r = await pide(m, 'yo', { q: '?apodo=ber', s });
 assert.deepEqual(await r.json(), { perfiles: [{ ...fila, autor: await hash('u:id-de-berta') }] }, 'con qué firma, y no el id de su cuenta');
 assert.equal(s.pedidas[0].url, `${ENV.SUPABASE_URL}/rest/v1/perfiles?apodo=ilike.*ber*&select=apodo,racha,record,crew,castigado_hasta,creado,id&limit=10`);
 assert.equal(s.pedidas[0].headers?.authorization, 'Bearer yo');
 for (const malo of ['', 'a b', 'a*', 'a)&select=id', 'x'.repeat(17)]) assert.equal((await pide(m, 'yo', { q: '?apodo=' + encodeURIComponent(malo), s })).status, 400, malo);
 assert.equal(s.pedidas.length, 1);
 assert.equal((await pide(m, 'yo', { q: '?apodo=ber', s: supabase(null) })).status, 503);
});

test('de quien ya se ha ido se ve todo lo pintado, también lo que está en el cuadro hecho, y se le quita', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), pieza = idMarca('g');
 for (let i = 0; i < 61; i++) { m.ahora += 1000; await marca(ana, trazo(pieza)); }
 const autor = ana.ficha.autor!;
 m.conexiones = [];
 m.barrio.alCerrar(ana);
 m.despertar();
 for (const quien of [autor, autor.slice(0, 8)]) {
  const x = await (await pide(m, 'yo', { q: '?autor=' + quien })).json();
  assert.deepEqual(x.pintadas.map((q: Pintada) => [q.de, q.trazos]), [[pieza, 61]]);
 }
 assert.equal((await accion(m, { accion: 'quitar', autor, de: pieza, cuadro: A })).status, 200);
 assert.deepEqual((await (await pide(m, 'yo', { q: '?autor=' + autor })).json()).pintadas, []);
});

test('se veta a quien no está, aunque no haya pintado nunca; expulsarle no tiene sentido', async () => {
 const m = new Mundo(), autor = await hash('u:ana');
 assert.equal((await accion(m, { accion: 'expulsar', autor })).status, 404);
 assert.equal((await accion(m, { accion: 'vetar', autor })).status, 200);
 assert.equal((await m.entra('ana')).cerrada, true);
});

test('un veto se levanta antes de tiempo, y queda apuntado', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), autor = ana.ficha.autor!;
 assert.equal((await accion(m, { accion: 'levantar', autor })).status, 404, 'no tenía');
 await accion(m, { accion: 'vetar', autor });
 assert.equal((await accion(m, { accion: 'levantar', autor, motivo: 'me equivoqué' })).status, 200);
 const vuelve = await m.entra('ana');
 assert.equal(vuelve.cerrada, false);
 const x = await (await pide(m, 'yo', { q: '?autor=' + autor })).json();
 assert.equal(x.vetado, 0);
 assert.deepEqual(x.historial.map((h: { que: string; motivo: string }) => [h.que, h.motivo]), [['levantar el veto', 'me equivoqué'], ['vetar 24 h', '']]);
});

test('lo que llega de la calle no es de moderación', async () => {
 const m = new Mundo();
 assert.equal(await deModeracion(m.barrio, new Request('https://x.example/malasana')), null);
});

// ——— el panel: la actividad de cada día y el resumen ———

const MIN = 60_000;
type Resumen = { dias: { dia: string; gente: number; nuevas: number; pico: number; minutos: number[]; graffitis: number; posters: number; pegatinas: number; piezas: number }[];
 semana: { ahora: number; antes: number; vuelven: number }; cuentas: Record<string, unknown>[] | null; crews: { crew: string; calles: number; piezas: number }[];
 vetados: { apodo: string | null; hasta: number }[]; registro: { apodo: string | null; que: string; motivo: string }[]; ultimas: { apodo: string | null; tipo: string; cuando: number }[] };
const perfil = (id: string, creado: string, mas: Perfil = {}): Perfil => ({ id, apodo: id, crew: 'zero', racha: 1, record: 2, detenciones: 0, detenciones_dia: null, castigado_hasta: null, creado, ...mas });
function pidePanel(m: Mundo, token: string | null = 'yo', { s = supabase(), method = 'GET', zona = m.zona } = {}) {
 olvidarPanel();
 return panel(new Request('https://x.example/panel', { method, headers: { origin: ORIGEN, ...(token && { authorization: `Bearer ${token}` }) } }), ENV, { zona, quien, traer: s.traer, ahora: () => m.ahora });
}
const resumen = async (m: Mundo, perfiles: Perfil[] | null = []) => await (await pidePanel(m, 'yo', { s: supabase(perfiles) })).json() as Resumen;
const sale = (m: Mundo, c: Cliente) => { m.conexiones = m.conexiones.filter(x => x !== c); m.barrio.alCerrar(c); };
const total = (x: number[]) => Math.round(x.reduce((a, b) => a + b, 0));

test('el día y la hora son los de Madrid, también en verano', () => {
 assert.deepEqual(momento(Date.UTC(2027, 0, 1, 23, 30)), { dia: '2027-01-02', hora: 0 });
 assert.deepEqual(momento(Date.UTC(2027, 6, 1, 22, 0)), { dia: '2027-07-02', hora: 0 });
});

test('un rato se reparte entre sus horas y sus días', () => {
 const r = rato(Date.UTC(2027, 0, 1, 21, 45), Date.UTC(2027, 0, 1, 23, 10));
 assert.deepEqual([...r.keys()], ['2027-01-01', '2027-01-02']);
 assert.deepEqual([r.get('2027-01-01')![22], r.get('2027-01-01')![23], r.get('2027-01-02')![0]], [15, 60, 10]);
 assert.equal(rato(5, 5).size, 0);
});

test('cada día: quién ha jugado, cuántos a la vez y cuánto rato, aunque el objeto se duerma', async () => {
 const m = new Mundo(), ana = await m.entra('ana');
 m.ahora += 10 * MIN;
 const berta = await m.entra('berta');
 m.despertar();
 m.ahora += 20 * MIN;
 sale(m, ana); sale(m, berta);
 sale(m, await m.entra('ana')); // vuelve: no cuenta dos veces
 m.despertar();
 const { dias } = await resumen(m);
 assert.equal(dias.length, 1);
 assert.deepEqual([dias[0].dia, dias[0].gente, dias[0].pico, total(dias[0].minutos)], ['2027-01-01', 2, 2, 50]);
});

test('quien sigue dentro cuenta hasta ahora, sin apuntarlo dos veces, y dos pestañas son un solo rato', async () => {
 const m = new Mundo(), ana = await m.entra('ana');
 m.ahora += 30 * MIN;
 const otra = await m.entra('ana');
 assert.equal(total((await resumen(m)).dias[0].minutos), 30);
 assert.equal(total((await resumen(m)).dias[0].minutos), 30);
 sale(m, ana);
 m.ahora += 30 * MIN;
 sale(m, otra);
 assert.equal(total((await resumen(m)).dias[0].minutos), 60);
});

test('lo pintado se cuenta una vez por graffiti, y aguanta que el objeto se duerma', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), f = await firma(ana), pieza = idMarca('g');
 await marca(ana, poster(f));
 await marca(ana, pegatina(f));
 for (let i = 0; i < 3; i++) await marca(ana, trazo(pieza));
 const ya = (await resumen(m)).dias[0];
 assert.deepEqual([ya.graffitis, ya.posters, ya.pegatinas], [1, 1, 1], 'sin esperar a que se vaya');
 m.despertar();
 sale(m, ana);
 const d = (await resumen(m)).dias[0];
 assert.deepEqual([d.graffitis, d.posters, d.pegatinas, d.piezas], [1, 1, 1, 0]);
});

test('apuntar el día es barato: entrar y pintar no cuestan nada, e irse, una fila', async () => {
 const m = new Mundo(), escritas = () => m.base.dichas.filter(x => /INTO actividad/.test(x.sql)).length;
 const ana = await m.entra('ana');
 await marca(ana, poster(await firma(ana)));
 await marca(ana, trazo(idMarca('g')));
 assert.equal(escritas(), 0);
 m.ahora += 90 * MIN;
 sale(m, ana);
 assert.equal(escritas(), 1);
});

test('si no se puede apuntar el día, se entra y se pinta igual', async () => {
 const m = new Mundo(), antes = m.base.exec.bind(m.base);
 m.base.exec = (sql, ...v) => { if (/INTO actividad/.test(sql)) throw new Error('llena'); return antes(sql, ...v); };
 const ana = await m.entra('ana');
 assert.equal(ana.cerrada, false);
 sale(m, ana);
});

test('a los 90 días se olvida quién jugó y queda cuántos', async () => {
 const m = new Mundo();
 sale(m, await m.entra('ana'));
 m.ahora += 91 * 24 * HORA;
 sale(m, await m.entra('berta'));
 const [vieja] = m.base.exec("SELECT datos FROM actividad WHERE dia = '2027-01-01'");
 assert.equal(JSON.parse(String(vieja.datos)).gente, 1);
});

test('las cuentas: nuevas de ese día, última vez, días jugados y si vuelven; sin el id de nadie', async () => {
 const m = new Mundo(), perfiles = [perfil('berta', '2027-01-01T09:00:00Z'), perfil('nadie', '2026-12-30T09:00:00Z'), perfil('ana', '2026-12-20T10:00:00Z')];
 sale(m, await m.entra('ana')); sale(m, await m.entra('berta'));
 m.ahora += 8 * 24 * HORA;
 sale(m, await m.entra('ana'));
 const r = await pidePanel(m, 'yo', { s: supabase(perfiles.map(p => ({ ...p, id: p.id + '-secreto', apodo: p.apodo }))) });
 assert.doesNotMatch(await r.text(), /secreto/);
 const x = await resumen(m, perfiles);
 assert.deepEqual(x.dias.map(d => [d.gente, d.nuevas]), [[2, 1], [1, 0]]);
 assert.deepEqual(x.semana, { ahora: 1, antes: 2, vuelven: 1 });
 assert.deepEqual(x.cuentas!.map(c => [c.apodo, c.dias, c.visto]), [['berta', 1, '2027-01-01'], ['nadie', 0, null], ['ana', 2, '2027-01-09']]);
});

test('vetos, registro y lo último pintado, con su apodo; y sin Supabase, sin él', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), f = await firma(ana);
 await marca(ana, poster(f));
 await marca(ana, trazo(idMarca('g')));
 await accion(m, { accion: 'vetar', autor: corto(ana), motivo: 'prueba' });
 const x = await resumen(m, [perfil('ana', '2026-12-20T10:00:00Z')]);
 assert.deepEqual(x.vetados.map(v => v.apodo), ['ana']);
 assert.deepEqual(x.registro.map(r => [r.apodo, r.que, r.motivo]), [['ana', 'vetar 24 h', 'prueba']]);
 assert.deepEqual(x.ultimas.map(u => [u.apodo, u.tipo]), [['ana', 'trazo'], ['ana', 'poster']]);
 const sin = await resumen(m, null);
 assert.deepEqual([sin.cuentas, sin.vetados[0].apodo, sin.dias[0].gente], [null, null, 1]);
});

test('el panel es solo del dueño, y solo para mirar', async () => {
 const m = new Mundo();
 let veces = 0;
 const zona = async () => { veces++; return Response.json({}); };
 for (const [token, estado] of [[null, 401], ['otro', 403]] as const) assert.equal((await pidePanel(m, token, { zona })).status, estado);
 assert.equal((await pidePanel(m, 'yo', { zona, method: 'POST' })).status, 405);
 assert.equal(veces, 0);
});

type Trazos = { color: string; grosor: number; puntos: number[] }[];
const ver = async (m: Mundo, claves: string[], firmas: string[] = []) => pide(m, 'yo', { q: '?' + new URLSearchParams({ ver: claves.join(';'), firmas: firmas.join() }) });
const enColor = (pieza: string, color: string): MarcaTrazo => ({ ...trazo(pieza), color });

test('los graffitis van con sus trazos, en orden y solo los suyos, sin leer ninguna fila más', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), pieza = idMarca('g');
 for (const color of ['#000001', '#000002', '#000003']) await marca(ana, enColor(pieza, color));
 const [p] = (await pintadas(m, ana)).pintadas as unknown as { dibujo: Trazos }[];
 assert.deepEqual(p.dibujo, ['#000001', '#000002', '#000003'].map(color => ({ color, grosor: 40, puntos: [0, 0, 100, 50] })));
 const clave = `${corto(ana)}:${A}:${pieza}`, antes = m.base.leidas;
 assert.deepEqual(await (await ver(m, [clave])).json(), { dibujos: { [clave]: p.dibujo }, firmas: {} });
 assert.equal(m.base.leidas, antes, 'el cuadro ya estaba abierto');
 m.despertar();
 assert.deepEqual((await (await ver(m, [clave])).json() as { dibujos: unknown }).dibujos, { [clave]: p.dibujo }, 'también recién despierto');
});

test('al pedirlos: lo quitado y lo de otro no salen, y las imágenes van con ellos', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), beto = await m.entra('beto'), pieza = idMarca('g'), f = await firma(ana), falta = 'f' + 'x'.repeat(43);
 await marca(ana, trazo(pieza));
 const suya = `${corto(ana)}:${A}:${pieza}`;
 const x = await (await ver(m, [suya, `${corto(beto)}:${A}:${pieza}`], [f, falta])).json() as { dibujos: object; firmas: Record<string, string | null> };
 assert.deepEqual(Object.keys(x.dibujos), [suya]);
 assert.deepEqual(x.firmas, { [f]: Buffer.from(png()).toString('base64'), [falta]: null });
 assert.equal((await accion(m, { accion: 'quitar', autor: corto(ana), de: pieza, cuadro: A })).status, 200);
 assert.deepEqual(await (await ver(m, [suya])).json(), { dibujos: {}, firmas: {} });
});

test('lo que no cabe en una respuesta va a null, y pedido solo sí llega', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), piezas = [idMarca('g'), idMarca('g')], puntos = Array.from({ length: 1200 }, (_, i) => (i % 2 ? 900 : -1400 + Math.floor(i / 2) % 7));
 for (const g of piezas) for (let i = 0; i < 220; i++) { m.ahora += 3000; await marca(ana, { ...trazo(g), puntos }); }
 const claves = piezas.map(g => `${corto(ana)}:${A}:${g}`), x = await (await ver(m, claves)).json() as { dibujos: Record<string, Trazos | null> };
 assert.equal(x.dibujos[claves[0]]?.length, 220);
 assert.equal(x.dibujos[claves[1]], null);
 assert.equal((await (await ver(m, [claves[1]])).json() as typeof x).dibujos[claves[1]]?.length, 220);
 const dos = (await pintadas(m, ana)).pintadas as unknown as { dibujo: Trazos | null }[];
 assert.deepEqual(dos.map(p => p.dibujo?.length ?? null), [220, null]);
});

test('ver piezas es solo del dueño, y lo que no se entiende se rechaza', async () => {
 const m = new Mundo(), g = idMarca('g');
 assert.equal((await pide(m, 'otro', { q: '?ver=' })).status, 403);
 for (const mala of ['x', `zz:${A}:${g}`, `01234567:${A}:${g}:x`]) assert.equal((await ver(m, [mala])).status, 400, mala);
 assert.equal((await ver(m, Array(31).fill(`01234567:${A}:${g}`))).status, 400);
 assert.equal((await ver(m, [], ['x'])).status, 400);
});

const denuncia = (c: Cliente, de: string, cuadro = A) => c.manda({ t: 'denunciar', id: 'd' + idMarca('t').slice(1), de, cuadro });
const elPanel = async (m: Mundo) => { olvidarPanel(); return await (await panel(new Request('https://x.example/panel', { headers: { origin: ORIGEN, authorization: 'Bearer yo' } }), ENV, { zona: m.zona, quien, traer: supabase([]).traer, ahora: () => m.ahora })).json() as { denuncias: Record<string, unknown>[] }; };
/** Otras dos personas avisan de lo mismo. */
const otrosDos = async (m: Mundo, de: string) => { for (const q of ['dina', 'eloy']) await denuncia(await m.entra(q), de); };
/** Lo que se le enseña a quien llega de nuevas. */
async function veAlEntrar(m: Mundo, quien = 'nuevo') {
 const c = await m.entra(quien), x = c.dicho.findLast(y => y.t === 'cuadro') as Extract<DelServidor, { t: 'cuadro' }>;
 c.cerrar(); m.conexiones = m.conexiones.filter(y => y !== c); m.barrio.alCerrar(c);
 return [...x.completo?.posters ?? [], ...x.completo?.pegatinas ?? [], ...x.completo?.trazos ?? [], ...x.novedades.flatMap(y => ('marca' in y ? [y.marca] : []))].map(y => y.id);
}

test('lo que denuncian tres personas deja de verse para todos, también al entrar y tras dormirse, y sale en el panel con quienes avisaron', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), cris = await m.entra('cris'), dina = await m.entra('dina'), beto = await m.entra('beto'), pieza = idMarca('g'), mala = await marca(ana, trazo(pieza)), buena = await marca(ana, trazo(idMarca('g')));
 for (const c of [cris, dina, cris]) {
  const x = await denuncia(c, pieza) as Extract<DelServidor, { t: 'hecho' }>;
  assert.deepEqual([x.t, x.novedad], ['hecho', null], 'con dos, aunque una insista, se sigue viendo');
 }
 assert.deepEqual(await veAlEntrar(m), [mala.id, buena.id]);
 m.despertar();
 const r = await denuncia(beto, pieza) as Extract<DelServidor, { t: 'hecho' }>;
 assert.equal(r.t, 'hecho');
 assert.deepEqual((r.novedad as { quita: string[] }).quita, [mala.id]);
 assert.deepEqual((ana.dicho.at(-1) as Extract<DelServidor, { t: 'novedad' }>).novedad, r.novedad, 'su autor tampoco la ve');
 assert.deepEqual(await veAlEntrar(m), [buena.id]);
 m.despertar();
 assert.deepEqual(await veAlEntrar(m), [buena.id]);
 const [d, ...mas] = (await elPanel(m)).denuncias;
 assert.equal(mas.length, 0);
 assert.deepEqual([d.de, d.autor, (d.quienes as { autor: string }[]).map(q => q.autor), d.oculta, d.tipo, d.trazos, d.calle], [pieza, corto(ana), [cris, dina, beto].map(corto), true, 'trazo', 1, 'Calle de la Palma']);
 const clave = `${corto(ana)}:${A}:${pieza}`;
 assert.equal((await (await ver(m, [clave])).json() as { dibujos: Record<string, Trazos> }).dibujos[clave].length, 1, 'quien modera sí la ve');
 assert.equal((await ana.manda({ t: 'marca', marca: trazo(pieza) }) as { motivo?: string }).motivo, 'oculta', 'no se sigue pintando a escondidas');
});

test('restaurar la devuelve como estaba, en su orden, y ya no se puede denunciar', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), beto = await m.entra('beto'), pieza = idMarca('g'), a = await marca(ana, trazo(pieza)), b = await marca(ana, trazo(idMarca('g')));
 await otrosDos(m, pieza);
 await denuncia(beto, pieza);
 assert.equal((await accion(m, { accion: 'restaurar', autor: corto(ana), de: pieza, cuadro: A })).status, 200);
 const x = beto.dicho.at(-1) as Extract<DelServidor, { t: 'cuadro' }>;
 assert.deepEqual([x.t, x.completo?.trazos.map(t => t.id)], ['cuadro', [a.id, b.id]]);
 assert.deepEqual(await veAlEntrar(m), [a.id, b.id]);
 m.despertar();
 assert.deepEqual(await veAlEntrar(m), [a.id, b.id]);
 assert.deepEqual((await elPanel(m)).denuncias, []);
 assert.equal((await denuncia(beto, pieza) as { motivo?: string }).motivo, 'revisada');
 assert.equal((await accion(m, { accion: 'restaurar', autor: corto(ana), de: pieza, cuadro: A })).status, 404);
});

test('quitar lo denunciado la borra de verdad y cierra la denuncia, aunque su autor la borrara antes', async () => {
 for (const antes of [false, true]) {
  const m = new Mundo(), ana = await m.entra('ana'), beto = await m.entra('beto'), f = await firma(ana), p = await marca(ana, pegatina(f));
  await otrosDos(m, p.id);
  await denuncia(beto, p.id);
  if (antes) assert.equal((await ana.manda({ t: 'quitar', id: 'q1', de: p.id, cuadro: A }))?.t, 'hecho');
  assert.equal((await accion(m, { accion: 'quitar', autor: corto(ana), de: p.id, cuadro: A })).status, 200);
  assert.deepEqual((await elPanel(m)).denuncias, []);
  m.despertar();
  assert.deepEqual(await veAlEntrar(m), []);
  assert.deepEqual((await pintadas(m, ana)).pintadas, []);
 }
});

test('en el panel va primero lo oculto, después lo que denuncian más y después lo que más espera; un aviso también se puede dejar', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), otros = [await m.entra('beto'), await m.entra('cris'), await m.entra('dina')], [vieja, una, dos, tres] = Array.from({ length: 4 }, () => idMarca('g'));
 for (const g of [vieja, una, dos, tres]) await marca(ana, trazo(g));
 for (const [g, n] of [[vieja, 1], [una, 1], [dos, 2], [tres, 3]] as const) for (const c of otros.slice(0, n)) { m.ahora += 1000; await denuncia(c, g); }
 assert.deepEqual((await elPanel(m)).denuncias.map(d => [d.de, d.oculta]), [[tres, true], [dos, false], [vieja, false], [una, false]]);
 const antes = otros[0].dicho.length;
 assert.equal((await accion(m, { accion: 'restaurar', autor: corto(ana), de: dos, cuadro: A })).status, 200);
 assert.equal(otros[0].dicho.length, antes, 'se seguía viendo: no hay nada que repartir');
 assert.equal((await denuncia(otros[2], dos) as { motivo?: string }).motivo, 'revisada');
 assert.deepEqual((await elPanel(m)).denuncias.map(d => d.de), [tres, vieja, una]);
});

test('denunciar: lo propio no, dos veces es una, y cinco al día', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), beto = await m.entra('beto'), cris = await m.entra('cris'), piezas = Array.from({ length: 7 }, () => idMarca('g'));
 for (const g of piezas) await marca(ana, trazo(g));
 assert.equal((await denuncia(ana, piezas[0]) as { motivo?: string }).motivo, 'propia');
 for (const g of piezas.slice(0, 5)) assert.equal((await denuncia(beto, g))?.t, 'hecho');
 assert.equal((await denuncia(beto, piezas[0]))?.t, 'hecho');
 assert.equal((await denuncia(cris, piezas[0]))?.t, 'hecho');
 assert.equal((await elPanel(m)).denuncias.length, 5);
 assert.equal((await denuncia(beto, piezas[5]))?.t, 'cupo');
 assert.equal((await denuncia(beto, idMarca('g')))?.t, 'hecho', 'lo que ya no está no gasta');
 m.ahora += 24 * HORA;
 assert.equal((await denuncia(beto, piezas[5]))?.t, 'hecho');
});

test('borrar todo lo de una cuenta: de todos los cuadros, guardado o no, y solo lo suyo; antes se sabe cuánto es', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), beto = await m.entra('beto'), f = await firma(ana), g = idMarca('g');
 await marca(ana, poster(f)); await marca(ana, pegatina(f)); await marca(ana, trazo(g)); await marca(ana, trazo(g));
 m.despertar(); // lo de antes, ya guardado
 await marca(ana, trazo(idMarca('g')));
 const queda = await marca(beto, trazo(idMarca('g')));
 assert.deepEqual(await (await pide(m, 'yo', { q: '?cuantas=' + corto(ana) })).json(), { cuantas: 4 });
 assert.equal((await pide(m, 'otro', { q: '?cuantas=' + corto(ana) })).status, 403);
 assert.deepEqual(await (await accion(m, { accion: 'borrar', autor: corto(ana) })).json(), { hecho: true, borradas: 4 });
 assert.equal((beto.dicho.at(-1) as Extract<DelServidor, { t: 'novedad' }>).t, 'novedad');
 assert.equal(ana.cerrada, false, 'borrar no echa');
 assert.deepEqual(await veAlEntrar(m), [queda.id]);
 m.despertar();
 assert.deepEqual(await veAlEntrar(m), [queda.id]);
 const x = await pintadas(m, ana);
 assert.deepEqual([x.pintadas, x.historial.map(h => h.que)], [[], ['borrar todo lo suyo']]);
});

test('borrar una cuenta: sale, se borra lo pintado y después la cuenta; la propia no, y si Supabase falla se puede repetir', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), beto = await m.entra('beto'), suya = await marca(beto, trazo(idMarca('g'))), autor = ana.ficha.autor!;
 await marca(ana, trazo(idMarca('g')));
 const borra = (firma: string, s = supabase(), token = 'yo') => pide(m, token, { method: 'POST', cuerpo: { accion: 'cuenta', autor: firma }, s });
 const s = supabase();
 assert.equal((await borra(autor, s, 'otro')).status, 403);
 assert.equal((await borra(corto(ana), s)).status, 400, 'hace falta la firma entera');
 assert.equal((await borra(await hash('u:' + ENV.MODERACION_DUENO), s)).status, 400, 'la propia no');
 assert.deepEqual([s.pedidas.length, ana.cerrada], [0, false]);
 assert.equal((await borra(autor, supabase(null))).status, 503);
 assert.equal(ana.cerrada, true);
 assert.deepEqual(await veAlEntrar(m), [suya.id]);
 assert.equal((await borra(autor, s)).status, 200);
 assert.deepEqual(s.pedidas.map(p => [new URL(p.url).pathname, p.method, p.headers?.authorization, p.body]), [['/rest/v1/rpc/cuenta_borrar', 'POST', 'Bearer yo', JSON.stringify({ firma: autor })]]);
});

test('vetar borrándolo todo, y sin pedirlo no se borra nada', async () => {
 const m = new Mundo(), ana = await m.entra('ana'), beto = await m.entra('beto'), suya = await marca(beto, trazo(idMarca('g')));
 await marca(ana, trazo(idMarca('g')));
 assert.deepEqual(await (await accion(m, { accion: 'vetar', autor: corto(ana), horas: 1, borrar: true })).json(), { hecho: true, borradas: 1 });
 assert.equal(ana.cerrada, true);
 assert.deepEqual(await veAlEntrar(m), [suya.id]);
 assert.deepEqual(await (await accion(m, { accion: 'vetar', autor: corto(beto), horas: 1 })).json(), { hecho: true });
 assert.deepEqual(await veAlEntrar(m), [suya.id]);
 assert.equal((await accion(m, { accion: 'vetar', autor: corto(beto), horas: 1, borrar: 'si' })).status, 400);
});
