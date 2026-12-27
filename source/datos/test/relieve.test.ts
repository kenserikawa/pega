import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularRelieve, leerAsc } from '../lib/relieve.ts';
import { compactarZona, expandirZona } from '../lib/compacto.ts';
import type { Punto, Zona } from '../lib/tipos.ts';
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
test('calcularRelieve: los escalones de un metro de la fuente quedan en una cuesta seguida', () => {
 const r = calcularRelieve(leerAsc(asc(e => Math.round(650 + (e - 1300) * 0.04))), [1300, 2300], LIMITE);
 for (let k = 1; k < r.columnas; k++) assert.ok(Math.abs((r.cotas[k] - r.cotas[k - 1]) / 2000 - 0.04) < 0.012);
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
