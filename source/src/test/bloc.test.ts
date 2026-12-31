// El cuaderno en primera persona: que quepa, que la hoja se doble sin estirarse y que la tinta caiga donde el dedo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desencajar, doblarHoja, encajar, esquina, hueco, ojos, PAPEL_M } from '../calle/bloc.ts';

const PANTALLAS = [[1440, 810], [1024, 768], [390, 844], [844, 390], [320, 568]] as const, C = 28, F = 10;
test('en cada pantalla, el papel cabe entero en su hueco y deja sitio a los colores', () => {
 for (const [w, h] of PANTALLAS) {
  const o = ojos(w, h, (65 * Math.PI) / 180), px = h / (2 * Math.tan((65 * Math.PI) / 360) * o.distancia), u = hueco(w, h), cx = w / 2 - o.d * px;
  assert.ok(o.distancia > 0.2, `${w}×${h}: a ${o.distancia} m`);
  assert.ok(cx + (PAPEL_M.ancho / 2) * px <= w - 60, `${w}×${h}: los colores`);
  assert.ok(PAPEL_M.alto * px <= u.h + 1 && PAPEL_M.ancho * px <= u.w + 1);
 }
});
test('la hoja se dobla sin estirarse, manda la esquina de abajo a la derecha y acaba detrás del taco', () => {
 for (const t of [0, 0.2, 0.5, 0.8, 1]) {
  const p = doblarHoja(t, C, F), en = (f: number, c: number) => [0, 1, 2].map(k => p[(f * (C + 1) + c) * 3 + k]);
  for (const f of [0, F]) { let l = 0; for (let c = 1; c <= C; c++) l += Math.hypot(en(f, c)[0] - en(f, c - 1)[0], en(f, c)[1] - en(f, c - 1)[1]); assert.ok(Math.abs(l - PAPEL_M.ancho) < 1e-4, `${t}: ${l}`); }
  if (t === 0) for (let i = 1; i < p.length; i += 3) assert.ok(Math.abs(p[i]) < 1e-9);
  if (t === 0.2) assert.ok(en(0, C)[1] > en(F, C)[1] && en(0, C)[1] > 0.02);
  if (t === 1) for (let i = 1; i < p.length; i += 3) assert.ok(p[i] < -0.02);
 }
});
test('el pico levantado es solo el de abajo a la derecha', () => {
 const { ancho: w, alto: h } = PAPEL_M;
 assert.ok(esquina(w / 2, -h / 2) > 0.01); for (const [d, a] of [[-w / 2, -h / 2], [w / 2, h / 2], [0, 0]]) assert.equal(esquina(d, a), 0);
});
test('encajar y desencajar: ida y vuelta, también en perspectiva', () => {
 const q = [[300, 100], [900, 120], [980, 600], [220, 580]] as const, m = encajar(1024, 768, q);
 for (const [k, [x, y]] of ([[0, 0], [1024, 0], [1024, 768], [0, 768]] as const).entries()) { const r = desencajar(m, ...q[k]); assert.ok(Math.hypot(r[0] - x, r[1] - y) < 1e-6); }
 const [a, b, c, d, e, f, g, i] = m, X = 333, Y = 222, z = g * X + i * Y + 1, r = desencajar(m, (a * X + b * Y + c) / z, (d * X + e * Y + f) / z);
 assert.ok(Math.hypot(r[0] - X, r[1] - Y) < 1e-6);
});
