import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearMundo, libre, sobreCalzada } from '../calle/mundo.ts';
import { alReves, buscarAndando, enRuta, pasosReaparicion, ve } from '../calle/patrulla.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { zonaReal } from './zonaReal.ts';

const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
 limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [{ id: 'e', planta: [[50, 50], [60, 50], [60, 60], [50, 60], [50, 50]], plantas: 3, altura: 9.6 }],
 calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [],
};
const M = crearMundo(ZONA);
const REAL = zonaReal(), MR = crearMundo(REAL), CRUCE = REAL.cruces.find(c => c.id === AJUSTES.esquina.cruce)!.p;
const RUTA = rutaHasta(crearRed(REAL), MR, CRUCE)!;
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function acabar<T>(g: Generator<void, T>): T { for (;;) { const r = g.next(); if (r.done) return r.value; } }

test('enRuta: los extremos, el rumbo y no salirse', () => {
 const r = { puntos: [[0, 0], [10, 0], [10, 5]] as Punto[], largo: 15, cruce: 10 };
 assert.deepEqual(enRuta(r, 0), { p: [0, 0], rumbo: Math.PI / 2 });
 assert.deepEqual(enRuta(r, 12), { p: [10, 2], rumbo: 0 });
 assert.deepEqual(enRuta(r, 99).p, [10, 5]);
 assert.deepEqual(enRuta(r, -5).p, [0, 0]);
});
test('alReves: mismos puntos al contrario y el cruce medido desde el otro extremo', () => {
 const v = alReves(RUTA);
 assert.deepEqual(enRuta(v, 0).p, enRuta(RUTA, RUTA.largo).p);
 assert.ok(Math.abs(v.cruce - (RUTA.largo - RUTA.cruce)) < 1e-9);
 assert.ok(lejos(enRuta(v, v.cruce).p, enRuta(RUTA, RUTA.cruce).p) < 1e-6);
});
test('ve: un edificio en medio tapa; al lado se ve; a más de 45 m, no', () => {
 assert.equal(ve(M, [40, 55], [70, 55]), false);
 assert.equal(ve(M, [40, 45], [70, 45]), true);
 assert.equal(ve(M, [40, 45], [84, 45]), true);
 assert.equal(ve(M, [40, 45], [86, 45]), false);
});
test('buscarAndando: rodea el edificio por sitio libre', () => {
 const r = acabar(buscarAndando(M, [48, 55], 80, p => p[0] > 62 && Math.abs(p[1] - 55) < 1))!;
 assert.ok(r.metros > 20 && r.metros < 35, String(r.metros));
 assert.deepEqual(r.camino[0], [48, 55]);
 assert.ok(r.camino.every(p => libre(M, p)));
});
test('buscarAndando: más lejos del máximo, null', () => {
 assert.equal(acabar(buscarAndando(M, [48, 55], 10, p => p[0] > 62)), null);
});
test('reaparicion: en una acera libre, a 15–25 m y donde el coche no lo ve', () => {
 const coche = enRuta(RUTA, RUTA.cruce).p;
 for (const desde of [[81.7, 225.3], [87, 239.1], [77.8, 248.1]] as Punto[]) {
  const p = acabar(pasosReaparicion(MR, coche, desde));
  assert.ok(libre(MR, p) && !sobreCalzada(MR, p) && !ve(MR, coche, p), String(p));
  assert.ok(lejos(p, desde) >= 15 && lejos(p, desde) <= 25, String(lejos(p, desde)));
 }
});
test('reaparicion: en un tramo recto sin esquinas, una acera del anillo aunque se vea', () => {
 const p = acabar(pasosReaparicion(MR, enRuta(RUTA, RUTA.cruce).p, [62, 247.8]));
 assert.ok(libre(MR, p) && !sobreCalzada(MR, p));
 assert.ok(lejos(p, [62, 247.8]) >= 15 && lejos(p, [62, 247.8]) <= 25);
});
test('reaparicion: sin sitio en ese anillo, donde estaba', () => {
 const cercado: Zona = { ...ZONA, limite: [[100, 100], [101, 100], [101, 101], [100, 101], [100, 100]] };
 const m = crearMundo({ ...cercado, edificios: [
  { id: 'a', planta: [[90, 90], [110, 90], [110, 95], [90, 95], [90, 90]], plantas: 1, altura: 3 },
  { id: 'b', planta: [[90, 105], [110, 105], [110, 110], [90, 110], [90, 105]], plantas: 1, altura: 3 },
  { id: 'c', planta: [[90, 95], [95, 95], [95, 105], [90, 105], [90, 95]], plantas: 1, altura: 3 },
  { id: 'd', planta: [[105, 95], [110, 95], [110, 105], [105, 105], [105, 95]], plantas: 1, altura: 3 },
 ] });
 assert.deepEqual(acabar(pasosReaparicion(m, [100, 50], [100, 100])), [100, 100]);
});
test('buscarAndando: sabiendo hacia dónde se va, el camino mide lo mismo y se mira mucho menos', () => {
 const desde: Punto = [10.5, -7.3], ruta = rutaHasta(crearRed(REAL), MR, desde)!, meta = enRuta(ruta, ruta.cruce).p;
 const buscar = (falta?: (p: Punto) => number) => { let miradas = 0; const r = acabar(buscarAndando(MR, desde, 150, p => { miradas++; return lejos(p, meta) < 0.5; }, falta)); return { r, miradas }; };
 const a = buscar(), b = buscar(p => Math.max(0, lejos(p, meta) - 0.5));
 assert.ok(a.r && b.r);
 assert.ok(Math.abs(a.r.metros - b.r.metros) < 0.51, `${a.r.metros} y ${b.r.metros}`);
 assert.ok(b.miradas < a.miradas / 2, `${b.miradas} de ${a.miradas}`);
});
