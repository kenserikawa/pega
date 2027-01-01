import { test } from 'node:test';
import assert from 'node:assert/strict';
// @ts-ignore la página va en JavaScript
import { masDias, redondo, tiempo } from '../panel/graficas.js';

test('el eje de una gráfica llega al máximo sin pasarse del doble, y su mitad es entera', () => {
 for (let n = 1; n < 3000; n++) {
  const tope = redondo(n);
  assert.ok(tope >= n && tope % 2 === 0 && tope <= Math.max(2, n * 2), `${n} → ${tope}`);
 }
 assert.equal(redondo(0), 2);
});

test('el tiempo se dice en minutos, en horas y minutos, o en horas', () => {
 assert.deepEqual([0, 59, 60, 90, 119.6, 240, 4080].map(tiempo), ['0 min', '59 min', '1 h', '1 h 30 min', '2 h', '4 h', '68 h']);
});

test('los días se cuentan por el calendario, también con el cambio de hora', () => {
 assert.equal(masDias('2026-03-28', 2), '2026-03-30');
 assert.equal(masDias('2027-01-01', -1), '2026-12-31');
});
