import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirOjo, loQueSabe } from '../calle/ojo.ts';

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
test('ojo: quien te ha visto lo mantiene abierto mientras duda, y del todo mientras llama, también en la calle', () => {
 const con = (animo: Parameters<typeof loQueSabe>[0][0]['animo'], nota: number) => { const x = loQueSabe([{ animo, nota }]); return abrirOjo({ colado: false, ...x }); };
 assert.deepEqual([con('pasea', 0.4), con('visto', 1), con('llama', 1), con('pasa', 1)], [0.4, 0.9, 1, null]);
});
