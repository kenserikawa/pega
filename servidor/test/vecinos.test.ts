// A quién se ve y cada cuánto hay que contarlo: solo con lo guardado en cada conexión.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alrededor } from '../../source/src/comun/cuadros.ts';
import { escribirPolicia, type Fase } from '../../source/src/comun/policia.ts';
import { escribirRuta } from '../../source/src/comun/recorrido.ts';
import { coger, dado, lata, mover, type Presente, repartir, ritmoDe } from '../src/vecinos.ts';

const tramo = (x: number, t = 0) => escribirRuta([{ t, x, y: 0, z: 10, rumbo: 0, gesto: 'pie' }]);
const nuevo = (quien: number, x: number, sabido = false): Presente => ({ quien, cuadros: alrededor([x, 10]), donde: sabido ? tramo(x) : null, cada: 0, ve: [] });
const para = (r: ReturnType<typeof repartir>, a: number) => r.filter(e => e.a === a).map(e => e.m);

test('el ritmo: según lo cerca que haya alguien y lo gastado hoy', () => {
 const yo = nuevo(1, 10, true);
 assert.equal(ritmoDe(yo, [], 0), 0);
 assert.equal(ritmoDe(yo, [nuevo(2, 900, true)], 0), 0);
 assert.equal(ritmoDe(yo, [nuevo(2, 390)], 0), 2);         // no se sabe dónde está
 // a cuántos metros, y lo que toca con 0, 50.000, 65.000 y 80.000
 for (const [m, ...toca] of [[20, 2, 2, 4, 0], [79, 2, 2, 4, 0], [81, 4, 10, 10, 0], [299, 4, 10, 10, 0], [301, 10, 10, 10, 0]])
  assert.deepEqual([0, 50_000, 65_000, 80_000].map(g => ritmoDe(yo, [nuevo(2, 10 + m, true)], g)), toca, `a ${m} m`);
 assert.deepEqual([49_999, 64_999, 79_999].map(g => ritmoDe(yo, [nuevo(2, 109, true)], g)), [4, 10, 10]);
 assert.equal(ritmoDe(yo, [nuevo(2, 210, true), nuevo(3, 20, true)], 0), 2); // manda el más cercano
});

test('entre 60 y 80 m se queda en el ritmo que lleve', () => {
 const a = (cada: number, m: number) => ritmoDe({ ...nuevo(1, 10, true), cada }, [nuevo(2, 10 + m, true)], 0);
 assert.deepEqual([59, 61, 79, 81].map(m => a(2, m)), [2, 2, 2, 4]);
 assert.deepEqual([59, 61, 79, 81].map(m => a(4, m)), [2, 4, 4, 4]);
 assert.deepEqual([59, 61, 79].map(m => a(10, m)), [2, 4, 4]);
});

test('quien está sin ver nada no entra en la cuenta', () => {
 assert.equal(ritmoDe(nuevo(1, 10), [{ ...nuevo(2, 10), cuadros: [] }], 0), 0);
 assert.equal(ritmoDe({ ...nuevo(1, 10), cuadros: [] }, [nuevo(2, 10)], 0), 0);
});

test('al llegar alguien se avisa a los dos, y ve dónde está el otro', () => {
 const a = nuevo(1, 10), b = nuevo(2, 50);
 assert.deepEqual(repartir([a], 0), []);
 assert.deepEqual(repartir([a, b], 0), [{ a: 1, m: { t: 'ritmo', cada: 2 } }, { a: 2, m: { t: 'ritmo', cada: 2 } }]);
 assert.deepEqual(mover([a, b], a, tramo(12), 0), [{ a: 2, m: { t: 'ruta', quien: 1, tramo: tramo(12) } }]);
 const c = nuevo(3, 60), r = repartir([a, b, c], 0);
 assert.deepEqual(para(r, 3), [{ t: 'ritmo', cada: 2 }, { t: 'ruta', quien: 1, tramo: tramo(12) }]);
 assert.deepEqual(repartir([a, b, c], 0), []); // sin cambios, nada
});

test('de una ruta se guarda solo la última muestra', () => {
 const a = nuevo(1, 10), b = nuevo(2, 50);
 repartir([a, b], 0);
 mover([a, b], a, [...tramo(12, 0), ...tramo(14, 100)], 0);
 assert.deepEqual(a.donde, tramo(14, 100));
});

test('al alejarse o irse se dice, y quien se queda solo deja de mandar', () => {
 const a = nuevo(1, 10, true), b = nuevo(2, 50, true), c = nuevo(3, 60, true);
 repartir([a, b, c], 0);
 assert.deepEqual(repartir([a, b], 0), [{ a: 1, m: { t: 'sefue', quien: 3 } }, { a: 2, m: { t: 'sefue', quien: 3 } }]);
 b.cuadros = alrededor([900, 10]);
 const r = repartir([a, b], 0);
 for (const [yo, otro] of [[1, 2], [2, 1]]) assert.deepEqual(para(r, yo), [{ t: 'ritmo', cada: 0 }, { t: 'sefue', quien: otro }]);
 assert.equal(a.donde, null); // parado de contar, ya no se sabe dónde está
});

test('al 80 % del cupo se apagan los muñecos', () => {
 const a = nuevo(1, 10, true), b = nuevo(2, 50, true);
 repartir([a, b], 0);
 assert.deepEqual(para(repartir([a, b], 80_000), 1), [{ t: 'ritmo', cada: 0 }, { t: 'sefue', quien: 2 }]);
 assert.deepEqual(mover([a, b], a, tramo(12), 80_001), []); // la que venía de camino
 assert.equal(repartir([a, b], 0).length, 2);               // al día siguiente vuelven
});

test('al despertar, con solo lo guardado, sigue igual', () => {
 const todos = [nuevo(1, 10), nuevo(2, 50), nuevo(3, 350, true)];
 repartir(todos, 0);
 mover(todos, todos[0], tramo(12), 0);
 const otra: Presente[] = JSON.parse(JSON.stringify(todos));
 assert.deepEqual(repartir(otra, 0), []);
 assert.deepEqual(mover(otra, otra[1], tramo(40), 0), mover(todos, todos[1], tramo(40), 0));
});

// ---------- las persecuciones ----------
const conPolicia = (fase: Fase, n = 1) => ({ cada: 2, policia: escribirPolicia({ fase, secreta: false, polis: [], vehiculos: Array.from({ length: n }, (_, id) => ({ id, clase: 'coche', muestras: [{ t: 0, x: 1, y: 0, z: 2, rumbo: 0, gesto: 'con' }] })) }) });
const huyendo = (cada = 2): Presente => ({ ...nuevo(1, 10, true), huye: true, cada });

test('a quien huye se le cuenta cada 2 s ya desde los 300 m, para que llegue sin retraso', () => {
 for (const [m, ...toca] of [[299, 2, 2, 4, 0], [100, 2, 2, 4, 0], [301, 10, 10, 10, 0]])
  assert.deepEqual([0, 50_000, 65_000, 80_000].map(g => ritmoDe(huyendo(), [nuevo(2, 10 + m, true)], g)), toca, `a ${m} m`);
});

test('quien huye con alguien cerca cuenta por dónde va cada medio segundo; los demás, como siempre', () => {
 for (const [cada, x, gastado, sale] of [[2, 59, 0, 0.5], [2, 61, 0, 2], [0.5, 79, 0, 0.5], [0.5, 81, 0, 2], [2, 59, 49_999, 0.5], [2, 59, 50_000, 2], [0.5, 59, 79_999, 2], [2, 59, 80_000, 0]])
  assert.equal(ritmoDe(huyendo(cada), [nuevo(2, x, true)], gastado), sale, `a ${x - 10} m, con ${gastado}`);
 assert.equal(ritmoDe(huyendo(), [], 0), 0);
 assert.equal(ritmoDe(huyendo(), [nuevo(2, 11)], 0), 2);   // no se sabe dónde está
 assert.equal(ritmoDe(huyendo(), [nuevo(2, 311, true)], 0), 10);
 assert.equal(ritmoDe(nuevo(1, 10, true), [nuevo(2, 59, true)], 0), 2);
 assert.equal(ritmoDe(nuevo(2, 59, true), [huyendo()], 0), 2);
 assert.equal(ritmoDe(huyendo(), [nuevo(3, 300, true), nuevo(2, 59, true)], 0), 0.5);
});

test('huye mientras viene, lo persigue o lo tiene; al irse la policía, ya no', () => {
 for (const [mas, cada] of [[conPolicia('aviso'), 0.5], [conPolicia('persecucion'), 0.5], [conPolicia('detenido'), 0.5], [conPolicia('vuelta'), 2], [conPolicia('persecucion', 0), 2], [{}, 2]] as const) {
  const a = nuevo(1, 10, true), b = nuevo(2, 30, true);
  mover([a, b], a, tramo(10), 0, conPolicia('persecucion'));
  assert.equal(a.cada, 0.5);
  mover([a, b], a, tramo(10), 0, mas);
  assert.deepEqual([a.cada, b.cada], [cada, 2]);
 }
});

test('la policía y el ritmo llegan tal cual a quien lo ve', () => {
 const a = nuevo(1, 10), b = nuevo(2, 50), mas = conPolicia('persecucion');
 repartir([a, b], 0);
 assert.deepEqual(para(mover([a, b], a, tramo(12), 0, mas), 2), [{ t: 'ruta', quien: 1, tramo: tramo(12), ...mas }]);
 assert.deepEqual(para(mover([a, b], a, tramo(12), 0), 2), [{ t: 'ruta', quien: 1, tramo: tramo(12) }]);
});

test('una lata llega solo a quien se ve', () => {
 const a = nuevo(1, 10, true), b = nuevo(2, 50, true), c = nuevo(3, 900, true), todos = [a, b, c];
 repartir(todos, 0);
 assert.deepEqual(lata(todos, b, 1, 77), [{ a: 1, m: { t: 'lata', de: 2, poli: 77 } }]);
 for (const quien of [2, 3, 99]) assert.deepEqual(lata(todos, b, quien, 77), []);
 repartir(todos, 80_000);
 assert.deepEqual(lata(todos, b, 1, 77), []);
});

test('pedir un policía llega si los dos se ven; la contestación, si se ve a quien lo pidió', () => {
 const a = nuevo(1, 10, true), b = nuevo(2, 50, true), c = nuevo(3, 900, true), todos = [a, b, c];
 repartir(todos, 0);
 assert.deepEqual(coger(todos, b, 1, 77), [{ a: 1, m: { t: 'coger', de: 2, poli: 77 } }]);
 for (const si of [true, false]) assert.deepEqual(dado(todos, a, 2, 77, si), [{ a: 2, m: { t: 'dado', de: 1, poli: 77, si } }]);
 for (const quien of [2, 3, 99]) { assert.deepEqual(coger(todos, b, quien, 77), []); assert.deepEqual(dado(todos, b, quien, 77, true), []); }
 a.ve = [];
 assert.deepEqual(coger(todos, b, 1, 77), [], 'el sí no podría volver');
});

test('a dónde señalas viaja con el recorrido, tal cual, a quien te ve', () => {
 const a = nuevo(1, 10), b = nuevo(2, 50), senala = escribirRuta([{ t: 0, x: 12, y: 0, z: 10, rumbo: 0, gesto: 'senala' }]);
 repartir([a, b], 0);
 assert.deepEqual(mover([a, b], a, senala, 0, { cada: 2, mira: [-420, 310] }), [{ a: 2, m: { t: 'ruta', quien: 1, tramo: senala, cada: 2, mira: [-420, 310] } }]);
 // Sin ella, el mensaje es el de siempre.
 assert.deepEqual(mover([a, b], a, tramo(13, 100), 0, { cada: 2 }), [{ a: 2, m: { t: 'ruta', quien: 1, tramo: tramo(13, 100), cada: 2 } }]);
});
