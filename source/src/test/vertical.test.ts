// Jugar en alto: andar por los tejados sin que cambie nada a pie de calle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Edificio, Punto, Zona } from '../../datos/lib/tipos.ts';
import type { Recinto } from '../../datos/lib/recintos.ts';
import { BORDILLO } from '../../datos/lib/plano.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { CORRER, crearJugador, type Jugador, type Orden, pasoJugador, QUIETO } from '../calle/fisica.ts';
import { alturaPiso, alturaSuelo, crearMundo, libre, moverCuerpo, type Mundo, pegadoAPoste, ponerObstaculos, ponerParedes, RADIO_POSTE, recintoEn, sobreCalzada, vistaLibre, vistaLibreAlta } from '../calle/mundo.ts';
import { Patrulla, type Ruta, ve } from '../calle/patrulla.ts';
import { Persecucion, seVe } from '../calle/persecucion.ts';
import { bordeCerca, conSalida, mortal } from '../calle/vertical.ts';
import { MUROS } from '../calle/soportes.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { caja4 as planta, edificio, farola, ZONA_PRUEBA } from './zonaPrueba.ts';
import { zonaReal } from './zonaReal.ts';

const BASE = 5; // el terreno, plano pero no a cero: los tejados se cuentan desde él
const caja4 = (id: string, x0: number, z0: number, x1: number, z1: number, altura: number): Edificio =>
 ({ id, planta: [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], plantas: 4, altura });
// Dos pegados, de 12 y 12,2 m; otro de 20 m pegado al segundo, y uno más de 20 m suelto.
const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
 limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [caja4('a', 50, 50, 60, 60, 12), caja4('b', 60, 50, 70, 60, 12.2), caja4('c', 70, 50, 80, 60, 20), caja4('suelto', 100, 50, 110, 60, 20)],
 calles: [40, 150].map((z, k) => ({ id: `c${k}`, nombre: 'Prueba', eje: [[-50, z], [250, z]] as Punto[], ancho: 6, sentido: 'doble' as const, peatonal: false })), pegables: [], cruces: [], fuentes: [], peatonales: [],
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
 for (const e of [...REAL.edificios, ...MUROS]) for (const [x, z] of e.planta) assert.ok(t.base(e) + e.altura > t.cota(x, z) + AJUSTES.vertical.apoyo, e.id);
});

test('Desde bien alto no estorba lo que hay en la calle: ni rejas, ni postes, ni obstáculos', () => {
 const w = crearMundo({ ...ZONA, pegables: [farola([55, 56])] }, [[[50, 54], [60, 54]]]), poste: Punto = [55, 55.8], reja: Punto = [53, 54.1], arbol: Punto = [57, 57];
 ponerObstaculos(w, [{ p: arbol, r: 0.3 }]);
 for (const p of [poste, reja, arbol]) {
  assert.equal(libre(w, p, true, ARRIBA), true, `${p}`);
  assert.deepEqual(moverCuerpo(w, p, [0, 0], ARRIBA), p);
 }
 const recto = moverCuerpo(w, [55, 52], [0, 7], ARRIBA);
 assert.ok(recto[0] === 55 && Math.abs(recto[1] - 59) < 1e-9, `${recto}`);
});
test('Hasta 2,5 m sobre la calle, rejas, postes y obstáculos paran como sin altura', () => {
 const w = crearMundo({ ...ZONA, pegables: [farola([30, 60])] }, [[[25, 54], [35, 54]]]);
 ponerObstaculos(w, [{ p: [30, 70], r: 0.3 }]);
 for (const [p, d] of [[[30, 53], [0, 3]], [[30, 59], [0, 0.9]], [[30, 69], [0, 0.9]]] as [Punto, Punto][]) {
  for (const alto of [0, 0.5, 2.5]) assert.deepEqual(moverCuerpo(w, p, d, BASE + alto), moverCuerpo(w, p, d), `${p} a ${alto}`);
  assert.notDeepEqual(moverCuerpo(w, p, d, BASE + 2.6), moverCuerpo(w, p, d), `${p}`);
 }
});

// ---------- caer ----------

const ir = (dir: Punto, corre = false, saltar = false): Orden => ({ dir, corre, saltar });
const encima = (w: Mundo, p: Punto, y: number): Jugador => ({ ...crearJugador(w, p, 0), y });
/** Repite la orden hasta `s` segundos o hasta aterrizar. `aire`: si ha llegado a estarlo. */
function hastaCaer(w: Mundo, j: Jugador, o: Orden, s = 10) {
 let aire = false;
 for (let t = 0; t < s && j.caida === undefined; t += 1 / 60) { j = pasoJugador(w, j, o, 1 / 60); aire ||= j.estado === 'aire'; }
 return { j, aire };
}
const casa = (id: string, altura: number) => caja4(id, 50, 50, 60, 60, altura);

test('mortal: a partir de 9,6 m', () => {
 for (const [metros, si] of [[3, false], [9.6, false], [9.7, true], [12, true]] as const) assert.equal(mortal(metros), si, `${metros}`);
});
for (const corre of [false, true]) test(`Pasar del borde de un tejado de 12 m, ${corre ? 'corriendo' : 'andando'}: cae los 12`, () => {
 const { j, aire } = hastaCaer(m, encima(m, [52, 55], ARRIBA), ir([-1, 0], corre));
 assert.ok(aire && j.estado === 'suelo' && Math.abs(j.caida! - 12) < 0.01, `${j.caida}`);
 assert.ok(j.p[0] < 50 && libre(m, j.p) && j.y === alturaSuelo(m, j.p), `${j.p}`);
 assert.ok(mortal(j.caida!));
 const luego = pasoJugador(m, j, QUIETO, 1 / 60);
 assert.ok(luego.caida === undefined && luego.cima === undefined, 'solo en el paso en que aterriza');
});
test('Desde un tejado de 3 m cae 3, y no mata', () => {
 const w = crearMundo({ ...ZONA, edificios: [casa('bajo', 3)] }), { j } = hastaCaer(w, encima(w, [52, 55], BASE + 3), ir([-1, 0]));
 assert.ok(Math.abs(j.caida! - 3) < 0.01 && !mortal(j.caida!), `${j.caida}`);
});
test('Saltando desde el borde, la caída se cuenta desde lo más alto del salto', () => {
 const { j } = hastaCaer(m, pasoJugador(m, { ...encima(m, [50.3, 55], ARRIBA), v: [-CORRER, 0] }, ir([-1, 0], true, true), 1 / 60), ir([-1, 0], true));
 assert.ok(Math.abs(j.caida! - 12.5) < 0.02, `${j.caida}`);
});
test('Del tejado de 20 m al de 12 pegado: cae 8 y se queda en él', () => {
 const w = crearMundo({ ...ZONA, edificios: [casa('bajo', 12), caja4('alto', 60, 50, 70, 60, 20)] }), { j } = hastaCaer(w, encima(w, [62, 55], BASE + 20), ir([-1, 0]));
 assert.ok(Math.abs(j.caida! - 8) < 0.01 && j.p[0] < 60, `${j.caida} en ${j.p}`);
 cerca(j.y, BASE + 12);
});
test('La rendija entre dos casas pegadas se pisa: ni se cae por ella ni para', () => {
 for (const ancho of [0.02, 0.05, 0.15]) {
  const w = crearMundo({ ...ZONA, edificios: [casa('a', 12), caja4('b', 60 + ancho, 50, 70, 60, 12)] });
  for (const dir of [[1, 0], [0.6, 0.2]] as Punto[]) {
   let j = encima(w, [58, 55], ARRIBA);
   for (let k = 0; k < 240; k++) { j = pasoJugador(w, j, ir(dir), 1 / 60); assert.equal(j.estado, 'suelo', `${ancho}: ${j.p}`); }
   assert.ok(j.p[0] > 60.2, `${ancho}: ${j.p}`);
  }
  cerca(alturaPiso(w, [60 + ancho / 2, 55], ARRIBA), ARRIBA);
  assert.equal(alturaPiso(w, [49.99, 55], ARRIBA), alturaSuelo(w, [49.99, 55]), 'el borde de fuera no es una rendija');
 }
});
test('Un salto cortado (un atropello) no cuenta en la caída del siguiente', () => {
 // El terreno baja de 20 m a 0 hacia z = 200.
 const w = crearMundo({ ...ZONA, edificios: [], relieve: { ...ZONA.relieve!, cotas: Array.from({ length: 25 }, (_, k) => [2000, 2000, 1000, 0, 0][Math.floor(k / 5)]) } });
 let j = crearJugador(w, [30, 20], 0);
 for (let k = 0; k < 20; k++) j = pasoJugador(w, j, ir([0, 0], false, k === 0), 1 / 60);
 assert.equal(j.estado, 'aire');
 const abajo: Punto = [30, 190], y = alturaSuelo(w, abajo);
 assert.ok(j.y - y > 10, 'el segundo, mucho más abajo');
 // Como lo deja escena.ts en el suelo: una copia con otro estado.
 const cortado: Jugador = { ...j, p: abajo, y, v: [0, 0], vy: 0, estado: 'suelo', t: 0 };
 for (const espera of [0, 30]) {
  let i = cortado;
  for (let k = 0; k < espera; k++) i = pasoJugador(w, i, QUIETO, 1 / 60);
  const { j: cae } = hastaCaer(w, pasoJugador(w, i, ir([0, 0], false, true), 1 / 60), QUIETO);
  assert.ok(cae.caida! > 0.4 && cae.caida! <= 0.5, `${cae.caida}`);
 }
});
test('Bajo tierra no se cae ni se mide la caída', () => {
 const metro: Mundo = { ...m, techo: () => 100 };
 let j = crearJugador(metro, [30, 55], 0);
 for (let k = 0; k < 120; k++) { j = pasoJugador(metro, j, ir([1, 0], true, k % 60 === 10), 1 / 60); assert.ok(j.caida === undefined && j.cima === undefined); }
});

// Lo que daba fisica.ts antes de poder caer (commit 101ff0f), cada 50 pasos: p, y, v, vy, rumbo, estado, t y bufer, a la micra.
const ANTES: (number | string)[][] = [
 [49.637806, 7.299683, 0, 3.309556, 2.626302, 0, 0.9, 'suelo', 0.041667, 0],
 [53.897443, 7.599999, 0.220353, 5.397484, 0, -2.341171, 1.2, 'aire', 0.558333, 0.05],
 [56.714417, 6.967943, 0, 1.333614, -1.52808, 0, 3.1, 'suelo', 0.05, 0],
 [56.386774, 2.919676, 0.499396, -0.946474, -5.924879, 0.108829, 3.3, 'aire', 0.308333, 0],
 [55.957137, -0.035401, -0.14, 0.234406, 0.594028, 0, 0.2, 'impulso', 0.008333, 0],
 [54.728695, 0.166489, -0.14, -0.166027, 0.014583, 0, -1.483185, 'suelo', 0.091667, 0],
 [54.974952, 1.839909, 0.12405, 0.583934, 3.253901, 2.150495, 0.2, 'aire', 0.1, 0.033333],
 [54.259376, 4.2571, 0.315005, -2.281404, 2.552235, 1.252162, -1.283185, 'aire', 0.191667, 0],
 [53.932467, 5.496494, 0.0752, 1.99499, 0.141474, 2.885495, 1.5, 'aire', 0.025, 0],
 [55.520785, 6.553473, 0, 0.323175, 0.416336, 0, 0.4, 'suelo', 0.216667, 0],
 [58.826514, 5.17698, 0.314749, 5.455785, -2.496881, 1.905495, 2, 'aire', 0.125, 0.05],
 [62.22928, 3.936212, 0.369513, 2.547507, -0.360999, 1.088829, -0.283185, 'aire', 0.208333, 0],
];
test('Saltar en la calle: la caída no pasa de 0,5 m, y lo demás, igual que antes', () => {
 // Contra la fachada, junto a un poste y bajando y subiendo el bordillo.
 const w = crearMundo({ ...ZONA_PRUEBA, edificios: [edificio('e', planta(50, 8, 60, 20))], pegables: [farola([47, 5])] }), n = azar(600);
 const rumbos = [0.9, 1.2, 3.1, 3.3, 0.2, 4.8, 0.2, 5, 1.5, 0.4, 2, 6];
 let j = crearJugador(w, [48, 6], 0), saltos = 0;
 for (let k = 0; k < 600; k++) {
  const r = rumbos[Math.floor(k / 50)];
  j = pasoJugador(w, j, { dir: k % 100 > 90 ? [0, 0] : [Math.sin(r), Math.cos(r)], corre: k % 150 < 100, saltar: n() < 0.05 }, 1 / 60);
  if (j.caida !== undefined) { saltos++; assert.ok(j.caida <= 0.5 + BORDILLO, `${j.caida}`); }
  if (k % 50 !== 49) continue;
  [...j.p, j.y, ...j.v, j.vy, j.rumbo, j.estado, j.t, j.bufer].forEach((x, i) => {
   const antes = ANTES[(k - 49) / 50][i];
   if (typeof x === 'string') assert.equal(x, antes, `paso ${k}`); else assert.ok(Math.abs(x - (antes as number)) < 1e-6, `paso ${k}: ${x} y ${antes}`);
  });
 }
 assert.ok(saltos > 5, `${saltos}`);
 const llano = hastaCaer(w, crearJugador(w, [20, 30], 0), ir([0, 0], false, true)).j;
 assert.ok(llano.caida! > 0.49 && llano.caida! <= 0.5, `${llano.caida}`);
});
test('Al caer entre la pared y un poste acaba donde cabe, y puede andar', () => {
 const w = crearMundo({ ...ZONA, pegables: [farola([49.45, 55])] }), { j } = hastaCaer(w, encima(w, [50.5, 55], ARRIBA), ir([-1, 0]));
 assert.ok(j.estado === 'suelo' && libre(w, j.p) && !pegadoAPoste(w, j.p, RADIO_POSTE), `${j.p}`);
 let k = j;
 for (let n = 0; n < 120; n++) k = pasoJugador(w, k, ir([-1, 0.3]), 1 / 60);
 assert.ok(k.p[0] < j.p[0] - 2, `${k.p}`);
});

const AL_BORDE = [[50, 60], [50, 50]] as Punto[];
test('bordeCerca: a menos de 1 m de una caída mortal, el borde', () => {
 const b = bordeCerca(m, [50.5, 55], ARRIBA)!;
 assert.deepEqual([b.a, b.b], AL_BORDE);
 assert.equal(bordeCerca(m, [52, 55], ARRIBA), null);
 assert.equal(bordeCerca(m, [59.5, 55], ARRIBA), null, 'la junta con el de al lado');
 assert.equal(bordeCerca(m, [69.5, 55], ARRIBA), null, 'la pared del de 20 m');
 assert.equal(bordeCerca(m, [49.5, 55], alturaSuelo(m, [49.5, 55])), null, 'en la calle');
 assert.equal(bordeCerca({ ...m, techo: () => 100 }, [50.5, 55], ARRIBA), null, 'bajo tierra');
 const bajo = crearMundo({ ...ZONA, edificios: [casa('bajo', 3)] });
 assert.equal(bordeCerca(bajo, [50.5, 55], BASE + 3), null);
});
test('bordeCerca: si lo más cercano lo tapa el vecino, el trozo que asoma a menos de 1 m', () => {
 const w = crearMundo({ ...ZONA, edificios: [casa('a', 12), caja4('b', 60, 50, 70, 55, 12)] });
 assert.ok(bordeCerca(w, [59.7, 54.6], ARRIBA));
 assert.equal(bordeCerca(w, [59.7, 53], ARRIBA), null);
});

// Un edificio en U con el patio en x de 30 a 40 y z de 110 a 130, y otro que lo cierra.
const U: Edificio = { id: 'u', plantas: 4, altura: 12, planta: [[20, 100], [50, 100], [50, 130], [40, 130], [40, 110], [30, 110], [30, 130], [20, 130], [20, 100]] };
const cerrado = crearMundo({ ...ZONA, edificios: [U, caja4('tapa', 20, 130, 50, 135, 12)] }), abierto = crearMundo({ ...ZONA, edificios: [U] });
test('conSalida: de un patio cerrado no se sale; abierto, sí', () => {
 assert.equal(conSalida(cerrado, [35, 120]), false);
 assert.equal(conSalida(cerrado, [30.01, 120]), false, 'pegado a la pared');
 assert.equal(conSalida(abierto, [35, 120]), true);
 assert.equal(conSalida(cerrado, [35, 140]), true);
 assert.equal(conSalida(cerrado, [19.99, 120]), true);
});
test('conSalida: de un recinto cerrado solo por rejas se sale, trepando; de un patio cerrado por edificios, no', () => {
 const planta4 = planta(20, 130, 50, 145), rejas = planta4.slice(1).map((b, k) => [planta4[k], b] as [Punto, Punto]);
 // En casillas de medio metro: x de 20 a 50 y z de 130 a 145.
 const recinto: Recinto = { x0: 40, z0: 260, filas: Array.from({ length: 31 }, () => [0, 60]), salidas: [[35, 147]], m2: 450 };
 const w = crearMundo({ ...ZONA, edificios: [U] }, rejas, [recinto]);
 assert.equal(recintoEn(w, [35, 138]), 0);
 assert.equal(conSalida(w, [35, 138]), true, 'dentro del recinto');
 assert.equal(conSalida(w, [35, 120]), true, 'en el patio, que da al recinto');
 assert.ok(Math.abs(hastaCaer(w, encima(w, [28, 120], ARRIBA), ir([1, 0])).j.caida! - 12) < 0.01, 'y se puede caer');
 const tapado = crearMundo({ ...ZONA, edificios: [U, caja4('tapa', 20, 130, 50, 135, 12)] }, [[[30, 120], [40, 120]]]);
 assert.equal(conSalida(tapado, [35, 115]), false, 'una reja dentro del patio no abre nada');
});
test('Al patio sin salida no se cae: el cuerpo se queda en el borde, y a lo largo de él se anda', () => {
 for (const saltar of [false, true]) for (const corre of [false, true]) {
  let j = encima(cerrado, [28, 120], ARRIBA);
  for (let k = 0; k < 240; k++) { j = pasoJugador(cerrado, j, ir([1, 0], corre, saltar), 1 / 60); assert.ok(j.p[0] <= 30 && j.y >= ARRIBA - 1e-9, `${j.p} a ${j.y}`); }
  assert.ok(j.p[0] > 29.9, `${j.p}`);
 }
 let j = encima(cerrado, [28, 115], ARRIBA);
 for (let k = 0; k < 240; k++) j = pasoJugador(cerrado, j, ir([Math.SQRT1_2, Math.SQRT1_2]), 1 / 60);
 assert.ok(j.p[0] <= 30 && j.p[1] > 120 && j.estado === 'suelo', `${j.p}`);
 const { j: cae } = hastaCaer(abierto, encima(abierto, [28, 120], ARRIBA), ir([1, 0]));
 assert.ok(Math.abs(cae.caida! - 12) < 0.01 && cae.p[0] > 30, 'al abierto, sí');
});

// ---------- ver ----------

// Uno de 12 m de alto y 20 de fondo, de z = 50 a 70, con la calle delante; en fila detrás, a 20 m uno de otro, tres iguales con el de en medio distinto.
const fila = (medio: number) => crearMundo({ ...ZONA, edificios: [caja4('a', 50, 50, 60, 70, 12), caja4('medio', 50, 90, 60, 100, medio), caja4('b', 50, 120, 60, 140, 12)] });
const bajo = fila(6), ABAJO: Punto = [55, 35], CENTRO: Punto = [55, 60], BORDE: Punto = [55, 50.5];
/** Se ven el uno al otro, o ninguno. */
const seVen = (w: Mundo, a: Punto, ya: number, b: Punto, yb: number, max = 100) => {
 const r = seVe(w, a, b, max, ya, yb);
 assert.equal(seVe(w, b, a, max, yb, ya), r, `de ${b} a ${a}`);
 return r;
};

test('Desde la calle se ve a quien está en el borde de una azotea, y no a quien está en el centro', () => {
 assert.equal(seVen(bajo, ABAJO, BASE, BORDE, ARRIBA), true);
 assert.equal(seVen(bajo, ABAJO, BASE, CENTRO, ARRIBA), false);
 assert.equal(seVe(bajo, ABAJO, BORDE, 15, BASE, ARRIBA), false, 'a 15,5 m');
 assert.equal(ve(bajo, ABAJO, BORDE, BASE, ARRIBA), true);
 assert.equal(ve(bajo, ABAJO, CENTRO, BASE, ARRIBA), false);
});
test('De azotea a azotea se ve por encima de un edificio más bajo, y no de uno más alto', () => {
 const lejos: Punto = [55, 130];
 assert.equal(seVen(bajo, CENTRO, ARRIBA, lejos, ARRIBA), true);
 assert.equal(seVen(fila(13.5), CENTRO, ARRIBA, lejos, ARRIBA), true, 'por debajo de los ojos');
 assert.equal(seVen(fila(13.7), CENTRO, ARRIBA, lejos, ARRIBA), false, 'por encima de los ojos');
 assert.equal(seVen(fila(20), CENTRO, ARRIBA, lejos, ARRIBA), false);
});
test('vistaLibreAlta: los metros hasta el primer tejado que pasa de la línea entre los ojos', () => {
 const w = fila(20), lejos: Punto = [55, 130];
 assert.equal(vistaLibreAlta(w, CENTRO, ARRIBA, lejos, ARRIBA), vistaLibre(w, [55, 75], lejos) + 15);
 assert.equal(vistaLibreAlta(bajo, CENTRO, ARRIBA, lejos, ARRIBA, 70), 70);
 assert.equal(vistaLibreAlta(bajo, CENTRO, ARRIBA, CENTRO, ARRIBA), 0);
});
test('Sin las dos alturas, a 2,5 m o menos del suelo o bajo tierra, se ve como siempre', () => {
 const metro: Mundo = { ...bajo, techo: () => 100 };
 for (const [ya, yb] of [[undefined, ARRIBA], [BASE, undefined], [undefined, undefined]] as const) assert.equal(seVe(bajo, ABAJO, BORDE, 100, ya, yb), false, `${ya} y ${yb}`);
 assert.equal(seVe(metro, ABAJO, BORDE, 100, BASE, ARRIBA), false);
 assert.equal(vistaLibreAlta(metro, ABAJO, BASE, BORDE, ARRIBA), vistaLibre(metro, ABAJO, BORDE));
 // Una caseta de 1 m, que con alturas no taparía.
 const caseta = crearMundo({ ...ZONA, edificios: [casa('caseta', 1)] });
 assert.equal(seVe(caseta, [55, 45], [55, 65], 100, BASE + 2.5, BASE + 2.5), false);
 assert.equal(seVe(caseta, [55, 45], [55, 65], 100, BASE + 2.6, BASE), true);
});
test('A pie de calle se ve lo mismo con altura que sin ella', () => {
 const mr = crearMundo(REAL), n = azar(20261231), xs = REAL.limite.map(p => p[0]), zs = REAL.limite.map(p => p[1]);
 const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
 let pares = 0, vistos = 0;
 while (pares < 2000) {
  const a: Punto = [x0 + n() * (x1 - x0), z0 + n() * (z1 - z0)], g = n() * 2 * Math.PI, d = n() * 50, b: Punto = [a[0] + Math.cos(g) * d, a[1] + Math.sin(g) * d];
  if (!libre(mr, a) || !libre(mr, b)) continue;
  pares++;
  const sin = seVe(mr, a, b, 45);
  if (sin) vistos++;
  assert.equal(seVe(mr, a, b, 45, alturaSuelo(mr, a), alturaSuelo(mr, b)), sin, `${a} y ${b}`);
 }
 assert.ok(vistos > 200 && vistos < 1800, `${vistos}`);
});

/** Un policía en la calle, en ABAJO, y el jugador quieto en `p`, en la azotea: lo que lleva sin que lo vea al cabo de `s` segundos. */
function sinVerte(p: Punto, y: number | undefined, s = 1) {
 const x = new Persecucion(bajo, p, AJUSTES.policia, true, y);
 x.desde(crearJugador(bajo, ABAJO, 0));
 for (let t = 0; t < s; t += 0.05) x.avanzar(0.05, p, [0, 0], y);
 return x.sinVerte;
}
test('Persecución: el policía ve a quien está en el borde de la azotea, y al del centro lo pierde', () => {
 assert.equal(sinVerte(BORDE, ARRIBA), 0);
 assert.ok(sinVerte(CENTRO, ARRIBA) > 0.9);
 assert.ok(sinVerte(BORDE, undefined) > 0.9, 'sin altura, como siempre');
});
test('Persecución: recuerda la altura del rastro, y va al último sitio en que te vio', () => {
 const x = new Persecucion(bajo, BORDE, AJUSTES.policia, true, ARRIBA);
 x.desde(crearJugador(bajo, [55, 25], 0));
 for (let t = 0; t < 1; t += 0.05) x.avanzar(0.05, BORDE, [0, 0], ARRIBA);
 for (let t = 0; t < 3; t += 0.05) x.avanzar(0.05, CENTRO, [0, 0], ARRIBA);
 assert.ok(x.sinVerte > 2 && x.agentes[0].p[1] > 45, `${x.agentes[0].p}`);
});
test('Patrulla: desde el coche ve al del borde de la azotea, y no al del centro', () => {
 const ruta: Ruta = { puntos: [[-20, 35], [130, 35]], largo: 150, cruce: 75 };
 const oculto = (p: Punto, y?: number) => {
  const x = new Patrulla(bajo, () => ruta, () => 0), j = { p, v: [0, 0] as Punto, creando: true, y };
  assert.equal(x.llamar(p, y), true);
  for (let t = 0; t < 30 && x.estado.fase !== 'persecucion'; t += 0.05) x.avanzar(0.05, j);
  assert.equal(x.estado.fase, 'persecucion');
  for (let t = 0; t < 1; t += 0.05) x.avanzar(0.05, j);
  return x.estado.perdido;
 };
 assert.equal(oculto(BORDE, ARRIBA), 0);
 assert.ok(oculto(CENTRO, ARRIBA) > 0);
});

/** ¿Coge un policía desde `el` a quien está quieto en `p`? Los dos, clavados en su sitio. */
function coge(w: Mundo, el: Jugador, p: Punto, y?: number) {
 const x = new Persecucion(w, p, { ...AJUSTES.policia, reaccion: 0, velocidad: 0, cansado: 0 }, true, y);
 x.desde(el);
 for (let t = 0; t < 1; t += 0.05) if (x.avanzar(0.05, p, [0, 0], y) === 'atrapado') return true;
 return false;
}
test('Un policía en la acera no coge a quien está en el borde del tejado, a medio metro en planta', () => {
 const pared: Punto = [55, 49.6], borde: Punto = [55, 50.1], poli = crearJugador(bajo, pared, 0);
 assert.equal(coge(bajo, poli, borde, ARRIBA), false);
 assert.equal(coge(bajo, poli, borde), true, 'sin altura, como siempre');
 assert.equal(coge(bajo, encima(bajo, [55, 50.6], ARRIBA), borde, ARRIBA), true, 'los dos arriba');
 assert.equal(coge({ ...bajo, techo: () => 100 }, poli, borde, ARRIBA), true, 'bajo tierra, como siempre');
 const alto = AJUSTES.vertical.alcanceAlto, arriba = encima(bajo, [55, 50.6], ARRIBA);
 assert.equal(coge(bajo, arriba, borde, ARRIBA + alto - 0.05), true);
 assert.equal(coge(bajo, arriba, borde, ARRIBA + alto + 0.05), false);
});
test('Al pie de una reja, un policía coge a quien está en lo alto, como siempre', () => {
 const p: Punto = [55, 30], el: Punto = [55, 30 + AJUSTES.policia.alcance - 0.1];
 assert.equal(coge(bajo, crearJugador(bajo, el, 0), p, alturaSuelo(bajo, p) + 1.75), true);
});
test('A menos de medio metro en planta y con mucha altura de por medio, decide la línea de visión', () => {
 const pared: Punto = [55, 49.6];
 assert.equal(seVen(bajo, pared, BASE, [55, 50.02], ARRIBA), true, 'asomado al borde');
 assert.equal(seVen(bajo, pared, BASE, [55, 50.09], ARRIBA), false, 'lo tapa el alero');
 assert.equal(seVe(bajo, pared, [55, 50.09], 100), true, 'sin alturas, como siempre');
 assert.equal(seVe({ ...bajo, techo: () => 100 }, pared, [55, 50.09], 100, BASE, ARRIBA), true, 'bajo tierra, como siempre');
 assert.equal(seVen(bajo, [55, 50.1], ARRIBA, [55, 50.3], ARRIBA + 1), true, 'a poca altura uno de otro');
 // Con un tejado de por medio que los taparía: a menos de 2,5 m de diferencia se ven sin mirarlo.
 const w = crearMundo({ ...ZONA, edificios: [casa('a', 12), caja4('b', 50, 60, 60, 70, 14.4)] });
 assert.equal(seVen(w, [55, 59.9], ARRIBA, [55, 60.3], BASE + 14.4), true);
 assert.equal(seVen(crearMundo({ ...ZONA, edificios: [casa('a', 12), caja4('c', 50, 60, 60, 70, 14.6)] }), [55, 59.9], ARRIBA, [55, 60.3], BASE + 14.6), false);
});
