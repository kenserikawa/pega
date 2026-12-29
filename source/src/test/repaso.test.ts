// Lo que se sabe de las piezas a medias de la calle compartida mientras no se pintan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Pieza, Trazo } from '../calle/graffiti.ts';
import type { Pendiente } from '../calle/pendientes.ts';
import { Repaso } from '../calle/red/repaso.ts';

const t = (id: string, color: string, ...puntos: number[]): Trazo => ({ id, color, grosor: 50, puntos });
const L = [-800, 0, 800, 0], G = (n: string) => `0,0:g${n.padEnd(22, '0')}`;
const P = (n: string): Pendiente => ({ id: G(n), boceto: [t('', '#f96358', ...L)], valor: 1, queda: 600, p: [0, 0], calle: '', pintada: 1000, mios: ['tmio'], capas: [] });
const pieza = (n: string, ...trazos: Trazo[]): Pieza => ({ id: G(n), edificio: 'e', tramo: 0, s: 5, y: 1.5, ancho: 2, alto: 1.5, fecha: '', trazos });
const red = (piezas: Pieza[], sabe = true) => { const r = { piezas: () => piezas, sabeDe: () => sabe, reconocidas: [] as string[], reconocer: (id: string, es: (t: string) => boolean) => { if (es('tmio')) r.reconocidas.push(id); } }; return r; };
const DE = (p: Pieza): [number, number] => [p.s, p.y], MIO = t('tmio', '#f96358', ...L);

test('repaso: si le pintan encima baja, y no se vuelve a medir lo que no cambia', () => {
 const r = new Repaso(), limpia = red([pieza('a', MIO)]);
 assert.deepEqual(r.pasar([P('a')], limpia, DE, 2000), { valores: [], faltan: [] });
 assert.deepEqual(limpia.reconocidas, [G('a')]);
 const [x] = r.pasar([P('a')], red([pieza('a', MIO), pieza('b', t('tz', '#4adbd7', ...L))]), DE, 2000).valores;
 assert.ok(x.id === G('a') && x.valor < 0.5);
 const otra = red([pieza('a', MIO), pieza('b', t('tz', '#4adbd7', ...L))]);
 r.pasar([P('a')], otra, DE, 2000); assert.deepEqual(otra.reconocidas, []);
});
test('repaso: una que no se ve solo falta si se sabe lo que hay ahí, y antes estaba o es vieja', () => {
 const r = new Repaso(), nada = (sabe: boolean, ahora = 2000) => r.pasar([P('a')], red([], sabe), DE, ahora).faltan;
 assert.deepEqual(nada(true), [], 'la de otro aparato puede no haber llegado');
 assert.deepEqual(nada(true, 1e9), [G('a')]);
 r.pasar([P('a')], red([pieza('a', MIO)]), DE, 2000);
 assert.deepEqual(nada(false), [], 'aún cargando');
 assert.deepEqual(nada(true), [G('a')]);
});
test('repaso: una cada vez', () => {
 const r = new Repaso(), l = ['a', 'b'].map(P), x = red([pieza('a', MIO), { ...pieza('b', MIO), s: 50 }]);
 r.pasar(l, x, DE, 2000); assert.equal(x.reconocidas.length, 1);
 r.pasar(l, x, DE, 2000); assert.equal(x.reconocidas.length, 2);
});
