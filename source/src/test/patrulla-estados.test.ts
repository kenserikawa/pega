import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearJugador } from '../calle/fisica.ts';
import { crearMundo } from '../calle/mundo.ts';
import { enRuta, Patrulla, type Ruta, type Suceso } from '../calle/patrulla.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z), RED = crearRed(Z), rutaDe = (p: Punto) => rutaHasta(RED, M, p);
const PARED: Punto = [81.7, 225.3], OCULTO: Punto = [110, 262]; // en la calle de la Luna, tras la esquina
const DT = 1 / 60;
type Jugador = { p: Punto; v: Punto; creando: boolean };
const en = (p: Punto, creando = true): Jugador => ({ p, v: [0, 0], creando });
/** Avanza hasta `segundos` (o hasta que `parar`) y devuelve los sucesos con su hora. */
function correr(x: Patrulla, segundos: number, j: (t: number) => Jugador, parar?: () => boolean) {
 const r: { t: number; s: Suceso }[] = [];
 let t = 0;
 for (; t < segundos && !parar?.(); t += DT) for (const s of x.avanzar(DT, j(t))) r.push({ t, s });
 return { sucesos: r, t, nombres: r.map(k => k.s) };
}
const nueva = (azar = () => 0) => new Patrulla(M, rutaDe, azar);
/** Una patrulla que acaba de avisar. */
function avisada(azar = () => 0): Patrulla {
 const x = nueva(azar);
 assert.deepEqual(correr(x, 30, () => en(PARED), () => x.estado.fase === 'aviso').nombres, ['aviso']);
 return x;
}
const AZARES = [() => 0, () => 0.999];

test('patrulla: pasear no la atrae', () => {
 const x = nueva();
 assert.deepEqual(correr(x, 300, () => en(PARED, false)).nombres, []);
 assert.deepEqual([x.estado.fase, x.estado.coche, x.alerta], ['calma', null, false]);
});
test('patrulla: la espera se acumula aunque se salga un rato', () => {
 const x = nueva();
 assert.deepEqual(correr(x, 10, () => en(PARED)).nombres, []);
 assert.deepEqual(correr(x, 60, () => en(PARED, false)).nombres, []);
 assert.deepEqual(correr(x, 5.1, () => en(PARED)).nombres, ['aviso']);
});
test('patrulla: el azar elige entre 15 y 25 s, y por qué extremo viene', () => {
 const x = nueva(() => 0.999);
 const r = correr(x, 30, () => en(PARED), () => x.alerta);
 assert.ok(Math.abs(r.t - 25) < 0.2, String(r.t));
 assert.notDeepEqual(x.estado.origen, avisada().estado.origen);
});
test('patrulla: al acabar la cuenta, el coche está parado enfrente y se bajan dos', () => {
 for (const azar of AZARES) {
  const x = avisada(azar), r = correr(x, 20, () => en(PARED), () => x.estado.fase === 'persecucion');
  assert.deepEqual(r.nombres, ['bajan']);
  assert.ok(Math.abs(r.t - AJUSTES.aviso) < 0.5, `${r.t} s`);
  assert.equal(x.estado.coche!.velocidad, 0);
  assert.equal(x.estado.agentes.length, 2);
  const c = x.estado.coche!.p;
  assert.ok(Math.hypot(c[0] - PARED[0], c[1] - PARED[1]) < 20);
 }
});
test('patrulla: quedarse acaba en pillado, una vez; los policías se van y la zona queda vigilada 45 s', () => {
 for (const azar of AZARES) {
  const x = avisada(azar), r = correr(x, 30, () => en(PARED), () => !!x.estado.vigilada);
  assert.deepEqual(r.nombres, ['bajan', 'atrapado', 'pillado']);
  const [, cogido, fin] = r.sucesos;
  assert.ok(Math.abs(fin.t - cogido.t - AJUSTES.detencion) < 0.1, 'antes de acabar, lo reducen en el suelo');
  assert.equal(x.alerta, false);
  assert.ok(Math.abs(x.estado.vigilada!.cuenta - 45) < 0.1);
  const v = correr(x, 60, () => en(PARED, false), () => !x.estado.vigilada);
  assert.deepEqual(v.nombres, []);
  assert.ok(Math.abs(v.t - 45) < 0.2, String(v.t));
  assert.deepEqual([x.estado.coche, x.estado.agentes.length], [null, 0]);
 }
});
/** Una patrulla que acaba de pillar a quien pintaba en PARED. */
function pillada(): Patrulla { const x = avisada(); correr(x, 30, () => en(PARED), () => !!x.estado.vigilada); return x; }
const a = (metros: number): Punto => [PARED[0], PARED[1] - metros];
test('patrulla: el veto llega a 60 m de donde te cogieron y dura 45 s', () => {
 const x = pillada();
 assert.deepEqual([x.vetado(a(59)), x.vetado(a(61))], [true, false]);
 correr(x, 45.1, () => en(PARED, false));
 assert.equal(x.vetado(a(0)), false);
});
test('patrulla: con una zona vigilada, pintar más allá sigue teniendo riesgo', () => {
 const x = pillada();
 AJUSTES.vigilada = 1000;
 try {
  const y = pillada(), r = correr(y, 120, () => en(a(75)), () => y.alerta);
  assert.deepEqual(r.nombres, ['aviso']);
  assert.ok(y.vetado(PARED), 'y la otra sigue vigilada');
 } finally { AJUSTES.vigilada = 45; }
 correr(x, 30, () => en(PARED, false), () => !x.estado.coche && !x.estado.agentes.length);
 x.llamar(PARED);
 assert.deepEqual(correr(x, 1, () => en(PARED, false)).nombres, [], 'dentro nadie se mete');
 x.llamar(a(75));
 assert.deepEqual(correr(x, 1, () => en(a(75), false)).nombres, ['aviso'], 'fuera, sí');
});
test('patrulla: tras pillarte, la siguiente espera es de 25 a 40 s pintando', () => {
 const x = pillada();
 correr(x, 90, () => en(PARED, false), () => !x.estado.vigilada);
 assert.ok(Math.abs(correr(x, 60, () => en(PARED), () => x.alerta).t - 25) < 0.2);
});
const recta = (cruce: number, largo: number, mas: Partial<Ruta> = {}): Ruta => ({ puntos: [[0, 0], [largo, 0]], largo, cruce, ...mas });
const VACIO = crearMundo({ ...Z, edificios: [], pegables: [], calles: [], aceras: [], peatonales: [], relieve: undefined, limite: [[-500, -500], [500, -500], [500, 500], [-500, 500], [-500, -500]] });
/** Llaman, viene, no encuentra a nadie y se va. Devuelve por dónde ha pasado el coche. */
function visita(r: Ruta, azar = () => 0) {
 const x = new Patrulla(VACIO, () => r, azar), pasos: { p: Punto; rumbo: number }[] = [];
 x.llamar(enRuta(r, r.cruce).p);
 let venido = false;
 correr(x, 120, () => { if (x.estado.coche) { venido = true; pasos.push(x.estado.coche); } return en([400, 400], false); }, () => venido && !x.estado.coche);
 assert.equal(x.estado.coche, null, 'se va');
 return pasos;
}
test('patrulla: en un callejón entra por el lado largo y sale marcha atrás, sin saltos ni media vuelta', () => {
 for (const azar of AZARES) for (const r of [recta(100, 110), recta(10, 110)]) {
  const pasos = visita(r, azar), fondo = r.cruce > 55 ? 1 : -1;
  assert.ok(pasos.every(c => Math.abs(c.rumbo - (fondo * Math.PI) / 2) < 1e-6), 'siempre mira al fondo');
  for (let i = 1; i < pasos.length; i++) assert.ok(Math.abs(pasos[i].p[0] - pasos[i - 1].p[0]) < 0.2);
  assert.ok(Math.abs(pasos.at(-1)!.p[0] - (fondo > 0 ? 0 : 110)) < 0.5, 'se va por donde vino');
 }
});
test('patrulla: al doblar una esquina gira poco a poco', () => {
 const pasos = visita({ puntos: [[0, 0], [100, 0], [100, 120]], largo: 220, cruce: 110 });
 let max = 0;
 for (let i = 1; i < pasos.length; i++) { const d = pasos[i].rumbo - pasos[i - 1].rumbo; max = Math.max(max, Math.abs(Math.atan2(Math.sin(d), Math.cos(d)))); }
 assert.ok(max > 0 && max < Math.PI / 4, String(max));
});
test('patrulla: por una peatonal no pasa de 5 m/s', () => {
 const rapidez = (r: Ruta) => { const p = visita(r); return Math.max(...p.slice(1).map((c, i) => Math.hypot(c.p[0] - p[i].p[0], c.p[1] - p[i].p[1]) / DT)); };
 assert.ok(rapidez(recta(120, 240, { lentos: [true] })) < 5.01);
 assert.ok(rapidez(recta(120, 240, { lentos: [false] })) > 7);
});
test('patrulla: donde no llega ninguna calle no viene, y vuelve a esperar', () => {
 const x = new Patrulla(M, () => null, () => 0);
 x.llamar(PARED);
 assert.deepEqual(correr(x, 100, () => en(PARED)).nombres, []);
 assert.deepEqual([x.estado.fase, x.estado.coche], ['calma', null]);
});
test('patrulla: si no dan contigo te libras; vuelven al coche y se van', () => {
 for (const azar of AZARES) {
  const x = avisada(azar), r = correr(x, 60, () => en(OCULTO, false), () => x.estado.fase === 'calma');
  assert.deepEqual(r.nombres, ['bajan', 'escapas']);
  assert.ok(r.t < 15, `${r.t} s`);
  assert.equal(x.estado.agentes.length, 2);
  const c = x.estado.coche!.p;
  correr(x, 60, () => en(OCULTO, false), () => { assert.ok(!x.estado.agentes.length || x.estado.coche!.p[0] === c[0], 'el coche los espera'); return !x.estado.agentes.length; });
  assert.deepEqual(correr(x, 60, () => en(OCULTO, false), () => !x.estado.coche).nombres, []);
  assert.equal(x.estado.coche, null);
  assert.ok(correr(x, 60, () => en(PARED)).nombres.includes('aviso'), 'y vuelve a haber patrullas');
 }
});
test('patrulla: un fotograma de 10 s no la adelanta de golpe', () => {
 const x = avisada(), antes = x.estado.cuenta;
 assert.deepEqual(x.avanzar(10, en(PARED)), []);
 assert.ok(antes - x.estado.cuenta <= 0.1 + 1e-9);
});
test('patrulla: el coche va por la ruta sin saltos', () => {
 const x = avisada();
 let antes = x.estado.coche!.p, max = 0;
 correr(x, 90, () => { const p = x.estado.coche!.p; max = Math.max(max, Math.hypot(p[0] - antes[0], p[1] - antes[1])); antes = p; return en(OCULTO, false); }, () => !x.estado.coche);
 assert.ok(max <= AJUSTES.coche.velocidad * DT + 0.01, String(max));
});
test('patrulla: mientras lo reducen sigue en alerta y ya no se puede escapar', () => {
 const x = avisada();
 correr(x, 30, () => en(PARED), () => x.estado.fase === 'detenido');
 assert.ok(x.alerta && x.estado.detenido === 0);
 assert.deepEqual(correr(x, 1, () => en(OCULTO, false)).nombres, []);
 assert.ok(Math.abs(x.estado.detenido! - 1) < 0.05);
});
test('patrulla: si llaman, viene enseguida a donde pintabas, aunque ya no estés', () => {
 const x = nueva();
 x.llamar(PARED);
 const r = correr(x, 30, () => en(OCULTO, false), () => x.estado.fase === 'calma' && x.estado.agentes.length > 0);
 assert.deepEqual(r.nombres, ['aviso', 'bajan', 'escapas']);
 assert.ok(r.sucesos[1].t < AJUSTES.aviso + 0.6, String(r.sucesos[1].t));
 const c = x.estado.coche!.p;
 assert.ok(Math.hypot(c[0] - PARED[0], c[1] - PARED[1]) < 20);
});
test('patrulla: el policía secreta va solo, sin coche, con un instante para reaccionar', () => {
 const x = nueva(), p: Punto = [PARED[0], PARED[1] - 4];
 x.secreta(crearJugador(M, p, 0), PARED);
 assert.ok(x.alerta && x.estado.secreta && !x.estado.coche && x.estado.agentes.length === 1);
 correr(x, AJUSTES.policia.reaccion - 0.1, () => en(PARED));
 assert.ok(Math.hypot(x.estado.agentes[0].p[0] - p[0], x.estado.agentes[0].p[1] - p[1]) < 0.1);
 assert.equal(x.soltar(), null);
 const r = correr(x, 20, () => en(PARED), () => !!x.estado.vigilada);
 assert.deepEqual(r.nombres, ['atrapado', 'pillado']);
 x.avanzar(DT, en(PARED, false));
 assert.ok(x.soltar(), 'vuelve a ser un transeúnte'); assert.equal(x.soltar(), null);
 assert.equal(x.estado.agentes.length, 0);
});
test('patrulla: en una calle estrecha no para encima de ti: quieto, da tiempo a verlos bajar', () => {
 const p: Punto = [387.6, 132.2]; // Calle de la Madera, peatonal
 for (const azar of AZARES) {
  const x = nueva(azar);
  x.llamar(p);
  const { sucesos } = correr(x, 30, () => en(p, false), () => x.estado.fase === 'detenido'), c = x.estado.coche!.p;
  const a = (s: Suceso) => sucesos.find(k => k.s === s)!.t;
  assert.ok(Math.hypot(c[0] - p[0], c[1] - p[1]) > 3.9, 'a 4 m o más');
  assert.ok(a('atrapado') - a('bajan') > 0.4, `${a('atrapado') - a('bajan')} s`);
  assert.ok(Math.abs(a('bajan') - a('aviso') - AJUSTES.aviso) < 0.5);
 }
});
test('patrulla: en el borde del barrio el coche para donde los policías pueden pisar, y te cogen', () => {
 for (const p of [[674.1, 157.6], [622.6, 472.5], [669.4, 261.2], [622.9, 472.6]] as Punto[]) for (const azar of AZARES) {
  const x = nueva(azar);
  x.llamar(p);
  const { nombres } = correr(x, 30, () => en(p, false), () => x.estado.fase === 'detenido');
  assert.deepEqual(nombres, ['aviso', 'bajan', 'atrapado'], String(p));
 }
});
// Paredes que no se ven desde donde para el coche, a 23, 31, 54 y 80 m andando.
const TAPADAS: Punto[] = [[-150.8, 135.2], [10.5, -7.3], [-265.1, -420.7], [-251.8, -326.5]];
/** La patrulla que acude a `p`, donde ya no hay nadie: hasta que se rinde o lo coge. */
const acuden = (p: Punto, azar: () => number, j: (x: Patrulla) => Jugador) => {
 const x = nueva(azar);
 x.llamar(p);
 return { x, ...correr(x, 60, () => j(x), () => x.estado.fase === 'detenido' || (x.estado.fase === 'calma' && x.estado.agentes.length > 0)) };
};
test('patrulla: a una pared que no se ve desde el coche también llegan, y si te quedas te cogen', () => {
 for (const p of TAPADAS) for (const azar of AZARES) assert.deepEqual(acuden(p, azar, () => en(p, false)).nombres, ['aviso', 'bajan', 'atrapado'], String(p));
});
test('patrulla: van hasta donde pintabas antes de rendirse, y sin verte no saben dónde estás', () => {
 for (const p of TAPADAS) {
  const lejos: Punto = [p[0] + 300, p[1] + 300];
  let cerca = Infinity;
  const { nombres } = acuden(p, () => 0, x => { for (const a of x.estado.agentes) cerca = Math.min(cerca, Math.hypot(a.p[0] - p[0], a.p[1] - p[1])); return en(lejos, false); });
  assert.deepEqual(nombres, ['aviso', 'bajan', 'escapas'], String(p));
  assert.ok(cerca < 3, `${p}: a ${cerca} m`);
 }
});
test('patrulla: retoma lo que quedaba: la zona vigilada y la espera', () => {
 const x = nueva();
 x.retomar({ vigilada: { p: PARED, cuenta: 20 }, espera: 3 });
 assert.ok(x.vetado(PARED));
 assert.deepEqual(correr(x, 60, () => en(PARED, false), () => !x.estado.vigilada).nombres, []);
 assert.equal(x.vetado(PARED), false);
 assert.ok(Math.abs(correr(x, 60, () => en(PARED), () => x.alerta).t - 3) < 0.2);
 const y = nueva();
 correr(y, 5, () => en(PARED));
 assert.ok(Math.abs(y.estado.quedan - 10) < 0.1, `${y.estado.quedan}`);
 y.retomar({ vigilada: null, espera: null });
 assert.ok(Math.abs(y.estado.quedan - 10) < 0.1, 'sin nada guardado, sigue como iba');
});
