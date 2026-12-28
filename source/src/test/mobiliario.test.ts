// Las formas de la vida de la calle: árboles y mobiliario, en una sola geometría por trozo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { REGLAS } from '../../datos/lib/montarVida.ts';
import { type DatosVida, gradosARumbo, type Talla, vidaVacia } from '../../datos/lib/vida.ts';
import { filtrarVida, geometriaVida, obstaculosVida, trocearVida, unirVida, UV_BLANCO } from '../calle/mobiliario.ts';
import { BLANCO, CALZADA, CANTO, SOMBRA, TINTA } from '../calle/paleta.ts';
import { LLANO, type Terreno } from '../calle/terreno.ts';

const triangulos = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3;
const caja = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!; };
const arbol = (p: Punto, talla: Talla): DatosVida => ({ ...vidaVacia(), arboles: [p], tallas: [talla] });
const con = (mas: Partial<DatosVida>): DatosVida => ({ ...vidaVacia(), ...mas });
const ESTE = gradosARumbo(90);
const TODO: DatosVida = con({ arboles: [[10, 10], [14, 30], [20, 52]], tallas: [0, 1, 2], bancos: [{ p: [30, 10], rumbo: ESTE }], papeleras: [[40, 10]], metros: [[50, 10]], buses: [[60, 10]],
 bicis: [{ p: [70, 10], rumbo: 0 }], fuentes: [[80, 10]] });

test('geometriaVida: sin nada que poner, ningún vértice', () => {
 const g = geometriaVida(vidaVacia(), LLANO);
 assert.equal(g.getAttribute('position').count, 0);
 for (const a of ['normal', 'color', 'uv']) assert.equal(g.getAttribute(a).count, 0);
});

test('geometriaVida: un árbol son pocos triángulos, apoya en el suelo y mide lo que su talla', () => {
 const altos: [number, number][] = [[3.8, 5.6], [4.8, 7.2], [6.6, 9.8]];
 for (const talla of [0, 1, 2] as Talla[]) {
  const g = geometriaVida(arbol([100, 200], talla), LLANO), c = caja(g);
  assert.ok(triangulos(g) > 20 && triangulos(g) <= 56, `talla ${talla}: ${triangulos(g)} triángulos`);
  assert.ok(c.min.y <= 0 && c.min.y > -0.3, `talla ${talla}: desde ${c.min.y}`);
  assert.ok(c.max.y >= altos[talla][0] && c.max.y <= altos[talla][1], `talla ${talla}: hasta ${c.max.y}`);
 }
});

test('geometriaVida: la copa cabe en el sitio que pide su talla y cada árbol sale distinto', () => {
 const sitio = [REGLAS.pared, ...REGLAS.tallas], formas = new Set<string>();
 for (const talla of [0, 1, 2] as Talla[])
  for (let k = 0; k < 150; k++) {
   const p: Punto = [k * 7.3, k * 3.1 - 200], pos = geometriaVida(arbol(p, talla), LLANO).getAttribute('position');
   let fuera = 0;
   // El alcorque, a ras de suelo, no cuenta: es la copa la que no debe llegar a la fachada.
   for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0.5) fuera = Math.max(fuera, Math.hypot(pos.getX(i) - p[0], pos.getZ(i) - p[1]));
   assert.ok(fuera <= sitio[talla] + 1e-6, `talla ${talla} en ${p}: la copa llega a ${fuera} m`);
   formas.add(`${talla}:${(pos.getY(pos.count - 1)).toFixed(3)}:${(pos.getX(pos.count - 1) - p[0]).toFixed(3)}`);
  }
 assert.ok(formas.size > 300, `${formas.size} formas distintas de 450`);
});

test('geometriaVida: todos los colores son de la paleta, las normales miden 1 y nada lleva pictograma', () => {
 const g = geometriaVida(TODO, LLANO), col = g.getAttribute('color'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv');
 const paleta = [BLANCO, SOMBRA, CALZADA, TINTA, CANTO].map(h => new THREE.Color(h));
 const usados = new Set<number>();
 for (let i = 0; i < col.count; i++) {
  const k = paleta.findIndex(c => Math.abs(c.r - col.getX(i)) < 1e-6 && Math.abs(c.g - col.getY(i)) < 1e-6 && Math.abs(c.b - col.getZ(i)) < 1e-6);
  assert.ok(k >= 0, `vértice ${i}: ${col.getX(i)}, ${col.getY(i)}, ${col.getZ(i)}`);
  usados.add(k);
  assert.ok(Math.abs(Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i)) - 1) < 1e-4, `normal ${i}`);
  assert.ok(uv.getX(i) === Math.fround(UV_BLANCO[0]) && uv.getY(i) === Math.fround(UV_BLANCO[1]));
 }
 assert.ok(usados.size >= 4, 'blanco, sombra, calzada y tinta, como poco');
 assert.equal(g.getIndex(), null);
 assert.equal(col.itemSize, 3);
 assert.equal(uv.itemSize, 2);
});

test('geometriaVida: cada mueble cuesta pocos triángulos', () => {
 const topes: [Partial<DatosVida>, number][] = [[{ bancos: TODO.bancos }, 44], [{ papeleras: TODO.papeleras }, 28], [{ metros: TODO.metros }, 36], [{ buses: TODO.buses }, 24], [{ bicis: TODO.bicis }, 56], [{ fuentes: TODO.fuentes }, 32]];
 for (const [d, tope] of topes) {
  const n = triangulos(geometriaVida(con(d), LLANO));
  assert.ok(n >= 12 && n <= tope, `${Object.keys(d)}: ${n} triángulos`);
 }
});

test('geometriaVida: con relieve, cada cosa apoya en el suelo de su sitio', () => {
 const cuesta: Terreno = { llano: false, cota: (x, z) => 3 + 0.06 * x - 0.02 * z, base: () => 0 };
 const cosas: Partial<DatosVida>[] = [{ arboles: [[40, 20]], tallas: [1] }, { bancos: [{ p: [40, 20], rumbo: ESTE }] }, { papeleras: [[40, 20]] }, { metros: [[40, 20]] }, { buses: [[40, 20]] }, { bicis: [{ p: [40, 20], rumbo: 0 }] }, { fuentes: [[40, 20]] }];
 for (const d of cosas) {
  const c = caja(geometriaVida(con(d), cuesta)), suelo = cuesta.cota(40, 20);
  assert.ok(c.min.y <= suelo + 0.02 && c.min.y >= suelo - 0.3, `${Object.keys(d)}: de ${c.min.y} con el suelo a ${suelo}`);
 }
 // El alcorque (redondo, de 60 cm de radio: no hay que orientarlo con la calle) sigue la cuesta: sus esquinas, a un dedo del suelo de cada una.
 const pos = geometriaVida(arbol([40, 20], 1), cuesta).getAttribute('position');
 let esquinas = 0;
 for (let i = 0; i < pos.count; i++) {
  const sobre = pos.getY(i) - cuesta.cota(pos.getX(i), pos.getZ(i));
  if (Math.abs(Math.hypot(pos.getX(i) - 40, pos.getZ(i) - 20) - 0.6) < 1e-4) { esquinas++; assert.ok(sobre > 0.005 && sobre < 0.03, `esquina a ${sobre} del suelo`); }
 }
 assert.equal(esquinas, 12, 'un hexágono: cuatro triángulos');
});

test('geometriaVida: un banco mira hacia su rumbo, con el respaldo detrás', () => {
 const pos = geometriaVida(con({ bancos: [{ p: [30, 10], rumbo: ESTE }] }), LLANO).getAttribute('position'), c = caja(geometriaVida(con({ bancos: [{ p: [30, 10], rumbo: ESTE }] }), LLANO));
 assert.ok(c.max.z - c.min.z > 1.7 && c.max.z - c.min.z < 1.9, 'de 1,8 m de largo, a lo largo de la calle');
 assert.ok(c.max.x - c.min.x < 0.7, 'y poco fondo');
 assert.ok(c.max.y > 0.75 && c.max.y < 1);
 let arriba = 0, n = 0;
 for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0.7) { arriba += pos.getX(i); n++; }
 assert.ok(n > 0 && arriba / n < 30 - 0.1, 'lo más alto es el respaldo, y queda detrás de quien se sienta mirando al este');
});

test('geometriaVida: la misma entrada da los mismos bytes', () => {
 const a = geometriaVida(TODO, LLANO), b = geometriaVida(JSON.parse(JSON.stringify(TODO)), LLANO);
 for (const n of ['position', 'normal', 'color', 'uv']) assert.deepEqual(Buffer.from(a.getAttribute(n).array.buffer), Buffer.from(b.getAttribute(n).array.buffer), n);
});

test('obstaculosVida: uno por tronco y por poste, tres en fila por banco y dos por aparcabicis', () => {
 const o = obstaculosVida(TODO);
 assert.equal(o.length, 3 + 3 + 1 + 1 + 1 + 2 + 1);
 assert.deepEqual(o.slice(0, 3), [{ p: [10, 10], r: 0.2 }, { p: [14, 30], r: 0.2 }, { p: [20, 52], r: 0.2 }]);
 const banco = o.slice(3, 6);
 // Mirando al este, el banco va de norte a sur: sus tres círculos, en fila a lo largo de z.
 assert.ok(banco.every(b => b.r === 0.35 && Math.abs(b.p[0] - 30) < 1e-9));
 assert.deepEqual(banco.map(b => Math.round((b.p[1] - 10) * 10) / 10).sort((a, b) => a - b), [-0.6, 0, 0.6]);
 assert.ok(o.slice(6, 9).every(x => x.r === 0.25));
 assert.ok(o.slice(9, 11).every(x => x.r === 0.3 && Math.abs(x.p[1] - 10) < 1e-9), 'el aparcabicis que mira al sur va de este a oeste');
 assert.equal(o[11].r, 0.25);
 assert.deepEqual(obstaculosVida(vidaVacia()), []);
});

test('trocearVida: cada cosa va al trozo de su sitio, con su caja justa, y no se pierde ninguna', () => {
 const d = con({ arboles: [[10, 10], [14, 30], [120, 52], [-5, 10]], tallas: [0, 1, 2, 1], bancos: [{ p: [130, 10], rumbo: ESTE }], papeleras: [[40, 10]], fuentes: [[310, 310]] });
 const trozos = trocearVida(d, 100);
 assert.equal(trozos.length, 4);
 const de = (x: number, z: number) => trozos.find(t => t.caja[0][0] <= x && x <= t.caja[1][0] && t.caja[0][1] <= z && z <= t.caja[1][1])!;
 assert.deepEqual(de(10, 10).datos.arboles, [[10, 10], [14, 30]]);
 assert.deepEqual(de(10, 10).datos.tallas, [0, 1]);
 assert.deepEqual(de(10, 10).datos.papeleras, [[40, 10]]);
 assert.deepEqual(de(10, 10).caja, [[10, 10], [40, 30]], 'la caja de lo que hay, no la del trozo entero');
 assert.deepEqual(de(120, 52).datos.tallas, [2]);
 assert.equal(de(120, 52).datos.bancos.length, 1);
 assert.deepEqual(de(-5, 10).datos.tallas, [1]);
 assert.deepEqual(de(310, 310).caja, [[310, 310], [310, 310]]);
 assert.equal(trozos.reduce((n, t) => n + t.datos.arboles.length, 0), 4);
 assert.deepEqual(trocearVida(vidaVacia(), 100), []);
});

test('filtrarVida: se queda con lo que cumple, cada árbol con su talla', () => {
 const d = con({ arboles: [[10, 10], [14, 30], [120, 52]], tallas: [0, 1, 2], bancos: [{ p: [130, 10], rumbo: ESTE }, { p: [5, 5], rumbo: 0 }], papeleras: [[40, 10]], fuentes: [[310, 310]],
  locales: [{ p: [200, 0], rumbo: 0, tipo: 'bar', terraza: true }, { p: [20, 0], rumbo: 0, tipo: 'cafe', terraza: false }], mesas: [{ p: [200, 1], rumbo: 0 }] });
 const lejos = filtrarVida(d, p => p[0] > 100);
 assert.deepEqual(lejos.arboles, [[120, 52]]);
 assert.deepEqual(lejos.tallas, [2]);
 assert.deepEqual(lejos.bancos, [{ p: [130, 10], rumbo: ESTE }]);
 assert.deepEqual(lejos.papeleras, []);
 assert.deepEqual(lejos.fuentes, [[310, 310]]);
 assert.deepEqual(lejos.locales.map(l => l.tipo), ['bar']);
 assert.equal(lejos.mesas.length, 1);
 assert.deepEqual(filtrarVida(d, () => true), d);
 assert.deepEqual(filtrarVida(d, () => false), vidaVacia());
 // Y al revés: lo de dentro y lo de fuera, juntos, son lo mismo (en otro orden).
 const junto = unirVida([lejos, filtrarVida(d, p => p[0] <= 100)]);
 assert.deepEqual(junto.arboles, [[120, 52], [10, 10], [14, 30]]);
 assert.deepEqual(junto.tallas, [2, 0, 1]);
 for (const k of ['bancos', 'papeleras', 'fuentes', 'locales', 'mesas'] as const) assert.equal(junto[k].length, d[k].length, k);
 assert.deepEqual(unirVida([]), vidaVacia());
});

test('geometriaVida de lejos: los mismos árboles con la misma copa, sin alcorque y con el tronco más simple; los muebles no se dibujan', () => {
 for (const talla of [0, 1, 2] as Talla[]) {
  const cerca = geometriaVida(arbol([100, 200], talla), LLANO).getAttribute('position'), lejos = geometriaVida(arbol([100, 200], talla), LLANO, false).getAttribute('position');
  assert.equal(lejos.count / 3, cerca.count / 3 - 4 - 4, `talla ${talla}: cuatro triángulos menos de alcorque y cuatro de tronco`);
  const copa = (talla === 0 ? 20 : 40) * 9;
  assert.deepEqual(Array.from(lejos.array.slice(-copa)), Array.from(cerca.array.slice(-copa)), 'la copa no cambia al acercarse');
  for (let i = 0; i < lejos.count; i++) assert.ok(lejos.getY(i) < 0 || lejos.getY(i) > 1 || Math.hypot(lejos.getX(i) - 100, lejos.getZ(i) - 200) < 0.3, 'nada a ras de suelo fuera del tronco');
 }
 const muebles = con({ bancos: TODO.bancos, papeleras: TODO.papeleras, metros: TODO.metros, buses: TODO.buses, bicis: TODO.bicis, fuentes: TODO.fuentes });
 assert.equal(triangulos(geometriaVida(muebles, LLANO, false)), 0);
 assert.equal(triangulos(geometriaVida(TODO, LLANO, false)), 26 + 46 + 46);
});
