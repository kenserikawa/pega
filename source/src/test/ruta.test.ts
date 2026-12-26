import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruta } from '../calle/ruta.ts';

test('#/3d y #/3d/: vista aérea sin cruce', () => {
 assert.deepEqual(ruta('#/3d'), { cruce: null });
 assert.deepEqual(ruta('#/3d/'), { cruce: null });
});
test('#/3d/1071: ese cruce', () => assert.deepEqual(ruta('#/3d/1071'), { cruce: 1071 }));
test('#/3d/abc: sin cruce', () => assert.deepEqual(ruta('#/3d/abc'), { cruce: null }));
test('cualquier otra cosa (enlaces viejos del 2D): vista aérea', () => {
 for (const h of ['', '#', '#/', '#/3dx', '#/mapa', '#/1071']) assert.deepEqual(ruta(h), { cruce: null }, h);
});
