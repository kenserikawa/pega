import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { aristasEdificios, crearAristas, materialAristas } from '../calle/aristas.ts';
import { CAPA_TRAZOS } from '../calle/trazos.ts';

const edificio = (id: string, planta: Punto[], altura = 10): Edificio => ({ id, planta, plantas: 3, altura });
const caja = (x: number, l = 10): Punto[] => [[x, 0], [x + l, 0], [x + l, l], [x, l], [x, 0]];
/** Los segmentos como texto, con los extremos ordenados: así no importa el sentido. */
const claves = (pos: Float32Array) => Array.from({ length: pos.length / 6 }, (_, i) =>
 [pos.slice(i * 6, i * 6 + 3), pos.slice(i * 6 + 3, i * 6 + 6)].map(p => [...p].join(' ')).sort().join(' | '));

test('una caja tiene sus 12 aristas: base, esquinas y tejado', () => {
 const k = claves(aristasEdificios([edificio('a', caja(0))]));
 assert.equal(k.length, 12);
 assert.equal(new Set(k).size, 12);
 assert.ok(k.includes('0 0 0 | 10 0 0'), 'base');
 assert.ok(k.includes('0 0 0 | 0 10 0'), 'esquina');
 assert.ok(k.includes('0 10 0 | 10 10 0'), 'tejado');
});
test('da igual el sentido de giro de la planta', () => {
 const a = claves(aristasEdificios([edificio('a', caja(0))])), b = claves(aristasEdificios([edificio('a', caja(0).reverse())]));
 assert.deepEqual(a.sort(), b.sort());
});
test('dos edificios pegados de distinta altura: salen los dos tejados sobre la medianera', () => {
 const k = claves(aristasEdificios([edificio('a', caja(0), 10), edificio('b', caja(10), 20)]));
 assert.ok(k.includes('10 10 0 | 10 10 10') && k.includes('10 20 0 | 10 20 10'));
});
test('sin arista vertical donde la pared sigue casi recta', () => {
 const planta: Punto[] = [[0, 0], [5, 0.1], [10, 0], [10, 10], [0, 10], [0, 0]];
 const k = claves(aristasEdificios([edificio('a', planta)]));
 const vertical = Math.fround(0.1);
 assert.ok(!k.includes(`5 0 ${vertical} | 5 10 ${vertical}`));
 assert.equal(k.length, 5 + 5 + 4);
});
test('plantas degeneradas no dan aristas', () => {
 assert.equal(aristasEdificios([edificio('a', [[0, 0], [1, 0], [0, 0]])]).length, 0);
 const repetido = aristasEdificios([edificio('a', [[0, 0], [10, 0], [10, 0], [10, 10], [0, 10], [0, 0]])]);
 assert.equal(repetido.length / 6, 12);
});
test('las aristas no entran en la pasada de normales', () => {
 const l = crearAristas([edificio('a', caja(0))], materialAristas('#1f3fae'));
 assert.ok(!l.layers.isEnabled(0) && l.layers.isEnabled(CAPA_TRAZOS));
 assert.ok(l.geometry.boundingSphere!.radius > 0);
});
