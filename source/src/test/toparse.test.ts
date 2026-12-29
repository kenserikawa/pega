import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { toparse } from '../calle/toparse.ts';

type Uno = Parameters<typeof toparse>[5][number];
const uno = (p: Punto, mas: Partial<Uno> = {}): Uno => ({ id: 1, p, animo: 'pasea', ...mas });
/** Hacia +z a `v` m/s, en un fotograma de `dt`. */
const paso = (v: number, bici: boolean, gente: Uno[], dt = 1 / 60, desde: Punto = [0, 0]) => toparse(desde, [desde[0], desde[1] + v * dt], [0, v], 0, bici, gente);

test('sin nadie cerca no cambia nada', () => {
 assert.deepEqual(paso(6, false, [uno([3, 3])]), { p: [0, 0.1], v: [0, 6], topadas: [] });
});
test('andando no se atraviesa a nadie: los dos ceden y no pasa nada más', () => {
 const r = paso(2, false, [uno([0, 0.4])]);
 assert.deepEqual(r.topadas.map(t => t.que), ['empuja']);
 assert.ok(r.p[1] < 2 / 60 && r.topadas[0].n[1] > 0.99 && r.topadas[0].hondo > 0);
});
test('corriendo de frente, confuso, y se pierde velocidad; de refilón, solo se aparta', () => {
 const r = paso(6, false, [uno([0, 0.55])]);
 assert.equal(r.topadas[0].que, 'confuso');
 assert.ok(Math.hypot(...r.v) < 3);
 assert.equal(paso(6, false, [uno([0.45, 0.15])]).topadas[0].que, 'empuja');
});
test('a quien ya está confuso, corriendo no se le vuelve a dar', () => {
 assert.equal(paso(6, false, [uno([0, 0.55], { animo: 'confuso' })]).topadas[0].que, 'empuja');
});
test('en bici, despacio empuja y deprisa tumba y frena; también a un confuso', () => {
 assert.equal(paso(3, true, [uno([0, 1])]).topadas[0].que, 'empuja');
 for (const animo of ['pasea', 'confuso', 'llama'] as const) {
  const r = paso(7.8, true, [uno([0, 1.1], { animo })]);
  assert.equal(r.topadas[0].que, 'caido'); assert.ok(Math.hypot(...r.v) < 3);
 }
});
test('un fotograma largo no se salta a nadie', () => {
 for (const bici of [true, false]) assert.equal(paso(8, bici, [uno([0, 0.7 + (bici ? 0.6 : 0)])], 0.2).topadas[0]?.que, bici ? 'caido' : 'confuso');
});
test('empujando a alguien no se coge carrerilla para tumbarlo', () => {
 let p: Punto = [0, 0], v = 0; const g = uno([0, 1.1]);
 for (let t = 0; t < 3; t += 1 / 60) {
  v = Math.min(7.8, v + 0.1);
  const r = toparse(p, [p[0], p[1] + v / 60], [0, v], 0, true, [g]);
  p = r.p; v = Math.hypot(...r.v);
  for (const x of r.topadas) { assert.equal(x.que, 'empuja'); g.p = [g.p[0] + x.n[0] * x.hondo / 2, g.p[1] + x.n[1] * x.hondo / 2]; }
 }
 assert.ok(g.p[1] > 2, 'lo ha llevado por delante');
});
test('por encima de quien está en el suelo se pasa, y exactamente encima de alguien no falla', () => {
 assert.equal(paso(6, false, [uno([0, 0.3], { animo: 'caido' })]).topadas.length, 0);
 const r = paso(0, false, [uno([0, 0])]);
 assert.ok(r.p.every(Number.isFinite) && r.topadas[0].hondo > 0);
});
test('quien está firme (un policía sin perseguirte, una moto) para en seco, a pie y en bici', () => {
 for (const bici of [false, true]) {
  const r = paso(7.8, bici, [uno([0, bici ? 1.1 : 0.55], { firme: true })]);
  assert.equal(r.topadas[0].que, 'empuja'); assert.ok(r.v[1] <= 2 + 1e-9);
 }
});
test('en bici, a un policía que va a por ti se le da antes de que te coja; de cerca y despacio no se nota', () => {
 const cop = (d: number, v: number) => paso(v, true, [uno([0, d], { animo: 'confuso', brinco: AJUSTES.topar.brinco })]).topadas[0]?.que;
 assert.equal(cop(AJUSTES.policia.alcance + 0.35, 7.8), 'caido');
 assert.equal(cop(1.2, 3), undefined);
});
