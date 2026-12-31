// El cuaderno en pantalla y por dónde se abre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUADERNO_NUEVO } from '../calle/cuaderno.ts';
import { accionDe } from '../calle/teclado.ts';
import { componente } from './componente.ts';

const C = await componente('calle/Cuaderno.tsx'), L = await componente('calle/Libro.tsx');
const CAJA = [[10, 20], [410, 20], [410, 320], [10, 320]], VISTA = { dibujo: CAJA, papel: [[0, 0], [420, 0], [420, 350], [0, 350]] };
const LISTA = { trazos: [{ color: '#f96358', grosor: 50, puntos: [-900, -500, 900, -500, 900, 500, -900, 500] }], cambiada: 1 };
const con = (...hojas: object[]) => C.pintar('Cuaderno', { vista: VISTA, alHoja() {}, alCerrar() {}, cuaderno: { ...CUADERNO_NUEVO, hojas: CUADERNO_NUEVO.hojas.map((h, i) => hojas[i] ?? h) }, alCambiar: () => true });

test('aHoja: del dedo a los milímetros de la hoja, sin salirse', () => {
 assert.deepEqual(C.aHoja(210, 170, CAJA), [0, 0]);
 assert.deepEqual(C.aHoja(10, 20, CAJA), [-1000, 750]);
 assert.deepEqual(C.aHoja(410, 320, CAJA), [1000, -750]);
 assert.deepEqual(C.aHoja(-300, 900, CAJA), [-1000, -750]);
});
test('aHoja: con la hoja en perspectiva, las esquinas siguen siendo las esquinas', () => {
 const q = [[300, 100], [900, 120], [980, 600], [220, 580]];
 for (const [k, mm] of [[-1000, 750], [1000, 750], [1000, -750], [-1000, -750]].entries()) assert.deepEqual(C.aHoja(q[k][0], q[k][1], q), mm);
});
test('cuaderno: se pasa por las esquinas; sin crew se empieza en la hoja 2, y dice qué le falta', () => {
 const h = con(), crew = C.pintar('Cuaderno', { vista: VISTA, alHoja() {}, alCerrar() {}, alCambiar: () => true, crew: 'ZERO', cuaderno: { ...CUADERNO_NUEVO, hojas: [LISTA, ...CUADERNO_NUEVO.hojas.slice(1)] } });
 assert.match(h, /aria-label="Hoja siguiente"/); assert.doesNotMatch(h, /aria-label="Hoja anterior"/); assert.match(h, /aria-label="Hoja 2, para dibujar"/);
 assert.match(con({ trazos: [], cambiada: 0 }, { trazos: [], cambiada: 0 }, { trazos: [], cambiada: 0 }, LISTA), /Hoja 2/);
 assert.match(crew, /aria-label="Pieza de ZERO"/); assert.doesNotMatch(crew, /Deshacer|Boquilla/);
 assert.equal(h.match(/aria-label="Colores"[^]*?<\/div>/)![0].match(/<button/g)!.length, 8);
 assert.match(h, /Dibuja tu pieza\./);
 assert.match(con({ trazos: [], cambiada: 0 }, { trazos: [{ ...LISTA.trazos[0], puntos: [0, 0, 100, 0] }], cambiada: 1 }), /Le falta trazo\./);
 assert.match(con({ trazos: [], cambiada: 0 }, LISTA), /Lista para pintar\./);
});
test('cuaderno: L lo abre en la calle, y la pausa también; en el menú inicial, no', () => {
 assert.deepEqual((['calle', 'crear', 'aire', 'apuntar'] as const).map(m => accionDe('l', m)), ['cuaderno', null, null, null]);
 const tapa = (mas: object) => L.pintar('Tapa', { parado: false, cuenta: null, online: false, porEnviar: 0, ...mas });
 assert.match(tapa({ enCalle: true, alAbrir() {} }), /<button[^>]*>Cuaderno/); assert.doesNotMatch(tapa({ enCalle: false }), /Cuaderno/);
});
