import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Calle, Edificio, Punto, Utm } from '../lib/tipos.ts';
import type { FarolaCruda, SenalCruda } from '../lib/fuentes.ts';
import { aLocal, angulo, mismoAngulo } from '../lib/geo.ts';
import { senalesEnPostes, farolasEnColumna } from '../lib/pegables.ts';

const LIMITE: Punto[] = [[-100, -100], [100, -100], [100, 100], [-100, 100], [-100, -100]];
const igual = (u: Utm): Punto => [u[0], u[1]];
const senal = (utm: Utm, codigo = 'R-301', vigente = true): SenalCruda => ({ utm, alta: '2016-10-07', vigente, codigo, descripcion: codigo });
const calle = (sentido: Calle['sentido']): Calle => ({ id: 'osm:1', nombre: 'Prueba', eje: [[-20, 0], [20, 0]], ancho: 6, sentido, peatonal: false });

test('varias placas en el mismo poste: una señal, id estable, sin las retiradas', () => {
 const crudas = [senal([439606.23, 4473549.73], 'R-101'), senal([439606.23, 4473549.73], 'R-400e'), senal([439606.23, 4473549.73], 'S-17', false)];
 const lista = senalesEnPostes(crudas, [], u => aLocal(u, [439600, 4473550]), LIMITE, []);
 assert.equal(lista.length, 1);
 assert.equal(lista[0].id, 'senal:4396062-44735497');
 assert.deepEqual(lista[0].placas.map(p => p.codigo), ['R-101', 'R-400e']);
});
test('rumbo en sentido único: la placa mira al conductor que llega', () => {
 const [s] = senalesEnPostes([senal([0, 4])], [calle('unico')], igual, LIMITE, []);
 assert.ok(mismoAngulo(s.rumbo, -Math.PI / 2), `rumbo ${s.rumbo}`);
});
test('rumbo en doble sentido: elige el sentido que la tiene a la derecha', () => {
 const [s] = senalesEnPostes([senal([0, -4])], [calle('doble')], igual, LIMITE, []);
 assert.ok(mismoAngulo(s.rumbo, Math.PI / 2), `rumbo ${s.rumbo}`);
});
test('una señal fuera del límite no aparece', () => assert.equal(senalesEnPostes([senal([500, 500])], [], igual, LIMITE, []).length, 0));

const EDIFICIO: Edificio = { id: 'e1', planta: [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], plantas: 5, altura: 16 };
test('señal de pared: pegada a la fachada pasa a 5 cm de ella, mirando hacia fuera', () => {
 const [s] = senalesEnPostes([senal([5, -0.1])], [], igual, LIMITE, [EDIFICIO]);
 assert.equal(s.soporte, 'pared');
 assert.deepEqual(s.p, [5, -0.05]);
 assert.ok(mismoAngulo(s.rumbo, angulo(0, -1)), `rumbo ${s.rumbo}`);
 assert.equal(s.id, 'senal:50--1');
});
test('señal de pared: si cae dentro del edificio también sale a la fachada más cercana', () => {
 const [s] = senalesEnPostes([senal([5, 0.2])], [], igual, LIMITE, [EDIFICIO]);
 assert.equal(s.soporte, 'pared');
 assert.deepEqual(s.p, [5, -0.05]);
});
test('señal de poste: a 2 m de la fachada se queda donde está', () => {
 const [s] = senalesEnPostes([senal([5, -2])], [], igual, LIMITE, [EDIFICIO]);
 assert.equal(s.soporte, 'poste');
 assert.deepEqual(s.p, [5, -2]);
});
const farola = (utm: Utm): FarolaCruda => ({ utm, modelo: 'LBE002', luz: 'DESCARGA' });
test('farola de fachada (a menos de 0,3 m de un edificio o dentro) se descarta; la de columna se conserva', () => {
 const lista = farolasEnColumna([farola([-0.2, 5]), farola([4, 5]), farola([-0.5, 5])], [EDIFICIO], igual, LIMITE);
 assert.deepEqual(lista.map(f => f.p), [[-0.5, 5]]);
 assert.equal(lista[0].id, 'farola:-5-50');
});
test('determinismo: mismas entradas, mismo resultado', () => {
 const entradas = [senal([0, 4]), senal([3, -4], 'R-400e'), senal([0, 4], 'S-17')];
 assert.deepEqual(senalesEnPostes(entradas, [calle('doble')], igual, LIMITE, []), senalesEnPostes(entradas, [calle('doble')], igual, LIMITE, []));
});
test('una farola fuera del límite no aparece', () => assert.equal(farolasEnColumna([farola([500, 5])], [EDIFICIO], igual, LIMITE).length, 0));
test('«Entrada prohibida» (R-101) en sentido único mira a quien entraría contra dirección', () => {
 const [s] = senalesEnPostes([senal([0, 4], 'R-101')], [calle('unico')], igual, LIMITE, []);
 assert.ok(mismoAngulo(s.rumbo, Math.PI / 2), `rumbo ${s.rumbo}`);
});
