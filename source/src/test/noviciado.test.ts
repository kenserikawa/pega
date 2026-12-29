import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { camaraDetras, DETRAS } from '../calle/camara.ts';
import { crearJugador, type Jugador, pasoJugador } from '../calle/fisica.ts';
import { enBoca, obstaculosBocas, REBORDE } from '../calle/metro.ts';
import { alturaSuelo, crearMundo, libre, moverCuerpo, ponerObstaculos } from '../calle/mundo.ts';
import { ALTO, BOCAS_NOVICIADO, crearNoviciado, enPlanta, entraEn, haciaFuera, hondo, NAVE, piezaEn, saleDe } from '../calle/noviciado.ts';
import { terrenoDe } from '../calle/terreno.ts';
import { pasoTrepar, type Trepada, vallaDelante } from '../calle/trepar.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), T = terrenoDe(Z), N = crearNoviciado(T), M = N.mundo, DT = 1 / 60, [NORTE, SUR] = BOCAS_NOVICIADO;
const centro = (l: Punto[]): Punto => [l.reduce((s, p) => s + p[0], 0) / l.length, l.reduce((s, p) => s + p[1], 0) / l.length];
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('en el borde de la escalera, el suelo de abajo es el de la calle', () => {
 for (const b of BOCAS_NOVICIADO) for (const x of [-1, -0.5, 0, 0.5, 1]) for (const d of [0, 0.3, 0.7, 1.2]) {
  const p = enBoca(b, [x * (b.ancho / 2 - 0.3), b.largo / 2 - REBORDE + d]);
  assert.ok(Math.abs(alturaSuelo(M, p) - T.cota(p[0], p[1])) < 1e-9, `${p}`);
 }
});
test('ninguna pieza se pisa con otra en planta, y donde se tocan el suelo no da saltos', () => {
 for (const a of N.piezas) for (const b of N.piezas) {
  if (a === b) continue;
  assert.ok(!enPlanta(b.planta, centro(a.planta)), `${a.id} dentro de ${b.id}`);
  for (let i = 0; i < a.planta.length; i++) for (let k = 0; k <= 20; k++) {
   const p = a.planta[i], q = a.planta[(i + 1) % a.planta.length], x: Punto = [p[0] + ((q[0] - p[0]) * k) / 20, p[1] + ((q[1] - p[1]) * k) / 20];
   if (enPlanta(b.planta, x) && ![a.clase, b.clase].includes('via')) assert.ok(Math.abs(a.suelo(x) - b.suelo(x)) < 1e-6, `${a.id}–${b.id}: ${a.suelo(x)} y ${b.suelo(x)}`);
  }
 }
});
test('hay techo de sobra para ir de pie, y siempre por debajo de la calle', () => {
 for (const q of N.piezas) for (let x = 60; x < 92; x += 0.5) for (let z = -26; z < 118; z += 0.5) {
  if (!enPlanta(q.planta, [x, z])) continue;
  const alto = q.techo([x, z]);
  assert.ok(alto - q.suelo([x, z]) >= 1.95, `${q.id} ${x},${z}: ${alto - q.suelo([x, z])}`);
  if (alto < Infinity) assert.ok(alto <= T.cota(x, z) - 0.15, `${q.id} asoma en ${x},${z}`);
 }
});
test('el túnel pasa por debajo de los dos vestíbulos', () => assert.ok(Math.min(N.y.norte, N.y.sur) > N.y.anden + 3.4));

/** Va por los puntos dados andando, y salta los tornos. */
function recorrer(puntos: Punto[]) {
 let j: Jugador = crearJugador(M, puntos[0], 0), sube: Trepada | null = null, saltos = 0, brinco = 0;
 for (const meta of puntos.slice(1)) {
  for (let t = 0; lejos(j.p, meta) > 0.3; t += DT) {
   assert.ok(t < 40, `no llega a ${meta}: se queda en ${j.p.map(v => v.toFixed(1))}`);
   const l = lejos(j.p, meta), dir: Punto = [(meta[0] - j.p[0]) / l, (meta[1] - j.p[1]) / l], y = j.y;
   if (!sube && (sube = vallaDelante(M, j.p, Math.atan2(dir[0], dir[1])))) saltos++;
   if (sube) { const r = pasoTrepar(M, sube, DT); j = { ...j, p: r.p, y: r.y }; if (r.acaba) sube = null; continue; }
   j = pasoJugador(M, j, { dir, corre: true, saltar: false }, DT);
   brinco = Math.max(brinco, Math.abs(j.y - y));
   assert.ok(libre(M, j.p), `${j.p}`);
  }
 }
 return { saltos, brinco };
}
const NORTE_FUERA = enBoca(NORTE, [0, NORTE.largo / 2 - REBORDE + 0.4]), SUR_FUERA = enBoca(SUR, [0, SUR.largo / 2 - REBORDE + 0.4]);

test('se cruza de boca a boca por los dos andenes, ida y vuelta, saltando dos filas de tornos', () => {
 for (const x of [77, 87]) {
  const camino: Punto[] = [NORTE_FUERA, [78.5, -15.6], [78.5, -9.5], [x, -8.5], [x, 6], [x, 92], [x, 101], [87.5, 104], [88.1, 109], SUR_FUERA];
  for (const c of [camino, [...camino].reverse()]) {
   const { saltos, brinco } = recorrer(c);
   assert.equal(saltos, 2);
   assert.ok(brinco < 0.09, `un escalón de ${brinco} m en un fotograma`);
  }
 }
});
test('el pasillo a Plaza de España acaba en la reja', () => {
 recorrer([[80, 102.5], [73, 102.5], [65, 102.5]]);
 assert.ok(moverCuerpo(M, [65, 102.5], [-5, 0])[0] > 64.3);
});
test('ni empujando se atraviesa una pared ni se cae a la vía', () => {
 for (const q of N.piezas) for (let k = 0; k < 24; k++) {
  const de = centro(q.planta), a = (k * Math.PI) / 12;
  if (q.clase === 'calle' || q.clase === 'via' || !libre(M, de)) continue;
  const p = moverCuerpo(M, de, [Math.sin(a) * 60, Math.cos(a) * 60]), en = piezaEn(N, p);
  assert.ok(en && en.clase !== 'via', `${q.id} hacia ${k * 15}°: ${p}`);
 }
});
test('se entra y se sale por el primer peldaño, sin ir y venir en la línea', () => {
 const calle = crearMundo(Z);
 ponerObstaculos(calle, obstaculosBocas());
 for (const b of BOCAS_NOVICIADO) {
  // Andando por la calle hacia la escalera, lo que frena a los demás no impide llegar a donde se cambia de suelo.
  let p = enBoca(b, [0, b.largo / 2 + 2]);
  assert.ok(!entraEn(p) && saleDe(p) === true);
  const d: Punto = [-Math.sin(b.rumbo) * 0.05, -Math.cos(b.rumbo) * 0.05];
  for (let k = 0; k < 100 && !entraEn(p); k++) p = moverCuerpo(calle, p, d);
  assert.ok(entraEn(p) && !saleDe(p), `${p}`);
  assert.ok(libre(M, p));
  const abajo = moverCuerpo(M, p, [d[0] * 40, d[1] * 40]);
  assert.ok(alturaSuelo(M, abajo) < alturaSuelo(M, p) - 0.7);
  for (let k = 0; k < 100 && !saleDe(p); k++) p = moverCuerpo(M, p, [-d[0], -d[1]]);
  assert.ok(saleDe(p) && libre(calle, p));
 }
 assert.ok(!entraEn(centro(N.piezas.find(q => q.id === 'via')!.planta)) && !saleDe([80, 50]));
});
test('hondo: en los vestíbulos sí, en la escalera de la calle no', () => {
 assert.ok(hondo(N, [80, -10]) && hondo(N, [87, 50]) && !hondo(N, enBoca(NORTE, [0, 0])) && !hondo(N, NORTE_FUERA));
});
test('la cámara no se mete en el techo ni en el suelo', () => {
 for (const [x, z] of [[77, 0], [87, -4], [76, 50], [87, 96], [78.5, -10], [72, 102.5]] as Punto[]) for (let k = 0; k < 12; k++) for (const cabeceo of [-1.1, -0.4, 0, 0.6]) {
  const { posicion: [cx, cy, cz] } = camaraDetras(M, [x, alturaSuelo(M, [x, z]), z], (k * Math.PI) / 6, cabeceo, DETRAS), q = piezaEn(N, [cx, cz]);
  assert.ok(q && cy < q.techo([cx, cz]) && cy > q.suelo([cx, cz]), `${x},${z} rumbo ${k * 30} cabeceo ${cabeceo}`);
 }
});
test('la nave tiene su bóveda', () => assert.ok(ALTO > 2 && Math.abs(piezaEn(N, [NAVE.x, 50])!.techo([NAVE.x, 50]) - N.y.anden - 5) < 1e-9));

/** La cámara de detrás, con el jugador en `j`, no asoma por el techo. */
const bajoTecho = (j: Jugador, rumbo: number) => { const { posicion: [x, y, z] } = camaraDetras(M, [j.p[0], j.y, j.p[1]], rumbo, 0, DETRAS); return y <= M.techo!([x, z]) - 0.2; };

test('al saltar un torno ni la cabeza ni la cámara dan con el techo', () => {
 for (const [p, r] of [[[78.5, -12.45], 0], [[78.5, -11.55], Math.PI], [[88, 104.85], 0]] as [Punto, number][]) {
  const x = vallaDelante(M, p, r)!;
  for (let a = { ...crearJugador(M, p, r), acaba: false }; !a.acaba;) { a = { ...a, ...pasoTrepar(M, x, DT) }; assert.ok(a.y + 1.75 < M.techo!(a.p), `cabeza a ${a.y}`); assert.ok(bajoTecho(a, r), `cámara con los pies a ${a.y}`); }
 }
});
test('saltando a la carrera por las escaleras no se asoma por el techo ni se hunde en los peldaños', () => {
 const tramos: [Punto, Punto][] = [[NORTE_FUERA, [78.5, -15.6]], [SUR_FUERA, [88.1, 109]], [[77, -8.3], [77, 6]], [[87, 100.3], [87, 91]]];
 for (const [a, b] of tramos.flatMap(([a, b]) => [[a, b], [b, a]] as [Punto, Punto][])) for (const velocidad of [2, 6, 8]) for (let cuando = 0; cuando < 1; cuando += 0.1) {
  const l = lejos(a, b), dir: Punto = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], r = Math.atan2(dir[0], dir[1]);
  let j = crearJugador(M, a, r), t = 0;
  for (; lejos(j.p, b) > 0.5 && t < 9; t += DT) {
   const y = j.y;
   j = pasoJugador(M, j, { dir, corre: true, saltar: Math.abs(t - (cuando * l) / velocidad) < DT / 2, velocidad }, DT);
   const suelo = alturaSuelo(M, j.p), donde = `${a} a ${velocidad} m/s, z ${j.p[1].toFixed(1)}`;
   assert.ok(j.y >= suelo - 0.02, `hundido ${suelo - j.y} en ${donde}`);
   assert.ok(j.y + 1.75 < M.techo!(j.p), `cabeza fuera en ${donde}`);
   assert.ok(Math.abs(j.y - y) < 0.2, `salto de ${j.y - y} en ${donde}`);
   assert.ok(bajoTecho(j, r), `cámara fuera en ${donde}`);
  }
  assert.ok(t < 9);
 }
});
test('en la boca, la cámara no se mete debajo de la acera', () => {
 for (const b of BOCAS_NOVICIADO) for (const x of [-0.5, 0, 0.5]) for (const d of [-1.5, -0.6, 0, 0.5]) for (let k = 0; k < 24; k++) for (const cabeceo of [0, 0.4, 0.9]) for (const e of [DETRAS, { distancia: 4, lado: 0.2, altura: 1.5 }]) {
  const p = enBoca(b, [x, b.largo / 2 - REBORDE + d]), { posicion: [cx, cy, cz] } = camaraDetras(M, [p[0], alturaSuelo(M, p), p[1]], (k * Math.PI) / 12, cabeceo, e);
  assert.ok(piezaEn(N, [cx, cz]) || cy > T.cota(cx, cz) + 0.1, `${p} rumbo ${k * 15} cabeceo ${cabeceo}: ${T.cota(cx, cz) - cy} m por debajo`);
 }
});
test('perseguido en la escalera, te echan a la acera', () => {
 for (const b of BOCAS_NOVICIADO) for (const x of [-0.7, 0, 0.7]) {
  let p = enBoca(b, [x * (b.ancho / 2 - 0.7), b.largo / 2 - REBORDE - 5]), t = 0;
  for (; !saleDe(p) && t < 4; t += DT) p = haciaFuera(M, p, DT);
  assert.ok(t < 3, `${t} s`);
 }
});
