// La policía de los demás en la escena: a quién se dibuja, qué hace cada figura y que no se hagan de más.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Mirada } from '../calle/ajenos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { Coche } from '../calle/coche.ts';
import { Muneco } from '../calle/muneco.ts';
import { comoAgente, elegirPolicia, PoliciaAjena } from '../calle/policiaAjena.ts';
import type { PistaVista, PoliciaVista, Visto } from '../calle/red/reproductor.ts';
import type { Hace, Ocupa } from '../comun/policia.ts';

const pista = <N extends string>(id: number, x: number, gesto: N, mas = {}): PistaVista<N> => ({ id, x, y: 0, z: 0, rumbo: 0, gesto, velocidad: 0, ...mas });
const coche = (x: number, gesto: Ocupa = 'sin') => ({ ...pista(0, x, gesto), clase: 'coche' as const });
const moto = (id: number, x: number, gesto: Ocupa = 'con') => ({ ...pista(id, x, gesto), clase: 'moto' as const });
const huye = (quien: number, polis: PistaVista<Hace>[], vehiculos: PoliciaVista['vehiculos'] = [], secreta = false): Visto =>
 ({ quien, t: 0, x: 0, y: 0, z: 0, rumbo: 0, gesto: 'pie', velocidad: 0, policia: { fase: 'persecucion', secreta, polis, vehiculos } });
const jugador = (() => { const g = Muneco.crear(new THREE.MeshToonMaterial()); let r = g.next(); while (!r.done) r = g.next(); return r.value; })();
const todo: Mirada = { ve: () => true, opaco: () => 1, olvidar: () => {} };
const DT = 0.05, camara = new THREE.PerspectiveCamera();
const nueva = () => new PoliciaAjena(jugador, () => 0, () => new Coche());
const seVen = (a: PoliciaAjena) => a.grupo.children.filter(x => x.visible).map(x => x.name).sort();
const pasar = (a: PoliciaAjena, n: number, vistos: Visto[], mareado = (_: number) => false) => { for (let i = 0; i < n; i++) a.poner(vistos, [0, 0], DT, i * 50, todo, mareado, camara); };

test('como mucho 6 policías y los vehículos de 3 perseguidos, los más cercanos y a 150 m o menos', () => {
 const muchos = [5, 4, 3, 2, 1].map(k => huye(k, [pista(k * 10, k * 10, 'corre'), pista(k * 10 + 1, k * 10 + 1, 'corre')], [moto(0, k * 10), moto(1, k * 10 + 3)]));
 const { polis, vehiculos } = elegirPolicia(muchos, [0, 0]);
 assert.deepEqual(polis.map(p => p.id), [10, 11, 20, 21, 30, 31]);
 assert.deepEqual(vehiculos.map(v => v.quien), [1, 2, 3]);
 const lejos = elegirPolicia([huye(1, [pista(1, 151, 'corre'), pista(2, 149, 'corre')], [coche(151)])], [0, 0]);
 assert.deepEqual([lejos.polis.map(p => p.id), lejos.vehiculos], [[2], []]);
});

test('el policía hace lo que dice su recorrido', () => {
 const seguir = (v: PistaVista<Hace>, s: number, mareado = false) => { let a = comoAgente(v, 0, null, mareado); for (let t = 0; t < s - 1e-9; t += 0.02) a = comoAgente(v, 0.02, a, mareado); return a; };
 const corre = seguir(pista(1, 3, 'corre', { rumbo: Math.PI / 2, velocidad: 7, y: 2, z: 4 }), 0.1);
 assert.ok(Math.abs(corre.v[0] - 7) < 1e-9 && Math.abs(corre.v[1]) < 1e-9);
 assert.deepEqual([corre.p, corre.y, corre.porra, corre.aturdido, corre.tirado, corre.moto], [[3, 4], 2, 0, undefined, undefined, undefined]);
 assert.ok(seguir(pista(1, 0, 'porra'), 0.22).porra > 0.99);
 let mayor = 0, menor = 1, a = comoAgente(pista(1, 0, 'golpea'), 0, null, false);
 for (let t = 0; t < 1.5; t += 0.02) { a = comoAgente(pista(1, 0, 'golpea'), 0.02, a, false); mayor = Math.max(mayor, a.golpe); if (mayor === 1) menor = Math.min(menor, a.golpe); }
 assert.deepEqual([mayor, menor < 0.1], [1, true]);
 assert.ok(seguir(pista(1, 0, 'aturdido'), 0.1).aturdido);
 const m = seguir(pista(1, 0, 'corre', { velocidad: 7 }), 0.1, true);
 assert.ok(m.aturdido && Math.hypot(...m.v) === 7);
 assert.ok(seguir(pista(1, 0, 'tirado'), 0.1).tirado);
 const l = seguir(pista(1, 0, 'levanta'), AJUSTES.topar.levanta / 2);
 assert.ok(l.tirado && Math.abs(l.levanta! - 0.5) < 0.05);
 assert.ok(Math.abs(seguir(pista(1, 0, 'trepa'), 0.8).trepa! - 0.5) < 0.05);
 assert.equal(seguir(pista(1, 0, 'moto'), 0.1).moto?.montada, true);
});

test('se hacen de uno en uno, se desvanecen al irse y se vuelven a usar', () => {
 const a = nueva(), vistos = [huye(1, [pista(7, 5, 'corre'), pista(8, 6, 'corre')], [coche(9)])];
 pasar(a, 1, vistos);
 assert.equal(seVen(a).length, 1);
 pasar(a, 2, vistos);
 assert.deepEqual(seVen(a), ['patrulla', 'policia', 'policia']);
 pasar(a, 2, []);
 assert.deepEqual(seVen(a), ['policia', 'policia']);
 pasar(a, 6, []);
 assert.deepEqual(seVen(a), []);
 const hechos = a.grupo.children.length;
 pasar(a, 3, [huye(2, [pista(17, 5, 'corre'), pista(18, 6, 'corre')], [coche(9)])]);
 assert.deepEqual([seVen(a).length, a.grupo.children.length], [3, hechos]);
});

test('si vuelve antes de desvanecerse del todo, es el mismo y se le ve entero', () => {
 const a = nueva(), vistos = [huye(1, [pista(7, 5, 'corre')])];
 pasar(a, 2, vistos);
 pasar(a, 2, []);
 pasar(a, 10, vistos);
 assert.deepEqual([seVen(a), a.grupo.children.length, a.munecos.length], [['policia'], 1, 1]);
});

test('en moto va encima de la suya; el secreta, de paisano', () => {
 const a = nueva();
 pasar(a, 5, [huye(1, [pista(7, 5, 'moto'), pista(8, 8, 'moto')], [moto(0, 5), moto(1, 8)]), huye(2, [pista(9, 20, 'corre')], [], true)]);
 assert.deepEqual(seVen(a), ['moto', 'moto', 'peaton', 'policia', 'policia']);
 a.esconder();
 assert.deepEqual(seVen(a), []);
});

test('quien queda fuera de la vista no se dibuja, y se olvida al irse', () => {
 const a = nueva(), olvidados: number[] = [];
 a.poner([huye(1, [pista(7, 5, 'corre')])], [0, 0], DT, 0, { ...todo, ve: () => false }, () => false, camara);
 assert.deepEqual(seVen(a), []);
 for (let i = 0; i < 10; i++) a.poner([], [0, 0], DT, 0, { ...todo, olvidar: q => olvidados.push(q) }, () => false, camara);
 assert.deepEqual(olvidados, [2 ** 32 + 7]);
});

test('al soltarla, sus coches y motos liberan sus formas', () => {
 const a = nueva();
 let soltadas = 0;
 pasar(a, 4, [huye(1, [], [coche(5)]), huye(2, [], [moto(0, 6), moto(1, 9)])]);
 a.grupo.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.addEventListener('dispose', () => soltadas++); });
 a.dispose();
 assert.ok(soltadas >= 6, `${soltadas}`);
});
