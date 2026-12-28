import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Calle, Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { cabeCamara, crearMundo, puntoDeAcera } from '../calle/mundo.ts';
import { alReves, enRuta } from '../calle/patrulla.ts';
import { seVe } from '../calle/persecucion.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { zonaReal } from './zonaReal.ts';

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const calle = (id: string, eje: Punto[], peatonal = false): Calle => ({ id, nombre: id, eje, ancho: 6, sentido: 'doble', peatonal });
const zona = (calles: Calle[], edificios: Zona['edificios'] = []): Zona => ({
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0], limite: [[-500, -500], [500, -500], [500, 500], [-500, 500], [-500, -500]],
 edificios, calles, pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [],
});
const ruta = (z: Zona, p: Punto) => { const m = crearMundo(z); return rutaHasta(crearRed(z), m, p); };
const Z = zonaReal(), M = crearMundo(Z), RED = crearRed(Z);

test('ruta: desde aceras de todo el barrio, el coche para cerca y a la vista, por donde cabe y sin huecos', () => {
 let hechas = 0, peatonales = 0;
 for (let k = 0; hechas < 200; k++) {
  const c = Z.calles[(k * 37) % Z.calles.length], i = k % (c.eje.length - 1), a = c.eje[i], b = c.eje[i + 1];
  const p = puntoDeAcera(M, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  if (!p) continue;
  hechas++;
  if (c.peatonal) peatonales++;
  const r = rutaHasta(RED, M, p)!, parada = enRuta(r, r.cruce).p;
  assert.ok(r, `sin ruta en ${c.nombre} ${p}`);
  assert.ok(lejos(parada, p) < 20 && seVe(M, parada, p, 40), `${c.nombre} ${p}: para a ${lejos(parada, p)} m`);
  assert.ok(r.cruce <= AJUSTES.ruta + 0.01 && r.largo - r.cruce <= AJUSTES.ruta + 0.01);
  for (let d = 0; d < r.largo; d += 2) {
   assert.ok(cabeCamara(M, enRuta(r, d).p, -Infinity, 0.9), `${c.nombre}: no cabe en ${enRuta(r, d).p}`);
   assert.ok(lejos(enRuta(r, d).p, enRuta(r, d + 2).p) < 2.01);
  }
 }
 assert.ok(peatonales >= 20, String(peatonales));
});
test('ruta: en San Bernardo con Luna sigue habiendo 120 m a cada lado', () => {
 const r = rutaHasta(RED, M, [81.7, 225.3])!;
 assert.ok(r.largo >= 200 && r.largo <= 241, String(r.largo));
});
test('ruta: en un cruce sigue recto', () => {
 const r = ruta(zona([calle('a', [[-200, 0], [0, 0]]), calle('b', [[0, 0], [200, 0]]), calle('c', [[0, 0], [0, 200]])]), [-50, 3])!;
 assert.ok(r.puntos.every(p => Math.abs(p[1]) < 1e-9), JSON.stringify(r.puntos));
 assert.ok(Math.abs(r.largo - 240) < 1e-6);
});
test('ruta: gira si recto se acaba antes', () => {
 const r = ruta(zona([calle('a', [[-200, 0], [0, 0]]), calle('b', [[0, 0], [20, 0]]), calle('c', [[0, 0], [0, 200]])]), [-50, 3])!;
 assert.ok(Math.abs(r.largo - 240) < 1e-6, String(r.largo));
});
test('ruta: en un callejón, ese lado acaba en el fondo', () => {
 const r = ruta(zona([calle('a', [[-200, 0], [30, 0]])]), [0, 3])!;
 assert.deepEqual([r.cruce, r.largo - r.cruce].map(Math.round).sort((a, b) => a - b), [30, 120]);
});
test('ruta: por una calle demasiado estrecha no entra; para lo más cerca posible', () => {
 const muro = (id: string, x: number, z0: number, z1: number) => ({ id, planta: [[x, z0], [x + 5, z0], [x + 5, z1], [x, z1], [x, z0]] as Punto[], plantas: 3, altura: 9 });
 const z = zona([calle('ancha', [[-200, 0], [0, 0], [200, 0]]), calle('estrecha', [[0, 0], [0, 80]])], [muro('i', -5.8, 5, 80), muro('d', 0.8, 5, 80)]);
 const r = ruta(z, [0, 40])!;
 assert.ok(r.puntos.every(p => p[1] < 6), JSON.stringify(r.puntos));
 assert.ok(lejos(enRuta(r, r.cruce).p, [0, 0]) < 6);
});
test('ruta: sin calles, no hay', () => assert.equal(ruta(zona([]), [0, 0]), null));
test('ruta: marca los tramos peatonales, también al revés', () => {
 const r = ruta(zona([calle('a', [[-200, 0], [0, 0]]), calle('b', [[0, 0], [200, 0]], true)]), [-50, 3])!;
 for (const x of [r, alReves(r)]) {
  assert.equal(x.lentos!.length, x.puntos.length - 1);
  x.lentos!.forEach((l, i) => assert.equal(l, (x.puntos[i][0] + x.puntos[i + 1][0]) / 2 > 0));
 }
});
test('ruta: una calle que acaba a mitad de otra, sin vértice común, también está unida', () => {
 const r = ruta(zona([calle('a', [[-200, 0], [200, 0]]), calle('b', [[3, 0.2], [3, 200]])]), [6, 40])!;
 assert.ok(Math.abs(r.largo - 240) < 1, String(r.largo));
});
test('ruta: desde la Travesía de la Cruz Verde y Muñoz Torrero el coche llega y se va de lejos', () => {
 for (const p of [[92.9, 157.55], [494, 477]] as Punto[]) {
  const r = rutaHasta(RED, M, puntoDeAcera(M, p)!)!;
  assert.ok(Math.max(r.cruce, r.largo - r.cruce) >= 45, `${p}: ${r.cruce} y ${r.largo - r.cruce}`);
 }
});
