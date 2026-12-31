import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { ANDAR, conPeso, CORRER, crearJugador, type Jugador, type Orden, parado, pasoJugador, QUIETO } from '../calle/fisica.ts';
import { alturaSuelo, crearMundo, libre, type Mundo } from '../calle/mundo.ts';
import { farola, ZONA_PRUEBA } from './zonaPrueba.ts';

const m = crearMundo(ZONA_PRUEBA);
const rapidez = (j: Jugador) => Math.hypot(...j.v);
const ir = (dir: Punto, corre = false, saltar = false): Orden => ({ dir, corre, saltar });
/** Repite la orden `s` segundos (o hasta que `fin`); saltar solo cuenta en el primer paso. Devuelve el jugador y el tiempo. */
function simular(mundo: Mundo, j: Jugador, o: Orden, s: number, fin?: (j: Jugador) => boolean, dt = 1 / 60) {
 let t = 0;
 for (; t < s - 1e-9; t += dt) { if (fin?.(j)) break; j = pasoJugador(mundo, j, t > 0 ? { ...o, saltar: false } : o, dt); }
 return { j, t };
}
const corriendo = (mundo = m, p: Punto = [20, 20], dir: Punto = [1, 0]) => simular(mundo, crearJugador(mundo, p, 0), ir(dir, true), 1).j;

test('de parado a correr en unos 0,5 s', () => {
 const { t } = simular(m, crearJugador(m, [20, 20], 0), ir([1, 0], true), 2, j => rapidez(j) >= 5.9);
 assert.ok(t >= 0.4 && t <= 0.6, `${t}`);
 assert.ok(Math.abs(rapidez(corriendo()) - CORRER) < 1e-6);
});
test('de correr a parado en unos 0,3 s', () => {
 const { t } = simular(m, corriendo(), QUIETO, 2, parado);
 assert.ok(t >= 0.2 && t <= 0.4, `${t}`);
});
test('andando va a 2 m/s', () => {
 assert.equal(ANDAR, 2);
 assert.ok(Math.abs(rapidez(simular(m, crearJugador(m, [20, 20], 0), ir([0, 1]), 1).j) - 2) < 1e-6);
});

for (const fps of [30, 60, 120]) test(`el salto sube 0,5 m y dura 0,64 s (a ${fps} fps)`, () => {
 let j = corriendo(), alto = 0, aire = 0;
 for (let k = 0; k < fps * 2; k++) {
  j = pasoJugador(m, j, ir([0, 1], true, k === 0), 1 / fps);
  if (j.estado === 'aire') aire += 1 / fps;
  alto = Math.max(alto, j.y);
 }
 assert.ok(Math.abs(alto - 0.5) < 0.02, `alto ${alto}`);
 assert.ok(Math.abs(aire - 0.64) < 0.04, `aire ${aire}`);
 assert.equal(j.estado, 'suelo');
});
test('en parado despega a los 0,1 s; corriendo, en el acto', () => {
 const quieto = simular(m, crearJugador(m, [20, 20], 0), ir([0, 0], false, true), 1, j => j.estado === 'aire');
 assert.ok(Math.abs(quieto.t - 0.1) < 0.03, `${quieto.t}`);
 assert.equal(pasoJugador(m, corriendo(), ir([1, 0], true, true), 1 / 60).estado, 'aire');
});
test('en el aire no se salta otra vez', () => {
 let j = simular(m, corriendo(), ir([1, 0], true, true), 0.3).j, alto = 0;
 j = pasoJugador(m, j, ir([1, 0], true, true), 1 / 60);
 for (let k = 0; k < 18; k++) { j = pasoJugador(m, j, ir([1, 0], true), 1 / 60); alto = Math.max(alto, j.y); }
 assert.ok(alto < 0.52, `${alto}`);
});
/** Salta corriendo, vuelve a pulsar cuando faltan `antes` segundos para caer y dice si rebota. */
function rebota(antes: number): boolean {
 let j = pasoJugador(m, corriendo(), ir([1, 0], true, true), 1 / 60), t = 1 / 60, pulsado = false, haCaido = false;
 for (; t < 1; t += 1 / 60) {
  const ya = !pulsado && t >= 0.639 - antes;
  pulsado ||= ya;
  j = pasoJugador(m, j, ir([1, 0], true, ya), 1 / 60);
  if (j.estado !== 'aire') haCaido = true;
  if (t > 0.7 && j.estado === 'aire') return true;
 }
 assert.ok(haCaido);
 return false;
}
test('pulsar hasta 0,1 s antes de aterrizar cuenta', () => { assert.equal(rebota(0.08), true); assert.equal(rebota(0.2), false); });
test('en el aire apenas corrige el rumbo', () => {
 const { j } = simular(m, corriendo(), ir([-1, 0], true, true), 0.6);
 assert.equal(j.estado, 'aire');
 assert.ok(j.v[0] > 3, `${j.v}`);
});
test('el bordillo se sube y se baja andando', () => {
 let j = crearJugador(m, [100, 6], 0), bajo = 0;
 for (let k = 0; k < 60 * 6; k++) {
  j = pasoJugador(m, j, ir([0, k < 180 ? -1 : 1]), 1 / 60);
  assert.equal(j.estado, 'suelo');
  assert.equal(j.y, alturaSuelo(m, j.p));
  bajo = Math.min(bajo, j.y);
 }
 assert.equal(bajo, -0.14);
 assert.equal(j.y, 0);
});
test('un fotograma de 2 s contra la pared no la atraviesa', () => {
 const antes = simular(m, crearJugador(m, [46, 55], 0), ir([1, 0], true), 0.5).j;
 const j = pasoJugador(m, antes, ir([1, 0], true), 2);
 assert.ok(libre(m, j.p), `${j.p}`);
 assert.ok(j.p[0] - antes.p[0] <= 0.61);
});
test('saltar contra una pared: cae al lado y puede volver', () => {
 const pared = simular(m, crearJugador(m, [47, 55], 0), ir([1, 0], true), 0.4).j;
 const caido = simular(m, pared, ir([1, 0], true, true), 1.2).j;
 assert.equal(caido.estado, 'suelo');
 assert.ok(libre(m, caido.p) && caido.p[0] > 49 && caido.p[0] <= 49.6 + 1e-6, `${caido.p}`);
 assert.ok(simular(m, caido, ir([-1, 0]), 2).j.p[0] < 47);
});
test('saltar contra un poste: cae al lado y puede volver', () => {
 const mm = crearMundo({ ...ZONA_PRUEBA, pegables: [farola([25, 20])] });
 const j = simular(mm, corriendo(mm), ir([1, 0], true, true), 1.2).j;
 assert.equal(j.estado, 'suelo');
 assert.ok(Math.hypot(j.p[0] - 25, j.p[1] - 20) >= 0.35 - 1e-6);
 assert.ok(simular(mm, j, ir([-1, 0]), 2).j.p[0] < j.p[0] - 2);
});
test('gira hacia donde anda por el lado corto; parado conserva el rumbo', () => {
 const { j } = simular(m, crearJugador(m, [20, 20], 3), ir([Math.sin(-3), Math.cos(-3)]), 0.1);
 assert.ok(Math.abs(Math.cos(j.rumbo) - Math.cos(-3)) < 0.01 && Math.cos(j.rumbo) < -0.98, `${j.rumbo}`);
 assert.equal(simular(m, crearJugador(m, [20, 20], 1.2), QUIETO, 1).j.rumbo, 1.2);
});
test('pasoJugador no modifica el jugador recibido', () => {
 const j = crearJugador(m, [20, 20], 0), copia = structuredClone(j);
 pasoJugador(m, j, ir([1, 0], true, true), 0.05);
 assert.deepEqual(j, copia);
});
test('una orden puede llevar su propia velocidad', () => {
 let j = crearJugador(m, [30, 45], 0);
 for (let i = 0; i < 60; i++) j = pasoJugador(m, j, { dir: [1, 0], corre: true, saltar: false, velocidad: 4 }, 1 / 60);
 assert.ok(Math.abs(Math.hypot(...j.v) - 4) < 0.01, String(j.v));
});

test('con peso se va a una parte del paso que se llevaría, también agachado; sin él, la orden es la misma', () => {
 const o: Orden = { dir: [1, 0], corre: true, saltar: true };
 assert.equal(conPeso(o, 1), o);
 assert.deepEqual(conPeso(o, 0.85), { ...o, velocidad: CORRER * 0.85 });
 assert.equal(conPeso({ ...o, corre: false }, 0.85).velocidad, ANDAR * 0.85);
 assert.equal(conPeso({ ...o, velocidad: 1 }, 0.85).velocidad, 0.85);
});
