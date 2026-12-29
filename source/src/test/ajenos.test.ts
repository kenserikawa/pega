// Los demás jugadores en la escena: a quién se dibuja, de qué color y sin hacer muñecos de más.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Ajenos, colorDe, elegir, type Mirada } from '../calle/ajenos.ts';
import { Muneco } from '../calle/muneco.ts';
import { SPRAY } from '../calle/paleta.ts';
import type { Visto } from '../calle/red/reproductor.ts';
import { GESTOS } from '../comun/recorrido.ts';

const visto = (quien: number, x: number, mas: Partial<Visto> = {}): Visto => ({ quien, t: 0, x, y: 0, z: 0, rumbo: 0, gesto: 'pie', velocidad: 0, ...mas });
const crear = () => { const g = Muneco.crear(new THREE.MeshToonMaterial()); let r = g.next(); while (!r.done) r = g.next(); return r.value; };
const jugador = crear();
const todo: Mirada = { ve: () => true, opaco: () => 1, olvidar: () => {} };

test('se dibuja a los 12 más cercanos, hasta 150 m', () => {
 const muchos = Array.from({ length: 30 }, (_, i) => visto(i, 30 - i));
 assert.deepEqual(elegir(muchos, [0, 0]).map(v => v.x), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
 assert.deepEqual(elegir([visto(1, 151), visto(2, 149)], [0, 0]).map(v => v.quien), [2]);
});

test('cada cual es siempre del mismo color del spray, y nunca negro ni crema', () => {
 const colores = new Set(Array.from({ length: 50 }, (_, i) => colorDe(i * 7919)));
 assert.equal(colorDe(4_000_000_001), colorDe(4_000_000_001));
 assert.deepEqual([...colores].sort(), SPRAY.slice(2).sort());
});

test('se hacen de uno en uno, y el de quien se va sirve para otro', () => {
 const a = new Ajenos(jugador), olvidados: number[] = [], mirada = { ...todo, olvidar: (q: number) => { olvidados.push(q); } };
 a.poner([visto(1, 1), visto(2, 2)], [0, 0], 0.016, mirada);
 assert.equal(a.grupo.children.length, 1);
 a.poner([visto(1, 1), visto(2, 2)], [0, 0], 0.016, mirada);
 assert.equal(a.grupo.children.length, 2);
 a.poner([visto(2, 2)], [0, 0], 0.016, mirada);
 assert.deepEqual(olvidados, [1]);
 a.poner([visto(2, 2), visto(3, 3)], [0, 0], 0.016, mirada);
 assert.equal(a.grupo.children.length, 2);
 assert.equal(a.munecos.length, 2);
 a.dispose();
});

test('todos los gestos se dibujan donde toca, y solo quien va en bici lleva bici', () => {
 const a = new Ajenos(jugador);
 for (const gesto of GESTOS) {
  for (let k = 0; k < 40; k++) a.poner([visto(1, 5, { y: 2, gesto, velocidad: 2, rumbo: 1 })], [0, 0], 0.05, todo);
  const { x, y, z } = a.munecos[0].grupo.position;
  // tumbado, la cadera es la que queda en su sitio, y el origen se aparta
  assert.ok(Math.hypot(x - 5, z) < (gesto === 'suelo' ? 1.1 : 0.1) && Math.abs(y - 2) < 0.5, `${gesto}: ${x}, ${y}, ${z}`);
  a.munecos[0].grupo.updateMatrixWorld(true);
  a.munecos[0].grupo.traverse(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite), gesto));
  assert.equal(a.bicis.length, gesto === 'bici' ? 1 : 0);
 }
 a.poner([visto(1, 5, { gesto: 'bici' })], [0, 0], 0.05, { ...todo, ve: () => false });
 assert.equal(a.bicis.length, 0);
 a.dispose();
});
