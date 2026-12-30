// Un policía que pasa de perseguir a uno a perseguir a otro: se ve a uno solo, sin saltos y sin huecos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PistaVista, Visto } from '../calle/red/reproductor.ts';
import { Relevo } from '../calle/relevo.ts';
import type { Hace } from '../comun/policia.ts';

const DT = 1 / 60, SI = () => true;
const pista = (id: number, x: number, mas = {}): PistaVista<Hace> => ({ id, x, y: 0, z: 0, rumbo: 0, gesto: 'corre', velocidad: 7, ...mas });
const alguien = (quien: number, x: number, ...polis: PistaVista<Hace>[]): Visto => ({ quien, t: 0, x, y: 0, z: 0, rumbo: 0, gesto: 'pie', velocidad: 0, ...(polis.length && { policia: { fase: 'persecucion', secreta: false, polis, vehiculos: [] } }) });
/** Un fotograma: comprueba que no hay dos iguales y devuelve quién tiene a cada uno y dónde está. */
function unir(r: Relevo, v: Visto[], mios: number[] = [], pisable = SI as (p: readonly number[]) => boolean) {
 const todos = r.unir(v, mios, DT, pisable).flatMap(x => x.policia?.polis.map(p => ({ ...p, quien: x.quien })) ?? []), m = new Map(todos.map(p => [p.id, p]));
 assert.equal(m.size, todos.length, 'dos con el mismo número');
 return m;
}

test('sin relevos no toca nada', () => {
 const r = new Relevo(), v = [alguien(1, 0, pista(7, 5), pista(8, 6)), alguien(2, 9)];
 for (let i = 0; i < 5; i++) r.unir(v, [], DT, SI).forEach((x, k) => assert.equal(x, v[k]));
});

test('de uno a otro: sale una vez, y va a su sitio nuevo en medio segundo', () => {
 const r = new Relevo(), a = alguien(1, 0, pista(7, 10), pista(8, 6));
 unir(r, [a, alguien(2, 30)]);
 let antes = 10;
 for (let i = 1; i <= 40; i++) {
  const p = unir(r, [a, alguien(2, 30, pista(7, 4 + (7.2 * i) / 60))]).get(7)!;
  assert.equal(p.quien, 2);
  assert.ok(Math.abs(p.x - antes) < 0.4, `${i}: ${antes} -> ${p.x}`);
  antes = p.x;
  if (i >= 31) assert.ok(Math.abs(p.x - (4 + (7.2 * i) / 60)) < 1e-6);
 }
 assert.equal(unir(r, [alguien(1, 0, pista(8, 6)), alguien(2, 30, pista(7, 20))]).get(7)!.quien, 2);
});

test('el rumbo también se reparte, por el lado corto', () => {
 const r = new Relevo();
 unir(r, [alguien(1, 0, pista(7, 0, { rumbo: 3 }), pista(8, 6))]);
 for (let i = 0; i < 30; i++) { const { rumbo } = unir(r, [alguien(1, 0, pista(8, 6)), alguien(2, 9, pista(7, 0, { rumbo: -3 }))]).get(7)!; assert.ok(Math.abs(Math.cos(rumbo)) > 0.98, `${rumbo}`); }
});

test('un hueco corto entre los dos no se nota; uno largo, sí', () => {
 const r = new Relevo();
 unir(r, [alguien(1, 0, pista(7, 10), pista(8, 6)), alguien(2, 30)]);
 for (let i = 0; i < 12; i++) assert.equal(unir(r, [alguien(1, 0, pista(8, 6)), alguien(2, 30)]).get(7)?.x, 10);
 assert.ok(unir(r, [alguien(1, 0, pista(8, 6)), alguien(2, 30, pista(7, 9))]).get(7)!.x > 9.9);
 const s = new Relevo();
 unir(s, [alguien(1, 0, pista(7, 10), pista(8, 6))]);
 for (let i = 0; i < 121; i++) unir(s, [alguien(1, 0, pista(8, 6))]);
 assert.equal(unir(s, [alguien(1, 0, pista(8, 6))]).has(7), false);
});

test('a quien se lo lleva se le ve más por detrás: el policía espera en su sitio hasta que sale en el suyo', () => {
 const r = new Relevo();
 unir(r, [alguien(1, 0, pista(7, 10), pista(8, 6)), alguien(2, 30)]);
 for (let i = 0; i < 108; i++) { const p = unir(r, [alguien(1, 0, pista(8, 6)), alguien(2, 30)]).get(7); assert.deepEqual([p?.x, p?.velocidad], [10, 0], `a los ${i} fotogramas`); }
 assert.ok(unir(r, [alguien(1, 0, pista(8, 6)), alguien(2, 30, pista(7, 9))]).get(7)!.x > 9.9);
});

test('si se van todos, o su dueño se desconecta, no se queda ninguno', () => {
 const r = new Relevo();
 unir(r, [alguien(1, 0, pista(7, 10), pista(8, 6))]);
 assert.equal(unir(r, [alguien(1, 0)]).size, 0);
 unir(r, [alguien(1, 0, pista(7, 10), pista(8, 6))]);
 assert.equal(unir(r, []).size, 0);
});

test('los que me persiguen a mí no salen entre los de otros', () => {
 const m = unir(new Relevo(), [alguien(1, 0, pista(7, 10), pista(8, 6))], [7]);
 assert.deepEqual([...m.keys()], [8]);
});

test('el que cedo corre hacia el otro hasta que se le ve en su recorrido', () => {
 const r = new Relevo();
 r.cedido(2, 7, pista(7, 0, { gesto: 'porra' }));
 let antes = 0;
 // se gira y tarda en arrancar lo mismo que en la pantalla del otro
 for (let i = 0; i < 42; i++) { const p = unir(r, [alguien(2, 20)], [8]).get(7)!; assert.deepEqual([p.x, p.velocidad], [0, 0]); assert.ok(Math.abs(p.rumbo - Math.PI / 2) < 1e-9); }
 for (let i = 0; i < 6; i++) unir(r, [alguien(2, 20)], [8]);
 antes = unir(r, [alguien(2, 20)], [8]).get(7)!.x;
 for (let i = 0; i < 60; i++) { const p = unir(r, [alguien(2, 20)], [8]).get(7)!; assert.ok(p.x > antes && p.x - antes < 0.2); assert.ok(Math.abs(p.rumbo - Math.PI / 2) < 1e-9); antes = p.x; }
 assert.ok(Math.abs(antes - 7.3) < 0.3, `${antes}`);
 for (let i = 0; i < 40; i++) { const p = unir(r, [alguien(2, 20, pista(7, 3))], [8]).get(7)!; assert.ok(Math.abs(p.x - antes) < 0.4); antes = p.x; }
 assert.equal(antes, 3);
});

test('el cedido no cruza paredes, no pasa de 2 m del otro, y se quita si no llega o si el otro se va', () => {
 const r = new Relevo();
 r.cedido(2, 7, pista(7, 0));
 for (let i = 0; i < 90; i++) assert.ok(unir(r, [alguien(2, 20)], [], p => p[0] < 1).get(7)!.x <= 1);
 for (let i = 0; i < 95; i++) unir(r, [alguien(2, 20)]);
 assert.equal(unir(r, [alguien(2, 20)]).has(7), false, 'pasados 3 s');
 r.cedido(2, 7, pista(7, 0));
 for (let i = 0; i < 150; i++) assert.ok(unir(r, [alguien(2, 6)]).get(7)!.x <= 4.01);
 assert.equal(unir(r, []).size, 0);
 assert.equal(unir(r, [alguien(2, 6)]).size, 0);
});
