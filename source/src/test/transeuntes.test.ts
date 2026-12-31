import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearJugador } from '../calle/fisica.ts';
import { anchoCalle, crearMundo, libre, ponerObstaculos, puntoDeAcera, sobreCalzada } from '../calle/mundo.ts';
import { blancoDe, cuantosEn, decidir, type SucesoGente, Transeuntes } from '../calle/transeuntes.ts';
import { zonaReal } from './zonaReal.ts';
import { ZONA_PRUEBA } from './zonaPrueba.ts';

const Z = zonaReal(), M = crearMundo(Z), PARED: Punto = [81.7, 225.3], OCULTO: Punto = [120, 262], DT = 1 / 30;
/** Azar repetible. */
const azar = (s = 1) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const dist = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const quien = (delinque: boolean, atento = true, p = PARED) => ({ p, delinque, atento });
/** Uno solo, a `d` metros por la acera, mirando hacia el jugador (o de espaldas), que decidirá según `suerte`. */
function uno(suerte: number, d = 6, deEspaldas = false) {
 const x = new Transeuntes(M, () => suerte, 0), p: Punto = [PARED[0], PARED[1] - d];
 assert.ok(libre(M, p), 'sitio de la prueba');
 x.meter(crearJugador(M, p, Math.atan2(PARED[0] - p[0], PARED[1] - p[1]) + (deEspaldas ? Math.PI : 0)));
 return x;
}
function correr(x: Transeuntes, s: number, j: ReturnType<typeof quien>) {
 const r: { t: number; s: SucesoGente['tipo'] }[] = [];
 for (let t = 0; t < s; t += DT) for (const k of x.avanzar(DT, j)) r.push({ t, s: k.tipo });
 return r;
}

test('decidir: el 80 % pasa, el 19 % llama y el 1 % es policía secreta', () => {
 const n = { pasa: 0, llama: 0, secreta: 0 };
 for (let i = 0; i < 10000; i++) n[decidir((i + 0.5) / 10000)]++;
 assert.deepEqual(n, { pasa: 8000, llama: 1900, secreta: 100 });
});
test('gente: pasean por la acera sin pisar la calzada ni atravesar nada, y no se quedan atascados', () => {
 const x = new Transeuntes(M, azar(7)), antes = new Map<number, Punto>(), andado = new Map<number, number>();
 let pasos = 0, fuera = 0;
 for (let t = 0; t < 60; t += DT) {
  x.avanzar(DT, quien(false));
  for (const g of x.gente) {
   assert.ok(libre(M, g.p), String(g.p));
   pasos++; if (sobreCalzada(M, g.p)) fuera++;
   const a = antes.get(g.id);
   if (a && dist(a, g.p) < 1) andado.set(g.id, (andado.get(g.id) ?? 0) + dist(a, g.p));
   antes.set(g.id, g.p);
  }
 }
 assert.equal(x.gente.length, cuantosEn(M, PARED));
 assert.ok(fuera / pasos < 0.02, `${fuera} de ${pasos}`);
 for (const [id, m] of andado) assert.ok(m > 45, `el ${id} solo anda ${m} m en un minuto`);
});
test('gente: cuanto más ancha la calle, más gente', () => {
 const ancha: Punto = [81.7, 215], estrecha = OCULTO;
 assert.ok(anchoCalle(M, ancha) > anchoCalle(M, estrecha) + 4, `${anchoCalle(M, ancha)} y ${anchoCalle(M, estrecha)}`);
 assert.ok(cuantosEn(M, ancha) >= cuantosEn(M, estrecha) + 2, `${cuantosEn(M, ancha)} y ${cuantosEn(M, estrecha)}`);
});
test('gente: quien no te ve hacer nada sigue a lo suyo', () => {
 assert.deepEqual(correr(uno(0.999), 4, quien(false)), []);
});
test('gente: te ve pintar, se para y te mira, y casi siempre sigue su camino; una sola vez', () => {
 const x = uno(0.5);
 let r = correr(x, AJUSTES.gente.darseCuenta + 0.2, quien(true));
 assert.deepEqual(r.map(k => k.s), ['visto']);
 const g = x.gente[0];
 correr(x, 0.6, quien(true));
 assert.equal(x.gente[0].animo, 'visto');
 assert.ok(Math.hypot(...x.gente[0].v) < 0.1 && dist(g.p, x.gente[0].p) < 0.6);
 assert.ok(Math.cos(Math.atan2(PARED[0] - x.gente[0].p[0], PARED[1] - x.gente[0].p[1]) - x.gente[0].rumbo) > 0.95);
 r = correr(x, 6, quien(true));
 assert.deepEqual(r.map(k => k.s), ['pasa']);
});
test('gente: el que llama tarda un poco, con el móvil en la oreja, y entonces avisa', () => {
 const r = correr(uno(0.9), 12, quien(true)), en = (s: string) => r.find(k => k.s === s)!.t;
 assert.deepEqual(r.map(k => k.s), ['visto', 'llama', 'avisa']);
 assert.ok(Math.abs(en('llama') - en('visto') - AJUSTES.gente.visto) < 0.1);
 assert.ok(Math.abs(en('avisa') - en('llama') - AJUSTES.gente.llamar) < 0.1);
});
test('gente: el policía secreta deja de ser un transeúnte hasta que se le devuelve', () => {
 const x = uno(0.995), r = correr(x, 5, quien(true));
 assert.deepEqual(r.map(k => k.s), ['visto', 'secreta']);
 assert.equal(x.gente.length, 0);
 x.devolver(0, crearJugador(M, [83, 229], 0));
 assert.deepEqual(correr(x, 5, quien(true)), [], 'y ya no vuelve a reconocerte');
 assert.equal(x.gente.length, 1);
});
test('gente: de espaldas o lejos no te ven', () => {
 assert.deepEqual(correr(uno(0.5, 6, true), 1.5, quien(true)), []);
 assert.deepEqual(correr(uno(0.5, AJUSTES.gente.ve + 4), 1.5, quien(true)), []);
});
test('gente: con la patrulla ya en marcha nadie más se mete', () => {
 assert.deepEqual(correr(uno(0.9), 5, quien(true, false)), []);
});
test('gente: avisa de quien puede verte antes de que se dé cuenta', () => {
 const x = uno(0.5);
 correr(x, 0.1, quien(false));
 assert.ok(x.testigo(PARED)); assert.equal(x.testigo(PARED)!.nota, 0);
 assert.equal(uno(0.5, 6, true).testigo(PARED), null);
});
/** Aceras de calles repartidas por el barrio. */
const ACERAS = Z.calles.filter((_, i) => i % 40 === 7).map(c => puntoDeAcera(M, c.eje[c.eje.length >> 1])).filter(p => p !== null);
test('gente: la hay en cualquier parte del barrio, según lo ancha que sea la calle', () => {
 assert.ok(ACERAS.length >= 10, String(ACERAS.length));
 for (const p of ACERAS) {
  const x = new Transeuntes(M, azar(3));
  correr(x, 20, quien(false, true, p));
  assert.ok(x.gente.length >= 1 && x.gente.length <= cuantosEn(M, p), `${p}: ${x.gente.length} de ${cuantosEn(M, p)}`);
 }
});
test('gente: al aparecer en otra parte del barrio ya hay gente a la vista, no llega poco a poco', () => {
 const x = new Transeuntes(M, azar(5)), aqui = ACERAS.find(p => dist(p, PARED) > 300)!;
 correr(x, 5, quien(false));
 correr(x, 0.5, quien(false, true, aqui));
 assert.ok(x.gente.some(g => dist(g.p, aqui) < 30), 'alguien cerca');
 assert.ok(x.gente.every(g => dist(g.p, aqui) < 80), 'los de antes ya no están');
});
test('gente: agachado, tampoco avisa de quien no puede verte', () => {
 const x = uno(0.5, 10, false);
 assert.ok(x.testigo(PARED));
 assert.equal(x.testigo(PARED, true), null);
});

test('gente: rodean un banco o un árbol en vez de quedarse andando contra él', () => {
 // Un banco cruzado en mitad de la acera (sus tres círculos de choque) y un tronco más allá; alguien que viene de frente a cada uno.
 for (const [obstaculos, z] of [[[29.4, 30, 30.6].map(v => ({ p: [100, v] as Punto, r: 0.35 })), 30], [[29.4, 30, 30.6].map(v => ({ p: [100, v] as Punto, r: 0.35 })), 30.3], [[{ p: [100, 30] as Punto, r: 0.2 }], 30]] as const) {
  const mm = crearMundo(ZONA_PRUEBA);
  ponerObstaculos(mm, [...obstaculos]);
  const x = new Transeuntes(mm, () => 0.5, 0);
  x.meter(crearJugador(mm, [94, z], Math.PI / 2));
  let parado = 0;
  for (let t = 0; t < 12; t += DT) {
   const antes = x.gente[0].p;
   x.avanzar(DT, { p: [97, 45], delinque: false, atento: true });
   if (t > 1 && dist(antes, x.gente[0].p) < 0.2 * DT) parado += DT;
  }
  const g = x.gente[0];
  assert.ok(g.p[0] > 101.5, `no pasa del obstáculo: se queda en ${g.p}`);
  assert.ok(parado < 1, `${parado.toFixed(1)} s sin avanzar`);
 }
});

const LLAMA = 0.9, { gente: G } = AJUSTES;
test('gente: da tiempo a reaccionar antes de que avisen', () => assert.ok(G.llamar >= 6));
test('amnesia: con un golpe se corta la llamada, no avisa nunca y luego pasea como si nada', () => {
 for (const que of ['confuso', 'caido'] as const) {
  const x = uno(LLAMA);
  correr(x, 4, quien(true));
  assert.equal(x.gente[0].animo, 'llama');
  assert.equal(x.golpear(0, que, [0, 0], 4), true, 'iba a contarlo');
  assert.equal(x.gente[0].animo, que);
  assert.equal(x.testigo(PARED), null);
  const s = correr(x, 12, quien(false));
  assert.deepEqual(s, []);
  assert.equal(x.gente[0].animo, 'pasea'); assert.equal(x.gente[0].nota, 0); assert.equal(x.gente[0].aturdido, undefined);
 }
});
test('confuso no te ve pintar; al recuperarse, sí', () => {
 const x = uno(LLAMA);
 assert.equal(x.golpear(0, 'confuso', [0, 0], 4), false, 'no sabía nada');
 assert.deepEqual(correr(x, 3.8, quien(true)), []);
 assert.ok(correr(x, 3, quien(true)).some(k => k.s === 'visto'));
});
test('la lata deja confuso, y a quien ya lo está, inconsciente; en el suelo ya no hace nada', () => {
 const x = uno(LLAMA);
 assert.deepEqual(x.lata(0, [0, 1]), { que: 'confuso', olvida: false });
 assert.equal(x.gente[0].aturdido, AJUSTES.latas.aturde);
 assert.deepEqual(x.lata(0, [0, 1]), { que: 'caido', olvida: false });
 assert.equal(x.lata(0, [0, 1]), null);
 assert.equal(x.lata(99, [0, 1]), null, 'ya no está');
});
test('el golpe lo desplaza un poco, sin meterlo en una pared, y no anda mientras tanto', () => {
 const x = uno(LLAMA), de = x.gente[0].p;
 x.golpear(0, 'confuso', [0, -2.5], 4);
 correr(x, 3, quien(false));
 const d = dist(de, x.gente[0].p);
 assert.ok(d > 0.2 && d < 1, String(d)); assert.ok(libre(M, x.gente[0].p));
});
test('inconsciente se levanta poco a poco, donde haya quedado el cuerpo', () => {
 const x = uno(LLAMA), q: Punto = [x.gente[0].p[0], x.gente[0].p[1] - 1];
 x.golpear(0, 'caido', [0, 0], 4); x.yace(0, q, 1);
 correr(x, 3.9, quien(false));
 assert.equal(x.gente[0].levanta, undefined);
 correr(x, 1, quien(false));
 const k = x.gente[0].levanta!;
 assert.ok(k > 0 && k < 1); assert.ok(dist(x.gente[0].p, q) < 0.3);
});
test('quien acaba en la calzada vuelve a la acera', () => {
 let q: Punto | null = null;
 for (let r = 1; r < 12 && !q; r += 0.5) for (let k = 0; k < 16 && !q; k++) { const p: Punto = [PARED[0] + r * Math.cos(k), PARED[1] + r * Math.sin(k)]; if (libre(M, p) && sobreCalzada(M, p)) q = p; }
 const x = new Transeuntes(M, azar(3), 0);
 x.meter(crearJugador(M, q!, 0));
 correr(x, 10, quien(false, true, OCULTO));
 assert.ok(!sobreCalzada(M, x.gente[0].p));
});
test('la lata va antes a quien llama, luego a quien te ha visto y luego al más cercano de delante', () => {
 const g = (id: number, z: number, animo: string) => ({ id, p: [0, z] as Punto, animo }) as never, ve = () => true;
 const elige = (...l: never[]) => blancoDe([0, 0], 0, l, ve)?.id;
 assert.equal(elige(g(1, 2, 'pasea'), g(2, 5, 'visto'), g(3, 9, 'llama')), 3);
 assert.equal(elige(g(1, 2, 'pasea'), g(2, -5, 'visto')), 2, 'aunque esté detrás');
 assert.equal(elige(g(1, 4, 'pasea'), g(2, 3, 'pasa'), g(3, -1, 'pasea')), 2);
 assert.equal(elige(g(1, -4, 'pasea')), undefined, 'a la espalda y sin saber nada, no');
 assert.equal(elige(g(1, 3, 'caido')), undefined);
 assert.equal(elige(g(1, 3, 'confuso'), g(2, 6, 'pasea')), 1, 'rematar a un confuso');
 assert.equal(elige(g(1, 20, 'llama')), undefined, 'lejos');
 assert.equal(blancoDe([0, 0], 0, [g(1, 3, 'llama')], () => false), null, 'tapado');
});
test('un fotograma de 0 ms no rompe la velocidad de nadie, ni paseando ni confuso', () => {
 const x = uno(0.5);
 for (const golpe of [false, true]) {
  if (golpe) x.golpear(0, 'confuso', [0, 1], 4);
  x.avanzar(DT, quien(false)); x.avanzar(0, quien(false));
  assert.ok([...x.gente[0].v, ...x.gente[0].p].every(Number.isFinite), String(x.gente[0].v));
 }
});
test('gente: mientras se espera a saber si viene un policía de otro, quien te ha visto o llama se queda como está, y luego sigue', () => {
 const espera = { ...quien(true), espera: true };
 for (const [animo, luego] of [['visto', ['llama', 'avisa']], ['llama', ['avisa']]] as const) {
  const y = uno(0.9);
  for (let t = 0; t < 12 && y.gente[0].animo !== animo; t += DT) y.avanzar(DT, quien(true));
  assert.deepEqual(correr(y, 5, espera), []);
  assert.equal(y.gente[0].animo, animo);
  assert.deepEqual(correr(y, 12, quien(true)).map(k => k.s), luego);
 }
 const z = uno(0.9);
 assert.deepEqual(correr(z, 5, espera), [], 'y nadie más se da cuenta');
});
test('gente: con más alcance te ven de más lejos; sin decirlo, el de siempre', () => {
 const lejos = AJUSTES.gente.ve + 4, mas = AJUSTES.gente.ve * AJUSTES.extintor.ve;
 assert.equal(uno(0.5, lejos).testigo(PARED), null);
 assert.ok(uno(0.5, lejos).testigo(PARED, false, undefined, mas));
 assert.deepEqual(correr(uno(0.5, lejos), 1.5, quien(true)), []);
 assert.deepEqual(correr(uno(0.5, lejos), 1.5, { ...quien(true), alcance: mas }).map(k => k.s), ['visto']);
});
