// La policía de un jugador, tal como viaja dentro de su recorrido.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escribirPolicia, HACE, leerPolicia, type Hace, type Pista, type Policia, type Vehiculo } from '../comun/policia.ts';
import { leerDelNavegador, leerDelServidor } from '../comun/protocolo.ts';
import { escribirRuta, MAX_MUESTRAS } from '../comun/recorrido.ts';

const viaja = (x: unknown) => JSON.parse(JSON.stringify(x));
const en = <N extends string>(t: number, x: number, gesto: N) => ({ t, x, y: 1.5, z: -20.25, rumbo: 1.5, gesto });
const poli = (id: number, ...hace: Hace[]): Pista<Hace> => ({ id, muestras: hace.map((h, i) => en(1000 + i * 100, i, h)) });
const coche: Vehiculo = { id: 0, clase: 'coche', muestras: [en(1000, 5, 'sin')] };
const PERSIGUEN: Policia = { fase: 'persecucion', secreta: false, polis: [poli(7, 'corre', 'porra'), poli(2 ** 32 - 1, 'aturdido')], vehiculos: [coche] };
const moto = (id: number): Vehiculo => ({ id, clase: 'moto', muestras: [en(1000, id, 'con'), en(1100, id + 1, 'con')] });

test('ida y vuelta: a pie, en motos, el secreta y cuando ya no queda nadie', () => {
 const motos: Policia = { fase: 'aviso', secreta: false, polis: [poli(1, 'moto'), poli(2, 'moto')], vehiculos: [moto(0), moto(1)] };
 const secreta: Policia = { fase: 'detenido', secreta: true, polis: [poli(3, 'golpea')], vehiculos: [] };
 const nadie: Policia = { fase: 'vuelta', secreta: false, polis: [], vehiculos: [] };
 for (const p of [PERSIGUEN, motos, secreta, nadie, { ...secreta, polis: [poli(3, ...HACE)] }]) assert.deepEqual(leerPolicia(viaja(escribirPolicia(p))), p);
});

test('lo que no cuadra se rechaza entero', () => {
 const bien = () => viaja(escribirPolicia(PERSIGUEN)), tramo = bien().p[0][1];
 const largo = Array.from({ length: MAX_MUESTRAS + 1 }, (_, i) => [i, 0, 0, 0, 0, 0]).flat();
 assert.ok(leerPolicia(bien()));
 assert.ok(leerPolicia({ ...bien(), p: [[1, largo.slice(6)]] }));
 for (const mal of [
  { p: [[1, tramo], [2, tramo], [3, tramo]] }, { v: [[0, 0, tramo], [1, 0, tramo], [0, 1, tramo]] }, { v: [[0, 1, [0, 0, 0, 0, 0, 0]], [0, 1, [0, 0, 0, 0, 0, 0]]] },
  { f: 4 }, { f: -1 }, { f: '1' }, { s: 2 }, { p: [[1, tramo], [1, tramo]] }, { p: [[-1, tramo]] }, { p: [[1.5, tramo]] }, { p: [[2 ** 32, tramo]] },
  { p: [[1, []]] }, { p: [[1, largo]] }, { p: [[1, [0, 0, 0, 0, 0, 8]]] }, { v: [[2, 0, [0, 0, 0, 0, 0, 0]]] }, { v: [[0, 2, [0, 0, 0, 0, 0, 0]]] }, { v: [[0, 0, [0, 0, 0, 0, 0, 2]]] },
  { p: null }, { v: {} }, { p: [null] },
 ]) assert.equal(leerPolicia({ ...bien(), ...mal }), null, JSON.stringify(mal).slice(0, 80));
 for (const x of [null, undefined, 'hola', [], {}]) assert.equal(leerPolicia(x), null);
});

test('en la ruta, un campo nuevo que no se entiende se quita y el recorrido vale', () => {
 const tramo = escribirRuta([{ t: 0, x: 1, y: 0, z: 2, rumbo: 0, gesto: 'pie' }]), policia = escribirPolicia(PERSIGUEN);
 const casos: [object, object][] = [[{ cada: 0.5, policia }, { cada: 0.5, policia }], [{ cada: 3, policia: { f: 9 } }, {}], [{ cada: 2, policia: null }, { cada: 2 }], [{ cada: '2', policia }, { policia }], [{ cada: 0 }, {}]];
 for (const [mas, queda] of casos) {
  assert.deepEqual(leerDelNavegador(JSON.stringify({ t: 'ruta', tramo, ...mas })), { t: 'ruta', tramo, ...queda });
  assert.deepEqual(leerDelServidor(JSON.stringify({ t: 'ruta', quien: 4, tramo, ...mas })), { t: 'ruta', quien: 4, tramo, ...queda });
 }
});

test('el ritmo de medio segundo y la lata para la policía de otro', () => {
 assert.deepEqual(leerDelServidor('{"t":"ritmo","cada":0.5}'), { t: 'ritmo', cada: 0.5 });
 assert.deepEqual(leerDelNavegador('{"t":"lata","a":5,"poli":4294967295}'), { t: 'lata', a: 5, poli: 4294967295 });
 assert.deepEqual(leerDelServidor('{"t":"lata","de":5,"poli":6}'), { t: 'lata', de: 5, poli: 6 });
 for (const m of ['{"t":"lata","a":"5","poli":6}', '{"t":"lata","a":5}', '{"t":"lata","a":5,"poli":-1}', '{"t":"lata","a":4294967296,"poli":1}']) assert.equal(leerDelNavegador(m), null, m);
 assert.equal(leerDelServidor('{"t":"lata","de":5,"poli":1.5}'), null);
});

test('el mayor mensaje posible cabe', () => {
 const m = <N extends string>(gesto: N) => Array.from({ length: MAX_MUESTRAS }, (_, i) => ({ t: 1e10 + i * 100, x: -9999.99, y: -9999.99, z: -9999.99, rumbo: -3.14, gesto }));
 const policia = escribirPolicia({ fase: 'persecucion', secreta: false, polis: [1, 2].map(k => ({ id: 2 ** 32 - k, muestras: m('moto') })), vehiculos: [0, 1].map(id => ({ id, clase: 'moto', muestras: m('con') })) });
 const texto = JSON.stringify({ t: 'ruta', tramo: escribirRuta(m('pie')), cada: 10, policia });
 assert.ok(texto.length < 65_536, `${texto.length}`);
 assert.ok(leerDelNavegador(texto));
});

test('pedir un policía y contestar', () => {
 assert.deepEqual(leerDelNavegador('{"t":"coger","a":5,"poli":6}'), { t: 'coger', a: 5, poli: 6 });
 assert.deepEqual(leerDelServidor('{"t":"coger","de":5,"poli":6}'), { t: 'coger', de: 5, poli: 6 });
 for (const si of [true, false]) {
  assert.deepEqual(leerDelNavegador(JSON.stringify({ t: 'dado', a: 5, poli: 6, si })), { t: 'dado', a: 5, poli: 6, si });
  assert.deepEqual(leerDelServidor(JSON.stringify({ t: 'dado', de: 5, poli: 6, si })), { t: 'dado', de: 5, poli: 6, si });
 }
 for (const m of ['{"t":"coger","a":-1,"poli":6}', '{"t":"coger","a":5}', '{"t":"dado","a":5,"poli":6}', '{"t":"dado","a":5,"poli":6,"si":1}', '{"t":"dado","a":5,"poli":4294967296,"si":true}']) assert.equal(leerDelNavegador(m), null, m);
 for (const m of ['{"t":"coger","de":"5","poli":6}', '{"t":"dado","de":5,"poli":6,"si":"si"}']) assert.equal(leerDelServidor(m), null, m);
});
