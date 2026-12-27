import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HUESOS, pasosCuerpo } from '../calle/cuerpo.ts';
import { Muneco } from '../calle/muneco.ts';
import { poseReposo } from '../calle/poses.ts';

function agotar<T>(g: Generator<void, T>): T { for (;;) { const r = g.next(); if (r.done) return r.value; } }
const geo = agotar(pasosCuerpo());
const pos = geo.getAttribute('position'), ind = geo.getIndex()!;

test('mide 1,75 m y pisa en y = 0', () => {
 geo.computeBoundingBox();
 const { min, max } = geo.boundingBox!;
 assert.ok(Math.abs(max.y - 1.75) < 0.02, `${max.y}`);
 assert.ok(Math.abs(min.y) < 0.01, `${min.y}`);
});
test('la malla es cerrada, mira hacia fuera y no pesa demasiado', () => {
 const aristas = new Map<string, number>(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
 let volumen = 0;
 for (let i = 0; i < ind.count; i += 3) {
  const t = [ind.getX(i), ind.getX(i + 1), ind.getX(i + 2)];
  a.fromBufferAttribute(pos, t[0]); b.fromBufferAttribute(pos, t[1]); c.fromBufferAttribute(pos, t[2]);
  volumen += a.dot(b.clone().cross(c)) / 6;
  for (let k = 0; k < 3; k++) { const e = `${t[k]},${t[(k + 1) % 3]}`; aristas.set(e, (aristas.get(e) ?? 0) + 1); }
 }
 assert.ok(volumen > 0.03 && volumen < 0.09, `${volumen}`); // 30 a 90 litros
 // Cada arista, una vez en cada sentido.
 for (const [e, n] of aristas) assert.equal(aristas.get(e.split(',').reverse().join(',')), n, e);
 assert.ok(pos.count < 15000, `${pos.count}`);
});
test('la nariz asoma un poco, solo delante y en el centro de la cara', () => {
 // Lo que sobresale la cara (x) a la altura de la nariz, en el centro y a 4 cm a un lado.
 const cara = (z0: number, y0: number, y1: number) => {
  let x = -1;
  for (let v = 0; v < pos.count; v++) if (Math.abs(Math.abs(pos.getZ(v)) - z0) < 0.008 && pos.getY(v) > y0 && pos.getY(v) < y1) x = Math.max(x, pos.getX(v));
  return x;
 };
 const nariz = cara(0, 1.57, 1.61);
 assert.ok(nariz - cara(0, 1.66, 1.68) > 0.015, `frente ${nariz} ${cara(0, 1.66, 1.68)}`);
 assert.ok(nariz - cara(0.04, 1.57, 1.61) > 0.02, `lado ${nariz} ${cara(0.04, 1.57, 1.61)}`);
 assert.ok(nariz < 0.14, `${nariz}`);
});
test('los pesos suman 1 y cada hueso mueve algo', () => {
 const w = geo.getAttribute('skinWeight'), si = geo.getAttribute('skinIndex'), usados = new Set<number>();
 for (let v = 0; v < w.count; v++) {
  let s = 0;
  for (let k = 0; k < 4; k++) { s += w.getComponent(v, k); if (w.getComponent(v, k) > 0.5) usados.add(si.getComponent(v, k)); }
  assert.ok(Math.abs(s - 1) < 1e-5);
 }
 assert.equal(usados.size, HUESOS.length);
});
test('se monta en tareas cortas', () => {
 let n = 0, peor = 0;
 const g = pasosCuerpo();
 for (;;) { const t = performance.now(); const fin = g.next().done; peor = Math.max(peor, performance.now() - t); if (fin) break; n++; }
 assert.ok(n > 50);
 assert.ok(peor < 40, `${peor} ms`);
});

const muneco = agotar(Muneco.crear(new THREE.MeshToonMaterial()));
test('mira hacia donde dice el rumbo', () => {
 muneco.poner(poseReposo(100));
 for (const [rumbo, x, z] of [[0, 0, 1], [Math.PI / 2, 1, 0], [Math.PI, 0, -1]]) {
  muneco.colocar([10, -0.14, 20], rumbo);
  muneco.grupo.updateMatrixWorld(true);
  // La nariz de esta prueba: un punto delante de la cabeza en la postura de partida.
  const d = new THREE.Vector3(1, 0, 0).transformDirection(muneco.hueso('cabeza').matrixWorld);
  assert.ok(d.x * x + d.z * z > 0.99, `${rumbo}: ${d.toArray()}`);
 }
 const pie = muneco.hueso('pieD').getWorldPosition(new THREE.Vector3());
 assert.ok(Math.abs(pie.y - (-0.14 + 0.07)) < 0.015, `${pie.y}`);
 // Mirando a −z, su derecha es +x.
 assert.ok(pie.x > 10.05);
});
test('se desvanece sin dejar contorno, y a cero no se dibuja', () => {
 const malla = muneco.grupo.children[0] as THREE.SkinnedMesh, m = malla.material as THREE.MeshToonMaterial;
 muneco.opacidad(0.5);
 assert.equal(m.opacity, 0.5); assert.equal(malla.layers.isEnabled(0), false); assert.equal(muneco.grupo.visible, true);
 muneco.opacidad(0);
 assert.equal(muneco.grupo.visible, false);
 muneco.opacidad(1);
 assert.equal(m.opacity, 1); assert.equal(malla.layers.isEnabled(0), true); assert.equal(muneco.grupo.visible, true);
});
