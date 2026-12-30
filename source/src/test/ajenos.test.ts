// Los demás jugadores en la escena: a quién se dibuja, iguales que el propio y sin hacer muñecos de más.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Ajenos, elegir, type Mirada } from '../calle/ajenos.ts';
import { Muneco } from '../calle/muneco.ts';
import type { Visto } from '../calle/red/reproductor.ts';
import { GESTOS } from '../comun/recorrido.ts';

const visto = (quien: number, x: number, mas: Partial<Visto> = {}): Visto => ({ quien, t: 0, x, y: 0, z: 0, rumbo: 0, gesto: 'pie', velocidad: 0, ...mas });
const material = new THREE.MeshToonMaterial({ color: '#e2e2e2' });
const crear = () => { const g = Muneco.crear(material); let r = g.next(); while (!r.done) r = g.next(); return r.value; };
const jugador = crear();
const todo: Mirada = { ve: () => true, opaco: () => 1, olvidar: () => {} };

test('se dibuja a los 12 más cercanos, hasta 150 m', () => {
 const muchos = Array.from({ length: 30 }, (_, i) => visto(i, 30 - i));
 assert.deepEqual(elegir(muchos, [0, 0]).map(v => v.x), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
 assert.deepEqual(elegir([visto(1, 151), visto(2, 149)], [0, 0]).map(v => v.quien), [2]);
});

test('son iguales que el muñeco propio, y no se desvanecen con él', () => {
 const a = new Ajenos(jugador, material);
 a.poner([visto(1, 5)], [0, 0], 0.016, todo);
 const malla = (m: Muneco) => m.grupo.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh, suya = malla(a.munecos[0]);
 assert.equal(suya.geometry, jugador.geometria);
 assert.equal(suya.scale.y, 1);
 assert.equal((suya.material as THREE.MeshToonMaterial).color.getHex(), material.color.getHex());
 jugador.opacidad(0.1);
 assert.equal((suya.material as THREE.MeshToonMaterial).opacity, 1);
 jugador.opacidad(1);
 a.dispose();
});

test('se hacen de uno en uno, y el de quien se va sirve para otro', () => {
 const a = new Ajenos(jugador, material), olvidados: number[] = [], mirada = { ...todo, olvidar: (q: number) => { olvidados.push(q); } };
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

test('todos los gestos se dibujan donde toca, y solo quien va en bici o en patinete lleva uno', () => {
 const a = new Ajenos(jugador, material);
 for (const gesto of GESTOS) {
  for (let k = 0; k < 40; k++) a.poner([visto(1, 5, { y: 2, gesto, velocidad: 2, rumbo: 1 })], [0, 0], 0.05, todo);
  const { x, y, z } = a.munecos[0].grupo.position;
  // tumbado, la cadera es la que queda en su sitio, y el origen se aparta
  assert.ok(Math.hypot(x - 5, z) < (gesto === 'suelo' ? 1.1 : 0.1) && Math.abs(y - 2) < 0.5, `${gesto}: ${x}, ${y}, ${z}`);
  a.munecos[0].grupo.updateMatrixWorld(true);
  a.munecos[0].grupo.traverse(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite), gesto));
  assert.deepEqual(a.bicis.map(b => b.clase), gesto === 'bici' ? ['bicimad'] : gesto === 'banana' || gesto === 'pina' ? [gesto] : []);
 }
 a.poner([visto(1, 5, { gesto: 'bici' })], [0, 0], 0.05, { ...todo, ve: () => false });
 assert.equal(a.bicis.length, 0);
 a.dispose();
});
