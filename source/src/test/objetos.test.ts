import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Farola, Pegable, Semaforo, Senal } from '../../datos/lib/tipos.ts';
import type { Atlas } from '../calle/caras.ts';
import { type Tramo, construirObjetos, disponerPlacas } from '../calle/objetos.ts';

const ATLAS: Atlas = { textura: null, mascaraLuces: null, celda: () => [0, 0, 1, 1] };
const placa = (codigo: string) => ({ codigo, descripcion: codigo, alta: '2016-10-07' });
const senal = (soporte: Senal['soporte'] = 'poste'): Senal => ({ id: 'senal:1', tipo: 'senal', p: [10, 0], rumbo: 0, placas: [placa('R-101'), placa('Caj')], soporte, posicion: 'real' });
const farola: Farola = { id: 'farola:1', tipo: 'farola', p: [0, 10], modelo: 'LBE002', luz: 'DESCARGA', posicion: 'real' };
const semaforo = (cambios: Partial<Semaforo> = {}): Semaforo => ({ id: 'semaforo:osm1-p1', tipo: 'semaforo', p: [5, 5], coches: -Math.PI / 2, peatones: Math.PI, pulsador: true, cruce: null, posicion: 'aproximada', ...cambios });

const triangulos = (g: THREE.BufferGeometry) => (g.getIndex() ? g.getIndex()!.count : g.getAttribute('position').count) / 3;
const partes = (tramos: Tramo[]) => tramos.map(t => `${t.id}|${t.parte}`);
const canales = (g: THREE.BufferGeometry) => new Set(Array.from(g.getAttribute('canal')?.array ?? []));

test('disponerPlacas: la primera arriba a 2,45 m y 5 cm entre placas', () => {
 const ys = disponerPlacas(senal()).map(p => p.y);
 assert.equal(ys.length, 2);
 assert.ok(Math.abs(ys[0] - 2.15) < 1e-9 && Math.abs(ys[1] - 1.7) < 1e-9, `${ys}`);
});
test('disponerPlacas: una pila muy alta sube para no bajar de 0,9 m', () => {
 const alta: Senal = { ...senal(), placas: ['R-101', 'R-101', 'R-101', 'R-101', 'R-101'].map(placa) };
 const p = disponerPlacas(alta);
 assert.ok(p[p.length - 1].y - 0.3 >= 0.9 - 1e-9);
});

const todo = construirObjetos([senal(), farola, semaforo()], ATLAS);
test('construirObjetos: cada parte pegable tiene su tramo con su id', () => {
 const ps = partes(todo.tramosCuerpo);
 for (const x of ['senal:1|poste', 'senal:1|placa:0', 'senal:1|placa:1', 'farola:1|columna', 'farola:1|base', 'semaforo:osm1-p1|poste', 'semaforo:osm1-p1|coches', 'semaforo:osm1-p1|peatones', 'semaforo:osm1-p1|pulsador']) assert.ok(ps.includes(x), `falta ${x}`);
 assert.deepEqual(partes(todo.tramosCaras).sort(), ['senal:1|placa:0', 'senal:1|placa:1']);
});
test('construirObjetos: los tramos no se solapan y caben en la geometría', () => {
 for (const [tramos, g] of [[todo.tramosCuerpo, todo.cuerpo], [todo.tramosCaras, todo.caras]] as const) {
  const orden = [...tramos].sort((a, b) => a.desde - b.desde);
  orden.forEach((t, i) => {
   assert.ok(t.desde < t.hasta && t.hasta <= triangulos(g), `${t.id} ${t.parte}`);
   if (i) assert.ok(orden[i - 1].hasta <= t.desde, `${t.parte} se solapa`);
  });
 }
});
test('construirObjetos: el cuerpo tiene dos grupos de material (blanco y tinta)', () => {
 assert.deepEqual(todo.cuerpo.groups.map(g => g.materialIndex), [0, 1]);
});
test('construirObjetos: la carcasa de coches está 0,17 m hacia su rumbo y a 2,95 m', () => {
 const t = todo.tramosCuerpo.find(t => t.parte === 'coches')!;
 const pos = todo.cuerpo.getAttribute('position'), idx = todo.cuerpo.getIndex();
 const caja = new THREE.Box3();
 for (let i = t.desde * 3; i < t.hasta * 3; i++) caja.expandByPoint(new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i) : i));
 const c = caja.getCenter(new THREE.Vector3());
 assert.ok(Math.abs(c.x - (5 + Math.sin(-Math.PI / 2) * 0.17)) < 0.01 && Math.abs(c.z - (5 + Math.cos(-Math.PI / 2) * 0.17)) < 0.01 && Math.abs(c.y - 2.95) < 0.01, `centro ${c.toArray()}`);
});
test('construirObjetos: luces de coches (rojo, ámbar, verde) y de peatones', () => assert.deepEqual([...canales(todo.luces)].sort(), [0, 1, 2, 3, 4]));
test('señal de pared: placas sí, poste no', () => {
 const ps = partes(construirObjetos([senal('pared')], ATLAS).tramosCuerpo);
 assert.ok(ps.includes('senal:1|placa:0'));
 assert.ok(!ps.some(p => p.endsWith('|poste')));
});
test('semáforo sin pulsador ni coches: sin esos tramos ni esas luces', () => {
 const sin = construirObjetos([semaforo({ pulsador: false, coches: null })], ATLAS);
 const ps = partes(sin.tramosCuerpo);
 assert.ok(!ps.some(p => p.endsWith('|pulsador') || p.endsWith('|coches')));
 assert.deepEqual([...canales(sin.luces)].sort(), [3, 4]);
});
test('ningún objeto pasa de 1.500 triángulos', () => {
 for (const o of [senal(), farola, semaforo()] as Pegable[]) {
  const t = construirObjetos([o], ATLAS);
  const n = triangulos(t.cuerpo) + triangulos(t.caras) + triangulos(t.luces);
  assert.ok(n <= 1500, `${o.id}: ${n}`);
 }
});
