import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirOjo } from '../calle/ojo.ts';

test('ojo: no sale paseando, y dentro está cerrado si nadie mira', () => {
 assert.equal(abrirOjo({ colado: false, notas: [0, 0], descubierto: false }), null);
 assert.equal(abrirOjo({ colado: true, notas: [], descubierto: false }), 0);
});
test('ojo: se abre lo que el que más sospecha, y del todo solo si te han descubierto', () => {
 assert.equal(abrirOjo({ colado: true, notas: [0.2, 0.6, 0], descubierto: false }), 0.6);
 assert.equal(abrirOjo({ colado: false, notas: [0.3], descubierto: false }), 0.3);
 assert.equal(abrirOjo({ colado: true, notas: [1], descubierto: false }), 0.9);
 assert.equal(abrirOjo({ colado: false, notas: [0], descubierto: true }), 1);
});
