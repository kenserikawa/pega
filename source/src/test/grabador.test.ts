// Lo que manda cada navegador de su propio recorrido: poco, y sin perder el camino.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Grabador } from '../calle/red/grabador.ts';
import { leerRuta, type Muestra } from '../comun/recorrido.ts';

const PASO = 100;
type Sitio = Partial<Omit<Muestra, 't'>>;
/** Los recorridos que salen llamando cada 100 ms de `de` a `a` (ms). */
function grabar(g: Grabador, de: number, a: number, donde: (t: number) => Sitio): Muestra[][] {
 const r: Muestra[][] = [];
 for (let t = de; t <= a; t += PASO) {
  const tramo = g.apuntar({ t, x: 0, y: 0, z: 0, rumbo: 0, gesto: 'pie', ...donde(t) });
  if (tramo) r.push(leerRuta(tramo)!);
 }
 return r;
}
const nuevo = (cada: number) => { const g = new Grabador(); g.ritmo(cada); return g; };
const recta = (t: number): Sitio => ({ x: t * 0.002 });
/** Dónde está a los `t` ms según sus muestras. */
function en(m: Muestra[], t: number): [number, number] {
 const i = Math.max(1, m.findIndex(x => x.t >= t)), a = m[i - 1], b = m[i], k = (t - a.t) / (b.t - a.t);
 return [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k];
}

test('a ritmo 0 no se manda nada', () => {
 assert.equal(grabar(new Grabador(), 0, 60_000, recta).length, 0);
});

test('en cuanto hay alguien se dice dónde se está, aunque se esté quieto; y luego nada', () => {
 const g = new Grabador();
 grabar(g, 0, 5000, () => ({ x: 7 }));
 g.ritmo(2);
 const r = grabar(g, 5100, 65_000, () => ({ x: 7 }));
 assert.equal(r.length, 1);
 assert.deepEqual(r[0].map(m => [m.t, m.x]), [[5100, 7]]);
});

test('andando un minuto, uno cada 2 s, o cada 4', () => {
 for (const [cada, min, max] of [[2, 30, 31], [4, 15, 16]]) {
  const r = grabar(nuevo(cada), 0, 60_000, recta);
  assert.ok(r.length >= min && r.length <= max, `${r.length}`);
  for (const m of r.slice(1)) assert.equal(m.length, 2); // en línea recta sobran las de en medio
  for (let i = 1; i < r.length; i++) assert.ok(Math.abs(r[i][0].x - r[i - 1].at(-1)!.x) < 0.02);
 }
});

test('las esquinas y las curvas se conservan', () => {
 const curva = (t: number): Sitio => (t < 3000 ? { x: t * 0.006 } : t < 6000 ? { x: 18, z: (t - 3000) * 0.006 } : { x: 18 + 5 * Math.sin((t - 6000) / 1000), z: 23 - 5 * Math.cos((t - 6000) / 1000) });
 const m = grabar(nuevo(2), 0, 12_000, curva).flat().filter((x, i, l) => !i || x.t > l[i - 1].t);
 for (let t = 0; t <= m.at(-1)!.t; t += PASO) {
  const [x, z] = en(m, t), c = curva(t);
  assert.ok(Math.hypot(x - c.x!, z - (c.z ?? 0)) <= 0.07, `a los ${t} ms`);
 }
});

test('un gesto no se pierde, aunque no se mueva', () => {
 const r = grabar(nuevo(2), 0, 10_000, t => ({ gesto: t >= 3000 && t < 3500 ? 'pega' : 'pie' }));
 assert.deepEqual(r.flat().filter((m, i, l) => !i || m.gesto !== l[i - 1].gesto).map(m => m.gesto), ['pie', 'pega', 'pie']);
 assert.equal(r.flat().find(m => m.gesto === 'pega')!.t, 3000);
});

test('al pararse llega la posición final', () => {
 const r = grabar(nuevo(2), 0, 20_000, t => ({ x: Math.min(t, 4700) * 0.002 }));
 assert.ok(Math.abs(r.flat().at(-1)!.x - 9.4) < 0.011);
 assert.ok(r.length <= 4);
});

test('tras un rato congelada, solo la posición nueva', () => {
 const g = nuevo(2);
 grabar(g, 0, 5500, recta);
 const r = grabar(g, 65_500, 65_500, () => ({ x: 300 }));
 assert.equal(r.length, 1);
 assert.deepEqual(r[0].map(m => m.x), [300]);
});
