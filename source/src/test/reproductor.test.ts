// Cómo se ve a los demás: por detrás, por su camino de verdad y sin dar marcha atrás.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Reproductor } from '../calle/red/reproductor.ts';
import type { Muestra } from '../comun/recorrido.ts';

const en = (t: number, x: number, mas: Partial<Muestra> = {}): Muestra => ({ t, x, y: 0, z: 0, rumbo: 0, gesto: 'pie', ...mas });
/** El reloj del otro va 5 s por delante. */
const OTRO = 5000, RETRASO = 2300;
/** Anda a 2 m/s y manda cada 2 s; `tarde`: lo que se retrasa cada mensaje. */
function andar(r: Reproductor, hasta: number, tarde: (i: number) => number = () => 0, cada = (_t: number, _x: number) => {}) {
 for (let t = 0, i = 1; t <= hasta; t += 50) {
  for (; i * 2000 + tarde(i) <= t; i++) r.recibir(1, [en(OTRO + (i - 1) * 2000, (i - 1) * 4), en(OTRO + i * 2000, i * 4)], t);
  const [v] = r.en(t);
  if (v) cada(t, v.x);
 }
}

test('se le ve donde estaba hace 2,3 s, y a su velocidad', () => {
 const r = new Reproductor();
 andar(r, 9000);
 const [v] = r.en(9000);
 assert.ok(Math.abs(v.x - (9000 - RETRASO) * 0.002) < 0.01, `${v.x}`);
 assert.ok(Math.abs(v.velocidad - 2) < 0.01);
 assert.equal(v.quien, 1);
});

test('con mensajes tarde o a la vez no va hacia atrás ni da saltos', () => {
 for (const tarde of [(i: number) => (i === 3 ? 1000 : 0), (i: number) => (i === 3 ? 1999 : i === 4 ? 0 : 0), (i: number) => (i * 37) % 250]) {
  const r = new Reproductor();
  let x = -Infinity;
  andar(r, 20_000, tarde, (_t, y) => { assert.ok(y >= x - 1e-9, `${x} -> ${y}`); x = y; });
  assert.ok(x > 34);
 }
});

test('sin tramo nuevo se queda quieto donde acabó', () => {
 const r = new Reproductor();
 r.recibir(1, [en(0, 0), en(2000, 4)], 2000);
 r.en(2000);
 const [v] = r.en(60_000);
 assert.deepEqual([v.x, v.velocidad], [4, 0]);
});

test('el rumbo gira por el lado corto, y el gesto es el del principio', () => {
 const r = new Reproductor();
 r.recibir(1, [en(0, 0, { rumbo: 3, gesto: 'pinta' }), en(1000, 0, { rumbo: -3 })], 1000);
 const [v] = r.en(1000 + RETRASO - 500);
 assert.ok(Math.cos(v.rumbo - Math.PI) > 0.999);
 assert.equal(v.gesto, 'pinta');
});

test('si el tramo empieza en otro sitio, aparece allí sin caminar', () => {
 const r = new Reproductor(), xs = new Set<number>();
 r.recibir(1, [en(0, 0)], 0);
 r.recibir(1, [en(30_000, 90)], 30_000);
 for (let t = 0; t < 40_000; t += 50) xs.add(r.en(t)[0].x);
 assert.deepEqual([...xs], [0, 90]);
});

test('quien se va acaba su tramo y desaparece; si vuelve, se le ve otra vez', () => {
 const r = new Reproductor();
 r.recibir(1, [en(0, 0), en(2000, 4)], 2000);
 r.sefue(1);
 r.sefue(99);
 assert.equal(r.en(3000).length, 1);
 assert.equal(r.en(2000 + RETRASO + 10).length, 0);
 r.recibir(1, [en(9000, 1)], 9000);
 assert.equal(r.en(20_000).length, 1);
 r.vaciar();
 assert.equal(r.en(20_100).length, 0);
});

test('al cambiar el retraso no salta ni va hacia atrás', () => {
 const r = new Reproductor();
 let x = 0;
 andar(r, 40_000, () => 0, (t, y) => {
  assert.ok(y >= x - 1e-9 && y - x < 0.3, `${t}: ${x} -> ${y}`);
  x = y;
  if (t === 10_000) r.retraso = 4300;
  if (t === 26_000) r.retraso = 2300;
 });
 assert.ok(Math.abs(x - (40_000 - RETRASO) * 0.002) < 0.05);
});

test('no guarda lo ya pasado', () => {
 const r = new Reproductor();
 andar(r, 600_000);
 assert.ok(r.guardadas <= 6, `${r.guardadas}`);
});

test('quien sale de la comisaría aparece allí: no se le ve cruzar el barrio', () => {
 const r = new Reproductor();
 r.recibir(1, [en(0, 0), en(2000, 4)], 2000);
 r.recibir(1, [en(2050, 404), en(4000, 406)], 4000);
 for (let t = 2000; t <= 9000; t += 16) { const [v] = r.en(t); if (v) assert.ok(v.x <= 4.01 || v.x >= 403.99, `${v.x} a los ${t} ms`); }
});
