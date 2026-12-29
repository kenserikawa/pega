import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearJugador } from '../calle/fisica.ts';
import { crearMundo, libre, recintoEn } from '../calle/mundo.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { RONDAS } from '../calle/rondas.ts';
import { Transeuntes } from '../calle/transeuntes.ts';
import { type SucesoVigilante, Vigilante } from '../calle/vigilante.ts';
import { zonaReal } from './zonaReal.ts';

const M = crearMundo(zonaReal(), VALLAS, RECINTOS), PATIO = recintoEn(M, [-19, 34])!, DT = 1 / 30;
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** La ronda del patio, empezando parado ante la reja grande. */
const DESDE_LA_REJA = [RONDAS[0].at(-1)!, ...RONDAS[0].slice(0, -1)];
const NADIE = { p: [-63, 85] as Punto, v: [0, 0] as Punto, recinto: null, agachado: false, caido: false };
/** Uno quieto en p, mirando hacia el jugador (o de espaldas), que está a `d` metros en el césped. */
function escena(d: number, deEspaldas = false) {
 const x = new Vigilante(M, [{ punto: [-20, 66], para: 1e9 }]), j = { ...NADIE, p: [-20 + d, 66] as Punto, recinto: PATIO as number | null };
 assert.ok(libre(M, j.p) && recintoEn(M, j.p) === PATIO);
 x.poner(crearJugador(M, [-20, 66], deEspaldas ? -Math.PI / 2 : Math.PI / 2));
 return { x, j };
}
function correr(x: Vigilante, s: number, j: () => typeof NADIE | (Omit<typeof NADIE, 'recinto'> & { recinto: number | null }), hasta?: SucesoVigilante) {
 const r: { t: number; s: SucesoVigilante }[] = [];
 for (let t = 0; t < s; t += DT) { for (const k of x.avanzar(DT, j())) r.push({ t, s: k }); if (hasta && r.at(-1)?.s === hasta) break; }
 return r;
}

test('vigilante: cada ronda es de un solo recinto y se anda en línea recta', () => {
 for (const ronda of RONDAS) {
  const k = recintoEn(M, ronda[0].punto);
  assert.notEqual(k, null);
  ronda.forEach(({ punto: a }, i) => {
   const b = ronda[(i + 1) % ronda.length].punto, l = lejos(a, b);
   for (let d = 0; d <= l; d += 0.2) { const q: Punto = [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; assert.ok(libre(M, q) && recintoEn(M, q) === k, `${a} → ${b}: ${q}`); }
  });
 }
});
test('vigilante: da la ronda entera una y otra vez sin salir ni atascarse', () => {
 for (const ronda of RONDAS) {
  const x = new Vigilante(M, ronda), pasa = ronda.map(() => 0), k = recintoEn(M, ronda[0].punto);
  let cerca = -1;
  for (let t = 0; t < 420; t += DT) {
   assert.deepEqual(x.avanzar(DT, NADIE), []);
   assert.equal(recintoEn(M, x.agente.p), k);
   const i = ronda.findIndex(r => lejos(r.punto, x.agente.p) < 0.6);
   if (i >= 0 && i !== cerca) pasa[i]++;
   cerca = i;
  }
  assert.ok(pasa.every(n => n >= 2), String(pasa));
 }
});
test('vigilante: tarda en darse cuenta según lo lejos que estés, y de espaldas no te ve', () => {
 const tarda = (d: number) => { const { x, j } = escena(d); return correr(x, 3, () => j, 'descubre').at(-1)?.t ?? Infinity; };
 assert.ok(Math.abs(tarda(3) - 0.4) < 0.15, String(tarda(3)));
 assert.ok(Math.abs(tarda(17) - 1.15) < 0.2, String(tarda(17)));
 assert.equal(tarda(19), Infinity);
 const { x, j } = escena(8, true);
 assert.deepEqual(correr(x, 0.5, () => j), []);
 assert.equal(x.nota, 0);
});
test('vigilante: agachado no te ve a 12 m, y a 8 sí', () => {
 const a = escena(12), b = escena(8);
 assert.deepEqual(correr(a.x, 3, () => ({ ...a.j, agachado: true })), []);
 assert.equal(correr(b.x, 3, () => ({ ...b.j, agachado: true }), 'descubre').at(-1)?.s, 'descubre');
});
test('vigilante: a quien no se ha colado no le hace caso', () => {
 const { x, j } = escena(6);
 assert.deepEqual(correr(x, 5, () => ({ ...j, recinto: null })), []);
 assert.equal(x.nota, 0);
});
test('vigilante: si te quedas, te coge y te echa; mientras te levantas de un golpe, no', () => {
 const { x, j } = escena(5);
 assert.deepEqual(correr(x, 20, () => j, 'echado').map(k => k.s), ['descubre', 'atrapado', 'echado']);
 assert.ok(x.vigilado > AJUSTES.vigilante.vigilado - 1);
 const b = escena(5);
 assert.deepEqual(correr(b.x, 8, () => ({ ...b.j, caido: true })).map(k => k.s), ['descubre']);
});
test('vigilante: si sales, da aviso, se queda dentro y vuelve a su ronda', () => {
 const x = new Vigilante(M, DESDE_LA_REJA);
 x.poner(crearJugador(M, [-50, 58], 0));
 let t = 0;
 const j = () => { t += DT; return t < 1.5 ? { ...NADIE, p: [-50, 63] as Punto, recinto: PATIO } : { ...NADIE, p: [-66, 63] as Punto }; };
 assert.deepEqual(correr(x, 6, j).map(k => k.s), ['descubre', 'escapa']);
 let vuelve = false;
 for (let s = 0; s < 40; s += DT) { x.avanzar(DT, NADIE); assert.equal(recintoEn(M, x.agente.p), PATIO); vuelve ||= x.fase === 'ronda'; }
 assert.ok(vuelve);
});
test('vigilante: si te pierde de vista, lo deja y vuelve', () => {
 const x = new Vigilante(M, DESDE_LA_REJA);
 x.poner(crearJugador(M, [-50, 58], 0));
 let t = 0;
 // De la reja grande a detrás del edificio que da a Amaniel.
 const j = () => { t += DT; return { ...NADIE, p: (t < 1.5 ? [-50, 63] : [-61, 8]) as Punto, recinto: PATIO }; };
 assert.equal(recintoEn(M, [-61, 8]), PATIO);
 assert.deepEqual(correr(x, 25, j, 'pierde').map(k => k.s), ['descubre', 'pierde']);
});
test('vigilante: encerrado sin camino de vuelta, no se queda parado', () => {
 const x = new Vigilante(M, RONDAS[0]);
 x.poner(crearJugador(M, [-155, -378], 0)); // en otro recinto
 for (let s = 0; s < 60; s += DT) x.avanzar(DT, NADIE);
 assert.equal(recintoEn(M, x.agente.p), PATIO);
 assert.equal(x.fase, 'ronda');
});
test('gente: a quien va agachado se le ve de la mitad de lejos', () => {
 const ve = (d: number, agachado: boolean) => {
  const x = new Transeuntes(M, () => 0.5, 0), p: Punto = [81.7, 225.3];
  x.meter(crearJugador(M, [p[0], p[1] - d], 0));
  let n = 0;
  for (let t = 0; t < 0.6; t += DT) { x.avanzar(DT, { p, delinque: true, atento: true, agachado }); n = Math.max(n, x.gente[0]?.nota ?? 0); }
  return n > 0;
 };
 assert.deepEqual([ve(10, false), ve(10, true), ve(5, true)], [true, false, true]);
});
test('vigilante: ocupa sitio: al rozarte con él se aparta, en su ronda y persiguiéndote', () => {
 const { x, j } = escena(4);
 for (const fase of ['ronda', 'persigue']) {
  if (fase === 'persigue') correr(x, 3, () => j, 'descubre');
  assert.equal(x.fase, fase);
  const p = x.agente.p; x.empujar([-0.2, 0]);
  assert.ok(lejos(p, x.agente.p) > 0.1 && libre(M, x.agente.p));
 }
});
