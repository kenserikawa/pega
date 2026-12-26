// Desde el aire se acerca hasta 150 m hacia el punto bajo el ratón o los dedos, y al alejarse la vista se recentra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Aire, type Caja, acercarHacia, cruceMasCercano, limitarCentro, vistaMovida, zoomMinimo } from '../calle/aire.ts';

const C: Caja = [[-500, -500], [500, 500]];
const D = 1000; // distancia de la vista inicial: zoom mínimo 0,15
const aire = (zoom: number, centro: [number, number], giro = 0): Aire => ({ giro, zoom, centro });
const cerca = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test('zoomMinimo: 150 m sea cual sea la vista inicial, nunca más de 1', () => {
 assert.ok(cerca(zoomMinimo(1000), 0.15));
 assert.ok(cerca(zoomMinimo(2500), 0.06));
 assert.equal(zoomMinimo(100), 1);
});
test('acercar sin punto: hacia el centro, entre el mínimo y 1,6', () => {
 const a = acercarHacia(aire(1, [0, 0], 0.3), 0.01, null, C, D);
 assert.ok(cerca(a.zoom, 0.15), String(a.zoom));
 assert.deepEqual(a.centro, [0, 0]);
 assert.equal(a.giro, 0.3);
 assert.equal(acercarHacia(aire(1, [0, 0]), 100, null, C, D).zoom, 1.6);
});
test('acercar hacia un punto: ese punto se queda quieto', () => {
 const a = acercarHacia(aire(1, [0, 0]), 0.5, [200, 100], C, D);
 assert.ok(cerca(a.zoom, 0.5));
 assert.ok(cerca(a.centro[0], 100) && cerca(a.centro[1], 50), `${a.centro}`);
});
test('alejarse recentra: desde la vista inicial hacia fuera, centrado', () => {
 const a = acercarHacia(aire(0.2, [400, 0]), 5, [400, 0], C, D);
 assert.ok(cerca(a.zoom, 1));
 assert.deepEqual(a.centro, [0, 0]);
});
test('a medio camino, el centro puede apartarse en proporción', () => {
 const a = acercarHacia(aire(0.15, [480, 0]), 2, null, C, D);
 assert.ok(cerca(a.zoom, 0.3));
 assert.ok(cerca(a.centro[0], (500 * 0.7) / 0.85), String(a.centro[0]));
 assert.equal(a.centro[1], 0);
});
test('hacia un punto fuera del barrio no sale de la caja', () => {
 let a = aire(1, [0, 0]);
 for (let i = 0; i < 10; i++) a = acercarHacia(a, 0.8, [2000, 0], C, D);
 assert.ok(a.centro[0] <= 500, `${a.centro}`);
 assert.ok(a.zoom >= 0.15, String(a.zoom));
});
test('con zoom mínimo 1 (pantalla diminuta) siempre centrado', () => {
 assert.deepEqual(limitarCentro([300, 300], 1, 1, C), [0, 0]);
});

// Con la vista acercada, «Bajar a la calle» baja al cruce más cercano a lo que se mira.
test('cruceMasCercano: el más próximo, aunque esté lejos; sin cruces, ninguno', () => {
 const cruces = [{ id: 1, p: [0, 0] as [number, number] }, { id: 2, p: [100, 0] as [number, number] }];
 assert.equal(cruceMasCercano(cruces, [80, 10])?.id, 2);
 assert.equal(cruceMasCercano([], [80, 10]), null);
 assert.equal(cruceMasCercano([{ id: 3, p: [900, 0] as [number, number] }], [0, 0])?.id, 3);
});
test('vistaMovida: solo si el centro mirado se ha apartado más de 1 m del centro del barrio', () => {
 assert.equal(vistaMovida(aire(1, [0, 0]), C), false);
 assert.equal(vistaMovida(aire(0.5, [0.5, 0]), C), false);
 assert.equal(vistaMovida(aire(0.5, [30, 0]), C), true);
});
