// El acierto de una pieza contra su boceto, por cuadraditos, y cuándo una hoja vale para pintar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acierto, centroDeCelda, faltaEnHoja, rejillaDe, terminada } from '../calle/boceto.ts';
import type { Trazo } from '../calle/graffiti.ts';

const R = '#f96358', N = '#16151c', V = '#4adbd7';
const t = (color: string, grosor: number, ...puntos: number[]): Trazo => ({ color, grosor, puntos });
const mide = (b: Trazo[], p: Trazo[]) => acierto(rejillaDe(b), rejillaDe(p));
/** Un rectángulo relleno con la ancha, en horizontal o en vertical. */
const relleno = (color: string, x0: number, y0: number, x1: number, y1: number, vertical = false): Trazo[] => {
 const r: Trazo[] = [], [a0, a1] = vertical ? [x0, x1] : [y0, y1];
 for (let a = a0; a <= a1; a += 70) r.push(vertical ? t(color, 110, a, y0, a, y1) : t(color, 110, x0, a, x1, a));
 return r;
};
const LETRAS = [t(R, 50, -800, -400, -800, 400, -400, 400, -400, 0, -800, 0, -400, -400), t(N, 50, 0, 400, 0, -400, 400, -400, 400, 400), t(V, 110, 600, -400, 600, 400, 900, -400, 900, 400)];
const corrido = (l: Trazo[], dx: number, dy = 0): Trazo[] => l.map(x => ({ ...x, puntos: x.puntos.map((v, i) => v + (i % 2 ? dy : dx)) }));

test('acierto: lo mismo es un 100 % y nada fuera', () => {
 const a = mide(LETRAS, LETRAS);
 assert.equal(a.valor, 1); assert.deepEqual(a.fuera, []); assert.ok(terminada(a));
});
test('acierto: corrido 5 cm casi no se nota; 40 cm, no vale', () => {
 assert.ok(mide(LETRAS, corrido(LETRAS, 50)).valor >= 0.95, `${mide(LETRAS, corrido(LETRAS, 50)).valor}`);
 assert.ok(!terminada(mide(LETRAS, corrido(LETRAS, 400))));
});
test('acierto: otro color no cuenta, y se arregla pintando encima el bueno', () => {
 const linea = [t(R, 50, -600, 0, 600, 0)], mal = [t(V, 50, -600, 0, 600, 0)];
 assert.equal(mide(linea, mal).valor, 0);
 assert.equal(mide(linea, [...mal, ...linea]).valor, 1);
});
test('acierto: un relleno vale igual en otra dirección', () => {
 assert.ok(mide(relleno(R, -400, -300, 400, 300), relleno(R, -400, -300, 400, 300, true)).valor >= 0.9);
});
test('acierto: rellenar toda la pared no termina nada', () => {
 const pared = relleno(R, -1000, -750, 1000, 750);
 assert.ok(!terminada(mide([t(R, 50, -800, 0, 800, 0)], pared)));
 const media = mide(relleno(R, -700, -520, 700, 520), pared);
 assert.ok(!terminada(media), `la mitad de la hoja: ${media.valor}`);
 assert.ok(!terminada(mide(LETRAS, pared)));
});
test('acierto: media línea es media pieza', () => {
 const { valor } = mide([t(R, 50, -800, 0, 800, 0)], [t(R, 50, -800, 0, 0, 0)]);
 assert.ok(valor > 0.45 && valor < 0.6, `${valor}`);
});
test('acierto: con salirse un poco se termina igual, y lo de fuera se señala', () => {
 const a = mide(LETRAS, [...LETRAS, t(R, 50, -200, 600, 100, 600)]);
 assert.ok(terminada(a)); assert.ok(a.fuera.length > 5);
 for (const i of a.fuera) { const [x, y] = centroDeCelda(i); assert.ok(y > 500 && x > -300 && x < 200, `${x}, ${y}`); }
});
test('acierto: un toque suelto y la hoja vacía no rompen nada', () => {
 const punto = [t(N, 20, 0, 0)];
 assert.ok(rejillaDe(punto).celdas.some(v => v > 0));
 assert.equal(mide(punto, punto).valor, 1);
 assert.equal(mide([], punto).valor, 0); assert.equal(mide(punto, []).valor, 0);
 assert.ok(rejillaDe([t(N, 110, -1500, 900, 1500, -900)]).celdas.length > 0);
});
test('hoja: qué le falta para poder pintarla', () => {
 assert.equal(faltaEnHoja([]), 'vacia');
 assert.equal(faltaEnHoja([t(R, 50, -900, 0, 900, 0, -300, 100)]), 'corta');
 assert.equal(faltaEnHoja([t(R, 20, ...Array.from({ length: 82 }, (_, i) => (i % 2 ? 0 : i % 4 ? 100 : 0)))]), 'pequena');
 assert.equal(faltaEnHoja(Array.from({ length: 121 }, () => t(R, 50, 0, 0, 900, 0))), 'larga');
 assert.equal(faltaEnHoja([...LETRAS]), null);
});
test('acierto: la hoja más cargada se compara en menos de 50 ms', () => {
 const l = Array.from({ length: 120 }, (_, k) => t([R, N, V][k % 3], 110, ...Array.from({ length: 200 }, (_, i) => Math.round(Math.sin(i * 0.3 + k) * (i % 2 ? 700 : 950)))));
 mide(l, l);
 const t0 = performance.now(); mide(l, l);
 assert.ok(performance.now() - t0 < 50, `${performance.now() - t0} ms`);
});
test('acierto: con tres letras parecidas, sin una no se termina; con las tres y 3 cm de temblor, sí', () => {
 const RUN = [t(R, 50, -800, -400, -800, 400, -350, 400, -350, 0, -800, 0, -350, -400), t(N, 50, 0, 400, 0, -400, 400, -400, 400, 400), t(V, 50, 600, -400, 600, 400, 900, -400, 900, 400)];
 for (let i = 0; i < 3; i++) { const a = mide(RUN, RUN.filter((_, k) => k !== i)); assert.ok(!terminada(a), `sin la ${'RUN'[i]}: ${a.valor}`); }
 const tiembla = RUN.map(x => { const p: number[] = []; for (let i = 0; i + 3 < x.puntos.length; i += 2) for (let k = 0; k <= 8; k++) for (const e of [0, 1]) p.push(Math.round(x.puntos[i + e] + (x.puntos[i + 2 + e] - x.puntos[i + e]) * k / 8 + 30 * (e ? Math.cos(p.length * 0.85) : Math.sin(p.length * 1.05)))); return { ...x, puntos: p }; });
 const a = mide(RUN, tiembla); assert.ok(terminada(a), `con temblor: ${a.valor}`);
});
test('acierto: un zigzag por toda la pared no termina un boceto relleno, con ninguna boquilla ni separación', () => {
 const zigzag = (paso: number, grosor: number) => { const p: number[] = []; let d = 990; for (let y = 740; y >= -740; y -= paso, d = -d) p.push(-d, y, d, y); return [t(R, grosor, ...p)]; };
 for (const b of [relleno(R, -800, -500, 800, 500), relleno(R, -600, -350, 600, 350)]) for (const g of [20, 50, 110]) for (const paso of [60, 100, 150, 180, 220]) {
  const a = mide(b, zigzag(paso, g)); assert.ok(!terminada(a), `boquilla ${g}, cada ${paso} mm: ${a.valor}`);
 }
});
