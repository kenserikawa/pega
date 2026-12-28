// Ejecutar: node --test --experimental-strip-types src/test/palomas.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { azar } from '../calle/casas.ts';
import { alturaSuelo, crearMundo, libre, sobreCalzada } from '../calle/mundo.ts';
import { type Paloma, Palomas } from '../calle/palomas.ts';
import { ZONA_PRUEBA } from './zonaPrueba.ts';

const A = AJUSTES.vida.palomas;
const M = crearMundo(ZONA_PRUEBA);
// La acera de la zona de prueba es todo lo que queda a más de 4 m del eje de la calle (z = 0); la casa va de 50 a 60 en x y en z.
const ANCLAS: Punto[] = [[100, 60], [80, 40], [125, 40], [100, 20], [57, 47]];
const QUIETO = { p: [100, 40] as Punto, v: [0, 0] as Punto };
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const nadie = () => false;
/** Avanza `segundos` en pasos de `dt` y devuelve las palomas del último; `mira` las ve en cada paso. */
function pasar(palomas: Palomas, segundos: number, yo = QUIETO, seVe: (p: Punto) => boolean = nadie, mira?: (lista: Paloma[], t: number) => void, dt = 0.1): Paloma[] {
 let lista: Paloma[] = [];
 for (let t = dt; t <= segundos + 1e-9; t += dt) { lista = palomas.avanzar(dt, yo, seVe); mira?.(lista, t); }
 return lista;
}
/** Las bandadas: las palomas que quedan a menos de 8 m unas de otras (las anclas de la prueba están a 20 m o más). */
function bandadas(lista: Paloma[]): Paloma[][] {
 const r: Paloma[][] = [];
 for (const p of lista) { const suya = r.find(b => b.some(q => lejos(q.p, p.p) < 8)); if (suya) suya.push(p); else r.push([p]); }
 return r;
}
const enSuelo = (lista: Paloma[]) => lista.filter(p => p.estado !== 'vuela');
/** Una bandada posada y dónde ponerse para quedar a `d` metros de su paloma más cercana (al este de la que está más al este). */
function junto(lista: Paloma[], d: number): { bandada: Paloma[]; yo: Punto } {
 const bandada = bandadas(enSuelo(lista))[0], punta = bandada.reduce((a, b) => (b.p[0] > a.p[0] ? b : a));
 return { bandada, yo: [punta.p[0] + d, punta.p[1]] };
}

test('los ajustes de las palomas son los del diseño', () => {
 assert.deepEqual(A, { bandadas: 3, min: 3, max: 7, maximo: 21, lejos: 40, cerca: 12, susto: 3.5, sustoCorriendo: 5, corriendo: 4, vuelo: 2.5, sube: 14, descanso: [8, 20] });
});

test('con el jugador quieto, a los 30 s hay de una a tres bandadas de 3 a 7 palomas, ni cerca ni lejos, en suelo libre y fuera de la calzada', () => {
 for (const semilla of [1, 2, 3, 4, 5]) {
  const lista = pasar(new Palomas(M, ANCLAS, azar(semilla)), 30), grupos = bandadas(lista);
  assert.ok(grupos.length >= 1 && grupos.length <= A.bandadas, `semilla ${semilla}: ${grupos.length} bandadas`);
  for (const b of grupos) assert.ok(b.length >= A.min && b.length <= A.max, `semilla ${semilla}: una bandada de ${b.length}`);
  for (const p of lista) {
   const d = lejos(p.p, QUIETO.p);
   assert.ok(d >= A.cerca - 3 && d <= A.lejos + 3, `a ${d} m`);
   assert.ok(libre(M, p.p) && !sobreCalzada(M, p.p), `${p.p} no es acera`);
   assert.ok(p.estado === 'pica' || p.estado === 'anda');
   assert.equal(p.y, alturaSuelo(M, p.p));
   assert.ok(Number.isFinite(p.rumbo) && Number.isFinite(p.fase) && p.t >= 0);
  }
  assert.equal(new Set(lista.map(p => p.id)).size, lista.length, 'cada una con su número');
 }
});

test('ninguna nace a la vista: si se ve todo, no hay palomas; si se ve medio barrio, salen en el otro medio', () => {
 assert.equal(pasar(new Palomas(M, ANCLAS, azar(1)), 60, QUIETO, () => true).length, 0);
 const nacidas = new Map<number, Punto>(), seVe = (p: Punto) => p[0] > 95;
 pasar(new Palomas(M, ANCLAS, azar(2)), 60, QUIETO, seVe, lista => { for (const p of lista) if (!nacidas.has(p.id)) nacidas.set(p.id, [p.p[0], p.p[1]]); });
 assert.ok(nacidas.size >= A.min);
 for (const p of nacidas.values()) assert.ok(!seVe(p), `nació a la vista, en ${p}`);
});

test('prefieren los bancos, las fuentes y los árboles: habiendo anclas a mano, la primera bandada baja junto a una', () => {
 for (const semilla of [1, 2, 3, 4, 5]) {
  const palomas = new Palomas(M, ANCLAS, azar(semilla));
  let primera: Paloma[] = [];
  pasar(palomas, 10, QUIETO, nadie, lista => { if (!primera.length && lista.length) primera = lista.map(p => ({ ...p, p: [p.p[0], p.p[1]] as Punto })); });
  assert.ok(primera.length >= A.min, `semilla ${semilla}`);
  // El centro de la bandada, a 2,5 m del ancla como mucho, y cada paloma a metro y medio del centro.
  for (const p of primera) assert.ok(ANCLAS.some(a => lejos(a, p.p) <= 4 + 1e-9), `semilla ${semilla}: nace en ${p.p}, lejos de todas`);
 }
});

test('sin anclas a mano (ni bancos ni árboles ni fuentes entre 12 y 40 m) bajan a la acera', () => {
 for (const anclas of [[], [[100, 45], [100, 190]]] as Punto[][]) {
  const lista = pasar(new Palomas(M, anclas, azar(1)), 30);
  assert.ok(lista.length >= A.min, `${lista.length} palomas con ${anclas.length} anclas`);
  for (const p of lista) {
   assert.ok(libre(M, p.p) && !sobreCalzada(M, p.p), `${p.p} no es acera`);
   const d = lejos(p.p, QUIETO.p);
   assert.ok(d >= A.cerca - 3 && d <= A.lejos + 3, `a ${d} m`);
  }
 }
});

test('al acercarse andando a 3 m, toda la bandada echa a volar en menos de medio segundo', () => {
 const palomas = new Palomas(M, ANCLAS, azar(3)), { bandada, yo } = junto(pasar(palomas, 30), 3), suyas = new Set(bandada.map(p => p.id));
 const lista = pasar(palomas, 0.45, { p: yo, v: [-1.3, 0] }, nadie, undefined, 0.05);
 const quedan = lista.filter(p => suyas.has(p.id));
 assert.equal(quedan.length, bandada.length);
 assert.ok(quedan.every(p => p.estado === 'vuela'), quedan.map(p => p.estado).join());
 assert.ok(lista.filter(p => !suyas.has(p.id)).every(p => p.estado !== 'vuela'), 'las otras bandadas, lejos, ni se enteran');
});

test('a 4,5 m no se asustan si se va andando, y sí si se llega corriendo', () => {
 const palomas = new Palomas(M, ANCLAS, azar(3)), { bandada, yo } = junto(pasar(palomas, 30), 4.5), suyas = new Set(bandada.map(p => p.id));
 const andando = pasar(palomas, 1, { p: yo, v: [-1.3, 0] }, nadie, undefined, 0.05);
 assert.ok(andando.filter(p => suyas.has(p.id)).every(p => p.estado !== 'vuela'));
 // Otra vez a 4,5 m (en ese segundo se han movido un poco), ahora corriendo.
 const otra = junto(andando.filter(p => suyas.has(p.id)), 4.5);
 const corriendo = pasar(palomas, 0.45, { p: otra.yo, v: [-A.corriendo, 0] }, nadie, undefined, 0.05);
 assert.ok(corriendo.filter(p => suyas.has(p.id)).every(p => p.estado === 'vuela'));
});

test('la que vuela sube sin bajar, se aleja de quien la asustó y desaparece a los 2,5 s; mientras, la zona descansa', () => {
 const palomas = new Palomas(M, ANCLAS, azar(4)), antes = pasar(palomas, 30), { bandada, yo } = junto(antes, 3), suyas = new Set(bandada.map(p => p.id));
 const rastro = new Map<number, { y: number; d: number; t: number; y0: number }>();
 let vistas = 0, maximo = 0;
 const despues = pasar(palomas, 0.5 + A.vuelo + 0.1, { p: yo, v: [-1.3, 0] }, nadie, lista => {
  maximo = Math.max(maximo, lista.length);
  for (const p of lista) {
   if (!suyas.has(p.id) || p.estado !== 'vuela') continue;
   const d = lejos(p.p, yo), r = rastro.get(p.id);
   if (r) {
    assert.ok(p.y >= r.y, `baja de ${r.y} a ${p.y}`);
    assert.ok(d >= r.d - 1e-9, `se acerca: de ${r.d} a ${d}`);
    assert.ok(p.t > r.t && p.t <= A.vuelo + 1e-9);
    assert.ok(Math.hypot(d, p.y - r.y0) > Math.hypot(r.d, r.y - r.y0) - 1e-9);
    vistas++;
   }
   rastro.set(p.id, { y: p.y, d, t: p.t, y0: r?.y0 ?? p.y });
  }
 }, 0.05);
 assert.ok(vistas > 20);
 assert.equal(rastro.size, bandada.length, 'todas volaron');
 for (const r of rastro.values()) assert.ok(r.y - r.y0 > A.sube * 0.8, `sube ${r.y - r.y0} m`);
 assert.ok(despues.every(p => !suyas.has(p.id)), 'ya no están');
 assert.ok(maximo <= A.maximo);
 // Durante el descanso (8 s como poco) no nace ninguna bandada nueva.
 const ids = new Set(despues.map(p => p.id));
 pasar(palomas, A.descanso[0] - 3.5, { p: yo, v: [0, 0] }, nadie, lista => { for (const p of lista) assert.ok(ids.has(p.id), 'una bandada nueva en pleno descanso'); });
});

test('posadas no atraviesan paredes ni se bajan a la calzada, y no se alejan más de 3 m de donde se posó la bandada', () => {
 // Junto a la casa: el ancla está a 3 m de su esquina.
 const yo = { p: [70, 40] as Punto, v: [0, 0] as Punto }, palomas = new Palomas(M, [[57, 47], [56, 46.5], [70, 62], [48, 44]], azar(5));
 const nacio = new Map<number, Punto>(), estados = new Set<string>();
 let movidas = 0;
 pasar(palomas, 180, yo, nadie, lista => {
  for (const p of lista) {
   assert.ok(libre(M, p.p) && !sobreCalzada(M, p.p), `${p.p} no es acera`);
   const de = nacio.get(p.id);
   if (!de) nacio.set(p.id, [p.p[0], p.p[1]]);
   // Nace a metro y medio del centro como mucho, y no pasa de 3 m de él.
   else { assert.ok(lejos(de, p.p) <= 4.5 + 1e-9, `se va a ${lejos(de, p.p)} m`); if (lejos(de, p.p) > 0.3) movidas++; }
   estados.add(p.estado);
  }
 });
 assert.ok(nacio.size >= A.min);
 assert.deepEqual([...estados].sort(), ['anda', 'pica']);
 assert.ok(movidas > 0, 'alguna se pasea');
});

test('nunca hay más de 21, y las bandadas que quedan lejos se retiran: siempre hay alguna cerca de quien anda', () => {
 const anclas: Punto[] = [];
 for (let x = 10; x <= 190; x += 10) for (const z of [12, 30, 80, 120]) anclas.push([x, z]);
 const palomas = new Palomas(M, anclas, azar(6));
 let x = 20, conPalomas = 0, pasos = 0;
 for (let t = 0; t < 240; t += 0.1) {
  x = 20 + ((t * 1.3) % 160); // paseando calle arriba
  const lista = palomas.avanzar(0.1, { p: [x, 8], v: [1.3, 0] }, nadie);
  assert.ok(lista.length <= A.maximo, `${lista.length} palomas`);
  if (t > 30) { pasos++; if (lista.some(p => lejos(p.p, [x, 8]) <= A.lejos + 3)) conPalomas++; }
  for (const p of enSuelo(lista)) assert.ok(lejos(p.p, [x, 8]) <= A.lejos + 20 + 3 + 16, `una paloma olvidada a ${lejos(p.p, [x, 8])} m`);
 }
 assert.ok(conPalomas > pasos * 0.6, `con palomas cerca en ${conPalomas} de ${pasos} pasos`);
});

test('la misma semilla y los mismos pasos dan las mismas palomas; vaciar las quita todas', () => {
 const una = new Palomas(M, ANCLAS, azar(9)), otra = new Palomas(M, ANCLAS, azar(9));
 const copia = (l: Paloma[]) => l.map(p => ({ id: p.id, p: [...p.p], y: p.y, rumbo: p.rumbo, estado: p.estado, t: p.t, fase: p.fase }));
 const a = copia(pasar(una, 45)), b = copia(pasar(otra, 45));
 assert.ok(a.length > 0);
 assert.deepEqual(a, b);
 una.vaciar();
 assert.equal(una.avanzar(0, QUIETO, nadie).length, 0);
 assert.ok(pasar(una, 30).length > 0, 'y vuelven');
});
