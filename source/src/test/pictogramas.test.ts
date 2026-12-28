// Ejecutar: node --test --experimental-strip-types src/test/pictogramas.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIPOS_LOCAL } from '../../datos/lib/vida.ts';
import { UV_BLANCO } from '../calle/mobiliario.ts';
import { ATLAS_PICTOS, tipoDeLocal, uvPictograma, uvRayas } from '../calle/pictogramas.ts';

type Caja = [number, number, number, number];
const seTocan = (a: Caja, b: Caja) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

test('uvPictograma: cada tipo tiene su celda dentro de la textura, sin pisar a otra, y la última es la blanca', () => {
 assert.deepEqual(ATLAS_PICTOS, { columnas: 4, filas: 4, celda: 64 });
 const celdas: Caja[] = [...TIPOS_LOCAL.map(t => uvPictograma(t)), uvPictograma(null), uvRayas(2.4)];
 celdas.forEach((c, i) => {
  assert.ok(c[0] >= 0 && c[1] >= 0 && c[2] <= 1 && c[3] <= 1 && c[0] < c[2] && c[1] < c[3], `celda ${i}: ${c}`);
  assert.ok(c[2] - c[0] <= 1 / 4 && c[3] - c[1] <= 1 / 4, 'cabe en su celda');
  for (let j = 0; j < i; j++) assert.ok(!seTocan(c, celdas[j]), `las celdas ${j} e ${i} se pisan`);
 });
 const blanca = uvPictograma(null);
 assert.ok(blanca[0] >= 3 / 4 && blanca[3] <= 1 / 4, 'la última: abajo a la derecha');
 assert.deepEqual(UV_BLANCO, [(blanca[0] + blanca[2]) / 2, (blanca[1] + blanca[3]) / 2], 'lo que no lleva dibujo apunta a su centro');
});

test('uvRayas: un toldo más estrecho lleva menos rayas, del mismo ancho', () => {
 const entero = uvRayas(2.4), medio = uvRayas(1.2);
 assert.equal(medio[0], entero[0]);
 assert.ok(Math.abs((medio[2] - medio[0]) * 2 - (entero[2] - entero[0])) < 1e-9);
 assert.deepEqual(uvRayas(5), entero, 'nunca se sale de su celda');
});

test('tipoDeLocal: de las etiquetas de OpenStreetMap al tipo de local, o nada si no es un local', () => {
 const casos: [Record<string, string>, string | null][] = [[{ amenity: 'bar' }, 'bar'], [{ amenity: 'pub' }, 'bar'], [{ amenity: 'cafe' }, 'cafe'], [{ amenity: 'ice_cream' }, 'cafe'],
  [{ amenity: 'restaurant' }, 'restaurante'], [{ amenity: 'fast_food' }, 'restaurante'], [{ amenity: 'pharmacy' }, 'farmacia'], [{ shop: 'bakery' }, 'alimentacion'], [{ shop: 'supermarket' }, 'alimentacion'],
  [{ shop: 'convenience' }, 'alimentacion'], [{ shop: 'clothes' }, 'ropa'], [{ shop: 'shoes' }, 'ropa'], [{ shop: 'books' }, 'libros'], [{ shop: 'hairdresser' }, 'peluqueria'], [{ shop: 'bicycle' }, 'tienda'],
  [{ shop: 'yes' }, 'tienda'], [{ amenity: 'bench' }, null], [{ natural: 'tree' }, null], [{}, null]];
 for (const [tags, tipo] of casos) assert.equal(tipoDeLocal(tags), tipo, JSON.stringify(tags));
 assert.equal(tipoDeLocal({ shop: 'vacant' }), null, 'un local vacío no es un comercio');
 assert.equal(tipoDeLocal({ shop: 'no' }), null);
 assert.equal(tipoDeLocal({ amenity: 'bar', shop: 'books' }), 'bar', 'manda lo que se sirve');
});
