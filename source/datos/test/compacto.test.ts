// Fichero de zona compacto (versión 2): sin pérdidas, más pequeño y aceptado por la web junto a la versión 1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import type { Zona } from '../lib/tipos.ts';
import { compactarZona, expandirZona, redondearAngulos } from '../lib/compacto.ts';
import { esZona } from '../../src/calle/validar.ts';

const real = expandirZona(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana.json', import.meta.url), 'utf8')));

test('expandir(compactar(z)) es exactamente z, con la zona real', () => {
 const c = compactarZona(real);
 assert.equal(c.version, 2);
 assert.deepEqual(expandirZona(JSON.parse(JSON.stringify(c))), real);
});

test('compactar guarda cada edificio en decímetros, sin el vértice de cierre, y los ids con lo que comparten con el anterior', () => {
 const z: Zona = { ...real, edificios: [
  { id: 'catastro:AB12_part1', planta: [[1.5, -2], [3, -2.1], [3, 4], [1.5, -2]], plantas: 3, altura: 9.6 },
  { id: 'catastro:AB12_part2', planta: [[10, 10], [11, 10], [11, 11], [10, 10]], plantas: 1, altura: 3.2 },
 ] };
 const c = compactarZona(z);
 assert.deepEqual(c.edificios, [[3, 15, -20, 15, -1, 0, 61], [1, 100, 100, 10, 0, 0, 10]]);
 assert.deepEqual(c.idsEdificios, [[0, 18], ['catastro:AB12_part1', '2']]);
 assert.deepEqual(expandirZona(c), z);
});

test('compactar se niega si una coordenada tiene más de un decimal o la altura no es plantas × 3,2', () => {
 const base = real.edificios[0];
 assert.throws(() => compactarZona({ ...real, edificios: [{ ...base, planta: [[0.25, 0], [1, 0], [1, 1], [0.25, 0]] }] }), /decímetro/);
 assert.throws(() => compactarZona({ ...real, edificios: [{ ...base, altura: base.altura + 1 }] }), /altura/);
 assert.throws(() => compactarZona({ ...real, edificios: [{ ...base, planta: [[0, 0], [1, 0], [1, 1], [0, 1]] }] }), /cerrad/);
});

test('la versión 1 pasa tal cual', () => {
 const v1 = { ...real };
 assert.equal(expandirZona(v1), v1);
});

test('esZona acepta las versiones 1 y 2 y rechaza otras', () => {
 assert.equal(esZona(real), true);
 assert.equal(esZona(JSON.parse(JSON.stringify(compactarZona(real)))), true);
 assert.equal(esZona({ ...real, version: 3 }), false);
 assert.equal(esZona({ ...compactarZona(real), idsEdificios: [[1], []] }), false);
 assert.equal(esZona({ ...compactarZona(real), edificios: [[3, 1, 2]], idsEdificios: [[0], ['a']] }), false);
 assert.equal(esZona({ ...compactarZona(real), edificios: [[3, 1, 2, 3, 4, 5, 0.5]], idsEdificios: [[0], ['a']] }), false);
});

test('el fichero real compacto ocupa menos de 310 KB con gzip', () => {
 const bytes = gzipSync(readFileSync(new URL('../../../assets/zonas/malasana.json', import.meta.url)), { level: 9 }).length;
 assert.ok(bytes < 310 * 1024, `${bytes} bytes`);
 console.log(`# malasana.json: ${(bytes / 1024).toFixed(1)} KB con gzip`);
});

test('redondearAngulos: rumbos de señales y semáforos con 6 decimales como mucho, sin mover nada más', () => {
 const r = redondearAngulos(real);
 assert.equal(r.pegables.length, real.pegables.length);
 for (let i = 0; i < r.pegables.length; i++) {
  const a = real.pegables[i], b = r.pegables[i];
  const angulos = (o: typeof a): (number | null)[] => o.tipo === 'senal' ? [o.rumbo] : o.tipo === 'semaforo' ? [o.coches, o.peatones] : [];
  const [x, y] = [angulos(a), angulos(b)];
  for (let k = 0; k < x.length; k++) {
   if (x[k] === null) { assert.equal(y[k], null); continue; }
   assert.ok(Math.abs(x[k]! - y[k]!) <= 5e-7, `${a.id}: ${x[k]} → ${y[k]}`);
   assert.ok(!/\.\d{7,}/.test(String(y[k])), `${a.id}: ${y[k]}`);
  }
  assert.deepEqual({ ...b, rumbo: 0, coches: 0, peatones: 0 }, { ...a, rumbo: 0, coches: 0, peatones: 0 });
 }
 assert.deepEqual({ ...r, pegables: [] }, { ...real, pegables: [] });
});

test('el fichero real no tiene números con más de 6 decimales (los 16 decimales de un ángulo parecen números de tarjeta)', () => {
 const texto = readFileSync(new URL('../../../assets/zonas/malasana.json', import.meta.url), 'utf8');
 assert.equal(texto.match(/\d\.\d{7,}/g)?.length ?? 0, 0);
});

test('las aceras van en decímetros, cada punto respecto al anterior', () => {
 const z: Zona = { ...real, edificios: [], aceras: [[[[0, 0], [10, 0], [10, 10.5]], [[2, 1], [3, 1], [3, 2]]]], peatonales: [] };
 const c = compactarZona(z);
 assert.deepEqual(c.aceras, [[[0, 0, 100, 0, 0, 105], [20, 10, 10, 0, 0, 10]]]);
 assert.deepEqual(expandirZona(c), z);
});
test('un fichero sin aceras (el que puede quedar en la caché) se abre con listas vacías', () => {
 const { aceras: _a, peatonales: _p, ...antes } = compactarZona(real);
 assert.equal(esZona(antes), true);
 const z = expandirZona(antes as ReturnType<typeof compactarZona>);
 assert.deepEqual([z.aceras, z.peatonales], [[], []]);
});
test('esZona rechaza unas aceras que no son listas de anillos', () => {
 for (const aceras of [5, [5], [[]], [[5]], [[[1, 2, 3]]], [[[0, 0, 1, 0, 0, 0.5]]]]) assert.equal(esZona({ ...compactarZona(real), aceras }), false, JSON.stringify(aceras));
});
test('una versión 1 sin aceras también se abre con listas vacías', () => {
 const { aceras: _a, peatonales: _p, ...v1 } = real;
 const z = expandirZona(v1 as Zona);
 assert.deepEqual([z.aceras, z.peatonales], [[], []]);
});
