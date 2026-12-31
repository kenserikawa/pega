// Lo que hay por la calle para el extintor: válvulas, botes y extintores, y sus formas.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { Fijas, type Puesto, sitiosExtintor, sitiosValvula } from '../calle/cosasCalle.ts';
import { formaBote, formaExtintor, formaValvula } from '../calle/extintorForma.ts';
import { alLlegar, DibujoLatas, LatasCalle } from '../calle/latasCalle.ts';
import { crearMundo, libre, puntoDeAcera, recintoEn } from '../calle/mundo.ts';
import { MUROS } from '../calle/soportes.ts';
import { AMARILLO, NEGRO, ROJO } from '../calle/paleta.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { distanciaASegmento } from '../../datos/lib/plano.ts';
import { zonaReal } from './zonaReal.ts';

const { extintor: E, latasCalle: C } = AJUSTES, DT = 1 / 60;
const zona = zonaReal(), m = crearMundo(zona, VALLAS, RECINTOS, MUROS);
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const azar = (x = 7) => () => (x = (x * 16807) % 2147483647) / 2147483647;
const nada = () => false;

test('alLlegar: cabe lo que se le diga; sin decirlo, lo de siempre', () => {
 assert.deepEqual(alLlegar(5, 5), { latas: 5, cae: true });
 assert.deepEqual(alLlegar(4, 5), { latas: 5, cae: false });
 assert.deepEqual(alLlegar(5), { latas: 6, cae: false });
 assert.deepEqual(alLlegar(AJUSTES.latas.caben), { latas: AJUSTES.latas.caben, cae: true });
});

test('botes por la calle: nunca más de los suyos a la vez, y entre dos pasan 8 s o más', () => {
 const x = new LatasCalle(m, azar(), E.botesCalle), YO = puntoDeAcera(m, [66.1, 230.1])!, vistos = new Set<number>(), cuando: number[] = [];
 for (let t = 0; t < 90; t += DT) {
  x.avanzar(DT, YO, false, nada);
  assert.ok(x.latas.length <= E.botesCalle.aLaVez);
  for (const l of x.latas) if (!vistos.has(l.id)) { vistos.add(l.id); cuando.push(t); }
 }
 assert.equal(x.latas.length, E.botesCalle.aLaVez);
 cuando.slice(1).forEach((t, i) => assert.ok(t - cuando[i] >= E.botesCalle.cada - DT, `a los ${t - cuando[i]} s`));
});

test('DibujoLatas: por defecto, la lata; con otra forma, apoyada en el suelo y con su tope', () => {
 const cosas = new THREE.MeshBasicMaterial(), de = new DibujoLatas(cosas), bote = new DibujoLatas(cosas, formaBote(), E.botesCalle);
 assert.equal(de.malla.instanceMatrix.count, C.maximo);
 assert.equal(bote.malla.instanceMatrix.count, E.botesCalle.maximo);
 bote.poner([{ id: 1, p: [3, 4], y: 2, rumbo: 1, cae: false, tumbada: false, suelta: true, v: [0, 0], vy: 0, botes: 0, giro: 0 }]);
 const matriz = new THREE.Matrix4(), g = bote.malla.geometry;
 bote.malla.getMatrixAt(0, matriz);
 g.computeBoundingBox();
 const caja = g.boundingBox!.clone().applyMatrix4(matriz);
 assert.ok(Math.abs(caja.min.y - 2) < 1e-6, `el culo a ${caja.min.y}`);
 assert.ok(Math.abs(caja.max.y - 2 - 0.24 * E.botesCalle.tamano) < 1e-6);
});

const todosLibres = (l: Puesto[]) => l.forEach((x, i) => assert.ok(libre(m, x.p), `el puesto ${i} no está libre`));
const alEje = (p: Punto, eje: Punto[]) => Math.min(...eje.slice(1).map((b, i) => distanciaASegmento(p, eje[i], b)));
const ANCHO_MAXIMO = 4; // el de las calles más anchas en las que hace falta poner uno

test('válvulas: delante de cada vado y en la primera salida de cada recinto, si hay sitio', () => {
 const l = sitiosValvula(m);
 assert.ok(l.length >= 20 && l.length <= 32, `${l.length} puestos`);
 todosLibres(l);
 for (const v of zona.vados!) {
  const q: Punto = [v.p[0] + Math.sin(v.rumbo) * 0.8, v.p[1] + Math.cos(v.rumbo) * 0.8];
  assert.equal(l.some(x => lejos(x.p, q) < 1e-9), libre(m, q));
 }
 for (const r of RECINTOS) assert.equal(l.some(x => lejos(x.p, r.salidas[0]) < 1e-9), libre(m, r.salidas[0]));
});

test('extintores: los que tocan, separados, libres, en su calle estrecha y siempre los mismos', () => {
 const l = sitiosExtintor(m);
 assert.equal(l.length, E.sitios);
 todosLibres(l);
 for (const a of l) {
  assert.equal(recintoEn(m, a.p), null);
  for (const b of l) assert.ok(a === b || lejos(a.p, b.p) >= E.separados, 'dos demasiado juntos');
 }
 l.forEach((x, i) => {
  const [d, ancho] = zona.calles.map(c => [alEje(x.p, c.eje), c.ancho]).reduce((a, b) => (b[0] < a[0] ? b : a));
  assert.ok(ancho <= ANCHO_MAXIMO, `el ${i}, junto a una de ${ancho} m`);
  assert.ok(d <= ancho / 2 + 1.5, `el ${i}, a ${d.toFixed(1)} m del eje`);
 });
 const otra = sitiosExtintor(crearMundo(zonaReal(), VALLAS, RECINTOS, MUROS));
 assert.ok(otra.length === l.length && otra.every((x, i) => x.rumbo === l[i].rumbo && lejos(x.p, l[i].p) === 0), 'no salen los mismos');
});

const DOS: Puesto[] = [{ p: [0, 0], rumbo: 0 }, { p: [50, 0], rumbo: 0 }];

test('Fijas: se coge al pasar a su alcance, y con las manos ocupadas no', () => {
 const x = new Fijas(DOS, 180);
 assert.equal(x.avanzar(DT, [C.alcance + 0.01, 0], true, nada), null);
 assert.equal(x.avanzar(DT, [0, 0], false, nada), null);
 assert.equal(x.avanzar(DT, [50 + C.alcance - 0.01, 0], true, nada), 1);
 assert.deepEqual(x.visibles, [DOS[0]]);
 assert.equal(x.avanzar(DT, [50, 0], true, nada), null, 'una vez');
});

test('Fijas: vuelve a los `vuelve` segundos y solo si no se ve', () => {
 const x = new Fijas(DOS, 180), fuera: Punto = [20, 0];
 x.avanzar(DT, [0, 0], true, nada);
 x.avanzar(179, fuera, true, nada);
 assert.equal(x.visibles.length, 1, 'aún no');
 x.avanzar(2, fuera, true, () => true);
 assert.equal(x.visibles.length, 1, 'mientras se ve, no');
 x.avanzar(DT, fuera, true, p => p !== DOS[0].p);
 assert.equal(x.visibles.length, 2);
 assert.equal(x.avanzar(DT, [0, 0], true, nada), 0);
});

test('Fijas: las cercanas son las visibles a menos de esos metros; sin ninguna, siempre la misma lista', () => {
 const [a, b] = [{ p: [0, 0] as [number, number], rumbo: 0 }, { p: [10, 0] as [number, number], rumbo: 0 }], f = new Fijas([a, b], 180);
 assert.deepEqual(f.cercanas([0, 0], 5), [a]);
 assert.deepEqual(f.cercanas([5, 0], 6), f.visibles);
 assert.deepEqual(f.cercanas([0, 0], 10), [a], 'a 10 m justos, no');
 assert.equal(f.cercanas([50, 0], 5), f.cercanas([90, 0], 5));
 f.avanzar(0.1, [0, 0], true, () => false);
 assert.deepEqual(f.cercanas([0, 0], 5), [], 'cogida');
});

test('Fijas: la que no cabía se queda, y no se vuelve a coger hasta alejarse', () => {
 const x = new Fijas(DOS, 180);
 assert.equal(x.avanzar(DT, [0, 0], true, nada), 0);
 x.devolver(0);
 assert.equal(x.visibles.length, 2);
 assert.equal(x.avanzar(DT, [0, 0], true, nada), null);
 assert.equal(x.avanzar(DT, [C.alcance * 2 - 0.01, 0], true, nada), null);
 assert.equal(x.avanzar(DT, [0, 0], true, nada), null, 'no se ha alejado bastante');
 assert.equal(x.avanzar(DT, [C.alcance * 2 + 0.01, 0], true, nada), null);
 assert.equal(x.avanzar(DT, [0, 0], true, nada), 0);
});

const medidas = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return { caja: g.boundingBox!, alto: g.boundingBox!.max.y - g.boundingBox!.min.y }; };
const colores = (g: THREE.BufferGeometry) => {
 const c = g.getAttribute('color'), r = new Set<string>();
 for (let i = 0; i < c.count; i++) r.add(`#${new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).getHexString()}`);
 return [...r].sort();
};

test('formas: su tamaño, con el culo en el origen, pocos polígonos y sus colores', () => {
 const valvula = formaValvula(), bote = formaBote(), calle = formaExtintor(true), mano = formaExtintor(false);
 for (const [g, alto] of [[valvula, 0.08], [bote, 0.24], [calle, 0.5], [mano, 0.5]] as const) {
  const x = medidas(g);
  assert.ok(Math.abs(x.alto - alto) < 1e-6 && Math.abs(x.caja.min.y) < 1e-6, `alto ${x.alto}`);
  assert.ok(g.getAttribute('position').count / 3 < 400);
 }
 assert.ok(Math.abs(medidas(bote).caja.max.x - 0.045) < 1e-3);
 assert.ok(Math.abs(medidas(mano).caja.max.z - 0.07) < 1e-3);
 assert.ok(medidas(calle).caja.max.z > 0.17 && medidas(calle).caja.max.z < 0.2, 'el aro que pisa');
 for (const g of [valvula, bote]) assert.deepEqual(colores(g), [NEGRO, AMARILLO].sort());
 assert.deepEqual(colores(calle), [NEGRO, AMARILLO, ROJO].sort(), 'rojo, con el aro amarillo');
 assert.deepEqual(colores(mano), [NEGRO, ROJO].sort());
});
