// Las crews en el servidor: qué pieza cuenta, cuándo cae, de quién es cada calle, a quién se avisa y cuánto cuesta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { idMarca, type MarcaTrazo } from '../../source/src/comun/marcas.ts';
import { type DelNavegador, type DelServidor, leerDelServidor, VERSION } from '../../source/src/comun/protocolo.ts';
import { indiceDe } from '../../source/src/comun/sitio.ts';
import { tramoDe } from '../../source/src/calle/pared.ts';
import { caja4, edificio } from '../../source/src/test/zonaPrueba.ts';
import { Barrio, type Conexion, type Ficha, type Sql } from '../src/barrio.ts';

const ZONA = indiceDe({ edificios: [edificio('a', caja4(10, 10, 110, 110)), edificio('b', caja4(410, 10, 510, 110)), edificio('c', caja4(810, 10, 910, 110))], pegables: [] });
const A = '0,0', B = '2,0', C = '4,0', HORA = 3_600_000;
/** La casa «c» no tiene calle cerca. */
const calleDe = ([x]: [number, number]) => (x < 300 ? 'Calle A' : x < 700 ? 'Calle B' : null);

class Base implements Sql {
 readonly db = new DatabaseSync(':memory:');
 leidas = 0;
 dichas: string[] = [];
 exec(sql: string, ...valores: (string | number | Uint8Array | null)[]) {
  this.dichas.push(sql);
  const filas = this.db.prepare(sql).all(...valores) as Record<string, unknown>[];
  this.leidas += filas.length;
  return filas;
 }
 filas() { return { leidas: this.leidas, escritas: Number((this.db.prepare('SELECT total_changes() AS t').get() as { t: number }).t) }; }
 transaccion<T>(f: () => T): T {
  this.db.exec('BEGIN');
  try { const r = f(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; }
 }
 /** Las veces que se ha escrito en la tabla de las calles desde la última vez. */
 enCalles() { const n = this.dichas.filter(s => /^(INSERT INTO|DELETE FROM) calles/.test(s)).length; this.dichas = []; return n; }
}
class Mundo {
 ahora = Date.UTC(2026, 11, 30, 10); alarma: (() => void) | null = null; base = new Base(); conexiones: Cliente[] = []; fallos: unknown[] = []; maxCuadro: number | undefined;
 retiradas = new Set<string>();
 barrio = this.abrir();
 abrir(): Barrio {
  return new Barrio(this.base, ZONA, { clave: null, ahora: () => this.ahora, conexiones: () => this.conexiones, azar: () => 1, maxCuadro: this.maxCuadro, calleDe,
   reloj: { poner: f => this.alarma = f, quitar: () => { this.alarma = null; } }, vale: c => !this.retiradas.has(c),
   cuentas: async token => { const [autor, crew] = token.split(':'); return { si: true, autor, apodo: '', aspecto: '', crew }; } });
 }
 /** Con el temporizador puesto no se puede dormir: antes guarda. */
 despertar() { const f = this.alarma; this.alarma = null; f?.(); this.barrio = this.abrir(); }
 async entra(quien: string, ...cuadros: string[]) {
  const c = new Cliente(this);
  this.conexiones.push(c);
  await c.manda({ t: 'hola', version: VERSION, secreto: 'x'.repeat(22), clave: '', token: quien });
  if (cuadros.length) await c.manda({ t: 'ver', cuadros: Object.fromEntries(cuadros.map(k => [k, 0])) });
  return c;
 }
}
class Cliente implements Conexion {
 ficha: Ficha = { autor: null, cuadros: [], ip: '', presente: null };
 dicho: DelServidor[] = [];
 private mundo: Mundo;
 constructor(mundo: Mundo) { this.mundo = mundo; }
 guardarFicha() {}
 cerrada = false;
 cerrar() { this.cerrada = true; }
 enviar(m: DelServidor) {
  const texto = JSON.stringify(m);
  try { assert.deepEqual(leerDelServidor(texto), JSON.parse(texto)); } catch (e) { this.mundo.fallos.push(e); }
  this.dicho.push(JSON.parse(texto));
 }
 async manda(m: DelNavegador) {
  this.mundo.ahora += 200;
  const antes = this.dicho.length;
  await this.mundo.barrio.recibir(this, JSON.stringify(m));
  if (this.mundo.fallos.length) throw this.mundo.fallos[0];
  return this.dicho.slice(antes);
 }
 async marca(marca: MarcaTrazo) { const r = (await this.manda({ t: 'marca', marca })).find(m => m.t !== 'guardado'); return r as Extract<DelServidor, { t: 'hecho' }>; }
 quita(de: string, cuadro = A) { return this.manda({ t: 'quitar', id: 'q' + de, de, cuadro }); }
 /** Los avisos de calles desde la última vez. */
 avisos() { const l = this.dicho.filter(m => m.t === 'calles'); this.dicho = []; return l.map(({ todas, duenas, crew }) => (todas ? { todas, crew, duenas } : duenas)); }
}

const trazo = (pieza: string, y: number, mas: Partial<MarcaTrazo> = {}): MarcaTrazo =>
 ({ tipo: 'trazo', id: idMarca('t'), pieza, edificio: 'a', tramo: 0, s: 5, y: 1.45, ancho: 2, alto: 1.5, color: '#16151c', grosor: 110, puntos: [-900, y, 900, y], ...mas });
const ALTURAS = [500, 170, -170, -500];
/** Cuatro rayas de 1,8 m y la firma. */
async function pieza(c: Cliente, crew: string, mas: Partial<MarcaTrazo> = {}, { rayas = ALTURAS, piezas = [] as string[] } = {}) {
 const g = mas.pieza ?? idMarca('g');
 for (const y of rayas) await c.marca(trazo(g, y, mas));
 const firma = trazo(g, 0, { puntos: [700, -700, 900, -700], grosor: 20, ...mas, fin: { crew, piezas: [g, ...piezas] } });
 return { g, firma, r: await c.marca(firma) };
}
const enB = { edificio: 'b' }, cuenta = (r: { calle?: { cuantas: object } }) => r.calle?.cuantas;

test('terminar una pieza gana la calle: se contesta cómo queda y se avisa a todos, estén donde estén', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), berta = await m.entra('berta:guns', B);
 assert.deepEqual([ana.avisos(), berta.avisos()], [[{ todas: true, crew: 'zero', duenas: {} }], [{ todas: true, crew: 'guns', duenas: {} }]]);
 const { r, firma } = await pieza(ana, 'zero');
 assert.deepEqual(r.calle, { nombre: 'Calle A', duena: 'zero', cuantas: { zero: 1 } });
 assert.deepEqual((r.novedad as { marca: MarcaTrazo }).marca.fin, firma.fin, 'los que miran saben de quién es');
 assert.deepEqual([ana.avisos(), berta.avisos()], [[{ 'Calle A': 'zero' }], [{ 'Calle A': 'zero' }]]);
 assert.deepEqual((await m.entra('carla:hood')).avisos(), [{ todas: true, crew: 'hood', duenas: { 'Calle A': 'zero' } }]);
});

test('solo se avisa si cambia la dueña', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), berta = await m.entra('berta:guns', A);
 await pieza(ana, 'zero');
 ana.avisos();
 assert.deepEqual(cuenta((await pieza(ana, 'zero', { s: 20 })).r), { zero: 2 });
 assert.deepEqual(cuenta((await pieza(berta, 'guns', { s: 30 })).r), { zero: 2, guns: 1 });
 assert.deepEqual((await pieza(berta, 'guns', { s: 40 })).r.calle, { nombre: 'Calle A', duena: 'zero', cuantas: { zero: 2, guns: 2 } });
 assert.deepEqual(ana.avisos(), []);
 await pieza(berta, 'guns', { s: 50 });
 assert.deepEqual(ana.avisos(), [{ 'Calle A': 'guns' }]);
});

test('en el metro se pinta, pero no cuenta para la calle que tiene encima', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), berta = await m.entra('berta:guns', A);
 ana.avisos(); berta.avisos();
 const anden = [...ZONA.edificios.keys()].find(id => id.startsWith('metro:noviciado:anden-oeste:') && tramoDe(ZONA.edificios, id, 0)!.largo > 40)!;
 const { r } = await pieza(ana, 'zero', { edificio: anden, s: 20 });
 assert.equal(r.t, 'hecho');
 assert.equal(r.calle, undefined);
 assert.equal(berta.dicho.filter(x => x.t === 'novedad').length, 5, 'los demás lo ven');
 assert.deepEqual(ana.avisos(), []);
});

test('una firma repetida cuenta una vez, y lo que ya contó no vuelve a contar con otra', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), { g, firma } = await pieza(ana, 'zero');
 assert.equal((await ana.marca(firma)).calle, undefined);
 const otra = await ana.marca(trazo(g, 0, { fin: { crew: 'zero', piezas: [g] } }));
 assert.equal(otra.t, 'hecho'); assert.equal(otra.calle, undefined);
 assert.ok(!('fin' in (otra.novedad as { marca: object }).marca), 'se queda en un trazo normal');
 assert.deepEqual(cuenta((await pieza(ana, 'zero', { s: 20 })).r), { zero: 2 });
});

test('no cuenta: otra crew, sin pintura, corta, de otro, de otra pared o lejos de una calle', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), berta = await m.entra('berta:guns', A), g = idMarca('g');
 assert.equal((await pieza(ana, 'guns')).r.calle, undefined);
 assert.equal((await pieza(ana, 'zero', { s: 20 }, { rayas: [] })).r.calle, undefined);
 assert.equal((await pieza(ana, 'zero', { s: 30 }, { rayas: [500, 170] })).r.calle, undefined, '3,6 m');
 for (const y of ALTURAS) await berta.marca(trazo(g, y, { s: 40 }));
 assert.equal((await ana.marca(trazo(g, 0, { s: 40, fin: { crew: 'zero', piezas: [g] } }))).calle, undefined, 'lo ha pintado otra persona');
 assert.equal((await pieza(ana, 'zero', { s: 60 }, { piezas: [g] })).r.calle, undefined, 'una de las piezas no es suya');
 const h = idMarca('g');
 for (const y of ALTURAS) await ana.marca(trazo(h, y, { tramo: 1, s: 5 }));
 assert.equal((await pieza(ana, 'zero', { s: 70 }, { piezas: [h] })).r.calle, undefined, 'en otra pared');
 assert.equal((await pieza(ana, 'zero', { edificio: 'c' })).r.calle, undefined);
 assert.deepEqual(ana.avisos().slice(1), []);
});

test('una pieza con capas cuenta entera, y una sola vez', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), g = idMarca('g');
 for (const y of [500, 170]) await ana.marca(trazo(g, y));
 const { r } = await pieza(ana, 'zero', {}, { rayas: [-170, -500], piezas: [g] });
 assert.deepEqual(cuenta(r), { zero: 1 });
});

test('a partir de 60 en una hora no cuentan más; a la siguiente, sí', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A);
 let cuentan = 0;
 // con dos rayas largas, para no agotar antes los trazos de la hora
 const larga = [300, -300], mas = { puntos: [-900, 0, 900, 0, -900, 100, 900, 100] };
 for (let i = 0; i < 62; i++) {
  const g = idMarca('g'), s = 5 + (i % 40) * 2, tramo = i < 40 ? 0 : 1;
  for (const y of larga) await ana.marca(trazo(g, 0, { s, tramo, puntos: mas.puntos.map((v, k) => (k % 2 ? v + y : v)) }));
  if ((await ana.marca(trazo(g, 0, { s, tramo, fin: { crew: 'zero', piezas: [g] } }))).calle) cuentan++;
 }
 assert.equal(cuentan, 60);
 m.ahora += HORA;
 assert.ok((await pieza(ana, 'zero', { tramo: 2 })).r.calle);
});

test('terminar encima tumba la de abajo, también si es de la misma crew: repetir no suma', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), berta = await m.entra('berta:guns', A);
 await pieza(ana, 'zero');
 assert.deepEqual(cuenta((await pieza(ana, 'zero', { s: 5.5 })).r), { zero: 1 });
 // rayas entre las rayas: la de abajo se ve casi entera, y cae igual
 assert.deepEqual((await pieza(berta, 'guns', { s: 5.2 }, { rayas: [600, 335, 0, -335] })).r.calle, { nombre: 'Calle A', duena: 'guns', cuantas: { guns: 1 } });
});

test('a mano alzada se tumba al tapar más de la mitad, y la pared no es de nadie; ni con menos, ni retocando la propia', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), berta = await m.entra('berta:guns', A), { g } = await pieza(ana, 'zero');
 ana.avisos(); m.base.enCalles();
 for (const y of ALTURAS) await ana.marca(trazo(g, y));
 await berta.marca(trazo(g, 500));
 assert.deepEqual([ana.avisos(), m.base.enCalles()], [[], 0]);
 await berta.marca(trazo(g, 170)); await berta.marca(trazo(idMarca('g'), -170));
 assert.deepEqual([ana.avisos(), m.base.enCalles()], [[{ 'Calle A': '' }], 1]);
});

test('borrar la propia la quita, y lo que cayó no se levanta al borrar lo de encima', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), berta = await m.entra('berta:guns', A);
 await pieza(ana, 'zero');
 const { g } = await pieza(berta, 'guns');
 ana.avisos();
 await berta.quita(g);
 assert.deepEqual(ana.avisos(), [{ 'Calle A': '' }]);
});

test('en un cuadro lleno, lo que se va también cae', async () => {
 const m = new Mundo();
 m.maxCuadro = 6000; m.despertar();
 const ana = await m.entra('ana:zero', A), berta = await m.entra('berta:guns', A);
 await pieza(ana, 'zero');
 ana.avisos();
 for (let i = 0; i < 30; i++) await berta.marca(trazo(idMarca('g'), 0, { s: 50 }));
 assert.deepEqual(ana.avisos(), [{ 'Calle A': '' }]);
});

test('dormir y despertar no cambia nada, tampoco en un empate', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), berta = await m.entra('berta:guns', A);
 await pieza(ana, 'zero'); await pieza(berta, 'guns', { s: 20 }); await pieza(berta, 'guns', enB);
 m.despertar(); m.conexiones = [];
 assert.deepEqual((await m.entra('carla:hood')).avisos(), [{ todas: true, crew: 'hood', duenas: { 'Calle A': 'zero', 'Calle B': 'guns' } }]);
});

test('una crew retirada deja libres sus calles, y ni entra ni firma', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A);
 await pieza(ana, 'zero'); await pieza(await m.entra('berta:guns', A), 'guns', { s: 20 });
 m.retiradas.add('zero'); m.despertar();
 assert.deepEqual((await m.entra('carla:hood')).avisos(), [{ todas: true, crew: 'hood', duenas: { 'Calle A': 'guns' } }]);
 assert.equal((await pieza(ana, 'zero', { s: 40 })).r.calle, undefined);
});

test('lo que cuesta: pintar no toca las calles, terminar escribe una fila y entrar no lee ninguna si ya está despierto', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A);
 m.base.enCalles();
 const g = idMarca('g');
 for (const y of ALTURAS) await ana.marca(trazo(g, y));
 assert.equal(m.base.enCalles(), 0);
 await ana.marca(trazo(g, 0, { fin: { crew: 'zero', piezas: [g] } }));
 assert.equal(m.base.enCalles(), 1);
 await m.entra('berta:guns');
 assert.ok(!m.base.dichas.some(s => /FROM calles/.test(s)));
});

for (const guardados of [true, false]) test(`si falla al escribir, la calle se queda como estaba, con los trazos ${guardados ? 'ya guardados' : 'aún sin guardar'}`, async t => {
 t.mock.method(console, 'error', () => {});
 const m = new Mundo(), g = idMarca('g'), exec = m.base.exec.bind(m.base), rayas = ALTURAS.map(y => trazo(g, y));
 let ana = await m.entra('ana:zero', A);
 for (const r of rayas) await ana.marca(r);
 if (guardados) m.despertar();
 ana.avisos();
 m.base.exec = (s, ...v) => { if (/INTO calles/.test(s)) throw new Error('fallo de prueba'); return exec(s, ...v); };
 const firma = trazo(g, 0, { fin: { crew: 'zero', piezas: [g] } });
 assert.equal((await ana.marca(firma)).t, 'cupo');
 m.base.exec = exec;
 if (!guardados) {
  // con algo sin guardar se corta a todos: al volver, cada cual lo reenvía antes que su firma
  assert.ok(ana.cerrada);
  m.conexiones = [];
  ana = await m.entra('ana:zero', A);
  for (const r of rayas) await ana.marca(r);
  ana.avisos();
 }
 assert.deepEqual(cuenta(await ana.marca(firma)), { zero: 1 });
 assert.deepEqual(ana.avisos(), [{ 'Calle A': 'zero' }]);
});

// ——— trampas y firmas a destiempo ———

test('la firma va en el sitio de sus piezas y con las medidas de un boceto: si no, no cuenta', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), g = idMarca('g'), f = idMarca('g');
 for (const y of ALTURAS) await ana.marca(trazo(g, y));
 await ana.marca(trazo(f, 0, { s: 20, puntos: [0, 0, 10, 0] }));
 assert.equal(cuenta(await ana.marca(trazo(f, 0, { s: 20, puntos: [700, -700, 900, -700], fin: { crew: 'zero', piezas: [f, g] } }))), undefined);
 const h = idMarca('g'), mini = { s: 40, ancho: 0.5, alto: 0.5 };
 for (const y of [-200, -120, -40, 40, 120, 200]) await ana.marca(trazo(h, 0, { ...mini, puntos: [-240, y, 240, y, -240, y] }));
 assert.equal(cuenta(await ana.marca(trazo(h, 0, { ...mini, puntos: [0, 0, 10, 0], fin: { crew: 'zero', piezas: [h] } }))), undefined);
});
test('firmar lo de otra persona no le cierra su pieza', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), berta = await m.entra('berta:guns', A), g = idMarca('g');
 for (const y of ALTURAS) await ana.marca(trazo(g, y));
 for (const y of [335, 0, -335]) await berta.marca(trazo(g, y));
 await berta.marca(trazo(g, 0, { puntos: [700, -700, 900, -700], grosor: 20, fin: { crew: 'guns', piezas: [g] } }));
 await ana.marca(trazo(g, 0));
 assert.ok(cuenta(await ana.marca(trazo(g, 0, { puntos: [700, -700, 900, -700], grosor: 20, fin: { crew: 'zero', piezas: [g] } }))));
});
test('una firma que llega tarde no tumba lo que se terminó encima, ni levanta lo ya tapado', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), berta = await m.entra('berta:guns', A), firma = (g: string, mas = {}) => trazo(g, 0, { puntos: [700, -700, 900, -700], grosor: 20, fin: { crew: 'zero', piezas: [g] }, ...mas });
 const g = idMarca('g'); for (const y of ALTURAS) await ana.marca(trazo(g, y));
 await pieza(berta, 'guns', {}, { rayas: [600, 400, 60, -400] });
 assert.equal(cuenta(await ana.marca(firma(g))), undefined);
 assert.deepEqual((await m.entra('carla:hood')).avisos().at(-1), { todas: true, crew: 'hood', duenas: { 'Calle A': 'guns' } });
 const h = idMarca('g'), lejos = { s: 30 }; for (const y of ALTURAS) await ana.marca(trazo(h, y, lejos));
 const tapa = idMarca('g'); for (const y of [500, 170, -170]) await berta.marca(trazo(tapa, y, lejos));
 assert.equal(cuenta(await ana.marca(firma(h, lejos))), undefined, 'tapada a mano alzada antes de firmar');
});
test('un póster no lee las calles, ni recién despierto', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), { g } = await pieza(ana, 'zero');
 m.despertar(); m.base.dichas = [];
 await ana.quita(idMarca('p')); assert.ok(!m.base.dichas.some(s => /FROM calles/.test(s)));
 await ana.quita(g); assert.ok(m.base.dichas.some(s => /FROM calles/.test(s)));
});

test('una pieza en alto cuenta como cualquier otra: una vez, y sin tumbar la de abajo', async () => {
 const m = new Mundo(), ana = await m.entra('ana:zero', A), berta = await m.entra('berta:guns', A);
 assert.deepEqual(cuenta((await pieza(ana, 'zero', { y: 1.25 })).r), { zero: 1 });
 assert.deepEqual(cuenta((await pieza(berta, 'guns', { y: 7.65 })).r), { zero: 1, guns: 1 });
 // Encima de la de arriba solo cae la de arriba.
 assert.deepEqual(cuenta((await pieza(ana, 'zero', { y: 7.65 })).r), { zero: 2 });
 // Por encima del tejado (9,6 m) no hay pared.
 assert.deepEqual(await ana.marca(trazo(idMarca('g'), 0, { y: 10.85 })).then((r: DelServidor) => [r.t, r.t === 'no' && r.motivo]), ['no', 'sitio']);
});
