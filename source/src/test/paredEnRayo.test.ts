// La pared a la que se mira, calculada solo con los edificios de alrededor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { crearMundo } from '../calle/mundo.ts';
import { paredEnRayo } from '../calle/pared.ts';
import { ZONA_PRUEBA, caja4, edificio } from './zonaPrueba.ts';

const M = crearMundo(ZONA_PRUEBA), P: Punto = [55, 47];
const hacia = (m = M, desde: Punto, y: number, meta: [number, number, number]) => {
 const v = [meta[0] - desde[0], meta[1] - y, meta[2] - desde[1]], l = Math.hypot(...v);
 return paredEnRayo(m, P, { origen: [desde[0], y, desde[1]], dir: [v[0] / l, v[1] / l, v[2] / l] });
};

test('da en la fachada de delante, con su distancia, su punto y su normal', () => {
 const r = hacia(M, [55, 45], 1.5, [55, 1.5, 50])!;
 assert.ok(Math.abs(r.distancia - 5) < 1e-9);
 assert.deepEqual(r.punto.map(x => Math.round(x * 1e6) / 1e6), [55, 1.5, 50]); assert.deepEqual(r.normal, [0, -1]);
});
test('no da por encima del tejado, por un lado, de espaldas ni lejos', () => {
 assert.equal(hacia(M, [55, 45], 1.5, [55, 10, 50]), null);
 assert.equal(hacia(M, [55, 45], 1.5, [61, 1.5, 50]), null);
 assert.equal(hacia(M, [55, 45], 1.5, [55, 1.5, 40]), null);
 const lejos = crearMundo({ ...ZONA_PRUEBA, edificios: [edificio('l', caja4(50, 150, 60, 160))] });
 assert.equal(hacia(lejos, [55, 45], 1.5, [55, 1.5, 150]), null);
});
test('de dos paredes, la más cercana', () => {
 const m = crearMundo({ ...ZONA_PRUEBA, edificios: [...ZONA_PRUEBA.edificios, edificio('x', caja4(54, 48, 56, 49))] });
 assert.equal(hacia(m, [55, 45], 1.5, [55, 1.5, 50])!.punto[2], 48);
});
