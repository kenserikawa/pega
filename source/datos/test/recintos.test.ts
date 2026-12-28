import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularRecintos, cruzan, recintoDe, type Valla } from '../lib/recintos.ts';
import { distanciaASegmento } from '../lib/plano.ts';
import type { Punto } from '../lib/tipos.ts';
import { RECINTOS, VALLAS } from '../../src/calle/recintosMalasana.ts';

/** Un campo de 60 × 60 m con un muro en U (abierto hacia z = 40) alrededor de un patio de 20 × 20 m. */
const MUROS: Valla[] = [[[20, 40], [20, 20]], [[20, 20], [40, 20]], [[40, 20], [40, 40]]];
const pisable = (p: Punto) => p[0] > 0 && p[1] > 0 && p[0] < 60 && p[1] < 60 && MUROS.every(([a, b]) => distanciaASegmento(p, a, b) >= 0.4);
const calcular = (...v: Valla[]) => calcularRecintos(v, pisable, [5, 5]);

test('cruzan: dos segmentos que se cortan, y dos que no', () => {
 assert.equal(cruzan([0, 0], [2, 2], [0, 2], [2, 0]), true);
 assert.equal(cruzan([0, 0], [2, 2], [3, 0], [3, 5]), false);
});
test('recintos: un patio con la boca cerrada por una valla es un recinto; si deja un hueco, no', () => {
 const r = calcular([[20, 40], [40, 40]]);
 assert.equal(r.length, 1);
 assert.ok(Math.abs(r[0].m2 - 19.2 * 19.6) < 30, String(r[0].m2));
 assert.equal(recintoDe(r, [30, 30]), 0);
 assert.equal(recintoDe(r, [30, 45]), null);
 assert.equal(recintoDe(r, [10, 30]), null);
 assert.equal(r[0].salidas.length, 1);
 assert.ok(r[0].salidas[0][1] >= 41, String(r[0].salidas[0]));
 assert.deepEqual(calcular([[20, 40], [38, 40]]), []);
});
test('recintos: a 0,4 m de una valla en diagonal se sabe de qué lado se está', () => {
 const v: Valla = [[20, 40], [40, 27]], r = calcular(v), [a, b] = v, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: Punto = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
 assert.equal(r.length, 1);
 for (let t = 0.05; t < 0.95; t += 0.01) for (const lado of [0.41, -0.41]) {
  const p: Punto = [a[0] + (b[0] - a[0]) * t + n[0] * lado, a[1] + (b[1] - a[1]) * t + n[1] * lado];
  assert.equal(recintoDe(r, p), lado < 0 ? 0 : null, `${t} ${lado}`);
 }
});
test('recintos: junto al muro de dentro también se está dentro', () => {
 const r = calcular([[20, 40], [40, 40]]);
 for (let z = 20.41; z < 39.5; z += 0.07) assert.equal(recintoDe(r, [20.41, z]), 0, String(z));
});
test('recintos de Malasaña: 75 vallas y 21 recintos, con salidas fuera de todos', () => {
 assert.equal(VALLAS.length, 75);
 assert.equal(RECINTOS.length, 21);
 assert.notEqual(recintoDe(RECINTOS, [-19, 40]), null);
 assert.equal(recintoDe(RECINTOS, [-63, 85]), null);
 for (const r of RECINTOS) {
  assert.ok(r.salidas.length > 0);
  for (const s of r.salidas) assert.equal(recintoDe(RECINTOS, s), null, String(s));
 }
});
