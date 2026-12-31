import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// esbuild no comprueba tipos: si dos ramas añaden a la escena un miembro con el mismo nombre, uno como campo
// y otro como parámetro del constructor, se unen sin conflicto y el parámetro pisa al campo al arrancar.
test('en la escena, ningún parámetro del constructor se llama como un campo', () => {
 const fuente = readFileSync(new URL('../calle/escena.ts', import.meta.url), 'utf8');
 const firma = /^ constructor\((.*)\) \{$/m.exec(fuente);
 assert.ok(firma, 'no encuentro el constructor de la escena');
 const deParametro = [...firma[1].matchAll(/(?:private|protected|public|readonly)\s+(?:readonly\s+)?(\w+)\s*[:=?]/g)].map(m => m[1]);
 assert.ok(deParametro.length > 0, 'no encuentro los miembros que declara el constructor');
 const campos = new Set([...fuente.matchAll(/^ (?:(?:private|protected|public|readonly|static)\s+)+(?:get\s+|set\s+)?(\w+)\s*[:=;?!(]/gm)].map(m => m[1]));
 assert.deepEqual(deParametro.filter(n => campos.has(n)), []);
});
