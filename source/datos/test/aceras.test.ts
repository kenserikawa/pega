// La acera de la zona: el suelo menos la calzada, con sus islas, y ningún poste en la calzada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Calle, Edificio, Pegable, Poligono, Punto } from '../lib/tipos.ts';
import { abrirBandas, calcularAceras } from '../lib/aceras.ts';
import { dentroDePoligono } from '../lib/plano.ts';

const LIMITE: Punto[] = [[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]];
let n = 0;
const calle = (eje: Punto[], peatonal = false, ancho = 8): Calle => ({ id: `osm:${n++}`, nombre: '', eje, ancho, sentido: 'doble', peatonal });
const recta = (z: number) => calle([[-200, z], [300, z]]);
const cruzada = (x: number) => calle([[x, -200], [x, 300]]);
const senal = (p: Punto, soporte: 'poste' | 'pared' = 'poste'): Pegable => ({ id: `senal:${n++}`, tipo: 'senal', p, rumbo: 0, placas: [], soporte, posicion: 'real' });
const semaforo = (p: Punto, peatones: number | null, coches: number | null = null): Pegable => ({ id: `semaforo:${n++}`, tipo: 'semaforo', p, coches, peatones, pulsador: false, cruce: null, posicion: 'aproximada' });
const calcular = (calles: Calle[], pegables: Pegable[] = [], edificios: Edificio[] = []) => calcularAceras({ limite: LIMITE, calles, pegables, edificios });
const que = (ps: Poligono[], p: Punto) => ps.findIndex(x => dentroDePoligono(p, x));
const area = (r: Punto[]) => Math.abs(r.reduce((a, [x, z], i) => { const [u, w] = r[(i + 1) % r.length]; return a + x * w - u * z; }, 0)) / 2;
const areaDe = (ps: Poligono[]) => ps.reduce((a, [c, ...h]) => a + area(c) - h.reduce((b, r) => b + area(r), 0), 0);

test('la calzada es un hueco y a los lados hay acera', () => {
 const { aceras } = calcular([recta(50)]);
 assert.equal(que(aceras, [50, 50]), -1);
 assert.equal(que(aceras, [50, 46.5]), -1);
 assert.ok(que(aceras, [50, 45]) >= 0 && que(aceras, [50, 55]) >= 0);
});
test('entre dos calzadas queda una isla', () => {
 const { aceras } = calcular([recta(45), recta(57), cruzada(20), cruzada(80)]);
 const isla = que(aceras, [50, 51]);
 assert.ok(isla >= 0);
 assert.notEqual(isla, que(aceras, [50, 20]));
 assert.ok(Math.abs(areaDe([aceras[isla]]) - 52 * 4) < 3, `${areaDe([aceras[isla]])} m²`);
});
test('una calle dentro de una manzana cerrada: ni se pierde ni se cuenta dos veces', () => {
 const { aceras } = calcular([calle([[10, 10], [90, 10], [90, 90], [10, 90], [10, 10]]), calle([[30, 50], [70, 50]])]);
 // Anillo de 8 m de ancho y 320 m de eje, con esquinas redondas por fuera; calle interior de 40 m con puntas redondas.
 const anillo = 320 * 8 - 4 * 16 + Math.PI * 16, interior = 40 * 8 + Math.PI * 16;
 const total = 280 * 280;
 assert.ok(Math.abs(areaDe(aceras) - (total - anillo - interior)) < 25, `${areaDe(aceras)} frente a ${total - anillo - interior}`);
 assert.equal(que(aceras, [50, 50]), -1);
 assert.ok(que(aceras, [50, 30]) >= 0);
});
test('la calzada deja 0,5 m de acera junto a un edificio que la invade', () => {
 const planta: Punto[] = [[40, 20], [60, 20], [60, 48], [40, 48], [40, 20]];
 const { aceras } = calcular([recta(50)], [], [{ id: 'e', planta, plantas: 1, altura: 3.2 }]);
 assert.ok(que(aceras, [50, 48.4]) >= 0);
 assert.equal(que(aceras, [50, 49]), -1);
});
test('una señal lejos del borde tiene su isla y no se mueve', () => {
 const s = senal([50, 50]);
 const { aceras, pegables } = calcular([recta(50)], [s]);
 assert.deepEqual(pegables, [s]);
 const isla = que(aceras, [50, 50]);
 assert.ok(isla >= 0);
 assert.notEqual(isla, que(aceras, [50, 20]));
 assert.ok(areaDe([aceras[isla]]) > 1.5 && areaDe([aceras[isla]]) < 2.5);
});
test('una señal cerca del borde se une a la acera', () => {
 const { aceras } = calcular([recta(50)], [senal([50, 46.8])]);
 assert.ok(que(aceras, [50, 46.8]) >= 0);
 assert.equal(que(aceras, [50, 46.8]), que(aceras, [50, 40]));
});
test('un semáforo de peatones en la calzada sale por el eje de su paso', () => {
 const { aceras, pegables } = calcular([recta(50)], [semaforo([50, 51], Math.PI)]);
 assert.equal(pegables[0].p[0], 50);
 assert.ok(pegables[0].p[1] >= 54.2 && pegables[0].p[1] <= 54.5, `${pegables[0].p}`);
 assert.equal(que(aceras, pegables[0].p), que(aceras, [50, 70]));
});
test('un semáforo de coches en la calzada sale por la derecha de los coches, no hacia ellos', () => {
 // Mira al este: los coches vienen del este hacia el oeste y su derecha es el norte (−z), aunque la izquierda esté más cerca.
 const { pegables } = calcular([recta(50)], [semaforo([50, 51], null, Math.PI / 2)]);
 assert.equal(pegables[0].p[0], 50);
 assert.ok(pegables[0].p[1] < 46, `${pegables[0].p}`);
});
test('una señal de pared no abre isla', () => {
 assert.equal(que(calcular([recta(50)], [senal([50, 50], 'pared')]).aceras, [50, 50]), -1);
});
test('las calles peatonales se cortan en el bordillo', () => {
 const { peatonales } = calcular([recta(50), calle([[50, 50], [50, 90]], true, 6)]);
 assert.equal(que(peatonales, [50, 52]), -1);
 assert.ok(que(peatonales, [50, 60]) >= 0);
});
test('un semáforo de peatones retrocede aunque la acera de enfrente esté más cerca: su pareja está allí', () => {
 // Mira a −z (a la acera de z < 46), que está a 3 m; la suya, a z > 54, está a 5 m.
 const { pegables } = calcular([recta(50)], [semaforo([50, 49], Math.PI), semaforo([50, 45.6], 0)]);
 assert.ok(pegables[0].p[1] > 54, `${pegables[0].p}`);
 assert.deepEqual(pegables[1].p, [50, 45.6]);
});
test('dos semáforos que salen de la calzada no acaban en el mismo sitio', () => {
 const { pegables: [a, b] } = calcular([recta(50)], [semaforo([50, 51], Math.PI), semaforo([50, 52], Math.PI)]);
 assert.ok(Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) >= 0.6 - 1e-9, `${a.p} y ${b.p}`);
});
test('dos calzadas que se juntan en ángulo no dejan una isla en forma de aguja', () => {
 // Los bordes se separan muy poco a poco: la punta de la isla empieza cuando ya mide medio metro.
 const { aceras } = calcular([calle([[-60, 50], [160, 50]]), calle([[0, 50], [160, 66]])]);
 for (const x of [82, 83, 84]) assert.equal(que(aceras, [x, 54.1]), -1, `acera en x = ${x}`);
 assert.ok(que(aceras, [120, 56]) >= 0);
});
test('los anillos no repiten puntos ni tienen menos de tres', () => {
 const { aceras, peatonales } = calcular([recta(50), cruzada(33.33)], [senal([50, 50]), senal([70, 47])], []);
 for (const r of [...aceras, ...peatonales].flat()) {
  assert.ok(r.length >= 3);
  r.forEach((p, i) => assert.notDeepEqual(p, r[(i + 1) % r.length]));
 }
});
test('junto al borde, la acera solo se ensancha lo justo para el poste', () => {
 const { aceras } = calcular([recta(50)], [senal([50, 46.2]), senal([70, 45.7])]);
 assert.ok(que(aceras, [50, 46.4]) >= 0);
 assert.equal(que(aceras, [50, 46.9]), -1);
 assert.equal(que(aceras, [70, 46.2]), -1); // a 30 cm del borde ya está en la acera: no hace falta
});

test('abrirBandas: la acera se retira hasta la banda en una calle con tráfico; en una peatonal, no', () => {
 const calle = (id: string, x: number, peatonal: boolean) => ({ id, nombre: id, eje: [[x, 0], [x, 100]] as Punto[], ancho: 8, sentido: 'doble' as const, peatonal });
 const z = { calles: [calle('c', 0, false), calle('p', 100, true)], pegables: [], aceras: [[[[4, 0], [150, 0], [150, 100], [4, 100]]]] as Poligono[], peatonales: [] };
 const en = (x: number, l: Poligono[]) => l.some(a => dentroDePoligono([x, 50], a));
 const { aceras } = abrirBandas(z, [[[6, 40], [8, 40], [8, 60], [6, 60]], [[102, 40], [104, 40], [104, 60], [102, 60]]]);
 assert.ok(!en(7, aceras) && !en(5, aceras), 'ni la banda ni lo que la separa de la calzada');
 assert.ok(en(9, aceras) && en(103, aceras));
 assert.ok(aceras.some(a => dentroDePoligono([5, 20], a)), 'fuera de la banda, como estaba');
});
