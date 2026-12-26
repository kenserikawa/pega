import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto, Semaforo } from '../lib/tipos.ts';
import type { NodoSemaforo } from '../lib/osm.ts';
import { mismoAngulo } from '../lib/geo.ts';
import { colocarSemaforos } from '../lib/pegables.ts';

const LIMITE: Punto[] = [[-100, -100], [100, -100], [100, 100], [-100, 100], [-100, -100]];
const CRUCES = [{ id: 1071, p: [2, 2] as Punto }];
const nodos = (sentido: NodoSemaforo['sentido'], p: Punto = [0, 0]): NodoSemaforo[] => [
 { nodo: 7, p, clase: 'coches', t: [1, 0], ancho: 6, sentido },
 { nodo: 7, p, clase: 'peatones', t: [1, 0], ancho: 6, sentido },
];
const en = (lista: Semaforo[], p: Punto) => lista.find(s => s.p[0] === p[0] && s.p[1] === p[1]);
const rumbo = (r: number | null, esperado: number) => assert.ok(r !== null && mismoAngulo(r, esperado), `rumbo ${r}, esperado ${esperado}`);

test('sentido único: poste fusionado de coches y peatones y otro solo de peatones', () => {
 const lista = colocarSemaforos(nodos('unico'), CRUCES, LIMITE);
 assert.equal(lista.length, 2);
 const a = en(lista, [0, 3.4])!, b = en(lista, [0, -3.4])!;
 rumbo(a.coches, -Math.PI / 2); rumbo(a.peatones, Math.PI);
 assert.equal(a.pulsador, true); assert.equal(a.cruce, 1071); assert.equal(a.posicion, 'aproximada');
 rumbo(b.peatones, 0); assert.equal(b.coches, null);
});
test('doble sentido: el semáforo del sentido contrario se fusiona con el otro poste de peatones', () => {
 const lista = colocarSemaforos(nodos('doble'), CRUCES, LIMITE);
 assert.equal(lista.length, 2);
 const b = en(lista, [0, -3.4])!;
 rumbo(b.peatones, 0); rumbo(b.coches, Math.PI / 2);
});
test('ids estables por nodo y papel del poste (p1, p2, c1, c2)', () => assert.deepEqual(colocarSemaforos(nodos('unico'), CRUCES, LIMITE).map(s => s.id).sort(), ['semaforo:osm7-p1', 'semaforo:osm7-p2']));
test('sin cruce del Ayuntamiento a menos de 40 m: cruce null', () => {
 for (const s of colocarSemaforos(nodos('unico'), [{ id: 5, p: [0, 53.4] }], LIMITE)) assert.equal(s.cruce, null);
});
test('un poste que cae fuera del límite no aparece', () => {
 const lista = colocarSemaforos([{ nodo: 8, p: [0, 98], clase: 'peatones', t: [1, 0], ancho: 6, sentido: 'unico' }], CRUCES, LIMITE);
 assert.deepEqual(lista.map(s => s.p), [[0, 94.6]]);
});
