import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fase } from '../calle/pegado.ts';

const cerca = (a: number, b: number) => Math.abs(a - b) < 1e-9;
test('al empezar: sin cola, la brocha arriba a la izquierda', () => {
 const f = fase(0);
 assert.deepEqual(f.cola, [0, 0, 0]); assert.equal(f.papel, 0); assert.ok(f.bloquea);
 assert.ok(f.brocha && cerca(f.brocha[0], -0.5) && cerca(f.brocha[1], 1 / 3));
});
test('a los 350 ms: primera banda hecha, la segunda a medias, de derecha a izquierda', () => {
 const f = fase(350);
 assert.ok(cerca(f.cola[0], 1) && cerca(f.cola[1], 0.5) && f.cola[2] === 0);
 assert.ok(f.brocha && cerca(f.brocha[0], 0) && cerca(f.brocha[1], 0));
});
test('papel y alisado', () => {
 assert.deepEqual(fase(700).cola, [1, 1, 1]); assert.equal(fase(700).papel, 0);
 assert.ok(cerca(fase(1050).papel, 0.5)); assert.equal(fase(1050).brocha, null);
 const f = fase(1700); assert.equal(f.papel, 1); assert.ok(cerca(f.alisado, 0.5)); assert.ok(f.brocha && cerca(f.brocha[1], 0));
});
test('a los 2 s ya no bloquea; el brillo se apaga a los 6 s', () => {
 assert.equal(fase(2000).bloquea, false); assert.equal(fase(2000).brillo, 1);
 assert.ok(cerca(fase(4000).brillo, 0.5));
 assert.deepEqual([fase(6000).brillo, fase(6000).fin, fase(99999).fin], [0, true, true]);
});
test('el papel nunca retrocede', () => {
 for (let t = 0, antes = 0; t <= 2000; t += 10) { const p = fase(t).papel; assert.ok(p >= antes); antes = p; }
});
test('la brocha no se sale del póster', () => {
 for (let t = 0; t <= 6000; t += 10) {
  const b = fase(t).brocha;
  if (b) assert.ok(Math.abs(b[0]) <= 0.5 + 1e-9 && Math.abs(b[1]) <= 0.5 + 1e-9, `${t}: ${b}`);
 }
});
