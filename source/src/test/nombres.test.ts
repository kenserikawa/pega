// El nombre de los demás jugadores: cómo llega, encima de quién sale y a qué altura.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Ajenos, type Mirada } from '../calle/ajenos.ts';
import { Muneco } from '../calle/muneco.ts';
import { presencia, tamano } from '../calle/nombres.ts';
import { Directo } from '../calle/red/directo.ts';
import type { Visto } from '../calle/red/reproductor.ts';
import { leerDelServidor } from '../comun/protocolo.ts';
import { escribirRuta } from '../comun/recorrido.ts';

const visto = (quien: number, mas: Partial<Visto> = {}): Visto => ({ quien, t: 0, x: 5, y: 2, z: 0, rumbo: 0, gesto: 'pie', velocidad: 0, apodo: 'ana', ...mas });
const material = new THREE.MeshToonMaterial();
const jugador = (() => { const g = Muneco.crear(material); let r = g.next(); while (!r.done) r = g.next(); return r.value; })();
const todo: Mirada = { ve: () => true, opaco: () => 1, olvidar: () => {} };
const tramo = escribirRuta([{ t: 0, x: 5, y: 0, z: 0, rumbo: 0, gesto: 'pie' }]);

test('el nombre llega con el recorrido; si no tiene la forma de un apodo, se ve al muñeco sin él', () => {
 const lee = (apodo: unknown) => { const m = leerDelServidor(JSON.stringify({ t: 'ruta', quien: 1, tramo, apodo })); assert.ok(m?.t === 'ruta'); return m; };
 assert.equal(lee('ana_1').apodo, 'ana_1');
 for (const malo of [undefined, null, 7, '', 'a', 'x'.repeat(17), 'a b c', '<b>hola']) assert.ok(!('apodo' in lee(malo)), String(malo));
 let ms = 0;
 const d = new Directo(() => {}, () => ms);
 d.recibir(lee('ana'));
 d.recibir({ ...lee(undefined), quien: 2 });
 ms = 3000;
 assert.deepEqual(d.en().map(v => v.apodo), ['ana', undefined]);
 d.recibir(null);
 assert.deepEqual(d.en(), []);
});

test('sale solo el de quien se ve y se sabe', () => {
 const a = new Ajenos(jugador, material), pon = (v: Visto, m = todo) => { a.poner([v], [0, 0], 0.016, m); return a.nombres; };
 assert.deepEqual(pon(visto(1)).map(n => [n.quien, n.apodo, n.opaco]), [[1, 'ana', 1]]);
 assert.deepEqual(pon(visto(1), { ...todo, ve: () => false }), []);
 assert.deepEqual(pon(visto(1), { ...todo, opaco: () => 0 }), []);
 assert.equal(pon(visto(1), { ...todo, opaco: () => 0.4 })[0].opaco, 0.4);
 assert.deepEqual(pon(visto(1, { apodo: undefined })), []);
 assert.equal(pon(visto(1)).length, 1);
 a.esconder();
 assert.deepEqual(a.nombres, []);
 a.dispose();
});

test('va justo encima de la cabeza: más alto con un cono, más bajo agachado o en el suelo, y sin botar al andar', () => {
 const a = new Ajenos(jugador, material);
 const alto = (mas: Partial<Visto>) => { for (let k = 0; k < 120; k++) a.poner([visto(1, mas)], [0, 0], 0.033, todo); return a.nombres[0].p[1] - 2; };
 const pie = alto({});
 assert.ok(pie > 1.75 && pie < 1.95, `${pie}`);
 assert.ok(alto({ aspecto: '400' }) > pie + 0.25, 'el cono');
 assert.ok(Math.abs(alto({}) - pie) < 0.02, 'al quitárselo, como antes');
 assert.ok(alto({ gesto: 'agachado' }) < pie - 0.15);
 assert.ok(alto({ gesto: 'suelo' }) < 1);
 alto({ velocidad: 2 });
 const andando = Array.from({ length: 60 }, () => { a.poner([visto(1, { velocidad: 2 })], [0, 0], 0.033, todo); return a.nombres[0].p[1]; });
 assert.ok(Math.max(...andando) - Math.min(...andando) < 0.03, 'no bota');
 a.dispose();
});

test('de lejos mengua un poco y se desvanece', () => {
 assert.deepEqual([2, 8, 100].map(tamano), [1, 1, 0.8]);
 assert.deepEqual([5, 35, 40, 45, 100].map(presencia), [1, 1, 0.5, 0, 0]);
});
