import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { ADORNOS, adornoDe, type Casa, casaDe, METROS_POR_PORTAL, parcela, repartirPortales, vanosDe } from '../calle/casas.ts';

const suma = (l: number[]) => l.reduce((a, b) => a + b, 0);
const fachada = (largo: number, casa: Casa, portales: number, semilla = 7) =>
 ({ a: [3, 4] as Punto, b: [3 + largo * 0.6, 4 + largo * 0.8] as Punto, semilla, casa, portales });

test('parcela: el id del edificio sin su parte', () => {
 assert.equal(parcela('catastro:0049801VK4704G_part10'), 'catastro:0049801VK4704G');
 assert.equal(parcela('catastro:0049801VK4704G'), 'catastro:0049801VK4704G');
 assert.equal(parcela('osm:12_partido'), 'osm:12_partido');
});

test('casaDe: misma parcela, misma casa, con un ancho de vano de los tres que hay', () => {
 assert.deepEqual(casaDe('catastro:A'), casaDe('catastro:A'));
 for (let i = 0; i < 200; i++) assert.ok([2.8, 3.2, 3.7].includes(casaDe('p' + i).vano));
});

test('casaDe: siete de cada diez casas tienen comercio, salen los cuatro tipos de hueco y una de cada cuatro lleva arco', () => {
 const casas = Array.from({ length: 2000 }, (_, i) => casaDe('p' + i));
 const parte = (f: (c: Casa) => boolean) => casas.filter(f).length / casas.length;
 const comerciales = parte(c => c.comercial), arcos = parte(c => c.arco);
 assert.ok(comerciales > 0.65 && comerciales < 0.75, `${comerciales} comerciales`);
 assert.ok(arcos > 0.2 && arcos < 0.3, `${arcos} con arco`);
 for (const h of ['balcon', 'corrido', 'ventana', 'mixto'] as const) assert.ok(parte(c => c.hueco === h) > 0.08, `faltan casas de ${h}`);
 for (const a of ['ventanal', 'franja'] as const) assert.ok(parte(c => c.alta === a) > 0.4, `faltan casas de ${a}`);
 for (const n of [1, 2] as const) assert.ok(parte(c => c.cornisa === n) > 0.3, `faltan cornisas de ${n}`);
 assert.ok(new Set(casas.map(c => c.semilla)).size > 1990, 'semillas repetidas');
});

test('repartirPortales: un portal por casa y otro cada 35 m, para las fachadas más largas', () => {
 assert.equal(METROS_POR_PORTAL, 35);
 assert.deepEqual(repartirPortales([33]), [1]);
 assert.deepEqual(repartirPortales([10, 20]), [0, 1]);
 assert.deepEqual(repartirPortales([40, 40]), [1, 1]);
 assert.deepEqual(repartirPortales([300]), [9]);
 assert.deepEqual(repartirPortales([]), []);
 assert.deepEqual(repartirPortales([3]), [1], 'la casa más pequeña también tiene portal');
 for (const largos of [[5, 5, 5], [12, 80, 3, 41], [2.5, 2.5], [100, 1, 1, 1, 100]]) {
  const r = repartirPortales(largos);
  assert.equal(r.length, largos.length);
  assert.equal(suma(r), Math.max(1, Math.round(suma(largos) / 35)), `${largos}`);
 }
});

test('vanosDe: los vanos llenan la fachada y llevan los portales que le tocan', () => {
 for (const [largo, portales] of [[9.6, 1], [33, 1], [2.6, 1], [80, 3], [80, 0], [6, 5]] as const) {
  const casa = { ...casaDe('x'), vano: 3.2, comercial: true }, v = vanosDe(fachada(largo, casa, portales));
  assert.equal(v.length, Math.max(1, Math.round(largo / 3.2)));
  for (const [i, x] of v.entries()) {
   assert.ok(Math.abs(x.ancho * v.length - largo) < 1e-9, 'el ancho de los vanos');
   assert.ok(Math.abs(x.centro - x.ancho * (i + 0.5)) < 1e-9, 'vanos seguidos, de a a b');
   assert.ok(x.centro > 0 && x.centro < largo);
  }
  assert.equal(v.filter(x => x.bajo === 'portal').length, Math.min(portales, v.length), `${largo} m con ${portales} portales`);
 }
});

test('vanosDe: el ancho del vano es el de la casa', () => {
 assert.equal(vanosDe(fachada(28, { ...casaDe('x'), vano: 2.8 }, 1)).length, 10);
 assert.equal(vanosDe(fachada(28, { ...casaDe('x'), vano: 3.7 }, 1)).length, 8);
});

test('vanosDe: los bajos de una casa con comercio son escaparates y persianas; los de una de viviendas, ventanas con reja', () => {
 let escaparates = 0, persianas = 0;
 for (let s = 0; s < 200; s++) {
  const con = vanosDe(fachada(40, { ...casaDe('x'), vano: 3.2, comercial: true }, 1, s));
  const sin = vanosDe(fachada(40, { ...casaDe('x'), vano: 3.2, comercial: false }, 1, s));
  for (const x of con) { assert.notEqual(x.bajo, 'reja'); if (x.bajo === 'escaparate') escaparates++; if (x.bajo === 'persiana') persianas++; }
  for (const x of sin) assert.ok(x.bajo === 'portal' || x.bajo === 'reja', x.bajo);
 }
 const parte = persianas / (escaparates + persianas);
 assert.ok(parte > 0.2 && parte < 0.3, `${parte} de persianas echadas`);
});

test('vanosDe: misma fachada, mismos vanos; y con un solo portal no siempre cae en el mismo vano', () => {
 const casa = { ...casaDe('x'), vano: 3.2 };
 assert.deepEqual(vanosDe(fachada(40, casa, 1, 5)), vanosDe(fachada(40, casa, 1, 5)));
 const sitios = new Set<number>();
 for (let s = 0; s < 50; s++) sitios.add(vanosDe(fachada(40, casa, 1, s)).findIndex(x => x.bajo === 'portal'));
 assert.ok(sitios.size > 1 && sitios.size <= 3, `${[...sitios]}`);
});

test('adornoDe: en unos pocos huecos hay toldo, ropa tendida, un aparato de aire o macetas', () => {
 const N = 10000, cuenta: Record<string, number> = { toldo: 0, ropa: 0, aire: 0, macetas: 0, nada: 0 };
 for (let i = 0; i < N; i++) cuenta[adornoDe((i + 0.5) / N, 'balcon', false) ?? 'nada']++;
 for (const k of ['toldo', 'ropa', 'aire', 'macetas'] as const) {
  assert.ok(ADORNOS[k] > 0.005 && ADORNOS[k] <= 0.05, `${k}: ${ADORNOS[k]}`);
  assert.ok(Math.abs(cuenta[k] / N - ADORNOS[k]) < 0.002, `${k}: ${cuenta[k]} de ${N}`);
 }
 assert.ok(cuenta.nada / N > 0.9, 'la mayoría de los huecos no lleva nada');
});

test('adornoDe: ni ropa en el último vano, ni macetas sin barandilla, ni nada en las partes altas', () => {
 const vistos = new Set<string>();
 for (let i = 0; i < 2000; i++) {
  const r = (i + 0.5) / 2000;
  assert.notEqual(adornoDe(r, 'balcon', true), 'ropa');
  assert.notEqual(adornoDe(r, 'ventana', false), 'macetas');
  assert.equal(adornoDe(r, 'franja', false), null);
  assert.equal(adornoDe(r, 'ventanal', false), null);
  for (const h of ['corrido', 'mixto', 'ventana'] as const) vistos.add(`${h}:${adornoDe(r, h, false)}`);
 }
 for (const k of ['corrido:macetas', 'mixto:macetas', 'corrido:ropa', 'ventana:toldo', 'ventana:ropa', 'ventana:aire']) assert.ok(vistos.has(k), k);
});
