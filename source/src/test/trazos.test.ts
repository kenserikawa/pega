import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Calle, Edificio, Punto } from '../../datos/lib/tipos.ts';
import { fachadasACalle, trazosFachada } from '../calle/trazos.ts';

const cuadrado = (l: number): Punto[] => [[0, 0], [l, 0], [l, l], [0, l], [0, 0]];
const edificio = (l: number): Edificio => ({ id: 'catastro:e1', planta: cuadrado(l), plantas: 3, altura: 9.6 });
const CALLE: Calle = { id: 'osm:1', nombre: 'Prueba', eje: [[-50, -8], [60, -8]], ancho: 6, sentido: 'doble', peatonal: false };

test('fachadasACalle: solo la pared que mira a la calle', () => {
 const f = fachadasACalle([edificio(9.6)], [CALLE]);
 assert.equal(f.length, 1);
 assert.ok(Math.abs(f[0].normal[0]) < 1e-9 && Math.abs(f[0].normal[1] + 1) < 1e-9, `normal ${f[0].normal}`);
 assert.ok(Math.abs(f[0].a[1]) < 1e-9 && Math.abs(f[0].b[1]) < 1e-9);
 assert.equal(f[0].plantas, 3);
});
test('trazosFachada: 3 vanos con puerta o escaparate y dos plantas de ventanas y balcones', () => {
 const [f] = fachadasACalle([edificio(9.6)], [CALLE]);
 const segmentos = trazosFachada(f).length / 6;
 assert.ok(segmentos >= 48 && segmentos <= 51, `${segmentos} segmentos`);
 for (let i = 2; i < trazosFachada(f).length; i += 3) assert.ok(Math.abs(trazosFachada(f)[i] + 0.03) < 1e-9, 'a 3 cm por fuera de la pared');
});
test('trazosFachada: misma fachada, mismos trazos', () => {
 const [f] = fachadasACalle([edificio(9.6)], [CALLE]);
 assert.deepEqual(trazosFachada(f), trazosFachada(f));
});
test('fachadasACalle: paredes de menos de 2,5 m no cuentan', () => assert.equal(fachadasACalle([edificio(2)], [CALLE]).length, 0));
