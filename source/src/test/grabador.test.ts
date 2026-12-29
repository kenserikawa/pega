// Lo que manda cada navegador de su propio recorrido: poco, y sin perder el camino.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Foto } from '../calle/red/fotoPolicia.ts';
import { Grabador, type Recorrido } from '../calle/red/grabador.ts';
import { type Hace, leerPolicia, type Policia } from '../comun/policia.ts';
import { leerRuta, type Muestra } from '../comun/recorrido.ts';

const PASO = 100;
type Sitio = Partial<Omit<Muestra, 't'>>;
/** Los recorridos que salen llamando cada 100 ms de `de` a `a` (ms). */
function grabar(g: Grabador, de: number, a: number, donde: (t: number) => Sitio): Muestra[][] {
 const r: Muestra[][] = [];
 for (let t = de; t <= a; t += PASO) {
  const tramo = g.apuntar({ t, x: 0, y: 0, z: 0, rumbo: 0, gesto: 'pie', ...donde(t) });
  if (tramo) r.push(leerRuta(tramo.tramo)!);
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

// ---------- con la policía encima ----------

const poli = (id: number, x: number, z = 0, gesto: Hace = 'corre') => ({ id, x, y: 0, z, rumbo: 0, gesto });
const foto = (...polis: Foto['polis']): Foto => ({ fase: 'persecucion', secreta: false, polis, vehiculos: [{ id: 0, clase: 'coche', x: 50, y: 0, z: 0, rumbo: 0, gesto: 'sin' }] });
type Mandado = Recorrido & { t: number; m: Muestra[]; p: Policia | null };
/** Lo mismo que `grabar`, con lo que haya de policía en cada momento. */
function conPolicia(g: Grabador, de: number, a: number, donde: (t: number) => Sitio, que: (t: number) => Foto | null): Mandado[] {
 const r: Mandado[] = [];
 for (let t = de; t <= a; t += PASO) {
  const x = g.apuntar({ t, x: 0, y: 0, z: 0, rumbo: 0, gesto: 'pie', ...donde(t) }, que(t));
  if (x) r.push({ ...x, t, m: leerRuta(x.tramo)!, p: x.policia === undefined ? null : leerPolicia(x.policia)! });
 }
 return r;
}
const quieto = (): Sitio => ({ x: 7 });

test('huyendo un minuto a medio segundo: 120 mensajes, y dicen su ritmo', () => {
 const r = conPolicia(nuevo(0.5), 0, 60_000, recta, t => foto(poli(1, t * 0.002 - 5)));
 assert.ok(r.length >= 119 && r.length <= 121, `${r.length}`);
 assert.ok(r.every(x => x.cada === 0.5 && x.p!.polis[0].id === 1));
});

test('quieto con la policía encima se sigue contando; sin ella, no', () => {
 const r = conPolicia(nuevo(2), 0, 10_000, quieto, t => foto(poli(1, t * 0.001)));
 assert.equal(r.length, 6);
 assert.ok(r.every(x => x.p));
 assert.equal(conPolicia(nuevo(2), 0, 10_000, quieto, () => null).length, 1);
});

test('en cuanto aparece se dice, sin esperar al ritmo', () => {
 const r = conPolicia(nuevo(10), 0, 9000, quieto, t => (t >= 5000 ? foto(poli(1, 3)) : null));
 assert.deepEqual(r.map(x => [x.t, !!x.p]), [[0, false], [5000, true]]);
});

test('cuando ya no queda nadie se dice una vez, aunque se esté quieto', () => {
 const r = conPolicia(nuevo(2), 0, 65_000, quieto, t => (t < 5000 ? foto(poli(1, 3)) : null)).filter(x => x.t >= 5000);
 assert.deepEqual(r.map(x => [x.t, x.p]), [[5000, { fase: 'vuelta', secreta: false, polis: [], vehiculos: [] }]]);
});

test('al frenar el ritmo sigue 6 s deprisa, anunciando ya el lento', () => {
 const g = nuevo(0.5);
 conPolicia(g, 0, 10_000, recta, () => null);
 g.ritmo(2);
 const r = conPolicia(g, 10_100, 30_000, recta, () => null);
 assert.ok(r.every(x => x.cada === 2));
 const pronto = r.filter(x => x.t <= 16_100), luego = r.filter(x => x.t > 16_100);
 assert.ok(pronto.length >= 11 && pronto.length <= 13, `${pronto.length}`);
 for (let i = 1; i < luego.length; i++) assert.equal(luego[i].t - luego[i - 1].t, 2000);
 g.ritmo(0.5);
 conPolicia(g, 30_100, 32_000, recta, () => null);
 g.ritmo(0);
 assert.deepEqual(conPolicia(g, 32_100, 50_000, recta, t => foto(poli(1, t))), []);
});

test('al llegar alguien a mitad de la persecución, lo primero que se manda ya la lleva', () => {
 const g = new Grabador();
 conPolicia(g, 0, 3000, quieto, () => foto(poli(1, 3)));
 g.ritmo(2);
 const [x] = conPolicia(g, 3100, 3100, quieto, () => foto(poli(1, 3)));
 assert.deepEqual([x.p!.polis[0].muestras.length, x.p!.vehiculos.length], [1, 1]);
});

test('el camino de cada policía se conserva, con lo justo', () => {
 const giro = (t: number) => [10 * Math.sin(t / 900), 10 * Math.cos(t / 900)], recto = (t: number) => t * 0.007;
 const r = conPolicia(nuevo(2), 0, 12_000, recta, t => foto(poli(1, recto(t)), poli(2, giro(t)[0], giro(t)[1])));
 for (const x of r.slice(1)) assert.equal(x.p!.polis[0].muestras.length, 2);
 const m = r.flatMap(x => x.p!.polis[1].muestras).filter((x, i, l) => !i || x.t > l[i - 1].t) as unknown as Muestra[];
 for (let t = 0; t <= m.at(-1)!.t; t += PASO) { const [x, z] = en(m, t), c = giro(t); assert.ok(Math.hypot(x - c[0], z - c[1]) <= 0.07, `a los ${t} ms`); }
});

test('uno que llega a mitad empieza ahí, y otro que se va acaba ahí', () => {
 const r = conPolicia(nuevo(2), 0, 6000, recta, t => foto(...(t < 3000 ? [poli(1, t * 0.001)] : [poli(2, t * 0.002)])));
 const [, , , x, y] = [null, ...r];
 assert.deepEqual(x!.p!.polis.map(p => [p.id, p.muestras[0].t, p.muestras.at(-1)!.t]), [[1, 2000, 2900], [2, 3000, 4000]]);
 assert.deepEqual(y!.p!.polis.map(p => p.id), [2]);
});

test('el mensaje más cargado, a 10 s y sin parar de girar, se entiende', () => {
 const loco = (t: number, k: number) => ({ x: Math.sin(t * k) * 9, z: Math.cos(t * k * 1.3) * 9 });
 const r = conPolicia(nuevo(10), 0, 40_000, t => loco(t, 1), t => ({ fase: 'persecucion', secreta: false, polis: [1, 2].map(k => ({ ...poli(k, 0), ...loco(t, k + 2) })), vehiculos: [0, 1].map(id => ({ id, clase: 'moto', y: 0, rumbo: t, gesto: 'con', ...loco(t, id + 5) })) }));
 assert.ok(r.length >= 4);
 assert.ok(r.every(x => x.m && x.p && x.p.vehiculos.length === 2));
});

test('si entre dos mensajes cambian los dos policías, se cuentan los últimos', () => {
 const g = nuevo(10), r = conPolicia(g, 0, 11_000, recta, t => foto(...(t < 5000 ? [poli(1, 1), poli(2, 2)] : [poli(3, 3), poli(4, 4)])));
 assert.deepEqual(r.at(-1)!.p!.polis.map(p => p.id), [3, 4]);
});

test('con prisa, aunque el servidor no lo pida: el primero con policía ya anuncia medio segundo, y al irse vuelve a lo suyo', () => {
 const g = nuevo(2);
 conPolicia(g, 0, 5000, quieto, () => null);
 g.deprisa();
 const r = conPolicia(g, 5100, 9000, quieto, t => foto(poli(1, t * 0.005)));
 assert.deepEqual([r[0].t, r[0].cada], [5100, 0.5]);
 for (const [i, x] of r.entries()) { assert.equal(x.cada, 0.5); if (i) assert.equal(x.t - r[i - 1].t, 500); }
 const luego = conPolicia(g, 9100, 30_000, recta, () => null);
 assert.ok(luego.every(x => x.cada === 2));
 assert.equal(luego.at(-1)!.t - luego.at(-2)!.t, 2000);
 g.deprisa();
 g.ritmo(4);
 assert.equal(conPolicia(g, 30_100, 40_000, recta, t => foto(poli(1, t * 0.005)))[0].cada, 4, 'lo que diga el servidor después, manda');
 g.ritmo(0);
 g.deprisa();
 assert.deepEqual(conPolicia(g, 40_100, 45_000, recta, t => foto(poli(1, t))), []);
});

test('la prisa acaba con la persecución: mientras el policía se va, al ritmo del servidor', () => {
 const g = nuevo(2);
 g.deprisa();
 conPolicia(g, 0, 5000, quieto, t => foto(poli(1, t * 0.005)));
 const r = conPolicia(g, 5100, 30_000, quieto, t => ({ ...foto(poli(1, t * 0.001)), fase: 'vuelta' }));
 assert.ok(r.every(x => x.cada === 2));
 assert.equal(r.at(-1)!.t - r.at(-2)!.t, 2000);
});
