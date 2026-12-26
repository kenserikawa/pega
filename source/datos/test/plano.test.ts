import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../lib/tipos.ts';
import { recortarPolilinea } from '../lib/plano.ts';

const CAJA: [Punto, Punto] = [[-50, -50], [50, 50]];

test('recortarPolilinea corta una línea que atraviesa la caja por sus bordes', () =>
 assert.deepEqual(recortarPolilinea([[-100, 0], [100, 0]], CAJA), [[[-50, 0], [50, 0]]]));
test('recortarPolilinea: una U que sale y vuelve a entrar da dos trozos', () =>
 assert.deepEqual(recortarPolilinea([[-40, 0], [-40, 80], [40, 80], [40, 0]], CAJA), [[[-40, 0], [-40, 50]], [[40, 50], [40, 0]]]));
test('recortarPolilinea: una línea entera fuera no da nada', () =>
 assert.deepEqual(recortarPolilinea([[60, 60], [90, 70]], CAJA), []));
test('recortarPolilinea: una línea entera dentro queda igual', () =>
 assert.deepEqual(recortarPolilinea([[0, 0], [10, 5], [20, 0]], CAJA), [[[0, 0], [10, 5], [20, 0]]]));
