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

// Objetos: un atlas de prueba que da una celda distinta a cada diseño, en el orden en que aparecen.
import { type Atlas, uvCelda } from '../calle/caras.ts';
import { construirObjetos } from '../calle/objetos.ts';
import { construirObjetos as construirObjetosAntes } from './referencia/objetos.ts';

const celdas = new Map<string, number>();
const atlasPrueba: Atlas = { textura: null, mascaraLuces: null, celda: d => uvCelda(celdas.get(JSON.stringify(d)) ?? celdas.set(JSON.stringify(d), celdas.size % 64).get(JSON.stringify(d))!) };

test('objetos idénticos a la referencia, trozo a trozo (atributos, grupos y tramos)', () => {
 let tn = 0, tv = 0, trozos = 0;
 for (const [k, g] of nueva.agrupar(zona.pegables, o => o.p, 200)) {
  let a!: ReturnType<typeof construirObjetos>, b!: ReturnType<typeof construirObjetos>;
  tv += ms(() => { b = construirObjetosAntes(g, atlasPrueba); });
  tn += ms(() => { a = construirObjetos(g, atlasPrueba); });
  igual(a.cuerpo, b.cuerpo, `cuerpo ${k}`);
  igual(a.caras, b.caras, `caras ${k}`);
  igual(a.luces, b.luces, `luces ${k}`);
  assert.deepEqual(a.tramosCuerpo, b.tramosCuerpo, `tramos del cuerpo ${k}`);
  assert.deepEqual(a.tramosCaras, b.tramosCaras, `tramos de las caras ${k}`);
  trozos++;
 }
 assert.ok(trozos > 10);
 console.log(`# objetos: ${tv.toFixed(0)} ms antes → ${tn.toFixed(0)} ms ahora (${trozos} trozos)`);
});
test('objetos idénticos también con un solo objeto de cada clase y con la lista vacía', () => {
 const uno = (t: string) => zona.pegables.filter(o => o.tipo === t).slice(0, 1);
 for (const lista of [[], uno('senal'), uno('farola'), uno('semaforo')]) {
  const a = construirObjetos(lista, atlasPrueba), b = construirObjetosAntes(lista, atlasPrueba);
  for (const n of ['cuerpo', 'caras', 'luces'] as const) igual(a[n], b[n], `${n} (${lista[0]?.tipo ?? 'vacía'})`);
  assert.deepEqual([a.tramosCuerpo, a.tramosCaras], [b.tramosCuerpo, b.tramosCaras]);
 }
});
