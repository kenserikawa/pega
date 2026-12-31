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
 // Solo las finas: las manchas del borde y las de las puntas van aparte, en `salpicado`.
 const a = rociar(con(ANCHA.grosor)).motas.length, b = rociar(con(EXTINTOR)).motas.length;
 assert.equal(b, 2 * a);
});
test('el chorro salpica en un cono 2,5 veces más ancho', () => {
 const radio = EXTINTOR / 2, lejos = Math.max(...rociar(con(EXTINTOR)).motas.map(([, y]) => Math.abs(y - 300)));
 const antes = radio * (0.9 + ANCHA.salpica); // hasta donde llegaría una boquilla de ese grosor
 assert.ok(lejos > 2.3 * antes && lejos <= 2.5 * antes, `${lejos} de ${2.5 * antes}`);
});
const METRO = [0, 300, 1000, 300];
/** Lo que tapa el chorro en (x, y), como lo pinta piezas.ts sobre un trazo recto en y = 300: las pasadas se acumulan; las motas (a 0,8) y las manchas del borde, una vez cada grupo. */
function tapa(s: Spray, x: number, y: number) {
 const dentro = (m: [number, number, number][]) => m.some(([mx, my, r]) => (mx - x) ** 2 + (my - y) ** 2 <= r * r);
 let libre = s.pasadas.reduce((l, p) => Math.abs(y - 300) <= p.ancho / 2 ? l * (1 - p.alfa) : l, 1);
 if (dentro(s.motas)) libre *= 1 - 0.8;
 if (s.salpicado && dentro(s.salpicado.motas)) libre *= 1 - s.salpicado.alfa;
 return 1 - libre;
}
test('el chorro tiene el borde sucio y no un contorno: el borde tapa menos que lo de justo dentro', () => {
 const s = rociar(con(EXTINTOR, METRO)), borde = s.pasadas[0].ancho / 2, ancho = EXTINTOR / 2 * 0.15;
 const media = (de: number, a: number) => {
  let suma = 0, n = 0;
  for (const lado of [1, -1]) for (let x = 0; x <= 1000; x += 4) for (let d = de + 2; d < a; d += 4) { suma += tapa(s, x, 300 + lado * d); n++; }
  return suma / n;
 };
 const dentro = media(borde - 3 * ancho, borde - ancho), enElBorde = media(borde - ancho, borde + ancho);
 assert.ok(enElBorde < dentro - 0.1, `${enElBorde} en el borde y ${dentro} dentro`);
});
test('las manchas del borde son salpicadura suelta: pocas, pequeñas, variadas y con tramos sin ninguna', () => {
 const s = rociar(con(EXTINTOR, METRO)), { alfa, motas } = s.salpicado!, borde = s.pasadas[0].ancho / 2;
 assert.ok(alfa < 0.8, String(alfa));
 const radios = motas.map(m => m[2]);
 assert.ok(Math.max(...radios) <= 10 && Math.max(...radios) - Math.min(...radios) > 4, `${Math.min(...radios)} a ${Math.max(...radios)}`);
 for (const lado of [1, -1]) {
  const m = motas.filter(([x, y]) => x > 0 && x < 1000 && (y - 300) * lado > 0).sort((a, b) => a[0] - a[2] - (b[0] - b[2]));
  assert.ok(m.length > 18 && m.length < 50, `${m.length} manchas en 100 pasos`);
  const d = m.map(([, y]) => (y - 300) * lado - borde);
  assert.ok(Math.max(...d) - Math.min(...d) > EXTINTOR / 2 * 0.6, 'repartidas en una franja ancha');
  let hasta = 0, libre = 0, huecos = 0;
  for (const [x, , r] of m) { if (x - r > hasta) { libre += x - r - hasta; if (x - r - hasta > 15) huecos++; } hasta = Math.max(hasta, x + r); }
  assert.ok(libre > 300 && huecos >= 8, `${libre} mm sin mancha y ${huecos} huecos`);
 }
});
test('el chorro no acaba en arco limpio: las puntas, y un punto solo, también salpican', () => {
 for (const [puntos, x, lado] of [[LARGO, 900, 1], [LARGO, -900, -1], [[0, 300], 0, 1], [[0, 300], 0, -1]] as const) {
  const s = rociar(con(EXTINTOR, [...puntos])), borde = s.pasadas[0].ancho / 2;
  const m = s.salpicado!.motas.filter(([mx, y]) => (mx - x) * lado > 0 && Math.abs(Math.hypot(mx - x, y - 300) - borde) <= EXTINTOR / 2 * 0.45);
  assert.ok(m.length > 8, `${m.length} en ${x}, ${lado}`);
 }
});
test('las latas no salpican borde', () => { for (const b of AJUSTES.boquillas) assert.equal(rociar(con(b.grosor)).salpicado, undefined); });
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
 assert.deepStrictEqual(luego.motas.slice(0, antes.motas.length), antes.motas);
 // De las del borde solo cambia la vuelta de la punta, que va con ella.
 const a = antes.salpicado!.motas, b = luego.salpicado!.motas, i = a.findIndex((m, k) => m.join() !== b[k].join());
 assert.ok(i > 0);
 for (const [x, y] of a.slice(i)) assert.ok(Math.hypot(x, y - 300) < 240, `${x}, ${y}`);
 assert.deepStrictEqual(luego.chorretones.slice(0, antes.chorretones.length).map(c => [c[0], c[1], c[3]]), antes.chorretones.map(c => [c[0], c[1], c[3]]));
});
test('extintor: el que sigue a otro empieza algo más adelante y sin la vuelta de su principio; lo demás, igual', () => {
 const t = con(EXTINTOR), a = rociar(t), b = rociar(t, true), corre = b.linea[0] - a.linea[0];
 assert.ok(Math.abs(corre - EXTINTOR / 2) < 1, String(corre));
 assert.deepStrictEqual([b.motas, b.chorretones, b.pasadas, b.linea.slice(-2)], [a.motas, a.chorretones, a.pasadas, a.linea.slice(-2)]);
 assert.ok(b.salpicado!.motas.length < a.salpicado!.motas.length);
 // Más corto que ese salto, queda su último punto; y uno solo no cambia.
 assert.deepEqual(rociar(con(EXTINTOR, [0, 0, 10, 0]), true).linea, [10, 0]);
 assert.deepEqual(rociar(con(EXTINTOR, [0, 0]), true).linea, [0, 0]);
});
test('las latas no siguen a nadie', () => { for (const b of AJUSTES.boquillas) assert.deepStrictEqual(rociar(con(b.grosor), true), rociar(con(b.grosor))); });
