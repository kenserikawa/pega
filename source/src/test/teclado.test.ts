import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { tramos } from '../calle/pared.ts';
import { aZona, deZona } from '../calle/piezas.ts';
import { accionDe, AEREA_DESDE_LA_CALLE, encendidas, nombreRaton, Pincel } from '../calle/teclado.ts';

test('las teclas hacen lo que toca en cada momento, y nunca pisan las de andar y saltar', () => {
 assert.deepEqual(['e', 'f', 'Delete', 'j', '1'].map(k => accionDe(k, 'calle')), ['pegar', 'pintar', 'quitar', null, null]);
 assert.deepEqual(['e', 'Enter', 'r', 't', 'Escape', 'f', 'm'].map(k => accionDe(k, 'apuntar')), ['pegar-aqui', 'pegar-aqui', 'firma', 'tamano', 'cancelar', null, null]);
 assert.deepEqual(['q', 'e', 'z', 'x', 'f', 'Escape', 'm'].map(k => accionDe(k, 'crear')), ['color-antes', 'color-despues', 'fino', 'grueso', 'cancelar', 'cancelar', null]);
 assert.deepEqual(['1', '8', '0', '9'].map(k => accionDe(k, 'crear')), [{ color: 0 }, { color: 7 }, null, null]);
 assert.deepEqual(['m', 'e'].map(k => accionDe(k, 'aire')), ['mapa', null]);
 for (const c of ['calle', 'apuntar', 'crear', 'aire'] as const) for (const k of ['w', 'a', 's', 'd', ' ', 'Shift', 'ArrowUp', 'ArrowLeft']) assert.equal(accionDe(k, c), null, `${c} ${k}`);
});
test('en la calle, M no sube a la vista aérea mientras esté quitada (la vista aérea sigue: solo se quita el paso)', () => {
 assert.equal(AEREA_DESDE_LA_CALLE, false);
 assert.equal(accionDe('m', 'calle'), 'plano', 'abre el mapa ampliado');
 assert.equal(accionDe('m', 'aire'), 'mapa', 'desde el aire se sigue bajando con M');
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

const ZONA = { ancho: 3, alto: 1.9 };
test('pincel: WASD y flechas lo mueven igual, en diagonal no corre más y no se sale de la zona', () => {
 for (const [der, arr] of [['d', 'w'], ['ArrowRight', 'ArrowUp']]) {
  const p = new Pincel();
  assert.ok(p.tecla(der, true, false));
  p.avanzar(0.5, ZONA);
  assert.ok(Math.abs(p.x - 400) < 1e-6 && p.y === 0, `${p.x}`);
  p.tecla(arr, true, false);
  p.avanzar(0.1, ZONA);
  assert.ok(Math.abs(Math.hypot(p.x - 400, p.y) - 80) < 1e-6);
  p.avanzar(60, ZONA);
  assert.ok(p.x < 1500 && p.y < 950 && p.x > 1490 && p.y > 940);
 }
});
test('pincel: Mayúsculas va al doble, Espacio pinta mientras se mantiene, y soltar lo para todo', () => {
 const p = new Pincel();
 p.tecla('a', true, true); p.avanzar(0.25, ZONA);
 assert.ok(Math.abs(p.x + 400) < 1e-6);
 assert.equal(p.tecla(' ', true, false), true); assert.equal(p.pinta, true);
 p.tecla(' ', false, false); assert.equal(p.pinta, false);
 p.tecla(' ', true, false); p.soltar();
 const x = p.x;
 assert.equal(p.avanzar(1, ZONA), false); assert.deepEqual([p.x, p.pinta], [x, false]);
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
test('teclado: C agacha en la calle y en ningún otro momento', () => assert.deepEqual((['calle', 'aire', 'apuntar', 'crear'] as const).map(m => accionDe('c', m)), ['agacharse', null, null, null]));

test('un solo ratón: su nombre dice lo que se está haciendo con él', () => {
 assert.equal([...encendidas(['ArrowUp', 'w'], 'crear', true)].join(), 'ArrowUp,w');
 assert.equal([...encendidas(['ArrowUp'], 'crear', true)].join(), 'ArrowUp', 'con el extintor las flechas llevan el pincel, no la vista');
 const di = (momento: Parameters<typeof nombreRaton>[1], ...k: string[]) => nombreRaton(new Set(k), momento);
 assert.deepEqual([di('aire'), di('aire', 'clic'), di('aire', 'central'), di('aire', 'acerca'), di('aire', 'aleja')], ['Girar', 'Girar', 'Mover', 'Acercar', 'Alejar']);
 assert.deepEqual([di('calle', 'central'), di('calle', 'acerca'), di('apuntar', 'clic')], ['Mirar', 'Mirar', 'Elegir sitio']); // ahí la rueda y su botón no hacen nada
 assert.deepEqual([di('crear', 'clic'), di('crear', 'acerca')], ['Pintar', 'Grosor']);
});
test('teclado: H cambia de hoja al pintar y habla con la gente en la calle; X deja una pieza a medias solo en la calle', () => {
 assert.deepEqual((['crear', 'calle', 'aire', 'apuntar'] as const).map(m => accionDe('h', m)), ['hoja', 'hablar', null, null]);
 assert.deepEqual((['crear', 'calle', 'aire', 'apuntar'] as const).map(m => accionDe('x', m)), ['grueso', 'dejar', null, null]);
});

test('la T: en la calle, el metro; apuntando, el tamaño', () => {
 assert.equal(accionDe('T', 'calle'), 'metro');
 assert.equal(accionDe('t', 'apuntar'), 'tamano');
 assert.equal(accionDe('t', 'crear'), null);
});

test('el extintor: en la calle, R lo monta o lo recarga y G lo deja; apuntando, la R sigue siendo la firma', () => {
 assert.deepEqual((['calle', 'aire', 'apuntar', 'crear'] as const).map(m => accionDe('g', m)), ['soltar-extintor', null, null, null]);
 assert.deepEqual((['calle', 'aire', 'apuntar', 'crear'] as const).map(m => accionDe('r', m)), ['extintor', null, 'firma', null]);
});
