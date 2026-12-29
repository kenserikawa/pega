import test from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import { cifras, kmh } from '../calle/velocimetro.ts';

test('velocímetro: la velocidad de verdad, en km/h y sin decimales', () => {
 assert.equal(kmh([0, 0]), 0);
 assert.equal(kmh([0, -AJUSTES.bici.velocidad]), 28);
 assert.equal(kmh([AJUSTES.bici.esprinta * 0.6, AJUSTES.bici.esprinta * 0.8]), 38);
});

test('velocímetro: dos cifras, sin cero a la izquierda y sin pasar de 99', () => {
 assert.deepEqual(cifras(0), ['', 'abcdef']);
 assert.deepEqual(cifras(8), ['', 'abcdefg']);
 assert.deepEqual(cifras(17), ['bc', 'abc']);
 assert.deepEqual(cifras(140), cifras(99));
});
