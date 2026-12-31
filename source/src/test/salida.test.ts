// Lo que se lee al salir de la comisaría o del hospital: solo lo que de verdad se ha perdido, y en singular si es una.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineasSalida } from '../calle/salida.ts';

test('comisaría: latas, racha, récord y que lo pintado sigue', () => {
 assert.deepEqual(lineasSalida({ tipo: 'comisaria', latas: 5, racha: 9, record: 12 }),
  { titulo: 'COMISARÍA', lineas: ['Te han requisado 5 latas', 'Racha perdida: 9 piezas', 'Récord: 12', 'Lo pintado sigue ahí.'] });
});
test('una lata y una pieza van en singular', () => {
 assert.deepEqual(lineasSalida({ tipo: 'comisaria', latas: 1, racha: 1, record: 1 }).lineas, ['Te han requisado 1 lata', 'Racha perdida: 1 pieza', 'Récord: 1', 'Lo pintado sigue ahí.']);
});
test('no anuncia lo que no se ha perdido', () => {
 assert.deepEqual(lineasSalida({ tipo: 'comisaria', latas: 0, racha: 0, record: 0 }).lineas, ['Lo pintado sigue ahí.']);
});
test('hospital: las latas perdidas y la cojera', () => {
 assert.deepEqual(lineasSalida({ tipo: 'hospital', latas: 2, racha: 0, record: 0 }), { titulo: 'HOSPITAL', lineas: ['Has perdido 2 latas', 'Cojeas 10 s', 'Lo pintado sigue ahí.'] });
});
test('el contador del día se ve siempre, y a la segunda avisa de lo que viene', () => {
 const con = (detenciones: number, causa: 'policia' | 'coche' = 'policia') => lineasSalida({ tipo: 'comisaria', latas: 0, racha: 0, record: 0, causa, detenciones });
 assert.deepEqual(con(1), { titulo: 'COMISARÍA', lineas: ['Detenciones: 1 de 3 hoy', 'Lo pintado sigue ahí.'] });
 assert.deepEqual(con(2), { titulo: 'COMISARÍA', aviso: 'Te queda 1: otra y hasta mañana', lineas: ['Detenciones: 2 de 3 hoy', 'Lo pintado sigue ahí.'] });
 assert.equal(lineasSalida({ tipo: 'comisaria', latas: 0, racha: 0, record: 0, causa: 'policia', detenciones: 2, local: true }).aviso, 'Te queda 1: otra y te fichan', 'en local no hay calabozo');
});
test('por un atropello se ve el contador, pero no el aviso: el coche no cuenta', () => {
 const x = lineasSalida({ tipo: 'hospital', latas: 0, racha: 0, record: 0, causa: 'coche', detenciones: 2 });
 assert.ok(x.lineas.includes('Detenciones: 2 de 3 hoy'));
 assert.equal(x.aviso, undefined);
});
