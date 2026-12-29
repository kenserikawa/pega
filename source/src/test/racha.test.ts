// La racha: piezas seguidas sin que te pillen. Cada pieza cuenta una vez, también después de perderla, y lo guardado roto no rompe nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guardarRacha, leerRacha, perderRacha, type Racha, rachaNueva, sumarPieza } from '../calle/racha.ts';

const con = (r: Racha, ...ids: string[]) => ids.reduce((x, id) => sumarPieza(x, { id, vale: true }), r);
const almacen = (x: Record<string, string> = {}) => ({ x, getItem: (k: string) => x[k] ?? null, setItem: (k: string, v: string) => { x[k] = v; } });

test('cuenta con 4 m de trazo o más, y cada pieza una vez', () => {
 const r = rachaNueva([]);
 assert.equal(sumarPieza(r, { id: 'a', vale: false }), r);
 const uno = sumarPieza(r, { id: 'a', vale: true });
 assert.equal(uno.cuenta, 1);
 assert.equal(sumarPieza(uno, { id: 'a', vale: true }), uno);
 assert.equal(con(uno, 'b', 'c').cuenta, 3);
});

test('al perderla queda el récord, y retocar lo ya contado no la recupera', () => {
 const r = perderRacha(con(rachaNueva([]), 'a', 'b', 'c'));
 assert.equal(r.cuenta, 0); assert.equal(r.record, 3);
 assert.equal(con(r, 'a', 'b', 'c').cuenta, 0);
 const otra = con(r, 'a', 'd');
 assert.equal(otra.cuenta, 1); assert.equal(otra.record, 3);
 assert.equal(con(otra, 'e', 'f', 'g').record, 4);
});

test('lo pintado antes de que hubiera racha no suma al retocarlo', () => {
 assert.equal(con(rachaNueva(['a']), 'a').cuenta, 0);
 assert.equal(con(rachaNueva(['a']), 'b').cuenta, 1);
});

test('se acuerda de las últimas 200 piezas, y la cuenta sigue', () => {
 const r = con(rachaNueva([]), ...Array.from({ length: 250 }, (_, i) => `p${i}`));
 assert.equal(r.cuenta, 250); assert.equal(r.contadas.length, 200); assert.equal(r.contadas.at(-1), 'p249');
 assert.equal(rachaNueva(Array.from({ length: 250 }, (_, i) => `p${i}`)).contadas.length, 200);
});

test('se guarda y se lee igual; lo que no se entiende es como si no hubiera', () => {
 const a = almacen(), r = con(rachaNueva(['x']), 'a', 'b');
 assert.equal(guardarRacha(a, 'k', r), true);
 assert.deepEqual(leerRacha(a, 'k'), r);
 assert.equal(leerRacha(a, 'otra'), null);
 assert.equal(leerRacha(null, 'k'), null);
 for (const malo of ['{', '3', '[]', JSON.stringify({ ...r, version: 2 }), JSON.stringify({ ...r, cuenta: -1 }), JSON.stringify({ ...r, cuenta: 1.5 }), JSON.stringify({ ...r, record: 1 }),
  JSON.stringify({ ...r, record: null }), JSON.stringify({ ...r, contadas: [1] }), JSON.stringify({ ...r, contadas: 'a' })]) assert.equal(leerRacha(almacen({ k: malo }), 'k'), null, malo);
 assert.equal(leerRacha({ getItem: () => { throw new Error('sin permiso'); } }, 'k'), null);
 assert.equal(guardarRacha(null, 'k', r), false);
 assert.equal(guardarRacha({ setItem: () => { throw new Error('sin sitio'); } }, 'k', r), false);
});
test('racha nueva: una pieza que está a medias todavía puede contar', () => {
 const r = rachaNueva(['vieja', 'media'], new Set(['media']));
 assert.equal(sumarPieza(r, { id: 'vieja', vale: true }), r);
 assert.equal(sumarPieza(r, { id: 'media', vale: true }).cuenta, 1);
});
