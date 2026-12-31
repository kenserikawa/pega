import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { medidas, type Pieza } from '../calle/graffiti.ts';
import { crearMundo, type Mundo } from '../calle/mundo.ts';
import { pieDe, type Sitio, tramos } from '../calle/pared.ts';
import { correrEncuadre, encuadreDe, enElBorde, impactoDe, libreHasta, llevarEncuadre, puestoConChorro, subirEncuadre, vistaInicial, zonaParaBoceto, zonaParaExtintor, zonaParaPintar } from '../calle/zonas.ts';

/** Una pared al sur de «e», en z = 50, de x = 50 en adelante: s = x − 50. */
const mundo = (altura: number, largo = 12, otros: Zona['edificios'] = []): Mundo => {
 const x = 50 + largo;
 const z: Zona = {
  version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
  limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
  edificios: [{ id: 'e', planta: [[50, 50], [x, 50], [x, 60], [50, 60], [50, 50]], plantas: 3, altura }, ...otros],
  calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [],
 };
 return crearMundo(z);
};
const M = mundo(12), BAJA = mundo(4);
const AQUI: Punto = [56, 48]; // delante de s = 6
const pieza = (s: number, y = 1.25, ancho = 2, alto = 1.5, id = 'g1'): Pieza => ({ id, edificio: 'e', tramo: 0, s, y, ancho, alto, fecha: '2026-12-27T10:00:00.000Z', trazos: [] });
const zona = (m: Mundo, piezas: Pieza[], impacto: number, desde = AQUI) => {
 const r = zonaParaExtintor(m, desde, piezas, impacto);
 assert.ok(typeof r === 'object', String(r));
 const { s, y } = r.sitio, { ancho, alto } = medidas(r.sitio);
 return { s, y, ancho, alto, abajo: y - alto / 2, pieza: r.pieza };
};
type Caja = { s: number; y: number; ancho: number; alto: number };
/** ¿Se pisan: a la vez en s y en altura? */
const pisa = (a: Caja, p: Pieza) => Math.abs(a.s - p.s) < (a.ancho + medidas(p).ancho) / 2 - 1e-6 && Math.abs(a.y - p.y) < (a.alto + medidas(p).alto) / 2 - 1e-6;
const casi = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('extintor: sin pared a mano, lejos', () => assert.equal(zonaParaExtintor(M, [56, 40], [], 3), 'lejos'));
test('el y sale del impacto', () => {
 const a = zona(M, [], 3), b = zona(M, [], 7);
 casi(a.abajo, 0.5); assert.deepEqual([a.alto, a.ancho, a.s, a.pieza], [6, 6, 6, null]);
 casi(b.abajo, 2); casi(b.y + b.alto / 2, 8);
 assert.notEqual(a.y, b.y);
 casi(zona(M, [], 4.2).y, 4.2);
});
test('cabe bajo el alero', () => {
 const r = zona(BAJA, [], 3);
 assert.equal(r.alto, 3.5); assert.ok(r.y + r.alto / 2 <= 4);
 assert.equal(zonaParaExtintor(mundo(2.5), AQUI, [], 2), 'no-cabe');
});
test('no llega a 9', () => assert.equal(zonaParaExtintor(M, AQUI, [], 9), 'alto'));
test('misma s, distinta altura: empieza encima de la de lata y no la devuelve', () => {
 const r = zona(M, [pieza(6)], 1);
 casi(r.abajo, 2); assert.equal(r.alto, 6); assert.equal(r.pieza, null);
});
test('se retoma la alta a su altura', () => {
 const alta = pieza(6.5, 5, 6, 6);
 const r = zona(M, [pieza(6), alta], 5);
 assert.equal(r.pieza, alta);
 assert.deepEqual([r.s, r.y, r.ancho, r.alto], [6.5, 5, 6, 6]);
});
test('no hay dos altas una sobre otra: si la zona pisaría una sin darle el chorro, sin-hueco', () => {
 assert.equal(zonaParaExtintor(M, AQUI, [pieza(6, 4.5, 12, 3)], 1), 'sin-hueco');
});
test('la zona se estrecha para no pisar la alta de al lado', () => {
 const otra = pieza(9.5, 4, 3, 5); // de 8 a 11 m
 const r = zona(M, [otra], 3);
 assert.equal(r.pieza, null); assert.ok(r.ancho < 6 && r.ancho >= 2); assert.ok(!pisa(r, otra));
});
test('lata al lado: el suelo sube y no se tapa', () => {
 const lata = pieza(9); // de 8 a 10 m
 const r = zona(M, [lata], 1);
 assert.ok(!pisa(r, lata)); assert.equal(r.ancho, 6); casi(r.abajo, 2);
});
test('lata al lado bajo un alero bajo: el ancho baja y no se tapa', () => {
 const lata = pieza(9);
 const r = zona(BAJA, [lata], 1);
 assert.ok(!pisa(r, lata)); assert.ok(r.ancho < 6 && r.ancho >= 2); assert.equal(r.alto, 3.5); casi(r.abajo, 0.5);
});
test('lo que impiden las piezas es sin-hueco, no no-cabe', () => {
 assert.equal(zonaParaExtintor(BAJA, AQUI, [pieza(6, 1.25, 12)], 1), 'sin-hueco');
});

test('la lata no roba la alta', () => {
 const alta = pieza(6, 3.5, 6, 6);
 assert.equal(zonaParaPintar(M, AQUI, [alta]), 'sin-hueco');
 assert.equal(zonaParaBoceto(M, AQUI, [alta]), 'sin-hueco');
 // Tampoco retomando una de lata que quedara debajo de ella.
 assert.equal(zonaParaPintar(M, AQUI, [pieza(6), alta]), 'sin-hueco');
});
test('la lata, delante de una alta estrecha, se va al lado', () => {
 const alta = pieza(6, 1.75, 2, 2.5), r = zonaParaPintar(M, AQUI, [alta]);
 assert.ok(typeof r === 'object' && !r.pieza);
 assert.ok(!pisa({ s: r.sitio.s, y: r.sitio.y, ...medidas(r.sitio) }, alta));
});
test('la lata, al crecer, tampoco pisa una alta: ni por arriba ni por los lados', () => {
 for (const altas of [[pieza(6, 5, 6, 6)], [pieza(2, 3.5, 3, 6, 'g1'), pieza(10, 3.5, 3, 6, 'g2')]]) {
  const r = zonaParaPintar(M, AQUI, altas);
  assert.ok(typeof r === 'object' && !r.pieza, String(r));
  const caja = { s: r.sitio.s, y: r.sitio.y, ...medidas(r.sitio) };
  assert.ok(altas.every(p => !pisa(caja, p)), JSON.stringify(caja));
 }
});
test('sin altas, la lata como siempre', () => {
 const caja = (piezas: Pieza[], desde = AQUI) => { const r = zonaParaPintar(M, desde, piezas); assert.ok(typeof r === 'object'); return [r.sitio.s, r.sitio.y, r.sitio.ancho, r.sitio.alto, r.pieza?.id ?? null]; };
 assert.deepStrictEqual(caja([]), [6, 1.45, 3, 1.9, null]);
 assert.deepStrictEqual(caja([pieza(6)]), [6, 1.25, 2, 1.5, 'g1']);
 assert.deepStrictEqual(caja([pieza(2.8), pieza(8.5, 1.25, 2.6, 1.9, 'g2')]), [5.7, 1.45, 3, 1.9, null]);
});

// Lata pintada colgado: ocupa su hueco, no toda la pared de debajo.
const nivel1 = pieza(6, 4.65, 2, 1.9), nivel2 = pieza(6, 7.85, 2, 1.9); // de 3,7 a 5,6 y de 6,9 a 8,8
const va = (m: Mundo, piezas: Pieza[], impacto: number, de: number, a: number) => {
 const r = zona(m, piezas, impacto);
 casi(r.abajo, de); casi(r.y + r.alto / 2, a); assert.equal(r.pieza, null); assert.equal(r.ancho, 6);
 assert.ok(piezas.every(p => !pisa(r, p)));
};
test('lata en el nivel 2: debajo se pinta', () => va(M, [nivel2], 3, 0.5, 6.5));
test('lata en el nivel 1, pared de 7 m: la zona va al hueco de abajo, aunque se apunte encima', () => {
 va(mundo(7), [nivel1], 2, 0.5, 3.7);
 va(mundo(7), [nivel1], 6.5, 0.5, 3.7);
});
test('lata en el nivel 1, pared de 12 m: apuntando encima, el hueco de arriba', () => va(M, [nivel1], 7, 5.6, 8));
test('impacto en el alcance justo y por debajo de la zona mínima', () => {
 va(M, [], 8, 2, 8);
 va(M, [], 0.2, 0.5, 6.5);
});
test('se retoma la alta con el chorro justo en su borde', () => {
 const alta = pieza(6, 3.7, 6, 3.4); // hasta 5,4, que en coma flotante queda un pelo más allá de la mitad
 assert.equal(zona(M, [alta], 5.4).pieza, alta);
});

// ---------- el encuadre ----------
const ALTA: Sitio = { tramo: tramos({ id: 'e', planta: [[50, 50], [62, 50], [62, 60], [50, 60], [50, 50]], plantas: 3, altura: 12 })[0], s: 6, y: 3.5, ancho: 6, alto: 6 };
test('el encuadre: 3 × 1,9 m, o la pieza entera si es menor', () => {
 assert.deepEqual(encuadreDe({ ancho: 6, alto: 6 }), { ancho: 3, alto: 1.9 });
 assert.deepEqual(encuadreDe({ ancho: 2, alto: 1.5 }), { ancho: 2, alto: 1.5 });
});
test('sube y baja sin salirse de la pieza', () => {
 casi(subirEncuadre(3, ALTA, 1), 4); casi(subirEncuadre(3, ALTA, 9), 5.55); casi(subirEncuadre(3, ALTA, -9), 1.45);
 casi(subirEncuadre(7, { ...ALTA, alto: 1.5, y: 1.25 }, 0), 1.25);
});
test('a los lados, igual', () => {
 casi(correrEncuadre(0, ALTA, 9), 1.5); casi(correrEncuadre(0, ALTA, -9), -1.5); casi(correrEncuadre(0, { ...ALTA, ancho: 2 }, 9), 0);
});
test('empieza a la altura del chorro y delante de quien pinta, dentro de la pieza', () => {
 casi(vistaInicial(ALTA, AQUI, 4).v, 4); casi(vistaInicial(ALTA, AQUI, 0.5).v, 1.45); casi(vistaInicial(ALTA, AQUI, 4).u, 0);
 // Mirando la pared desde z < 50, la derecha es hacia −x.
 casi(vistaInicial(ALTA, [57, 48], 4).u, -1);
});
test('cerca del borde de la pantalla, hacia dónde se corre', () => {
 assert.deepEqual(enElBorde(0.5, 0.5), [0, 0]); assert.deepEqual(enElBorde(0.5, 0.16), [0, 0]);
 assert.deepEqual(enElBorde(0.5, 0.1), [0, 1]); assert.deepEqual(enElBorde(0.1, 0.9), [-1, -1]); assert.deepEqual(enElBorde(1.2, 0.5), [1, 0]);
});
test('el impacto: donde da la mirada en la pared, sobre su acera; si mira al suelo, el pie de la zona', () => {
 const mira = (dy: number, rumbo = 0) => impactoDe(M, AQUI, { origen: [56, 1.6, 46], dir: [Math.sin(rumbo), dy, Math.cos(rumbo)] }, rumbo);
 casi(mira(0), 1.6); casi(mira(1), 5.6); casi(mira(-1), 0.5); assert.ok(mira(3) > 8);
 casi(mira(1, Math.PI), 0.5); // de espaldas
});
test('la cámara se queda a la altura de los ojos y solo mira arriba; a los lados va con el encuadre', () => {
 const v = vistaInicial(ALTA, AQUI, 3), p = puestoConChorro(M, ALTA, AQUI, 3, v), pie = pieDe(ALTA.tramo, 6);
 assert.ok(p.camara[1] - pie > 1.4 && p.camara[1] - pie < 2.2, String(p.camara[1]));
 casi(p.mira[1], pie + 3);
 const sube = llevarEncuadre(M, ALTA, p, v, { ...v, v: 5 });
 assert.deepEqual(sube.camara, p.camara); casi(sube.mira[1], pie + 5); assert.deepEqual(sube.pies, p.pies);
 const der = llevarEncuadre(M, ALTA, p, v, { ...v, u: v.u + 0.5 });
 casi(der.camara[0], p.camara[0] - 0.5); casi(der.mira[0], p.mira[0] - 0.5); casi(der.camara[2], p.camara[2]);
});
test('de lado, si la cámara choca se para, y al volver queda donde estaba', () => {
 const v = vistaInicial(ALTA, AQUI, 3), p = puestoConChorro(M, ALTA, AQUI, 3, v), [x, , z] = p.camara;
 // Una caseta a 1 m de la cámara, hacia la derecha (−x).
 const m = mundo(12, 12, [{ id: 'c', planta: [[x - 2, z - 1], [x - 1, z - 1], [x - 1, z + 1], [x - 2, z + 1], [x - 2, z - 1]], plantas: 1, altura: 3 }]);
 const fuera = { ...v, u: 1.5 }, a = llevarEncuadre(m, ALTA, p, v, fuera);
 assert.ok(x - a.camara[0] > 0.6 && x - a.camara[0] < 1, String(x - a.camara[0]));
 casi(a.mira[0], p.mira[0] - 1.5);
 assert.deepEqual(llevarEncuadre(m, ALTA, p, v, { ...v, u: 1.4 }).camara.map(k => k.toFixed(2)), a.camara.map(k => k.toFixed(2)), 'parada, no da saltos');
 assert.deepEqual(llevarEncuadre(m, ALTA, p, v, v).camara, p.camara);
});
test('lo libre de la pantalla llega hasta lo que tape esa columna', () => {
 const paneles = [{ left: 12, right: 378, top: 680 }, { left: 16, right: 136, top: 540 }];
 assert.deepEqual([libreHasta(200, 844, paneles), libreHasta(60, 844, paneles), libreHasta(385, 844, paneles), libreHasta(60, 844, [])], [680, 540, 844, 844]);
});
