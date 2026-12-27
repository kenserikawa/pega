import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Patrulla, rutaPatrulla, type Suceso, ve } from '../calle/patrulla.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z), RUTA = rutaPatrulla(Z);
const PARED: Punto = [81.7, 225.3], OCULTO: Punto = [110, 262]; // en la calle de la Luna, tras la esquina
const CRUCE = Z.cruces.find(c => c.id === AJUSTES.esquina.cruce)!.p;
const DT = 1 / 60;
type Jugador = { p: Punto; creando: boolean; escondite: number };
const en = (p: Punto, creando = true, escondite = 4): Jugador => ({ p, creando, escondite });
/** Avanza hasta `segundos` (o hasta que `parar`) y devuelve los sucesos con su hora. */
function correr(x: Patrulla, segundos: number, j: (t: number) => Jugador, parar?: () => boolean) {
 const r: { t: number; s: Suceso }[] = [];
 let t = 0;
 for (; t < segundos && !parar?.(); t += DT) for (const s of x.avanzar(DT, j(t))) r.push({ t, s });
 return { sucesos: r, t, nombres: r.map(k => k.s) };
}
const nueva = (azar = () => 0) => new Patrulla(M, RUTA, azar);
/** Una patrulla que acaba de avisar. */
function avisada(escondite = 4, azar = () => 0): Patrulla {
 const x = nueva(azar);
 const r = correr(x, 30, () => en(PARED, true, escondite), () => x.estado.fase === 'aviso');
 assert.deepEqual(r.nombres, ['aviso']);
 return x;
}

test('el sitio oculto de estas pruebas no se ve desde la ruta', () => {
 for (let d = 0; d < RUTA.puntos.length; d++) assert.ok(!ve(M, RUTA.puntos[d], OCULTO));
});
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
test('patrulla: el aviso dura lo que se tarda en esconderse más 0,5 s, entre 2,5 y 9', () => {
 for (const [escondite, dura] of [[0.3, 2.5], [4, 4.5], [Infinity, 9]])
  assert.ok(Math.abs(avisada(escondite).estado.cuenta - dura) < 0.06, `${escondite}`);
});
test('patrulla: durante el aviso no te ve si sigues donde estabas, y luego sí', () => {
 for (const azar of [() => 0, () => 0.999]) {
  const x = avisada(4, azar);
  let visto = 0;
  const r = correr(x, 20, () => { visto = Math.max(visto, x.estado.viendo); return en(PARED); }, () => x.estado.fase === 'pasada');
  assert.deepEqual(r.nombres, ['llega']);
  assert.ok(Math.abs(r.t - 4.5) < 0.1, String(r.t));
  assert.equal(visto, 0);
  correr(x, 1, () => en(PARED));
  assert.ok(x.estado.viendo > 0.5, String(x.estado.viendo));
 }
});
test('patrulla: quedarse acaba en pillado, una vez, y la esquina queda vigilada 45 s', () => {
 const x = avisada();
 const r = correr(x, 30, () => en(PARED), () => x.estado.fase === 'vigilada');
 assert.deepEqual(r.nombres, ['llega', 'pillado']);
 assert.ok(r.sucesos[1].t - r.sucesos[0].t >= AJUSTES.pillar - 0.05, 'el tiempo entero viéndote');
 assert.equal(x.alerta, false);
 assert.ok(Math.abs(x.estado.cuenta - 45) < 0.1);
 const v = correr(x, 60, () => en(PARED), () => x.estado.fase === 'calma');
 assert.deepEqual(v.nombres, []);
 assert.ok(Math.abs(v.t - 45) < 0.2, String(v.t));
 assert.equal(x.estado.coche, null);
});
test('patrulla: tras ser vigilada, la siguiente espera es de 25 a 40 s pintando', () => {
 const x = avisada();
 correr(x, 90, () => en(PARED), () => x.estado.fase === 'vigilada');
 correr(x, 90, () => en(PARED), () => x.estado.fase === 'calma');
 const r = correr(x, 60, () => en(PARED), () => x.alerta);
 assert.ok(Math.abs(r.t - 25) < 0.2, String(r.t));
});
test('patrulla: escondido, te libras cuando el coche se aleja del cruce, y él sigue hasta irse', () => {
 for (const azar of [() => 0, () => 0.999]) {
  const x = avisada(4, azar);
  const r = correr(x, 60, () => en(OCULTO, false), () => x.estado.fase === 'calma');
  assert.deepEqual(r.nombres, ['llega', 'escapas']);
  assert.ok(r.t < 20, `${r.t} s`);
  assert.ok(x.estado.coche && Math.hypot(x.estado.coche.p[0] - CRUCE[0], x.estado.coche.p[1] - CRUCE[1]) > 18, 'aún en la calle, pero lejos');
  assert.deepEqual(correr(x, 60, () => en(OCULTO, false), () => !x.estado.coche).nombres, []);
 }
});
test('patrulla: asomarse antes de tiempo hace esperar 2 s más escondido', () => {
 const x = avisada(), lejos = () => { const c = x.estado.coche!.p; return Math.hypot(c[0] - CRUCE[0], c[1] - CRUCE[1]); };
 let paso = false;
 correr(x, 60, () => en(OCULTO, false), () => { paso ||= lejos() < 3; return paso && lejos() > 19; });
 correr(x, 0.3, () => en(PARED, false));
 assert.ok(x.alerta && x.estado.viendo > 0);
 const r = correr(x, 60, () => en(OCULTO, false), () => !x.alerta);
 assert.deepEqual(r.nombres, ['escapas']);
 assert.ok(r.t > 1.9 && r.t < 2.6, `${r.t} s`);
});
test('patrulla: en alerta te puede pillar aunque ya no pintes', () => {
 const x = avisada();
 assert.deepEqual(correr(x, 30, () => en(PARED, false), () => !x.alerta).nombres, ['llega', 'pillado']);
});
test('patrulla: asomarse un segundo no basta; el coche frena y luego sigue', () => {
 const x = avisada();
 correr(x, 30, () => en(PARED), () => x.estado.viendo >= 0.5);
 const frenando = x.estado.coche!.velocidad;
 correr(x, 1, () => en(OCULTO, false));
 assert.equal(x.estado.viendo, 0);
 assert.ok(x.estado.coche!.velocidad > frenando);
 assert.deepEqual(correr(x, 60, () => en(OCULTO, false), () => !x.alerta).nombres, ['escapas']);
});
test('patrulla: un fotograma de 10 s no te pilla de golpe', () => {
 const x = avisada();
 correr(x, 30, () => en(PARED), () => x.estado.viendo > 0);
 const antes = x.estado.viendo;
 assert.deepEqual(x.avanzar(10, en(PARED)), []);
 assert.ok(x.estado.viendo - antes <= 0.1 / AJUSTES.pillar + 1e-9);
});
test('patrulla: el coche va por la ruta sin saltos', () => {
 const x = avisada();
 let antes = x.estado.coche!.p, max = 0;
 correr(x, 60, () => { const p = x.estado.coche!.p; max = Math.max(max, Math.hypot(p[0] - antes[0], p[1] - antes[1])); antes = p; return en(OCULTO, false); }, () => !x.estado.coche);
 assert.ok(max <= AJUSTES.coche.velocidad * DT + 0.01, String(max));
});
test('patrulla: con una vigilancia corta, el coche acaba de irse y luego vuelve a haber patrullas', () => {
 const antes = AJUSTES.vigilada;
 AJUSTES.vigilada = 5;
 try {
  const x = avisada();
  assert.ok(correr(x, 60, () => en(PARED), () => x.estado.fase === 'vigilada').nombres.includes('pillado'));
  correr(x, 6, () => en(OCULTO, false));
  assert.equal(x.estado.fase, 'calma');
  assert.ok(x.estado.coche, 'aún está en la calle');
  correr(x, 60, () => en(OCULTO, false));
  assert.equal(x.estado.coche, null);
  assert.ok(correr(x, 60, () => en(PARED)).nombres.includes('aviso'));
 } finally { AJUSTES.vigilada = antes; }
});
