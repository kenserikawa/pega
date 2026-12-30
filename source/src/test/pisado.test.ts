// Una pieza a medias en la calle compartida: lo que otros pintan encima tapa, y nunca ayuda.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Pieza, Trazo } from '../calle/graffiti.ts';
import { trasTrazo } from '../calle/intento.ts';
import { enMundo, tramos } from '../calle/pared.ts';
import { deFrente, huella, loQueSeVe } from '../calle/pisado.ts';
import { caja4, edificio } from './zonaPrueba.ts';

const R = '#f96358', V = '#4adbd7';
const t = (id: string, color: string, grosor: number, ...puntos: number[]): Trazo => ({ id, color, grosor, puntos });
const P = (id: string, trazos: Trazo[], mas: Partial<Pieza> = {}): Pieza => ({ id, edificio: 'e', tramo: 0, s: 10, y: 1.5, ancho: 2, alto: 1.5, fecha: '', trazos, ...mas });
const BOCETO: Trazo[] = [t('', R, 50, -800, 300, 800, 300), t('', R, 50, -800, -300, 800, -300)];
const MIO = [t('tmio1', R, 50, -800, 300, 800, 300), t('tmio2', R, 50, -800, -300, 800, -300)], X = { id: 'g1', mios: ['tmio1', 'tmio2'] };
const mide = (piezas: Pieza[], x: { id: string; mios?: string[]; capas?: string[] } = X) => { const v = loQueSeVe(x, piezas)!; return trasTrazo(BOCETO, v.visto, v.mio, false); };

test('pisado: solo suma lo mío, aunque otro termine mi boceto dentro de mi pieza', () => {
 assert.equal(mide([P('g1', MIO)]).pasa, 'terminada');
 const conAyuda = mide([P('g1', [MIO[0], t('tajeno', R, 50, -800, -300, 800, -300)])]);
 assert.ok(conAyuda.valor <= 0.5, `${conAyuda.valor}`);
});
test('pisado: lo de otro encima baja, dentro de la pieza o en otra corrida al lado', () => {
 const limpio = mide([P('g1', MIO)]).valor, dentro = mide([P('g1', [...MIO, t('tajeno', V, 110, -800, 300, 0, 300)])]).valor;
 assert.ok(dentro < limpio - 0.2, `${dentro}`);
 // La otra está 1 m a la derecha: su izquierda cae en mi mitad derecha.
 const encima = P('g2', [t('tajeno', V, 110, -1000, 300, 0, 300)], { s: 11 }), v = mide([P('g1', MIO), encima]).valor;
 assert.ok(v < limpio - 0.15 && v > 0.5, `${v}`);
 assert.equal(mide([encima, P('g1', MIO)]).valor, limpio, 'debajo no tapa');
 assert.equal(mide([P('g1', MIO), { ...encima, tramo: 1 }]).valor, limpio, 'en otra pared, tampoco');
});
test('pisado: tapar lo que me he salido no sube', () => {
 const sucia = [...MIO, ...[-100, 0, 100].map((y, i) => t(`tmio${i + 3}`, V, 110, -900, y, 900, y))], x = { id: 'g1', mios: sucia.map(s => s.id!) };
 const antes = mide([P('g1', sucia)], x).valor, tapa = P('g2', [-100, 0, 100].map((y, i) => t(`ta${i}`, R, 110, -900, y, 900, y)));
 assert.ok(antes < 0.9); assert.ok(mide([P('g1', sucia), tapa], x).valor <= antes);
});
test('pisado: con otra encima hace falta una capa, y con la capa se puede terminar', () => {
 const encima = P('g2', [t('tajeno', V, 110, -800, 300, 800, 300)]);
 assert.equal(loQueSeVe(X, [P('g1', MIO)])!.tapada, false);
 assert.equal(loQueSeVe(X, [encima, P('g1', MIO)])!.tapada, false);
 assert.equal(loQueSeVe(X, [P('g1', MIO), encima])!.tapada, true);
 assert.equal(loQueSeVe(X, [P('g1', MIO), P('g2', [t('ta', V, 50, 900, 0, 950, 0)], { s: 11.9 })])!.tapada, false, 'la de al lado no pinta en la mía');
 const x = { id: 'g1', capas: ['g3'], mios: [...X.mios, 'tmio3'] }, piezas = [P('g1', MIO), encima, P('g3', [t('tmio3', R, 50, -800, 300, 800, 300)])];
 assert.equal(loQueSeVe(x, piezas)!.tapada, false);
 assert.equal(mide(piezas, x).pasa, 'terminada');
});
test('pisado: sin su pieza no se sabe nada; y en el online no se gasta', () => {
 assert.equal(loQueSeVe(X, [P('g2', MIO)]), null);
 assert.equal(trasTrazo(BOCETO, Array(300).fill(MIO[0]), undefined, false).pasa, 'sigue');
 assert.equal(trasTrazo(BOCETO, Array(300).fill(MIO[0])).pasa, 'gastada');
});
test('pisado: la huella cambia con lo que se ve, y no con lo de otra pared', () => {
 const v = (l: Pieza[]) => huella(loQueSeVe(X, l)!);
 assert.equal(v([P('g1', MIO)]), v([P('g1', MIO), P('g2', MIO, { tramo: 3 })]));
 assert.notEqual(v([P('g1', MIO)]), v([P('g1', MIO), P('g2', [t('ta', V, 50, 0, 0)])]));
});
test('pisado: la derecha es la derecha en todas las paredes, venga la planta en un sentido o en el otro', () => {
 const planta = caja4(0, 0, 20, 10);
 for (const l of [planta, [...planta].reverse()]) for (const tramo of tramos(edificio('e', l))) {
  const c = (s: number) => enMundo(tramo, s, 1.5, 0), n = c(5).normal, dx = c(6).centro[0] - c(5).centro[0], dz = c(6).centro[2] - c(5).centro[2];
  // El eje x de la malla de la pieza, que se gira atan2(nx, nz).
  assert.equal(Math.round(dx * n[1] - dz * n[0]), deFrente(tramo, 6, 1.5)[0] - deFrente(tramo, 5, 1.5)[0]);
 }
});
test('pisado: en cuesta, la de al lado se compara a su altura', () => {
 const alta = P('g2', [t('ta', V, 110, -1000, 0, 0, 0)], { s: 11 });
 assert.deepEqual(loQueSeVe(X, [P('g1', MIO), alta], p => [p.s, p.y + (p.s - 10) * 0.3])!.visto.at(-1)!.puntos, [0, 300, 1000, 300]);
});
test('pisado: la de otro nivel, con la misma s, ni tapa ni se ve', () => {
 const alta = P('g2', [t('ta', V, 110, -800, 300, 800, 300)], { y: 1.5 + 6.4 }), v = loQueSeVe(X, [P('g1', MIO), alta])!;
 assert.equal(v.tapada, false); assert.equal(v.visto.length, 2);
});
