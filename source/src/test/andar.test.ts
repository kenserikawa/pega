import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { esSuelo, ANDAR, CORRER, IR_SEGUNDOS, pasoIr, velocidadIr } from '../calle/andar.ts';
import { crearMundo } from '../calle/mundo.ts';

test('andar a 4 m/s y correr a 10 m/s', () => { assert.equal(ANDAR, 4); assert.equal(CORRER, 10); });
test('al tocar el suelo se llega en unos 2 s', () => {
 assert.equal(IR_SEGUNDOS, 2);
 assert.equal(velocidadIr(30), 15);
 assert.equal(velocidadIr(300), 150);
});
test('al tocar muy cerca no sale disparado: 4 m/s como mínimo', () => {
 for (const d of [0, 1.5, 8]) assert.equal(velocidadIr(d), 4, String(d));
});

// El viaje al tocar el suelo se para al chocar: a estas velocidades, resbalar por una pared o por el borde del barrio
// arrastraría al visitante decenas de metros hacia un sitio que no tocó.
const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
 limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [{ id: 'e', planta: [[50, 50], [60, 50], [60, 60], [50, 60], [50, 50]], plantas: 3, altura: 9.6 }],
 calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [],
};
const m = crearMundo(ZONA);
const viajar = (desde: Punto, destino: Punto, dt = 0.1) => {
 const v = velocidadIr(Math.hypot(destino[0] - desde[0], destino[1] - desde[1]));
 let p = desde, fotogramas = 0, sigue = true;
 while (sigue && fotogramas < 500) ({ p, sigue } = pasoIr(m, p, destino, v, dt)), fotogramas++;
 return { p, fotogramas, sigue };
};

test('pasoIr: con el camino libre llega al punto tocado en unos 2 s', () => {
 const r = viajar([10, 20], [40, 20]);
 assert.equal(r.sigue, false);
 assert.ok(Math.hypot(r.p[0] - 40, r.p[1] - 20) < 0.05, `${r.p}`);
 assert.ok(r.fotogramas * 0.1 <= 2.1, `${r.fotogramas} fotogramas`);
});
test('pasoIr: contra una pared en diagonal se para, no resbala a lo largo de ella', () => {
 const r = viajar([45, 52], [80, 60]);
 assert.equal(r.sigue, false);
 assert.ok(r.p[0] <= 49.75 && r.p[1] < 54, `${r.p}`);
});
test('pasoIr: en el borde del barrio se para, no resbala por el límite', () => {
 const r = viajar([10, 100], [-100, 130]);
 assert.equal(r.sigue, false);
 assert.ok(r.p[0] >= -25.5 && r.p[1] < 112, `${r.p}`);
});
test('pasoIr: un fotograma sin tiempo (dt = 0) no corta el viaje', () => {
 assert.deepEqual(pasoIr(m, [10, 20], [40, 20], 15, 0), { p: [10, 20], sigue: true });
});

test('esSuelo: acera, calzada y la cara del bordillo valen para andar; una fachada, su pie o un tejado, no', () => {
 assert.equal(esSuelo(1, 0), true);
 assert.equal(esSuelo(1, -0.14), true);
 assert.equal(esSuelo(0, -0.07), true); // la cara vertical del bordillo
 assert.equal(esSuelo(0, 0), false);
 assert.equal(esSuelo(0, 1.6), false);
 assert.equal(esSuelo(1, 9.6), false);
});
