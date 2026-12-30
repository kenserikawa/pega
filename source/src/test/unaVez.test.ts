import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unaVez } from '../calle/unaVez.ts';

test('cada aviso, solo la primera vez, aunque cambien sus números', () => {
 const dichos: string[] = [], decir = unaVez(t => dichos.push(t));
 decir('cojo', 'a 20 km/h');
 decir('cojo', 'a 31 km/h');
 decir('lata', 'llevas 2');
 decir('lata', 'llevas 3');
 assert.deepEqual(dichos, ['a 20 km/h', 'llevas 2']);
});
