import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Atlas } from '../calle/caras.ts';
import { crearMateriales } from '../calle/estilo.ts';
import { TINTA } from '../calle/paleta.ts';

const ATLAS: Atlas = { textura: null, mascaraLuces: null, celda: () => [0, 0, 1, 1] };

test('la tinta es la misma en la escena y en la interfaz', () => {
 const m = crearMateriales(ATLAS), css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
 for (const x of [m.tinta, m.trazos, m.aristas]) assert.equal(`#${x.color.getHexString()}`, TINTA);
 assert.equal(css.match(/--tinta:(#[0-9a-f]{6})/)?.[1], TINTA);
});
