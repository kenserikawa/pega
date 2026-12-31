import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import { simplificarTrazo } from '../calle/graffiti.ts';
import { boquillaDe, rociar, type Spray, suavizar } from '../calle/spray.ts';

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

const EXTINTOR = AJUSTES.extintor.grosor;
// La instantánea se tomó antes de que hubiera perfil del extintor: de cada caso, cuántos elementos salían y la suma de todos sus valores.
const resumen = (s: Spray) => ({
 linea: s.linea.length, pasadas: s.pasadas.length, motas: s.motas.length, chorretones: s.chorretones.length,
 suma: createHash('sha256').update(JSON.stringify(s)).digest('base64'),
});
test('las boquillas de siempre no cambian', () => {
 const antes = JSON.parse(readFileSync(new URL('./spray-antes.json', import.meta.url), 'utf8'));
 assert.equal(antes.length, 6);
 for (const c of antes) assert.deepStrictEqual(resumen(rociar(c.t)), c.spray, c.nombre);
});
test('el chorro lleva el doble de motas', () => {
 const a = rociar(con(ANCHA.grosor)).motas.length, b = rociar(con(EXTINTOR)).motas.length;
 assert.ok(b >= 2 * a, `${b} y ${a}`);
});
test('el chorro salpica en un cono 2,5 veces más ancho', () => {
 const radio = EXTINTOR / 2, lejos = Math.max(...rociar(con(EXTINTOR)).motas.map(([, y]) => Math.abs(y - 300)));
 const antes = radio * (0.9 + ANCHA.salpica); // hasta donde llegaría una boquilla de ese grosor
 assert.ok(lejos > 2.3 * antes && lejos <= 2.5 * antes, `${lejos} de ${2.5 * antes}`);
});
test('el chorro tiene el borde sucio: manchas a los dos lados, a ±15 % del borde, sin dejar huecos', () => {
 const s = rociar(con(EXTINTOR)), borde = s.pasadas[0].ancho / 2, cerca = EXTINTOR / 2 * 0.15;
 for (const lado of [1, -1]) {
  const m = s.motas.filter(([x, y, r]) => r >= 10 && Math.abs(x) <= 900 && Math.abs((y - 300) * lado - borde) <= cerca + 1e-9).sort((a, b) => a[0] - b[0]);
  assert.ok(m.length >= 170, `${m.length} manchas en 180 pasos`);
  for (let i = 1; i < m.length; i++) assert.ok(m[i][0] - m[i][2] < m[i - 1][0] + m[i - 1][2], `hueco en ${m[i][0]}`);
  const fuera = m.map(([, y]) => (y - 300) * lado);
  assert.ok(Math.max(...fuera) - Math.min(...fuera) > 1.5 * cerca, 'no es una línea');
 }
});
test('el chorro no acaba en arco limpio: las puntas, y un punto solo, también llevan manchas', () => {
 for (const [puntos, x, lado] of [[LARGO, 900, 1], [LARGO, -900, -1], [[0, 300], 0, 1], [[0, 300], 0, -1]] as const) {
  const s = rociar(con(EXTINTOR, [...puntos])), borde = s.pasadas[0].ancho / 2;
  const m = s.motas.filter(([mx, y, r]) => r >= 10 && (mx - x) * lado > borde * 0.8 && Math.abs(Math.hypot(mx - x, y - 300) - borde) <= EXTINTOR / 2 * 0.15 + 1e-9);
  assert.ok(m.length > 15, `${m.length} en ${x}, ${lado}`);
 }
});
test('el chorro gotea hacia abajo', () => {
 // En mm de la zona la y sube: un chorretón acaba en y - largo.
 const s = rociar(con(EXTINTOR));
 assert.ok(s.chorretones.some(([, y, largo]) => 300 - (y - largo) >= 150), 'ninguno baja 150 mm');
});
test('el chorro: un chorretón cada 0,35 m o así, de 150 a 600 mm al terminar y de 12 a 30 de ancho', () => {
 // 40 m seguidos y una vuelta de 2 m al final, para que todos los anteriores hayan bajado del todo.
 const vueltas = Array.from({ length: 24 }, (_, i) => [i % 2 ? 900 : -900, 1200 - i * 100]).flat(), s = rociar(con(EXTINTOR, vueltas));
 let metros = 0;
 for (let i = 2; i < s.linea.length; i += 2) metros += Math.hypot(s.linea[i] - s.linea[i - 2], s.linea[i + 1] - s.linea[i - 1]) / 1000;
 const cada = metros / s.chorretones.length;
 assert.ok(cada > 0.28 && cada < 0.44, `uno cada ${cada} m`);
 const acabados = s.chorretones.slice(0, -10);
 for (const [, , largo, ancho] of s.chorretones) assert.ok(largo <= 600 && ancho >= 12 && ancho <= 30, `${largo} × ${ancho}`);
 for (const [, , largo] of acabados) assert.ok(largo >= 150, String(largo));
 assert.ok(Math.max(...acabados.map(c => c[2])) > 450);
});
test('el chorro es determinista, y lo ya pintado no cambia al seguir el trazo', () => {
 assert.deepStrictEqual(rociar(con(EXTINTOR)), rociar(con(EXTINTOR)));
 const antes = rociar(con(EXTINTOR, [-900, 300, 0, 300])), luego = rociar(con(EXTINTOR));
 // Todo menos la vuelta del borde en la punta, que va con ella.
 const vuelta = Math.ceil((Math.PI * antes.pasadas[0].ancho) / 20) + 1;
 assert.deepStrictEqual(luego.motas.slice(0, antes.motas.length - vuelta), antes.motas.slice(0, -vuelta));
 assert.deepStrictEqual(luego.chorretones.slice(0, antes.chorretones.length).map(c => [c[0], c[1], c[3]]), antes.chorretones.map(c => [c[0], c[1], c[3]]));
});
