// Pintar con boceto: qué toca al ponerse delante de una pared y qué pasa tras cada trazo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import type { Pieza, Trazo } from '../calle/graffiti.ts';
import { medidas } from '../calle/graffiti.ts';
import { quePintar, siguienteQue, trasTrazo } from '../calle/intento.ts';
import { crearMundo } from '../calle/mundo.ts';
import { ZONA_PRUEBA } from './zonaPrueba.ts';

const L = (color: string, ...puntos: number[]): Trazo => ({ color, grosor: 50, puntos });
const BOCETO = [L('#f96358', -800, 300, 800, 300), L('#16151c', -800, -300, 800, -300)];

test('tras un trazo: sigue, y en cuanto se parece, terminada', () => {
 const uno = trasTrazo(BOCETO, [BOCETO[0]]);
 assert.equal(uno.pasa, 'sigue'); assert.ok(uno.valor > 0.4 && uno.valor < 0.6);
 const dos = trasTrazo(BOCETO, BOCETO);
 assert.deepEqual([dos.pasa, dos.valor, dos.fuera], ['terminada', 1, []]);
});
test('tras un trazo: sin trazos que gastar se queda como está; si el último la termina, terminada', () => {
 const muchos = Array(AJUSTES.maxTrazos - 1).fill(BOCETO[0]);
 assert.equal(trasTrazo(BOCETO, [...muchos, BOCETO[0]]).pasa, 'gastada');
 assert.equal(trasTrazo(BOCETO, [...muchos, BOCETO[1]]).pasa, 'terminada');
});

const M = crearMundo(ZONA_PRUEBA), AQUI = { p: [55, 48] as [number, number], rumbo: 0 };
const pieza = (id: string, s = 5): Pieza => ({ id, edificio: 'e', tramo: 0, s, y: 1.25, ancho: 2, alto: 1.5, fecha: '2026-12-29T10:00:00.000Z', trazos: [L('#f96358', 0, 0)] });
const que = (piezas: Pieza[], aMedias: string[], boceto: boolean) => { const q = quePintar(M, AQUI, piezas, new Set(aMedias), boceto); return typeof q === 'string' ? q : [q.que, q.pieza?.id ?? null]; };

test('delante de una pieza a medias siempre se retoma, con hoja o a mano alzada, aunque haya otra encima', () => {
 assert.deepEqual(que([pieza('g1')], ['g1'], true), ['retomar', 'g1']);
 assert.deepEqual(que([pieza('g1'), pieza('g2')], ['g1'], false), ['retomar', 'g1']);
});
test('delante de otra pieza, el boceto va encima, en una nueva; a mano alzada, sobre ella', () => {
 assert.deepEqual(que([pieza('g1')], [], true), ['boceto', null]);
 assert.deepEqual(que([pieza('g1')], [], false), ['mano', 'g1']);
 assert.deepEqual(que([], [], false), ['mano', null]);
});
test('lejos de las paredes no se pinta de ninguna manera', () => {
 assert.equal(quePintar(M, { p: [55, 30], rumbo: 0 }, [], new Set(), true), 'lejos');
});
test('cambiar de hoja: se salta lo que aquí no vale y vuelve a empezar', () => {
 const vale = (x: number | null) => (x === null ? null : `hoja ${x}`), l = [1, 2, 3, null];
 assert.deepEqual(siguienteQue(l, 1, vale), { cual: 2, q: 'hoja 2' });
 assert.deepEqual(siguienteQue(l, 3, vale), { cual: 1, q: 'hoja 1' }); // a mano alzada no se puede: la pieza está llena
 assert.equal(siguienteQue([1, null], 1, vale), null);
});
test('con el extintor a cuestas la zona es la alta, a la altura del chorro, sin boceto ni aunque haya hoja; sin él, la de la lata', () => {
 const alta = quePintar(M, AQUI, [], new Set(), true, undefined, 0, 3), lata = quePintar(M, AQUI, [], new Set(), false);
 assert.ok(typeof alta !== 'string' && typeof lata !== 'string');
 assert.deepEqual([alta.que, alta.pieza], ['mano', null]);
 assert.ok(medidas(alta.sitio).alto >= AJUSTES.extintor.altoMin && medidas(lata.sitio).alto <= AJUSTES.zona.altoMax);
 assert.equal(quePintar(M, AQUI, [], new Set(), false, undefined, 0, 9), 'alto');
 const suya: Pieza = { ...pieza('g9'), s: alta.sitio.s, y: alta.sitio.y, ...medidas(alta.sitio) };
 const otra = quePintar(M, AQUI, [suya], new Set(), false, undefined, 0, 3);
 assert.ok(typeof otra !== 'string' && otra.pieza === suya, 'la suya se retoma');
});
