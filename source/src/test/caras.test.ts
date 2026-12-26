import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Diseno, disenoCara, distribuirAtlas } from '../calle/caras.ts';

const ROJO = '#d42a2f', AZUL = '#2a63c4', BLANCO = '#ffffff', TINTA = '#16161a';
const d = (codigo: string) => disenoCara(codigo, codigo);

test('R-101: círculo rojo con barra blanca', () => {
 const x = d('R-101');
 assert.deepEqual([x.forma, x.fondo, x.borde, x.simbolo, x.colorSimbolo, x.ancho, x.alto], ['circulo', ROJO, BLANCO, 'barra', BLANCO, 0.6, 0.6]);
});
test('R-1: ceda el paso, triángulo invertido', () => assert.deepEqual([d('R-1').forma, d('R-1').ancho, d('R-1').alto, d('R-1').borde], ['trianguloInv', 0.7, 0.6, ROJO]));
test('R-2: STOP octogonal', () => assert.deepEqual([d('R-2').forma, d('R-2').simbolo, d('R-2').texto], ['octogono', 'texto', 'STOP']));
test('R-308f: diagonal roja sobre azul', () => assert.deepEqual([d('R-308f').simbolo, d('R-308f').fondo, d('R-308f').colorSimbolo], ['diagonal', AZUL, ROJO]));
test('R-307a: aspa', () => assert.equal(d('R-307a').simbolo, 'aspa'));
test('R-400c: flecha blanca sobre azul', () => assert.deepEqual([d('R-400c').simbolo, d('R-400c').fondo], ['flecha', AZUL]));
test('R-301: resto de R, círculo blanco con borde rojo', () => assert.deepEqual([d('R-301').forma, d('R-301').fondo, d('R-301').borde], ['circulo', BLANCO, ROJO]));
test('S-13Old: paso de peatones', () => assert.equal(d('S-13Old').simbolo, 'peaton'));
test('S-17_MinusD_1: rectángulo azul', () => assert.deepEqual([d('S-17_MinusD_1').forma, d('S-17_MinusD_1').fondo], ['rect', AZUL]));
test('CYD360CAJ: cartel C/D', () => assert.deepEqual([d('CYD360CAJ').simbolo, d('CYD360CAJ').texto, d('CYD360CAJ').alto], ['texto', 'C/D', 0.4]));
test('Motos_360DOld: cartel MOTOS', () => assert.equal(d('Motos_360DOld').texto, 'MOTOS'));
test('P-15: peligro, triángulo', () => assert.equal(d('P-15').forma, 'triangulo'));
test('Caj: cajetín de 0,6 × 0,2', () => assert.deepEqual([d('Caj').forma, d('Caj').ancho, d('Caj').alto, d('Caj').fondo, d('Caj').borde], ['rect', 0.6, 0.2, BLANCO, TINTA]));
test('código vacío: cartel de orientación de 1,0 × 0,3', () => assert.deepEqual([d('').forma, d('').ancho, d('').alto], ['rect', 1.0, 0.3]));
test('XYZ: regla del resto', () => assert.deepEqual(d('XYZ'), d('Caj')));

test('distribuirAtlas: 64 celdas como mucho y los iguales comparten celda', () => {
 const disenos: Diseno[] = Array.from({ length: 70 }, (_, i) => ({ ...d('Caj'), texto: `t${i}` }));
 const celdas = distribuirAtlas([...disenos, disenos[3]]);
 assert.equal(celdas.get(JSON.stringify(disenos[0])), 0);
 assert.equal(celdas.get(JSON.stringify(disenos[3])), 3);
 for (const x of disenos.slice(63)) assert.equal(celdas.get(JSON.stringify(x)), 63);
 assert.equal(celdas.size, 70);
});
