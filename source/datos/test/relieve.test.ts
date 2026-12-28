import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularRelieve, leerAsc } from '../lib/relieve.ts';
import { compactarZona, expandirZona } from '../lib/compacto.ts';
import type { Punto, Relieve, Zona } from '../lib/tipos.ts';
import { esZona } from '../../src/calle/validar.ts';

/** Una rejilla de 120 × 120 celdas de 5 m con la esquina en (1000, 2000). */
const asc = (h: (e: number, n: number) => number) => ['--wcs', 'Content-Type: application/asc', '', 'ncols        120', 'nrows        120', 'xllcorner    1000.0', 'yllcorner    2000.0', 'cellsize     5.0',
 ...Array.from({ length: 120 }, (_, f) => ' ' + Array.from({ length: 120 }, (_, c) => h(1002.5 + c * 5, 2597.5 - f * 5).toFixed(3)).join(' ')), '--wcs', 'otra parte', '--wcs--'].join('\r\n');
const LIMITE: Punto[] = [[-50, -50], [50, -50], [50, 50], [-50, 50]];
const VACIA: Zona = { version: 1, id: 'z', nombre: 'Z', origen: [1300, 2300], limite: LIMITE, edificios: [], calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [] };

test('leerAsc: la rejilla dentro de la respuesta del servicio; un error del servicio no pasa', () => {
 assert.equal(leerAsc(asc(() => 650)).alturas.length, 14400);
 assert.throws(() => leerAsc('<ows:ExceptionReport/>'), /no trae/);
 assert.throws(() => leerAsc(asc(() => -9999)), /imposibles/);
});
test('calcularRelieve: el norte es −z y el este +x, y una cuesta sale con su pendiente', () => {
 const r = calcularRelieve(leerAsc(asc((e, n) => 650 + (e - 1300) * 0.05 + (n - 2300) * 0.1)), [1300, 2300], LIMITE);
 const cota = (x: number, z: number) => r.cotas[((z - r.z0) / r.paso) * r.columnas + (x - r.x0) / r.paso] / 100;
 assert.ok(Math.abs(cota(40, 0) - cota(0, 0) - 2) < 0.03);
 assert.ok(Math.abs(cota(0, -40) - cota(0, 0) - 4) < 0.03);
});
const en = (r: Relieve) => (x: number, z: number) => r.cotas[((z - r.z0) / r.paso) * r.columnas + (x - r.x0) / r.paso] / 100 + r.nivel;
test('calcularRelieve: una cuesta fuerte y corta no se aplana, y hay un punto por vértice de las caras', () => {
 // 12 % durante 40 m entre dos llanos: con el suavizado de 20 m de antes se quedaba en el 8 %.
 const r = calcularRelieve(leerAsc(asc(e => 650 + 0.12 * Math.max(0, Math.min(40, e - 1280)))), [1300, 2300], LIMITE), h = en(r);
 assert.equal(r.paso, 10);
 assert.ok(Math.abs((h(10, 0) - h(-10, 0)) / 20 - 0.12) < 0.01);
 assert.ok(Math.abs(h(40, 0) - h(-40, 0) - 4.8) < 0.15);
});
test('calcularRelieve: un hoyo pequeño y cerrado (una boca de metro) no hunde la acera; una vaguada, que desagua, se queda', () => {
 const hoyo = en(calcularRelieve(leerAsc(asc((e, n) => (Math.abs(e - 1300) < 6 && Math.abs(n - 2300) < 8 ? 646 : 650))), [1300, 2300], LIMITE));
 assert.ok(Math.abs(hoyo(0, 0) - 650) < 0.06);
 const vaguada = en(calcularRelieve(leerAsc(asc((e, n) => 650 + 0.05 * Math.abs(e - 1300) + 0.02 * (n - 2300))), [1300, 2300], LIMITE));
 assert.ok(vaguada(40, 0) - vaguada(0, 0) > 1.7);
});
test('calcularRelieve: el escalón que hay bajo un edificio no llega a la calle', () => {
 // La manzana (x de 5 a 60) está 4 m más alta en la fuente; la calle, a su lado, es llana.
 const planta: Punto[] = [[5, -60], [60, -60], [60, 60], [5, 60], [5, -60]], r = calcularRelieve(leerAsc(asc(e => (e > 1305 && e < 1360 ? 654 : 650))), [1300, 2300], LIMITE, [{ planta }]);
 for (const z of [-40, 0, 40]) {
  for (const x of [-10, 0]) assert.ok(Math.abs(en(r)(x, z) - 650) < 0.15, `${x}, ${z}: ${en(r)(x, z)}`);
  assert.ok((en(r)(0, z) + en(r)(10, z)) / 2 - 650 < 0.4, 'al pie de la fachada'); // la pared está a medio camino entre dos vértices
 }
});
test('calcularRelieve: si la rejilla no cubre la zona, falla', () => assert.throws(() => calcularRelieve(leerAsc(asc(() => 650)), [1300, 2300], [[-400, 0], [0, 0], [0, 9]]), /no cubre/));
test('el relieve se compacta sin pérdidas y se valida; sin él, no aparece', () => {
 const relieve = calcularRelieve(leerAsc(asc((e, n) => 650 + Math.sin(e / 40) * 5 + n / 100)), [1300, 2300], LIMITE), z = { ...VACIA, relieve };
 const c = JSON.parse(JSON.stringify(compactarZona(z)));
 assert.deepEqual(expandirZona(c), z);
 assert.ok(esZona(c));
 assert.ok(!esZona({ ...c, relieve: { ...c.relieve, cotas: c.relieve.cotas.slice(1) } }));
 assert.ok(!('relieve' in expandirZona(compactarZona(VACIA))));
});
