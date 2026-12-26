import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANDAR, CORRER, IR_SEGUNDOS, velocidadIr } from '../calle/andar.ts';

test('andar a 4 m/s y correr a 10 m/s', () => { assert.equal(ANDAR, 4); assert.equal(CORRER, 10); });
test('al tocar el suelo se llega en unos 2 s', () => {
 assert.equal(IR_SEGUNDOS, 2);
 assert.equal(velocidadIr(30), 15);
 assert.equal(velocidadIr(300), 150);
});
test('al tocar muy cerca no sale disparado: 4 m/s como mínimo', () => {
 for (const d of [0, 1.5, 8]) assert.equal(velocidadIr(d), 4, String(d));
});
