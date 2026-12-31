import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { expandirZona } from '../lib/compacto.ts';
import type { Utm } from '../lib/tipos.ts';
import type { Osm } from '../lib/osm.ts';
import type { SenalCruda, FarolaCruda } from '../lib/fuentes.ts';
import { caja, lonLatAUtm } from '../lib/geo.ts';
import { montarZona, PLANTAS_A_MANO, validarZona, vistaPrevia } from '../lib/zona.ts';
import { dentroDePoligono } from '../lib/plano.ts';

// Un cuadrado de unos 100 m en el centro de Madrid como límite del barrio (relación 8815803).
const LON = -3.705, LAT = 40.425, DLON = 0.0006, DLAT = 0.00045;
const esquinas: [number, number][] = [[LON - DLON, LAT - DLAT], [LON + DLON, LAT - DLAT], [LON + DLON, LAT + DLAT], [LON - DLON, LAT + DLAT]];
const OSM: Osm = { elements: [
 ...esquinas.map(([lon, lat], i) => ({ type: 'node' as const, id: i + 1, lon, lat })),
 { type: 'node', id: 10, lon: LON - DLON / 2, lat: LAT },
 { type: 'node', id: 11, lon: LON + DLON / 2, lat: LAT },
 { type: 'way', id: 100, nodes: [1, 2, 3] },
 { type: 'way', id: 101, nodes: [3, 4, 1] },
 { type: 'way', id: 200, nodes: [10, 11], tags: { highway: 'residential', name: 'Calle de Prueba' } },
 { type: 'relation', id: 8815803, members: [{ type: 'way', ref: 101, role: 'outer' }, { type: 'way', ref: 100, role: 'outer' }] },
] };
const C = lonLatAUtm(LON, LAT);
const mas = (de: number, dn: number): Utm => [C[0] + de, C[1] + dn];
const parte = (id: string, centro: Utm) => {
 const [e, n] = centro;
 const anillo = [[e, n], [e + 10, n], [e + 10, n + 10], [e, n + 10], [e, n]].map(p => p.join(' ')).join(' ');
 return `<bu-ext2d:BuildingPart gml:id="ES.SDGC.BU.${id}"><gml:exterior><gml:LinearRing><gml:posList srsDimension="2" count="5">${anillo}</gml:posList></gml:LinearRing></gml:exterior><bu-ext2d:numberOfFloorsAboveGround>4</bu-ext2d:numberOfFloorsAboveGround></bu-ext2d:BuildingPart>`;
};
const SENALES: SenalCruda[] = ['R-101', 'R-400e'].map(codigo => ({ utm: mas(5, 8), alta: '2016-10-07', vigente: true, codigo, descripcion: codigo }));
const FAROLAS: FarolaCruda[] = [{ utm: mas(300, 0), modelo: 'LBE002', luz: 'DESCARGA' }];
const entrada = () => ({ osm: OSM, catastro: [parte('DENTRO_part1', mas(-20, 15)), parte('LEJOS_part1', mas(200, 0))], senales: SENALES, farolas: FAROLAS, cruces: [], descargado: '2026-12-26' });

test('montarZona: solo el edificio cercano, una señal con dos placas y sin la farola de fuera', () => {
 const z = montarZona(entrada());
 assert.equal(z.id, 'malasana');
 assert.deepEqual(z.edificios.map(e => e.id), ['catastro:DENTRO_part1']);
 assert.equal(z.edificios[0].altura, 12.8);
 assert.equal(z.calles.length, 1);
 const senales = z.pegables.filter(p => p.tipo === 'senal');
 assert.equal(senales.length, 1);
 assert.equal(senales[0].tipo === 'senal' && senales[0].placas.length, 2);
 assert.equal(z.pegables.some(p => p.tipo === 'farola'), false);
 assert.equal(z.fuentes.length, 3);
});
test('montarZona: las plantas corregidas a mano mandan sobre las del Catastro', () => {
 const z = montarZona({ ...entrada(), catastro: [parte('0053308VK4705C_part6', mas(-20, 15)), parte('DENTRO_part1', mas(20, 15))] });
 assert.deepEqual(z.edificios.map(e => [e.id, e.plantas, e.altura]), [['catastro:0053308VK4705C_part6', 2, 6.4], ['catastro:DENTRO_part1', 4, 12.8]]);
});
test('El fichero publicado lleva las plantas corregidas a mano', () => {
 const z = expandirZona(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana.json', import.meta.url), 'utf8')));
 for (const [id, plantas] of Object.entries(PLANTAS_A_MANO)) assert.equal(z.edificios.find(e => e.id === id)?.plantas, plantas, id);
});
test('validarZona: sin problemas salvo los tipos de pegable vacíos', () => {
 const problemas = validarZona(montarZona(entrada()));
 assert.deepEqual(problemas.filter(p => !p.startsWith('No hay ningún')), []);
 assert.deepEqual(problemas.filter(p => p.startsWith('No hay ningún')).sort(), ['No hay ningún pegable de tipo farola', 'No hay ningún pegable de tipo semaforo']);
});
test('determinismo: dos montajes dan el mismo JSON', () => assert.equal(JSON.stringify(montarZona(entrada())), JSON.stringify(montarZona(entrada()))));
test('validarZona detecta un id repetido', () => {
 const z = montarZona(entrada());
 z.pegables.push({ ...z.pegables[0] });
 assert.ok(validarZona(z).some(p => p.includes('repetido')));
});
test('vistaPrevia: SVG de 1200 px de ancho', () => assert.match(vistaPrevia(montarZona(entrada())), /^<svg[^>]*width="1200"/));
test('decorado: entra lo que está a menos de 60 m del límite, no todo el rectángulo', () => {
 // Cerca de la esquina NE (≈ +51 m, +50 m): dentro del rectángulo + 60 m, pero a unos 64 m del límite.
 const z = montarZona({ ...entrada(), catastro: [parte('ESQUINA_part1', mas(96, 95)), parte('BORDE_part1', mas(60, 0))] });
 assert.deepEqual(z.edificios.map(e => e.id), ['catastro:BORDE_part1']);
});

test('cruces: solo los que caen dentro del límite, con su nombre', () => {
 const z = montarZona({ ...entrada(), cruces: [[1, 1, 'DENTRO - PRUEBA', LON, LAT], [2, 1, 'FUERA', LON + 0.01, LAT]] });
 assert.deepEqual(z.cruces.map(c => c.id), [1]);
 assert.equal(z.cruces[0].nombre, 'DENTRO - PRUEBA');
});
test('calles recortadas a 90 m del límite', () => {
 const lejos = { type: 'node' as const, id: 12, lon: LON + 0.004, lat: LAT };
 const osm: Osm = { elements: OSM.elements.map(e => (e.type === 'way' && e.id === 200 ? { ...e, nodes: [10, 11, 12] } : e)).concat(lejos) };
 const z = montarZona({ ...entrada(), osm });
 const [min, max] = caja(z.limite, 90);
 assert.equal(z.calles.length, 1);
 for (const p of z.calles.flatMap(c => c.eje)) assert.ok(p[0] >= min[0] - 1e-9 && p[0] <= max[0] + 1e-9 && p[1] >= min[1] - 1e-9 && p[1] <= max[1] + 1e-9, `vértice fuera: ${p}`);
});
test('validarZona detecta un cruce repetido', () => {
 const z = montarZona({ ...entrada(), cruces: [[1, 1, 'DENTRO - PRUEBA', LON, LAT]] });
 z.cruces.push({ ...z.cruces[0] });
 assert.ok(validarZona(z).some(p => p.includes('Cruce repetido')));
});
test('montarZona: la calle queda fuera de la acera', () => {
 const z = montarZona(entrada());
 assert.equal(z.aceras.some(a => dentroDePoligono([0, 0], a)), false);
 assert.ok(z.aceras.some(a => dentroDePoligono([0, 10], a)));
});
test('validarZona detecta un poste en la calzada, pero no una señal de pared', () => {
 const z = montarZona(entrada()), s = z.pegables[0];
 if (s.tipo !== 'senal') throw new Error('se esperaba una señal');
 const con = (soporte: 'poste' | 'pared') => validarZona({ ...z, pegables: [{ ...s, p: [0, 0], soporte }] }).filter(p => p.includes('calzada'));
 assert.deepEqual(con('poste'), [`Poste en la calzada: ${s.id}`]);
 assert.deepEqual(con('pared'), []);
});
test('las aceras del fichero real: ningún anillo degenerado', async () => {
 const { readFileSync } = await import('node:fs');
 const { expandirZona } = await import('../lib/compacto.ts');
 const z = expandirZona(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana.json', import.meta.url), 'utf8')));
 for (const r of [...z.aceras, ...z.peatonales].flat()) {
  const area = Math.abs(r.reduce((s, [x, y], i) => { const [u, w] = r[(i + 1) % r.length]; return s + x * w - u * y; }, 0)) / 2;
  assert.ok(area >= 0.4 && r.every((p, i) => p.join() !== r[(i + 1) % r.length].join()), `anillo en ${r[0]}: ${area} m²`);
 }
});
