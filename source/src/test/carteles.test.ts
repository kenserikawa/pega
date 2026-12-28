import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Carteles, contornoCartel } from '../calle/carteles.ts';
import type { Cartel } from '../calle/rotulos.ts';

const lista: Cartel[] = [
 { nombre: 'Gran Vía', centro: [0, 3, 0], normal: [0, 1] },
 { nombre: 'Calle del Pez', centro: [100, 3, 0], normal: [1, 0] },
 { nombre: 'Gran Vía', centro: [400, 3, 0], normal: [0, -1] },
];
const crear = () => new Carteles(lista, new THREE.Texture());
const n = contornoCartel().length, porCartel = (n - 2) * 3;

test('Carteles: a pie de calle, solo los de a 150 m o menos; desde el aire, ninguno', () => {
 const c = crear();
 assert.equal(c.malla.visible, false);
 c.ver([0, 5]);
 assert.equal(c.malla.visible, true);
 assert.equal(c.malla.geometry.drawRange.count, 2 * porCartel);
 c.ver([420, 5]);
 assert.equal(c.malla.geometry.drawRange.count, porCartel);
 assert.ok(c.malla.geometry.index!.getX(0) >= 2 * n);
 c.ver([900, 0]);
 assert.equal(c.malla.visible, false);
 c.ver([0, 5]); c.ver(null);
 assert.equal(c.malla.visible, false);
 c.ver([0, 5]);
 assert.equal(c.malla.visible, true);
});
test('Carteles: las caras miran hacia fuera de la pared y el texto no sale al revés', () => {
 const c = crear(), g = c.malla.geometry, v = (i: number) => new THREE.Vector3().fromBufferAttribute(g.getAttribute('position'), i);
 c.ver([200, 0]);
 lista.forEach((x, i) => {
  const [a, b, d] = [0, 4, 8].map(k => v(i * n + k));
  const cara = b.clone().sub(a).cross(d.clone().sub(a));
  assert.ok(cara.dot(new THREE.Vector3(x.normal[0], 0, x.normal[1])) > 0, x.nombre);
  // De frente, la derecha es arriba × normal: hacia allí crece la u.
  const derecha = new THREE.Vector3(0, 1, 0).cross(new THREE.Vector3(x.normal[0], 0, x.normal[1]));
  const uv = g.getAttribute('uv');
  assert.ok(a.clone().sub(b).dot(derecha) > 0 && uv.getX(i * n) > uv.getX(i * n + 4), x.nombre);
 });
});
