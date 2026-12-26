import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoLuces, proximoCambio } from '../calle/luces.ts';

test('estadoLuces: verde, ámbar y rojo para los coches', () => {
 assert.deepEqual(estadoLuces(0), { coches: 'verde', peatones: 'rojo' });
 assert.deepEqual(estadoLuces(19), { coches: 'ambar', peatones: 'rojo' });
 assert.deepEqual(estadoLuces(25), { coches: 'rojo', peatones: 'verde' });
});
test('estadoLuces: ciclo de 40 s', () => assert.deepEqual(estadoLuces(41), estadoLuces(1)));
test('proximoCambio: del verde al ámbar', () => assert.equal(proximoCambio(10), 8));
test('nunca verde a la vez para coches y peatones', () => {
 for (let s = 0; s <= 40; s += 0.5) { const e = estadoLuces(s); assert.ok(!(e.coches === 'verde' && e.peatones === 'verde'), `s=${s}`); }
});
