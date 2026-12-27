import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Edificio, Pegable, Poligono, Punto } from '../../datos/lib/tipos.ts';
import { agrupar, BORDILLO, claveTrozo, geometriaBordillos, geometriaCebras, geometriaEdificios, geometriaPoligonos, geometriaSuelo } from '../calle/geometria.ts';
import { zonaReal } from './zonaReal.ts';

/** Triángulos de una geometría (con o sin índice) como ternas de vértices con su normal. */
function triangulos(g: THREE.BufferGeometry) {
 const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
 const idx = g.getIndex();
 const n = idx ? idx.count : pos.count;
 const v = (i: number) => { const k = idx ? idx.getX(i) : i; return { p: new THREE.Vector3().fromBufferAttribute(pos, k), n: new THREE.Vector3().fromBufferAttribute(nor, k) }; };
 const lista = [];
 for (let i = 0; i < n; i += 3) lista.push([v(i), v(i + 1), v(i + 2)]);
 return lista;
}
const cerca = (a: number, b: number) => Math.abs(a - b) < 1e-6;

test('claveTrozo: trozos de 200 m', () => assert.equal(claveTrozo([250, -10], 200), '1,-1'));
test('agrupar: cada elemento en el trozo de su punto', () => {
 const g = agrupar([[10, 10], [190, 5], [210, 5]] as Punto[], p => p, 200);
 assert.deepEqual([...g.keys()].sort(), ['0,0', '1,0']);
 assert.equal(g.get('0,0')!.length, 2);
});

const CUADRADO: Punto[] = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]];
for (const [nombre, planta] of [['antihorario', CUADRADO], ['horario', [...CUADRADO].reverse()]] as const) {
 test(`edificio (${nombre}): caras hacia fuera, pared oeste con normal −x y tejado a 12,8 m`, () => {
  const e: Edificio = { id: 'e', planta: planta as Punto[], plantas: 4, altura: 12.8 };
  const tris = triangulos(geometriaEdificios([e]));
  assert.ok(tris.length >= 10);
  for (const [a, b, c] of tris) {
   const cruz = new THREE.Vector3().subVectors(b.p, a.p).cross(new THREE.Vector3().subVectors(c.p, a.p));
   assert.ok(cruz.dot(a.n) > 0, `triángulo al revés en ${a.p.toArray()}`);
  }
  assert.ok(tris.some(t => t.every(v => cerca(v.p.x, 0) && cerca(v.n.x, -1) && cerca(v.n.y, 0) && cerca(v.n.z, 0))), 'sin pared oeste con normal (−1, 0, 0)');
  const tejado = tris.filter(t => cerca(t[0].n.y, 1));
  assert.ok(tejado.length >= 2);
  for (const t of tejado) for (const v of t) assert.ok(cerca(v.p.y, 12.8));
 });
}

const poste = (id: string, p: Punto): Pegable => ({ id, tipo: 'semaforo', p, coches: null, peatones: 0, pulsador: false, cruce: null, posicion: 'aproximada' });
test('cebras: franjas de 0,5 m entre los dos postes de peatones de un nodo', () => {
 const tris = triangulos(geometriaCebras([poste('semaforo:osm7-p1', [0, 3.4]), poste('semaforo:osm7-p2', [0, -3.4])]));
 assert.equal(tris.length, 12);
 for (const t of tris) for (const v of t) assert.ok(cerca(v.p.y, 0));
});
test('cebras: sin pareja no hay franjas', () => assert.equal(triangulos(geometriaCebras([poste('semaforo:osm7-p1', [0, 3.4])])).length, 0));
test('suelo: la caja del límite más 90 m', () => {
 const g = geometriaSuelo([[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]]);
 g.computeBoundingBox();
 assert.equal(g.boundingBox!.min.x, -90);
 assert.equal(g.boundingBox!.max.x, 190);
});

const anillo = (a: number, b: number): Punto[] => [[a, a], [b, a], [b, b], [a, b]];
const areaTris = (g: THREE.BufferGeometry) => triangulos(g).reduce((s, [a, b, c]) => s + new THREE.Vector3().subVectors(b.p, a.p).cross(new THREE.Vector3().subVectors(c.p, a.p)).length() / 2, 0);
const areaAnillo = (r: Punto[]) => Math.abs(r.reduce((s, [x, z], i) => { const [u, w] = r[(i + 1) % r.length]; return s + x * w - u * z; }, 0)) / 2;

test('acera: un cuadrado con hueco, a ras de suelo y mirando hacia arriba', () => {
 const g = geometriaPoligonos([[anillo(0, 10), anillo(3, 7)]]);
 assert.ok(Math.abs(areaTris(g) - 84) < 1e-4);
 for (const t of triangulos(g)) for (const v of t) { assert.ok(cerca(v.p.y, 0)); assert.deepEqual(v.n.toArray(), [0, 1, 0]); }
});
for (const [nombre, dar] of [['en un sentido', (r: Punto[]) => r], ['en el otro', (r: Punto[]) => [...r].reverse()]] as const)
 test(`bordillo (anillos ${nombre}): paredes de 14 cm que miran a la calzada`, () => {
  const tris = triangulos(geometriaBordillos([[dar(anillo(0, 10)), dar(anillo(3, 7))]]));
  assert.equal(tris.length, 16);
  for (const [a, b, c] of tris) {
   const cruz = new THREE.Vector3().subVectors(b.p, a.p).cross(new THREE.Vector3().subVectors(c.p, a.p));
   assert.ok(cruz.dot(a.n) > 0, 'triángulo al revés');
   for (const v of [a, b, c]) assert.ok(cerca(v.p.y, 0) || cerca(v.p.y, -BORDILLO));
   const medio = new THREE.Vector3().add(a.p).add(b.p).add(c.p).divideScalar(3), alCentro = new THREE.Vector3(5, medio.y, 5).sub(medio);
   const enHueco = Math.max(Math.abs(medio.x - 5), Math.abs(medio.z - 5)) < 3;
   assert.equal(alCentro.dot(a.n) > 0, enHueco, 'mira a la acera');
  }
 });
test('la acera real se triangula entera: el área de cada polígono es la de sus anillos', () => {
 const { aceras } = zonaReal();
 assert.ok(aceras.length > 20);
 for (const p of aceras) {
  const debe = areaAnillo(p[0]) - p.slice(1).reduce((s, r) => s + areaAnillo(r), 0), sale = areaTris(geometriaPoligonos([p]));
  assert.ok(Math.abs(sale - debe) <= Math.max(0.05, debe * 0.001), `${p[0][0]}: ${sale} m² de ${debe}`);
 }
});

const alturasCebra = (ps: Pegable[], enCalzada: (p: Punto) => boolean) => new Set(triangulos(geometriaCebras(ps, enCalzada)).flat().map(v => Math.round(v.p.y * 100) / 100));
const PASO = [poste('semaforo:osm7-p1', [0, 6]), poste('semaforo:osm7-p2', [0, -6])];
test('cebras: en una calle peatonal van a ras de acera; si pisan calzada, todas abajo aunque haya una isla en medio', () => {
 assert.deepEqual([...alturasCebra(PASO, () => false)], [0]);
 assert.deepEqual([...alturasCebra(PASO, () => true)], [-0.14]);
 assert.deepEqual([...alturasCebra(PASO, ([, z]) => Math.abs(z) > 1)], [-0.14]);
});
test('cebras: de dos pasos que se pisan a lo largo solo se dibuja uno; dos que se cruzan en ángulo recto, los dos', () => {
 const uno = triangulos(geometriaCebras(PASO)).length;
 const casiIgual = [poste('semaforo:osm8-p1', [1, 6]), poste('semaforo:osm8-p2', [-1, -6])], cruzado = [poste('semaforo:osm9-p1', [6, 0]), poste('semaforo:osm9-p2', [-6, 0])];
 assert.equal(triangulos(geometriaCebras([...PASO, ...casiIgual])).length, uno);
 assert.equal(triangulos(geometriaCebras([...PASO, ...cruzado])).length, 2 * uno);
 const seguido = [poste('semaforo:osm8-p1', [0, 18]), poste('semaforo:osm8-p2', [0, 6])];
 assert.equal(triangulos(geometriaCebras([...PASO, ...seguido])).length, 2 * uno);
});
