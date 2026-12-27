import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Zona } from '../../datos/lib/tipos.ts';
import { crearMundo, edificiosCerca } from '../calle/mundo.ts';
import { colocar, enMundo, LADO, SEPARACION, sitioTocado, tramoDe, tramos } from '../calle/pared.ts';
import { ANCHO_TRAZO, FUERA } from '../calle/trazos.ts';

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
 assert.ok(Math.abs(r.centro[0] - 55) < 1e-9 && r.centro[1] === 1.5 && Math.abs(r.centro[2] - (50 - SEPARACION)) < 1e-9);
});
test('edificiosCerca: el edificio de la pared, sin repetir', () => {
 assert.deepEqual(edificiosCerca(M, [60, 55]).map(e => e.id), ['e']);
});

// Vecinos que tapan por delante parte de las paredes de 'e' (en el catastro hay muchas esquinas así).
const ZONA2: Zona = {
 ...ZONA,
 edificios: [
  ZONA.edificios[0],
  // Tapa el tramo 0 (z = 50, fuera es z < 50) desde x = 57 y sale 3 m hacia la calle.
  { id: 'delante', planta: [[57, 47], [62, 47], [62, 50.5], [57, 50.5], [57, 47]], plantas: 3, altura: 9.6 },
  // Dos que dejan entre sí un hueco de 50 cm en el tramo 2 (z = 60, fuera es z > 60).
  { id: 'izq', planta: [[50, 59.5], [54.75, 59.5], [54.75, 63], [50, 63], [50, 59.5]], plantas: 3, altura: 9.6 },
  { id: 'der', planta: [[55.25, 59.5], [60, 59.5], [60, 63], [55.25, 63], [55.25, 59.5]], plantas: 3, altura: 9.6 },
 ],
};
const M2 = crearMundo(ZONA2);
test('sitioTocado: junto a un edificio que tapa la pared, el póster se corre hasta quedar entero a la vista', () => {
 const r = sitioTocado(M2, [56.5, 48], [56.9, 1.5, 50], [0, -1]);
 assert.ok(r && typeof r === 'object');
 // El vecino empieza en x = 57 (s = 7): el borde derecho del póster queda antes, con margen.
 assert.ok(r.s + LADO / 2 <= 7 - 0.02 && r.s >= 6.5, `${r.s}`);
});
test('sitioTocado: en un hueco de 50 cm entre dos edificios que tapan la pared, tapada', () => {
 assert.equal(sitioTocado(M2, [55, 62], [55, 1.5, 60], [0, 1]), 'tapada');
});
test('sitioTocado: lejos de los vecinos no se corre', () => {
 const r = sitioTocado(M2, [53, 48], [53, 1.5, 50], [0, -1]);
 assert.ok(r && typeof r === 'object');
 assert.equal(r.s, 3);
});
test('el póster queda por fuera de los trazos de la fachada aunque se mire de lado', () => {
 // Los trazos miran a la cámara y tienen ANCHO_TRAZO en unidades del mundo: de lado, su borde sale hasta FUERA + ANCHO_TRAZO/2.
 assert.ok(SEPARACION >= FUERA + ANCHO_TRAZO / 2 + 0.005, `${SEPARACION}`);
});
test('sitioTocado: una lámina de otro edificio a 2 cm por delante de la pared también la tapa (el papel va más fuera)', () => {
 // En el catastro hay partes finas separadas de la pared por una rendija: a 1 cm no hay nada, a 6 cm sí.
 const z: Zona = { ...ZONA, edificios: [ZONA.edificios[0], { id: 'lamina', planta: [[57, 49.88], [62, 49.88], [62, 49.98], [57, 49.98], [57, 49.88]], plantas: 3, altura: 9.6 }] };
 const r = sitioTocado(crearMundo(z), [56.5, 48], [56.9, 1.5, 50], [0, -1]);
 assert.ok(r && typeof r === 'object');
 assert.ok(r.s + LADO / 2 <= 7 - 0.02, `${r.s}`);
});
test('sitioTocado: distingue la pared tapada por otro edificio de la que es estrecha', () => {
 const z: Zona = { ...ZONA, edificios: [ZONA.edificios[0], { id: 'lamina', planta: [[52, 49.88], [58, 49.88], [58, 49.98], [52, 49.98], [52, 49.88]], plantas: 3, altura: 9.6 }] };
 assert.equal(sitioTocado(crearMundo(z), [55, 48], [55, 1.5, 50], [0, -1]), 'tapada');
 assert.equal(sitioTocado(M, [100.25, 99], [100.25, 1.5, 100], [0, -1]), 'no-cabe');
});
