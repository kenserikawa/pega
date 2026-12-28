import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Calle, Punto } from '../../datos/lib/tipos.ts';
import { alBorde, calleEn, enElMapa } from '../calle/minimapa.ts';

const calle = (nombre: string, eje: Punto[]): Calle => ({ id: nombre, nombre, eje, ancho: 6, sentido: 'doble', peatonal: false });
const CALLES = [calle('Pez', [[-100, 0], [100, 0]]), calle('Luna', [[0, -100], [0, 100]]), calle('', [[50, -100], [50, 100]])];
const casi = (a: Punto, b: Punto) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9, `${a} no es ${b}`);

test('minimapa: dice la calle más cercana que tenga nombre, y ninguna si están lejos', () => {
 assert.equal(calleEn(CALLES, [-40, 3]), 'Pez');
 assert.equal(calleEn(CALLES, [2, 60]), 'Luna');
 assert.equal(calleEn(CALLES, [50, 20]), 'Pez');
 assert.equal(calleEn(CALLES, [90, 90]), null);
});
test('minimapa: en un cruce el nombre no cambia por poco', () => {
 assert.equal(calleEn(CALLES, [2, 4], 'Pez'), 'Pez');
 assert.equal(calleEn(CALLES, [2, 4]), 'Luna');
 assert.equal(calleEn(CALLES, [1, 9], 'Pez'), 'Luna');
 assert.equal(calleEn(CALLES, [90, 90], 'Pez'), null);
});
test('minimapa: lo que se tiene delante queda arriba, y la derecha a la derecha', () => {
 const norte = Math.PI, este = Math.PI / 2, p: Punto = [10, 20];
 casi(enElMapa(p, norte, [10, 15]), [0, -5]);  // mirando al norte, el norte arriba
 casi(enElMapa(p, norte, [15, 20]), [5, 0]);   // y el este a la derecha
 casi(enElMapa(p, este, [15, 20]), [0, -5]);
 casi(enElMapa(p, este, [10, 25]), [5, 0]);    // mirando al este, el sur a la derecha
});
test('minimapa: lo de fuera se queda en el borde, en su dirección', () => {
 casi(alBorde([30, 40], 10), [6, 8]);
 casi(alBorde([3, 4], 10), [3, 4]);
});
