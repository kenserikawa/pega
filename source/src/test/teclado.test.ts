import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AJUSTES } from '../calle/ajustes.ts';
import { tramos } from '../calle/pared.ts';
import { aZona, deZona } from '../calle/piezas.ts';
import { accionDe, encendidas, Pincel } from '../calle/teclado.ts';

test('las teclas hacen lo que toca en cada momento, y nunca pisan las de andar y saltar', () => {
 assert.deepEqual(['e', 'f', 'm', 'Delete', 'r', '1'].map(k => accionDe(k, 'calle')), ['pegar', 'pintar', 'mapa', 'quitar', null, null]);
 assert.deepEqual(['e', 'Enter', 'r', 'Escape', 'f', 'm'].map(k => accionDe(k, 'apuntar')), ['pegar-aqui', 'pegar-aqui', 'firma', 'cancelar', null, null]);
 assert.deepEqual(['q', 'e', 'z', 'x', 'f', 'Escape', 'm'].map(k => accionDe(k, 'crear')), ['color-antes', 'color-despues', 'fino', 'grueso', 'cancelar', 'cancelar', null]);
 assert.deepEqual(['1', '7', '0', '8'].map(k => accionDe(k, 'crear')), [{ color: 0 }, { color: 6 }, null, null]);
 assert.deepEqual(['m', 'e'].map(k => accionDe(k, 'aire')), ['mapa', null]);
 for (const c of ['calle', 'apuntar', 'crear', 'aire'] as const) for (const k of ['w', 'a', 's', 'd', ' ', 'Shift', 'ArrowUp', 'ArrowLeft']) assert.equal(accionDe(k, c), null, `${c} ${k}`);
});
test('da igual que estén las mayúsculas puestas', () => assert.equal(accionDe('E', 'calle'), 'pegar'));

test('las flechas encienden la tecla que hace lo mismo; andando, ← y → giran la cámara y no encienden A ni D', () => {
 const con = (k: string, m: 'calle' | 'apuntar' | 'crear') => [...encendidas([k], m)];
 assert.deepEqual(con('ArrowUp', 'calle'), ['ArrowUp', 'w']);
 assert.deepEqual(con('ArrowDown', 'crear'), ['ArrowDown', 's']);
 assert.deepEqual(con('ArrowLeft', 'calle'), ['ArrowLeft']);
 assert.deepEqual(con('ArrowLeft', 'crear'), ['ArrowLeft', 'a']);
 assert.deepEqual(con('Enter', 'apuntar'), ['Enter', 'e']);
 assert.deepEqual(con('Enter', 'calle'), ['Enter']);
});

test('pincel: WASD y flechas lo mueven igual, en diagonal no corre más y no se sale de la zona', () => {
 for (const [der, arr] of [['d', 'w'], ['ArrowRight', 'ArrowUp']]) {
  const p = new Pincel();
  assert.ok(p.tecla(der, true, false));
  p.avanzar(0.5);
  assert.ok(Math.abs(p.x - 400) < 1e-6 && p.y === 0, `${p.x}`);
  p.tecla(arr, true, false);
  p.avanzar(0.1);
  assert.ok(Math.abs(Math.hypot(p.x - 400, p.y) - 80) < 1e-6);
  p.avanzar(60);
  assert.ok(p.x < (AJUSTES.zona.ancho / 2) * 1000 && p.y < (AJUSTES.zona.alto / 2) * 1000 && p.x > 990);
 }
});
test('pincel: Mayúsculas va al doble, Espacio pinta mientras se mantiene, y soltar lo para todo', () => {
 const p = new Pincel();
 p.tecla('a', true, true); p.avanzar(0.25);
 assert.ok(Math.abs(p.x + 400) < 1e-6);
 assert.equal(p.tecla(' ', true, false), true); assert.equal(p.pinta, true);
 p.tecla(' ', false, false); assert.equal(p.pinta, false);
 p.tecla(' ', true, false); p.soltar();
 const x = p.x;
 assert.equal(p.avanzar(1), false); assert.deepEqual([p.x, p.pinta], [x, false]);
 assert.equal(p.tecla('e', true, false), false);
});
test('deZona es la vuelta de aZona, en las cuatro paredes', () => {
 const casa = { id: 'e', planta: [[50, 50], [60, 50], [60, 60], [50, 60], [50, 50]] as [number, number][], plantas: 3, altura: 9.6 };
 for (const t of tramos(casa)) for (const [x, y] of [[0, 0], [999, -749], [-300, 200]]) {
  const s = { tramo: t, s: 5, y: 1.25 }, v = deZona(s, x, y);
  assert.ok(v instanceof THREE.Vector3);
  const r = aZona(s, v)!;
  assert.ok(Math.abs(r[0] - x) < 1e-6 && Math.abs(r[1] - y) < 1e-6, String(r));
 }
});
