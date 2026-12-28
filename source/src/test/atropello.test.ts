import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { choque, dentroDelCasco, gravedad, PATRULLA, TURISMO } from '../calle/atropello.ts';

/** Un coche que va hacia +z a `kmh` y en `dt` acaba en z = `z`. */
const golpe = (kmh: number, p: Punto, v: Punto = [0, 0], z = 0, dt = 1 / 60) => { const x = kmh / 3.6; return choque({ p: [0, z - x * dt], rumbo: 0 }, { p: [0, z], rumbo: 0, velocidad: x }, p, v); };

test('gravedad: empujón por debajo de 10, cojo de 10 a 40 y muerto por encima', () => {
 assert.deepEqual([9.9, 10, 40, 40.1].map(gravedad), ['empujon', 'cojo', 'cojo', 'muerto']);
});
test('de lleno cuenta la velocidad entera, y te deja delante del morro', () => {
 const g = golpe(50, [0.1, 2.3])!;
 assert.ok(Math.abs(g.kmh - 50) < 1e-6);
 assert.deepEqual(g.normal.map(Math.round), [0, 1]);
 assert.ok(g.p[1] > 2.4);
});
test('de refilón cuenta menos, y a 50 km/h no mata', () => {
 const g = golpe(50, [0.95, 2.2])!;
 assert.ok(g.kmh > 10 && g.kmh < 35, String(g.kmh));
 assert.equal(gravedad(g.kmh), 'cojo');
});
test('de costado y por detrás solo aparta', () => {
 for (const p of [[1.1, 0], [0, -2.3]] as Punto[]) { const g = golpe(50, p)!; assert.equal(g.kmh, 0); assert.ok(Math.hypot(...g.p) > Math.hypot(...p)); }
});
test('correr contra el coche suma, y huir de él no quita', () => {
 assert.ok(Math.abs(golpe(30, [0, 2.3], [0, -6])!.kmh - 51.6) < 0.01);
 assert.ok(Math.abs(golpe(30, [0, 2.3], [0, 6])!.kmh - 8.4) < 0.01, 'huyendo, se acerca más despacio');
});
test('parado es un obstáculo: corriendo contra él no te haces nada', () => assert.equal(golpe(0, [0, 2.3], [0, -6])!.kmh, 0));
test('lejos no hay golpe', () => assert.equal(golpe(50, [1.3, 0]), null));
test('un fotograma de 0,1 s a 50 km/h no se salta el choque, y sigue siendo de lleno', () => {
 for (let k = 0; k <= 13; k++) for (const x of [0, 0.5]) {
  const g = golpe(50, [x, 2.4 - k * 0.1], [0, 0], 0, 0.1)!;
  assert.ok(g && Math.abs(g.kmh - 50) < 1, `${k}: ${g?.kmh}`);
  assert.ok(g.p[1] >= 2.4, `sale por delante: ${g.p}`);
 }
});
test('girado: el golpe va hacia donde va el coche', () => {
 const g = choque({ p: [-0.2, 0], rumbo: Math.PI / 2 }, { p: [0, 0], rumbo: Math.PI / 2, velocidad: 10 }, [2.3, 0.1], [0, 0])!;
 assert.ok(g.normal[0] > 0.99 && Math.abs(g.kmh - 36) < 0.01);
 assert.ok(g.p[0] > 2.4);
});
test('casco: por encima del capó sale hacia arriba y por delante, hacia delante', () => {
 for (const c of [TURISMO, PATRULLA]) {
  assert.ok(dentroDelCasco(c, 0, 0.35, 2.1, 0.1)!.n[2] > 0.9);
  assert.ok(dentroDelCasco(c, 0, c === TURISMO ? 0.85 : 0.94, 1.4, 0.1)!.n[1] > 0.9);
  assert.equal(dentroDelCasco(c, 0, 1.8, 0, 0.1), null);
  assert.equal(dentroDelCasco(c, 1.1, 0.5, 0, 0.1), null);
 }
});
