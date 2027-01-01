// Gatos y perros: por dónde van y cuántos hay. Ejecutar: node --test --experimental-strip-types src/test/bichos.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { PIEZAS, piezasGato, piezasPerro } from '../calle/bichos.ts';
import { azar } from '../calle/casas.ts';
import { crearJugador } from '../calle/fisica.ts';
import { type Gato, Gatos, otraAcera } from '../calle/gatos.ts';
import { crearMundo, libre, sobreCalzada } from '../calle/mundo.ts';
import { Transeuntes } from '../calle/transeuntes.ts';
import { zonaReal } from './zonaReal.ts';

const M = crearMundo(zonaReal()), YO: Punto = [81.7, 225.3], DT = 1 / 20, A = AJUSTES.gatos;
const SITIOS: Punto[] = [YO, [66.1, 230.1], [-11.5, -519.83]];
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('gatos: cruzan de acera a acera, y fuera de ese cruce no pisan la calzada', () => {
 let cruces = 0;
 for (const [i, yo] of SITIOS.entries()) for (let semilla = 1; semilla <= 4; semilla++) {
  const g = new Gatos(M, azar(semilla * 7 + i)), antes = new Map<number, Gato>();
  g.falta = 0;
  for (let t = 0; t < 60; t += DT) {
   for (const x of g.avanzar(DT, yo, () => false)) {
    const a = antes.get(x.id);
    assert.ok(libre(M, x.p), String(x.p));
    if (x.estado !== 'cruza') assert.ok(!sobreCalzada(M, x.p), `${x.estado} en la calzada`);
    if (a && a.estado !== x.estado && (a.estado === 'cruza' || x.estado === 'cruza')) { assert.ok(!sobreCalzada(M, a.estado === 'cruza' ? x.p : a.p)); cruces++; }
    antes.set(x.id, { ...x });
   }
  }
 }
 assert.ok(cruces >= 10, `solo ${cruces}`);
});
test('gatos: no más de dos a la vez, y cada 2 a 4 minutos', () => {
 const g = new Gatos(M, azar(3)), nacen: number[] = [], vistos = new Set<number>();
 let t = 0;
 for (; t < 1800; t += 0.1) { const l = g.avanzar(0.1, YO, () => false); assert.ok(l.length <= A.aLaVez); for (const x of l) if (!vistos.has(x.id)) { vistos.add(x.id); nacen.push(t); } }
 assert.ok(nacen[0] >= A.cada[0], String(nacen[0]));
 for (let i = 1; i < nacen.length; i++) assert.ok(nacen[i] - nacen[i - 1] >= A.cada[0] - 1, `${nacen[i] - nacen[i - 1]} s`);
 assert.ok(nacen.length >= 6, `${nacen.length} en media hora`);
 const lleno = new Gatos(M, azar(5));
 for (let k = 0; k < 400; k++) { lleno.falta = 0; assert.ok(lleno.avanzar(0.05, YO, () => false).length <= A.aLaVez); }
});
/** Un sitio de San Bernardo desde el que se puede cruzar. */
function cruce(): { p: Punto; rumbo: number } {
 for (let x = -12; x <= 12; x++) for (let z = -12; z <= 12; z++) for (let k = 0; k < 12; k++) { const p: Punto = [YO[0] + x, YO[1] + z], rumbo = (k * Math.PI) / 6; if (otraAcera(M, p, rumbo)) return { p, rumbo }; }
 throw new Error('no hay por dónde cruzar');
}
test('gatos: no salen con un coche encima, y si te acercas se apartan', () => {
 const { p, rumbo } = cruce(), g = new Gatos(M, azar(1)), meta = otraAcera(M, p, rumbo)!, medio: Punto = [(p[0] + meta[0]) / 2, (p[1] + meta[1]) / 2];
 assert.ok(g.poner(p, rumbo));
 for (let t = 0; t < 8; t += DT) assert.equal(g.avanzar(DT, [p[0] + 30, p[1]], () => true, [{ p: medio }])[0].estado, 'mira');
 const yo: Punto = [p[0] + 1, p[1]];
 g.avanzar(DT, yo, () => true);
 assert.equal(g.gatos[0].estado, 'se-va');
 for (let t = 0; t < 3; t += DT) g.avanzar(DT, yo, () => true);
 assert.ok(lejos(g.gatos[0].p, yo) > A.aparta, `a ${lejos(g.gatos[0].p, yo)} m`);
});

test('perros: ni el perro ni su dueño salen de la acera, la correa no se estira y a veces se paran a olfatear', () => {
 let olfatea = 0, quieto = 0, pasos = 0;
 for (const [i, yo] of SITIOS.entries()) {
  const x = new Transeuntes(M, azar(11 + i), null, () => 0.01);
  for (let t = 0; t < 120; t += DT) {
   // A empujones tampoco.
   if (t % 5 < DT) for (const a of x.gente) x.empujar(a.id, [Math.sin(t) * 1.5, Math.cos(t) * 1.5]);
   x.avanzar(DT, { p: yo, delinque: t > 60, atento: true });
   if (Math.abs(t - 40) < DT) for (const a of x.gente) assert.ok(x.golpear(a.id, 'caido', [3, 3], 2) !== undefined);
   for (const a of x.gente) {
    if (!a.perro) continue;
    pasos++;
    assert.notEqual(a.animo, 'caido');
    assert.ok(!sobreCalzada(M, a.p), 'el dueño, en la calzada');
    assert.ok(!sobreCalzada(M, a.perro.p) && libre(M, a.perro.p), 'el perro, en la calzada');
    assert.ok(lejos(a.p, a.perro.p) <= AJUSTES.perros.correa + 0.01, `a ${lejos(a.p, a.perro.p)} m`);
    if (a.perro.estado === 'olfatea') { olfatea++; if (Math.hypot(...a.v) < 0.1) quieto++; }
   }
  }
 }
 assert.ok(pasos > 1000 && olfatea > 50 && quieto > olfatea * 0.5, `${pasos}, ${olfatea}, ${quieto}`);
});
test('perros: uno por cada seis o siete personas, y ninguno sin que se pida', () => {
 const r = azar(9);
 let gente = 0, perros = 0;
 for (let k = 0; k < 400; k++) { const x = new Transeuntes(M, r, null, r); x.avanzar(0.05, { p: YO, delinque: false, atento: true }); gente += x.gente.length; perros += x.gente.filter(a => a.perro).length; }
 assert.ok(gente / perros > 5 && gente / perros < 8.5, `${gente} y ${perros}`);
 const sin = new Transeuntes(M, r);
 for (let t = 0; t < 30; t += DT) sin.avanzar(DT, { p: YO, delinque: false, atento: true });
 assert.ok(sin.gente.every(a => !a.rol && !a.perro));
});
test('perros: el dueño que te ve pintar hace lo de siempre, y el perro tira hacia ti', () => {
 const x = new Transeuntes(M, () => 0.5, 0, () => 0.5), p: Punto = [YO[0], YO[1] - 6];
 x.meter(crearJugador(M, p, 0), 0, 'pasea', 'perro');
 const s: string[] = [];
 for (let t = 0; t < 1.8; t += DT) for (const k of x.avanzar(DT, { p: YO, delinque: true, atento: true })) s.push(k.tipo);
 assert.deepEqual(s, ['visto']);
 const [a] = x.gente;
 assert.equal(a.perro!.estado, 'tira');
 assert.ok(lejos(a.perro!.p, YO) < lejos(a.p, YO) - 0.5);
});
test('bichos: todos tienen las mismas piezas, y ninguna bajo el suelo', () => {
 for (const estado of ['cruza', 'mira', 'se-sienta', 'se-va'] as const) for (let f = 0; f < 6; f++) { const l = piezasGato({ estado, fase: f, t: f, v: 1 }); assert.equal(l.length, PIEZAS); assert.ok(l.every(x => x.en[1] >= 0)); }
 for (const estado of ['anda', 'olfatea', 'tira'] as const) for (let f = 0; f < 6; f++) { const l = piezasPerro({ estado, fase: f, t: f, v: 1 }); assert.equal(l.length, PIEZAS); assert.ok(l.every(x => x.en[1] >= 0)); }
});
