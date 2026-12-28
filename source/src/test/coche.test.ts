import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Coche } from '../calle/coche.ts';

const luces = (c: Coche) => ['luzI', 'luzD'].map(n => ((c.grupo.getObjectByName(n) as THREE.Mesh).material as THREE.MeshBasicMaterial).color.getHexString());

test('coche: sobre la calzada y mirando hacia su rumbo', () => {
 const c = new Coche('#1f3fae');
 c.poner({ p: [10, 20], rumbo: Math.PI / 2 }, 0, true);
 c.grupo.updateMatrixWorld(true);
 assert.deepEqual(c.grupo.position.toArray(), [10, -0.14, 20]);
 assert.ok(c.grupo.getWorldDirection(new THREE.Vector3()).distanceTo(new THREE.Vector3(1, 0, 0)) < 1e-6);
 const caja = new THREE.Box3().setFromObject(c.grupo);
 assert.ok(Math.abs(caja.min.y + 0.14) < 0.01, 'las ruedas tocan el suelo');
 assert.ok(caja.max.x - caja.min.x > 3.5 && caja.max.x - caja.min.x < 5, 'largo de coche');
});
test('coche: las luces se alternan, y con parpadea: false están encendidas y fijas', () => {
 const c = new Coche('#1f3fae'), pose = { p: [0, 0] as [number, number], rumbo: 0 };
 c.poner(pose, 0, true); const a = luces(c);
 c.poner(pose, 250, true); const b = luces(c);
 assert.notDeepEqual(a, b);
 assert.notEqual(a[0], a[1]);
 c.poner(pose, 0, false); const f = luces(c);
 c.poner(pose, 250, false);
 assert.deepEqual(luces(c), f);
 assert.deepEqual(f, ['d3122c', '1a3fd6'], 'las dos encendidas');
});

test('coche: una luz es roja y la otra azul, y se turnan', () => {
 const c = new Coche('#1f3fae'), pose = { p: [0, 0] as [number, number], rumbo: 0 };
 c.poner(pose, 0, true); const a = luces(c);
 c.poner(pose, 250, true); const b = luces(c);
 assert.deepEqual([a[0], b[1]].sort(), ['1a3fd6', 'd3122c']);
});
