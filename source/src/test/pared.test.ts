import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Zona } from '../../datos/lib/tipos.ts';
import { crearMundo, edificiosCerca } from '../calle/mundo.ts';
import { colocar, enMundo, SEPARACION, sitioTocado, tramoDe, tramos } from '../calle/pared.ts';

const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
 limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [
  { id: 'e', planta: [[50, 50], [60, 50], [60, 60], [50, 60], [50, 50]], plantas: 3, altura: 9.6 },
  { id: 'corto', planta: [[100, 100], [100.5, 100], [100.5, 110], [100, 110], [100, 100]], plantas: 3, altura: 9.6 },
 ],
 calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [],
};
const E = ZONA.edificios[0];
const M = crearMundo(ZONA);

test('tramos: cuatro lados con la normal hacia fuera', () => {
 const t = tramos(E);
 assert.equal(t.length, 4);
 assert.deepEqual([t[0].a, t[0].b, t[0].normal, t[0].largo, t[0].indice], [[50, 50], [60, 50], [0, -1], 10, 0]);
 assert.deepEqual(t[1].normal, [1, 0]);
});
test('colocar: se corre hasta caber en el tramo y entre 0,5 y 2,5 m', () => {
 const t = tramos(E)[0];
 assert.deepEqual(colocar(t, 0.1, 0.3), { s: 0.35, y: 0.8 });
 assert.deepEqual(colocar(t, 9.9, 2.4), { s: 9.65, y: 2.2 });
 assert.deepEqual(colocar(t, 5, 1.5), { s: 5, y: 1.5 });
});
test('colocar: en un tramo de menos de 70 cm no cabe; en uno de 70 cm, justo', () => {
 assert.equal(colocar({ ...tramos(E)[0], largo: 0.69 }, 0.3, 1.5), null);
 assert.deepEqual(colocar({ ...tramos(E)[0], largo: 0.7 }, 0.1, 1.5), { s: 0.35, y: 1.5 });
});
test('sitioTocado: la pared de al lado', () => {
 const r = sitioTocado(M, [55, 48], [55, 1.5, 50], [0, -1]);
 assert.ok(r && typeof r === 'object');
 assert.deepEqual([r.tramo.edificio, r.tramo.indice, r.s, r.y], ['e', 0, 5, 1.5]);
});
test('sitioTocado: a más de 4 m, lejos', () => assert.equal(sitioTocado(M, [55, 45], [55, 1.5, 50], [0, -1]), 'lejos'));
test('sitioTocado: un tramo de 50 cm, no cabe', () => assert.equal(sitioTocado(M, [100.25, 99], [100.25, 1.5, 100], [0, -1]), 'no-cabe'));
test('sitioTocado: la pared larga del edificio estrecho sí cabe', () => {
 const r = sitioTocado(M, [99, 105], [100, 1.5, 105], [-1, 0]);
 assert.ok(r && typeof r === 'object');
 assert.deepEqual([r.tramo.edificio, r.tramo.indice], ['corto', 3]);
});
test('sitioTocado: lejos de toda pared o con la normal al revés, nada', () => {
 assert.equal(sitioTocado(M, [55, 46], [55, 1.5, 47], [0, -1]), null);
 assert.equal(sitioTocado(M, [55, 48], [55, 1.5, 50], [0, 1]), null);
});
test('tramoDe: existe, edificio desconocido o índice fuera', () => {
 const porId = new Map(ZONA.edificios.map(e => [e.id, e]));
 assert.equal(tramoDe(porId, 'e', 2)?.indice, 2);
 assert.equal(tramoDe(porId, 'x', 0), null);
 assert.equal(tramoDe(porId, 'e', 4), null);
});
test('enMundo: centro por fuera de la pared', () => {
 const r = enMundo(tramos(E)[0], 5, 1.5, SEPARACION);
 assert.deepEqual(r.normal, [0, -1]);
 assert.ok(Math.abs(r.centro[0] - 55) < 1e-9 && r.centro[1] === 1.5 && Math.abs(r.centro[2] - 49.965) < 1e-9);
});
test('edificiosCerca: el edificio de la pared, sin repetir', () => {
 assert.deepEqual(edificiosCerca(M, [60, 55]).map(e => e.id), ['e']);
});
