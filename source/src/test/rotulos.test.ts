import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Calle, Punto, Zona } from '../../datos/lib/tipos.ts';
import { cercaDelLimite, crearMundo } from '../calle/mundo.ts';
import { type Cartel, despejado, lineasCartel, sitiosCarteles } from '../calle/rotulos.ts';
import { zonaReal } from './zonaReal.ts';
import { caja4, edificio, ZONA_PRUEBA } from './zonaPrueba.ts';

const carteles = (z: Zona): Cartel[] => { const g = sitiosCarteles(z, crearMundo(z)); for (;;) { const r = g.next(); if (r.done) return r.value; } };
const calle = (nombre: string, eje: Punto[]): Calle => ({ id: nombre, nombre, eje, ancho: 6, sentido: 'doble', peatonal: false });
const lejos = (a: Cartel, b: Cartel) => Math.hypot(a.centro[0] - b.centro[0], a.centro[2] - b.centro[2]);

test('lineasCartel: el tipo de vía arriba y el nombre debajo, en mayúsculas y con tildes', () => {
 for (const [nombre, lineas] of [
  ['Calle del Espíritu Santo', ['CALLE DEL', 'ESPÍRITU SANTO']],
  ['Gran Vía', ['GRAN VÍA']],
  ['Calle Daoíz', ['CALLE', 'DAOÍZ']],
  ['Calle de El Escorial', ['CALLE DE', 'EL ESCORIAL']],
  ['Travesía de la Cruz Verde', ['TRAVESÍA DE LA', 'CRUZ VERDE']],
  ['Corredera Alta de San Pablo', ['CORREDERA ALTA DE', 'SAN PABLO']],
  ['Calle de Loreto Prado y Enrique Chicote', ['CALLE DE', 'LORETO PRADO Y', 'ENRIQUE CHICOTE']],
  ['Duque de Liria', ['DUQUE DE LIRIA']],
 ] as [string, string[]][]) assert.deepEqual(lineasCartel(nombre), lineas, nombre);
});

// Una calle de este a oeste con manzanas a los dos lados y bocacalles en x = 100, 200, 300 y 400.
const manzanas = [0, 100, 200, 300, 400].flatMap(x => [edificio(`n${x}`, caja4(x + 4, -30, x + 96, -4)), edificio(`s${x}`, caja4(x + 4, 4, x + 96, 30))]);
const larga = (hasta: number): Zona => ({ ...ZONA_PRUEBA, limite: caja4(-10, -50, 510, 50), edificios: manzanas,
 calles: [calle('Calle Mayor', [[0, 0], [100, 0], [200, 0], [300, 0], [400, 0], [500, 0]].filter(p => p[0] <= hasta) as Punto[]),
  ...[100, 200, 300, 400].map(x => calle(`Calle ${x}`, [[x, -40], [x, 0], [x, 40]])), calle('', [[0, 45], [500, 45]])] });

test('sitiosCarteles: una calle larga lleva uno en cada extremo y otros en cruces, a 150 m o más', () => {
 const c = carteles(larga(500)).filter(x => x.nombre === 'Calle Mayor');
 const xs = c.map(x => x.centro[0]).sort((a, b) => a - b);
 assert.ok(xs[0] < 6 && xs.at(-1)! > 493, String(xs));
 assert.ok(xs.length >= 3, String(xs));
 for (const x of xs.slice(1, -1)) assert.ok([100, 200, 300, 400].some(k => Math.abs(x - k) < 6), `junto a la esquina: ${x}`);
 for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= 140, String(xs));
 for (const x of c) assert.ok(Math.abs(x.normal[1]) > 0.99, 'en la fachada de su calle');
});
test('sitiosCarteles: una calle corta, solo los dos extremos; sin nombre, ninguno', () => {
 const c = carteles(larga(200));
 assert.equal(c.filter(x => x.nombre === 'Calle Mayor').length, 2);
 assert.equal(c.filter(x => !x.nombre).length, 0);
});
test('sitiosCarteles: sin fachadas, o demasiado bajas, no hay carteles', () => {
 assert.deepEqual(carteles({ ...larga(500), edificios: [] }), []);
 assert.deepEqual(carteles({ ...larga(500), edificios: manzanas.map(e => ({ ...e, altura: 3 })) }), []);
});

test('Malasaña: casi todas las calles tienen cartel, despejado, a 3 m de la acera y sin pisar otro', () => {
 const z = zonaReal();
 const m = crearMundo(z), g = sitiosCarteles(z, m);
 let c: Cartel[] = [];
 for (;;) { const r = g.next(); if (r.done) { c = r.value; break; } }
 const con = new Set(c.map(x => x.nombre));
 // Las que solo asoman por el borde del barrio, o no llegan a él, pueden quedarse sin cartel.
 const dentro = [...new Set(z.calles.map(x => x.nombre).filter(Boolean))].filter(n => z.calles.filter(x => x.nombre === n).flatMap(x => x.eje).filter(p => cercaDelLimite(m, p)).length >= 2);
 const sin = dentro.filter(n => !con.has(n));
 assert.ok(sin.length <= dentro.length * 0.05, `sin cartel: ${sin.join(', ')}`);
 assert.ok(c.length > 250 && c.length < 400, String(c.length));
 for (const [i, x] of c.entries()) {
  assert.ok(despejado(m, x), `${x.nombre} tapado`);
  assert.ok(Math.abs(x.centro[1] - m.terreno.cota(x.centro[0], x.centro[2]) - 3) < 0.1, `${x.nombre} a su altura`);
  for (const y of c.slice(i + 1)) assert.ok(lejos(x, y) >= 1.2, `${x.nombre} pisa ${y.nombre}`);
 }
});
