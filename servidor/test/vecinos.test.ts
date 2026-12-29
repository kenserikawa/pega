// A quién se ve y cada cuánto hay que contarlo: solo con lo guardado en cada conexión.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alrededor } from '../../source/src/comun/cuadros.ts';
import { escribirRuta } from '../../source/src/comun/recorrido.ts';
import { mover, type Presente, repartir, ritmoDe } from '../src/vecinos.ts';

const tramo = (x: number, t = 0) => escribirRuta([{ t, x, y: 0, z: 10, rumbo: 0, gesto: 'pie' }]);
const nuevo = (quien: number, x: number, sabido = false): Presente => ({ quien, cuadros: alrededor([x, 10]), donde: sabido ? tramo(x) : null, cada: 0, ve: [] });
const para = (r: ReturnType<typeof repartir>, a: number) => r.filter(e => e.a === a).map(e => e.m);

test('el ritmo: según quién haya cerca y lo gastado hoy', () => {
 const yo = nuevo(1, 10, true);
 assert.equal(ritmoDe(yo, [], 0), 0);
 assert.equal(ritmoDe(yo, [nuevo(2, 900, true)], 0), 0);
 assert.equal(ritmoDe(yo, [nuevo(2, 390)], 0), 2);         // no se sabe dónde está
 assert.equal(ritmoDe(yo, [nuevo(2, 311, true)], 0), 10);  // a 301 m
 assert.equal(ritmoDe(yo, [nuevo(2, 309, true)], 0), 2);   // a 299 m
 assert.equal(ritmoDe(yo, [nuevo(2, 309, true)], 49_999), 2);
 assert.equal(ritmoDe(yo, [nuevo(2, 309, true)], 50_000), 4);
 assert.equal(ritmoDe(yo, [nuevo(2, 309, true)], 80_000), 0);
});

test('quien está sin ver nada no entra en la cuenta', () => {
 assert.equal(ritmoDe(nuevo(1, 10), [{ ...nuevo(2, 10), cuadros: [] }], 0), 0);
 assert.equal(ritmoDe({ ...nuevo(1, 10), cuadros: [] }, [nuevo(2, 10)], 0), 0);
});

test('al llegar alguien se avisa a los dos, y ve dónde está el otro', () => {
 const a = nuevo(1, 10), b = nuevo(2, 50);
 assert.deepEqual(repartir([a], 0), []);
 assert.deepEqual(repartir([a, b], 0), [{ a: 1, m: { t: 'ritmo', cada: 2 } }, { a: 2, m: { t: 'ritmo', cada: 2 } }]);
 assert.deepEqual(mover([a, b], a, tramo(12), 0), [{ a: 2, m: { t: 'ruta', quien: 1, tramo: tramo(12) } }]);
 const c = nuevo(3, 60), r = repartir([a, b, c], 0);
 assert.deepEqual(para(r, 3), [{ t: 'ritmo', cada: 2 }, { t: 'ruta', quien: 1, tramo: tramo(12) }]);
 assert.deepEqual(repartir([a, b, c], 0), []); // sin cambios, nada
});

test('de una ruta se guarda solo la última muestra', () => {
 const a = nuevo(1, 10), b = nuevo(2, 50);
 repartir([a, b], 0);
 mover([a, b], a, [...tramo(12, 0), ...tramo(14, 100)], 0);
 assert.deepEqual(a.donde, tramo(14, 100));
});

test('al alejarse o irse se dice, y quien se queda solo deja de mandar', () => {
 const a = nuevo(1, 10, true), b = nuevo(2, 50, true), c = nuevo(3, 60, true);
 repartir([a, b, c], 0);
 assert.deepEqual(repartir([a, b], 0), [{ a: 1, m: { t: 'sefue', quien: 3 } }, { a: 2, m: { t: 'sefue', quien: 3 } }]);
 b.cuadros = alrededor([900, 10]);
 const r = repartir([a, b], 0);
 for (const [yo, otro] of [[1, 2], [2, 1]]) assert.deepEqual(para(r, yo), [{ t: 'ritmo', cada: 0 }, { t: 'sefue', quien: otro }]);
 assert.equal(a.donde, null); // parado de contar, ya no se sabe dónde está
});

test('al 80 % del cupo se apagan los muñecos', () => {
 const a = nuevo(1, 10, true), b = nuevo(2, 50, true);
 repartir([a, b], 0);
 assert.deepEqual(para(repartir([a, b], 80_000), 1), [{ t: 'ritmo', cada: 0 }, { t: 'sefue', quien: 2 }]);
 assert.deepEqual(mover([a, b], a, tramo(12), 80_001), []); // la que venía de camino
 assert.equal(repartir([a, b], 0).length, 2);               // al día siguiente vuelven
});

test('al despertar, con solo lo guardado, sigue igual', () => {
 const todos = [nuevo(1, 10), nuevo(2, 50), nuevo(3, 350, true)];
 repartir(todos, 0);
 mover(todos, todos[0], tramo(12), 0);
 const otra: Presente[] = JSON.parse(JSON.stringify(todos));
 assert.deepEqual(repartir(otra, 0), []);
 assert.deepEqual(mover(otra, otra[1], tramo(40), 0), mover(todos, todos[1], tramo(40), 0));
});
