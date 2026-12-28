import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Calle, Pegable, Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { estadoLuces } from '../calle/luces.ts';
import { crearMundo, puntoDeAcera } from '../calle/mundo.ts';
import { seVe } from '../calle/persecucion.ts';
import { crearCarriles, MEDIO_LARGO, Trafico } from '../calle/trafico.ts';
import { zonaReal } from './zonaReal.ts';

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const calle = (x: Partial<Calle>): Calle => ({ id: 'c', nombre: '', eje: [[-300, 0], [300, 0]], ancho: 6, sentido: 'unico', peatonal: false, ...x });
const zona = (calles: Calle[], pegables: Pegable[] = []): Zona => ({
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0], limite: [[-250, -250], [250, -250], [250, 250], [-250, 250], [-250, -250]],
 edificios: [], calles, pegables, cruces: [], fuentes: [], aceras: [], peatonales: [],
});
const poste = (id: string, p: Punto): Pegable => ({ id: `semaforo:osm${id}`, tipo: 'semaforo', p, coches: null, peatones: 0, pulsador: false, cruce: null, posicion: 'aproximada' });
const CEBRA = [poste('1-p1', [100, 4]), poste('1-p2', [100, -4])];
const azar = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const montar = (z: Zona) => { const m = crearMundo(z), c = crearCarriles(z, m); return { m, c, t: new Trafico(m, c, azar(7)) }; };
/** Sin sitio para que aparezcan otros: solo los que se ponen. */
const solo = (f: () => void) => { const antes = AJUSTES.trafico.coches; AJUSTES.trafico.coches = 0; try { f(); } finally { AJUSTES.trafico.coches = antes; } };

test('carriles: ni calles peatonales ni a contramano; en las de doble sentido, por la derecha', () => {
 assert.equal(montar(zona([calle({ peatonal: true })])).c.length, 0);
 assert.deepEqual(montar(zona([calle({})])).c.map(c => c.u), [[1, 0]]);
 const doble = montar(zona([calle({ sentido: 'doble', ancho: 8 })])).c;
 assert.equal(doble.length, 2);
 // Hacia +x, la derecha es +z.
 for (const c of doble) assert.equal(c.a[1], c.u[0] * 2);
});
test('velocidad: 30 km/h en una calle estrecha y 50 en una ancha', () => solo(() => {
 for (const [ancho, kmh] of [[6, 30], [12, 50]]) {
  const { t, c } = montar(zona([calle({ ancho })])), x = t.poner(c[0], 200, 0);
  for (let k = 0; k < 200; k++) t.avanzar(0.05, { p: [0, 50], segundos: 0 });
  assert.ok(Math.abs(x.velocidad * 3.6 - kmh) < 0.1, `${ancho} m: ${x.velocidad * 3.6}`);
 }
}));
test('semáforo: en rojo para antes de la cebra; en verde pasa', () => solo(() => {
 for (const ancho of [6, 12]) {
  const { t, c } = montar(zona([calle({ ancho })], CEBRA)), x = t.poner(c[0], 320);
  for (let k = 0; k < 300; k++) t.avanzar(0.05, { p: [100, 50], segundos: 25 });
  assert.equal(x.velocidad, 0);
  const morro = x.p[0] + MEDIO_LARGO;
  assert.ok(morro < 100 - 1.3 && morro > 100 - 4, String(morro));
  for (let k = 0; k < 200; k++) t.avanzar(0.05, { p: [100, 50], segundos: 5 });
  assert.ok(x.p[0] > 110);
 }
}));
test('no frenan por el jugador: ni sin paso de cebra ni con el suyo en rojo', () => solo(() => {
 for (const [pegables, p] of [[[], [60, 0]], [CEBRA, [100, 0]]] as [Pegable[], Punto][]) {
  const { t, c } = montar(zona([calle({})], pegables)), x = t.poner(c[0], 330);
  let minima = Infinity;
  while (x.p[0] < p[0]) { t.avanzar(0.05, { p, segundos: 5 }); minima = Math.min(minima, x.velocidad); }
  assert.ok(minima > AJUSTES.trafico.estrecha - 0.01, String(minima));
 }
}));
test('tras atropellar frena, espera a que se levante y sigue', () => solo(() => {
 const { t, c } = montar(zona([calle({})])), x = t.poner(c[0], 300);
 t.golpeado(x.id);
 for (let k = 0; k < 200; k++) t.avanzar(0.05, { p: [4, 0], segundos: 5, caido: [4, 0] });
 assert.equal(x.velocidad, 0);
 assert.ok(x.p[0] < 8);
 for (let k = 0; k < 100; k++) t.avanzar(0.05, { p: [4, 5], segundos: 5 });
 assert.ok(x.velocidad > 3);
}));
test('el que te ha tirado arranca despacio si sigues delante, y luego vuelve a lo suyo', () => solo(() => {
 const { t, c } = montar(zona([calle({})])), x = t.poner(c[0], 300);
 t.golpeado(x.id);
 for (let k = 0; k < 40; k++) t.avanzar(0.05, { p: [6, 0], segundos: 5, caido: [6, 0] });
 let maxima = 0;
 for (let k = 0; k < 400 && x.p[0] < 6; k++) { t.avanzar(0.05, { p: [6, 0], segundos: 5 }); maxima = Math.max(maxima, x.velocidad); }
 assert.ok(maxima > 0.5 && maxima * 3.6 < AJUSTES.atropello.empujon, String(maxima * 3.6));
 for (let k = 0; k < 100; k++) t.avanzar(0.05, { p: [6, 9], segundos: 5 });
 assert.ok(x.velocidad > 7);
}));
test('en cola: para detrás del de delante sin tocarlo', () => solo(() => {
 const { t, c } = montar(zona([calle({ ancho: 12 })], CEBRA)), a = t.poner(c[0], 350), b = t.poner(c[0], 320);
 let hueco = Infinity;
 for (let k = 0; k < 400; k++) { t.avanzar(0.05, { p: [100, 50], segundos: 25 }); hueco = Math.min(hueco, a.p[0] - b.p[0] - 2 * MEDIO_LARGO); }
 assert.equal(b.velocidad, 0);
 assert.ok(hueco > 0.5 && hueco < 3, String(hueco));
}));
test('la patrulla parada en medio de la calle corta el paso', () => solo(() => {
 const { t, c } = montar(zona([calle({})])), x = t.poner(c[0], 250);
 for (let k = 0; k < 300; k++) t.avanzar(0.05, { p: [0, 50], segundos: 5, patrulla: { p: [30, 0], rumbo: -Math.PI / 2, velocidad: 0 } });
 assert.equal(x.velocidad, 0);
 assert.ok(x.p[0] < 30 - 2 * MEDIO_LARGO && x.p[0] > 15, String(x.p[0]));
}));

test('quien ha esperado a que te levantes también arranca despacio', () => solo(() => {
 const { t, c } = montar(zona([calle({})])), x = t.poner(c[0], 270);
 for (let k = 0; k < 200; k++) t.avanzar(0.05, { p: [0, 0], segundos: 5, caido: [0, 0] });
 assert.equal(x.velocidad, 0);
 let maxima = 0;
 for (let k = 0; k < 200 && x.p[0] < 0; k++) { t.avanzar(0.05, { p: [0, 0], segundos: 5 }); maxima = Math.max(maxima, x.velocidad); }
 assert.ok(maxima > 0.5 && maxima * 3.6 < AJUSTES.atropello.empujon, String(maxima * 3.6));
}));

const REAL = zonaReal(), MR = crearMundo(REAL), CARRILES = crearCarriles(REAL, MR);
/** Metros que se meten dos coches uno dentro del otro (ejes separadores). */
function solape(a: { p: Punto; rumbo: number }, b: { p: Punto; rumbo: number }): number {
 let menos = Infinity;
 for (const r of [a.rumbo, a.rumbo + Math.PI / 2, b.rumbo, b.rumbo + Math.PI / 2]) {
  const e = [Math.sin(r), Math.cos(r)], medio = (x: { rumbo: number }) => Math.abs(Math.cos(x.rumbo - r)) * MEDIO_LARGO + Math.abs(Math.sin(x.rumbo - r)) * 0.9;
  menos = Math.min(menos, medio(a) + medio(b) - Math.abs((a.p[0] - b.p[0]) * e[0] + (a.p[1] - b.p[1]) * e[1]));
 }
 return menos;
}
test('el barrio: queda casi toda la red con tráfico', () => {
 const metros = CARRILES.reduce((s, c) => s + c.largo, 0);
 assert.ok(metros > 14000, `${Math.round(metros)} m`);
 assert.ok(CARRILES.filter(c => c.barreras.length).length > 40);
});
for (const [nombre, id] of REAL.cruces.slice(0, 13).map(c => [`cruce ${c.id}`, c.id] as const)) test(`el barrio, 3 min en el ${nombre}: pasan coches, sin choques, atascos ni saltarse el verde de los peatones`, () => {
 const p = puntoDeAcera(MR, REAL.cruces.find(c => c.id === id)!.p)!, t = new Trafico(MR, CARRILES, azar(id + 1));
 const CEBRAS = CARRILES.flatMap(c => c.barreras.map(b => [c.a[0] + c.u[0] * b, c.a[1] + c.u[1] * b] as Punto)).filter(q => lejos(q, p) < 200);
 let salta = 0, choques = 0, cerca = 0, parados = new Map<number, number>(), peor = 0, aparece = 0;
 const vistos = new Set<number>(), pasan = new Set<number>(), dentro = new Set<string>();
 for (let k = 0; k < 3600; k++) {
  const segundos = k * 0.05;
  t.avanzar(0.05, { p, segundos });
  const cs = t.coches;
  for (const c of cs) {
   if (!vistos.has(c.id)) { vistos.add(c.id); if (seVe(MR, p, c.p, 145)) aparece++; }
   if (lejos(c.p, p) < 30) pasan.add(c.id);
   const verde = estadoLuces(segundos).coches === 'verde', q = c.velocidad < 0.2 && verde ? (parados.get(c.id) ?? 0) + 0.05 : 0;
   if (estadoLuces(segundos).peatones === 'verde' && c.velocidad > 1 && CEBRAS.some(x => lejos(x, c.p) < 1.5)) salta++;
   parados.set(c.id, q); peor = Math.max(peor, q);
  }
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) if (solape(cs[i], cs[j]) > 0.15) { choques++; dentro.add(`${cs[i].id}-${cs[j].id}`); }
  cerca += cs.length;
 }
 const dato = `pasan ${pasan.size}, a la vez ${(cerca / 3600).toFixed(1)}, se tocan ${dentro.size} parejas (${(choques * 0.05).toFixed(1)} s), parado ${peor.toFixed(0)} s, a la vista ${aparece}, en tu verde ${(salta * 0.05).toFixed(2)} s`;
 if (process.env.DATOS) console.log(nombre, dato);
 assert.equal(aparece, 0, dato);
 assert.equal(salta, 0, dato);
 assert.ok(pasan.size >= 4, dato);
 assert.ok(choques * 0.05 < 2, dato);
 assert.ok(peor < 20, dato);
});
