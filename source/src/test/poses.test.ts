import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { crearJugador, type Jugador, type Orden, pasoJugador, QUIETO } from '../calle/fisica.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Muneco } from '../calle/muneco.ts';
import { Animador, apoyo, cicloDe, type Pose, poseAndar, poseCorrer } from '../calle/poses.ts';
import { ZONA_PRUEBA } from './zonaPrueba.ts';

const g = Muneco.crear(new THREE.MeshToonMaterial());
let r = g.next(); while (!r.done) r = g.next();
const muneco = r.value;
const tobillo = (p: Pose, pie: 'pieI' | 'pieD') => {
 muneco.poner(p); muneco.colocar([0, 0, 0], Math.PI / 2); // mirando a +x
 muneco.grupo.updateMatrixWorld(true);
 return muneco.hueso(pie).getWorldPosition(new THREE.Vector3());
};
const poseA = (v: number, fase: number) => (v <= 2 ? poseAndar(fase) : poseCorrer(fase, v));

for (const v of [2, 3, 6, 7.2, 8]) test(`el pie apoyado no patina a ${v} m/s`, () => {
 const N = 200, T = cicloDe(v), b = apoyo(v);
 for (const [pie, desfase] of [['pieI', 0], ['pieD', 0.5]] as const) {
  let peor = 0;
  for (let k = 2; k / N < b - 0.01; k++) {
   const f = k / N - desfase, d = 1 / N;
   const vx = (tobillo(poseA(v, f), pie).x - tobillo(poseA(v, f - d), pie).x) / (d * T);
   peor = Math.max(peor, Math.abs(vx + v));
  }
  assert.ok(peor <= 0.3, `${pie}: ${peor} m/s`);
 }
});
test('andando siempre hay un pie en el suelo; corriendo, un rato ninguno', () => {
 assert.ok(apoyo(2) > 0.5);
 for (const v of [3, 6, 8]) assert.ok(apoyo(v) < 0.45);
});

const m = crearMundo(ZONA_PRUEBA);
/** Parado, corre, salta corriendo, sigue, para, salta en parado, anda y para. */
function* guion(): Generator<{ j: Jugador; p: Pose; a: Animador; k: number }> {
 const a = new Animador(), ir = (corre: boolean, saltar = false): Orden => ({ dir: [1, 0] as Punto, corre, saltar });
 let j = crearJugador(m, [10, 20], Math.PI / 2);
 for (let k = 0; k < 1020; k++) {
  const t = k / 60;
  const o = t < 1 ? QUIETO : t < 5 ? ir(true, k === 150 || k === 210) : t < 7 ? { ...QUIETO, saltar: k === 330 } : t < 10 ? ir(false) : { ...QUIETO, saltar: k === 630 };
  j = pasoJugador(m, j, o, 1 / 60);
  yield { j, p: a.avanzar({ velocidad: Math.hypot(...j.v), vy: j.vy, estado: j.estado, t: j.t }, 1 / 60), a, k };
 }
}
test('las posturas no dan saltos al cambiar de movimiento', () => {
 let antes: Pose | null = null;
 for (const { p, k } of guion()) {
  for (const [n, x] of Object.entries(p)) {
   assert.ok(Number.isFinite(x), `${n} en ${k}`);
   if (antes) { const d = Math.abs(x - antes[n as keyof Pose]); assert.ok(d < (n === 'cadera' ? 0.06 : 0.35), `${n} cambia ${d.toFixed(2)} en el fotograma ${k}`); }
  }
  antes = { ...p };
 }
});
test('los pies no se hunden, y parado los tiene en el suelo', () => {
 for (const { p, k, j } of guion()) {
  const bajo = Math.min(tobillo(p, 'pieI').y, tobillo(p, 'pieD').y);
  assert.ok(bajo > 0.05, `${bajo} en ${k}`);
  if (j.estado === 'suelo' && j.t > 0.5 && Math.hypot(...j.v) < 0.01) assert.ok(bajo < 0.09, `flota ${bajo} en ${k}`);
 }
});
test('a los 3 s de parado queda quieto del todo; al moverse, deja de estarlo', () => {
 let p: Pose | null = null, a: Animador | null = null;
 for (const x of guion()) { if (x.k === 1019) { p = { ...x.p }; a = x.a; } if (x.k === 780) assert.equal(x.a.quieto, false); }
 assert.equal(a!.quieto, true);
 assert.deepEqual(a!.avanzar({ velocidad: 0, vy: 0, estado: 'suelo', t: 9 }, 1 / 60), p);
 a!.avanzar({ velocidad: 1, vy: 0, estado: 'suelo', t: 9 }, 1 / 60);
 assert.equal(a!.quieto, false);
});
test('en el aire, en parado, encoge las piernas; corriendo, abre la zancada', () => {
 const alto = (velocidad: number) => {
  const a = new Animador();
  let p!: Pose;
  for (let k = 0; k < 20; k++) p = a.avanzar({ velocidad, vy: 0, estado: 'aire', t: k / 60 }, 1 / 60);
  return p;
 };
 const parado = alto(0), corriendo = alto(6);
 assert.ok(tobillo(parado, 'pieI').y > 0.2 && tobillo(parado, 'pieD').y > 0.2);
 assert.ok(Math.abs(corriendo.musloI - corriendo.musloD) > 1, `${corriendo.musloI} ${corriendo.musloD}`);
});
