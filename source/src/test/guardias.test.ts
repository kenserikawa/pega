import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearJugador } from '../calle/fisica.ts';
import { cabeCamara, crearMundo, estorbo, libre, ponerObstaculos, vistaLibre } from '../calle/mundo.ts';
import { obstaculosBocas } from '../calle/metro.ts';
import { ALTO, crearNoviciado, enPlanta, esDelMetro, NAVE, PUESTOS, RONDA_METRO } from '../calle/noviciado.ts';
import { ABAJO, aLaVista, enMundo, paredEnRayo, sitioTocado, tramos } from '../calle/pared.ts';
import { seVe } from '../calle/persecucion.ts';
import { Portero } from '../calle/portero.ts';
import { terrenoDe } from '../calle/terreno.ts';
import { Transeuntes } from '../calle/transeuntes.ts';
import { bajadasDe, Trenes } from '../calle/trenes.ts';
import { type SucesoVigilante, Vigilante } from '../calle/vigilante.ts';
import { distanciaPintar, posterAMano, puestoParaPegar, puestoParaPintar, zonaParaPintar } from '../calle/zonas.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), N = crearNoviciado(terrenoDe(Z)), M = N.mundo, DT = 1 / 30;
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const azar = (s = 1) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

// ---------- los muros ----------

test('muros del metro: ninguno se mete en lo que se pisa, y sus números no se repiten', () => {
 const ids = N.paredes.map(p => p.id);
 assert.equal(new Set(ids).size, ids.length);
 assert.ok(ids.every(esDelMetro));
 for (const w of N.paredes.filter(p => !p.id.includes('taquilla'))) for (let x = 60; x < 92; x += 0.1) for (let z = -26; z < 118; z += 0.1) {
  const [a, b, , d] = w.planta, l = lejos(a, b), g = lejos(a, d), u = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l, f = ((x - a[0]) * (d[0] - a[0]) + (z - a[1]) * (d[1] - a[1])) / g;
  if (u < 0.05 || u > l - 0.05 || f < 0.05 || f > g - 0.05) continue;
  assert.ok(!N.piezas.some(q => enPlanta(q.planta, [x, z], 1e-9)), `${w.id} tapa ${x.toFixed(1)},${z.toFixed(1)}`);
 }
});
test('muros del metro: tapan la vista entre los dos andenes por el vestíbulo, y de un lado a otro de la vía se ve', () => {
 assert.ok(seVe(M, [77, 50], [87, 50], 30), 'por encima de la vía');
 assert.ok(!seVe(M, [77, 60], [82, -10], 100), 'del andén al vestíbulo, no');
 assert.equal(vistaLibre(M, [82, 107], [82, 95], 12) < 9, true);
});
test('pintar abajo: hay zona en los dos andenes, en los dos vestíbulos y, con la cámara, nunca donde pasa un tren', () => {
 for (const aspecto of [16 / 9, 390 / 844]) for (const p of [[76.5, 20], [76.5, 50], [87.5, 70], [89, -10], [75.6, -10], [90, 102]] as Punto[]) {
  const q = zonaParaPintar(N.pintar, p, [], m => distanciaPintar(aspecto, 60, m));
  assert.ok(typeof q !== 'string', `${p}: ${q}`);
  assert.ok(esDelMetro(q.sitio.tramo.edificio));
  const puesto = puestoParaPintar(N.pintar, q.sitio, p, distanciaPintar(aspecto, 60, { ancho: 2, alto: 1.5, ...q.sitio })), c: Punto = [puesto.camara[0], puesto.camara[2]];
  assert.ok(cabeCamara(N.pintar, c, puesto.camara[1], 0.1), `${p}: la cámara en ${c}`);
  assert.ok(libre(M, puesto.pies), `${p}: los pies en ${puesto.pies}`);
  const { centro } = enMundo(q.sitio.tramo, q.sitio.s, q.sitio.y, 0);
  assert.ok(centro[1] > M.terreno.cota(...p) + ABAJO && centro[1] < M.terreno.cota(...p) + ALTO, `a la altura del andén: ${centro[1]}`);
 }
});
test('pegar abajo: el póster cae en el muro que se toca, y el rayo lo encuentra', () => {
 const p: Punto = [77, 40], s = posterAMano(N.pintar, p);
 assert.ok(s && s.sitio.tramo.edificio === 'metro:noviciado:anden-oeste:' + s.sitio.tramo.edificio.split(':').at(-1));
 const y = N.y.anden + 1.4, g = paredEnRayo(M, p, { origen: [78, y, 40], dir: [-1, 0, 0] });
 assert.ok(g && Math.abs(g.punto[0] - 75) < 1e-6 && Math.abs(g.distancia - 3) < 1e-6);
 const t = sitioTocado(M, p, g.punto, g.normal);
 assert.ok(t && typeof t !== 'string' && Math.abs(t.y - 1.4) < 1e-6);
 assert.ok(aLaVista(M, t.tramo, t.s, 2));
});
test('en las escaleras, la taquilla, la vía y la reja del pasillo no se pinta', () => {
 for (const w of N.paredes) if (!/:(anden|vestibulo|pasillo)/.test(w.id)) assert.equal(tramos(w).length, 0, w.id);
 for (const w of N.paredes) assert.ok(tramos(w).length <= 1);
});

// ---------- los pasajeros ----------

const QUIETO = { delinque: false, atento: true };
test('pasajeros: hay gente, anda por la estación sin salir a la calle ni pisar la vía, y no se atasca', () => {
 const x = new Transeuntes(M, azar(5)), p: Punto = [77, 45], andado = new Map<number, number>(), antes = new Map<number, Punto>();
 for (let t = 0; t < 60; t += DT) {
  x.avanzar(DT, { p, ...QUIETO });
  if (t > 1) assert.ok(x.gente.length >= 4, `solo ${x.gente.length}`);
  for (const g of x.gente) {
   assert.ok(libre(M, g.p) && M.gente!.vale(g.p), `${g.p}`);
   const a = antes.get(g.id);
   if (a) andado.set(g.id, (andado.get(g.id) ?? 0) + lejos(a, g.p));
   antes.set(g.id, g.p);
  }
 }
 assert.ok([...andado.values()].filter(d => d > 20).length >= 4, String([...andado.values()].map(Math.round)));
});
test('pasajeros: te ven, avisan, y ninguno es secreta', () => {
 for (const suerte of [0.85, 0.999]) {
  const x = new Transeuntes(M, () => 0.5, 0);
  x.suerte = suerte;
  x.meter(crearJugador(M, [77, 46], Math.PI));
  const r: string[] = [];
  for (let t = 0; t < 12; t += DT) for (const s of x.avanzar(DT, { p: [77, 40], delinque: true, atento: true })) r.push(s.tipo);
  assert.deepEqual(r, ['visto', 'llama', 'avisa']);
 }
});
test('pasajeros: del tren se bajan hasta llenar la estación, nunca encima de ti; al irte, su llamada se corta', () => {
 const t = new Trenes().lista[0], x = new Transeuntes(M, azar(3)), yo: Punto = [77, 49];
 t.s = 0;
 for (const q of bajadasDe(t)) assert.ok(libre(M, q) && M.gente!.vale(q), `${q}`);
 x.avanzar(DT, { p: yo, ...QUIETO });
 const habia = x.gente.length;
 x.bajan(bajadasDe(t), -Math.PI / 2, yo);
 assert.ok(x.gente.length >= habia && x.gente.length <= M.gente!.cuantos);
 for (const g of x.gente.slice(habia)) assert.ok(lejos(g.p, yo) > 7);
 const y = new Transeuntes(M, () => 0.5, 0);
 y.suerte = 0.85;
 y.meter(crearJugador(M, [77, 46], Math.PI));
 for (let s = 0; s < 4; s += DT) y.avanzar(DT, { p: [77, 40], delinque: true, atento: true });
 assert.equal(y.gente[0].animo, 'llama');
 assert.equal(y.cortar(), true);
 assert.equal(y.gente[0].animo, 'pasa');
 assert.equal(y.cortar(), false);
});

// ---------- el guardia de dentro ----------

const METRO = -1, G = AJUSTES.guardia;
const guardia = () => new Vigilante(N.guardia, RONDA_METRO, { recinto: METRO, ritmo: G, salta: true });
type J = Parameters<Vigilante['avanzar']>[1];
const jug = (p: Punto, mas: Partial<J> = {}): J => ({ p, v: [0, 0], recinto: METRO, agachado: false, caido: false, delinque: false, ...mas });
function correr(x: Vigilante, s: number, j: () => J, hasta?: SucesoVigilante) {
 const r: { t: number; s: SucesoVigilante }[] = [];
 for (let t = 0; t < s; t += DT) { for (const k of x.avanzar(DT, j())) r.push({ t, s: k }); if (hasta && r.at(-1)?.s === hasta) break; }
 return r;
}
test('guardia: su ronda se anda en línea recta y la da entera sin atascarse', () => {
 RONDA_METRO.forEach(({ punto: a }, i) => {
  const b = RONDA_METRO[(i + 1) % RONDA_METRO.length].punto, l = lejos(a, b);
  for (let d = 0; d <= l; d += 0.2) { const q: Punto = [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l]; assert.ok(libre(M, q), `${a} → ${b}: ${q}`); }
 });
 const x = guardia(), vistos = new Set<number>();
 for (let t = 0; t < 260; t += DT) { x.avanzar(DT, jug([64.5, 102], { recinto: null })); const k = RONDA_METRO.findIndex(r => lejos(r.punto, x.agente.p) < 0.6); if (k >= 0) vistos.add(k); }
 assert.equal(vistos.size, RONDA_METRO.length);
});
test('guardia: pasear no le importa; pintar, sí; colarse por los tornos solo le hace sospechar', () => {
 const x = guardia(); x.poner(crearJugador(M, [77, 40], 0));
 const cerca = () => jug([77, 46]);
 const y = new Vigilante(N.guardia, [{ punto: [77, 40], para: 1e9 }, { punto: [77, 41], para: 1 }], { recinto: METRO, ritmo: G, salta: true });
 assert.deepEqual(correr(y, 5, cerca), []);
 assert.equal(y.nota, 0);
 assert.deepEqual(correr(y, 5, () => jug([77, 46], { delinque: 'poco' })), []);
 assert.ok(y.nota > 0.6 && y.nota < 0.75, String(y.nota));
 assert.equal(correr(y, 3, () => jug([77, 46], { delinque: true }), 'descubre').at(-1)?.s, 'descubre');
});
test('guardia: si le avisan va a donde pintabas, te reconoce aunque ya no pintes y, si no hay nadie, vuelve a su ronda', () => {
 const x = guardia();
 x.acudir([87.5, 60]);
 let llega = Infinity;
 for (let t = 0; t < 60; t += DT) { assert.deepEqual(x.avanzar(DT, jug([64.5, 102])), []); if (lejos(x.agente.p, [87.5, 60]) < 2) llega = Math.min(llega, t); }
 assert.ok(llega < 40, `llega a los ${llega} s`);
 assert.ok(['vuelve', 'ronda'].includes(x.fase), x.fase);
 const y = guardia();
 y.acudir([87.5, 60]);
 assert.equal(correr(y, 45, () => jug([87.5, 58]), 'descubre').at(-1)?.s, 'descubre');
});
test('guardia: te sigue a cualquier parte, pasa los tornos, baja a la vía y te coge si te quedas quieto', () => {
 for (const p of [[87, 50], [80.5, 50], [82, -13.5], [82, 106.5], [70, 102.5], [75.6, 7]] as Punto[]) {
  if (!libre(M, p)) assert.fail(`sitio de la prueba: ${p}`);
  const x = guardia();
  x.poner(crearJugador(N.guardia, [77, 48], 0));
  x.acudir(p);
  assert.ok(correr(x, 90, () => jug(p, { delinque: true }), 'atrapado').some(e => e.s === 'atrapado'), `no llega a ${p}: ${x.fase} en ${x.agente.p}`);
 }
});
test('guardia: si te pierde en la vía, sube al andén y sigue la ronda; con un tren llegando no baja', () => {
 const x = guardia();
 x.poner(crearJugador(N.guardia, [80.5, 50], 0));
 x.acudir([80.5, 50]); x.poner(crearJugador(N.guardia, [80.5, 50], 0));
 for (let t = 0; t < 30; t += DT) x.avanzar(DT, jug([80.5, 50], { recinto: null }));
 assert.ok(x.agente.y > N.y.anden - 0.1, `sigue en la vía: ${x.agente.p}`);
 const m = { ...N.guardia, peligro: () => true }, y = new Vigilante(m, RONDA_METRO, { recinto: METRO, ritmo: G, salta: true });
 y.poner(crearJugador(m, [77, 48], Math.PI / 2));
 for (let t = 0; t < 8; t += DT) { y.avanzar(DT, jug([82, 48], { delinque: true })); assert.ok(y.agente.p[0] < NAVE.x - NAVE.via, `baja a ${y.agente.p}`); }
});
test('guardia: al salir a la calle te deja, y queda más atento', () => {
 const x = guardia(); x.poner(crearJugador(M, [77, 40], 0)); x.acudir([77, 44]);
 correr(x, 5, () => jug([77, 46], { delinque: true }), 'descubre');
 assert.ok(x.teSigue);
 assert.deepEqual(x.avanzar(DT, jug([81, -25], { recinto: null })), ['escapa']);
 assert.ok(!x.teSigue);
});

// ---------- los de las entradas ----------

const CALLE = (() => { const m = crearMundo(Z); ponerObstaculos(m, obstaculosBocas()); return m; })();
test('portero: sin persecución no se mueve de su puesto, que deja pasar', () => {
 for (const k of [0, 1]) {
  assert.ok(libre(M, PUESTOS[k]), `${PUESTOS[k]}`);
  const x = new Portero(N, CALLE, k);
  for (let t = 0; t < 5; t += DT) assert.equal(x.avanzar(DT, { p: x.salida, caido: false }, false), null);
  assert.ok(x.quieto && lejos(x.agente.p, PUESTOS[k]) < 1e-9);
 }
});
test('portero: si te persiguen cerca sube, se queda junto a la escalera, y vuelve cuando se acaba', () => {
 for (const k of [0, 1]) {
  const x = new Portero(N, CALLE, k), lejano: Punto = [x.salida[0] + 12, x.salida[1]];
  assert.ok(libre(CALLE, x.salida), `${x.salida}`);
  for (let t = 0; t < 12; t += DT) { assert.equal(x.avanzar(DT, { p: lejano, caido: false }, true), null); if (x.arriba) assert.ok(lejos(x.agente.p, x.salida) <= G.radio + 0.1); }
  assert.ok(x.arriba);
  for (let t = 0; t < 25; t += DT) x.avanzar(DT, { p: lejano, caido: false }, false);
  assert.ok(x.quieto, 'de vuelta');
  for (let t = 0; t < 8; t += DT) x.avanzar(DT, { p: [x.salida[0] + 60, x.salida[1]], caido: false }, true);
  assert.ok(x.quieto, 'lejos de su boca no sube');
 }
});
test('portero: te agarra si te pones a su alcance, te tiene un rato y luego te suelta', () => {
 for (const k of [0, 1]) {
  const x = new Portero(N, CALLE, k), p = x.salida, r: { t: number; s: string }[] = [];
  for (let t = 0; t < 14; t += DT) { const s = x.avanzar(DT, { p, caido: false }, !r.length); if (s) r.push({ t, s }); }
  assert.deepEqual(r.map(e => e.s), ['atrapado', 'echado']);
  assert.ok(Math.abs(r[1].t - r[0].t - AJUSTES.detencion) < 0.2);
  assert.ok(x.quieto || !x.teSigue);
 }
});

// ---------- arreglos de la revisión ----------

test('un tren en el túnel no pilla ni estorba a quien está en el vestíbulo, que queda encima', () => {
 const x = new Trenes(), t = x.lista[0];
 t.fase = 'sale';
 for (let s = -90; s <= 90; s += 1) {
  t.s = s;
  for (const p of [[80.5, -8.5], [82, -10], [83.5, 101], [82, 103]] as Punto[]) assert.ok(!x.pilla(p) && !x.ocupa(p, 0.25) && !x.viene(p, 3), `${p} con el tren en ${s}`);
 }
 t.s = 0;
 assert.ok([80.5, 83.5].some(v => x.pilla([v, 45])), 'en la vía, sí');
});
test('al pintar o pegar detrás de un banco, el muñeco no se queda dentro', () => {
 let n = 0;
 for (const px of [75.7, 88.3]) for (let z = 1; z < 89; z += 0.5) {
  if (estorbo(M, [px, z], 0.25)) continue; // ahí no se puede estar
  const p: Punto = [px, z], s = posterAMano(M, p), q = zonaParaPintar(N.pintar, p, [], m => distanciaPintar(16 / 9, 60, m)), pies: Punto[] = [];
  if (s) pies.push(puestoParaPegar(M, s.sitio, p));
  if (typeof q !== 'string') pies.push(puestoParaPintar(N.pintar, q.sitio, p, 3).pies);
  for (const a of pies) if (lejos(a, p) > 1e-9) { n++; assert.ok(!estorbo(M, a, 0), `${p}: los pies en ${a}`); }
 }
 assert.ok(n > 200, String(n));
});
