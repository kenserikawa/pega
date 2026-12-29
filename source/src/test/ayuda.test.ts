// Ayudar a otro: a qué policía va la lata, con cuántas latas y cuándo se avisa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { Ayuda, blancoAjeno, valeLata } from '../calle/ayuda.ts';
import type { Visto } from '../calle/red/reproductor.ts';
import type { Fase, Hace } from '../comun/policia.ts';

const YO: Punto = [0, 0], SI = () => true, NO = () => false, DT = 0.1;
/** Alguien a quien persiguen policías a `x` metros de mí. */
const huye = (quien: number, polis: [number, number, Hace?][], fase: Fase = 'persecucion', secreta = false): Visto => ({
 quien, t: 0, x: 40, y: 0, z: 0, rumbo: 0, gesto: 'pie', velocidad: 0,
 policia: { fase, secreta, polis: polis.map(([id, x, gesto = 'corre']) => ({ id, x, y: 2, z: 0, rumbo: 0, gesto, velocidad: 7 })), vehiculos: [] },
});
const paseante: Visto = { quien: 50, t: 0, x: 1, y: 0, z: 0, rumbo: 0, gesto: 'pie', velocidad: 0 };

test('la lata va al policía más cercano que se ve, a tiro y persiguiendo', () => {
 assert.deepEqual(blancoAjeno(YO, [paseante, huye(1, [[7, 12], [8, 5]]), huye(2, [[9, 6]])], SI), { quien: 1, poli: 8, p: [5, 0], y: 2 });
 assert.equal(blancoAjeno(YO, [huye(1, [[7, 13.9]])], SI)?.poli, 7);
 assert.equal(blancoAjeno(YO, [huye(1, [[7, 14.1]])], SI), null);
 assert.equal(blancoAjeno(YO, [huye(1, [[7, 5]])], NO), null);
 assert.equal(blancoAjeno(YO, [huye(1, [[7, 5]], 'persecucion', true)], SI)?.poli, 7);
 for (const fase of ['aviso', 'detenido', 'vuelta'] as const) assert.equal(blancoAjeno(YO, [huye(1, [[7, 5]], fase)], SI), null, fase);
});

test('al que ya está fuera de juego no se le tira', () => {
 assert.equal(blancoAjeno(YO, [huye(1, [[6, 3, 'tirado'], [7, 4, 'aturdido'], [5, 4, 'levanta'], [8, 9]])], SI)?.poli, 8);
 assert.equal(blancoAjeno(YO, [huye(1, [[7, 4], [8, 9]])], SI, k => k === 7)?.poli, 8);
});

const pasar = (a: Ayuda, s: number, vistos: Visto[], ve = SI) => { let n = 0; for (let t = 0; t < s - 1e-9; t += DT) if (a.avanzar(DT, YO, vistos, ve).avisa) n++; return n; };

test('avisa una vez por persecución, al verla a 60 m o menos', () => {
 const a = new Ayuda();
 assert.equal(pasar(a, 1, [huye(1, [[7, 61]])]), 0);
 assert.equal(pasar(a, 1, [huye(1, [[7, 59]])], NO), 0);
 assert.equal(pasar(a, 1, [huye(1, [[7, 59]], 'aviso')]), 0);
 assert.equal(pasar(a, 1, [huye(1, [[7, 59], [8, 80]])]), 1);
 assert.equal(pasar(a, 1, []), 0);
 assert.equal(pasar(a, 1, [huye(1, [[8, 30]])]), 0); // la misma, con el otro
 assert.equal(pasar(a, 1, [huye(1, [[9, 30]])]), 1);
});

test('tras ayudar, las latas no vuelven hasta 5 s después de que no quede ninguna persecución cerca, se vea o no', () => {
 const a = new Ayuda(), cerca = [huye(1, [[7, 100]])];
 pasar(a, 5, cerca);
 assert.equal(a.rellena, true);
 a.tirada();
 pasar(a, 10, cerca, NO); // a la vuelta de la esquina
 assert.equal(a.rellena, false);
 pasar(a, 4.8, []);
 assert.equal(a.rellena, false);
 pasar(a, 1, [huye(2, [[9, 149]], 'aviso')]);
 pasar(a, 4.8, [huye(1, [[7, 151]])]);
 assert.equal(a.rellena, false);
 pasar(a, 0.3, [huye(1, [[7, 100]], 'vuelta')]);
 assert.equal(a.rellena, true);
});

test('el que recibe la lata se tambalea hasta que se le ve parado, o hasta que se sabe que no', () => {
 const a = new Ayuda();
 a.acertar(7, 800);
 a.acertar(8, 800);
 pasar(a, 0.8, [huye(1, [[7, 5], [8, 6]])]);
 assert.deepEqual([a.mareado(7), a.mareado(8), a.mareado(9)], [true, true, false]);
 pasar(a, 0.1, [huye(1, [[7, 5, 'aturdido'], [8, 6]])]);
 assert.deepEqual([a.mareado(7), a.mareado(8)], [false, true]);
 pasar(a, 1, [huye(1, [[7, 5], [8, 6]])]);
 assert.equal(a.mareado(8), false);
});

test('no vale la lata de quien está lejos o no se ve', () => {
 assert.equal(AJUSTES.ayuda.tirador, 40);
 assert.deepEqual([valeLata([39, 0], YO), valeLata([41, 0], YO), valeLata(null, YO)], [true, false, false]);
});

test('a quien ya persiguen no se le avisa de que persiguen a otro, ni entonces ni después', () => {
 const a = new Ayuda(), v = [huye(1, [[7, 10]])];
 assert.equal(a.avanzar(DT, YO, v, SI, true).avisa, false);
 assert.equal(a.avanzar(DT, YO, v, SI, false).avisa, false);
 assert.equal(a.avanzar(DT, YO, [huye(2, [[9, 10]])], SI).avisa, true);
});
