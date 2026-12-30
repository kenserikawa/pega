// El cuaderno en pantalla y por dónde se abre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUADERNO_NUEVO } from '../calle/cuaderno.ts';
import { accionDe } from '../calle/teclado.ts';
import { componente } from './componente.ts';

const C = await componente('calle/Cuaderno.tsx'), M = await componente('calle/Menu.tsx');
const CAJA = { left: 10, top: 20, width: 400, height: 300 };
const LISTA = { trazos: [{ color: '#f96358', grosor: 50, puntos: [-900, -500, 900, -500, 900, 500, -900, 500] }], cambiada: 1 };
const con = (...hojas: object[]) => C.pintar('Cuaderno', { cuaderno: { ...CUADERNO_NUEVO, hojas: CUADERNO_NUEVO.hojas.map((h, i) => hojas[i] ?? h) }, alCambiar: () => true, alCerrar() {} });

test('aHoja: del dedo a los milímetros de la hoja, sin salirse', () => {
 assert.deepEqual(C.aHoja(210, 170, CAJA), [0, 0]);
 assert.deepEqual(C.aHoja(10, 20, CAJA), [-1000, 750]);
 assert.deepEqual(C.aHoja(410, 320, CAJA), [1000, -750]);
 assert.deepEqual(C.aHoja(-300, 900, CAJA), [-1000, -750]);
});
test('cuaderno: cuatro hojas, la de la crew cerrada, y dice qué le falta a la que se ve', () => {
 const h = con();
 assert.equal(h.match(/role="tab"/g)!.length, 4);
 assert.match(h, /<button[^>]*role="tab"[^>]*disabled=""[^>]*>[^<]*<?[^/]*[Cc]rew/); assert.match(h, /En el online, la pieza de tu crew\./);
 assert.match(h, /Dibuja tu pieza\./);
 assert.match(con({ trazos: [], cambiada: 0 }, { trazos: [{ ...LISTA.trazos[0], puntos: [0, 0, 100, 0] }], cambiada: 1 }), /Le falta trazo\./);
 assert.match(con({ trazos: [], cambiada: 0 }, LISTA), /Lista para pintar\./);
});
test('cuaderno: L lo abre en la calle y solo allí; el menú, también, si se puede', () => {
 assert.deepEqual((['calle', 'crear', 'aire', 'apuntar'] as const).map(m => accionDe('l', m)), ['cuaderno', null, null, null]);
 const menu = (alCuaderno?: () => void) => M.pintar('Menu', { pausa: false, parado: false, cuenta: null, online: false, alJugar() {}, alCerrar() {}, alCuaderno });
 assert.match(menu(() => {}), /<button[^>]*>Cuaderno/); assert.doesNotMatch(menu(), /Cuaderno/);
});
