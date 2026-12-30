// Jugar en alto: andar por los tejados sin que cambie nada a pie de calle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Edificio, Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { alturaPiso, alturaSuelo, crearMundo, libre, moverCuerpo, type Mundo, ponerParedes, sobreCalzada } from '../calle/mundo.ts';
import { MUROS } from '../calle/soportes.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { zonaReal } from './zonaReal.ts';

const BASE = 5; // el terreno, plano pero no a cero: los tejados se cuentan desde él
const caja4 = (id: string, x0: number, z0: number, x1: number, z1: number, altura: number): Edificio =>
 ({ id, planta: [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], plantas: 4, altura });
// Dos pegados, de 12 y 12,2 m; otro de 20 m pegado al segundo, y uno más de 20 m suelto.
const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
 limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [caja4('a', 50, 50, 60, 60, 12), caja4('b', 60, 50, 70, 60, 12.2), caja4('c', 70, 50, 80, 60, 20), caja4('suelto', 100, 50, 110, 60, 20)],
 calles: [], pegables: [], cruces: [], fuentes: [], peatonales: [],
 aceras: [[[[-90, 4], [290, 4], [290, 290], [-90, 290]]]],
 relieve: { x0: -100, z0: -100, paso: 100, columnas: 5, cotas: Array.from({ length: 25 }, () => BASE * 100) },
};
const m = crearMundo(ZONA), A: Punto = [55, 55], ARRIBA = BASE + 12;
const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} y ${b}`);

test('alturaPiso: en la calle es el suelo, a cualquier altura', () => {
 for (const p of [[30, 55], [90, 55], [30, 2]] as Punto[]) for (const y of [-5, 0, BASE, 12, 100]) assert.equal(alturaPiso(m, p, y), alturaSuelo(m, p));
});
test('alturaPiso: sobre un edificio, su tejado si los pies llegan a él', () => {
 cerca(alturaPiso(m, A, ARRIBA), ARRIBA);
 cerca(alturaPiso(m, A, 100), ARRIBA);
 cerca(alturaPiso(m, A, ARRIBA - 0.25), ARRIBA);
 assert.equal(alturaPiso(m, A, ARRIBA - 0.35), alturaSuelo(m, A));
 assert.equal(alturaPiso(m, A, 0), alturaSuelo(m, A));
});
test('alturaPiso: con dos edificios en el mismo sitio, el tejado más alto al que llegan los pies', () => {
 const dos = crearMundo({ ...ZONA, edificios: [caja4('alto', 50, 50, 60, 60, 20), caja4('bajo', 50, 50, 60, 60, 12), caja4('medio', 50, 50, 60, 60, 15)] });
 cerca(alturaPiso(dos, A, BASE + 12), BASE + 12);
 cerca(alturaPiso(dos, A, BASE + 16), BASE + 15);
 cerca(alturaPiso(dos, A, BASE + 20), BASE + 20);
});
test('libre: un edificio solo estorba por debajo de su tejado', () => {
 assert.equal(libre(m, A, true), false);
 assert.equal(libre(m, A, true, BASE), false);
 assert.equal(libre(m, A, true, ARRIBA), true);
 assert.equal(libre(m, [50.1, 55], true, ARRIBA), true); // junto al borde
 assert.equal(libre(m, [75, 55], true, ARRIBA), false);
 assert.equal(libre(m, [69.8, 55], true, ARRIBA), false); // pegado a la pared del de 20 m
});
test('libre: una pared suelta estorba hasta su altura justa, sin escalón', () => {
 const w = crearMundo({ ...ZONA, edificios: [] });
 ponerParedes(w, [{ a: [50, 50], b: [60, 50], alto: 8 }]);
 assert.equal(libre(w, [55, 50.2]), false);
 assert.equal(libre(w, [55, 50.2], true, 7.9), false);
 assert.equal(libre(w, [55, 50.2], true, 8), true);
});
test('moverCuerpo: cruza la junta entre dos tejados casi iguales y no entra en el más alto', () => {
 const p = moverCuerpo(m, A, [30, 0], ARRIBA);
 assert.ok(Math.abs(p[0] - 69.6) < 0.01 && p[1] === 55, `${p}`);
});
test('moverCuerpo: por la junta se pasa andando a pasos cortos, y de vuelta', () => {
 let p = A;
 for (let k = 0; k < 160; k++) p = moverCuerpo(m, p, [0.05, 0], alturaPiso(m, p, ARRIBA));
 assert.ok(Math.abs(p[0] - 63) < 1e-6, `${p}`);
 for (let k = 0; k < 160; k++) p = moverCuerpo(m, p, [-0.05, 0], alturaPiso(m, p, ARRIBA + 0.2));
 assert.ok(Math.abs(p[0] - 55) < 1e-6, `${p}`);
});
test('moverCuerpo: el edificio más bajo que los pies no empuja; el más alto, sí', () => {
 assert.deepEqual(moverCuerpo(m, [50.2, 55], [0, 0], ARRIBA), [50.2, 55]);
 const p = moverCuerpo(m, [69.8, 55], [0, 0], ARRIBA);
 assert.ok(Math.abs(p[0] - 69.6) < 0.01, `${p}`);
});
test('Bajo tierra, la altura no cambia nada', () => {
 const metro: Mundo = { ...m, techo: () => 100 };
 assert.equal(alturaPiso(metro, A, ARRIBA), alturaSuelo(metro, A));
 assert.equal(libre(metro, A, true, ARRIBA), false);
 assert.deepEqual(moverCuerpo(metro, [45, 55], [10, 0], ARRIBA), moverCuerpo(metro, [45, 55], [10, 0]));
});

/** Azar con semilla (mulberry32). */
function azar(semilla: number) {
 return () => {
  let t = (semilla = (semilla + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 };
}
const REAL = zonaReal();
// Con el barrio a secas y como lo monta el juego, con rejas, recintos y bases de monumentos.
for (const [nombre, mr] of [['el barrio', crearMundo(REAL)], ['el barrio con rejas y monumentos', crearMundo(REAL, VALLAS, RECINTOS, MUROS)]] as const)
 test(`A pie de calle nada cambia: ${nombre}`, () => {
  const n = azar(20261230), xs = REAL.limite.map(p => p[0]), zs = REAL.limite.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const enPlanta = (p: Punto) => alturaPiso(mr, p, Infinity) !== alturaSuelo(mr, p);
  let puntos = 0, calzada = 0, vetados = 0;
  while (puntos < 5000) {
   const p: Punto = [x0 + n() * (x1 - x0), z0 + n() * (z1 - z0)];
   if (enPlanta(p)) continue; // acera y calzada: lo que no es edificio, incluido lo pegado a las paredes
   puntos++;
   if (sobreCalzada(mr, p)) calzada++;
   const y = alturaSuelo(mr, p), sin = libre(mr, p), a = n() * 2 * Math.PI, d: Punto = [Math.cos(a) * 2, Math.sin(a) * 2];
   if (!sin) vetados++;
   assert.equal(libre(mr, p, true, y), sin, `${p}`);
   assert.equal(alturaPiso(mr, p, y), y, `${p}`);
   assert.deepEqual(moverCuerpo(mr, p, d, y), moverCuerpo(mr, p, d), `${p}`);
  }
  assert.ok(calzada > 500 && calzada < 4500 && vetados > 100, `${calzada} en calzada, ${vetados} vetados`);
 });

test('Los tejados de la zona real están a más de un escalón del suelo', () => {
 const t = crearMundo(REAL).terreno;
 for (const e of REAL.edificios) for (const [x, z] of e.planta) assert.ok(t.base(e) + e.altura > t.cota(x, z) + AJUSTES.vertical.apoyo, e.id);
});
