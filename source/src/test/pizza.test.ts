import test from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { alturaSuelo, crearMundo, libre, puntoDeAcera } from '../calle/mundo.ts';
import { DibujoPizza, Pizza } from '../calle/pizza.ts';
import * as THREE from 'three';
import { zonaReal } from './zonaReal.ts';

const M = crearMundo(zonaReal()), YO = puntoDeAcera(M, [66.1, 230.1])!, DT = 1 / 60;
const azar = (x: number) => () => (x = (x * 16807) % 2147483647) / 2147483647;
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Hasta que todo se para; devuelve los segundos. */
const caer = (x: Pizza, dt = DT) => { let t = 0; while (x.avanzar(dt, YO)) { t += dt; assert.ok(t < 8, 'acaba parándose'); } return t; };

test('pizza: la caja vuela cerrada, se abre al caer y suelta 3 o 4 trozos, uno o dos mordidos', () => {
 const cuantos = new Set<number>();
 for (let s = 1; s <= 40; s++) {
  const x = new Pizza(M, azar(s * 977));
  x.soltar(YO, 1, [6, 0], false);
  assert.equal(x.trozos.length, 0); assert.equal(x.caja!.abierta, 0);
  caer(x);
  cuantos.add(x.trozos.length);
  const mordidos = x.trozos.filter(t => t.mordido).length;
  assert.ok(mordidos >= 1 && mordidos <= 2);
  assert.equal(x.caja!.abierta, 1);
  for (const c of [x.caja!, ...x.trozos]) { assert.equal(c.y, alturaSuelo(M, c.p)); assert.ok(libre(M, c.p)); assert.ok(lejos(c.p, YO) < 9); }
 }
 assert.deepEqual([...cuantos].sort(), [3, 4]);
});

test('pizza: contra las paredes, por todos los lados, no las atraviesa; y a trompicones cae igual', () => {
 for (let k = 0; k < 16; k++) for (const dt of [DT, 0.1]) {
  const x = new Pizza(M, azar(k + 5)), a = (k * Math.PI) / 8;
  x.soltar(YO, a, [Math.sin(a) * 25, Math.cos(a) * 25], false);
  caer(x, dt);
  assert.ok(x.trozos.length >= 3);
  for (const c of [x.caja!, ...x.trozos]) { assert.ok(libre(M, c.p)); assert.equal(c.y, alturaSuelo(M, c.p)); }
 }
});

test('pizza: otro atropello no las acumula, y se va al alejarse', () => {
 const x = new Pizza(M, azar(3));
 x.soltar(YO, 0, [3, 0], false); caer(x);
 x.soltar(YO, 0, [3, 0], false); caer(x);
 assert.ok(x.trozos.length <= 4);
 assert.equal(x.avanzar(DT, YO), false, 'parada, no pide más fotogramas');
 assert.equal(x.avanzar(DT, [YO[0] + AJUSTES.pizza.seVa + 10, YO[1]]), false);
 assert.equal(x.caja, null); assert.equal(x.trozos.length, 0);
});

test('pizza: con «reducir movimiento» está ya en el suelo', () => {
 const x = new Pizza(M, azar(3));
 x.soltar(YO, 0, [3, 0], true);
 assert.equal(x.avanzar(DT, YO), false);
 assert.equal(x.caja!.abierta, 1);
 assert.ok(x.trozos.length >= 3);
 assert.ok(x.trozos.every(t => lejos(t.p, x.caja!.p) > 0.2), 'fuera de la caja');
});

test('pizza: el dibujo pone los trozos que hay y se esconde si no hay ninguno', () => {
 const x = new Pizza(M, azar(3)), d = new DibujoPizza(new THREE.MeshBasicMaterial());
 d.poner(x); assert.equal(d.grupo.visible, false);
 x.soltar(YO, 0, [3, 0], false); caer(x); d.poner(x);
 assert.equal(d.grupo.visible, true);
 assert.equal(d.enteros.count + d.mordidos.count, x.trozos.length);
 x.vaciar(); d.poner(x); assert.equal(d.grupo.visible, false);
 d.dispose();
});
