// La carga rápida no cambia nada visible: la geometría nueva sale igual, bit a bit, que la de referencia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type * as THREE from 'three';
import type { Zona } from '../../datos/lib/tipos.ts';
import * as nueva from '../calle/geometria.ts';
import * as vieja from './referencia/geometria.ts';

const zona = JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana.json', import.meta.url), 'utf8')) as Zona;

function igual(a: THREE.BufferGeometry, b: THREE.BufferGeometry, que: string) {
 const nombres = Object.keys(b.attributes).sort();
 assert.deepEqual(Object.keys(a.attributes).sort(), nombres, `${que}: atributos`);
 for (const n of nombres) {
  const x = a.getAttribute(n), y = b.getAttribute(n);
  assert.equal(x.itemSize, y.itemSize, `${que}: ${n}.itemSize`);
  assert.ok(x.array instanceof Float32Array && y.array instanceof Float32Array, `${que}: ${n} no es Float32Array`);
  assert.equal(x.array.length, y.array.length, `${que}: ${n}.length`);
  assert.ok(Buffer.from(x.array.buffer, x.array.byteOffset, x.array.byteLength).equals(Buffer.from(y.array.buffer, y.array.byteOffset, y.array.byteLength)), `${que}: ${n} distinto`);
 }
 assert.deepEqual(a.groups, b.groups, `${que}: grupos`);
 assert.equal(a.index, null, `${que}: con índice`);
}

const ms = (f: () => void) => { const t = performance.now(); f(); return performance.now() - t; };

test('edificios idénticos a la referencia, trozo a trozo', () => {
 let tn = 0, tv = 0;
 for (const [k, g] of nueva.agrupar(zona.edificios, e => e.planta[0], 200)) {
  let a!: THREE.BufferGeometry, b!: THREE.BufferGeometry;
  tn += ms(() => { a = nueva.geometriaEdificios(g); });
  tv += ms(() => { b = vieja.geometriaEdificios(g); });
  igual(a, b, `edificios ${k}`);
 }
 console.log(`# edificios: ${tv.toFixed(0)} ms antes → ${tn.toFixed(0)} ms ahora`);
});
test('calles, cebras y suelo idénticos a la referencia', () => {
 for (const peatonal of [false, true])
  for (const [k, g] of nueva.agrupar(zona.calles.filter(c => c.peatonal === peatonal), c => c.eje[0], 200))
   igual(nueva.geometriaCalles(g), vieja.geometriaCalles(g), `calles ${peatonal ? 'peatonales' : 'calzada'} ${k}`);
 igual(nueva.geometriaCebras(zona.pegables), vieja.geometriaCebras(zona.pegables), 'cebras');
 igual(nueva.geometriaSuelo(zona.limite), vieja.geometriaSuelo(zona.limite), 'suelo');
});
