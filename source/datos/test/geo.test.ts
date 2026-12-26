import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../lib/tipos.ts';
import { lonLatAUtm, aLocal, dentro, anillo, simplificar, distanciaASegmento, angulo, mismoAngulo } from '../lib/geo.ts';

test('Sol cae en UTM 30N donde toca', () => { const [e, n] = lonLatAUtm(-3.70379, 40.416775); assert.ok(e > 440000 && e < 440600 && n > 4474000 && n < 4474500); });
test('aLocal: norte es −z y redondea a 1 decimal', () => assert.deepEqual(aLocal([100.04, 210], [90, 200]), [10, -10]));
test('dentro / fuera de un cuadrado', () => { const q: Punto[] = [[0, 0], [10, 0], [10, 10], [0, 10]]; assert.equal(dentro([5, 5], q), true); assert.equal(dentro([11, 5], q), false); });
test('anillo une tramos desordenados e invertidos', () => assert.deepEqual(anillo([[[10, 0], [10, 10]], [[0, 0], [10, 0]], [[0, 10], [10, 10]], [[0, 10], [0, 0]]]), [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]));
test('anillo que no cierra lanza error', () => assert.throws(() => anillo([[[0, 0], [1, 0]], [[5, 5], [6, 6]]]), /no cierra/));
test('simplificar quita puntos alineados', () => assert.deepEqual(simplificar([[0, 0], [1, 0.01], [2, 0], [2, 2]], 0.1), [[0, 0], [2, 0], [2, 2]]));
test('distanciaASegmento', () => assert.equal(distanciaASegmento([5, 3], [0, 0], [10, 0]), 3));
test('angulo: el −π de ceros negativos pasa a π', () => { assert.equal(angulo(-0, -1), Math.PI); assert.ok(mismoAngulo(angulo(-1, -0), -Math.PI / 2)); assert.ok(mismoAngulo(3 * Math.PI / 2, -Math.PI / 2)); });
