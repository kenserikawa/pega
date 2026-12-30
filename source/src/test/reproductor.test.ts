// Cómo se ve a los demás: por detrás, por su camino de verdad y sin dar marcha atrás.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Reproductor } from '../calle/red/reproductor.ts';
import { Grabador } from '../calle/red/grabador.ts';
import { Directo } from '../calle/red/directo.ts';
import { type Hace, leerPolicia, type Policia } from '../comun/policia.ts';
import { leerRuta, type Muestra } from '../comun/recorrido.ts';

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

// ---------- cada uno con su retraso, y con su policía ----------

/** Anda a 2 m/s y manda cada `cada` s, diciéndolo. */
const mandar = (r: Reproductor, quien: number, t: number, cada: number, policia?: Policia) => r.recibir(quien, [en(t - cada * 1000, (t - cada * 1000) * 0.002), en(t, t * 0.002)], t, { cada, policia });

test('a cada uno se le ve con el retraso de su ritmo', () => {
 const r = new Reproductor();
 for (let t = 500; t <= 10_000; t += 500) { mandar(r, 1, t, 0.5); if (t % 2000 === 0) mandar(r, 2, t, 2); r.en(t); }
 const v = r.en(10_000), por = (q: number) => 10_000 - v.find(x => x.quien === q)!.x / 0.002;
 assert.ok(Math.abs(por(1) - 800) < 50, `${por(1)}`);
 assert.ok(Math.abs(por(2) - 2300) < 50, `${por(2)}`);
 assert.deepEqual([r.retrasoDe(1), r.retrasoDe(2), r.retrasoDe(3)], [800, 2300, r.retraso]);
});

test('a quien está quieto se le acorta de golpe', () => {
 const r = new Reproductor();
 r.recibir(1, [en(0, 5)], 0, { cada: 2 });
 for (let t = 0; t < 9000; t += 50) r.en(t);
 assert.equal(r.retrasoDe(1), 2300);
 r.recibir(1, [en(9000, 5)], 9000, { cada: 0.5 });
 r.en(9016);
 assert.equal(r.retrasoDe(1), 800);
});

test('en marcha se le acorta poco a poco, sin dar marcha atrás', () => {
 const r = new Reproductor();
 let x = -1, listo = 0;
 for (let t = 0; t <= 20_000; t += 50) {
  if (t <= 8000 ? t && t % 2000 === 0 : t % 500 === 0) mandar(r, 1, t, t <= 8000 ? 2 : 0.5);
  const [v] = r.en(t);
  if (!v) continue;
  assert.ok(v.x >= x - 1e-9 && v.x - x < (x < 0 ? 99 : 0.3), `${t}: ${x} -> ${v.x}`);
  x = v.x;
  if (!listo && r.retrasoDe(1) === 800) listo = t;
 }
 assert.ok(listo > 8500 + 5000 && listo < 8500 + 7000, `${listo}`);
});

test('al acercarse y alejarse cambia el ritmo sin pararse ni saltar', () => {
 for (const ritmos of [[2, 4, 10], [10, 4, 2], [2, 10, 2], [0.5, 4, 10], [2, 4, 2, 4, 2]]) {
  const g = new Grabador(), r = new Reproductor();
  let antes: number | null = null;
  for (let t = 0; t <= ritmos.length * 60_000; t += 100) {
   if (t % 60_000 === 0 && t / 60_000 < ritmos.length) g.ritmo(ritmos[t / 60_000]);
   const m = g.apuntar(en(t, t * 0.002));
   if (m) r.recibir(1, leerRuta(m.tramo)!, t, { cada: m.cada });
   const v = r.en(t)[0];
   if (t < 25_000 || !v) continue;
   if (antes !== null) assert.ok(v.x - antes > 0 && v.x - antes < 0.8, `${ritmos}: ${(v.x - antes).toFixed(2)} m a los ${t}`);
   antes = v.x;
  }
 }
});

test('al frenar el ritmo no se queda parado ni un momento', () => {
 const g = new Grabador(), r = new Reproductor();
 g.ritmo(0.5);
 for (let t = 0; t <= 40_000; t += 100) {
  if (t === 10_000) g.ritmo(2);
  const m = g.apuntar(en(t, t * 0.002));
  if (m) r.recibir(1, leerRuta(m.tramo)!, t, { cada: m.cada });
  for (const k of [0, 50]) { const [v] = r.en(t + k); if (t > 2000) assert.ok(v.velocidad > 1.9, `parado a los ${t + k}`); }
 }
 assert.equal(r.retrasoDe(1), 2300);
});

const con = (fase: Policia['fase'], t0: number, t1: number, ...polis: [number, Hace][]): Policia => ({
 fase, secreta: false, polis: polis.map(([id, gesto]) => ({ id, muestras: [t0, t1].map(t => ({ t, x: t * 0.006, y: 1, z: 3, rumbo: 0.5, gesto })) })),
 vehiculos: [{ id: 0, clase: 'coche', muestras: [{ t: t0, x: 40, y: 0, z: 0, rumbo: 1, gesto: 'sin' }] }],
});

test('su policía va con su mismo retraso, a su velocidad y con lo que hace', () => {
 const r = new Reproductor();
 for (let t = 500; t <= 10_000; t += 500) { mandar(r, 1, t, 0.5, con('persecucion', t - 500, t, [7, 'porra'])); r.en(t); }
 const p = r.en(10_000)[0].policia!, [a] = p.polis;
 assert.deepEqual([p.fase, p.secreta, a.id, a.gesto, a.y, a.z], ['persecucion', false, 7, 'porra', 1, 3]);
 assert.ok(Math.abs(a.x - 9200 * 0.006) < 0.3 && Math.abs(a.velocidad - 6) < 0.01, `${a.x}, ${a.velocidad}`);
 assert.deepEqual(p.vehiculos.map(v => [v.clase, v.x, v.gesto, v.velocidad]), [['coche', 40, 'sin', 0]]);
});

test('nadie se ve antes de aparecer, y la fase cambia cuando toca', () => {
 const r = new Reproductor(), fases: [number, string | undefined, number | undefined][] = [];
 for (let t = 500; t <= 6000; t += 100) {
  if (t % 500 === 0) mandar(r, 1, t, 0.5, t <= 3000 ? con('aviso', t - 500, t) : con('persecucion', t - 500, t, [7, 'corre']));
  const p = r.en(t)[0].policia;
  fases.push([t, p?.fase, p?.polis.length]);
 }
 const t = fases.find(f => f[1] === 'persecucion')![0];
 assert.ok(t >= 3500 && t <= 3900, `${t}`);
 for (const [, fase, n] of fases) if (fase) assert.equal(n, fase === 'persecucion' ? 1 : 0);
});

test('cuando ya no queda nadie desaparecen al acabar su camino, aunque el jugador siga quieto', () => {
 const r = new Reproductor(), nadie: Policia = { fase: 'vuelta', secreta: false, polis: [], vehiculos: [] };
 r.recibir(1, [en(0, 1), en(500, 1)], 500, { cada: 0.5, policia: con('vuelta', 0, 500, [7, 'corre']) });
 r.recibir(1, [en(500, 1), en(600, 1)], 600, { cada: 0.5, policia: nadie });
 assert.equal(r.en(1200)[0].policia!.polis.length, 1);
 assert.equal(r.en(1450)[0].policia, undefined);
 assert.equal(r.en(60_000)[0].policia, undefined);
});

test('uno se va y el otro sigue; y si quien huye se desconecta, se van con él', () => {
 const r = new Reproductor();
 mandar(r, 1, 500, 0.5, con('persecucion', 0, 500, [7, 'corre'], [8, 'corre']));
 mandar(r, 1, 1000, 0.5, con('vuelta', 500, 1000, [8, 'corre']));
 assert.deepEqual(r.en(1200)[0].policia!.polis.map(p => p.id), [7, 8]);
 assert.deepEqual(r.en(1500)[0].policia!.polis.map(p => p.id), [8]);
 r.sefue(1);
 assert.deepEqual(r.en(1900), []);
});

test('si un policía aparece lejos de donde estaba, no corre hasta allí', () => {
 const r = new Reproductor();
 mandar(r, 1, 500, 0.5, con('persecucion', 0, 500, [7, 'corre']));
 const lejos = con('persecucion', 500, 1000, [7, 'corre']);
 lejos.polis[0].muestras.forEach(m => { m.z += 40; });
 mandar(r, 1, 1000, 0.5, lejos);
 for (let t = 500; t < 1800; t += 20) for (const p of r.en(t)[0].policia?.polis ?? []) assert.ok(p.z === 3 || p.z === 43, `${p.z}`);
});

test('no guarda de la policía lo ya pasado', () => {
 const r = new Reproductor();
 for (let t = 500; t <= 100_000; t += 500) { mandar(r, 1, t, 0.5, con('persecucion', t - 500, t, [7, 'corre'], [8, 'corre'])); r.en(t); }
 assert.ok(r.guardadas <= 30, `${r.guardadas}`);
});

test('de un navegador a otro: la policía llega con el recorrido, y la lata se manda y se recibe', () => {
 let ms = 0;
 const van: string[] = [], a = new Directo(m => van.push(JSON.stringify(m)), () => ms), b = new Directo(m => van.push(JSON.stringify(m)), () => ms), latas: number[][] = [];
 a.recibir({ t: 'ritmo', cada: 0.5 });
 a.alLata = (de, poli) => latas.push([de, poli]);
 for (; ms <= 3000; ms += 100) {
  a.apuntar({ x: ms * 0.002, y: 0, z: 0, rumbo: 0, gesto: 'pie' }, { fase: 'persecucion', secreta: true, polis: [{ id: 9, x: 1, y: 0, z: 0, rumbo: 0, gesto: 'corre' }], vehiculos: [] });
  for (const m of van.splice(0)) { const { t, ...x } = JSON.parse(m); assert.equal(t, 'ruta'); assert.ok(leerPolicia(x.policia)); b.recibir({ t: 'ruta', quien: 5, ...x }); }
  b.en();
 }
 const p = b.en()[0].policia!;
 assert.deepEqual([p.secreta, p.polis[0].id], [true, 9]);
 assert.equal(b.retrasoDe(5), 800);
 b.tirar(5, 9);
 assert.deepEqual(van.map(m => JSON.parse(m)), [{ t: 'lata', a: 5, poli: 9 }]);
 a.recibir({ t: 'lata', de: 6, poli: 9 });
 assert.deepEqual(latas, [[6, 9]]);
});

test('si quien huye calla sin despedirse, su policía no se queda clavada; si vuelve, se la ve otra vez', () => {
 const r = new Reproductor();
 mandar(r, 1, 500, 0.5, con('persecucion', 0, 500, [7, 'corre']));
 mandar(r, 1, 1000, 0.5, con('persecucion', 500, 1000, [7, 'corre']));
 assert.equal(r.en(4000)[0].policia!.polis.length, 1, 'un corte corto no la quita');
 const [solo] = r.en(6000);
 assert.equal(solo.policia, undefined);
 assert.equal(solo.quien, 1, 'el muñeco sigue');
 mandar(r, 1, 10_000, 0.5, con('persecucion', 9500, 10_000, [7, 'corre']));
 mandar(r, 1, 10_500, 0.5, con('persecucion', 10_000, 10_500, [7, 'corre']));
 assert.equal(r.en(11_100)[0].policia!.polis.length, 1);
});

test('quien sale de la comisaría aparece allí: no se le ve cruzar el barrio', () => {
 const r = new Reproductor();
 r.recibir(1, [en(0, 0), en(2000, 4)], 2000);
 r.recibir(1, [en(2050, 404), en(4000, 406)], 4000);
 for (let t = 2000; t <= 9000; t += 16) { const [v] = r.en(t); if (v) assert.ok(v.x <= 4.01 || v.x >= 403.99, `${v.x} a los ${t} ms`); }
});
