import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import type { Atlas } from '../calle/caras.ts';
import { crearMateriales } from '../calle/estilo.ts';
import { construirGrafico, distanciaACaja, masCercanoPendiente, montarObjetos, pasosCiudad, crearGrafico, poseAerea, prepararTrazos } from '../calle/grafico.ts';
import { geometriaBordillos, geometriaPoligonos, trocear } from '../calle/geometria.ts';
import { terrenoDe } from '../calle/terreno.ts';
import { trazosFachada } from '../calle/trazos.ts';
import { zonaReal } from './zonaReal.ts';

const ATLAS: Atlas = { textura: null, mascaraLuces: null, celda: () => [0, 0, 1, 1] };
const LIMITE: Punto[] = [[0, 0], [1000, 0], [1000, 800], [0, 800], [0, 0]];
const triangulos = (g: THREE.BufferGeometry) => (g.getIndex() ? g.getIndex()!.count : g.getAttribute('position').count) / 3;
const dibujos = (m: THREE.Mesh) => Math.max(1, m.geometry.groups.length);

test('poseAerea: mira al centro desde el sur y por encima', () => {
 const { posicion, mira } = poseAerea(LIMITE, 65, 1.5);
 assert.deepEqual(mira, [500, 0, 400]);
 assert.ok(posicion[2] > 400 && posicion[1] > 0 && posicion[0] === 500);
});
test('poseAerea: en vertical (móvil) se aleja más para que quepa de ancho', () => {
 const lejos = (a: number) => { const { posicion: p, mira: m } = poseAerea(LIMITE, 65, a); return Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]); };
 assert.ok(lejos(0.46) > lejos(1.5));
});
test('distanciaACaja', () => {
 assert.equal(distanciaACaja([5, 5], [[0, 0], [10, 10]]), 0);
 assert.equal(distanciaACaja([13, 14], [[0, 0], [10, 10]]), 5);
});

const zona = zonaReal();

test('construirGrafico sobre Malasaña cumple el presupuesto (con todos los objetos montados)', () => {
 const m = crearMateriales(ATLAS);
 const g = construirGrafico(zona, m);
 for (const t of g.objetos) montarObjetos(g, t, m, ATLAS);
 const trazos = prepararTrazos(g, zona);
 const total = g.aristas.length + g.ciudad.reduce((a, x) => a + dibujos(x), 0) + g.objetos.reduce((a, o) => a + o.mallas!.reduce((b, x) => b + dibujos(x), 0), 0);
 assert.ok(total <= 300, `${total} dibujos`);
 const edificios = g.ciudad.filter(x => x.material === m.edificio).reduce((a, x) => a + triangulos(x.geometry), 0);
 assert.ok(edificios > 100000 && edificios <= 300000, `${edificios} triángulos de edificios`);
 assert.ok(g.objetos.length >= 1 && trazos.length >= 1);
 for (const o of g.objetos) { const t = o.mallas!.reduce((a, x) => a + triangulos(x.geometry), 0); assert.ok(t <= 60000, `trozo de objetos con ${t} triángulos`); }
 for (const t of trazos) { const s = t.fachadas.reduce((a, f) => a + trazosFachada(f).length / 6, 0); assert.ok(s <= 60000, `trozo de trazos con ${s} segmentos`); }
 console.log(`# grafico: ${total} dibujos, ${edificios} triángulos de edificios, ${g.objetos.length} trozos de objetos, ${trazos.length} de trazos`);
});

test('construirGrafico monta la ciudad pero no los objetos ni las fachadas de los trazos', () => {
 const g = construirGrafico(zona, crearMateriales(ATLAS));
 assert.ok(g.ciudad.length > 10);
 assert.ok(g.objetos.length > 10 && g.objetos.every(o => o.mallas === null && o.tramosCuerpo.length === 0));
 assert.equal(g.trazos, null);
});

test('cada pegable está en un solo trozo de objetos', () => {
 const g = crearGrafico(zona);
 const ids = g.objetos.flatMap(o => o.pegables.map(p => p.id));
 assert.equal(ids.length, zona.pegables.length);
 assert.equal(new Set(ids).size, ids.length);
});

test('montarObjetos monta un trozo una sola vez, con sus tramos y oculto', () => {
 const m = crearMateriales(ATLAS);
 const g = crearGrafico(zona), t = g.objetos.find(o => o.pegables.some(p => p.tipo === 'semaforo'))!;
 const mallas = montarObjetos(g, t, m, ATLAS), hijos = g.raiz.children.length;
 assert.ok(mallas.length >= 2 && mallas.every(x => x.visible === false && x.parent === g.raiz));
 assert.ok(t.tramosCuerpo.length > 0);
 assert.equal(montarObjetos(g, t, m, ATLAS), mallas);
 assert.equal(g.raiz.children.length, hijos);
});

test('prepararTrazos calcula las fachadas una vez', () => {
 const g = crearGrafico(zona);
 const a = prepararTrazos(g, zona);
 assert.ok(a.length > 5 && a.every(t => t.objeto === null && t.fachadas.length > 0));
 assert.equal(prepararTrazos(g, zona), a);
});

test('pasosCiudad cede tras cada trozo y monta lo mismo que construirGrafico', () => {
 const m = crearMateriales(ATLAS), g = crearGrafico(zona);
 let pasos = 0;
 for (const _ of pasosCiudad(g, zona, m)) pasos++;
 const entero = construirGrafico(zona, m);
 assert.ok(pasos >= g.ciudad.length - 1, `${pasos} pasos para ${g.ciudad.length} mallas`);
 assert.deepEqual(g.ciudad.map(x => [x.material, x.geometry.getAttribute('position').count]), entero.ciudad.map(x => [x.material, x.geometry.getAttribute('position').count]));
 assert.deepEqual(g.raiz.children.filter(x => x.layers.isEnabled(0)), g.ciudad);
 assert.equal(g.aristas.length, g.ciudad.filter(x => x.material === m.edificio).length);
 assert.equal(g.raiz.children.length, g.ciudad.length + g.aristas.length);
});

test('masCercanoPendiente: el trozo pendiente más cercano dentro del radio', () => {
 const trozos = [{ caja: [[0, 0], [200, 200]] as [Punto, Punto], hecho: true }, { caja: [[200, 0], [400, 200]] as [Punto, Punto], hecho: false }, { caja: [[600, 0], [800, 200]] as [Punto, Punto], hecho: false }];
 assert.equal(masCercanoPendiente(trozos, [100, 100], t => !t.hecho), trozos[1]);
 assert.equal(masCercanoPendiente(trozos, [700, 100], t => !t.hecho), trozos[2]);
 assert.equal(masCercanoPendiente(trozos, [100, 100], t => !t.hecho, 50), null);
 assert.equal(masCercanoPendiente(trozos, [100, 100], () => false), null);
});

/** La altura a la que se dibuja: con matrixAutoUpdate apagado, position no basta. */
const alturaDe = (x: THREE.Object3D) => { x.updateMatrixWorld(); return x.matrixWorld.elements[13]; };
test('la calzada y sus cebras van 14 cm por debajo de la acera; las calles peatonales, a ras', () => {
 const m = crearMateriales(ATLAS), g = construirGrafico(zona, m);
 const alturas = (mat: THREE.Material) => [...new Set(g.ciudad.filter(x => x.material === mat).map(alturaDe))];
 assert.deepEqual(alturas(m.calzada), [-0.14]);
 const cebra = g.ciudad.find(x => x.material === m.cebra)!.geometry.getAttribute('position');
 const ys = Array.from({ length: cebra.count }, (_, i) => Math.round((cebra.getY(i) - g.terreno.cota(cebra.getX(i), cebra.getZ(i))) * 100) / 100 || 0);
 assert.deepEqual([...new Set(ys)].sort(), [-0.14, 0]); // también hay pasos en calles peatonales
 assert.deepEqual(alturas(m.peatonal), [0]);
 assert.deepEqual(alturas(m.suelo), [0]); // la acera y los bordillos
});
test('con un fichero sin aceras, el suelo y las cebras siguen a y = 0 y no hay calzada', () => {
 const m = crearMateriales(ATLAS), g = construirGrafico({ ...zona, aceras: [], peatonales: [] }, m);
 assert.equal(g.ciudad.some(x => x.material === m.calzada), false);
 assert.ok(g.ciudad.some(x => x.material === m.suelo));
 assert.ok(g.ciudad.every(x => alturaDe(x) === 0));
});

/** Los triángulos de unas geometrías, como texto y en orden: sirve para comparar dos formas de guardar lo mismo. */
const listado = (l: THREE.BufferGeometry[]) => l.flatMap(g => {
 const p = g.getAttribute('position'), n = g.getAttribute('normal'), ind = g.getIndex(), total = ind?.count ?? p.count, out: string[] = [];
 const v = (i: number) => { const k = ind ? ind.getX(i) : i; return [p.getX(k), p.getY(k), p.getZ(k), n.getX(k), n.getY(k), n.getZ(k)].map(x => x + 0).join(' '); };
 for (let i = 0; i < total; i += 3) out.push(`${v(i)} | ${v(i + 1)} | ${v(i + 2)}`);
 return out;
}).sort();
test('trocear: los mismos triángulos, cada uno en su celda y sin vértices repetidos', () => {
 const t = terrenoDe(zona), partes = () => [geometriaPoligonos(zona.aceras.slice(0, 40), t), geometriaBordillos(zona.aceras.slice(0, 40), t)];
 const antes = listado(partes()), sueltos = antes.length * 3, pasos = trocear(partes(), 200);
 let r = pasos.next();
 while (!r.done) r = pasos.next();
 const trozos = r.value as THREE.BufferGeometry[];
 assert.ok(antes.length > 1000 && trozos.length > 1);
 assert.deepEqual(listado(trozos), antes);
 const vertices = trozos.reduce((a, g) => a + g.getAttribute('position').count, 0);
 assert.ok(vertices < sueltos / 2, `${vertices} vértices de ${sueltos}`);
 for (const g of trozos) { g.computeBoundingBox(); const b = g.boundingBox!; assert.ok(b.max.x - b.min.x < 260 && b.max.z - b.min.z < 260); }
});
