import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMarco, rayas } from '../calle/marco.ts';

test('marco: rayas iguales con hueco entre ellas, y raya en las dos puntas', () => {
 for (const largo of [1.57, 2.07, 3.07]) {
  const r = rayas(largo);
  assert.ok(Math.abs(r[0][0] + largo / 2) < 1e-9 && Math.abs(r.at(-1)![1] - largo / 2) < 1e-9);
  for (let i = 1; i < r.length; i++) { const hueco = r[i][0] - r[i - 1][1]; assert.ok(hueco > 0.08 && hueco < 0.15, String(hueco)); }
 }
});
test('marco: rodea la zona por fuera, sin taparla', () => {
 const g = crearMarco({ ancho: 3, alto: 1.9 }).geometry, p = g.getAttribute('position');
 g.computeBoundingBox();
 assert.ok(Math.abs(g.boundingBox!.max.x - 1.524) < 1e-6 && Math.abs(g.boundingBox!.max.y - 0.974) < 1e-6);
 // Fino: no llega a 3 cm con su borde.
 assert.ok(g.boundingBox!.max.x - 1.5 < 0.03);
 for (let i = 0; i < p.count; i++) assert.ok(Math.abs(p.getX(i)) > 1.48 || Math.abs(p.getY(i)) > 0.93, `${p.getX(i)} ${p.getY(i)}`);
});
