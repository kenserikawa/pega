import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dentroDePoligono, distanciaASegmento } from '../lib/plano.ts';
import { calcularPrivado } from '../lib/privado.ts';
import { CASILLA, recintoDe, type Valla } from '../lib/recintos.ts';
import type { Punto } from '../lib/tipos.ts';
import { PRIVADO, RECINTOS, VALLAS } from '../../src/calle/recintosMalasana.ts';

const caja = (x0: number, z0: number, x1: number, z1: number): Punto[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
const en = (l: Punto[][][], p: Punto) => l.some(x => dentroDePoligono(p, x));
/** Un patio de 20 × 20 m con tres muros y una valla en diagonal, y una rendija de 0,3 m entre dos muros. */
const EDIFICIOS = [caja(18, 18, 20, 50), caja(20, 18, 40, 20), caja(40, 18, 42, 30), caja(40, 30.3, 42, 50)].map(planta => ({ planta }));
const DIAGONAL: Valla = [[20.2, 40], [39.8, 33]];

test('privado: llega hasta la valla, sin pasarla ni salirse por una rendija', () => {
 const r = calcularPrivado({ limite: caja(0, 0, 60, 60), edificios: EDIFICIOS, aceras: [] }, [DIAGONAL], [[30, 25]], 5);
 assert.equal(r.acera.length, 1);
 assert.deepEqual(r.calzada, []);
 const [a, b] = DIAGONAL, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: Punto = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
 for (let t = 0; t <= 1; t += 0.05) for (const lado of [0.15, -0.15])
  assert.equal(en(r.acera, [a[0] + (b[0] - a[0]) * t + n[0] * lado, a[1] + (b[1] - a[1]) * t + n[1] * lado]), lado < 0, `${t} ${lado}`);
 assert.equal(en(r.acera, [50, 30]), false);
});
test('privado: lo que pisa la calzada va aparte', () => {
 const r = calcularPrivado({ limite: caja(0, 0, 60, 60), edificios: EDIFICIOS, aceras: [[caja(-10, -10, 30, 70).slice(0, -1)]] }, [DIAGONAL], [[30, 25]], 5);
 assert.ok(en(r.acera, [25, 25]) && !en(r.calzada, [25, 25]) && en(r.calzada, [35, 25]) && !en(r.acera, [35, 25]));
});
test('privado de Malasaña: pinta los recintos enteros y nada de la calle', () => {
 const todo = [...PRIVADO.acera, ...PRIVADO.calzada];
 for (const r of RECINTOS) for (const s of r.salidas) assert.equal(en(todo, s), false, String(s));
 let n = 0, fuera = 0;
 for (const r of RECINTOS) for (let j = 1; j < r.filas.length; j += 5) {
  let x = r.x0;
  for (let i = 0; i < r.filas[j].length; i += 2) {
   x += r.filas[j][i];
   for (let k = x + 2; k < x + r.filas[j][i + 1] - 2; k += 4) { n++; if (!en(todo, [k * CASILLA, (r.z0 + j) * CASILLA])) fuera++; }
   x += r.filas[j][i + 1];
  }
 }
 assert.ok(n > 5000 && fuera / n < 0.005, `${fuera} de ${n}`);
 // Y al revés: a cada lado del medio de una valla, coincide con lo que dice el juego.
 for (const [a, b] of VALLAS) for (const s of [0.6, -0.6]) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), p: Punto = [(a[0] + b[0]) / 2 - (b[1] - a[1]) / l * s, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l * s];
  if (VALLAS.some(([c, d]) => distanciaASegmento(p, c, d) < 0.55)) continue;
  if (en(todo, p) !== (recintoDe(RECINTOS, p) !== null)) assert.fail(`${p}: pintado ${en(todo, p)}`);
 }
});
