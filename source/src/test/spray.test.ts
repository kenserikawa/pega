import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import { simplificarTrazo } from '../calle/graffiti.ts';
import { boquillaDe, rociar, suavizar } from '../calle/spray.ts';

const [FINA, NORMAL, ANCHA] = AJUSTES.boquillas;
const LARGO = [-900, 300, 900, 300];
const con = (grosor: number, puntos = LARGO) => ({ color: '#f96358', grosor, puntos });
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('boquillas: tres, y cada grosor guardado cae en la más parecida', () => {
 assert.equal(AJUSTES.boquillas.length, 3);
 assert.equal(boquillaDe(FINA.grosor), FINA); assert.equal(boquillaDe(60), NORMAL); assert.equal(boquillaDe(400), ANCHA);
});
test('spray: el centro cubre y el borde se difumina, más cuanto más ancha la boquilla', () => {
 const difuso = [FINA, NORMAL, ANCHA].map(b => {
  const { pasadas } = rociar(con(b.grosor));
  assert.ok(1 - pasadas.reduce((r, p) => r * (1 - p.alfa), 1) > 0.95, 'el centro cubre');
  for (let i = 1; i < pasadas.length; i++) assert.ok(pasadas[i].ancho < pasadas[i - 1].ancho);
  return (pasadas[0].ancho - pasadas.at(-1)!.ancho) / b.grosor;
 });
 assert.ok(difuso[0] < difuso[1] && difuso[1] < difuso[2], difuso.join());
});
test('spray: salpica alrededor, más cuanto más ancha la boquilla, y solo la fina no chorrea', () => {
 const r = [FINA, NORMAL, ANCHA].map(b => rociar(con(b.grosor)));
 assert.ok(r[0].motas.length > 0 && r[0].motas.length < r[1].motas.length && r[1].motas.length < r[2].motas.length);
 for (const [i, b] of [FINA, NORMAL, ANCHA].entries()) for (const [, y] of r[i].motas) assert.ok(Math.abs(y - 300) < b.grosor * 1.6);
 const vueltas = Array.from({ length: 12 }, (_, i) => [i % 2 ? 900 : -900, 600 - i * 100]).flat(), [f, , a] = [FINA, NORMAL, ANCHA].map(b => rociar(con(b.grosor, vueltas)).chorretones);
 assert.equal(f.length, 0);
 assert.ok(a.length > 5, `${a.length} en 20 m`);
});
test('spray: siempre sale igual, y lo ya pintado no cambia al seguir el trazo', () => {
 assert.deepEqual(rociar(con(ANCHA.grosor)), rociar(con(ANCHA.grosor)));
 const antes = rociar(con(ANCHA.grosor, [-900, 300, 0, 300])).motas, luego = rociar(con(ANCHA.grosor)).motas;
 assert.deepEqual(luego.slice(0, antes.length - 40), antes.slice(0, antes.length - 40));
});
test('spray: al soltar, el trazo simplificado no mueve las motas a la vista', () => {
 const p = Array.from({ length: 120 }, (_, i) => [i * 8 + 0.3, Math.sin(i / 12) * 200 + 0.2]).flat();
 const a = rociar(con(NORMAL.grosor, p)).motas, b = rociar(con(NORMAL.grosor, simplificarTrazo(p))).motas;
 assert.ok(Math.abs(a.length - b.length) < 12, `${a.length} y ${b.length}`);
 const n = Math.min(a.length, b.length), lejos = a.slice(0, n).filter((m, i) => dist(m, b[i]) > 12).length;
 assert.ok(lejos < n * 0.05, `${lejos} de ${n}`);
});
test('suavizar: redondea una curva, pero respeta las esquinas y los puntos', () => {
 const curva = Array.from({ length: 9 }, (_, i) => [Math.cos((i * Math.PI) / 8) * 300, Math.sin((i * Math.PI) / 8) * 300]).flat(), s = suavizar(curva);
 for (let i = 0; i < s.length; i += 2) assert.ok(Math.abs(Math.hypot(s[i], s[i + 1]) - 300) < (i < 30 || i > s.length - 30 ? 8 : 3), String(i));
 const ele = suavizar([0, 0, 200, 0, 200, 200]);
 for (let i = 0; i < ele.length; i += 2) assert.ok(Math.abs(ele[i + 1]) < 1e-6 || Math.abs(ele[i] - 200) < 1e-6);
 assert.deepEqual(suavizar([5, 5]), [5, 5]);
});
