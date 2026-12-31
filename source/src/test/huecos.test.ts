// La regla de la calle en el juego: los patios tapados al montar el mundo, la red de seguridad y las escaleras de mano entre tejados.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dentro } from '../../datos/lib/plano.ts';
import type { Edificio, Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { aristasClaraboyas } from '../calle/aristas.ts';
import { claraboyasDe, esTapa, type Hueco, pasoRed, redNueva, tapar, tapasDe } from '../calle/huecos.ts';
import { HUECOS, MANOS } from '../calle/huecosMalasana.ts';
import { crearMundo, edificioBajo, libre } from '../calle/mundo.ts';
import { lados, tramos } from '../calle/pared.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { MUROS } from '../calle/soportes.ts';
import { desatascar, dondeGuardar, escaleraAMano, islaDe, pasoSubida, ponerAleros, ponerEscaleras, ponerManos, type Subida } from '../calle/vertical.ts';
import { zonaReal } from './zonaReal.ts';

const V = AJUSTES.vertical, REAL = zonaReal(), TAPADA = tapar(REAL, HUECOS);
const cuadro = (id: string, x0: number, z0: number, x1: number, z1: number, plantas: number): Edificio => ({ id, planta: [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], plantas, altura: plantas * 3.2 });
const zona = (edificios: Edificio[]): Zona => ({ ...REAL, id: 'prueba', limite: [[-60, -60], [60, -60], [60, 60], [-60, 60]], edificios, calles: [], pegables: [], cruces: [], aceras: [], peatonales: [], vados: [], relieve: undefined } as unknown as Zona);

test('Tapar: el barrio que se carga no cambia, y el tapado es siempre el mismo objeto', () => {
 const antes = REAL.edificios.length;
 assert.equal(tapar(REAL, HUECOS), TAPADA);
 assert.equal(REAL.edificios.length, antes);
 assert.equal(TAPADA.edificios.length, antes + tapasDe(HUECOS).length);
 assert.deepEqual(TAPADA.edificios.slice(0, antes), REAL.edificios); // los de siempre, en su sitio y los mismos
 assert.ok(TAPADA.edificios.slice(antes).every(e => esTapa(e.id)) && !REAL.edificios.some(e => esTapa(e.id)));
});

test('Una tapa no tiene fachada: ni se pega ni se pinta en ella, y ningún id suyo llega al servidor', () => {
 const m = crearMundo(TAPADA, VALLAS, RECINTOS, MUROS), tapa = TAPADA.edificios.find(e => esTapa(e.id))!;
 assert.deepEqual(tramos(tapa, m.terreno), []);
 assert.ok(lados(tapa, m.terreno).length >= 3);
});

test('En el centro del patio mayor ya no se cabe a pie de calle, y encima hay tejado', () => {
 const m = crearMundo(TAPADA, VALLAS, RECINTOS, MUROS), antes = crearMundo(REAL, VALLAS, RECINTOS, MUROS), h = HUECOS.find(x => !x.deja && x.luz)!, p: Punto = [h.luz![0], h.luz![1]];
 assert.equal(libre(antes, p), true);
 assert.equal(libre(m, p), false);
 assert.ok(esTapa(edificioBajo(m, p, Infinity)!.id));
});

test('Claraboyas: una por patio en el que cabe, dentro de su tapa, y con su marco y su raya de brillo desde el aire', () => {
 const l = claraboyasDe(HUECOS), tapas = new Map(tapasDe(HUECOS).map(e => [e.id, e]));
 assert.equal(l.length, HUECOS.filter(h => !h.deja && h.luz).length);
 assert.ok(l.length > 500);
 for (const c of l) { const e = tapas.get(c.tapa); assert.ok(e, c.tapa); const medio: Punto = [(c.esquinas[0][0] + c.esquinas[2][0]) / 2, (c.esquinas[0][1] + c.esquinas[2][1]) / 2]; assert.ok(dentro(medio, e.planta.slice(0, -1)), c.tapa); }
 const una = aristasClaraboyas([{ esquinas: [[0, 0], [2, 0], [2, 2], [0, 2]], alto: 7 }]);
 assert.equal(una.length, 30); // cuatro lados y la raya
 assert.ok([...una].every((v, k) => k % 3 !== 1 || v === 7));
 assert.deepEqual(claraboyasDe([{ c: [0, 0], m2: 9, deja: true, tapas: [[640, 0, 0, 30, 0, 0, 30, -30, 0]], luz: [1.5, 1.5, 1.2, 0, 0] } satisfies Hueco]), []);
});

test('Red de seguridad: apartar de una pared o sacar de dentro de un edificio es al momento; de donde se cabe pero no hay salida, a los 3 s, y lo cuenta', () => {
 const r = AJUSTES.calle.red, de: Punto = [0, 0], x = { de, cabia: true, seQueda: true, ahora: 10 };
 assert.equal(r.espera, 3);
 assert.deepEqual(pasoRed(redNueva(), { ...x, a: null }, r), { red: redNueva(), hace: 'nada' });
 assert.equal(pasoRed(redNueva(), { ...x, a: [0.5, 0] }, r).hace, 'aparta');
 assert.equal(pasoRed(redNueva(), { ...x, a: [0.5, 0], seQueda: false }, r).hace, 'nada'); // se ha movido: ya no está en la pared
 // Dentro de un edificio no se cabe: fuera ya, esté la calle lo lejos que esté, y sin contarlo.
 assert.deepEqual(pasoRed(redNueva(), { ...x, a: [30, 0], cabia: false }, r), { red: redNueva(), hace: 'aparta' });
 const uno = pasoRed(redNueva(), { ...x, a: [30, 0] }, r);
 assert.deepEqual(uno, { red: { desde: 10, rescates: 0 }, hace: 'nada' });
 assert.equal(pasoRed(uno.red, { ...x, a: [30, 0], ahora: 12.9, seQueda: false }, r).hace, 'nada');
 assert.deepEqual(pasoRed(uno.red, { ...x, a: [30, 0], ahora: 13, seQueda: false }, r), { red: { desde: null, rescates: 1 }, hace: 'saca' }); // aunque dé vueltas
 // Lo que se tarda en mirarlo también cuenta: si costó más de 3 s saberlo, sale ya.
 assert.equal(pasoRed(redNueva(), { ...x, a: [30, 0], ahora: 14, empezo: 10.5 }, r).hace, 'saca');
 assert.deepEqual(pasoRed(redNueva(), { ...x, a: [30, 0], ahora: 12, empezo: 10.5 }, r).red, { desde: 10.5, rescates: 0 });
 // Si entretanto encuentra salida, la cuenta vuelve a empezar.
 assert.deepEqual(pasoRed(uno.red, { ...x, a: null, ahora: 11 }, r).red, { desde: null, rescates: 0 });
});

test('Red de seguridad a 0: en Malasaña, desde lo alto de cada escalera y por todos los tejados a los que se llega andando, siempre hay vuelta', () => {
 const m = crearMundo(TAPADA, VALLAS, RECINTOS, MUROS), suyos = TAPADA.edificios.filter(e => [...V.escaleras, ...V.aleros].some(x => x.edificio === e.id)).flatMap(e => tramos(e, m.terreno));
 ponerEscaleras(m, suyos); ponerAleros(m, suyos); ponerManos(m, MANOS, TAPADA.edificios);
 assert.equal(m.escaleras!.length, V.escaleras.length);
 assert.equal(m.manos!.length, MANOS.length);
 const cruce = (TAPADA.cruces.find(c => c.id === AJUSTES.esquina.cruce) ?? TAPADA.cruces[0]).p;
 let mirados = 0;
 for (const e of m.escaleras!) {
  assert.equal(desatascar(m, e.arriba, e.yArriba, cruce), null, `escalera de ${e.tramo.edificio}`);
  for (const t of islaDe(m, e)) {
   const planta = t.planta.slice(0, -1), y = m.terreno.base(t) + t.altura;
   // Un punto del tejado en el que se quepa: el centro de la planta o, si cae fuera, junto a alguna esquina.
   const p = [[planta.reduce((s, q) => s + q[0], 0) / planta.length, planta.reduce((s, q) => s + q[1], 0) / planta.length] as Punto, ...planta.map((q, k): Punto => { const o = planta[(k + 2) % planta.length]; return [q[0] + (o[0] - q[0]) * 0.3, q[1] + (o[1] - q[1]) * 0.3]; })].find(q => edificioBajo(m, q, y) === t && libre(m, q, true, y));
   if (!p) continue;
   assert.equal(desatascar(m, p, y, cruce), null, `tejado de ${t.id}`);
   mirados++;
  }
 }
 assert.ok(mirados >= V.escaleras.length, String(mirados));
});

test('Escalera de mano: del tejado bajo al alto y vuelta, solo para el jugador, y se guarda en el tejado de abajo', () => {
 // Dos casas pegadas, de dos y de cuatro plantas: 6,4 m de escalón, que no se trepa ni se salta.
 const baja = cuadro('baja', 0, 0, 10, 10, 2), alta = cuadro('alta', 10, 0, 20, 10, 4), z = zona([baja, alta]), m = crearMundo(z);
 const lado = lados(alta, m.terreno).find(t => Math.abs(t.a[0] - 10) < 1e-6 && Math.abs(t.b[0] - 10) < 1e-6)!;
 ponerManos(m, [{ edificio: 'alta', tramo: lado.indice, s: lado.largo / 2 }, { edificio: 'no-esta', tramo: 0, s: 1 }], z.edificios);
 assert.equal(m.manos!.length, 1);
 assert.equal(m.escaleras, undefined); // no van con las de incendios: la policía y el helicóptero no saben de ellas
 const e = m.manos![0];
 assert.equal(e.tipo, 'vertical');
 assert.ok(Math.abs(e.yPie - 6.4) < 1e-6 && Math.abs(e.yArriba - 12.8) < 1e-6);
 assert.equal(edificioBajo(m, e.pie, e.yPie), baja);
 assert.equal(edificioBajo(m, e.arriba, e.yArriba), alta);
 // Desde abajo, de cara a la pared, se sube; desde arriba, de espaldas a ella, se baja. Desde la calle no hay nada.
 assert.deepEqual(escaleraAMano(m, e.pie, e.yPie, e.rumbo), { e, sube: true });
 assert.deepEqual(escaleraAMano(m, e.arriba, e.yArriba, e.rumbo + Math.PI), { e, sube: false });
 assert.equal(escaleraAMano(m, e.pie, 0, e.rumbo), null);
 for (const sube of [true, false]) {
  const x: Subida = { e, sube, t: 0 };
  let q = pasoSubida(x, 1 / 60), n = 0;
  assert.deepEqual(dondeGuardar(m, { p: q.p, y: q.y, estado: 'suelo' }, { subida: x }), { p: e.pie, y: e.yPie });
  while (!q.acaba && n++ < 6000) { q = pasoSubida(x, 1 / 60); assert.ok(q.y >= e.yPie - 1e-6 && q.y <= e.yArriba + 1e-6); }
  assert.ok(q.acaba);
  assert.deepEqual([q.p, q.y], sube ? [e.arriba, e.yArriba] : [e.pie, e.yPie]);
 }
 // La que saldría de la calle no se pone: para eso están las de incendios.
 const sola = zona([alta]), m2 = crearMundo(sola);
 ponerManos(m2, [{ edificio: 'alta', tramo: lado.indice, s: lado.largo / 2 }], sola.edificios);
 assert.deepEqual(m2.manos, []);
});
