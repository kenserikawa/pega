// El recorrido de un jugador, tal como viaja: seis enteros por muestra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerDelNavegador, leerDelServidor } from '../comun/protocolo.ts';
import { escribirRuta, GESTOS, leerRuta, MAX_MUESTRAS, type Muestra } from '../comun/recorrido.ts';

const muestra = (t: number, x = 0): Muestra => ({ t, x, y: 1.234, z: -56.789, rumbo: 2.5, gesto: 'pie' });

test('ida y vuelta: un centímetro y un milirradián como mucho', () => {
 const m = GESTOS.map((gesto, i): Muestra => ({ t: i * 100.4, x: 123.4567 + i, y: 0.3333, z: -987.6543, rumbo: -9 + i * 2.7, gesto }));
 const r = leerRuta(escribirRuta(m))!;
 assert.equal(r.length, m.length);
 r.forEach((q, i) => {
  for (const k of ['x', 'y', 'z'] as const) assert.ok(Math.abs(q[k] - m[i][k]) <= 0.01);
  assert.ok(Math.abs(Math.sin(q.rumbo - m[i].rumbo)) < 0.0011 && Math.cos(q.rumbo - m[i].rumbo) > 0);
  assert.equal(q.gesto, m[i].gesto);
 });
});

test('lo que no es un recorrido se rechaza entero', () => {
 const bien = escribirRuta([muestra(0), muestra(100)]), con = (i: number, v: unknown) => bien.map((x, k) => (k === i ? v : x));
 assert.ok(leerRuta(bien));
 const largo = Array.from({ length: MAX_MUESTRAS + 1 }, (_, i) => muestra(i * 10));
 assert.ok(leerRuta(escribirRuta(largo.slice(1))));
 for (const x of [null, 'hola', {}, [], bien.slice(1), escribirRuta(largo), con(1, NaN), con(1, 0.5), con(1, '1'), con(6, 0), con(6, -5), con(0, -1), con(5, GESTOS.length), con(5, -1), con(1, 1_000_001), con(4, 3143)])
  assert.equal(leerRuta(x), null, JSON.stringify(x)?.slice(0, 60));
});

test('los mensajes nuevos se leen, y mal formados no', () => {
 const tramo = escribirRuta([muestra(0)]), de = (x: unknown) => JSON.stringify(x);
 assert.deepEqual(leerDelNavegador(de({ t: 'ruta', tramo })), { t: 'ruta', tramo });
 assert.equal(leerDelNavegador(de({ t: 'ruta', tramo: [1] })), null);
 assert.deepEqual(leerDelServidor(de({ t: 'ruta', quien: 7, tramo })), { t: 'ruta', quien: 7, tramo });
 assert.equal(leerDelServidor(de({ t: 'ruta', quien: -7, tramo })), null);
 assert.deepEqual(leerDelServidor(de({ t: 'sefue', quien: 7 })), { t: 'sefue', quien: 7 });
 for (const cada of [0, 2, 4, 10]) assert.deepEqual(leerDelServidor(de({ t: 'ritmo', cada })), { t: 'ritmo', cada });
 for (const cada of [0.01, 1, -2, '2', null]) assert.equal(leerDelServidor(de({ t: 'ritmo', cada })), null);
});
