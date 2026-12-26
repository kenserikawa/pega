// Las pegatinas del usuario van antes que la copia de los cruces: si no caben, la copia se borra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLAVE_CRUCES } from '../crossings.ts';
import { escribir } from '../local.ts';
import { Memoria } from './memoria.ts';

test('escribir: guarda', () => {
 const a = new Memoria();
 assert.equal(escribir(a, 'estrato.v1:/pega/', '{"x":1}'), 'saved');
 assert.equal(a.getItem('estrato.v1:/pega/'), '{"x":1}');
});
test('escribir: si no cabe, borra la copia de los cruces y lo intenta otra vez', () => {
 const a = new Memoria(200);
 a.setItem(CLAVE_CRUCES, 'c'.repeat(150));
 assert.equal(escribir(a, 'estrato.v1:/pega/', 'p'.repeat(100)), 'saved');
 assert.equal(a.getItem(CLAVE_CRUCES), null);
 assert.equal(a.getItem('estrato.v1:/pega/'), 'p'.repeat(100));
});
test('escribir: si ni así cabe, «full» y lo guardado antes no se toca', () => {
 const a = new Memoria(200);
 a.setItem('estrato.v1:/pega/', 'antes');
 assert.equal(escribir(a, 'estrato.v1:/pega/', 'p'.repeat(300)), 'full');
 assert.equal(a.getItem('estrato.v1:/pega/'), 'antes');
});
test('escribir: otro error del navegador → «error»', () => {
 const a = Object.assign(new Memoria(), { setItem() { throw new DOMException('no', 'SecurityError'); } });
 assert.equal(escribir(a, 'k', 'v'), 'error');
});
