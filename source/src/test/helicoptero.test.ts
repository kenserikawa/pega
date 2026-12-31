// El helicóptero: cuándo sale, lo que tarda, dónde baja el policía y la escalera que corta. Cuentas puras, sin escena.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Edificio, Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { debeSalir, haySalida, type Helicoptero, llamar, pasoHelicoptero } from '../calle/helicoptero.ts';
import { crearMundo, enTejado, libre, type Mundo } from '../calle/mundo.ts';
import { tramos } from '../calle/pared.ts';
import { MUROS } from '../calle/soportes.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { crearEscalera, escaleraAMano, ponerEscaleras } from '../calle/vertical.ts';
import { zonaReal } from './zonaReal.ts';

const BASE = 5;
const caja4 = (id: string, x0: number, z0: number, x1: number, z1: number, altura: number): Edificio =>
 ({ id, planta: [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], plantas: 4, altura });
// Una casa de 16 m con escalera y, aparte, una caseta de 1,5 m: en su pared no cabe ni un nivel de pintar.
const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
 limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [caja4('casa', 50, 50, 60, 60, 16), caja4('caseta', 100, 50, 110, 60, 1.5)],
 calles: [40, 150].map((z, k) => ({ id: `c${k}`, nombre: 'Prueba', eje: [[-50, z], [250, z]] as Punto[], ancho: 6, sentido: 'doble' as const, peatonal: false })), pegables: [], cruces: [], fuentes: [], peatonales: [],
 aceras: [[[[-90, 4], [290, 4], [290, 290], [-90, 290]]]],
 relieve: { x0: -100, z0: -100, paso: 100, columnas: 5, cotas: Array.from({ length: 25 }, () => BASE * 100) },
};
const ARRIBA = BASE + 16, A: Punto = [55, 55], DT = 0.1;
/** La casa con su escalera en la fachada que da a z = 50. */
function conEscalera() {
 const m = crearMundo(ZONA), t = tramos(ZONA.edificios[0], m.terreno).find(x => x.normal[1] < -0.9)!, e = crearEscalera(m, t, 5)!;
 m.escaleras = [e];
 return { m, e };
}
/** Pasos de `dt` hasta `segundos`, con lo que baje en cada uno. */
function andar(h: Helicoptero | null, segundos: number, blanco = A, y = ARRIBA, sigue = true) {
 const bajan: Punto[] = [];
 for (let k = 0; h && k < Math.round(segundos / DT); k++) {
  const r = pasoHelicoptero(h, blanco, y, DT, sigue);
  h = r.h;
  if (r.baja) bajan.push(r.baja);
 }
 return { h, bajan };
}

test('debeSalir: solo con calor 4, en alto y con salida', () => {
 assert.equal(debeSalir(4, true, true), true);
 for (const nivel of [0, 1, 2, 3]) assert.equal(debeSalir(nivel, true, true), false);
 assert.equal(debeSalir(4, false, true), false);
 assert.equal(debeSalir(4, true, false), false);
});

test('haySalida: desde una azotea con rapel posible; en la calle, sin anclaje o bajo tierra, no', () => {
 const { m } = conEscalera();
 assert.equal(haySalida(m, A, ARRIBA), true);
 assert.equal(haySalida(m, [55, 45], BASE), false, 'en la calle');
 assert.equal(haySalida(m, [105, 55], BASE + 1.5), false, 'en la caseta');
 assert.equal(haySalida({ ...m, techo: () => BASE + 30 } as Mundo, A, ARRIBA), false, 'bajo tierra');
});

test('llega desde lejos, en línea recta, y está encima a los 4 s', () => {
 const { m, e } = conEscalera(), h = llamar(m, A, ARRIBA, e);
 assert.equal(h.fase, 'viene');
 assert.ok(Math.abs(Math.hypot(h.p[0] - A[0], h.p[1] - A[1]) - AJUSTES.helicoptero.lejos) < 1e-9);
 assert.ok(h.y > ARRIBA);
 const casi = andar(h, AJUSTES.aviso - DT);
 assert.equal(casi.h!.fase, 'viene');
 assert.deepEqual(casi.bajan, []);
 // En línea recta: a mitad de camino está en el segmento, a mitad de distancia.
 const medio = andar(h, AJUSTES.aviso / 2).h!;
 assert.ok(Math.abs(medio.p[0] - (h.p[0] + A[0]) / 2) < 1e-6 && Math.abs(medio.p[1] - (h.p[1] + A[1]) / 2) < 1e-6);
 const ya = andar(h, AJUSTES.aviso);
 assert.equal(ya.h!.fase, 'encima');
 assert.deepEqual(ya.h!.p, A);
});

test('baja una sola vez, sobre el tejado y junto a la escalera', () => {
 const { m, e } = conEscalera(), { bajan } = andar(llamar(m, A, ARRIBA, e), 12);
 assert.equal(bajan.length, 1);
 const [p] = bajan;
 assert.ok(enTejado(m, p, e.yArriba) && libre(m, p, true, e.yArriba));
 assert.ok(Math.hypot(p[0] - e.arriba[0], p[1] - e.arriba[1]) < 0.5);
});

test('sin decirle por dónde subiste, corta la escalera más cercana de las que llegan', () => {
 const { m, e } = conEscalera(), r = andar(llamar(m, A, ARRIBA, null), AJUSTES.aviso);
 assert.equal(r.h!.corta, e);
 assert.equal(r.bajan.length, 1);
});

test('sin ninguna escalera, ni corta ni baja nadie', () => {
 const m = crearMundo(ZONA), r = andar(llamar(m, A, ARRIBA, null), AJUSTES.aviso);
 assert.equal(r.h!.fase, 'encima');
 assert.equal(r.h!.corta, null);
 assert.deepEqual(r.bajan, []);
});

test('encima, la escalera está cortada y no se le ofrece al jugador, ni para subir ni para bajar', () => {
 const { m, e } = conEscalera(), abajo = () => escaleraAMano(m, e.pie, e.yPie, e.rumbo), arriba = () => escaleraAMano(m, e.arriba, e.yArriba, e.rumbo + Math.PI);
 let h = llamar(m, A, ARRIBA, e);
 assert.ok(abajo() && arriba(), 'viniendo, todavía se puede');
 h = andar(h, AJUSTES.aviso).h!;
 assert.equal(h.corta, e);
 assert.equal(abajo(), null);
 assert.equal(arriba(), null);
});

test('te sigue a la calle sin perder altura', () => {
 const { m, e } = conEscalera(), h = andar(llamar(m, A, ARRIBA, e), AJUSTES.aviso).h!;
 const luego = andar(h, 5, [55, 30], BASE).h!;
 assert.deepEqual(luego.p, [55, 30]);
 assert.equal(luego.y, h.y);
});

test('al acabar la persecución se va, suelta la escalera y desaparece', () => {
 const { m, e } = conEscalera(), h = andar(llamar(m, A, ARRIBA, e), AJUSTES.aviso).h!;
 const yendo = pasoHelicoptero(h, A, ARRIBA, DT, false);
 assert.equal(yendo.h!.fase, 'se-va');
 assert.equal(yendo.baja, null);
 assert.ok(escaleraAMano(m, e.pie, e.yPie, e.rumbo), 'ya no está cortada');
 // Ya no vuelve, aunque te vean otra vez: la siguiente es otra llamada.
 assert.equal(andar(yendo.h, 1).h!.fase, 'se-va');
 assert.equal(andar(yendo.h, AJUSTES.aviso).h, null);
});

test('si te pierden mientras viene, se va sin bajar a nadie ni cortar nada', () => {
 const { m, e } = conEscalera(), medio = andar(llamar(m, A, ARRIBA, e), 2).h!, r = andar(medio, 10, A, ARRIBA, false);
 assert.equal(r.h, null);
 assert.deepEqual(r.bajan, []);
 assert.ok(!e.cortada);
});

test('en el barrio, desde lo alto de las ocho escaleras hay salida', () => {
 const Z = zonaReal(), m = crearMundo(Z, VALLAS, RECINTOS, MUROS);
 ponerEscaleras(m, Z.edificios.filter(e => AJUSTES.vertical.escaleras.some(x => x.edificio === e.id)).flatMap(e => tramos(e, m.terreno)));
 assert.equal(m.escaleras!.length, 8);
 for (const e of m.escaleras!) {
  assert.equal(haySalida(m, e.arriba, e.yArriba), true, e.tramo.edificio);
  // Donde baja el policía se cabe de pie, en el tejado.
  assert.ok(enTejado(m, e.arriba, e.yArriba) && libre(m, e.arriba, true, e.yArriba), e.tramo.edificio);
 }
});
