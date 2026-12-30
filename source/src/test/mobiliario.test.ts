// Las formas de la vida de la calle: árboles y mobiliario, en una sola geometría por trozo.
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { REGLAS } from '../../datos/lib/montarVida.ts';
import { type DatosVida, expandirVida, gradosARumbo, type Local, type Talla, vidaVacia } from '../../datos/lib/vida.ts';
import { filtrarVida, geometriaVida, obstaculosVida, trocearVida, unirVida, UV_BLANCO } from '../calle/mobiliario.ts';
import { BLANCO, CALZADA, CANTO, SOMBRA, TINTA } from '../calle/paleta.ts';
import { uvPictograma, uvRayas } from '../calle/pictogramas.ts';
import { ARRIBA } from '../calle/pared.ts';
import { AJUSTES } from '../calle/ajustes.ts';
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

test('geometriaVida: un árbol son pocos triángulos, apoya en el suelo y mide lo que su talla, cada uno a su manera', () => {
 const altos: [number, number][] = [[2.9, 6.6], [3.7, 8.4], [5, 11.4]];
 for (const talla of [0, 1, 2] as Talla[]) {
  const medidas = new Set<string>(), cuantos = new Set<number>(), tonos = new Set<string>();
  let inclinados = 0;
  for (let k = 0; k < 120; k++) {
   const p: Punto = [100 + k * 7.3, 200 - k * 3.1], g = geometriaVida(arbol(p, talla), LLANO), c = caja(g), pos = g.getAttribute('position'), col = g.getAttribute('color');
   // Como mucho: alcorque (4), tronco (10), dos ramas (12) y tres bultos (60).
   assert.ok(triangulos(g) > 20 && triangulos(g) <= 86, `talla ${talla}: ${triangulos(g)} triángulos`);
   assert.ok(c.min.y <= 0 && c.min.y > -0.3, `talla ${talla}: desde ${c.min.y}`);
   assert.ok(c.max.y >= altos[talla][0] && c.max.y <= altos[talla][1], `talla ${talla}: hasta ${c.max.y}`);
   medidas.add(c.max.y.toFixed(1)); cuantos.add(triangulos(g)); tonos.add(`${col.getX(col.count - 1).toFixed(3)}`);
   // El tronco va tras el alcorque (12 vértices): su punta se va de la vertical.
   let punta = 0; for (let i = 12; i < 12 + 30; i++) if (pos.getY(i) > 1) punta = Math.max(punta, Math.hypot(pos.getX(i) - p[0], pos.getZ(i) - p[1]));
   if (punta > 0.2) inclinados++;
  }
  // Variedad: alturas, número de piezas (bultos y ramas), tonos de copa y troncos inclinados.
  assert.ok(medidas.size >= 12, `talla ${talla}: ${medidas.size} alturas`);
  assert.ok(cuantos.size >= 3, `talla ${talla}: ${[...cuantos]} triángulos`);
  assert.equal(tonos.size, 3, `talla ${talla}: ${tonos.size} tonos`);
  assert.ok(inclinados > 20 && inclinados < 110, `talla ${talla}: ${inclinados} inclinados`);
 }
});

test('geometriaVida: los 1.526 árboles de Malasaña no pasan de un 25 % más de triángulos que antes de variar', () => {
 const d = expandirVida(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana-vida.json', import.meta.url), 'utf8'))), solo = { ...vidaVacia(), arboles: d.arboles, tallas: d.tallas };
 const cerca = triangulos(geometriaVida(solo, LLANO)), lejos = triangulos(geometriaVida(solo, LLANO, false));
 // Antes (28 de diciembre de 2026, tres tallas y una sola forma por talla): 74.364 de cerca y 62.156 de lejos.
 assert.ok(cerca > 74364 && cerca <= 74364 * 1.25, `de cerca ${cerca}`);
 assert.ok(lejos > 62156 && lejos <= 62156 * 1.25, `de lejos ${lejos}`);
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
 const topes: [Partial<DatosVida>, number][] = [[{ bancos: TODO.bancos }, 44], [{ papeleras: TODO.papeleras }, 28], [{ buses: TODO.buses }, 24], [{ bicis: TODO.bicis }, 56], [{ fuentes: TODO.fuentes }, 32]];
 for (const [d, tope] of topes) {
  const n = triangulos(geometriaVida(con(d), LLANO));
  assert.ok(n >= 12 && n <= tope, `${Object.keys(d)}: ${n} triángulos`);
 }
});

test('geometriaVida: con relieve, cada cosa apoya en el suelo de su sitio', () => {
 const cuesta: Terreno = { llano: false, cota: (x, z) => 3 + 0.06 * x - 0.02 * z, base: () => 0 };
 const cosas: Partial<DatosVida>[] = [{ arboles: [[40, 20]], tallas: [1] }, { bancos: [{ p: [40, 20], rumbo: ESTE }] }, { papeleras: [[40, 20]] }, { buses: [[40, 20]] }, { bicis: [{ p: [40, 20], rumbo: 0 }] }, { fuentes: [[40, 20]] }];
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
 assert.equal(o.length, 3 + 3 + 1 + 1 + 2 + 1);
 assert.deepEqual(o.slice(0, 3), [{ p: [10, 10], r: 0.2 }, { p: [14, 30], r: 0.2 }, { p: [20, 52], r: 0.2 }]);
 const banco = o.slice(3, 6);
 // Mirando al este, el banco va de norte a sur: sus tres círculos, en fila a lo largo de z.
 assert.ok(banco.every(b => b.r === 0.35 && Math.abs(b.p[0] - 30) < 1e-9));
 assert.deepEqual(banco.map(b => Math.round((b.p[1] - 10) * 10) / 10).sort((a, b) => a - b), [-0.6, 0, 0.6]);
 assert.ok(o.slice(6, 8).every(x => x.r === 0.25));
 assert.ok(o.slice(8, 10).every(x => x.r === 0.3 && Math.abs(x.p[1] - 10) < 1e-9), 'el aparcabicis que mira al sur va de este a oeste');
 assert.equal(o[10].r, 0.25);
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
  for (let k = 0; k < 40; k++) {
  const p: Punto = [100 + k * 7.3, 200 - k * 3.1];
  const cerca = geometriaVida(arbol(p, talla), LLANO).getAttribute('position'), lejos = geometriaVida(arbol(p, talla), LLANO, false).getAttribute('position');
  // De lejos: el tronco de tres caras (6 triángulos) y la copa. De cerca, además, el alcorque (4), cuatro triángulos más de tronco y, a veces, dos ramas (12).
  const de = cerca.count / 3 - lejos.count / 3;
  assert.ok(de === 8 || de === 20, `talla ${talla}: ${de} triángulos de diferencia`);
  const copa = lejos.count * 3 - 6 * 9;
  assert.ok(copa >= 20 * 9);
  assert.deepEqual(Array.from(lejos.array.slice(-copa)), Array.from(cerca.array.slice(-copa)), 'la copa no cambia al acercarse');
  }
  const lejos = geometriaVida(arbol([100, 200], talla), LLANO, false).getAttribute('position');
  for (let i = 0; i < lejos.count; i++) assert.ok(lejos.getY(i) < 0 || lejos.getY(i) > 1 || Math.hypot(lejos.getX(i) - 100, lejos.getZ(i) - 200) < 0.4, 'nada a ras de suelo fuera del tronco');
 }
 const muebles = con({ bancos: TODO.bancos, papeleras: TODO.papeleras, metros: TODO.metros, buses: TODO.buses, bicis: TODO.bicis, fuentes: TODO.fuentes });
 assert.equal(triangulos(geometriaVida(muebles, LLANO, false)), 0);
 // Tres árboles: tronco de tres caras (6) y uno, dos o tres bultos (20 cada uno).
 { const n = triangulos(geometriaVida(TODO, LLANO, false)); assert.ok(n >= 26 + 46 + 46 - 20 && n <= 46 + 66 + 66 && (n - 18) % 20 === 0, String(n)); }
});

// Un local en una pared que mira al sur (rumbo 0: hacia +z), con la acera delante.
const BAR: Local = { p: [100, 50], rumbo: 0, tipo: 'bar', terraza: false, ancho: 2.4 };
const dentroDe = (uv: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number, [u0, v0, u1, v1]: number[]) => uv.getX(i) >= u0 - 1e-6 && uv.getX(i) <= u1 + 1e-6 && uv.getY(i) >= v0 - 1e-6 && uv.getY(i) <= v1 + 1e-6;
const esColor = (col: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number, hex: string) => { const c = new THREE.Color(hex); return Math.abs(c.r - col.getX(i)) < 1e-6 && Math.abs(c.g - col.getY(i)) < 1e-6 && Math.abs(c.b - col.getZ(i)) < 1e-6; };
const cuenta = (g: THREE.BufferGeometry, celda: number[]) => { const uv = g.getAttribute('uv'); let n = 0; for (let i = 0; i < uv.count; i++) if (dentroDe(uv, i, celda)) n++; return n; };

test('geometriaVida: un local da toldo y banderola: el toldo sale 0,9 m de su pared y no tapa nada de lo que se pega o se pinta; la banderola, por encima', () => {
 const g = geometriaVida(con({ locales: [BAR] }), LLANO), c = caja(g);
 assert.ok(triangulos(g) >= 16 && triangulos(g) <= 32, `${triangulos(g)} triángulos`);
 assert.ok(Math.abs(c.min.x - 98.8) < 1e-4 && Math.abs(c.max.x - 101.2) < 1e-4, `de ${c.min.x} a ${c.max.x}: 2,4 m de ancho`);
 assert.ok(Math.abs(c.max.z - 50.9) < 1e-4 && c.min.z <= 50 && c.min.z >= 49.9, `de ${c.min.z} a ${c.max.z}: desde la pared (un dedo dentro, para que no se vea luz) hasta 0,9 m`);
 // Lo más bajo, el faldón: por encima de lo más alto que llega un póster (2,5 m) y una pintada, para que desde la calle se vean enteros.
 assert.ok(c.min.y >= ARRIBA - 1e-4 && c.min.y >= AJUSTES.zona.abajo + AJUSTES.zona.altoMax && c.min.y <= 2.6, `el faldón, a ${c.min.y}`);
 assert.ok(Math.abs(c.max.y - 3.75) < 1e-4, `la banderola, de 3,25 a 3,75 m, a la altura del primer piso: ${c.max.y}`);
 const estrecho = caja(geometriaVida(con({ locales: [{ ...BAR, ancho: 1.8 }] }), LLANO));
 assert.ok(Math.abs(estrecho.max.x - estrecho.min.x - 1.8) < 1e-4);
 // Mirando al este, sale hacia +x y va a lo ancho de z.
 const este = caja(geometriaVida(con({ locales: [{ ...BAR, rumbo: ESTE }] }), LLANO));
 assert.ok(Math.abs(este.max.x - 100.9) < 1e-4 && Math.abs(este.min.z - 48.8) < 1e-4 && Math.abs(este.max.z - 51.2) < 1e-4);
 // En cuesta, a la altura de la acera en el lado alto de su vano, como el escaparate de la fachada.
 const cuesta: Terreno = { llano: false, cota: (x, z) => 3 + 0.06 * x - 0.02 * z, base: () => 0 };
 const alto = Math.max(cuesta.cota(100 - 1.1, 50), cuesta.cota(100 + 1.1, 50));
 assert.ok(Math.abs(caja(geometriaVida(con({ locales: [BAR] }), cuesta)).max.y - (alto + 3.75)) < 1e-4);
});

test('geometriaVida: la banderola lleva el pictograma de su tipo por las dos caras; el toldo de un bar va a rayas y el de una tienda, liso', () => {
 const bar = geometriaVida(con({ locales: [BAR] }), LLANO), pos = bar.getAttribute('position'), uv = bar.getAttribute('uv'), nor = bar.getAttribute('normal'), col = bar.getAttribute('color');
 const picto = uvPictograma('bar'), rayas = uvRayas(2.4);
 const caras = new Set<number>();
 let dePicto = 0, deRayas = 0;
 const us = new Set<number>(), vs = new Set<number>();
 for (let i = 0; i < pos.count; i++) {
  if (dentroDe(uv, i, picto)) {
   dePicto++;
   assert.ok(Math.abs(Math.abs(pos.getX(i) - 100) - 0.02) < 1e-4 && pos.getY(i) >= 3.25 - 1e-4 && pos.getZ(i) >= 50.2 - 1e-4 && pos.getZ(i) <= 50.7 + 1e-4, 'en las dos caras de la placa, que va de canto a la pared');
   assert.ok(esColor(col, i, BLANCO));
   caras.add(Math.sign(nor.getX(i)));
   us.add(Math.round(uv.getX(i) * 1e4)); vs.add(Math.round(uv.getY(i) * 1e4));
  } else if (dentroDe(uv, i, rayas)) {
   deRayas++;
   assert.ok(pos.getY(i) <= 3 + 1e-4 && esColor(col, i, BLANCO), 'el toldo a rayas: blanco, para que se vea el dibujo');
  } else assert.ok(uv.getX(i) === Math.fround(UV_BLANCO[0]) && uv.getY(i) === Math.fround(UV_BLANCO[1]), `vértice ${i}`);
 }
 assert.equal(dePicto, 12, 'dos caras de dos triángulos');
 assert.deepEqual([...caras].sort(), [-1, 1]);
 assert.deepEqual([[...us].sort((a, b) => a - b), [...vs].sort((a, b) => a - b)], [[picto[0], picto[2]].map(v => Math.round(v * 1e4)), [picto[1], picto[3]].map(v => Math.round(v * 1e4))], 'el dibujo entero');
 assert.equal(deRayas, 24, 'el paño y el faldón, por arriba y por abajo');
 for (const tipo of ['cafe', 'restaurante'] as const) assert.equal(cuenta(geometriaVida(con({ locales: [{ ...BAR, tipo }] }), LLANO), rayas), 24, tipo);

 const tienda = geometriaVida(con({ locales: [{ ...BAR, tipo: 'tienda' }] }), LLANO), p2 = tienda.getAttribute('position'), c2 = tienda.getAttribute('color');
 assert.equal(cuenta(tienda, rayas), 0);
 assert.equal(cuenta(tienda, uvPictograma('tienda')), 12);
 let liso = 0;
 for (let i = 0; i < p2.count; i++) if (p2.getY(i) <= 3 + 1e-4) { liso++; assert.ok(esColor(c2, i, SOMBRA), 'el toldo liso, del tono de la sombra'); }
 assert.equal(liso, 24);
 assert.equal(triangulos(tienda), triangulos(bar), 'las rayas no cuestan triángulos: van en la textura');
});

test('geometriaVida: una mesa con sus dos sillas, a lo largo de la pared; de lejos no se dibujan ni las mesas ni los locales', () => {
 const mesas = [{ p: [100, 50] as Punto, rumbo: 0 }], g = geometriaVida(con({ mesas }), LLANO), c = caja(g), pos = g.getAttribute('position');
 assert.ok(triangulos(g) >= 30 && triangulos(g) <= 100, `${triangulos(g)} triángulos`);
 assert.ok(c.min.x >= 99.1 && c.max.x <= 100.9 && c.max.x - c.min.x > 1.2, `las sillas, a los lados: de ${c.min.x} a ${c.max.x}`);
 assert.ok(c.min.z >= 49.6 && c.max.z <= 50.4, `sin salirse hacia la pared ni hacia la calle: de ${c.min.z} a ${c.max.z}`);
 assert.ok(c.max.y <= 0.95 && c.min.y <= 0.02 && c.min.y >= -0.3);
 let tablero = 0;
 for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getY(i) - 0.72) < 1e-4 && Math.hypot(pos.getX(i) - 100, pos.getZ(i) - 50) <= 0.3 + 1e-4) tablero++;
 assert.ok(tablero >= 12, 'el tablero, redondo, de 60 cm, a 72 cm del suelo');
 assert.equal(triangulos(geometriaVida(con({ mesas, locales: [BAR] }), LLANO, false)), 0);
 assert.equal(triangulos(geometriaVida(con({ mesas, locales: [BAR] }), LLANO)), triangulos(g) + triangulos(geometriaVida(con({ locales: [BAR] }), LLANO)));
});

test('obstaculosVida: cada mesa, con sus sillas, tres círculos en fila a lo largo de la pared, detrás de todo lo demás', () => {
 const o = obstaculosVida({ ...TODO, mesas: [{ p: [100, 50], rumbo: 0 }] });
 assert.equal(o.length, 11 + 3);
 assert.deepEqual(o.slice(0, 11), obstaculosVida(TODO));
 assert.ok(o.slice(11).every(x => x.r === 0.35 && Math.abs(x.p[1] - 50) < 1e-9));
 assert.deepEqual(o.slice(11).map(x => Math.round((x.p[0] - 100) * 10) / 10).sort((a, b) => a - b), [-0.5, 0, 0.5]);
 assert.equal(obstaculosVida(con({ locales: [BAR] })).length, 0, 'un toldo no estorba: queda por encima');
});

const EN = { p: [40, 20] as Punto, rumbo: ESTE };
const GRANDES: [Partial<DatosVida>, number, number, number][] = [[{ motos: [EN] }, 156, 1.2, 3], [{ contenedores: [EN] }, 26, 1.5, 2], [{ buzones: [EN] }, 42, 1.4, 1], [{ kioscos: [EN] }, 34, 2.6, 2], [{ marquesinas: [EN] }, 68, 2.6, 11]];
test('geometriaVida: los muebles grandes cuestan pocos triángulos, van con la paleta, apoyan en el suelo y chocan', () => {
 const cuesta: Terreno = { llano: false, cota: (x, z) => 3 + 0.06 * x - 0.02 * z, base: () => 0 }, suelo = cuesta.cota(40, 20), paleta = [BLANCO, SOMBRA, CALZADA, TINTA, CANTO];
 for (const [d, tope, alto, choques] of GRANDES) {
  const que = Object.keys(d)[0], g = geometriaVida(con(d), cuesta), c = caja(g), col = g.getAttribute('color'), nor = g.getAttribute('normal');
  assert.ok(triangulos(g) <= tope, `${que}: ${triangulos(g)} triángulos`);
  assert.ok(c.min.y <= suelo + 0.02 && c.min.y >= suelo - 0.3 && c.max.y <= suelo + alto, `${que}: de ${c.min.y - suelo} a ${c.max.y - suelo}`);
  for (let i = 0; i < col.count; i++) assert.ok(paleta.some(h => esColor(col, i, h)) && Math.abs(Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i)) - 1) < 1e-4, `${que}: vértice ${i}`);
  assert.equal(obstaculosVida(con(d)).length, choques, que);
  // Lo que choca no sale más de un palmo de lo que se ve.
  for (const o of obstaculosVida(con(d))) assert.ok(o.p[0] - o.r > c.min.x - 0.2 && o.p[0] + o.r < c.max.x + 0.2 && o.p[1] - o.r > c.min.z - 0.2 && o.p[1] + o.r < c.max.z + 0.2, que);
 }
});

test('una moto mira a su rumbo y debajo de una marquesina se puede estar', () => {
 const c = caja(geometriaVida(con({ motos: [EN] }), LLANO));
 assert.ok(c.max.x - c.min.x > 1.8 && c.max.z - c.min.z < 0.8, 'al este: larga en x');
 const o = obstaculosVida(con({ marquesinas: [{ p: [0, 0], rumbo: 0 }] }));
 assert.ok(o.every(x => Math.hypot(x.p[0], x.p[1] - 0.2) > x.r + 0.3), 'hay sitio en medio');
 assert.ok(o.filter(x => x.r === 0.2).every(x => x.p[1] < 0), 'el panel, detrás de quien espera mirando a la calle');
});

test('de lejos, de los muebles solo se ve el bulto de los más grandes', () => {
 const n = (d: Partial<DatosVida>) => triangulos(geometriaVida(con(d), LLANO, false));
 assert.deepEqual([n({ motos: [EN] }), n({ buzones: [EN] })], [0, 0]);
 assert.deepEqual([n({ contenedores: [EN] }), n({ kioscos: [EN] }), n({ marquesinas: [EN] })], [12, 24, 24]);
});

test('un coche aparcado: pocos triángulos, de la paleta, sobre su suelo e inclinado con la cuesta', () => {
 const cuesta: Terreno = { llano: false, cota: (_x, z) => 0.1 * z, base: () => 0 }, paleta = [BLANCO, SOMBRA, CALZADA, TINTA, CANTO];
 for (let k = 0; k < 12; k++) {
  const x = { p: [k * 3.1, 0] as Punto, rumbo: 0, hondo: false }, g = geometriaVida(con({ coches: [x] }), LLANO), c = caja(g), col = g.getAttribute('color');
  assert.ok(triangulos(g) <= 180, `${triangulos(g)}`);
  assert.ok(Math.abs(c.min.y) < 0.03 && c.max.y > 1.4 && c.max.y < 1.85 && c.max.z - c.min.z < 4.4 && c.max.x - c.min.x < 1.9);
  for (let i = 0; i < col.count; i++) assert.ok(paleta.some(h => esColor(col, i, h)));
  assert.ok(Math.abs(caja(geometriaVida(con({ coches: [{ ...x, hondo: true }] }), LLANO)).min.y - c.min.y + 0.14) < 1e-6, 'en la calzada, un bordillo más abajo');
  const p = geometriaVida(con({ coches: [x] }), cuesta).getAttribute('position');
  for (let i = 0; i < p.count; i++) assert.ok(p.getY(i) - 0.1 * p.getZ(i) > -0.03, 'nada bajo el suelo');
  assert.ok(triangulos(geometriaVida(con({ coches: [x] }), LLANO, false)) <= 40);
 }
 assert.equal(obstaculosVida(con({ coches: [{ ...EN, hondo: false }] })).length, 3);
});

test('las caras de un coche miran hacia fuera', () => {
 const g = geometriaVida(con({ coches: [{ p: [0, 0], rumbo: 0, hondo: false }] }), LLANO, false), p = g.getAttribute('position'), n = g.getAttribute('normal');
 for (let i = 0; i < p.count; i++) if (Math.abs(n.getX(i)) > 0.99) assert.ok(Math.sign(n.getX(i)) === Math.sign(p.getX(i)));
 let arriba = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.39 && Math.abs(n.getX(i)) < 0.1) { assert.ok(n.getY(i) > 0); arriba++; }
 assert.ok(arriba > 0);
});
