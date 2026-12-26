import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Calle, Edificio, Pegable, Punto } from '../../datos/lib/tipos.ts';
import { agrupar, claveTrozo, geometriaCalles, geometriaCebras, geometriaEdificios, geometriaSuelo } from '../calle/geometria.ts';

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

const calle: Calle = { id: 'osm:1', nombre: 'Prueba', eje: [[0, 0], [20, 0], [20, 20]], ancho: 6, sentido: 'doble', peatonal: false };
test('calles: un rectángulo por tramo y un dodecágono por vértice, en el suelo', () => {
 const tris = triangulos(geometriaCalles([calle]));
 assert.equal(tris.length, 2 * 2 + 3 * 12);
 for (const t of tris) for (const v of t) { assert.ok(cerca(v.p.y, 0)); assert.ok(cerca(v.n.y, 1)); }
});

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
