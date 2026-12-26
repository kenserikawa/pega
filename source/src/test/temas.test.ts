import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Atlas } from '../calle/caras.ts';
import { temaInicial } from '../calle/temas.ts';
import { aplicarTema, crearMateriales } from '../calle/estilo.ts';

const ATLAS: Atlas = { textura: null, mascaraLuces: null, celda: () => [0, 0, 1, 1] };

test('temaInicial: la URL manda', () => assert.equal(temaInicial('?tinta=negro', 'azul'), 'negro'));
test('temaInicial: sin URL, lo guardado', () => assert.equal(temaInicial('', 'negro'), 'negro'));
test('temaInicial: nada válido, azul', () => assert.equal(temaInicial('?tinta=rosa', null), 'azul'));

test('aplicarTema: pasa todo a negro sin crear materiales nuevos', () => {
 const m = crearMateriales('azul', ATLAS);
 const antes = { ...m };
 const ambiente = new THREE.AmbientLight('#dfe6f6', Math.PI);
 const contornos = { tinta: new THREE.Color('#1f3fae') };
 assert.equal(m.tinta.color.getHexString(), '1f3fae');
 aplicarTema(m, 'negro', { ambiente, contornos });
 assert.equal(m.tinta.color.getHexString(), '161616');
 assert.equal(m.trazos.color.getHexString(), '161616');
 assert.equal(contornos.tinta.getHexString(), '161616');
 assert.equal(ambiente.color.getHexString(), 'e2e2de');
 assert.equal(m.calzada.color.getHexString(), 'ececea');
 assert.equal(m.peatonal.color.getHexString(), 'f3f3f1');
 for (const k of Object.keys(antes) as (keyof typeof m)[]) assert.equal(m[k], antes[k], `material nuevo: ${k}`);
});
