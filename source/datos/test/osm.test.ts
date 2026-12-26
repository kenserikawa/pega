import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../lib/tipos.ts';
import { type Osm, limiteBarrio, callesOsm, semaforosOsm } from '../lib/osm.ts';

// 0 − lat en vez de −lat para no producir −0 cuando lat es 0.
const a = (lon: number, lat: number): Punto => [lon, 0 - lat];

const OSM: Osm = { elements: [
 { type: 'node', id: 1, lon: 0, lat: 0 },
 { type: 'node', id: 2, lon: 10, lat: 0, tags: { highway: 'traffic_signals', crossing: 'traffic_signals' } },
 { type: 'node', id: 3, lon: 0, lat: -10 },
 { type: 'node', id: 4, lon: 10, lat: -10, tags: { crossing: 'traffic_signals' } },
 { type: 'way', id: 100, nodes: [1, 2], tags: { highway: 'residential', oneway: '-1', name: 'Calle de Prueba' } },
 { type: 'way', id: 101, nodes: [3, 4], tags: { highway: 'footway' } },
 { type: 'way', id: 200, nodes: [2, 4] },
 { type: 'way', id: 201, nodes: [3, 1] },
 { type: 'way', id: 202, nodes: [1, 2] },
 { type: 'way', id: 203, nodes: [4, 3] },
 { type: 'relation', id: 9, members: [{ type: 'way', ref: 200, role: 'outer' }, { type: 'way', ref: 201, role: 'outer' }, { type: 'way', ref: 202, role: 'outer' }, { type: 'way', ref: 203, role: 'outer' }], tags: { boundary: 'administrative' } },
] };

test('calle con oneway=-1: sentido único con el eje invertido', () => {
 const calles = callesOsm(OSM, a);
 assert.equal(calles.length, 1);
 assert.deepEqual(calles[0], { id: 'osm:100', nombre: 'Calle de Prueba', eje: [[10, 0], [0, 0]], ancho: 6, sentido: 'unico', peatonal: false });
});
test('las aceras (footway) se descartan', () => assert.ok(!callesOsm(OSM, a).some(c => c.id === 'osm:101')));
test('nodo con semáforo de coches y de peatones da dos entradas con la dirección del eje', () => {
 const nodos = semaforosOsm(OSM, callesOsm(OSM, a), a);
 assert.deepEqual(nodos, [
  { nodo: 2, p: [10, 0], clase: 'coches', t: [-1, 0], ancho: 6, sentido: 'unico' },
  { nodo: 2, p: [10, 0], clase: 'peatones', t: [-1, 0], ancho: 6, sentido: 'unico' },
 ]);
});
test('un semáforo fuera de las calles conservadas se descarta', () => assert.ok(!semaforosOsm(OSM, callesOsm(OSM, a), a).some(n => n.nodo === 4)));
test('límite: une los miembros outer en un anillo cerrado', () => {
 const l = limiteBarrio(OSM, 9, a);
 assert.equal(l.length, 5);
 assert.deepEqual(l[0], l[l.length - 1]);
 assert.deepEqual(new Set(l.map(p => p.join())), new Set(['0,0', '10,0', '10,10', '0,10']));
});
