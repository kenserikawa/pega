// El aspecto: una letra por parte, en el orden del catálogo. Lo de antes (tres letras) se sigue leyendo, y nunca pasa de lo que cabe en la base.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aspectoLimpio, escribirAspecto, leerAspecto, SIN_ASPECTO } from '../comun/aspecto.ts';
import { MAX_PARTES, PARTES, RAREZAS, SKINS, skinDe } from '../comun/skins.ts';

test('el catálogo: siete partes en su orden, las 24 skins con nombre y rareza, y lo de antes en su sitio', () => {
 assert.deepEqual(PARTES, ['gorro', 'mochila', 'extra', 'torso', 'piernas', 'cadena', 'macuto']);
 const todas = PARTES.flatMap(p => [...SKINS[p]]);
 assert.equal(todas.length, 24);
 for (const s of todas) { assert.ok(s.nombre.length > 0); assert.ok(RAREZAS.includes(s.rareza)); }
 for (const r of RAREZAS) assert.ok(todas.some(s => s.rareza === r), r);
 // los números de lo que ya estaba guardado no cambian
 assert.deepEqual(SKINS.gorro.slice(0, 5).map(s => s.nombre), ['Gorra', 'Gorro de lana', 'Chistera', 'Cono de obra', 'Caja de pizza']);
 assert.deepEqual(SKINS.mochila.map(s => s.nombre), ['Banderín', 'Alas de cartón', 'Capa']);
 assert.deepEqual(SKINS.extra.map(s => s.nombre), ['Gafas de sol', 'Nariz de payaso', 'Paloma al hombro']);
 assert.equal(skinDe('gorro', 0), null); assert.equal(skinDe('gorro', 7)!.nombre, 'Pasamontañas'); assert.equal(skinDe('gorro', 8), null);
});

test('ida y vuelta de siete letras', () => {
 const a = { gorro: 7, mochila: 3, extra: 1, torso: 1, piernas: 3, cadena: 2, macuto: 1 };
 assert.equal(escribirAspecto(a), '7311321');
 assert.deepEqual(leerAspecto('7311321'), a);
 for (const p of PARTES) for (let n = 0; n <= SKINS[p].length; n++) { const uno = { ...SIN_ASPECTO, [p]: n }; assert.deepEqual(leerAspecto(escribirAspecto(uno)), uno); }
 assert.equal(escribirAspecto(SIN_ASPECTO), ''); assert.deepEqual(leerAspecto(''), SIN_ASPECTO);
 assert.equal(aspectoLimpio('0000000'), '');
});

test('una de tres letras, la de antes, se lee como las tres primeras partes y del resto, nada', () => {
 assert.deepEqual(leerAspecto('213'), { ...SIN_ASPECTO, gorro: 2, mochila: 1, extra: 3 });
 assert.equal(aspectoLimpio('213'), '213', 'y se vuelve a escribir igual: lo guardado no cambia');
 assert.equal(aspectoLimpio('2130000'), '213'); assert.equal(escribirAspecto({ ...SIN_ASPECTO, gorro: 2, macuto: 1 }), '2000001');
 assert.equal(aspectoLimpio('000'), '');
});

test('una letra que no existe, o un texto de otro largo, no vale', () => {
 for (const mal of ['8000000', '0400000', '0004000', '000000z', '0000003', 'A000000', '00000', '21', '2130', '21300000', '213000000', ' 213', null, undefined, 7, {}]) {
  assert.equal(leerAspecto(mal), null, String(mal)); assert.equal(aspectoLimpio(mal), '');
 }
 assert.equal(escribirAspecto({ ...SIN_ASPECTO, gorro: 99 }), '', 'un número sin letra se escribe como nada');
});

test('nunca pasa de ocho letras: es lo que deja guardar la base', () => {
 assert.equal(MAX_PARTES, 8);
 assert.ok(PARTES.length <= MAX_PARTES);
 const lleno = Object.fromEntries(PARTES.map(p => [p, SKINS[p].length])) as typeof SIN_ASPECTO;
 assert.ok(escribirAspecto(lleno).length <= MAX_PARTES);
 for (const p of PARTES) assert.ok(SKINS[p].length < 36, `${p}: cada cosa es una sola letra`);
 const sql = readFileSync(new URL('../../../supabase/migrations/0001_cuentas.sql', import.meta.url), 'utf8');
 assert.match(sql, /aspecto ~ '\^\[0-9a-z\]\{0,8\}\$'/);
 assert.match(escribirAspecto(lleno), /^[0-9a-z]{0,8}$/);
});
