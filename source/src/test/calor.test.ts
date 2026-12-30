// El calor: sube cuando te ven, baja con la calma o al terminar limpio, a 0 si te cogen. Con 0, la patrulla de hoy; lo guardado roto no rompe nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import { alCogerte, alTerminarLimpio, alVerte, type Calor, calorNuevo, efectos, guardarCalor, leerCalor, pasoCalor } from '../calle/calor.ts';

const de = (nivel: number, frio = 0): Calor => ({ version: 1, nivel, frio });
const almacen = (x: Record<string, string> = {}) => ({ x, getItem: (k: string) => x[k] ?? null, setItem: (k: string, v: string) => { x[k] = v; } });

test('sube de 1 en 1, de 2 en 2 si estabas en alto, y no pasa de 4', () => {
 const uno = alVerte(calorNuevo(), false);
 assert.deepEqual(uno, de(1));
 assert.equal(alVerte(uno, false).nivel, 2);
 assert.equal(alVerte(uno, true).nivel, 3);
 assert.equal(alVerte(de(3), true).nivel, 4);
 assert.equal(alVerte(de(4), false).nivel, 4);
});

test('90 s tranquilos bajan 1 y 89 no; los tranquilos se acumulan paso a paso', () => {
 assert.deepEqual(pasoCalor(de(3), 89, false), de(3, 89));
 assert.deepEqual(pasoCalor(de(3), 90, false), de(2));
 assert.deepEqual(pasoCalor(de(3, 89), 1, false), de(2));
 assert.deepEqual(pasoCalor(de(3), 200, false), de(1, 20));
});

test('los 90 s son seguidos: con persecución no baja y se pierde lo acumulado', () => {
 const perseguido = pasoCalor(pasoCalor(de(3), 89, false), 500, true);
 assert.deepEqual(perseguido, de(3));
 assert.equal(pasoCalor(perseguido, 1, true), perseguido);
 const uno = pasoCalor(perseguido, 1, false);
 assert.deepEqual(uno, de(3, 1));
 assert.deepEqual(pasoCalor(uno, 89, false), de(2));
});

test('sin calor no se guarda calma para el siguiente', () => {
 assert.deepEqual(pasoCalor(calorNuevo(), 89, false), calorNuevo());
 assert.deepEqual(pasoCalor(de(1), 200, false), calorNuevo());
});

test('terminar limpio baja 2 y no pasa de 0; que te cojan, a 0', () => {
 assert.deepEqual(alTerminarLimpio(de(3, 40)), de(1, 40));
 assert.deepEqual(alTerminarLimpio(de(1, 40)), calorNuevo());
 assert.deepEqual(alTerminarLimpio(calorNuevo()), calorNuevo());
 assert.deepEqual(alCogerte(de(4, 40)), calorNuevo());
});

test('con calor 0, los valores de hoy', () => {
 assert.deepEqual(efectos(0), { espera: 1, vista: AJUSTES.vista, sinVerte: AJUSTES.policia.sinVerte, motos: AJUSTES.moto.sale, vigilada: AJUSTES.radioVigilada });
});

test('subir de nivel nunca afloja la patrulla, y en el 4 las motos vienen el 45 % de las veces', () => {
 const n = AJUSTES.calor.niveles;
 for (let i = 1; i < n.length; i++) {
  assert.ok(n[i].espera <= n[i - 1].espera, `espera en ${i}`);
  for (const k of ['vista', 'sinVerte', 'motos', 'vigilada'] as const) assert.ok(n[i][k] >= n[i - 1][k], `${k} en ${i}`);
 }
 assert.equal(n[4].motos, 0.45);
});

test('un nivel que no es de 0 a 4 se acota, redondeando hacia abajo', () => {
 const n = AJUSTES.calor.niveles;
 assert.equal(n.length, AJUSTES.calor.maximo + 1);
 n.forEach((x, i) => assert.equal(efectos(i), x));
 assert.equal(efectos(-1), n[0]);
 assert.equal(efectos(7), n[4]);
 assert.equal(efectos(2.9), n[2]);
 assert.equal(efectos(NaN), n[0]);
});

test('sin calor se lee sin calma acumulada, aunque se hubiera guardado', () => {
 assert.deepEqual(leerCalor(almacen({ k: JSON.stringify(de(0, 50)) }), 'k'), calorNuevo());
});

test('se guarda y se lee igual; lo que no se entiende es como si no hubiera', () => {
 const a = almacen(), c = de(3, 41.5);
 assert.equal(guardarCalor(a, 'k', c), true);
 assert.deepEqual(leerCalor(a, 'k'), c);
 assert.equal(leerCalor(a, 'otra'), null);
 assert.equal(leerCalor(null, 'k'), null);
 for (const malo of ['{', '3', '[]', JSON.stringify({ ...c, version: 2 }), JSON.stringify({ ...c, nivel: 7 }), JSON.stringify({ ...c, nivel: -1 }), JSON.stringify({ ...c, nivel: 1.5 }),
  JSON.stringify({ ...c, frio: -1 }), JSON.stringify({ ...c, frio: null }), JSON.stringify({ ...c, frio: 90 })]) assert.equal(leerCalor(almacen({ k: malo }), 'k'), null, malo);
 assert.equal(leerCalor({ getItem: () => { throw new Error('sin permiso'); } }, 'k'), null);
 assert.equal(guardarCalor(null, 'k', c), false);
 assert.equal(guardarCalor({ setItem: () => { throw new Error('sin sitio'); } }, 'k', c), false);
});
