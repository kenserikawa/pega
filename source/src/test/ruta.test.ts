import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruta } from '../calle/ruta.ts';

test('#/3d y #/3d/: vista aérea sin cruce', () => {
 assert.deepEqual(ruta('#/3d'), { vista: '3d', cruce: null });
 assert.deepEqual(ruta('#/3d/'), { vista: '3d', cruce: null });
});
test('#/3d/1071: ese cruce', () => assert.deepEqual(ruta('#/3d/1071'), { vista: '3d', cruce: 1071 }));
test('#/3d/abc: sin cruce', () => assert.deepEqual(ruta('#/3d/abc'), { vista: '3d', cruce: null }));
test('cualquier otra cosa: el mapa', () => {
 for (const h of ['', '#', '#/', '#/3dx', '#/mapa']) assert.deepEqual(ruta(h), { vista: 'mapa' }, h);
});
