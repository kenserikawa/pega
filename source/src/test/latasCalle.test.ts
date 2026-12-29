import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Punto } from '../../datos/lib/tipos.ts';
import { expandirZona } from '../../datos/lib/compacto.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { alLlegar, LatasCalle } from '../calle/latasCalle.ts';
import { alturaSuelo, crearMundo, estorbo, libre, ponerObstaculos, puntoDeAcera, recintoEn, sobreCalzada, vistaLibre } from '../calle/mundo.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { puertaDe, SEDES } from '../calle/sedes.ts';

const { latas: { lleva, caben }, latasCalle: C } = AJUSTES, DT = 1 / 60;
const zona = expandirZona(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana.json', import.meta.url), 'utf8'))), m = crearMundo(zona);
const YO = puntoDeAcera(m, [66.1, 230.1])!, lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const azar = (x = 7) => () => (x = (x * 16807) % 2147483647) / 2147483647;
const pasar = (x: LatasCalle, s: number, yo: Punto, coge = false, seVe: (p: Punto) => boolean = () => false) => { let n = 0; for (let t = 0; t < s; t += DT) n += x.avanzar(DT, yo, coge, seVe); return n; };

test('hay unas pocas alrededor, en la acera, sin estorbar y sin que se las vea aparecer', () => {
 const x = new LatasCalle(m, azar());
 pasar(x, 60, YO);
 assert.equal(x.latas.length, C.aLaVez);
 for (const l of x.latas) {
  assert.ok(libre(m, l.p) && !sobreCalzada(m, l.p) && recintoEn(m, l.p) === null);
  assert.ok(lejos(l.p, YO) >= C.cerca && lejos(l.p, YO) <= C.lejos);
  assert.equal(l.y, alturaSuelo(m, l.p));
  for (const o of x.latas) assert.ok(o === l || lejos(o.p, l.p) >= C.entre);
 }
 const y = new LatasCalle(m, azar());
 pasar(y, 30, YO, false, () => true);
 assert.equal(y.latas.length, 0, 'a la vista no aparece ninguna');
});

test('se coge al pasar por encima, una vez, y con las manos ocupadas no', () => {
 const x = new LatasCalle(m, azar());
 pasar(x, 60, YO);
 const l = x.latas[0];
 assert.equal(x.avanzar(DT, l.p, false, () => false), 0);
 assert.equal(x.avanzar(DT, l.p, true, () => false), 1);
 assert.ok(!x.latas.includes(l));
 assert.equal(x.avanzar(DT, l.p, true, () => false), 0);
});

test('las que quedan lejos se quitan', () => {
 const x = new LatasCalle(m, azar());
 pasar(x, 60, YO);
 const viejas = new Set(x.latas);
 x.avanzar(DT, [YO[0] + 400, YO[1]], false, () => true);
 assert.ok(!x.latas.some(l => viejas.has(l)));
});

test('la que se cae sale de la espalda, llega al suelo, rueda y se para sin meterse en ninguna pared', () => {
 for (const rumbo of [0, 1, 2, 3, 4, 5, 6]) {
  const x = new LatasCalle(m, azar());
  x.caer(YO, rumbo, false);
  const l = x.latas[0], y0 = l.y;
  assert.ok(y0 > alturaSuelo(m, YO) + 1 && l.cae);
  let suena = 0; x.alSuelo = () => suena++;
  for (let t = 0; t < 4; t += DT) { x.avanzar(DT, YO, false, () => true); assert.ok(l.y >= alturaSuelo(m, l.p) - 1e-9 && libre(m, l.p)); }
  assert.ok(!l.cae && l.y === alturaSuelo(m, l.p));
  assert.ok(lejos(l.p, YO) < 4);
  assert.equal(suena, 1, 'un golpe, al dar en el suelo');
 }
});

test('la que se acaba de caer no se vuelve a coger hasta apartarse de ella', () => {
 const x = new LatasCalle(m, azar());
 x.caer(YO, 0, false);
 assert.equal(pasar(x, 4, YO, true, () => true), 0);
 const l = x.latas[0];
 assert.equal(x.avanzar(DT, l.p, true, () => true), 0, 'ni pisándola');
 x.avanzar(DT, [l.p[0] + C.aparta + 0.5, l.p[1]], true, () => true);
 assert.equal(x.avanzar(DT, l.p, true, () => true), 1);
});

test('con «reducir movimiento» la que se cae está ya en el suelo', () => {
 const x = new LatasCalle(m, azar());
 x.caer(YO, 0, true);
 assert.ok(!x.latas[0].cae && x.latas[0].y === alturaSuelo(m, x.latas[0].p) && libre(m, x.latas[0].p));
});

test('no se acumulan en el suelo: nunca más de las que se pueden dibujar', () => {
 const x = new LatasCalle(m, azar());
 for (let k = 0; k < 30; k++) { x.caer(YO, k, true); pasar(x, 0.2, YO); }
 assert.ok(x.latas.length <= C.maximo);
});

test('la cuenta: se acumulan hasta las que caben; la siguiente se cae', () => {
 assert.ok(lleva < caben);
 assert.deepEqual(alLlegar(lleva), { latas: lleva + 1, cae: false });
 assert.deepEqual(alLlegar(caben - 1), { latas: caben, cae: false });
 assert.deepEqual(alLlegar(caben), { latas: caben, cae: true });
});

test('al salir de comisaría espera una en la acera, a la vista y delante, y se coge andando', () => {
 const m = crearMundo(zona, VALLAS, RECINTOS), [min, max] = AJUSTES.sedes.lata;
 for (const sede of SEDES.filter(s => s.tipo === 'comisaria')) {
  const { sale, rumbo } = puertaDe(m, sede)!, x = new LatasCalle(m, azar());
  assert.equal(x.dejar(sale, rumbo), true);
  const [l] = x.latas, d = lejos(l.p, sale);
  assert.equal(x.latas.length, 1);
  assert.ok(d >= min && d <= max, `a ${d} m`);
  assert.ok(libre(m, l.p) && !sobreCalzada(m, l.p) && recintoEn(m, l.p) === null);
  assert.ok(vistaLibre(m, sale, l.p) > d - 0.5);
  assert.ok(((l.p[0] - sale[0]) * Math.sin(rumbo) + (l.p[1] - sale[1]) * Math.cos(rumbo)) / d > 0.5, 'delante');
  assert.equal(l.y, alturaSuelo(m, l.p));
  assert.equal(x.avanzar(DT, l.p, true, () => true), 1);
  ponerObstaculos(m, [{ p: l.p, r: 0.5 }]);
  assert.equal(x.dejar(sale, rumbo), true);
  assert.ok(!estorbo(m, x.latas[0].p, 0.3), 'dentro de un estorbo');
 }
});
