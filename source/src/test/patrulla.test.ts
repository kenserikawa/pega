import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearMundo, libre, sobreCalzada } from '../calle/mundo.ts';
import { alReves, buscarAndando, enRuta, pasosEscondite, pasosReaparicion, primerAvistamiento, rutaPatrulla, ve } from '../calle/patrulla.ts';
import { zonaReal } from './zonaReal.ts';

const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
 limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [{ id: 'e', planta: [[50, 50], [60, 50], [60, 60], [50, 60], [50, 50]], plantas: 3, altura: 9.6 }],
 calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [],
};
const M = crearMundo(ZONA);
const REAL = zonaReal(), MR = crearMundo(REAL), RUTA = rutaPatrulla(REAL);
const CRUCE = REAL.cruces.find(c => c.id === AJUSTES.esquina.cruce)!.p;
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function acabar<T>(g: Generator<void, T>): T { for (;;) { const r = g.next(); if (r.done) return r.value; } }

test('rutaPatrulla: 120 m de San Bernardo a cada lado del cruce, sin huecos', () => {
 assert.ok(RUTA.largo >= 230 && RUTA.largo <= 241, String(RUTA.largo));
 assert.ok(lejos(enRuta(RUTA, RUTA.cruce).p, CRUCE) < 8);
 for (let d = 1; d <= RUTA.largo; d++) assert.ok(lejos(enRuta(RUTA, d).p, enRuta(RUTA, d - 1).p) < 1.01, String(d));
});
test('rutaPatrulla: sin ese cruce en la zona, falla con un mensaje claro', () => {
 assert.throws(() => rutaPatrulla(ZONA), /cruce 1071/);
});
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
test('primerAvistamiento: desde dónde de la ruta se empieza a ver', () => {
 const r = { puntos: [[0, 45], [200, 45]] as Punto[], largo: 200, cruce: 100 };
 assert.equal(primerAvistamiento(M, r, [100, 45]), 55);
 assert.equal(primerAvistamiento(M, r, [100, 100]), null);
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
test('pasosEscondite: segundos corriendo hasta donde no se ve desde la ruta', () => {
 const r = { puntos: [[0, 45], [200, 45]] as Punto[], largo: 200, cruce: 100 };
 const s = acabar(pasosEscondite(M, r, [55, 48]));
 assert.ok(s > 1.5 && s < 6, String(s));
 assert.equal(acabar(pasosEscondite(M, r, [55, 150])), AJUSTES.arrancar); // ya está a más de 45 m
});
test('pasosEscondite: en la esquina real, una pared fácil y una difícil', () => {
 const facil = acabar(pasosEscondite(MR, RUTA, [87, 239.1])), dificil = acabar(pasosEscondite(MR, RUTA, [62, 247.8]));
 assert.ok(facil > 0.3 && facil < 3, String(facil));
 assert.ok(dificil > 5 && dificil < 8, String(dificil));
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
test('pasosEscondite: cede el turno a menudo', () => {
 const g = pasosEscondite(MR, RUTA, [62, 247.8]);
 let max = 0;
 for (let hecho = false; !hecho;) { const t = performance.now(); hecho = !!g.next().done; max = Math.max(max, performance.now() - t); }
 assert.ok(max < 50, `${max} ms`);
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
