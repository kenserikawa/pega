// Jugar en alto: andar por los tejados sin que cambie nada a pie de calle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Edificio, Punto, Zona } from '../../datos/lib/tipos.ts';
import type { Recinto } from '../../datos/lib/recintos.ts';
import { BORDILLO } from '../../datos/lib/plano.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { alcance, cabeceoColgado, camaraDetras, conSitioDetras, radioCamara, DETRAS, DETRAS_VERTICAL, type Encuadre, encuadreColgado, hombroAlero, hombroPared, ladoLibre, opacidad } from '../calle/camara.ts';
import { corteDe, despejable, despejeEn, ORDEN_DESPEJE } from '../calle/despeje.ts';
import { Entrada } from '../calle/entrada.ts';
import { aPieDeCalle } from '../calle/piezas.ts';
import { Cabo, Cornisas, LineaBorde, MarcasNivel } from '../calle/dibujoVertical.ts';
import { AMARILLO, NEGRO, TINTA } from '../calle/paleta.ts';
import { CORRER, crearJugador, ESPRINTAR, type Jugador, type Orden, pasoJugador, QUIETO } from '../calle/fisica.ts';
import { type Alero, aleroBajo, alrededor, alturaPiso, alturaSuelo, altoAlero, cabeCamara, crearMundo, edificioBajo, enTejado, libre, moverCuerpo, type Mundo, pegadoAPoste, ponerObstaculos, ponerParedes, puntoDeAcera, RADIO_POSTE, recintoEn, sobreCalzada, sobreLaCalle, vistaLibre, vistaLibreAlta } from '../calle/mundo.ts';
import { Patrulla, type Ruta, ve } from '../calle/patrulla.ts';
import { Persecucion, seVe } from '../calle/persecucion.ts';
import { fotoPolicia } from '../calle/red/fotoPolicia.ts';
import { NOMBRES, type Puntos, Trapo } from '../calle/trapo.ts';
import { MARGEN, pieDe, type Tramo, tramos } from '../calle/pared.ts';
import { crearNoviciado } from '../calle/noviciado.ts';
import { Portero } from '../calle/portero.ts';
import { terrenoDe } from '../calle/terreno.ts';
import { Transeuntes } from '../calle/transeuntes.ts';
import { ladoMarcas, marcasNivel, queImpide, desatascar, pasosDesatascar, sitioConSalida, alCaer, porCaida, alturaBorde, bordeCerca, bordeDelante, type Escalada, pasoBorde, ponerAleros, conSalida, dondeCaerEnAlto, dondeLlamar, caidaMortalEnCurso, enLoAlto, enPlenaCaida, mortal, anclajeAMano, altoNivel, type Colgado, colgar, cuerpoColgado, dondeGuardar, dondeLoCogen, dondeSeguir, engancharse, ordenCuerda, paradoEnNivel, pasoColgado, teclaCuerda, pasoRapel, pieRapel, type Rapel, soltar, calentarSalidas, crearEscalera, enTramo, type Escalera, escaleraAMano, nivelesDe, pasoSubida, ponerEscaleras, type Subida } from '../calle/vertical.ts';
import { crearCarriles, Trafico } from '../calle/trafico.ts';
import { Vigilante } from '../calle/vigilante.ts';
import { Visor } from '../calle/visible.ts';
import { MUROS } from '../calle/soportes.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { caja4 as planta, edificio, farola, ZONA_PRUEBA } from './zonaPrueba.ts';
import { zonaReal } from './zonaReal.ts';
import { escribirRuta, GESTOS, leerRuta } from '../comun/recorrido.ts';
import { cambiarGraffiti, conTrazo, leerGraffiti, medidas, type Pieza, SIN_PIEZAS } from '../calle/graffiti.ts';
import { quePintar } from '../calle/intento.ts';
import { puestoParaPintar, zonaParaBoceto, zonaParaPintar } from '../calle/zonas.ts';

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

test('mortal: desde 9,6 m', () => {
 for (const [metros, si] of [[3, false], [9.59, false], [9.6, true], [12, true]] as const) assert.equal(mortal(metros), si, `${metros}`);
});
for (const corre of [false, true]) test(`Pasar del borde de un tejado de 12 m, ${corre ? 'corriendo' : 'andando'}: cae los 12`, () => {
 const { j, aire } = hastaCaer(m, encima(m, [52, 55], ARRIBA), ir([-1, 0], corre));
 assert.ok(aire && j.estado === 'suelo' && Math.abs(j.caida! - 12) < 0.01, `${j.caida}`);
 assert.ok(j.p[0] < 50 && libre(m, j.p) && j.y === alturaSuelo(m, j.p), `${j.p}`);
 assert.ok(mortal(j.caida!));
 const luego = pasoJugador(m, j, QUIETO, 1 / 60);
 assert.ok(luego.caida === undefined && luego.cima === undefined, 'solo en el paso en que aterriza');
});
test('Desde un tejado de 3 m cae 3: no mata, pero deja cojo', () => {
 const w = crearMundo({ ...ZONA, edificios: [casa('bajo', 3)] }), { j } = hastaCaer(w, encima(w, [52, 55], BASE + 3), ir([-1, 0]));
 assert.ok(Math.abs(j.caida! - 3) < 0.01 && !mortal(j.caida!), `${j.caida}`);
 assert.equal(alCaer(j.caida!), 'cojo');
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
 assert.equal(alCaer(llano.caida!), null, 'un salto en llano no deja cojo');
});
test('Al caer entre la pared y un poste acaba donde cabe, y puede andar', () => {
 const w = crearMundo({ ...ZONA, pegables: [farola([49.45, 55])] }), { j } = hastaCaer(w, encima(w, [50.5, 55], ARRIBA), ir([-1, 0]));
 assert.ok(j.estado === 'suelo' && libre(w, j.p) && !pegadoAPoste(w, j.p, RADIO_POSTE), `${j.p}`);
 let k = j;
 for (let n = 0; n < 120; n++) k = pasoJugador(w, k, ir([-1, 0.3]), 1 / 60);
 assert.ok(k.p[0] < j.p[0] - 2, `${k.p}`);
});

// Solo cuentan los vuelos que empiezan en lo alto: la calle no cambia.
test('En la calle, un salto con sprint cuesta abajo (Travesía de la Parada) cae más de 2 m y no deja cojo', () => {
 const w = crearMundo(zonaReal(), VALLAS, RECINTOS, MUROS), g = (255 * Math.PI) / 180, dir: Punto = [Math.sin(g), Math.cos(g)];
 let j: Jugador = { ...crearJugador(w, [-10.4, 269.1], 0), v: [dir[0] * ESPRINTAR, dir[1] * ESPRINTAR] };
 const o: Orden = { dir, corre: true, saltar: true, velocidad: ESPRINTAR };
 for (let k = 0; k < 120 && j.caida === undefined; k++) j = pasoJugador(w, j, { ...o, saltar: k === 0 }, 1 / 60);
 assert.ok(j.caida! > 2.3 && j.caida! < 2.4, `${j.caida}`);
 assert.equal(porCaida(j), null);
});
for (const salta of [false, true]) test(`De un tejado a otro 3,2 m más bajo, ${salta ? 'saltando' : 'andando'}: cojea`, () => {
 const w = crearMundo({ ...ZONA, edificios: [casa('bajo', 12), caja4('alto', 60, 50, 70, 60, 15.2)] });
 let j = encima(w, [60.4, 55], BASE + 15.2);
 for (let k = 0; k < 240 && j.caida === undefined; k++) j = pasoJugador(w, j, ir([-1, 0], false, salta && k === 0), 1 / 60);
 assert.ok(j.p[0] < 60 && j.caida! >= 3.19, `${j.caida} en ${j.p}`);
 assert.equal(porCaida(j), 'cojo');
});
test('Desde un tejado: con 9,6 m justos o más, mata', () => {
 for (const alto of [9.6, 12]) {
  const w = crearMundo({ ...ZONA, edificios: [casa('a', alto)] });
  assert.equal(porCaida(hastaCaer(w, encima(w, [52, 55], BASE + alto), ir([-1, 0])).j), 'muerto', `${alto}`);
 }
});
test('Sin caer, o tras un salto en la calle después de haber caído de un tejado, nada', () => {
 let j = hastaCaer(m, encima(m, [52, 55], ARRIBA), ir([-1, 0])).j;
 j = pasoJugador(m, j, QUIETO, 1 / 60);
 assert.equal(porCaida(j), null);
 j = hastaCaer(m, j, ir([0, 0], false, true)).j;
 assert.ok(j.caida! > 0.4, `${j.caida}`);
 assert.equal(j.deAlto, false);
});

/** Fuera del tejado de `alto` m, andando o corriendo, y saltar pulsado `antes` fotogramas antes de tocar el suelo (null: sin pulsar). */
function caerPulsando(w: Mundo, alto: number, corre: boolean, antes: number | null) {
 const caer = (en: number) => {
  let j: Jugador = { ...encima(w, [50.3, 55], BASE + alto), v: [corre ? -CORRER : -2, 0] };
  for (let k = 0; k < 600; k++) { j = pasoJugador(w, j, ir([-1, 0], corre, k === en), 1 / 60); if (j.caida !== undefined) return { j, k }; }
  throw new Error('no aterriza');
 };
 return antes === null ? caer(-1) : caer(caer(-1).k - antes);
}
for (const [alto, que] of [[3.2, 'cojo'], [12, 'muerto'], [20, 'muerto']] as const) test(`Pulsar saltar justo antes de aterrizar no libra de una caída de ${alto} m`, () => {
 const w = crearMundo({ ...ZONA, edificios: [casa('a', alto)] });
 for (const corre of [false, true]) for (let antes = 0; antes <= 8; antes++) {
  const { j } = caerPulsando(w, alto, corre, antes);
  assert.equal(porCaida(j), que, `${antes} antes`);
  assert.ok(j.estado === 'suelo' && j.vy === 0 && j.bufer === 0, `${antes} antes: ${j.estado}`);
 }
});
test('En la calle, saltar pulsado justo antes de aterrizar salta otra vez, como siempre', () => {
 const caer = (en: number[]) => {
  let j = crearJugador(m, [30, 55], 0), k = 0;
  for (; k < 200 && j.caida === undefined; k++) j = pasoJugador(m, j, ir([1, 0], true, en.includes(k)), 1 / 60);
  return { j, k: k - 1 };
 };
 const { k } = caer([20]);
 for (let antes = 1; antes <= 5; antes++) assert.equal(caer([20, k - antes]).j.estado, 'aire', `${antes} antes`);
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

/** Un tejado de 16 m que acaba en x = 50 y, por ese lado, otro de `alto` m con `fondo` m hacia fuera; detrás, la calle. */
const conRepisa = (fondo: number, alto: number) => crearMundo({ ...ZONA, edificios: [casa('a', 16), caja4('repisa', 50 - fondo, 50, 50, 60, alto)] });
test('bordeCerca: una repisa estrecha no para la caída, y avisa; un tejado de 2 m de fondo o más, sí', () => {
 const avisa = (fondo: number, alto: number) => bordeCerca(conRepisa(fondo, alto), [50.6, 55], BASE + 16);
 for (const fondo of [0.5, 1, 1.9]) assert.deepEqual(avisa(fondo, 13), { a: AL_BORDE[0], b: AL_BORDE[1] }, `${fondo} m de fondo`);
 for (const fondo of [2, 3]) assert.equal(avisa(fondo, 13), null, `${fondo} m de fondo`);
 // Tras la repisa, otro tejado a una altura que no mata.
 assert.equal(bordeCerca(crearMundo({ ...ZONA, edificios: [casa('a', 16), caja4('repisa', 49, 50, 50, 60, 13), caja4('otro', 40, 50, 49, 60, 9)] }), [50.6, 55], BASE + 16), null);
 // Y tras ella, la pared de uno más alto.
 assert.equal(bordeCerca(crearMundo({ ...ZONA, edificios: [casa('a', 16), caja4('repisa', 49, 50, 50, 60, 13), caja4('alto', 40, 50, 49, 60, 20)] }), [50.6, 55], BASE + 16), null);
});
test('bordeCerca: una tira al mismo nivel es el mismo tejado, y avisa su borde y no la junta', () => {
 const w = conRepisa(0.8, 16.1);
 assert.deepEqual(bordeCerca(w, [50.1, 55], BASE + 16)!.a[0], 49.2);
 assert.equal(bordeCerca(w, [50.6, 55], BASE + 16), null);
});

// ---------- en la escena ----------

test('Andar por el tejado y salir de él: con 12 m muere, con 3 cojea', () => {
 const w = crearMundo({ ...ZONA, edificios: [casa('bajo', 3)] });
 let j = encima(m, [55, 55], ARRIBA);
 for (let k = 0; k < 60; k++) { j = pasoJugador(m, j, ir([-1, 0]), 1 / 60); assert.ok(j.y === ARRIBA && j.estado === 'suelo'); }
 assert.ok(j.p[0] < 53.5, `${j.p}`);
 assert.equal(alCaer(hastaCaer(m, j, ir([-1, 0])).j.caida!), 'muerto');
 assert.equal(alCaer(hastaCaer(w, encima(w, [52, 55], BASE + 3), ir([-1, 0])).j.caida!), 'cojo');
});
test('alCaer: de menos de medio piso nada; desde ahí cojea, y desde tres pisos muere', () => {
 assert.deepEqual([0, 1.59, 1.6, 3.2, 9.59, 9.6, 20].map(x => alCaer(x)), [null, null, 'cojo', 'cojo', 'cojo', 'muerto', 'muerto']);
 assert.equal(AJUSTES.vertical.cojera, 10);
});
test('enLoAlto: en un tejado y mientras se cae de él; en la calle, ni saltando ni sobre una reja', () => {
 assert.equal(enLoAlto(m, encima(m, A, ARRIBA)), true);
 let j = encima(m, [50.3, 55], ARRIBA), vuela = 0;
 for (; j.caida === undefined; j = pasoJugador(m, j, ir([-1, 0], true), 1 / 60)) if (j.estado === 'aire') { vuela++; assert.equal(enLoAlto(m, j), true, `a ${j.y}`); }
 assert.ok(vuela > 60 && !enLoAlto(m, j), 'ya abajo, no');
 j = crearJugador(m, [30, 55], 0);
 for (let k = 0; k < 120; k++) { j = pasoJugador(m, j, ir([1, 0], true, k % 50 === 0), 1 / 60); assert.equal(enLoAlto(m, j), false); }
 assert.equal(enLoAlto(m, { p: [30, 55], y: alturaSuelo(m, [30, 55]) + 1.75 }), false);
 assert.equal(enLoAlto({ ...m, techo: () => 100 }, { p: A, y: ARRIBA }), false);
});
test('enPlenaCaida: cayendo de un tejado no se empieza a pintar, a pegar ni a subir; con un salto normal en la calle, como siempre', () => {
 let j = encima(m, [50.3, 55], ARRIBA), vuela = 0;
 assert.equal(enPlenaCaida(m, j), false, 'de pie en el tejado');
 for (; j.caida === undefined; j = pasoJugador(m, j, ir([-1, 0]), 1 / 60)) if (j.estado === 'aire') { vuela++; assert.equal(enPlenaCaida(m, j), true, `a ${j.y}`); }
 assert.ok(vuela > 60, 'también en los últimos metros');
 assert.equal(enPlenaCaida(m, j), false, 'ya en el suelo');
 j = crearJugador(m, [30, 55], 0);
 let salta = 0;
 for (let k = 0; k < 120; k++) { j = pasoJugador(m, j, ir([1, 0], true, k % 50 === 0), 1 / 60); if (j.estado === 'aire') salta++; assert.equal(enPlenaCaida(m, j), false); }
 assert.ok(salta > 30);
});
test('dondeLlamar: el sitio con su altura; desde un recinto, su salida, que está en la calle', () => {
 assert.deepEqual(dondeLlamar(m, A, ARRIBA), { p: A, y: ARRIBA });
 assert.deepEqual(dondeLlamar(m, A), { p: A, y: undefined });
 const recinto: Recinto = { x0: 40, z0: 260, filas: Array.from({ length: 31 }, () => [0, 60]), salidas: [[35, 147]], m2: 450 }, w = crearMundo(ZONA, [], [recinto]);
 assert.deepEqual(dondeLlamar(w, [35, 138], ARRIBA), { p: [35, 147], y: alturaSuelo(w, [35, 147]) });
});

/** El terreno baja 1 m cada 10 hacia x = 200. */
const cuesta = (edificios: Edificio[]) => crearMundo({ ...ZONA, edificios, relieve: { ...ZONA.relieve!, cotas: Array.from({ length: 25 }, (_, k) => 3000 - 1000 * (k % 5)) } });
test('La cámara no se mete en el tejado: en llano y en cuesta queda a 20 cm o más de él, mirando hacia arriba desde cualquier lado', () => {
 for (const w of [m, cuesta([casa('a', 12)])]) {
  const y = alturaPiso(w, A, Infinity);
  let baja = 0;
  for (let r = 0; r < 6.2; r += 0.4) {
   const { posicion: [x, alto, z], distancia } = camaraDetras(w, [A[0], y, A[1]], r, 0.9, DETRAS);
   assert.ok(alto >= y + 0.2 - 1e-3 && distancia > 1, `${alto - y} m sobre el tejado, en ${x},${z}`);
   if (alto < y + 0.25) baja++;
  }
  assert.ok(baja > 10, 'y llega hasta ahí');
 }
});
test('La cámara, asomada al borde, puede bajar por fuera; en la calle no cambia', () => {
 const { posicion } = camaraDetras(m, [50.1, ARRIBA, 55], Math.PI / 2, 0.9, { distancia: 3, lado: 0, altura: 1.6 });
 assert.ok(posicion[0] < 50 && posicion[1] < ARRIBA, `${posicion}`);
 // Lo que daba camara.ts antes de contar los tejados, a la micra.
 const w = cuesta([casa('a', 12)]), p: Punto = [47, 55], pies: [number, number, number] = [p[0], alturaSuelo(w, p), p[1]];
 const da = [0, 1.5, 3, 4.5].flatMap(r => { const c = camaraDetras(w, pies, r, 0.6, DETRAS), a = alcance(w, pies, r, 0.6, DETRAS); return [...c.posicion, a.posible, a.comoda]; });
 da.forEach((x, k) => assert.ok(Math.abs(x - CAMARA_ANTES[k]) < 1e-6, `${k}: ${x}`));
});
const CAMARA_ANTES = [46.5, 15.55, 53.0267105, 2.3908935, 2.3330218, 45.1876327, 15.6812367, 55.3727319, 2.158469, 2.1526025, 47.2020442, 15.4797956, 57.1256924, 2.5152278, 2.4406415, 49.4568359, 15.2543164, 55.0183019, 2.9145586, 2.9093428];

/** Un cuerpo de pie en p: basta con que las varillas tengan largos parecidos a los suyos. */
const cuerpo = (p: Punto, y: number): Puntos => {
 const alto: Record<string, [number, number, number]> = { cabeza: [0, 1.6, 0], cuello: [0, 1.43, 0], hombroI: [0, 1.38, 0.18], hombroD: [0, 1.38, -0.18], vientre: [0.12, 1.15, 0], caderaI: [0, 0.92, 0.1], caderaD: [0, 0.92, -0.1], codoI: [0, 1.1, 0.2], codoD: [0, 1.1, -0.2], manoI: [0.05, 0.86, 0.2], manoD: [0.05, 0.86, -0.2], rodillaI: [0.02, 0.5, 0.1], rodillaD: [0.02, 0.5, -0.1], pieI: [0, 0.08, 0.1], pieD: [0, 0.08, -0.1] };
 return Object.fromEntries(NOMBRES.map(n => [n, [p[0] + alto[n][0], y + alto[n][1], p[1] + alto[n][2]]])) as Puntos;
};
test('Quien se mata contra un tejado se queda tirado en él; en la calle, en el suelo', () => {
 for (const [p, y] of [[A, ARRIBA], [[45, 55], alturaSuelo(m, [45, 55])]] as [Punto, number][]) {
  const t = new Trapo(cuerpo(p, y), [2, 0, 0]);
  let pies = y;
  for (let k = 0; k < 180; k++) { t.avanzar(1 / 60, dondeCaerEnAlto(m, () => pies)); pies = Math.max(alturaPiso(m, [t.centro[0], t.centro[2]], pies), t.centro[1] - 0.9); }
  for (const [n, x] of Object.entries(t.puntos)) assert.ok(x[1] > y - 0.02 && x[1] < y + 1, `${n} a ${x[1] - y}`);
  assert.ok(Math.abs(pies - y) < 1e-6);
 }
});

test('La gente de la calle ve a quien está en el borde de la azotea, y no al del centro', () => {
 const x = new Transeuntes(bajo, () => 0.5, 0);
 x.meter(crearJugador(bajo, [55, 42], 0));
 assert.ok(x.testigo(BORDE, false, ARRIBA));
 assert.equal(x.testigo([55, 53], false, ARRIBA), null);
 assert.equal(x.testigo(BORDE), null, 'sin altura, como siempre');
 for (let t = 0; t < 2; t += 0.05) x.avanzar(0.05, { p: BORDE, y: ARRIBA, delinque: true, atento: true });
 assert.notEqual(x.gente[0].animo, 'pasea', 'y se da cuenta');
});
test('El vigilante ve a quien está en el borde de la azotea, lo persigue y no lo coge desde abajo', () => {
 const da = (p: Punto, y?: number) => {
  const x = new Vigilante(bajo, [{ punto: [55, 38], para: 1e9 }, { punto: [55, 39], para: 0 }], { recinto: 0 });
  x.poner(crearJugador(bajo, [55, 38], 0));
  const r: string[] = [];
  for (let t = 0; t < 5; t += 0.05) r.push(...x.avanzar(0.05, { p, y, v: [0, 0], recinto: 0, agachado: false, caido: false }));
  return r;
 };
 assert.deepEqual(da(BORDE, ARRIBA), ['descubre']);
 assert.deepEqual(da([55, 55], ARRIBA), []);
 assert.deepEqual(da(BORDE), []);
});
test('El guardia de la boca del metro no agarra a quien le pasa por encima', () => {
 const calle = crearMundo(REAL), x = new Portero(crearNoviciado(terrenoDe(REAL)), calle, 0), p = x.salida, y = alturaSuelo(calle, p);
 for (let t = 0; t < 14; t += 0.05) assert.equal(x.avanzar(0.05, { p, y: y + 6, caido: false }, true), null);
 assert.ok(x.arriba);
 assert.equal(x.avanzar(0.05, { p, y, caido: false }, true), 'atrapado');
});
test('Desde un tejado se dibuja a la gente de la calle, y desde la calle a quien está en el borde', () => {
 const mira = (ojo: [number, number, number], p: Punto, y: number, alto: boolean) => {
  const c = new THREE.PerspectiveCamera(65, 1, 0.1, 600), v = new Visor();
  c.position.set(...ojo); c.lookAt(p[0], y + 1, p[1]);
  v.mirar(c, alto);
  return v.ve(bajo, 1, { p, y }, 1 / 60);
 };
 assert.equal(mira([55, ARRIBA + 1.6, 51], ABAJO, BASE, true), true);
 assert.equal(mira([55, ARRIBA + 1.6, 65], [55, 45], BASE, true), false, 'pegado a la fachada, no');
 assert.equal(mira([55, BASE + 1.6, 35], BORDE, ARRIBA, false), true);
 assert.equal(mira([55, BASE + 1.6, 35], CENTRO, ARRIBA, false), false);
 assert.equal(mira([55, BASE + 1.6, 35], [55, 80], BASE, false), false, 'en la calle, como siempre');
});

test('La línea del borde: una sola malla, de punta a punta, que aparece y se va poco a poco', () => {
 const x = new LineaBorde(), b = { a: [50, 60] as Punto, b: [50, 50] as Punto }, { malla } = x, fin = (u: number) => malla.localToWorld(new THREE.Vector3(u, 0, 0));
 assert.equal(malla.visible, false);
 assert.equal(x.poner(null, 0, 0.1, false), false);
 assert.equal(x.poner(b, ARRIBA, 0.05, false), true, 'acaba de llegar al borde');
 malla.updateMatrixWorld();
 const material = malla.material as THREE.MeshBasicMaterial, asoma = material.opacity;
 assert.ok(malla.visible && asoma > 0 && asoma < 1 && x.cambia);
 for (const [u, p] of [[0, b.a], [1, b.b]] as const) assert.ok(fin(u).distanceTo(new THREE.Vector3(p[0], fin(u).y, p[1])) < 1e-6, `${u}`);
 assert.ok(fin(0).y > ARRIBA && fin(0).y < ARRIBA + 0.05);
 for (let k = 0; k < 20; k++) assert.equal(x.poner(b, ARRIBA, 0.05, false), false, 'el aire, una vez');
 assert.ok(material.opacity === 1 && !x.cambia);
 x.poner(null, ARRIBA, 0.05, false);
 assert.ok(malla.visible && material.opacity < 1);
 assert.equal(x.poner(b, ARRIBA, 0.05, false), false, 'sin haberse ido del todo no vuelve a sonar');
 for (let k = 0; k < 20; k++) x.poner(null, ARRIBA, 0.05, false);
 assert.equal(malla.visible, false);
 assert.equal(x.poner({ a: [0, 0], b: [8, 6] }, 1, 0.05, false), false, 'ha sonado hace muy poco');
 assert.ok(malla.visible, 'pero la línea sale');
 malla.updateMatrixWorld();
 assert.ok(x.malla === malla && fin(1).distanceTo(new THREE.Vector3(8, fin(1).y, 6)) < 1e-6);
});
test('El aire del borde: yendo y viniendo no se encadena, y pasada la espera vuelve a sonar', () => {
 const x = new LineaBorde(), b = { a: [50, 60] as Punto, b: [50, 50] as Punto }, suena: number[] = [], { entreSoplos } = AJUSTES.vertical;
 // Medio segundo cerca del borde y medio lejos.
 for (let k = 0; k < 400; k++) if (x.poner(k % 20 < 10 ? b : null, ARRIBA, 0.05, false)) suena.push(k * 0.05);
 assert.ok(suena.length > 2, `${suena}`);
 suena.slice(1).forEach((t, k) => assert.ok(t - suena[k] > entreSoplos - 0.06 && t - suena[k] < entreSoplos + 1.1, `${suena}`));
});
test('La línea del borde se pone a ras del tejado más alto de los dos que se tocan', () => {
 assert.equal(alturaBorde(m, { a: [50, 60], b: [50, 50] }, ARRIBA), ARRIBA);
 cerca(alturaBorde(m, { a: [60, 60], b: [60, 50] }, ARRIBA), BASE + 12.2);
});
test('La línea del borde, con «reducir movimiento», aparece y se va de golpe', () => {
 const x = new LineaBorde(), b = { a: [50, 60] as Punto, b: [50, 50] as Punto }, material = x.malla.material as THREE.MeshBasicMaterial;
 assert.equal(x.poner(b, ARRIBA, 0.01, true), true);
 assert.ok(material.opacity === 1 && !x.cambia);
 x.poner(null, ARRIBA, 0.01, true);
 assert.ok(!x.malla.visible && !x.cambia);
});

// ---------- las escaleras y los aleros elegidos ----------

test('Las escaleras y los aleros de los ajustes están en el barrio', () => {
 const z = zonaReal(), { terreno } = crearMundo(z), V = AJUSTES.vertical;
 const fachada = (id: string, indice: number) => {
  const e = z.edificios.find(x => x.id === id);
  assert.ok(e, id);
  const t = tramos(e, terreno).find(x => x.indice === indice);
  assert.ok(t, `${id}, tramo ${indice}`);
  return { e, t };
 };
 assert.equal(V.escaleras.length, 18);
 for (const x of V.escaleras) {
  const { t } = fachada(x.edificio, x.tramo);
  assert.ok(x.s >= V.anchoEscalera[x.tipo] / 2 && x.s <= t.largo - V.anchoEscalera[x.tipo] / 2, `${x.edificio}: ${x.s} de ${t.largo}`);
 }
 assert.equal(V.aleros.length, 3);
 for (const x of V.aleros) {
  const { e, t } = fachada(x.edificio, x.tramo);
  // El documento redondea al centímetro.
  assert.ok(x.s0 >= 0 && x.s0 < x.s1 && x.s1 <= t.largo + 0.005, `${x.edificio}: ${x.s0}–${x.s1} de ${t.largo}`);
  assert.ok(x.y > 0 && x.y < e.altura, `${x.edificio}: a ${x.y} de ${e.altura}`);
 }
});

// ---------- escaleras ----------

/** Uno de 16 m con la escalera en el centro de la fachada que da a z = 40. */
function conEscalera(altura = 16): { w: Mundo; e: Escalera; t: Tramo } {
 const w = crearMundo({ ...ZONA, edificios: [casa('alto', altura)] }), t = tramos(casa('alto', altura), w.terreno).find(x => x.normal[1] < -0.9)!;
 const e = crearEscalera(w, t, 5)!;
 w.escaleras = [e];
 return { w, e, t };
}
const HACIA_FUERA = Math.PI; // la fachada mira a −z
/** La recorre entera a 60 fotogramas por segundo. */
function recorrer(e: Escalera, sube: boolean) {
 const x: Subida = { e, sube, t: 0 }, pasos: { p: Punto; y: number; acaba: boolean }[] = [];
 while (!pasos.at(-1)?.acaba && pasos.length < 6000) pasos.push(pasoSubida(x, 1 / 60));
 return { s: pasos.length / 60, pasos, fin: pasos.at(-1)! };
}

test('Escalera: 16 m se suben en 10 s y se bajan en 10 s, sin saltos', () => {
 const { e } = conEscalera();
 cerca(e.yArriba - e.yPie, 16);
 for (const sube of [true, false]) {
  const { s, pasos, fin } = recorrer(e, sube);
  assert.ok(Math.abs(s - 10) < 0.05, `${s}`);
  assert.deepEqual([fin.p, fin.y], sube ? [e.arriba, e.yArriba] : [e.pie, e.yPie]);
  pasos.reduce((a, b) => {
   assert.ok(sube ? b.y >= a.y : b.y <= a.y, 'siempre hacia el mismo lado');
   assert.ok(Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.y - a.y) < 0.1, `de ${a.p} a ${b.p}`);
   return b;
  });
 }
});
test('Escalera: al acabar se está de pie, quieto, en el tejado o en la calle: no se cae ni se cojea', () => {
 const { w, e } = conEscalera();
 for (const sube of [true, false]) {
  const { p, y } = recorrer(e, sube).fin;
  assert.equal(libre(w, p, true, y), true);
  assert.equal(alturaPiso(w, p, y), y);
  let j: Jugador = { ...crearJugador(w, p, 0), y };
  for (let k = 0; k < 60; k++) { j = pasoJugador(w, j, QUIETO, 1 / 60); assert.ok(j.estado === 'suelo' && j.caida === undefined && j.y === y); }
 }
});
test('Escalera: por dentro del edificio solo se pasa con los pies ya en el tejado', () => {
 const { e } = conEscalera(13);
 for (const { p, y } of recorrer(e, true).pasos) if (p[1] > 50) assert.ok(y >= e.yArriba - 1e-9, `${p} a ${y}`);
});
test('escaleraAMano: de frente y a 0,9 m; de espaldas, a 2 m o a otra altura, null', () => {
 const { w, e } = conEscalera(), [x, z] = e.pie, abajo = e.yPie;
 assert.deepEqual(escaleraAMano(w, [x, z - 0.8], abajo, e.rumbo), { e, sube: true });
 assert.deepEqual(escaleraAMano(w, [x + 0.5, z], abajo, e.rumbo + 0.8), { e, sube: true }, 'de medio lado');
 assert.equal(escaleraAMano(w, [x, z - 0.8], abajo, HACIA_FUERA), null, 'de espaldas');
 assert.equal(escaleraAMano(w, [x, z - 2], abajo, e.rumbo), null, 'a 2 m');
 assert.equal(escaleraAMano(w, [x, z], e.yArriba, e.rumbo), null, 'por encima');
 const [u, v] = e.arriba;
 assert.deepEqual(escaleraAMano(w, [u, v + 0.8], e.yArriba, HACIA_FUERA), { e, sube: false });
 assert.equal(escaleraAMano(w, [u, v + 0.8], e.yArriba, e.rumbo), null, 'arriba, de espaldas');
 assert.equal(escaleraAMano(w, [u, v + 2], e.yArriba, HACIA_FUERA), null, 'arriba, a 2 m');
 assert.equal(escaleraAMano(m, [x, z], abajo, e.rumbo), null, 'sin escaleras');
});
test('Donde hay una escalera no se pinta: la zona se corre a un lado', () => {
 const { w, e, t } = conEscalera(), medio = AJUSTES.vertical.anchoEscalera[e.tipo] / 2;
 let zonas = 0;
 for (let x = 50.2; x < 60; x += 0.2) for (const buscar of [zonaParaPintar, zonaParaBoceto]) {
  const r = buscar(w, [x, 48], []);
  if (typeof r === 'string') continue;
  zonas++;
  assert.ok(r.sitio.tramo.indice !== t.indice || Math.abs(r.sitio.s - e.s) >= medio + medidas(r.sitio).ancho / 2 - 1e-9, `desde ${x}: ${r.sitio.s}`);
 }
 assert.ok(zonas > 60, `${zonas}`);
 // Justo delante de ella, en vez de «no cabe», al lado con más sitio.
 for (const x of [54.7, 55, 55.3]) {
  const r = zonaParaPintar(w, [x, 48], []);
  assert.ok(typeof r !== 'string' && r.sitio.tramo.indice === t.indice && Math.abs(r.sitio.s - e.s) < medio + 2, `desde ${x}`);
 }
 const corta = crearEscalera(w, t, 3.4)!;
 w.escaleras = [corta];
 for (const x of [3, 3.4, 3.8]) for (const buscar of [zonaParaPintar, zonaParaBoceto]) {
  const [px, pz] = enTramo(t, x, 2), r = buscar(w, [px, pz], [], undefined, corta.rumbo);
  assert.ok(typeof r !== 'string' && r.sitio.s > corta.s + medio, `a ${x}: solo hay sitio al otro lado, y sale ${typeof r === 'string' ? r : r.sitio.s}`);
 }
 w.escaleras = [e];
 // Una pieza de antes que la pisa no se retoma.
 const vieja = { id: 'v', edificio: t.edificio, tramo: t.indice, s: e.s + medio + 0.4, y: 1.25, trazos: [], fecha: '' } as Pieza;
 for (let x = 50.2; x < 60; x += 0.2) { const r = zonaParaPintar(w, [x, 48], [vieja]); assert.ok(typeof r === 'string' || r.pieza === null); }
 // Ni deja sin zona el trozo que ocupa fuera de la franja: allí se pinta encima.
 const encimaDeLaVieja = zonaParaPintar(w, enTramo(t, e.s + medio + 1.1, 2), [vieja], undefined, e.rumbo);
 assert.ok(typeof encimaDeLaVieja !== 'string' && Math.abs(encimaDeLaVieja.sitio.s - vieja.s) < 1.5 && encimaDeLaVieja.sitio.s > e.s, `${JSON.stringify(encimaDeLaVieja)}`);
 // Una que no la pisa se retoma, como siempre.
 const buena = { ...vieja, id: 'b', s: e.s + medio + 1.6 } as Pieza;
 assert.equal((zonaParaPintar(w, enTramo(t, buena.s, 2), [vieja, buena], undefined, e.rumbo) as { pieza: Pieza | null }).pieza?.id, 'b');
 w.escaleras = undefined;
 assert.ok((zonaParaPintar(w, [55, 48], [vieja]) as { pieza: Pieza | null }).pieza, 'sin escalera, sí');
});
test('Los gestos nuevos viajan, y los de antes conservan su número', () => {
 const ruta = (['escalera', 'colgado'] as const).map((gesto, k) => ({ t: k * 100, x: 1, y: 8.5, z: 2, rumbo: 0.5, gesto }));
 assert.deepEqual(leerRuta(escribirRuta(ruta)), ruta);
 assert.deepEqual(GESTOS.slice(0, 10), ['pie', 'agachado', 'aire', 'trepa', 'pinta', 'pega', 'bici', 'suelo', 'banana', 'pina']);
});

const BARRIO = crearMundo(REAL, VALLAS, RECINTOS, MUROS);
const ELEGIDOS = REAL.edificios.filter(e => [...AJUSTES.vertical.escaleras, ...AJUSTES.vertical.aleros].some(x => x.edificio === e.id)).flatMap(e => tramos(e, BARRIO.terreno));
ponerEscaleras(BARRIO, ELEGIDOS);
ponerAleros(BARRIO, ELEGIDOS);
test('Las dieciocho del barrio: pie con sitio en la calle, tejado libre arriba y caída mortal', () => {
 assert.equal(BARRIO.escaleras!.length, 18);
 for (const e of BARRIO.escaleras!) {
  assert.ok(libre(BARRIO, e.pie) && conSalida(BARRIO, e.pie), e.tramo.edificio);
  for (const sube of [true, false]) {
   const { p, y } = recorrer(e, sube).fin;
   assert.equal(libre(BARRIO, p, true, y), true, e.tramo.edificio);
   assert.ok(Math.abs(alturaPiso(BARRIO, p, y) - y) < 1e-9, e.tramo.edificio);
  }
  assert.ok(mortal(e.yArriba - e.yPie));
 }
});
test('Con las salidas ya buscadas, asomarse al borde de los tejados no pone a buscar nada', () => {
 // En vez del tiempo, que depende del ordenador: cuántas veces se consulta el mapa.
 const contar = (caliente: boolean) => {
  let n = 0;
  const w: Mundo = { ...BARRIO, get celdas() { n++; return BARRIO.celdas; } };
  if (caliente) for (const _ of calentarSalidas(w));
  return Math.max(...BARRIO.escaleras!.flatMap(e => Array.from({ length: 21 }, (_, k) => { const q = enTramo(e.tramo, (e.tramo.largo * (k + 0.5)) / 21, 0.45); n = 0; conSalida(w, q); return n; })));
 };
 const frio = contar(false), caliente = contar(true);
 assert.ok(caliente < 100 && frio > 5 * caliente, `${frio} en frío y ${caliente} después`);
});
test('El precálculo de salidas llega también a los tejados del otro lado de los aleros', () => {
 // Al otro lado de cada uno, alrededor del tejado al que da: la fachada y los patios de detrás.
 const busca = (aleros: Alero[] | undefined) => {
  let n = 0;
  const w: Mundo = { ...BARRIO, aleros, get celdas() { n++; return BARRIO.celdas; } };
  for (const _ of calentarSalidas(w));
  return BARRIO.aleros!.map((x, k) => {
   const s = k === 2 ? x.s0 : x.s1, e = edificioBajo(BARRIO, enTramo(x.tramo, s, -1), altoAlero(BARRIO, x, s) + 2)!;
   return Math.max(...tramos(e, BARRIO.terreno).flatMap(t => Array.from({ length: Math.ceil(t.largo) }, (_, i) => enTramo(t, i + 0.25, 0.45))).filter(q => !edificioBajo(BARRIO, q, Infinity)).map(q => { n = 0; conSalida(w, q); return n; }));
  });
 };
 const con = busca(BARRIO.aleros), sin = busca(undefined);
 assert.ok(con.every((n, k) => sin[k] > 3 * n), `${con} y, sin contarlos, ${sin}`);
});
test('El rastro apunta también lo que se sube en vertical, y en la calle queda como estaba', () => {
 const puntos = (ys: number[]) => {
  const c = new Persecucion(m, [30, 55], undefined, true, BASE);
  for (const y of ys) c.mirar([30, 55], 0.1, true, y);
  return (c as unknown as { alturas: number[] }).alturas;
 };
 const sube = puntos(Array.from({ length: 101 }, (_, k) => BASE + k * 0.12));
 assert.ok(sube.length > 15 && sube.at(-1)! > BASE + 11.4, `${sube}`);
 assert.deepEqual(puntos([BASE, BASE + 0.5, BASE + 1.75, BASE + 2.4, BASE]), [BASE], 'un salto o una reja');
});

// ---------- bordes de 2 m y aleros ----------

/** Uno de 12 m y, pegado a él en x = 60, otro de `alto`; `hueco`: los metros que los separan. */
const conBorde = (alto: number, hueco = 0) => crearMundo({ ...ZONA, edificios: [casa('a', 12), caja4('b', 60 + hueco, 50, 70, 60, alto)] });
const AL_ESTE = Math.PI / 2;
test('bordeDelante: de 12 a 13,8 m se sube; a 14,1, no; un escalón de 0,3 se anda', () => {
 const da = (alto: number, p: Punto = [59.3, 55], rumbo = AL_ESTE, hueco = 0) => bordeDelante(conBorde(alto, hueco), p, ARRIBA, rumbo);
 cerca(da(13.8)!.sube, 1.8);
 assert.ok(da(14), 'con 2 m justos, sí');
 for (const alto of [14.1, 20, 12.3, 12, 11, 3]) assert.equal(da(alto), null, `a ${alto}`);
 assert.equal(da(13.8, [59.3, 55], -AL_ESTE), null, 'de espaldas');
 assert.equal(da(13.8, [59.3, 55], 0), null, 'de lado');
 assert.ok(da(13.8, [59.3, 55], AL_ESTE + 0.9), 'de medio lado');
 assert.equal(da(13.8, [59, 55]), null, 'a 1 m');
 assert.ok(da(13.8, [59.3, 55], AL_ESTE, 0.1), 'con una rendija');
 assert.equal(da(13.8, [59.6, 55], AL_ESTE, 0.5), null, 'con un hueco no están pegados');
 assert.ok(da(13.8, [59.3, 50.2]), 'en la esquina, un poco más allá');
 const baja = crearMundo({ ...ZONA, edificios: [casa('a', 1.8)] });
 assert.equal(bordeDelante(baja, [49.4, 55], BASE, AL_ESTE), null, 'desde la calle no se trepa a los tejados');
 assert.equal(bordeDelante({ ...conBorde(13.8), techo: () => 100 }, [59.3, 55], ARRIBA, AL_ESTE), null, 'bajo tierra');
});
/** Trepa hasta arriba a 60 fotogramas por segundo. */
function treparBorde(w: Mundo, x: Escalada) {
 const pasos: { p: Punto; y: number; acaba: boolean }[] = [];
 while (!pasos.at(-1)?.acaba && pasos.length < 600) pasos.push(pasoBorde(w, x, 1 / 60));
 return { s: pasos.length / 60, pasos, fin: pasos.at(-1)! };
}
test('pasoBorde: dura lo que una reja, sube sin saltos y acaba de pie en el tejado de arriba, sin caída', () => {
 const w = conBorde(13.8), x = bordeDelante(w, [59.3, 55], ARRIBA, AL_ESTE)!, { s, pasos, fin } = treparBorde(w, x);
 assert.ok(Math.abs(s - AJUSTES.sigilo.trepar) < 0.03, `${s}`);
 cerca(fin.y, BASE + 13.8);
 assert.ok(fin.p[0] > 60.4 && libre(w, fin.p, true, fin.y) && alturaPiso(w, fin.p, fin.y) === fin.y);
 let antes = { p: [59.3, 55] as Punto, y: ARRIBA };
 for (const q of pasos) {
  assert.ok(q.y >= antes.y - 1e-9 && Math.hypot(q.p[0] - antes.p[0], q.p[1] - antes.p[1], q.y - antes.y) < 0.15, `de ${antes.p} a ${q.p}`);
  if (q.p[0] > 60) assert.ok(q.y > fin.y - 0.01, `${q.p} a ${q.y}`);
  antes = q;
 }
 let j = encima(w, fin.p, fin.y);
 for (let k = 0; k < 60; k++) { j = pasoJugador(w, j, QUIETO, 1 / 60); assert.ok(j.estado === 'suelo' && j.caida === undefined && j.y === fin.y); }
});

/** Dos tejados, de 12 y `otro` m, y en medio uno de 20 con un alero a 12 m en la fachada que da a z = 50. */
function conAlero(otro = 12) {
 const alto = caja4('alto', 60, 50, 70, 60, 20), w = crearMundo({ ...ZONA, edificios: [casa('a', 12), alto, caja4('b', 70, 50, 80, 60, otro)] });
 ponerAleros(w, tramos(alto, w.terreno), [{ edificio: 'alto', tramo: 0, s0: 0, s1: 10, y: 12 }]);
 return { w, x: w.aleros![0] };
}
test('Alero: una franja de 0,4 m pegada a la fachada, alargada 0,4 por cada punta, a la que se cabe y se pisa', () => {
 const { w, x } = conAlero();
 assert.deepEqual([x.tramo.normal[1], x.s0, x.s1], [-1, -0.4, 10.4]);
 for (const px of [59.65, 60.3, 65, 69.7, 70.35]) {
  const p: Punto = [px, 49.7];
  cerca(alturaPiso(w, p, ARRIBA), ARRIBA);
  assert.ok(libre(w, p, true, ARRIBA) && enTejado(w, p, ARRIBA), `${p}`);
  for (const y of [undefined, BASE, ARRIBA - 0.35]) assert.equal(enTejado(w, p, y ?? -Infinity) || (y !== undefined && alturaPiso(w, p, y) !== alturaSuelo(w, p)), false, `desde abajo no está, a ${y}`);
  assert.equal(libre(w, p, true, BASE), libre({ ...w, aleros: undefined }, p, true, BASE));
 }
 for (const p of [[65, 49.55], [59.5, 49.7], [70.5, 49.7]] as Punto[]) assert.equal(alturaPiso(w, p, ARRIBA), alturaSuelo(w, p), `${p}`);
 assert.equal(alturaPiso({ ...w, techo: () => 100 }, [65, 49.7], ARRIBA), alturaSuelo(w, [65, 49.7]), 'bajo tierra');
});

/** Va por esos puntos, en metros a lo largo del tramo y hacia fuera, con la orden de siempre: hacia el siguiente. Devuelve por dónde ha pasado. */
function seguir(w: Mundo, t: Tramo, j: Jugador, puntos: [number, number][], corre = false) {
 const pasos: Jugador[] = [j];
 for (const [s, fuera] of puntos) {
  const q = enTramo(t, s, fuera);
  for (let k = 0; k < 1500 && Math.hypot(q[0] - j.p[0], q[1] - j.p[1]) > 0.05; k++) {
   const d = Math.hypot(q[0] - j.p[0], q[1] - j.p[1]);
   pasos.push(j = pasoJugador(w, j, ir([(q[0] - j.p[0]) / d, (q[1] - j.p[1]) / d], corre), 1 / 60));
   assert.ok(porCaida(j) === null, `cae ${j.caida} en ${j.p}, yendo a ${s}, ${fuera}`);
  }
  assert.ok(Math.hypot(q[0] - j.p[0], q[1] - j.p[1]) <= 0.05, `se queda en ${j.p} yendo a ${s}, ${fuera}`);
 }
 return { j, pasos };
}
test('Alero: se pasa por él de un tejado a otro y se vuelve, sin caer y a la velocidad de agachado como mucho', () => {
 const { w, x } = conAlero(), t = x.tramo, ida: [number, number][] = [[-0.31, -0.2], [-0.31, 0.3], [10.31, 0.3], [10.31, -0.2], [11, -1]];
 for (const corre of [false, true]) for (const [de, camino] of [[[-1, -1], ida], [[11, -1], [...ida.slice(0, -1).reverse(), [-1, -1]]]] as [[number, number], [number, number][]][]) {
  const { j, pasos } = seguir(w, t, encima(w, enTramo(t, ...de), ARRIBA), camino, corre);
  assert.ok(pasos.every(q => q.estado === 'suelo' && q.y === ARRIBA), 'sin despegarse');
  assert.ok(Math.abs(j.p[0] - enTramo(t, ...camino.at(-1)!)[0]) < 0.1);
  const enEl = pasos.filter(q => aleroBajo(w, q.p, q.y) && q.p[1] < 49.94);
  assert.ok(enEl.length > 300 && enEl.slice(1).every(q => Math.hypot(...q.v) <= AJUSTES.sigilo.agachado + 1e-9), `${Math.max(...enEl.map(q => Math.hypot(...q.v)))}`);
 }
});
test('Alero: arrimado a la pared se recorre entero; medio metro hacia fuera es una caída, y mata', () => {
 const { w } = conAlero();
 let j = encima(w, [60.5, 49.7], ARRIBA);
 for (let k = 0; k < 480; k++) j = pasoJugador(w, j, ir([Math.SQRT1_2, Math.SQRT1_2], true), 1 / 60);
 assert.ok(j.estado === 'suelo' && j.y === ARRIBA && j.p[0] > 66, `${j.p}`);
 const fuera = moverCuerpo(w, j.p, [0, -0.5], j.y);
 assert.equal(alturaPiso(w, fuera, j.y), alturaSuelo(w, fuera));
 const { j: cae } = hastaCaer(w, j, ir([0, -1]));
 assert.ok(cae.deAlto && Math.abs(cae.caida! - 12) < 0.01 && porCaida(cae) === 'muerto', `${cae.caida}`);
 // Quieto no se cae.
 for (let k = 0; k < 60; k++) j = pasoJugador(w, j, QUIETO, 1 / 60);
 assert.equal(j.estado, 'suelo');
});
test('Alero: no se salta, ni parado ni andando', () => {
 const { w } = conAlero();
 for (const dir of [[0, 0], [1, 0]] as Punto[]) {
  let j = encima(w, [62, 49.7], ARRIBA);
  for (let k = 0; k < 60; k++) { j = pasoJugador(w, j, ir(dir, true, true), 1 / 60); assert.equal(j.estado, 'suelo'); }
 }
});
test('Alero más bajo que el tejado al que llega: se trepa a él, y de vuelta se baja a plomo sin caerse', () => {
 const { w, x } = conAlero(13.1), t = x.tramo;
 for (const [s, rumbo] of [[9.9, 0], [10.2, 0], [10.2, 0.8]] as const) {
  const b = bordeDelante(w, enTramo(t, s, 0.25), ARRIBA, rumbo);
  assert.ok(b, `a ${s}`);
  const { fin, pasos } = treparBorde(w, b);
  cerca(fin.y, BASE + 13.1);
  assert.ok(libre(w, fin.p, true, fin.y) && fin.p[0] > 70);
  for (const q of pasos) assert.ok(q.p[1] < 50 || q.p[0] > 70, `no atraviesa el alto: ${q.p}`);
 }
 for (const corre of [false, true]) {
  const { pasos } = seguir(w, t, encima(w, enTramo(t, 11, -1), BASE + 13.1), [[10.31, -0.3], [10.31, 0.25], [5, 0.3]], corre);
  assert.ok(pasos.some(q => q.estado === 'aire') && Math.abs(pasos.at(-1)!.y - ARRIBA) < 1e-9, 'baja un momento por el aire');
 }
});
test('bordeCerca en el alero: su borde de fuera, a su altura; una caída que no mata no avisa', () => {
 const { w } = conAlero(), b = bordeCerca(w, [65, 49.7], ARRIBA)!;
 for (const p of [b.a, b.b]) cerca(p[1], 49.6);
 assert.ok(Math.min(b.a[0], b.b[0]) < 64.1 && Math.max(b.a[0], b.b[0]) > 65.9);
 b.alto!.forEach(y => cerca(y, ARRIBA));
 const alto = caja4('alto', 60, 50, 70, 60, 20), bajo = crearMundo({ ...ZONA, edificios: [alto] });
 ponerAleros(bajo, tramos(alto, bajo.terreno), [{ edificio: 'alto', tramo: 0, s0: 0, s1: 10, y: 5 }]);
 assert.equal(bordeCerca(bajo, [65, 49.7], BASE + 5), null);
 assert.equal(porCaida(hastaCaer(bajo, encima(bajo, [65, 49.7], BASE + 5), ir([0, -1])).j), 'cojo');
 const l = new LineaBorde(), punta = (u: number) => { l.malla.updateMatrixWorld(); return l.malla.localToWorld(new THREE.Vector3(u, 0, 0)); };
 l.poner({ a: [3, 4], b: [6, 8], alto: [10, 11] }, 0, 0.1, true);
 for (const [u, q] of [[0, [3, 10, 4]], [1, [6, 11, 8]]] as const) assert.ok(punta(u).distanceTo(new THREE.Vector3(...q)) < 0.03, `${punta(u).toArray()}`);
});
test('bordeCerca en las seis puntas de los aleros del barrio: seguir recto mata, y avisa; lejos de ellas, solo el borde de fuera', () => {
 const { aviso, alero } = AJUSTES.vertical;
 for (const x of BARRIO.aleros!) {
  const t = x.tramo, L = t.largo, en = (s: number) => encima(BARRIO, enTramo(t, s, 0.3), altoAlero(BARRIO, x, s));
  for (const [punta, hacia] of [[x.s0, -1], [x.s1, 1]]) {
   const u: Punto = [((t.b[0] - t.a[0]) / L) * hacia, ((t.b[1] - t.a[1]) / L) * hacia];
   assert.equal(porCaida(hastaCaer(BARRIO, en(punta - 0.2 * hacia), ir(u)).j), 'muerto', `${t.edificio}, punta ${punta}`);
   for (const d of [0.05, 0.2, 0.5, 0.95]) {
    const j = en(punta - d * hacia), b = bordeCerca(BARRIO, j.p, j.y)!;
    assert.ok(b.punta, `${t.edificio}, a ${d} m de la punta ${punta}`);
    // De la pared a la esquina de fuera, justo en la punta y a su altura.
    for (const [q, fuera, k] of [[b.punta.a, 0, 0], [b.punta.b, alero, 1]] as const) { const bien = enTramo(t, punta, fuera); assert.ok(Math.hypot(q[0] - bien[0], q[1] - bien[1]) < 1e-9); cerca(b.punta.alto![k], altoAlero(BARRIO, x, punta)); }
    assert.ok([b.a, b.b].some(q => Math.hypot(q[0] - b.punta!.b[0], q[1] - b.punta!.b[1]) < 1e-9), 'y el de fuera llega hasta ella');
   }
   const lejos = en(punta - (aviso + 0.05) * hacia), b = bordeCerca(BARRIO, lejos.p, lejos.y)!;
   assert.ok(b && !b.punta);
  }
 }
});
test('bordeCerca en la punta de un alero: si recto hay tejado, no avisa', () => {
 const alto = caja4('alto', 60, 50, 70, 60, 20), w = crearMundo({ ...ZONA, edificios: [alto, caja4('sale', 70, 45, 80, 60, 12)] });
 ponerAleros(w, tramos(alto, w.terreno), [{ edificio: 'alto', tramo: 0, s0: 0, s1: 10, y: 12 }]);
 assert.equal(bordeCerca(w, [69.6, 49.7], ARRIBA)!.punta, undefined);
 assert.ok(bordeCerca(w, [60.2, 49.7], ARRIBA)!.punta, 'por la otra, sí');
});
test('El borde de un tejado con un alero debajo avisa con razón: a menos de 1 m, por ese mismo borde, se mata', () => {
 let bajan = 0;
 for (const x of BARRIO.aleros!) for (const [punta, hacia] of [[x.s0, -1], [x.s1, 1]]) {
  const t = x.tramo, en = (s: number): Jugador => { const p = enTramo(t, s, -0.3); return encima(BARRIO, p, alturaPiso(BARRIO, p, altoAlero(BARRIO, x, s) + 1.5)); };
  // Encima del alargue, donde se sale al alero, y 0,8 m más allá, donde ya no llega.
  const j = en(punta - 0.1 * hacia), lado = en(punta + 0.7 * hacia), b = bordeCerca(BARRIO, j.p, j.y);
  assert.ok(b, t.edificio);
  assert.deepEqual(bordeCerca(BARRIO, lado.p, lado.y), b, 'es el mismo borde');
  const sale = (q: Jugador) => porCaida(hastaCaer(BARRIO, q, ir([t.normal[0], t.normal[1]])).j);
  assert.equal(sale(lado), 'muerto', `${t.edificio}, punta ${punta}`);
  if (j.y - altoAlero(BARRIO, x, punta) > 0.5) { bajan++; assert.equal(sale(j), null, 'justo encima se baja al alero'); }
 }
 assert.equal(bajan, 2);
});
test('La línea del aviso dobla la esquina en la punta de un alero', () => {
 const l = new LineaBorde(), punta = l.malla.children[0] as THREE.Mesh;
 l.poner({ a: [3, 4], b: [6, 8], alto: [10, 11], punta: { a: [10, 5], b: [6, 8], alto: [11, 11] } }, 0, 0.1, true);
 l.malla.updateMatrixWorld();
 for (const [u, q] of [[0, [10, 11, 5]], [1, [6, 11, 8]]] as const) { const p = punta.localToWorld(new THREE.Vector3(u, 0, 0)); assert.ok(p.distanceTo(new THREE.Vector3(...q)) < 0.03, `${p.toArray()}`); }
 assert.ok(l.malla.visible && punta.visible);
 l.poner({ a: [3, 4], b: [6, 8] }, 10, 0.1, true);
 assert.equal(punta.visible, false);
});
/** La cámara del juego, ya quieta: la posición, y si un punto queda dentro de la pantalla y sin una fachada por medio. */
function camaraJuego(w: Mundo, j: { p: Punto; y: number }, rumbo: number, cabeceo: number, base: Encuadre, aspecto: number) {
 const pies: [number, number, number] = [j.p[0], j.y, j.p[1]], fuera = hombroAlero(w, pies);
 const e = fuera ? { ...base, lado: 0, fuera } : { ...base, lado: ladoLibre(w, pies, rumbo, cabeceo, base) };
 const { posicion: c, distancia } = camaraDetras(w, pies, rumbo, cabeceo, e, alcance(w, pies, rumbo, cabeceo, e).comoda);
 const camara = new THREE.PerspectiveCamera(FOV, aspecto, 0.1, 600);
 camara.position.set(...c);
 camara.rotation.set(cabeceo, rumbo + Math.PI, 0, 'YXZ');
 camara.updateMatrixWorld();
 const enPantalla = ([x, z]: Punto, y: number) => {
  const q = new THREE.Vector3(x, y, z).project(camara);
  if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1 || q.z > 1) return false;
  for (let k = 0.02; k < 0.98; k += 0.02) if (!cabeCamara(w, [c[0] + (x - c[0]) * k, c[2] + (z - c[2]) * k], c[1] + (y - c[1]) * k, 0)) return false;
  return true;
 };
 return { c, distancia, enPantalla, muneco: opacidad(Math.hypot(c[0] - j.p[0], c[2] - j.p[1])) };
}
const FOV = 65; // el de escena.ts
const rumboAlero = ({ a, b }: Tramo, hacia: number) => Math.atan2((b[0] - a[0]) * hacia, (b[1] - a[1]) * hacia);
for (const [nombre, base, aspecto] of [['ancha', DETRAS, 16 / 9], ['de móvil', DETRAS_VERTICAL, 390 / 844]] as const) test(`La cámara en los aleros del barrio, pantalla ${nombre}: en los dos sentidos se ven el muñeco, el alero y, cerca de la punta, su línea`, () => {
 for (const x of BARRIO.aleros!) for (const hacia of [-1, 1]) for (const fuera of [0.05, 0.15, 0.25, 0.35]) for (const cabeceo of [0, -0.35]) for (let d = 0.1; d < x.s1 - x.s0; d += 0.45) {
  const t = x.tramo, fin = hacia > 0 ? x.s1 : x.s0, s = fin - d * hacia, y = altoAlero(BARRIO, x, s), v = camaraJuego(BARRIO, { p: enTramo(t, s, fuera), y }, rumboAlero(t, hacia), cabeceo, base, aspecto), que = `${t.edificio}, hacia ${hacia}, a ${d.toFixed(2)} m de la punta y ${fuera} de la pared, cabeceo ${cabeceo}`;
  assert.ok(v.distancia > 2 && v.muneco === 1, `${que}: a ${v.distancia.toFixed(2)} m`);
  for (const alto of [0.05, 0.9, 1.7]) assert.ok(v.enPantalla(enTramo(t, s, fuera), y + alto), `${que}: el cuerpo a ${alto}`);
  assert.ok(v.enPantalla(enTramo(t, s, 0.4), y + 0.01), `${que}: el alero`);
  if (d < AJUSTES.vertical.aviso) for (const f of [0.02, 0.38]) assert.ok(v.enPantalla(enTramo(t, fin, f), altoAlero(BARRIO, x, fin) + 0.02), `${que}: la punta a ${f}`);
 }
});
test('La cámara en un alero, girándola 35° hacia la calle (10° con el móvil de pie), y hacia la pared hasta tenerla de frente: se ve al muñeco (el pecho, al menos) y no atraviesa nada', () => {
 for (const [base, aspecto, menos] of [[DETRAS, 16 / 9, 35], [DETRAS_VERTICAL, 390 / 844, 10]] as const) for (const x of BARRIO.aleros!) for (const hacia of [-1, 1]) for (const fuera of [0.05, 0.3]) for (let g = -menos, antes = NaN; g <= 90; g++) {
  // Más hacia la calle no hay sitio desde el que se le vea: la cámara tendría que estar dentro de la fachada.
  const t = x.tramo, aPared = Math.sin(Math.atan2(-t.normal[0], -t.normal[1]) - rumboAlero(t, hacia)), s = t.largo / 2, y = altoAlero(BARRIO, x, s), p = enTramo(t, s, fuera), v = camaraJuego(BARRIO, { p, y }, rumboAlero(t, hacia) + (g * aPared * Math.PI) / 180, 0, base, aspecto);
  assert.ok(v.muneco > 0.5 && v.enPantalla(p, y + 1.3), `${t.edificio}, ${hacia}, ${g}°, ${fuera}: ${v.muneco}`);
  assert.ok(cabeCamara(BARRIO, [v.c[0], v.c[2]], v.c[1], 0.21));
  assert.ok(!(Math.abs(v.distancia - antes) > 0.25), `${t.edificio}, ${g}°: salta de ${antes} a ${v.distancia}`);
  antes = v.distancia;
 }
});
test('Fuera de un alero la cámara no cambia: ni en la calle de debajo ni en el tejado de al lado', () => {
 for (const x of BARRIO.aleros!) { const p = enTramo(x.tramo, 3, -0.03); assert.equal(hombroAlero(BARRIO, [p[0], alturaPiso(BARRIO, p, Infinity), p[1]]), null, 'al borde del tejado alto, con el alero debajo'); }
 for (const x of BARRIO.aleros!) for (let s = -3; s < x.tramo.largo + 3; s += 0.7) for (const f of [-1, 0.3, 1, 3]) {
  const p = enTramo(x.tramo, s, f);
  assert.equal(hombroAlero(BARRIO, [p[0], alturaSuelo(BARRIO, p), p[1]]), null);
  if (f < 0) assert.equal(hombroAlero(BARRIO, [p[0], alturaPiso(BARRIO, p, Infinity), p[1]]), null);
 }
});
test('bordeCerca en un alero: si hacia fuera no se mata y por la punta sí, solo la punta', () => {
 // Delante de la fachada, un tejado 3 m más abajo que se acaba antes de la punta izquierda.
 const alto = caja4('alto', 60, 50, 70, 60, 20), w = crearMundo({ ...ZONA, edificios: [alto, caja4('delante', 60, 40, 80, 49.6, 9)] });
 ponerAleros(w, tramos(alto, w.terreno), [{ edificio: 'alto', tramo: 0, s0: 0, s1: 10, y: 12 }]);
 const b = bordeCerca(w, [60.2, 49.7], ARRIBA)!;
 assert.ok(b && !b.punta);
 assert.ok(Math.abs(b.a[0] - 59.6) < 1e-9 && Math.abs(b.b[0] - 59.6) < 1e-9 && Math.abs(b.a[1] - 50) < 1e-9 && Math.abs(b.b[1] - 49.6) < 1e-9, JSON.stringify(b));
 assert.equal(bordeCerca(w, [65, 49.7], ARRIBA), null, 'en medio, nada');
});
test('De un alero no se cae a un patio sin salida', () => {
 const w = { ...cerrado }, t = tramos(U, w.terreno).find(x => x.normal[1] > 0.9 && x.a[1] === 110)!;
 ponerAleros(w, [t], [{ edificio: 'u', tramo: t.indice, s0: 0, s1: t.largo, y: 6 }]);
 let j = encima(w, [35, 110.3], BASE + 6);
 for (let k = 0; k < 120; k++) { j = pasoJugador(w, j, ir([0.1, 0.99]), 1 / 60); assert.equal(j.estado, 'suelo', `${j.p}`); }
 assert.ok(j.p[0] > 35.05, 'a lo largo sí anda');
});

test('Los tres aleros del barrio se cruzan en los dos sentidos, trepando donde llega un tejado más alto', () => {
 assert.equal(BARRIO.aleros!.length, 3);
 for (const x of BARRIO.aleros!) {
  const t = x.tramo, L = t.largo, en = (s: number, fuera: number, y: number) => encima(BARRIO, enTramo(t, s, fuera), y);
  const piso = (s: number) => alturaPiso(BARRIO, enTramo(t, s, -1), altoAlero(BARRIO, x, s) + 2);
  const [ya, yb] = [piso(-1), piso(L + 1)], sube = yb - altoAlero(BARRIO, x, L + 0.31);
  assert.ok(Math.abs(ya - altoAlero(BARRIO, x, 0)) < AJUSTES.vertical.apoyo && sube > -0.3 && sube < 2, `${sube}`);
  const ida = seguir(BARRIO, t, en(-1, -1, ya), [[-0.31, -0.2], [-0.31, 0.3], [L + 0.25, 0.3]]).j;
  if (sube > AJUSTES.vertical.apoyo) {
   const b = bordeDelante(BARRIO, ida.p, ida.y, Math.atan2(-t.normal[0], -t.normal[1]))!;
   assert.ok(b, t.edificio);
   cerca(treparBorde(BARRIO, b).fin.y, yb);
  } else cerca(seguir(BARRIO, t, ida, [[L + 0.31, 0.3], [L + 0.31, -0.2], [L + 1, -1]]).j.y, yb);
  cerca(seguir(BARRIO, t, en(L + 1, -1, yb), [[L + 0.31, -0.3], [L + 0.31, 0.27], [0, 0.3], [-0.31, 0.3], [-0.31, -0.2], [-1, -1]]).j.y, ya);
  const cae = hastaCaer(BARRIO, en(L / 2, 0.3, altoAlero(BARRIO, x, L / 2)), ir([t.normal[0], t.normal[1]])).j;
  assert.equal(porCaida(cae), 'muerto');
 }
});
test('Bajo los aleros, a pie de calle nada cambia', () => {
 const sin: Mundo = { ...BARRIO, aleros: undefined };
 for (const x of BARRIO.aleros!) for (let s = x.s0; s < x.s1; s += 0.3) for (const fuera of [0.1, 0.3, 0.45, 0.8]) {
  const p = enTramo(x.tramo, s, fuera), y = alturaSuelo(sin, p);
  assert.equal(libre(BARRIO, p, true, y), libre(sin, p));
  assert.equal(alturaPiso(BARRIO, p, y), y);
  assert.deepEqual(moverCuerpo(BARRIO, p, [0.3, -0.2], y), moverCuerpo(sin, p, [0.3, -0.2]));
 }
});
test('Las cornisas: un solo dibujo de pocas caras, a ras de donde se pisa', () => {
 const d = new Cornisas(BARRIO), g = d.malla.geometry.getAttribute('position'), n = g.count / 3;
 assert.ok(n > 60 && n < 300, `${n} triángulos`);
 const de = (x: Alero) => Math.max(...Array.from({ length: g.count }, (_, k) => [g.getX(k), g.getY(k), g.getZ(k)]).filter(([px, , pz]) => Math.hypot(px - enTramo(x.tramo, x.s0, 0)[0], pz - enTramo(x.tramo, x.s0, 0)[1]) < 0.01).map(q => q[1]));
 for (const x of BARRIO.aleros!) assert.ok(Math.abs(de(x) - altoAlero(BARRIO, x, x.s0)) < 1e-3);
 // El filo amarillo dobla la esquina: en cada punta llega hasta la pared.
 const c = d.malla.geometry.getAttribute('color'), amarillo = new THREE.Color(AMARILLO);
 for (const x of BARRIO.aleros!) for (const s of [x.s0, x.s1]) {
  const [px, pz] = enTramo(x.tramo, s, 0);
  assert.ok(Array.from({ length: g.count }, (_, k) => k).some(k => Math.hypot(g.getX(k) - px, g.getZ(k) - pz) < 0.01 && Math.abs(c.getX(k) - amarillo.r) + Math.abs(c.getY(k) - amarillo.g) + Math.abs(c.getZ(k) - amarillo.b) < 1e-3), `${x.tramo.edificio}, ${s}`);
 }
 d.dispose();
});

// ---------- la policía sube ----------

const { policia: POLI, vertical: ALTO } = AJUSTES, planos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
type Blanco = { p: Punto; y: number; v?: Punto };
/** Uno de 16 m con escalera en la fachada que da a z = 40 y, pegado a él, otro de `alto`. */
function conVecino(alto = 17.5) {
 const { t } = conEscalera(), w = crearMundo({ ...ZONA, edificios: [casa('alto', 16), caja4('vecino', 60, 50, 75, 60, alto)] }), e = crearEscalera(w, t, 5)!;
 w.escaleras = [e];
 return { w, e, arriba: e.yArriba };
}
/** Dos policías que bajan de un coche parado en `coche`, y quien está en `j`, a la vista de ellos hasta entonces. */
function dePatrulla(w: Mundo, j: Blanco, coche: Punto = [55, 40]) {
 const x = new Persecucion(w, j.p, POLI, true, j.y);
 x.mirar(j.p, 0, true, j.y);
 x.bajar({ p: coche, rumbo: Math.PI / 2 }, [], null, [1, 2]);
 return x;
}
/** En el tejado, o en la escalera. */
const bienPuesto = (w: Mundo, a: Jugador & { sube?: Subida }) => a.sube !== undefined || !sobreLaCalle(w, a.p, a.y) || !!edificioBajo(w, a.p, a.y);
/** Persigue `s` segundos como mucho a quien está donde diga `donde`. En cada paso, además de lo que mire `cada`, nadie anda por el aire. */
function perseguir(w: Mundo, x: Persecucion, s: number, donde: (t: number) => Blanco, cada: (t: number) => void = () => {}) {
 for (let t = 0; t < s; t += 0.05) {
  const { p, y, v } = donde(t), r = x.avanzar(0.05, p, v ?? [0, 0], y);
  x.agentes.forEach((a, k) => assert.ok(bienPuesto(w, a), `el ${k}, en el aire en ${a.p} a ${a.y}, a los ${t.toFixed(2)} s`));
  cada(t);
  if (r) return { r, t };
 }
 return { r: null, t: s };
}
/** Vuelven al coche. Devuelve lo que tardan. */
function volver(w: Mundo, x: Persecucion, max = 90) {
 let t = 0;
 for (; t < max && !x.volver(0.05); t += 0.05) x.agentes.forEach(a => assert.ok(bienPuesto(w, a), `${a.p} a ${a.y}`));
 return t;
}

test('Policía: va al pie de la escalera, sube en lo que tarda el jugador y lo coge arriba', () => {
 const { w, e, arriba } = conVecino(), j = { p: [55, 57] as Punto, y: arriba }, x = dePatrulla(w, { p: [55, 50.5], y: arriba });
 let entra = 0, sale = 0, pie: Punto | null = null;
 const { r } = perseguir(w, x, POLI.maximo, () => j, t => {
  const a = x.agentes[0];
  if (a.sube && !entra) { entra = t; pie = a.p; }
  if (entra && !sale && !a.sube) sale = t;
 });
 assert.equal(r, 'atrapado');
 assert.ok(entra > 0 && planos(pie!, e.pie) < 1, `entra a los ${entra} s por ${pie}`);
 assert.ok(Math.abs(sale - entra - 16 / ALTO.sube) < 0.2, `${sale - entra} s`);
 assert.ok(x.agentes.some(a => Math.abs(a.y - arriba) < 1e-9 && planos(a.p, j.p) < POLI.alcance));
});
test('Policía: arriba trepa un borde de 1,5 m en lo que tarda una reja, y lo coge en el otro tejado', () => {
 const { w, arriba } = conVecino(), j = { p: [70, 55] as Punto, y: arriba + 1.5 }, x = dePatrulla(w, { p: [55, 50.5], y: arriba });
 let trepa = 0;
 const { r } = perseguir(w, x, POLI.maximo, () => j, () => { if (x.agentes[0].trepa !== undefined) trepa += 0.05; });
 assert.equal(r, 'atrapado');
 assert.ok(Math.abs(trepa - AJUSTES.sigilo.trepar) < 0.1, `${trepa} s`);
});
test('Policía: un borde de más de 2 m no lo sube, y se queda en su tejado', () => {
 const { w, arriba } = conVecino(18.2), j = { p: [62, 55] as Punto, y: arriba + 2.2 }, x = dePatrulla(w, { p: [55, 50.5], y: arriba });
 const { r } = perseguir(w, x, POLI.maximo + 5, () => j);
 assert.equal(r, 'perdido');
 assert.ok(x.agentes.every(a => a.y <= arriba + 1e-9));
});
test('Policía: mientras sube ni ve ni coge, y que nadie te vea entonces no cuenta para perderlos', () => {
 const { w, arriba } = conVecino(), x = dePatrulla(w, { p: [55, 50.5], y: arriba });
 let enella = 0;
 // Se le pone al lado, a su misma altura, mientras los dos suben.
 const { r } = perseguir(w, x, 14, () => { const a = x.agentes.find(q => q.sube); return a && x.agentes.every(q => q.sube) ? { p: a.p, y: a.y } : { p: [55, 50.5], y: arriba }; }, () => { if (x.agentes.every(q => q.sube)) enella += 0.05; });
 assert.ok(enella > POLI.sinVerte, `${enella} s los dos en ella`);
 assert.notEqual(r, 'perdido');
});
test('Policía: los dos suben, uno detrás de otro y sin atravesarse', () => {
 const { w, arriba } = conVecino(), x = dePatrulla(w, { p: [55, 50.5], y: arriba });
 let juntos = 0, cerca2 = Infinity;
 perseguir(w, x, 16, () => ({ p: [55, 59], y: arriba }), () => {
  const [a, b] = x.agentes;
  if (a.sube && b.sube) { juntos++; cerca2 = Math.min(cerca2, Math.hypot(planos(a.p, b.p), a.y - b.y)); }
 });
 assert.ok(juntos > 20, `${juntos}`);
 assert.ok(cerca2 > 1.8, `a ${cerca2} m`);
});
test('Policía: a quien está en un tejado sin escalera lo esperan al pie, quietos, y acaba porque no lo ven', () => {
 const w = crearMundo({ ...ZONA, edificios: [casa('solo', 16)] }), x = dePatrulla(w, { p: [55, 50.5], y: BASE + 16 });
 const { r, t } = perseguir(w, x, 60, k => (k < 6 ? { p: [55, 50.3], y: BASE + 16 } : { p: [55, 56], y: BASE + 16 }));
 assert.equal(r, 'perdido');
 assert.ok(x.sinVerte >= POLI.sinVerte && t < 6 + POLI.sinVerte + 0.5, `${t} s`);
 for (const a of x.agentes) assert.ok(!sobreLaCalle(w, a.p, a.y) && a.p[1] < 50 && a.p[1] > 47 && Math.hypot(...a.v) < 0.01, `${a.p}, a ${a.v}`);
});
test('Policía: a quien está a la vista en el borde de un tejado sin escalera lo esperan al pie, quietos y sin rodeos, hasta el máximo', () => {
 const w = crearMundo({ ...ZONA, edificios: [casa('solo', 16)] }), j = { p: [55, 50.3] as Punto, y: BASE + 16 }, x = dePatrulla(w, j);
 const { r, t } = perseguir(w, x, 60, () => j, k => {
  assert.ok(x.sinVerte < 0.5, `${x.sinVerte} s sin verlo`);
  for (const a of x.agentes) {
   assert.ok(!a.sube && a.trepa === undefined && a.y < BASE + 0.1);
   if (k > 6) assert.ok(Math.hypot(...a.v) < 0.01 && a.p[1] < 50 && a.p[1] > 47, `${a.p}, a ${a.v}, a los ${k} s`);
  }
 });
 assert.equal(r, 'perdido');
 assert.ok(Math.abs(t - POLI.maximo) < 0.11, `${t} s`);
});
test('Policía: de esperar al pie de un tejado sin escalera salen derechos, a la calle o a la escalera del de al lado', () => {
 const { t: fachada } = conEscalera(), w = crearMundo({ ...ZONA, edificios: [casa('alto', 16), caja4('solo', 70, 50, 80, 60, 16)] }), e = crearEscalera(w, fachada, 5)!;
 w.escaleras = [e];
 for (const [va, hacia] of [[{ p: [75, 25], y: BASE }, [75, 25]], [pasoSubida({ e, sube: true, t: 4 }, 0), e.pie]] as [Blanco, Punto][]) {
  const x = dePatrulla(w, { p: [75, 50.3], y: BASE + 16 }, [75, 40]);
  perseguir(w, x, 8, () => ({ p: [75, 50.3], y: BASE + 16 }));
  const antes = x.agentes.map(a => a.p);
  assert.ok(antes.every(p => p[1] > 47 && p[1] < 50));
  perseguir(w, x, 1, () => va);
  x.agentes.forEach((a, k) => assert.ok(planos(antes[k], hacia) - planos(a.p, hacia) > planos(a.p, antes[k]) * 0.95 && planos(a.p, antes[k]) > 4, `el ${k}, de ${antes[k]} a ${a.p}`));
 }
});
test('Policía: si dejas lo alto con ellos en la escalera, los segundos sin verte cuentan desde que pisas la calle', () => {
 const { w, arriba } = conVecino(), x = dePatrulla(w, { p: [55, 58], y: arriba }, [40, 40]);
 let salta = -1, pisa = -1, antes = 0;
 const { r, t } = perseguir(w, x, 60, k => {
  if (salta < 0 && x.agentes.every(a => a.sube)) { salta = k; antes = x.sinVerte; }
  if (salta < 0) return { p: [55, 58], y: arriba };
  const y = Math.max(BASE, arriba - 5 * (k - salta) ** 2);
  if (y === BASE && pisa < 0) pisa = k;
  return { p: [58, 46.5], y };
 });
 assert.ok(antes > 1, `llevaban ${antes} s sin verlo`);
 assert.ok(r !== 'perdido' || t - pisa >= POLI.sinVerte - 0.051, `${r}, a los ${t - pisa} s de pisar la calle`);
 assert.ok(t - pisa < POLI.sinVerte + 0.2);
});
test('Policía: si te ven tirarte a la calle, el que ya subía da media vuelta y vuelve a por ti', () => {
 const { w, arriba } = conVecino(), x = dePatrulla(w, { p: [55, 50.5], y: arriba });
 let salta = false, alto = 0;
 const { r } = perseguir(w, x, 30, () => { salta ||= (x.agentes[0].sube?.t ?? 0) > 1.4 && !x.agentes[1].sube; return salta ? { p: [40, 25], y: BASE } : { p: [55, 50.5], y: arriba }; }, () => { alto = Math.max(alto, x.agentes[0].y); });
 assert.ok(salta && alto > BASE + 1.5 && alto < BASE + 8, `${alto}`);
 assert.equal(r, 'atrapado');
 assert.ok(x.agentes.every(a => a.y < BASE + 0.1));
});
test('Policía: si te tiras sin que te vean, siguen subiendo, te pierden y bajan', () => {
 const { w, arriba } = conVecino(), x = dePatrulla(w, { p: [55, 50.5], y: arriba });
 const { r, t } = perseguir(w, x, 60, k => (k < 6 ? { p: [59, 59], y: arriba } : { p: [120, 120], y: BASE }));
 assert.equal(r, 'perdido');
 assert.ok(t < 6 + POLI.sinVerte + 0.2, `${t} s: en la calle ya cuenta`);
 assert.ok(x.agentes.some(a => a.sube));
 assert.ok(volver(w, x) < 40);
 assert.equal(x.agentes.length, 0);
});
test('Policía: si lo pierden arriba, bajan por la escalera y vuelven al coche; ninguno se queda en el tejado', () => {
 const { w, arriba } = conVecino(), x = dePatrulla(w, { p: [55, 50.5], y: arriba });
 let yendo = true;
 const { r } = perseguir(w, x, 60, () => { yendo &&= !x.agentes.every(a => a.y === arriba); return yendo ? { p: [59, 59], y: arriba } : { p: [150, 100], y: BASE }; });
 assert.equal(r, 'perdido');
 assert.ok(x.agentes.some(a => sobreLaCalle(w, a.p, a.y)));
 let bajan = 0;
 for (let t = 0; t < 60 && !x.volver(0.05); t += 0.05) { bajan = Math.max(bajan, x.agentes.filter(a => a.sube && !a.sube.sube).length); x.agentes.forEach(a => assert.ok(bienPuesto(w, a))); }
 assert.ok(bajan > 0);
 assert.equal(x.agentes.length, 0);
});
test('Policía: por un alero no pasa', () => {
 const { t } = conEscalera(), alto = caja4('medio', 60, 50, 70, 60, 24), w = crearMundo({ ...ZONA, edificios: [casa('alto', 16), alto, caja4('otro', 70, 50, 80, 60, 16)] }), e = crearEscalera(w, t, 5)!;
 w.escaleras = [e];
 ponerAleros(w, tramos(alto, w.terreno), [{ edificio: 'medio', tramo: 0, s0: 0, s1: 10, y: 16 }]);
 const x = dePatrulla(w, { p: [55, 50.5], y: e.yArriba });
 // Espera a que suban, y se va por él al tejado de enfrente, donde se le ve desde el borde.
 let desde = Infinity;
 const { r } = perseguir(w, x, 60, k => {
  if (desde === Infinity && x.agentes.every(a => a.y === e.yArriba)) desde = k;
  const s = Math.min(1, Math.max(0, k - desde) / 6);
  return desde === Infinity ? { p: [50.6, 59.4], y: e.yArriba } : s < 0.05 ? { p: [59.6, 49.7], y: e.yArriba } : { p: [60 + 11 * s, s < 1 ? 49.7 : 51], y: e.yArriba };
 }, () => x.agentes.forEach(a => assert.ok(a.p[0] < 60.1, `${a.p}`)));
 assert.equal(r, 'perdido');
});
test('Policía: por mucho que corras por el borde o saltes de un tejado a otro, nunca sale de uno al vacío', () => {
 const { w, arriba } = conVecino(), r = azar(5);
 for (let vez = 0; vez < 12; vez++) {
  const x = dePatrulla(w, { p: [55, 50.5], y: arriba });
  let j: Blanco = { p: [55, 55], y: arriba }, meta: Punto = [55, 55], subidos = false;
  // En cuanto suben, da vueltas por fuera del borde: detrás de él se irían al vacío.
  perseguir(w, x, 30, () => {
   subidos ||= x.agentes.some(a => a.y === arriba);
   if (subidos && planos(j.p, meta) < 0.5) meta = [48 + 29 * r(), 48 + 14 * r()];
   const d = planos(j.p, meta) || 1, v: Punto = subidos ? [((meta[0] - j.p[0]) / d) * 7.5, ((meta[1] - j.p[1]) / d) * 7.5] : [0, 0];
   return j = { p: [j.p[0] + v[0] * 0.05, j.p[1] + v[1] * 0.05], y: arriba + 1, v };
  });
 }
});
test('Policía: en moto, la deja al pie y sube andando; al volver, la recoge', () => {
 const { w, arriba } = conVecino(), x = new Persecucion(w, [55, 50.5], POLI, true, arriba), motos = [{ p: [20, 40] as Punto, rumbo: Math.PI / 2 }, { p: [17, 40] as Punto, rumbo: Math.PI / 2 }];
 x.mirar([55, 50.5], 0, true, arriba);
 x.bajar(motos[0], [], motos, [1, 2]);
 let sube = false;
 const { r } = perseguir(w, x, POLI.maximo, () => ({ p: [55, sube ? 57 : 50.5], y: arriba }), () => x.agentes.forEach(a => { sube ||= !!a.sube; assert.ok(!a.sube || !a.moto!.montada); }));
 assert.equal(r, 'atrapado');
 const subio = x.agentes.find(a => a.y === arriba)!;
 assert.ok(planos(subio.moto!.p, [55, 49]) < 8 && !subio.moto!.montada, `${subio.moto!.p}`);
 let monta = false;
 for (let t = 0; t < 90 && !x.volver(0.05); t += 0.05) monta ||= x.agentes.every(a => a.moto?.montada);
 assert.ok(monta); assert.equal(x.agentes.length, 0);
});
test('Policía: arriba lo reducen sin que nadie se ponga en el aire; el que no ha llegado no le pega', () => {
 const { w, arriba } = conVecino(), j: Blanco = { p: [50.3, 50.3], y: arriba }, x = dePatrulla(w, { p: [55, 50.5], y: arriba });
 assert.equal(perseguir(w, x, POLI.maximo, () => j).r, 'atrapado');
 let golpes = 0;
 for (let t = 0; t < AJUSTES.detencion; t += 0.05) {
  x.reducir(0.05, j.p);
  for (const a of x.agentes) { assert.ok(bienPuesto(w, a), `${a.p}`); if (a.golpe > 0.9) { golpes++; assert.ok(Math.abs(a.y - arriba) < 0.01 && planos(a.p, j.p) < 1.3, `${a.p} a ${a.y}`); } }
 }
 assert.ok(golpes > 0);
 assert.ok(volver(w, x) < 60);
});
test('Policía: el vigilante de un recinto no sube, y bajo tierra no hay escaleras que valgan', () => {
 const { w, arriba } = conVecino();
 for (const [m2, trepan] of [[w, false], [{ ...w, techo: () => 100 }, true]] as [Mundo, boolean][]) {
  const x = new Persecucion(m2, [55, 50.5], POLI, trepan, arriba);
  x.desde(crearJugador(m2, [55, 48], 0));
  for (let t = 0; t < 15; t += 0.05) { x.avanzar(0.05, [55, 56], [0, 0], arriba); assert.ok(!x.agentes[0].sube); }
 }
});
test('Policía: en la calle, con las escaleras puestas y sabiendo las alturas, corre exactamente igual', () => {
 const r = azar(11), con = { ...BARRIO }, sin: Mundo = { ...BARRIO, escaleras: undefined, aleros: undefined };
 assert.equal(con.escaleras!.length, 18);
 for (const e of con.escaleras!) for (let vez = 0; vez < 3; vez++) {
  const cerca2 = () => { for (;;) { const q: Punto = [e.pie[0] + 30 * (r() - 0.5), e.pie[1] + 30 * (r() - 0.5)]; if (libre(sin, q)) return q; } };
  const de = cerca2(), el = cerca2(), meta = cerca2(), x = new Persecucion(sin, de), y = new Persecucion(con, de, POLI, true, alturaSuelo(con, de));
  x.desde(crearJugador(sin, el, 0)); y.desde(crearJugador(con, el, 0));
  let j = crearJugador(sin, de, 0);
  for (let t = 0; t < 12; t += 0.05) {
   const d = planos(j.p, meta) || 1;
   j = pasoJugador(sin, j, { dir: d < 0.5 ? [0, 0] : [(meta[0] - j.p[0]) / d, (meta[1] - j.p[1]) / d], corre: true, saltar: false }, 0.05);
   const a = x.avanzar(0.05, j.p, j.v), b = y.avanzar(0.05, j.p, j.v, j.y);
   assert.equal(a, b);
   assert.deepEqual([x.agentes[0].p, x.agentes[0].y, x.sinVerte], [y.agentes[0].p, y.agentes[0].y, y.sinVerte]);
   if (a) break;
  }
 }
});

test('Policía: aunque te pierdan de vista en la escalera suben, y arriba adivinan hacia dónde echaste a andar', () => {
 // Detrás de una caseta de 3 m: desde lo alto de la escalera no se le ve.
 const { t } = conEscalera(), w = crearMundo({ ...ZONA, edificios: [caja4('largo', 50, 50, 90, 60, 16), caja4('caseta', 58, 50, 62, 57, 19)] }), e = crearEscalera(w, { ...t, edificio: 'largo' }, 5)!;
 w.escaleras = [e];
 const x = dePatrulla(w, { p: e.pie, y: e.yPie }, [20, 40]), sube: Subida = { e, sube: true, t: 0 };
 let j: Blanco = { p: e.pie, y: e.yPie }, fuera = false, vueltas = 0, antes = true;
 const camino: Punto[] = [[55, 58.5], [70, 58.5]];
 const { r } = perseguir(w, x, POLI.maximo, () => {
  if (!fuera) { const q = pasoSubida(sube, 0.05); fuera = q.acaba; return j = q; }
  const q = camino[0], d = q ? planos(j.p, q) : 0;
  if (q && d < 0.31) camino.shift(); else if (q) j = { p: [j.p[0] + ((q[0] - j.p[0]) / d) * 0.3, j.p[1] + ((q[1] - j.p[1]) / d) * 0.3], y: e.yArriba };
  return j;
 }, () => { const s = x.agentes[0].sube; if (s) { if (s.sube !== antes) vueltas++; antes = s.sube; } });
 assert.equal(r, 'atrapado');
 assert.equal(vueltas, 0, 'sin subir y bajar una y otra vez');
});
test('Policía: en las dieciocho escaleras de verdad, a quien sube y echa a correr por los tejados lo siguen hasta arriba, sin salirse, y luego bajan todos', () => {
 const r = azar(3), alto = (p: Punto) => alturaPiso(BARRIO, p, Infinity);
 let cogidos = 0;
 for (const e of BARRIO.escaleras!) {
  const x = dePatrulla(BARRIO, { p: e.pie, y: e.yPie }, puntoDeAcera(BARRIO, enTramo(e.tramo, e.s, 1.5))!), sube: Subida = { e, sube: true, t: 1 };
  let j = encima(BARRIO, e.arriba, e.yArriba), fuera = false, hacia = r() * 7;
  const { r: fin } = perseguir(BARRIO, x, POLI.maximo, () => {
   if (!fuera) { const q = pasoSubida(sube, 0.05); fuera = q.acaba; return q; }
   // Anda sin rumbo por el tejado; de él no se cae.
   const q = pasoJugador(BARRIO, j, ir([Math.sin(hacia), Math.cos(hacia)]), 0.05);
   if (q.estado === 'suelo' && q.y === alto(q.p) && Math.abs(q.y - j.y) < 0.3 && planos(q.p, j.p) > 0.01) j = q; else { hacia = r() * 7; j = { ...j, v: [0, 0] }; }
   return j;
  });
  if (fin === 'atrapado') cogidos++;
  assert.ok(volver(BARRIO, x) < 60, e.tramo.edificio);
  assert.equal(x.agentes.length, 0);
 }
 assert.ok(cogidos >= 6, `${cogidos} de 8`);
});

/** Una patrulla con la ruta por la calle de z = 40, ya persiguiendo a quien está en `j`. */
function saleLaPatrulla(w: Mundo, j: Blanco) {
 const x = new Patrulla(w, () => ({ puntos: [[-20, 40], [130, 40]], largo: 150, cruce: 75 }), () => 0);
 assert.equal(x.llamar(j.p, j.y), true);
 const paso = (q: Blanco & { caido?: boolean }) => x.avanzar(0.05, { v: [0, 0], creando: false, ...q });
 for (let t = 0; t < 30 && x.estado.fase !== 'persecucion'; t += 0.05) paso(j);
 assert.equal(x.estado.fase, 'persecucion');
 return { x, paso };
}
test('Patrulla: a quien llaman desde el centro de una azotea, donde no se le ve, van a buscarlo arriba; y al acabar no queda nadie', () => {
 const { w, arriba } = conVecino(), j: Blanco = { p: [55, 59], y: arriba }, { x, paso } = saleLaPatrulla(w, j);
 let fin: string[] = [];
 for (let t = 0; t < 30 && !fin.length; t += 0.05) { fin = paso(j).filter(s => s === 'atrapado' || s === 'escapas'); assert.ok(x.estado.agentes.length === 2); }
 assert.deepEqual(fin, ['atrapado']);
 for (let t = 0; t < 120 && !x.libreDelTodo; t += 0.05) paso({ p: [120, 120], y: BASE });
 assert.equal(x.libreDelTodo, true);
});
test('Patrulla: si te mueres con ellos arriba, bajan y se van; y a quien sube o está arriba no se le presta a nadie', () => {
 const { w, arriba } = conVecino(), j: Blanco = { p: [59, 59], y: arriba }, { x, paso } = saleLaPatrulla(w, j);
 for (let t = 0; t < 20 && !x.estado.agentes[0].sube; t += 0.05) paso(j);
 assert.ok(x.estado.agentes[0].sube);
 assert.equal(fotoPolicia(x.estado, p => alturaSuelo(w, p))!.polis[0].gesto, 'corre', 'así lo ven los demás, por los peldaños');
 assert.equal(x.ceder(x.estado.agentes[0].poli!), null);
 assert.equal(x.tumbar(0, [0, 4]), false);
 x.abandonar();
 for (let t = 0; t < 120 && !x.libreDelTodo; t += 0.05) { paso({ p: [120, 120], y: BASE }); x.estado.agentes.forEach(a => assert.ok(bienPuesto(w, a))); }
 assert.equal(x.libreDelTodo, true);
});
test('Patrulla: el secreta y el que te echa otro jugador también suben, y bajan antes de irse', () => {
 const { w, arriba } = conVecino(), el = crearJugador(w, [55, 47], 0);
 for (const secreta of [true, false]) {
  const x = new Patrulla(w, () => null, () => 0);
  assert.ok(secreta ? x.secreta(el, [55, 50.5], arriba) : x.prestar(el, 7, [55, 50.5], null, arriba));
  let subio = false, suelto = null;
  for (let t = 0; t < 10; t += 0.05) { x.avanzar(0.05, { p: [59, 59], y: arriba, v: [0, 0], creando: false }); subio ||= !!x.estado.agentes[0]?.sube; }
  assert.ok(subio);
  x.abandonar();
  for (let t = 0; t < 90 && !x.libreDelTodo; t += 0.05) { x.avanzar(0.05, { p: [120, 120], y: BASE, v: [0, 0], creando: false }); x.estado.agentes.forEach(a => assert.ok(bienPuesto(w, a))); }
  assert.equal(x.libreDelTodo, true);
  if (secreta) { suelto = x.soltar(); assert.ok(suelto && !suelto.sube && !sobreLaCalle(w, suelto.p, suelto.y) && libre(w, suelto.p)); }
 }
});

test('Una caída mortal gana a la detención: no te cogen en el último metro y medio, y te matas', () => {
 const { w, arriba } = conVecino(), { x } = saleLaPatrulla(w, { p: [59, 48], y: BASE });
 const vuela = (de: number) => { let j: Jugador = { ...encima(w, [59, 49.4], de), estado: 'aire', cima: de, deAlto: true }; while (j.y > BASE + 1) j = pasoJugador(w, j, QUIETO, 1 / 120); return j; };
 const mata = vuela(arriba), cojea = vuela(BASE + 5);
 assert.equal(caidaMortalEnCurso(w, mata), true);
 assert.equal(caidaMortalEnCurso(w, cojea), false);
 assert.equal(caidaMortalEnCurso(w, { ...mata, deAlto: false }), false, 'un salto en la calle');
 assert.equal(caidaMortalEnCurso(w, { ...mata, estado: 'suelo' }), false);
 assert.equal(caidaMortalEnCurso({ ...w, techo: () => 100 }, mata), false, 'bajo tierra');
 // Con los policías encima.
 const paso = (j: Jugador) => x.avanzar(0.05, { p: j.p, y: j.y, v: [0, 0], creando: false, caido: caidaMortalEnCurso(w, j) });
 for (let t = 0; t < 3; t += 0.05) assert.ok(!paso(mata).includes('atrapado'));
 assert.ok(Math.min(...x.estado.agentes.map(a => planos(a.p, mata.p))) < POLI.alcance);
 assert.equal(x.estado.fase, 'persecucion');
 assert.ok(paso(cojea).includes('atrapado'), 'si no mata, sí');
});

test('Tráfico: desde un tejado no aparecen ni se esfuman coches a la vista; en la calle, los mismos de siempre', () => {
 // Una casa de 16 m y, delante, una fila baja que desde la calle tapa los carriles de z = 100.
 const zona: Zona = { ...ZONA, limite: [[-250, -250], [250, -250], [250, 250], [-250, 250], [-250, -250]], edificios: [caja4('alto', 0, 50, 10, 60, 16), caja4('bajo', -200, 70, 200, 75, 4)], calles: [{ ...ZONA.calles[0], eje: [[-300, 100], [300, 100]] }], aceras: [] };
 const w = crearMundo(zona), carriles = crearCarriles(zona, w), p: Punto = [5, 59.5], y = BASE + 16;
 assert.ok(carriles.length > 0);
 /** Los que aparecen o se quitan a la vista de unos ojos en `p` a la altura `ojos`. */
 const vistos = (sabe?: number) => {
  const x = new Trafico(w, carriles, azar(9)), a = AJUSTES.trafico;
  let antes = new Map<number, Punto>(), n = 0;
  for (let t = 0; t < 120; t += 0.05) {
   x.avanzar(0.05, { p, y: sabe, segundos: 5 });
   const hay = new Map(x.coches.map(c => [c.id, c.p] as [number, Punto]));
   for (const [id, q] of [...hay].filter(([k]) => !antes.has(k)).concat([...antes].filter(([k]) => !hay.has(k)))) if (id >= 0 && planos(p, q) < Math.min(a.niebla, a.lejos) - 5 && seVe(w, p, q, 500, y, alturaSuelo(w, q))) n++;
   antes = hay;
  }
  return n;
 };
 assert.ok(vistos() > 0, 'sin la altura, sí');
 assert.equal(vistos(y), 0);
 const lista = (sabe?: number) => { const x = new Trafico(w, carriles, azar(4)), q: Punto = [5, 40]; for (let t = 0; t < 60; t += 0.05) x.avanzar(0.05, { p: q, y: sabe, segundos: 5 }); return x.coches.map(c => [c.id, c.p, c.velocidad]); };
 assert.deepEqual(lista(alturaSuelo(w, [5, 40])), lista());
});

// ---------- pintar por niveles ----------
const enPared = (id: string, y: number, mas: Partial<Pieza> = {}): Pieza => ({ id, edificio: 'alto', tramo: 0, s: 5, y, ancho: 2, alto: 1.5, fecha: '', trazos: [], ...mas });
const zonaEn = (w: Mundo, nivel: number, piezas: Pieza[] = [], x = 55) => {
 const r = zonaParaPintar(w, [x, 48], piezas, undefined, 0, false, nivel);
 assert.ok(typeof r !== 'string', `nivel ${nivel}: ${r}`);
 return r;
};
test('nivelesDe: los que caben enteros bajo el tejado', () => {
 for (const [altura, cuantos] of [[1.9, 0], [2, 1], [5.1, 1], [5.2, 2], [9.6, 3], [12, 4], [16, 5]]) assert.equal(nivelesDe(conEscalera(altura).t, 5), cuantos, `${altura} m`);
});
test('Niveles: cada uno 3,2 m más arriba, hasta el tejado y sin pasarlo', () => {
 const { w, t } = conEscalera(), n = nivelesDe(t, 5);
 w.escaleras = undefined;
 const minima = zonaParaPintar(w, [55, 48], [], undefined, 0, true, 2);
 assert.ok(typeof minima !== 'string'); cerca(minima.sitio.y, 7.65); assert.deepEqual(medidas(minima.sitio), { ancho: 2, alto: 1.5 });
 for (let k = 0; k < n; k++) {
  const { sitio } = zonaEn(w, k), { ancho, alto } = medidas(sitio);
  cerca(sitio.y - alto / 2, 0.5 + 3.2 * k);
  assert.ok(sitio.y + alto / 2 <= 16 + 1e-9 && ancho === 3 && alto === 1.9, `nivel ${k}: ${ancho} × ${alto}`);
 }
 assert.equal(zonaParaPintar(w, [55, 48], [], undefined, 0, false, n), 'no-cabe');
 // En el último, la zona crece solo hasta el tejado.
 const justo = conEscalera(8.6).w;
 justo.escaleras = undefined;
 cerca(medidas(zonaEn(justo, 2).sitio).alto, 1.7);
});
test('Niveles: ni se retoma ni estrecha lo que está en otro', () => {
 const { w } = conEscalera(), abajo = enPared('ga', 1.25), arriba = enPared('gb', 7.65);
 w.escaleras = undefined;
 const nueva = zonaEn(w, 2, [abajo]);
 assert.equal(nueva.pieza, null); assert.deepEqual(nueva.sitio, zonaEn(w, 2).sitio); cerca(nueva.sitio.y - medidas(nueva.sitio).alto / 2, 6.9);
 assert.equal(zonaEn(w, 0, [arriba]).pieza, null);
 assert.deepEqual(zonaEn(w, 0, [arriba]), zonaEn(w, 0));
 const otra = zonaEn(w, 2, [abajo, arriba]);
 assert.equal(otra.pieza, arriba); assert.equal(otra.sitio.y, 7.65);
 // Las de al lado: con una a cada lado en el nivel 2, el 0 sale entero y el 2 se queda entre ellas.
 const lados = [enPared('gc', 7.65, { s: 2.8 }), enPared('gd', 7.65, { s: 7.2 })];
 assert.deepEqual(zonaEn(w, 0, lados), zonaEn(w, 0));
 const entre = zonaEn(w, 2, lados);
 assert.equal(entre.pieza, null); assert.ok(medidas(entre.sitio).ancho < 2.6, `${medidas(entre.sitio).ancho}`);
});
test('Niveles: el boceto, 2 × 1,5 m, y quePintar lo lleva', () => {
 const { w } = conEscalera(), media = enPared('ga', 1.25);
 w.escaleras = undefined;
 const r = zonaParaBoceto(w, [55, 48], [media], undefined, 0, 2);
 assert.ok(typeof r !== 'string' && r.pieza === null); assert.deepEqual(medidas(r.sitio), { ancho: 2, alto: 1.5 }); cerca(r.sitio.y, 7.65);
 const que = (boceto: boolean, nivel?: number) => { const q = quePintar(w, { p: [55, 48], rumbo: 0 }, [media], new Set(['ga']), boceto, undefined, nivel); assert.ok(typeof q !== 'string'); return [q.que, q.pieza?.id ?? null, Math.round((q.sitio.y - medidas(q.sitio).alto / 2) * 100) / 100]; };
 assert.deepEqual([que(true), que(true, 0), que(true, 2), que(false, 2)], [['retomar', 'ga', 0.5], ['retomar', 'ga', 0.5], ['boceto', null, 6.9], ['mano', null, 6.9]]);
});
test('Niveles: la franja de la escalera no se pinta en ninguno', () => {
 const { w, e, t } = conEscalera(), medio = AJUSTES.vertical.anchoEscalera[e.tipo] / 2;
 for (let nivel = 0; nivel < nivelesDe(t, e.s); nivel++) {
  let zonas = 0;
  for (let x = 50.2; x < 60; x += 0.4) {
   const r = zonaParaPintar(w, [x, 48], [], undefined, 0, false, nivel);
   if (typeof r === 'string') continue;
   zonas++;
   assert.ok(Math.abs(r.sitio.s - e.s) >= medio + medidas(r.sitio).ancho / 2 - 1e-9, `nivel ${nivel}, desde ${x}: ${r.sitio.s}`);
  }
  assert.ok(zonas > 20, `nivel ${nivel}: ${zonas}`);
 }
});

// ---------- el rapel ----------

/** El tramo de `e` que da a z = 40 (hacia −z). */
const alSur = (w: Mundo, e: Edificio): Tramo => tramos(e, w.terreno).find(t => t.normal[1] < -0.9)!;
const HACIA_SUR = Math.PI; // el rumbo de quien se asoma por ese lado
/** Arriba, a `dentro` metros de la fachada sur de `e`, mirando hacia fuera. */
function asomado(w: Mundo, e: Edificio, s = 5, dentro = 0.6) {
 const t = alSur(w, e);
 return anclajeAMano(w, enTramo(t, s, -dentro), BASE + e.altura, HACIA_SUR);
}
const ALTO16 = casa('alto', 16), W16 = crearMundo({ ...ZONA, edificios: [ALTO16] });
/** Deja la orden hasta que se pare en un nivel, en pasos de 0,1 s. Devuelve dónde y cuánto ha tardado. */
function moverRapel(r: Rapel, orden: -1 | 1): { r: Rapel; t: number } {
 let t = 0;
 do { r = pasoRapel(r, t ? 0 : orden, 0.1); t += 0.1; } while (r.va !== null && t < 30);
 return { r, t };
}
const enNivel = (nivel: number) => { let r = colgar(W16, asomado(W16, ALTO16)!); while (r.nivel > nivel) r = moverRapel(r, -1).r; return r; };

test('anclajeAMano: en un tejado, asomado a un borde sobre una fachada', () => {
 const a = asomado(W16, ALTO16)!;
 assert.deepEqual([a.tramo.edificio, a.tramo.indice], ['alto', alSur(W16, ALTO16).indice]);
 assert.ok(Math.abs(a.s - 5) < 1e-9, `${a.s}`);
 const t = a.tramo, p = enTramo(t, 5, -0.6);
 assert.equal(anclajeAMano(W16, p, BASE + 16, 0), null, 'de espaldas al borde');
 assert.equal(asomado(W16, ALTO16, 5, AJUSTES.sigilo.alcance + 0.1), null, 'lejos del borde');
 assert.equal(anclajeAMano(W16, enTramo(t, 5, 1), BASE, HACIA_SUR), null, 'en la calle');
 assert.equal(anclajeAMano(W16, p, BASE + 17, HACIA_SUR), null, 'saltando');
 assert.equal(anclajeAMano({ ...W16, techo: () => 100 }, p, BASE + 16, HACIA_SUR), null, 'bajo tierra');
});
test('anclajeAMano: en la esquina, la cuerda se aparta de la de al lado lo que mide el cuerpo', () => {
 const a = asomado(W16, ALTO16, 0.1)!;
 assert.ok(Math.min(a.s, a.tramo.largo - a.s) >= 0.45 - 1e-9, `${a.s}`);
});
test('anclajeAMano: sobre una fachada en la que no cabe ni un nivel, no', () => {
 const e = casa('bajo', 1.9), w = crearMundo({ ...ZONA, edificios: [e] });
 assert.equal(nivelesDe(alSur(w, e), 5), 0);
 assert.equal(asomado(w, e), null);
});
test('anclajeAMano: donde no cabe la zona de pintar más pequeña no hay anclaje', () => {
 const ancho = (w: number) => { const e = caja4('estrecho', 50, 50, 50 + w, 60, 16), m = crearMundo({ ...ZONA, edificios: [e] }); return asomado(m, e, w / 2); };
 const minimo = AJUSTES.zona.ancho + 2 * MARGEN;
 assert.equal(ancho(minimo - 0.05), null);
 assert.ok(ancho(minimo + 0.01));
});
test('anclajeAMano: en la franja de una escalera no; a un lado, sí', () => {
 const { w, t, e: { tipo } } = conEscalera(), e = casa('alto', 16), medio = AJUSTES.vertical.anchoEscalera[tipo] / 2;
 const en = (s: number) => anclajeAMano(w, enTramo(t, s, -0.6), BASE + 16, HACIA_SUR);
 assert.equal(en(5), null);
 assert.equal(en(5 + medio - 0.05), null);
 assert.ok(en(5 + medio + 0.05));
 assert.equal(asomado(w, e, 5), null);
});
test('anclajeAMano: sobre un alero no', () => {
 const e = casa('alto', 16), w = crearMundo({ ...ZONA, edificios: [e] });
 ponerAleros(w, tramos(e, w.terreno), [{ edificio: 'alto', tramo: alSur(w, e).indice, s0: 3, s1: 7, y: 9.6 }]);
 for (const s of [3, 5, 7]) assert.equal(asomado(w, e, s), null, `${s}`);
 // El alero se alarga 0,4 m, hasta 2,6: el cuerpo tampoco puede rozarlo.
 for (const s of [2.3, 7.7]) assert.equal(asomado(w, e, s), null, `el cuerpo lo roza en ${s}`);
 for (const s of [1.5, 2.1, 7.9]) assert.ok(asomado(w, e, s), `${s}`);
 // Y estando en el alero tampoco: no es un tejado.
 assert.equal(anclajeAMano(w, enTramo(alSur(w, e), 5, 0.3), BASE + 9.6, HACIA_SUR), null);
});
test('anclajeAMano: a un patio sin salida no; a la calle, desde el mismo tejado, sí', () => {
 const patio = [caja4('s', 50, 50, 70, 55, 16), caja4('n', 50, 65, 70, 70, 16), caja4('o', 50, 55, 55, 65, 16), caja4('e', 65, 55, 70, 65, 16)];
 const w = crearMundo({ ...ZONA, edificios: patio });
 assert.ok(libre(w, [60, 55.45]), 'al pie se cabe');
 assert.equal(anclajeAMano(w, [60, 54.4], BASE + 16, 0), null, 'al patio');
 assert.ok(anclajeAMano(w, [60, 50.6], BASE + 16, HACIA_SUR), 'a la calle');
});
test('anclajeAMano: con un recinto vallado, una boca de metro o una pared al pie, no', () => {
 const t = alSur(W16, ALTO16), pie = enTramo(t, 5, 0.45);
 const recinto: Recinto = { x0: Math.round(pie[0] / 0.5) - 1, z0: Math.round(pie[1] / 0.5) - 1, filas: [[0, 3], [0, 3], [0, 3]], salidas: [[55, 45]], m2: 40 };
 const vallado = { ...W16, recintos: [recinto] };
 assert.equal(recintoEn(vallado, pie), 0);
 assert.equal(asomado(vallado, ALTO16), null, 'recinto');
 const conBoca = crearMundo({ ...ZONA, edificios: [ALTO16] });
 ponerObstaculos(conBoca, [{ p: pie, r: 1.3 }]);
 assert.equal(asomado(conBoca, ALTO16), null, 'boca');
 const tapado = crearMundo({ ...ZONA, edificios: [ALTO16, caja4('anejo', 54, 49, 56, 50, 4)] });
 assert.equal(asomado(tapado, ALTO16), null, 'otro edificio pegado');
});
test('colgar: en una fachada de 16 m hay 5 niveles y se empieza en el más alto', () => {
 const a = asomado(W16, ALTO16)!, r = colgar(W16, a);
 assert.equal(nivelesDe(a.tramo, a.s), 5);
 assert.deepEqual([r.nivel, r.va], [4, null]);
 cerca(r.y, BASE + 4 * AJUSTES.vertical.planta);
 assert.ok(enTejado(W16, r.arriba, BASE + 16) && libre(W16, r.arriba, true, BASE + 16));
 const { p, y } = pieRapel(r);
 assert.equal(y, r.y);
 assert.ok(libre(W16, p) && p[1] < 50 && p[1] > 49.4, `${p}`);
});
test('pasoRapel: bajar un nivel tarda 1,6 s, y la orden vale hasta llegar', () => {
 const r = colgar(W16, asomado(W16, ALTO16)!), x = moverRapel(r, -1);
 cerca(x.t, 1.6);
 assert.deepEqual([x.r.nivel, x.r.va], [3, null]);
 cerca(x.r.y, BASE + 9.6);
 const medio = pasoRapel(r, -1, 0.5);
 assert.deepEqual([medio.nivel, medio.va], [4, 3]);
 cerca(medio.y, r.y - 1);
 assert.equal(pasoRapel(medio, 1, 0.1).va, 3, 'a medio camino no se cambia');
 assert.equal(r.va, null, 'no toca el que recibe');
 assert.deepEqual(pasoRapel(r, 0, 1), r);
 assert.equal(pasoRapel(r, -1, Infinity).nivel, 3, 'de golpe, con «reducir movimiento»');
});
test('pasoRapel: por debajo de la calle no se baja; desde el más alto se sube al tejado, y de él no se pasa', () => {
 const abajo = enNivel(0);
 assert.deepEqual(pasoRapel(abajo, -1, 1), abajo);
 let r = moverRapel(colgar(W16, asomado(W16, ALTO16)!), 1).r;
 assert.deepEqual([r.nivel, r.va], [5, null]);
 cerca(r.y, BASE + 16);
 assert.deepEqual(pieRapel(r), { p: r.arriba, y: r.y });
 assert.deepEqual(pasoRapel(r, 1, 1), r);
 assert.deepEqual(soltar(W16, r), { p: r.arriba, y: r.y, caida: 0 });
 r = moverRapel(r, -1).r;
 assert.equal(r.nivel, 4);
 cerca(r.y, BASE + 12.8);
});
test('soltar: en el nivel 0 no hay caída; a media altura, lo que falte', () => {
 const abajo = soltar(W16, enNivel(0));
 assert.equal(abajo.caida, 0);
 assert.ok(libre(W16, abajo.p), `${abajo.p}`);
 assert.equal(abajo.y, alturaSuelo(W16, abajo.p));
 for (const [r, caida, queda] of [[enNivel(1), 3.2, 'cojo'], [enNivel(2), 6.4, 'cojo'], [enNivel(3), 9.6, 'muerto'], [pasoRapel(enNivel(1), -1, 1), 1.2, null]] as const) {
  const x = soltar(W16, r);
  assert.equal(x.caida, caida);
  assert.equal(alCaer(x.caida), queda);
  cerca(x.y, alturaSuelo(W16, x.p) + caida);
 }
});
// Dos fachadas del barrio: una casi sin cuesta y otra con 2,7 m de una punta a otra.
for (const [nombre, id, indice] of [['llana', 'catastro:0052404VK4705C_part7', 7], ['en cuesta', 'catastro:0052404VK4705C_part8', 0]] as const) test(`El rapel y la zona de pintar van por los mismos niveles: fachada ${nombre} del barrio`, () => {
 const e = REAL.edificios.find(x => x.id === id)!, t = tramos(e, BARRIO.terreno).find(x => x.indice === indice)!, s = t.largo / 2;
 const a = anclajeAMano(BARRIO, enTramo(t, s, -0.6), BARRIO.terreno.base(e) + e.altura, Math.atan2(t.normal[0], t.normal[1]))!;
 assert.ok(a && a.tramo.edificio === id && a.tramo.indice === indice && Math.abs(a.s - s) < 1e-6, `${a?.tramo.edificio} ${a?.s}`);
 let r = colgar(BARRIO, a);
 assert.equal(r.nivel, nivelesDe(t, s) - 1);
 assert.ok(r.nivel >= 3, `${r.nivel}`);
 for (let k = r.nivel; k >= 0; k--) {
  assert.equal(r.nivel, k);
  cerca(r.y, pieDe(t, s) + k * AJUSTES.vertical.planta);
  const z = zonaParaPintar(BARRIO, pieRapel(r).p, [], undefined, Math.atan2(-t.normal[0], -t.normal[1]), false, k);
  assert.ok(typeof z !== 'string', `nivel ${k}: ${z}`);
  assert.deepEqual([z.sitio.tramo.edificio, z.sitio.tramo.indice], [id, indice], `nivel ${k}`);
  assert.ok(Math.abs(z.sitio.s - a.s) <= z.sitio.ancho! / 2, `nivel ${k}: ${z.sitio.s} y ${a.s}`);
  // Al pintar se pone a la altura de la zona: su borde de abajo queda a 0,5 m de los pies, y para eso el cuerpo sube o baja poco.
  const y = altoNivel(t, z.sitio.s, k);
  cerca(pieDe(t, z.sitio.s) + z.sitio.y - z.sitio.alto! / 2 - y, AJUSTES.zona.abajo);
  assert.ok(Math.abs(y - r.y) <= 0.25, `nivel ${k}: ${y - r.y} m`);
  if (k) r = moverRapel(r, -1).r;
 }
});
test('soltar en el barrio en cuesta: desde el tercer nivel son 9,6 justos, y matan', () => {
 const e = REAL.edificios.find(x => x.id === 'catastro:0052404VK4705C_part8')!, t = tramos(e, BARRIO.terreno).find(x => x.indice === 0)!;
 let r = colgar(BARRIO, { tramo: t, s: t.largo / 2 });
 while (r.nivel > 3) r = moverRapel(r, -1).r;
 const x = soltar(BARRIO, r);
 assert.equal(x.caida, 9.6);
 cerca(x.y, alturaSuelo(BARRIO, x.p) + 9.6);
});
test('Cámara en la caída: hombroAlero solo actúa con los pies a un salto del alero', () => {
 const x = BARRIO.aleros![0], p = enTramo(x.tramo, x.tramo.largo / 2, 0.2), alto = altoAlero(BARRIO, x, x.tramo.largo / 2);
 const en = (y: number) => hombroAlero(BARRIO, [p[0], y, p[1]]);
 assert.ok(en(alto) && en(alto + 0.81), 'quieto y saltando');
 assert.equal(en(alto + 4), null, 'cayendo desde el tejado');
 assert.equal(en(alto + AJUSTES.vertical.sobreAlero + 0.05), null);
});

// ---------- colgado: la cuerda, lo que se guarda y quién te coge ----------

const engancha = () => engancharse(W16, asomado(W16, ALTO16)!, enTramo(alSur(W16, ALTO16), 5, -0.6));
/** Avanza a pasos de 0,05 s hasta que se pare. */
function hasta(x: Colgado, orden: -1 | 0 | 1): { x: Colgado; acaba: boolean; t: number } {
 let t = 0, r = { x, acaba: false };
 do { r = pasoColgado(r.x, t ? 0 : orden, 0.05); t += 0.05; } while (!r.acaba && !paradoEnNivel(r.x) && t < 30);
 return { ...r, t };
}
const colgadoEn = (nivel: number) => { let { x } = hasta(engancha(), 0); while (x.r.nivel > nivel) x = hasta(x, -1).x; return x; };

test('Descolgarse: pasa el borde sin saltos, baja al nivel más alto y, al subir, vuelve al tejado', () => {
 let x = engancha(), antes = cuerpoColgado(x);
 assert.deepEqual(antes, { p: x.de, y: BASE + 16 });
 const sigue = (orden: -1 | 0 | 1) => {
  const r = pasoColgado(x, orden, 1 / 60), q = cuerpoColgado(r.x);
  assert.ok(Math.hypot(q.p[0] - antes.p[0], q.p[1] - antes.p[1], q.y - antes.y) < 0.09, `${antes.p} → ${q.p}`);
  x = r.x; antes = q;
  return r.acaba;
 };
 for (let k = 0; k < 600 && !paradoEnNivel(x); k++) sigue(0);
 assert.deepEqual([x.r.nivel, paradoEnNivel(x)], [4, true]);
 let acaba = sigue(1);
 for (let k = 0; k < 600 && !acaba; k++) acaba = sigue(0);
 assert.ok(acaba);
 assert.deepEqual(antes.p.map(v => Math.round(v * 1e6)), x.r.arriba.map(v => Math.round(v * 1e6)));
 assert.equal(antes.y, BASE + 16);
});
test('La tecla: en el más alto sube, en el de la calle suelta y en los demás o en marcha, nada', () => {
 assert.deepEqual([4, 3, 2, 1, 0].map(n => teclaCuerda(colgadoEn(n))), ['sube', null, null, null, 'suelta']);
 assert.equal(teclaCuerda(engancha()), null);
 assert.equal(teclaCuerda(pasoColgado(colgadoEn(0), 1, 0.1).x), null);
});
test('Colgado, adelante es subir y atrás bajar, mire a donde mire la cámara', () => {
 for (const rumbo of [0, 1, 2.5, -2]) {
  const con = (tecla: string) => { const e = new Entrada(); e.tecla(tecla, true, false); return ordenCuerda(e.orden(rumbo).dir, rumbo); };
  assert.deepEqual(['w', 's', 'a', 'd', 'x'].map(con), [1, -1, 0, 0, 0], `${rumbo}`);
 }
});
test('Pintar en el nivel 2: la pieza se guarda a 7,65 y se vuelve a leer igual', () => {
 const x = colgadoEn(2), { p } = cuerpoColgado(x), datos = new Map<string, string>();
 const almacen = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => { datos.set(k, v); } } as unknown as Storage;
 const q = quePintar(W16, { p, rumbo: 0 }, [], new Set(), true, undefined, x.r.nivel);
 assert.ok(typeof q !== 'string');
 assert.deepEqual([q.sitio.tramo.edificio, q.sitio.tramo.indice], [x.r.tramo.edificio, x.r.tramo.indice]);
 const { tramo, s, y, ancho, alto } = q.sitio;
 cambiarGraffiti(almacen, 'k', SIN_PIEZAS, g => conTrazo(g, { id: 'g1', edificio: tramo.edificio, tramo: tramo.indice, s, y, ancho, alto }, { color: '#ff5e57', grosor: 40, puntos: [0, 0, 100, 100] }));
 const [pieza] = leerGraffiti(almacen, 'k').datos.piezas;
 cerca(pieza.y, 7.65);
 // El corte del despeje va a esa altura.
 const corte = corteDe(q.sitio);
 cerca(corte.centro[1], BASE + 7.65);
 // Lo que hay en la acera, muy por debajo, no se aclara; lo que tapa la zona a su altura, sí.
 const ojo: [number, number, number] = [corte.centro[0], corte.centro[1], corte.centro[2] + corte.normal[1] * 4], en = (alto: number): [number, number, number] => [ojo[0], alto, corte.centro[2] + corte.normal[1]];
 assert.equal(despejeEn(en(BASE + 1.5), ojo, corte), 1);
 assert.ok(despejeEn(en(BASE + 7.65), ojo, corte) < 0.2);
 // La cuerda, delante de la zona, se queda a medias: ni desaparece ni tapa lo pintado.
 const queda = AJUSTES.vertical.caboAlPintar;
 assert.ok(queda >= 0.3 && queda <= 0.5);
 assert.equal(despejeEn(en(BASE + 7.65), ojo, corte, 1, queda), queda);
});
test('Al pintar colgado se aparta de la zona sin salirse de su fachada, y a su altura', () => {
 for (const s of [0.6, 5, 9.4]) for (const nivel of [0, 2, 4]) {
  const t = alSur(W16, ALTO16), q = quePintar(W16, { p: enTramo(t, s, 0.45), rumbo: 0 }, [], new Set(), false, undefined, nivel);
  assert.ok(typeof q !== 'string', `${s} ${nivel}`);
  const y = altoNivel(t, q.sitio.s, nivel), { pies } = puestoParaPintar(W16, q.sitio, enTramo(t, s, 0.45), 4, y);
  assert.ok(pies[0] > 50.2 && pies[0] < 59.8 && libre(W16, pies, true, y), `${s} ${nivel}: ${pies}`);
 }
});
test('La gente solo se para a mirar lo pintado en el nivel de la calle', () => {
 const t = alSur(W16, ALTO16);
 assert.deepEqual([0, 1, 4].map(k => aPieDeCalle({ tramo: t, s: 5, y: 1.25 + 3.2 * k })), [true, false, false]);
 assert.equal(aPieDeCalle({ tramo: t, s: 5, y: 0.5 + AJUSTES.zona.altoMax / 2 }), true);
});
test('Recargar: subiendo se sigue al pie, cayendo en el suelo de debajo y colgado en el tejado; siempre donde se cabe', () => {
 const { w, t } = conEscalera(), e = w.escaleras![0], A16 = BASE + 16;
 const sigue = (g: { p: Punto; y?: number }) => { const y = dondeSeguir(w, g.p, g.y); assert.ok(libre(w, g.p, true, y ?? alturaSuelo(w, g.p)), `${g.p} ${y}`); return y; };
 const enPie = { p: e.pie, y: BASE + 9, estado: 'suelo' as const };
 assert.equal(sigue(dondeGuardar(w, enPie, { subida: { e, sube: true, t: 5 } })), undefined);
 // Cayendo pegado a la fachada: abajo se aparta de ella lo justo. Nueve metros no matan; la caída mortal se guarda como hospital (cogidoColgado.test.ts).
 const cae = dondeGuardar(w, { p: enTramo(t, 2, 0.1), y: BASE + 9, estado: 'aire' });
 assert.equal(sigue(cae), undefined);
 assert.ok(Math.hypot(cae.p[0] - enTramo(t, 2, 0.1)[0], cae.p[1] - enTramo(t, 2, 0.1)[1]) < 1);
 const x = engancharse(w, { tramo: t, s: 8 }, enTramo(t, 8, -0.6));
 for (const r of [x.r, { ...x.r, nivel: 2, y: BASE + 6.4, va: null }]) assert.equal(sigue(dondeGuardar(w, { p: enTramo(t, 8, 0.45), y: r.y, estado: 'suelo' }, { colgado: { ...x, r } })), A16);
 assert.equal(sigue(dondeGuardar(w, { p: [55, 55], y: A16, estado: 'suelo' })), A16, 'de pie en el tejado');
 assert.equal(sigue(dondeGuardar(w, { p: [55, 55], y: A16 + 1, estado: 'aire' })), A16, 'saltando en él');
 const calle: Punto = [30, 55];
 assert.deepEqual(dondeGuardar(w, { p: calle, y: alturaSuelo(w, calle), estado: 'suelo' }), { p: calle });
 // Si ya no hay tejado a esa altura, a pie de calle.
 for (const y of [A16 + 3, A16 - 3, undefined]) assert.equal(dondeSeguir(w, [55, 55], y), undefined);
});
/** Un policía clavado en `el` y el jugador colgado: ¿lo coge? */
function cogeColgado(x: Colgado, el: Jugador): boolean {
 const cuerpo = cuerpoColgado(x), lo = dondeLoCogen(W16, x), P = new Persecucion(W16, lo.p, { ...AJUSTES.policia, reaccion: 0, velocidad: 0, cansado: 0 }, true, lo.y);
 P.desde(el);
 for (let t = 0; t < 1; t += 0.05) if (P.avanzar(0.05, lo.p, [0, 0], lo.y, lo.arriba ? cuerpo : null, lo.arriba ? null : lo.ata) === 'atrapado') { assert.equal(P.cogidoEn!.y, el.y); return true; }
 return false;
}
test('Colgado te cogen desde el anclaje en cualquier nivel, o desde la calle si ya la tienes a mano', () => {
 const t = alSur(W16, ALTO16), arriba = encima(W16, enTramo(t, 5.5, -0.6), BASE + 16), abajo = crearJugador(W16, enTramo(t, 5.5, 0.7), 0);
 for (const n of [4, 2, 1]) { assert.equal(cogeColgado(colgadoEn(n), arriba), true, `arriba, nivel ${n}`); assert.equal(cogeColgado(colgadoEn(n), abajo), false, `abajo, nivel ${n}`); }
 assert.equal(cogeColgado(colgadoEn(0), abajo), true);
 assert.equal(cogeColgado(colgadoEn(0), arriba), true, 'arriba, nivel 0');
 // Lejos del anclaje, no.
 for (const n of [4, 0]) assert.equal(cogeColgado(colgadoEn(n), encima(W16, enTramo(t, 5.5, -5), BASE + 16)), false, `lejos, nivel ${n}`);
 // Y donde te cogen es donde quedas: en el tejado o en la acera, nunca en el aire.
 for (const n of [4, 1, 0]) { const { p, y } = dondeLoCogen(W16, colgadoEn(n)); assert.ok(libre(W16, p, true, y)); assert.equal(y, n ? BASE + 16 : alturaSuelo(W16, p)); }
});
test('Colgado se pinta en un nivel, no entre dos, y con alguien detrás tampoco, como en la calle', () => {
 const bien = { trepando: null, colgado: null, enPlenaCaida: false, perseguido: false, enVia: false }, cuelga = { ...bien, trepando: 'cuerda', colgado: { nivel: 2 } };
 assert.deepEqual([queImpide(bien, true), queImpide(cuelga, true), queImpide({ ...cuelga, colgado: null }, true)], [null, null, 'niveles']);
 assert.equal(queImpide(cuelga, false), 'trepa', 'pegar, colgado, no');
 for (const x of [bien, cuelga]) assert.equal(queImpide({ ...x, perseguido: true }, true), 'sigue');
 assert.equal(queImpide({ ...bien, trepando: 'reja' }, true), 'trepa');
});
test('Colgado a la vista de la calle, no cuentas como perdido', () => {
 const x = colgadoEn(1), lo = dondeLoCogen(W16, x), P = new Persecucion(W16, lo.p, { ...AJUSTES.policia, velocidad: 0, cansado: 0 }, true, lo.y), cuerpo = cuerpoColgado(x);
 P.desde(crearJugador(W16, [55, 46], 0));
 for (let t = 0; t < 3; t += 0.05) P.avanzar(0.05, lo.p, [0, 0], lo.y, cuerpo);
 assert.equal(P.sinVerte, 0);
});
// ---------- que nadie se quede encerrado ----------
const CRUCE_REAL = REAL.cruces.find(c => c.id === AJUSTES.esquina.cruce)!.p;
/** Un punto de cada tejado del barrio donde se cabe de pie. */
const TEJADOS = REAL.edificios.flatMap(e => {
 const x = e.planta.map(p => p[0]), z = e.planta.map(p => p[1]), x0 = Math.min(...x), z0 = Math.min(...z), y = BARRIO.terreno.base(e) + e.altura;
 return Array.from({ length: 6 }, (_, k) => ({ y, p: [x0 + (Math.max(...x) - x0) * ((k * 0.37 + 0.2) % 1), z0 + (Math.max(...z) - z0) * ((k * 0.61 + 0.3) % 1)] as Punto })).filter(({ p }) => enTejado(BARRIO, p, y) && libre(BARRIO, p, true, y) && Math.abs(alturaPiso(BARRIO, p, y) - y) < 0.01).slice(0, 1);
});
test('A pie de calle con una altura que ya no vale: del centro de un edificio ancho se sale, y nunca a un patio', () => {
 const w = crearMundo({ ...ZONA, edificios: [caja4('ancho', 80, 60, 120, 100, 16)] });
 assert.equal(dondeSeguir(w, [100, 80], BASE + 21), undefined);
 const q = sitioConSalida(w, [100, 80], [30, 40]);
 assert.ok(libre(w, q) && conSalida(w, q), `${q}`);
 // Desde dentro de una casa de verdad, a siete metros de su fachada, la acera de delante.
 const { tramo: t, s } = BARRIO.escaleras!.find(x => x.tramo.edificio.includes('9755106'))!, casa7 = enTramo(t, s, -7), acera = sitioConSalida(BARRIO, casa7, CRUCE_REAL);
 assert.ok(Math.hypot(acera[0] - casa7[0], acera[1] - casa7[1]) < 9, `${acera}`);
 // En el patio cerrado se cabe, pero no se sale.
 const r = sitioConSalida(cerrado, [35, 120], [35, 140]);
 assert.ok(conSalida(cerrado, r), `${r}`);
});
test('El barrio: de cualquier tejado con la altura cambiada se acaba donde se cabe y se sale', () => {
 let mal = 0, n = 0;
 for (const [k, { p, y }] of TEJADOS.entries()) {
  if (k % 5 || dondeSeguir(BARRIO, p, y + 5) !== undefined) continue;
  n++;
  const { p: q } = conSitioDetras(BARRIO, { p: sitioConSalida(BARRIO, p, CRUCE_REAL), rumbo: 0 });
  if (!libre(BARRIO, q) || !conSalida(BARRIO, q)) mal++;
 }
 assert.ok(n > 600, `${n}`);
 assert.equal(mal, 0, `${mal} de ${n}`);
});
test('Desatascar: dentro de un edificio o en un patio cerrado saca a la calle; donde se está bien, nada', () => {
 const fuera = (w: Mundo, p: Punto, y: number, cruce: Punto) => { const q = desatascar(w, p, y, cruce); assert.ok(q, `${p}`); assert.ok(libre(w, q.p) && conSalida(w, q.p), `${q.p}`); assert.equal(q.y, alturaSuelo(w, q.p)); };
 fuera(cerrado, [35, 120], alturaSuelo(cerrado, [35, 120]), [35, 140]);
 const e = REAL.edificios.find(x => x.id.includes('9755106VK3795F_part1'))!, dentroDe = TEJADOS.find(x => edificioBajo(BARRIO, x.p, x.y)?.id === e.id)!.p;
 fuera(BARRIO, dentroDe, alturaSuelo(BARRIO, dentroDe), CRUCE_REAL);
 for (const [w, p] of [[abierto, [35, 120]], [cerrado, [35, 140]], [BARRIO, CRUCE_REAL]] as [Mundo, Punto][]) assert.equal(desatascar(w, p, alturaSuelo(w, p), CRUCE_REAL), null, `${p}`);
 // En un recinto, la reja se trepa: es una salida.
 let dentroHay = 0;
 for (const [k, r] of BARRIO.recintos.entries()) for (const [x, z] of r.salidas.slice(0, 3)) for (let g = 0; g < 8; g++) {
  const c: Punto = [x + 2 * Math.sin((g * Math.PI) / 4), z + 2 * Math.cos((g * Math.PI) / 4)];
  if (recintoEn(BARRIO, c) !== k || !libre(BARRIO, c)) continue;
  dentroHay++;
  assert.equal(desatascar(BARRIO, c, alturaSuelo(BARRIO, c), CRUCE_REAL), null, `recinto ${c}`);
 }
 assert.ok(dentroHay > 20, `${dentroHay}`);
 // Arriba, con la escalera a mano, tampoco; bajo techo no se mira.
 for (const x of BARRIO.escaleras!) assert.equal(desatascar(BARRIO, x.arriba, x.yArriba, CRUCE_REAL), null);
 assert.equal(desatascar({ ...cerrado, techo: () => 99 }, [35, 120], 0, CRUCE_REAL), null);
});
test('Desatascar en un tejado: aislado y mortal, a la calle; si se puede bajar sin matarse, por la cuerda o a otro con salida, nada', () => {
 const solo = casa('solo', 16), w = crearMundo({ ...ZONA, edificios: [solo] }), p: Punto = [55, 55];
 assert.equal(desatascar(w, p, BASE + 16, [30, 55]), null, 'por la cuerda');
 const bajo = crearMundo({ ...ZONA, edificios: [casa('bajo', 6)] });
 assert.equal(desatascar(bajo, p, BASE + 6, [30, 55]), null, 'dejándose caer');
 // Una torre en medio de un patio cerrado: ni cuerda ni caída que valgan.
 const torre = crearMundo({ ...ZONA, edificios: [U, caja4('tapa', 20, 130, 50, 135, 12), caja4('torre', 33, 112, 37, 122, 10)] }), en: Punto = [35, 117];
 assert.ok(libre(torre, en, true, BASE + 10));
 const q = desatascar(torre, en, BASE + 10, [35, 140]);
 assert.ok(q && conSalida(torre, q.p) && q.y === alturaSuelo(torre, q.p));
});
test('Desatascar en alto ve la cuerda del otro lado de un alero y lo que se alcanza saltando a la carrera', () => {
 // Sitios de verdad que se quedaban por encerrados: dos en el alero de 0353631 y tres en el tejado de 0453904, de donde se sale saltando 9,5 m abajo.
 for (const [x, z, y] of [[401.36, 3.62, 23], [400.61, 4.28, 22.94], [435.98, 24.21, 18.99], [434.47, 25.69, 18.99], [433.5, 26.5, 18.99]]) {
  const h = alturaPiso(BARRIO, [x, z], y + 0.1);
  assert.ok(Math.abs(h - y) < 0.1);
  assert.equal(desatascar(BARRIO, [x, z], h, CRUCE_REAL), null, `${x} ${z}`);
 }
});
test('Desatascar va a trozos cortos: ni en el peor tejado se hace mucho de una vez, y sale lo mismo que de un tirón', () => {
 // Con el mundo recién hecho y las salidas ya calentadas, como en el juego. El trabajo se cuenta en lecturas del mundo, no en milisegundos.
 const nuevo = () => { const w = crearMundo(REAL, VALLAS, RECINTOS, MUROS); ponerEscaleras(w, ELEGIDOS); ponerAleros(w, ELEGIDOS); return w; };
 let lee = 0;
 const cuenta = new Proxy(nuevo(), { get: (w, k) => { lee++; return w[k as keyof Mundo]; } }), entero = nuevo();
 for (const _ of calentarSalidas(cuenta)); for (const _ of calentarSalidas(entero));
 const muestra: [number, number, number][] = [[8.54, 316.18, 3.59], [3.2, 292.3, 2.61], [0.66, -3.31, -0.09], [401.36, 3.62, 23], [433.5, 26.5, 18.99], [373.34, 28.34, 20.19], [-35.67, 270.13, -8.22], [-311.76, -129.71, -5.42]];
 let peor = 0, total = 0;
 const sale = muestra.map(([x, z, y]) => {
  const g = pasosDesatascar(cuenta, [x, z], alturaPiso(cuenta, [x, z], y + 0.1), CRUCE_REAL);
  for (;;) { lee = 0; const r = g.next(); peor = Math.max(peor, lee); total += lee; if (r.done) return r.value; }
 });
 assert.ok(total > 1e7 && peor < 25000, `el paso más largo, ${peor} lecturas de ${total}`);
 assert.deepEqual(sale, muestra.map(([x, z, y]) => desatascar(entero, [x, z], alturaPiso(entero, [x, z], y + 0.1), CRUCE_REAL)));
 assert.deepEqual(sale.map(q => !!q), [false, false, false, false, false, false, false, true]);
});
test('El hueco de 0053308 está tapado: su tejado es el de al lado, y de él se sale', () => {
 const de = (parte: string) => { const e = REAL.edificios.find(x => x.id === `catastro:0053308VK4705C_${parte}`)!; return BARRIO.terreno.base(e) + e.altura; };
 assert.equal(de('part6'), de('part4'));
 const p: Punto = [0.4, -3.45], y = alturaPiso(BARRIO, p, 1e3);
 assert.equal(edificioBajo(BARRIO, p, y)?.id, 'catastro:0053308VK4705C_part6');
 assert.ok(libre(BARRIO, p, true, y));
 for (const q of [[0.1, -2.6], [0.4, -4.5]] as Punto[]) { const z = moverCuerpo(BARRIO, p, [q[0] - p[0], q[1] - p[1]], y); assert.ok(Math.hypot(z[0] - q[0], z[1] - q[1]) < 0.05, `${z}`); assert.equal(alturaPiso(BARRIO, z, y), y); }
 assert.equal(desatascar(BARRIO, p, y, CRUCE_REAL), null);
});
test('Desatascar no saca de una rendija de la que se sale resbalando por la pared', () => {
 for (const p of [[-35.67, 270.13], [-35.77, 271.03]] as Punto[]) assert.equal(desatascar(BARRIO, p, alturaSuelo(BARRIO, p), CRUCE_REAL), null, `${p}`);
});
test('Desatascar no toca a nadie que ande por la calle, por un recinto o por los tejados y los aleros, saltando y cayendo donde caiga', () => {
 const malos: unknown[][] = [];
 const n = azar(12), van = { calle: 0, recinto: 0, alto: 0 }, w = crearMundo(REAL, VALLAS, RECINTOS, MUROS);
 ponerEscaleras(w, ELEGIDOS); ponerAleros(w, ELEGIDOS);
 const calles = REAL.cruces.flatMap(c => { const q = puntoDeAcera(w, c.p); return q ? [q] : []; }), recintos = w.recintos.map((r, k) => r.salidas.flatMap(([x, z]) => [0, 1, 2, 3].map(g => [x + 2.5 * Math.sin((g * Math.PI) / 2), z + 2.5 * Math.cos((g * Math.PI) / 2)] as Punto)).find(p => recintoEn(w, p) === k && libre(w, p))).filter(p => !!p);
 const salen: Jugador[] = [...[...calles, ...recintos as Punto[]].map(p => crearJugador(w, p, 0)), ...w.escaleras!.flatMap(e => Array.from({ length: 6 }, () => encima(w, e.arriba, e.yArriba)))];
 salen.push(...w.aleros!.flatMap(x => { const p = enTramo(x.tramo, (x.s0 + x.s1) / 2, 0.25), y = alturaPiso(w, p, 1e3); return libre(w, p, true, y) ? [encima(w, p, y)] : []; }));
 for (let j of salen) for (let k = 0; k < 12; k++) {
  const g = n() * 2 * Math.PI, dir: Punto = [Math.sin(g), Math.cos(g)];
  let muere = false;
  const sigue = (o: Orden) => { j = pasoJugador(w, j, o, 0.05); muere ||= porCaida(j) === 'muerto'; };
  for (let t = 0; t < 1.5; t += 0.05) sigue({ dir, corre: true, saltar: n() < 0.05 });
  for (let t = 0; t < 5 && !(j.estado === 'suelo' && Math.hypot(...j.v) < 0.01); t += 0.05) sigue(QUIETO);
  if (muere) break;
  van[sobreLaCalle(w, j.p, j.y) ? 'alto' : recintoEn(w, j.p) !== null ? 'recinto' : 'calle']++;
  const q = desatascar(w, j.p, j.y, CRUCE_REAL);
  if (q) malos.push([j.p, j.y, '->', q.p, q.y]);
 }
 assert.deepEqual(malos, []);
 assert.ok(van.calle > 150 && van.recinto > 200 && van.alto > 60, JSON.stringify(van));
});
test('La cámara del que cuelga no se mete en la fachada, gire a donde gire', () => {
 const x = colgadoEn(3), { p, y } = cuerpoColgado(x), pies: [number, number, number] = [p[0], y, p[1]], t = x.r.tramo;
 for (const aspecto of [0.5, 1.8]) for (let g = 0; g < 360; g += 10) {
  const e = { ...encuadreColgado(aspecto, y - BASE), fuera: hombroPared(t, p) }, rumbo = (g * Math.PI) / 180, lado = ladoLibre(W16, pies, rumbo, 0, e);
  const { posicion: [cx, cy, cz], distancia } = camaraDetras(W16, pies, rumbo, 0, { ...e, lado });
  assert.ok(cabeCamara(W16, [cx, cz], cy, 0.2), `${g}°`);
  if (Math.cos(rumbo) > 0.5) assert.ok(distancia > 3.5, `de cara a la pared, ${g}°: ${distancia}`);
 }
});
/** Cuánto deja ver de un material el corte de pintar. */
function quedaDe(m: THREE.Material): number {
 const s = { vertexShader: '', fragmentShader: '', uniforms: {} as Record<string, THREE.IUniform> };
 m.onBeforeCompile(s as never, null as never);
 return s.uniforms.corteQueda.value;
}
test('El cabo: la argolla en el borde, y la cuerda de ella a la mano', () => {
 const c = new Cabo(), t = alSur(W16, ALTO16), en = { tramo: t, s: 5 }, colores = new Set<string>(), quedan = new Set<number>(), claves = new Set<string>();
 c.poner(en, BASE + 16);
 const [argolla, cuerda] = c.grupo.children;
 assert.deepEqual([c.grupo.visible, argolla.visible, cuerda.visible], [true, true, false]);
 c.poner(en, BASE + 16, [54, BASE + 8, 49.4]);
 c.grupo.updateMatrixWorld(true);
 const punta = new THREE.Vector3(0, 1, 0).applyMatrix4(cuerda.matrixWorld);
 assert.ok(punta.distanceTo(new THREE.Vector3(54, BASE + 8, 49.4)) < 1e-6);
 c.grupo.traverse(o => { if (o instanceof THREE.Mesh) { colores.add('#' + (o.material as THREE.MeshBasicMaterial).color.getHexString()); cerca((o.material as THREE.MeshBasicMaterial).opacity, 1); quedan.add(quedaDe(o.material)); claves.add(o.material.customProgramCacheKey()); } });
 // Al pintar se aclara solo lo que tape la zona, y menos que una escalera: se tiene que ver llegar a la mano.
 const deEscalera = despejable(new THREE.MeshBasicMaterial());
 assert.deepEqual([...quedan], [AJUSTES.vertical.caboAlPintar]);
 assert.equal(quedaDe(deEscalera), AJUSTES.despeje.queda);
 assert.deepEqual([...claves], [deEscalera.customProgramCacheKey()]);
 // Lo amarillo va antes: escribe la profundidad y lo oscuro de detrás no se le suma, que taparía el doble. Tiene que decirlo `renderOrder`:
 // a igual orden, Three.js mira la profundidad del centro de cada malla, y cambiaría al mover la mano. Las dos, después de las pintadas.
 for (const g of c.grupo.children) {
  const orden = (color: string) => g.children.find(o => '#' + ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).color.getHexString() === color)!.renderOrder;
  assert.ok(orden(AMARILLO) >= ORDEN_DESPEJE && orden(NEGRO) > orden(AMARILLO), `${orden(AMARILLO)} y ${orden(NEGRO)}`);
 }
 deEscalera.dispose();
 assert.ok(colores.has(AMARILLO) && colores.size === 2);
 c.poner(null);
 assert.equal(c.grupo.visible, false);
 c.dispose();
});

// ---------- que se note la altura ----------

test('Las marcas de una cuerda: una por nivel, a la altura de cada uno, y solo la del nivel en que se está resaltada', () => {
 const x = colgadoEn(2), marcas = marcasNivel(x.r), t = x.r.tramo;
 assert.deepEqual(marcas.map(q => q.nivel), [0, 1, 2, 3, 4]);
 for (const q of marcas) if (q.nivel) cerca(q.y, altoNivel(t, x.r.s, q.nivel));
 // La de abajo, separada del suelo: ahí está la línea del pie de la fachada y la cruzaría.
 const { grueso, borde, pie } = AJUSTES.vertical.marcas;
 cerca(marcas[0].y, altoNivel(t, x.r.s, 0) + pie);
 assert.ok(pie - (grueso * 1.5) / 2 - borde > 0.1, `${pie}`);
 assert.deepEqual(marcas.filter(q => q.actual).map(q => q.nivel), [2]);
 // De camino al siguiente sigue marcado el último en que se paró.
 assert.deepEqual(marcasNivel(pasoColgado(x, -1, 0.3).x.r).filter(q => q.actual).map(q => q.nivel), [2]);
});
test('Las marcas van junto a la cuerda, sin salirse de la fachada ni meterse en la escalera', () => {
 const t = alSur(W16, ALTO16), { aparte, mas } = AJUSTES.vertical.marcas, lados = new Set<boolean>();
 for (const s of [0.5, 5, t.largo - 0.5]) {
  const [a, b] = ladoMarcas(W16, { tramo: t, s }), fin = b + Math.sign(b - a) * mas;
  cerca(Math.abs(a - s), aparte);
  assert.ok(fin >= 0 && fin <= t.largo && Math.abs(b - s) > Math.abs(a - s), `${s}: ${a} ${b}`);
  lados.add(b > a);
 }
 assert.equal(lados.size, 2);
 assert.ok(COLGADOS.length > 30, `${COLGADOS.length}`);
 for (const { r } of COLGADOS) {
  const [a, b] = ladoMarcas(BARRIO, r), fin = b + Math.sign(b - a) * mas, quien = `${r.tramo.edificio} ${r.s}`;
  assert.ok(fin >= 0 && fin <= r.tramo.largo, quien);
  for (const e of BARRIO.escaleras!) if (e.tramo.edificio === r.tramo.edificio && e.tramo.indice === r.tramo.indice) { const medio = AJUSTES.vertical.anchoEscalera[e.tipo] / 2; assert.ok(Math.max(a, fin) <= e.s - medio + 1e-9 || Math.min(a, fin) >= e.s + medio - 1e-9, quien); }
 }
});
test('El dibujo de las marcas: azul, y la de ahora en amarillo con borde oscuro, todas por fuera de la pared', () => {
 const x = colgadoEn(1), t = x.r.tramo, d = new MarcasNivel();
 d.poner(null);
 assert.equal(d.malla.visible, false);
 d.poner({ tramo: t, lado: ladoMarcas(W16, x.r), marcas: marcasNivel(x.r) });
 assert.equal(d.malla.visible, true);
 const p = d.malla.geometry.getAttribute('position'), c = d.malla.geometry.getAttribute('color'), de = new Map<string, number[]>();
 for (let k = 0; k < p.count; k++) {
  const q = '#' + new THREE.Color(c.getX(k), c.getY(k), c.getZ(k)).getHexString();
  (de.get(q) ?? de.set(q, []).get(q)!).push(p.getY(k));
  assert.ok((p.getX(k) - t.a[0]) * t.normal[0] + (p.getZ(k) - t.a[1]) * t.normal[1] > 0.05);
 }
 assert.deepEqual([...de.keys()].sort(), [AMARILLO, NEGRO, TINTA].sort());
 const y = altoNivel(t, x.r.s, 1);
 for (const q of [AMARILLO, NEGRO]) assert.ok(de.get(q)!.every(v => Math.abs(v - y) < 0.2), q);
 for (const k of [0, 2, 3, 4]) assert.ok(de.get(TINTA)!.some(v => Math.abs(v - marcasNivel(x.r)[k].y) < 0.1), `nivel ${k}`);
 d.dispose();
});

const FOV_CALLE = 65; // el de escena.ts
/** Colgado en cada fachada con escalera, cada dos metros, en el nivel más alto. */
const COLGADOS = BARRIO.escaleras!.flatMap(e => {
 const l: Colgado[] = [], t = e.tramo;
 for (let s = 0.6; s < t.largo; s += 2) {
  const p = enTramo(t, s, -0.6), a = anclajeAMano(BARRIO, p, e.yArriba, Math.atan2(t.normal[0], t.normal[1]));
  if (!a) continue;
  let x = engancharse(BARRIO, a, p);
  while (!paradoEnNivel(x)) x = pasoColgado(x, 0, 0.1).x;
  l.push(x);
 }
 return l;
});
/** La cámara de quien cuelga en `x`, de cara a la pared (o girada `gira` y con el cabeceo `mira`), y dónde sale en la pantalla (−1 abajo, 1 arriba) un punto del mundo. */
function vistaColgado(w: Mundo, x: Colgado, aspecto: number, gira = 0, mira?: number) {
 const { p, y } = cuerpoColgado(x), pies: [number, number, number] = [p[0], y, p[1]], t = x.r.tramo, alto = y - pieDe(t, x.r.s), n = t.normal;
 const e = { ...encuadreColgado(aspecto, alto), fuera: hombroPared(t, p) }, rumbo = Math.atan2(-n[0], -n[1]) + gira, cabeceo = mira ?? cabeceoColgado(aspecto, FOV_CALLE, alto);
 const { posicion, distancia } = camaraDetras(w, pies, rumbo, cabeceo, { ...e, lado: ladoLibre(w, pies, rumbo, cabeceo, e) });
 const c = new THREE.PerspectiveCamera(FOV_CALLE, aspecto, 0.1, 500);
 c.position.set(...posicion); c.rotation.set(cabeceo, rumbo + Math.PI, 0, 'YXZ'); c.updateMatrixWorld();
 return { posicion, distancia, cabeceo, e, pies, en: (q: [number, number, number]) => new THREE.Vector3(...q).project(c) };
}
test('Colgado en las dieciocho fachadas con escalera, la cámara no atraviesa nada y se ve el suelo de debajo y al que cuelga', () => {
 let n = 0, justas = 0;
 for (let x of COLGADOS) for (;;) {
  for (const aspecto of [0.5, 1.6]) {
   const v = vistaColgado(BARRIO, x, aspecto), [cx, cy, cz] = v.posicion, t = x.r.tramo, quien = `${t.edificio} s ${x.r.s.toFixed(1)} nivel ${x.r.nivel} ${aspecto}`;
   n++;
   assert.ok(cabeCamara(BARRIO, [cx, cz], cy, 0.2), `dentro de algo: ${quien}`);
   assert.ok((cx - t.a[0]) * t.normal[0] + (cz - t.a[1]) * t.normal[1] > 0.5, `tras la fachada: ${quien}`);
   if (v.distancia < v.e.distancia - 0.1) justas++;
   const s = enTramo(t, x.r.s, 1), suelo = v.en([s[0], alturaSuelo(BARRIO, s), s[1]]), cuerpo = v.en([v.pies[0], v.pies[1] + 1, v.pies[2]]);
   assert.ok(suelo.z < 1 && suelo.y > -0.97 && suelo.y < 0.2, `el suelo, en ${suelo.y}: ${quien}`);
   assert.ok(cuerpo.z < 1 && Math.abs(cuerpo.y) < 0.6 && Math.abs(cuerpo.x) < 0.9, `el cuerpo, en ${cuerpo.x} ${cuerpo.y}: ${quien}`);
  }
  if (x.r.nivel === 0) break;
  x = hasta(x, -1).x;
 }
 assert.ok(n > 200, `${n}`);
 assert.ok(justas < n / 4, `sin sitio para abrirse, ${justas} de ${n}`);
});
test('Colgado y girando la vista del todo, la cámara no atraviesa nada, y el suavizado ve las mismas paredes que si mirara el barrio entero', () => {
 let n = 0;
 for (let k = 0; k < COLGADOS.length; k++) {
  // Un giro completo por colgado, con el rumbo, el nivel y la forma de la pantalla repartidos entre todos.
  let x = COLGADOS[k];
  for (let b = k % 3; b > 0 && x.r.nivel > 0; b--) x = hasta(x, -1).x;
  const aspecto = k % 2 ? 0.5 : 1.6, p = cuerpoColgado(x).p, m = alrededor(BARRIO, p, radioCamara(encuadreColgado(aspecto, 99)));
  for (let g = 0; g < 24; g++) for (const mira of [-1.1, -0.5, 0, 0.6]) {
   const gira = ((g + (k % 5) / 5) * Math.PI) / 12, quien = `${x.r.tramo.edificio} s ${x.r.s.toFixed(1)} nivel ${x.r.nivel} ${aspecto} giro ${gira.toFixed(2)} cabeceo ${mira}`;
   const v = vistaColgado(m, x, aspecto, gira, mira), [cx, cy, cz] = v.posicion;
   n++;
   assert.ok(cabeCamara(BARRIO, [cx, cz], cy, 0.2), `dentro de algo: ${quien}`);
   assert.deepEqual(v.posicion, vistaColgado(BARRIO, x, aspecto, gira, mira).posicion, quien);
  }
 }
 assert.ok(n > 3000, `${n}`);
});
test('Lo que se busca alrededor de la cámara crece con lo que se aleja, y en la calle es lo de siempre', () => {
 for (const e of [DETRAS, DETRAS_VERTICAL]) assert.equal(radioCamara(e), 6);
 for (const aspecto of [0.5, 1.6]) { const e = encuadreColgado(aspecto, 99); assert.ok(radioCamara(e) >= Math.hypot(e.distancia, e.lado) + AJUSTES.vertical.hombro + 0.22, `${aspecto}`); }
});
test('La cámara se abre y baja más la vista cuanto más alto se cuelga; a pie de calle, como siempre', () => {
 for (const aspecto of [0.5, 1.6]) {
  const altos = [0, 3.2, 6.4, 9.6, 12.8, 16, 19.2], cab = altos.map(a => cabeceoColgado(aspecto, FOV_CALLE, a)), dis = altos.map(a => encuadreColgado(aspecto, a).distancia);
  for (let k = 1; k < altos.length; k++) assert.ok(cab[k] <= cab[k - 1] + 1e-9 && dis[k] >= dis[k - 1], `${altos[k]}`);
  assert.ok(Math.abs(cab[0]) < 0.05, `${cab[0]}`);
  // Entre dos niveles y los dos de debajo, la vista cambia a ojo.
  assert.ok(cab[2] - cab[4] > 0.2, `${cab[2]} ${cab[4]}`);
 }
});
