// De quién es cada calle y qué piezas siguen en pie, y lo que se dicen el navegador y el servidor sobre ello.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Calle, coinciden, duenaDe, type EnPie, medir, PARTE_EN_PIE } from '../comun/calles.ts';
import { idMarca, type MarcaTrazo } from '../comun/marcas.ts';
import { leerDelNavegador, leerDelServidor, VERSION } from '../comun/protocolo.ts';

const enPie = (crew: string, mas: Partial<EnPie> = {}): EnPie => ({ id: idMarca('t'), piezas: [idMarca('g')], crew, autor: 'yo', cuadro: '0,0', celdas: 500, edificio: 'a', tramo: 0, s: 5, y: 1.45, ancho: 2, alto: 1.5, ...mas });
const calle = (duena: string, ...crews: string[]): Calle => ({ duena, piezas: crews.map(c => enPie(c)) });
const todas = () => true;

test('calle: es de quien más piezas tiene en pie, y una basta', () => {
 assert.equal(duenaDe(calle(''), todas), '');
 assert.equal(duenaDe(calle('', 'zero'), todas), 'zero');
 assert.equal(duenaDe(calle('zero', 'zero', 'guns', 'guns'), todas), 'guns');
});
test('calle: en un empate la conserva quien la tenía; si no está entre los empatados, no es de nadie', () => {
 assert.equal(duenaDe(calle('zero', 'zero', 'guns'), todas), 'zero');
 assert.equal(duenaDe(calle('guns', 'zero', 'guns'), todas), 'guns');
 assert.equal(duenaDe(calle('hood', 'zero', 'guns'), todas), '');
 assert.equal(duenaDe(calle('', 'zero', 'guns'), todas), '');
});
test('calle: las piezas de una crew retirada no cuentan', () => {
 assert.equal(duenaDe(calle('zero', 'zero', 'zero', 'guns'), c => c !== 'zero'), 'guns');
 assert.equal(duenaDe(calle('zero', 'zero'), c => c !== 'zero'), '');
});

test('una encima de otra: la misma pared y la mitad de la zona o más', () => {
 const a = enPie('zero');
 assert.ok(coinciden(a, enPie('guns', { s: 6 })));
 assert.ok(!coinciden(a, enPie('guns', { s: 6.1 })));
 assert.ok(!coinciden(a, enPie('guns', { s: 5.8, y: 2.1 })));
 assert.ok(!coinciden(a, enPie('guns', { tramo: 1 }))); assert.ok(!coinciden(a, enPie('guns', { edificio: 'b' })));
});

test('una encima de otra: una alta y una de lata dentro de ella cuentan como encima, por la parte de la pequeña', () => {
 const alta = enPie('zero', { ancho: 2, alto: 6, y: 3.5 }), lata = enPie('guns');
 assert.ok(coinciden(alta, lata)); assert.ok(coinciden(lata, alta));
});

const G = idMarca('g'), H = idMarca('g'), donde = (p: { s: number; y: number }): [number, number] => [p.s, p.y];
const trazo = (pieza: string, y: number, mas: Partial<MarcaTrazo> = {}): MarcaTrazo => ({ tipo: 'trazo', id: idMarca('t'), pieza, edificio: 'a', tramo: 0, s: 5, y: 1.45, ancho: 2, alto: 1.5, color: '#16151c', grosor: 110, puntos: [-900, y, 900, y], ...mas });
/** Lo que mide la pieza `piezas` de «yo»; de quién es cada trazo va en `de`. */
const mide = (piezas: string[], l: [string, MarcaTrazo][]) => medir({ autor: 'yo', piezas }, l.map(x => x[1]), id => l.find(x => x[1].id === id)![0], donde);

test('lo que se ve de una pieza: baja con lo que otro pinta encima, aunque sea en la misma pieza, y no con lo propio', () => {
 const mia: [string, MarcaTrazo][] = [['yo', trazo(G, 200)], ['yo', trazo(G, -200)]], sola = mide([G], mia)!;
 assert.ok(sola.celdas > 300); assert.ok(Math.abs(sola.metros - 3.6) < 0.01);
 assert.ok(mide([G], [...mia, ['otro', trazo(G, 200)]])!.celdas <= sola.celdas * PARTE_EN_PIE + 5);
 assert.ok(mide([G], [...mia, ['otro', trazo(H, 200)]])!.celdas <= sola.celdas * PARTE_EN_PIE + 5);
 assert.equal(mide([G], [...mia, ['yo', trazo(G, 200)]])!.celdas, sola.celdas);
 assert.equal(mide([G], [...mia, ['otro', trazo(H, 200, { tramo: 1 })]])!.celdas, sola.celdas);
 assert.ok(mide([G], [...mia, ['yo', trazo(H, 200)]])!.celdas < sola.celdas, 'otra pieza tapa, sea de quien sea');
});
test('lo que se ve de una pieza: suma sus capas, y sin nada suyo no hay qué medir', () => {
 const l: [string, MarcaTrazo][] = [['yo', trazo(G, 200)], ['otro', trazo(G, 200)], ['yo', trazo(H, 200)], ['yo', trazo(H, -200)]];
 assert.ok(mide([G, H], l)!.celdas > mide([G], l)!.celdas); assert.ok(Math.abs(mide([G, H], l)!.metros - 5.4) < 0.01);
 assert.equal(mide([idMarca('g')], l), null);
});

test('las dueñas de las calles, cómo queda la de quien termina y el motivo de no tener crew', () => {
 assert.equal(VERSION, 9);
 const lee = (x: unknown) => leerDelServidor(JSON.stringify(x));
 for (const x of [
  { t: 'calles', todas: true, duenas: { 'Calle del Pez': 'zero', 'Calle de la Luna': '' } }, { t: 'calles', todas: false, duenas: {} }, { t: 'calles', todas: true, duenas: {}, crew: 'zero' }, { t: 'fuera', motivo: 'crew' }, { t: 'fuera', motivo: 'calabozo' },
  { t: 'hecho', id: 't1', cuadro: '0,0', novedad: null, calle: { nombre: 'Calle del Pez', duena: 'zero', cuantas: { zero: 2, guns: 1 } } }, { t: 'hecho', id: 't1', cuadro: '0,0', novedad: null },
 ]) assert.deepEqual(lee(x), x);
 for (const x of [{ t: 'calles', todas: true }, { t: 'calles', todas: true, duenas: {}, crew: 'NO' }, { t: 'calles', todas: 1, duenas: {} }, { t: 'calles', todas: true, duenas: { a: 'NO' } }, { t: 'calles', todas: true, duenas: { a: 3 } }]) assert.equal(lee(x), null);
 // de algo hecho, lo que no se entienda de la calle se quita: hecho está
 assert.deepEqual(lee({ t: 'hecho', id: 't1', cuadro: '0,0', novedad: null, calle: { nombre: 3 } }), { t: 'hecho', id: 't1', cuadro: '0,0', novedad: null });
 assert.deepEqual(leerDelNavegador(JSON.stringify({ t: 'hola', version: 3, secreto: 'x' })), { t: 'hola', version: 3, secreto: '', clave: '', token: '' });
});
