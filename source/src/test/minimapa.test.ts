import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Calle, Punto } from '../../datos/lib/tipos.ts';
import { ALCANCE, alBorde, aMediasEnMinimapa, calleEn, centrar, encajarVista, chapasCerca, enElMapa, letreros, textoAMedias } from '../calle/minimapa.ts';

const calle = (nombre: string, eje: Punto[]): Calle => ({ id: nombre, nombre, eje, ancho: 6, sentido: 'doble', peatonal: false });
const CALLES = [calle('Pez', [[-100, 0], [100, 0]]), calle('Luna', [[0, -100], [0, 100]]), calle('', [[50, -100], [50, 100]])];
const casi = (a: Punto, b: Punto) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9, `${a} no es ${b}`);

test('minimapa: dice la calle más cercana que tenga nombre, y ninguna si están lejos', () => {
 assert.equal(calleEn(CALLES, [-40, 3]), 'Pez');
 assert.equal(calleEn(CALLES, [2, 60]), 'Luna');
 assert.equal(calleEn(CALLES, [50, 20]), 'Pez');
 assert.equal(calleEn(CALLES, [90, 90]), null);
});
test('minimapa: en un cruce el nombre no cambia por poco', () => {
 assert.equal(calleEn(CALLES, [2, 4], 'Pez'), 'Pez');
 assert.equal(calleEn(CALLES, [2, 4]), 'Luna');
 assert.equal(calleEn(CALLES, [1, 9], 'Pez'), 'Luna');
 assert.equal(calleEn(CALLES, [90, 90], 'Pez'), null);
});
test('minimapa: lo que se tiene delante queda arriba, y la derecha a la derecha', () => {
 const norte = Math.PI, este = Math.PI / 2, p: Punto = [10, 20];
 casi(enElMapa(p, norte, [10, 15]), [0, -5]);  // mirando al norte, el norte arriba
 casi(enElMapa(p, norte, [15, 20]), [5, 0]);   // y el este a la derecha
 casi(enElMapa(p, este, [15, 20]), [0, -5]);
 casi(enElMapa(p, este, [10, 25]), [5, 0]);    // mirando al este, el sur a la derecha
});
test('minimapa: lo de fuera se queda en el borde, en su dirección', () => {
 casi(alBorde([30, 40], 10), [6, 8]);
 casi(alBorde([3, 4], 10), [3, 4]);
});
test('mapa ampliado: los nombres no se pisan, no salen boca abajo y los que no caben no salen', () => {
 const mide = (t: string) => t.length * 6, l = letreros([...CALLES, calle('Un nombre larguísimo', [[0, 50], [5, 50]]), calle('Calle del Pez', [[100, 200], [-100, 200]])], 1, mide);
 assert.deepEqual(l.map(x => x.nombre).sort(), ['C. del Pez', 'Pez']); // Luna cruza con Pez justo en su mitad
 for (const x of l) assert.ok(Math.abs(x.giro) <= Math.PI / 2 + 1e-9);
});
test('mapa ampliado: no se arrastra fuera del barrio y, si cabe entero, se queda centrado', () => {
 assert.equal(centrar(-500, -100, 100, 50), -75);
 assert.equal(centrar(10, -100, 100, 50), 10);
 assert.equal(centrar(80, -100, 100, 400), 0);
});
test('mapa ampliado: se puede arrastrar más allá del barrio y, si cabe entero, sale centrado hasta que se arrastra', () => {
 assert.equal(encajarVista(-500, -100, 100, 50, true), -95);
 assert.equal(encajarVista(98, -100, 100, 50, false), 95);
 assert.equal(encajarVista(80, -100, 100, 400, false), 0);
 assert.equal(encajarVista(50, -100, 100, 400, true), 50);
 assert.equal(encajarVista(500, -100, 100, 400, true), 60);
});
test('minimapa: las comisarías y los hospitales salen si caen dentro, no en el borde', () => {
 const l = [{ p: [ALCANCE - 1, 0] as Punto, tipo: 'comisaria' as const }, { p: [0, ALCANCE + 1] as Punto, tipo: 'hospital' as const }];
 assert.deepEqual(chapasCerca([0, 0], l).map(x => x.tipo), ['comisaria']);
});

test('minimapa: de las piezas a medias, las de alrededor; si no hay ninguna, la más cercana, en el borde', () => {
 const a = (x: number, z = 0) => ({ p: [x, z] as Punto, valor: 0.5, queda: 300 }), se = (l: ReturnType<typeof a>[]) => aMediasEnMinimapa([0, 0], l).map(m => [m.p[0], m.borde]);
 assert.deepEqual(se([a(20), a(-60), a(300)]), [[20, false], [-60, false]]);
 assert.deepEqual(se([a(500), a(300)]), [[300, true]]);
 assert.deepEqual(se([]), []);
});
test('mapa ampliado: cada pieza a medias dice cuánto lleva y cuánto le queda', () => {
 assert.equal(textoAMedias({ valor: 0.62, queda: 460 }), '62 % · 7:40');
 assert.equal(textoAMedias({ valor: 0.62, queda: 5 }), '62 % · 0:05');
 assert.equal(textoAMedias({ valor: 0.699, queda: 59.6 }), '69 % · 1:00');
});
test('minimapa: de los demás jugadores, solo los que caen dentro', () => {
 const l = [{ p: [10, ALCANCE] as Punto, cuerpo: 1 }, { p: [30, -40] as Punto, cuerpo: 2 }];
 assert.deepEqual(chapasCerca([0, 0], l), [l[1]]);
});
