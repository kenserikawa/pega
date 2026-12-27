import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Entrada, queHaceElClic } from '../calle/entrada.ts';
import { QUIETO } from '../calle/fisica.ts';

const casi = (a: readonly number[], b: readonly number[]) => a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < 1e-9, `${a} ≠ ${b}`));
const con = (...teclas: string[]) => { const e = new Entrada(); for (const t of teclas) e.tecla(t, true, false); return e; };

test('W va hacia donde mira la cámara, y D a su derecha', () => {
 casi(con('w').orden(0).dir, [0, 1]);
 casi(con('w').orden(Math.PI / 2).dir, [1, 0]);
 casi(con('d').orden(0).dir, [-1, 0]); // mirando a +z, la derecha es −x
 casi(con('ArrowDown').orden(0).dir, [0, -1]);
});
test('en diagonal no va más deprisa, y dos teclas contrarias se anulan', () => {
 assert.ok(Math.abs(Math.hypot(...con('w', 'd').orden(0.7).dir) - 1) < 1e-9);
 assert.deepEqual(con('w', 's').orden(0).dir, [0, 0]);
});
test('Mayúsculas a mitad de carrera cambia la velocidad', () => {
 const e = con('w');
 assert.equal(e.orden(0).corre, false);
 e.tecla('Shift', true, true); assert.equal(e.orden(0).corre, true);
 e.tecla('Shift', false, false); assert.equal(e.orden(0).corre, false);
});
test('joystick: con un roce no se mueve, a medio recorrido anda y al borde corre', () => {
 const e = new Entrada();
 const con = (x: number, y: number) => { e.joystick(x, y); return e.orden(0); };
 assert.deepEqual(con(0.05, 0.1).dir, [0, 0]);
 casi(con(0, 0.5).dir, [0, 1]); assert.equal(con(0, 0.5).corre, false);
 casi(con(0.95, 0).dir, [-1, 0]); assert.equal(con(0.95, 0).corre, true);
 e.joystick(0, 0); assert.equal(e.activa, false);
});
test('mantener Espacio salta una vez; soltarlo y pulsarlo, otra', () => {
 const e = new Entrada();
 e.tecla(' ', true, false); assert.equal(e.orden(0).saltar, true);
 e.tecla(' ', true, false); assert.equal(e.orden(0).saltar, false);
 e.tecla(' ', false, false); e.tecla(' ', true, false); assert.equal(e.orden(0).saltar, true);
 e.saltar(); assert.equal(e.orden(0).saltar, true); assert.equal(e.orden(0).saltar, false);
});
test('las flechas de los lados giran la cámara, no mueven', () => {
 assert.equal(con('ArrowLeft').giro, 1); assert.equal(con('ArrowRight').giro, -1); assert.equal(con('ArrowLeft', 'ArrowRight').giro, 0);
 assert.deepEqual(con('ArrowLeft').orden(0).dir, [0, 0]);
});
test('dice qué teclas usa', () => {
 const e = new Entrada();
 for (const k of ['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ']) assert.equal(e.tecla(k, true, false), true, k);
 for (const k of ['e', 'Tab', 'Enter', 'Shift', 'Escape']) assert.equal(e.tecla(k, true, false), false, k);
});
test('soltar para todo: teclas, Mayúsculas, joystick y salto', () => {
 const e = con('w', 'ArrowLeft', ' ');
 e.tecla('Shift', true, true); e.joystick(0, 1);
 assert.equal(e.activa, true);
 e.soltar();
 assert.deepEqual(e.orden(1), QUIETO); assert.equal(e.giro, 0); assert.equal(e.activa, false);
});
test('el clic captura el ratón solo con ratón, sin capturar, sin haberlo negado el navegador y fuera del modo pegar', () => {
 for (let k = 0; k < 16; k++) {
  const s = { tactil: !!(k & 1), capturado: !!(k & 2), capturaNegada: !!(k & 4), modoPegar: !!(k & 8) };
  assert.equal(queHaceElClic(s), k === 0 ? 'capturar' : 'tocar', JSON.stringify(s));
 }
});
