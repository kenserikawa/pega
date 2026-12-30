import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { geometriaEstacion, letreros } from '../calle/estacion.ts';
import { crearNoviciado } from '../calle/noviciado.ts';
import { terrenoDe } from '../calle/terreno.ts';
import { zonaReal } from './zonaReal.ts';

const N = crearNoviciado(terrenoDe(zonaReal())), G = geometriaEstacion(N), malla = new THREE.Mesh(G, new THREE.MeshBasicMaterial());

test('la estación es una malla, sin números rotos y ligera', () => {
 for (const n of ['position', 'normal', 'uv', 'color']) assert.ok(G.getAttribute(n).array.every(Number.isFinite), n);
 assert.ok(G.getAttribute('position').count / 3 < 15000, `${G.getAttribute('position').count / 3} triángulos`);
});
test('estando dentro no queda ningún hueco: se mire a donde se mire, hay algo de cara', () => {
 for (const [x, z] of [[77, 40], [87, 60], [77, 5.2], [87, 92.8], [77, -2], [87, 97], [71, 102.5], [66, 102.5]]) {
  const y = N.mundo.terreno.cota(x, z) + 1.6;
  for (let a = 0; a < 24; a++) for (const c of [-1.2, -0.5, -0.1, 0.1, 0.5, 1.2]) {
   const d = new THREE.Vector3(Math.sin((a + 0.37) * Math.PI / 12) * Math.cos(c), Math.sin(c), Math.cos((a + 0.37) * Math.PI / 12) * Math.cos(c)), r = new THREE.Raycaster(new THREE.Vector3(x, y, z), d);
   assert.ok(r.intersectObject(malla).length, `desde ${x},${z} hacia ${a * 15}°, ${c}`);
  }
 }
});
test('los letreros caen dentro de la estación o en sus paredes', () => {
 const l = letreros(N);
 assert.ok(l.length > 15 && l.every(({ p: [x, y, z] }) => x >= 73 && x <= 90 && z > -9 && z < 104 && y > N.y.anden + 1.4));
});
