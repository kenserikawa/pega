import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claveLocal, conFirma, conPoster, deOtraPestana, escribir, esPegado, leer, limpiar, nuevoId, sinPoster, VACIO, type Pegado, type Poster } from '../calle/guardado.ts';

function falso(inicial: Record<string, string> = {}): Storage {
 const m = new Map(Object.entries(inicial));
 return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } } as unknown as Storage;
}
const lanza = (e: unknown) => ({ getItem: () => null, setItem() { throw e; }, removeItem() {} }) as unknown as Storage;
const PNG = 'data:image/png;base64,AAAA';

const P: Poster = { id: 'p1', firma: 'f1', edificio: 'e', tramo: 0, s: 5, y: 1.5, giro: 0.01, fecha: '2026-12-27T10:00:00.000Z' };
const D: Pegado = { version: 1, actual: 'f1', firmas: { f1: PNG }, posters: [P] };
test('claveLocal', () => {
 for (const r of ['/pega/', '/pega/index.html', '/pega']) assert.equal(claveLocal(r, 'pegado'), 'estrato.v2:/pega/:pegado');
});
test('claveLocal: en la raíz, con o sin index.html', () => {
 assert.equal(claveLocal('/index.html', 'pegado'), 'estrato.v2:/:pegado');
 assert.equal(claveLocal('/', 'pegado'), 'estrato.v2:/:pegado');
});
test('esPegado: vale lo vacío y lo bien formado', () => { assert.ok(esPegado(VACIO)); assert.ok(esPegado(D)); });
test('esPegado: rechaza lo roto o manipulado', () => {
 for (const malo of [null, [], { ...D, version: 2 }, { ...D, firmas: [] }, { ...D, posters: {} }, { ...D, actual: 'f9' },
  { ...D, firmas: { f1: 'data:image/svg+xml;base64,AAAA' } }, { ...D, posters: [P, P] }, { ...D, posters: [{ ...P, firma: 'f9' }] },
  { ...D, posters: [{ ...P, y: 3 }] }, { ...D, posters: [{ ...P, s: NaN }] }, { ...D, posters: [{ ...P, giro: 0.1 }] },
  { ...D, posters: [{ ...P, tramo: 1.5 }] }, { ...D, posters: [{ ...P, fecha: 'ayer' }] }])
  assert.equal(esPegado(malo), false, JSON.stringify(malo));
});
test('esPegado: una firma que solo existe en el prototipo no cuenta', () => {
 assert.equal(esPegado({ ...D, actual: 'toString' }), false);
 assert.equal(esPegado({ ...D, posters: [{ ...P, firma: 'constructor' }] }), false);
});
test('limpiar: quita las firmas sin uso que no son la actual', () => {
 const d = { ...D, actual: 'f2', firmas: { f1: PNG, f2: PNG, f3: PNG } };
 assert.deepEqual(Object.keys(limpiar(d).firmas).sort(), ['f1', 'f2']);
});
test('conFirma: la nueva es la actual; la vieja se queda si la usa un póster', () => {
 const d = conFirma(D, 'f2', PNG);
 assert.equal(d.actual, 'f2');
 assert.deepEqual(Object.keys(d.firmas).sort(), ['f1', 'f2']);
 assert.deepEqual(Object.keys(conFirma({ ...D, posters: [] }, 'f2', PNG).firmas), ['f2']);
});
test('conPoster y sinPoster', () => {
 assert.equal(conPoster(D, { ...P, id: 'p2' }).posters.length, 2);
 assert.equal(sinPoster(D, 'p1').posters.length, 0);
});
test('leer: nada, roto, manipulado, almacén bloqueado', () => {
 assert.deepEqual(leer(falso(), 'k'), { datos: VACIO, modo: 'disponible' });
 assert.deepEqual(leer(falso({ k: '{' }), 'k'), { datos: VACIO, modo: 'recuperado' });
 assert.deepEqual(leer(falso({ k: JSON.stringify({ ...D, version: 2 }) }), 'k'), { datos: VACIO, modo: 'recuperado' });
 assert.deepEqual(leer(falso({ k: JSON.stringify(D) }), 'k'), { datos: D, modo: 'disponible' });
 assert.equal(leer(null, 'k').modo, 'sin-guardar');
 assert.equal(leer({ getItem() { throw new Error('bloqueado'); } } as unknown as Storage, 'k').modo, 'sin-guardar');
});
test('leer: lo recuperado no borra lo guardado', () => {
 const a = falso({ k: '{' });
 leer(a, 'k');
 assert.equal(a.getItem('k'), '{');
});
test('escribir: guarda limpio; lleno; otro error', () => {
 const a = falso();
 assert.equal(escribir(a, 'k', { ...D, firmas: { f1: PNG, f9: PNG } }), 'guardado');
 assert.deepEqual(JSON.parse(a.getItem('k')!), D);
 assert.equal(escribir(lanza(new DOMException('', 'QuotaExceededError')), 'k', D), 'lleno');
 assert.equal(escribir(lanza(new Error('x')), 'k', D), 'error');
});
test('nuevoId: válido para esPegado', () => { assert.match(nuevoId('p'), /^p[\w-]{1,40}$/); assert.notEqual(nuevoId('f'), nuevoId('f')); });
test('deOtraPestana: lo que otra pestaña guardó en esta clave, si se lee bien', () => {
 assert.deepEqual(deOtraPestana('k', falso({ k: JSON.stringify(D) }), 'k'), D);
 assert.equal(deOtraPestana('otra', falso({ k: JSON.stringify(D) }), 'k'), null);
 assert.equal(deOtraPestana('k', falso({ k: '{' }), 'k'), null);
 assert.equal(deOtraPestana('k', null, 'k'), null);
 // key null: la otra pestaña lo borró todo.
 assert.deepEqual(deOtraPestana(null, falso(), 'k'), VACIO);
});
