import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import { CORRER, crearJugador, ESPRINTAR, type Orden, pasoJugador } from '../calle/fisica.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Stamina } from '../calle/stamina.ts';
import { ZONA_PRUEBA } from './zonaPrueba.ts';

const { dura, espera, recarga } = AJUSTES.stamina, DT = 1 / 60;
/** Segundos que da para esprintar durante `s` segundos. */
const pasar = (x: Stamina, corre: boolean, s: number) => { let n = 0; for (let k = 0; k < Math.round(s / DT); k++) if (x.avanzar(corre, DT)) n++; return n * DT; };

test('llena da para 15 s de sprint, y luego no aunque se siga corriendo', () => {
 const x = new Stamina();
 assert.equal(dura, 15);
 assert.ok(Math.abs(pasar(x, true, dura + 5) - 15) < 0.05);
 assert.equal(x.valor, 0);
});
test('no recarga hasta pasado el descanso, y luego se llena', () => {
 const x = new Stamina();
 pasar(x, true, dura + 2);
 pasar(x, false, espera - 0.1); assert.equal(x.valor, 0);
 pasar(x, false, 0.1 + recarga / 2); assert.ok(Math.abs(x.valor - 0.5) < 0.02, `${x.valor}`);
 pasar(x, false, recarga); assert.equal(x.valor, 1); assert.ok(x.llena);
});
test('lo gastado a medias se guarda: el siguiente sprint dura lo que quede', () => {
 const x = new Stamina();
 pasar(x, true, 1); pasar(x, false, espera / 2);
 assert.ok(Math.abs(pasar(x, true, dura + 5) - (dura - 1)) < 0.05);
});
test('volver a correr un instante reinicia el descanso', () => {
 const x = new Stamina();
 pasar(x, true, dura + 2);
 for (let k = 0; k < 10; k++) { pasar(x, false, espera * 0.8); pasar(x, true, DT); }
 assert.equal(x.valor, 0);
});
test('sin mover el tiempo no cambia nada', () => { const x = new Stamina(); x.avanzar(true, 0); assert.equal(x.valor, 1); });
test('esprintando se va más deprisa que corriendo y que la policía, y al acabarse se vuelve a correr', () => {
 assert.ok(ESPRINTAR > AJUSTES.policia.velocidad && ESPRINTAR > CORRER);
 const m = crearMundo(ZONA_PRUEBA), o: Orden = { dir: [1, 0], corre: true, saltar: false };
 let j = crearJugador(m, [10, 20], Math.PI / 2);
 const ir = (x: Orden, s: number) => { for (let k = 0; k < s * 60; k++) j = pasoJugador(m, j, x, DT); return Math.hypot(...j.v); };
 assert.ok(Math.abs(ir({ ...o, velocidad: ESPRINTAR }, 1.5) - ESPRINTAR) < 1e-6);
 assert.ok(Math.abs(ir(o, 0.5) - CORRER) < 1e-6);
});
