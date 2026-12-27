import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearJugador } from '../calle/fisica.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Patrulla, rutaPatrulla, type Suceso } from '../calle/patrulla.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z), RUTA = rutaPatrulla(Z);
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
const nueva = (azar = () => 0) => new Patrulla(M, RUTA, azar);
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
test('patrulla: quedarse acaba en pillado, una vez, y la esquina queda vigilada', () => {
 for (const azar of AZARES) {
  const x = avisada(azar), r = correr(x, 30, () => en(PARED), () => x.estado.fase === 'vigilada');
  assert.deepEqual(r.nombres, ['bajan', 'atrapado', 'pillado']);
  const [, cogido, fin] = r.sucesos;
  assert.ok(Math.abs(fin.t - cogido.t - AJUSTES.detencion) < 0.1, 'antes de acabar, lo reducen en el suelo');
  assert.equal(x.alerta, false);
  assert.ok(Math.abs(x.estado.cuenta - AJUSTES.vigilada) < 0.1);
  const v = correr(x, 60, () => en(PARED), () => x.estado.fase === 'calma');
  assert.deepEqual(v.nombres, []);
  assert.ok(Math.abs(v.t - AJUSTES.vigilada) < 0.2, String(v.t));
  assert.deepEqual([x.estado.coche, x.estado.agentes.length], [null, 0]);
 }
});
test('patrulla: tras ser vigilada, la siguiente espera es de 25 a 40 s pintando', () => {
 const x = avisada();
 correr(x, 90, () => en(PARED), () => x.estado.fase === 'vigilada');
 correr(x, 90, () => en(PARED), () => x.estado.fase === 'calma');
 assert.ok(Math.abs(correr(x, 60, () => en(PARED), () => x.alerta).t - 25) < 0.2);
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
 const r = correr(x, 20, () => en(PARED), () => x.estado.fase === 'vigilada');
 assert.deepEqual(r.nombres, ['atrapado', 'pillado']);
 x.avanzar(DT, en(PARED, false));
 assert.ok(x.soltar(), 'vuelve a ser un transeúnte'); assert.equal(x.soltar(), null);
 assert.equal(x.estado.agentes.length, 0);
});
