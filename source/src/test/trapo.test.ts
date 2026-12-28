import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { type Casco, dentroDelCasco, PATRULLA, TURISMO } from '../calle/atropello.ts';
import { MUSLO, PIERNA } from '../calle/cuerpo.ts';
import { cojear, QUIETO } from '../calle/fisica.ts';
import { Muneco } from '../calle/muneco.ts';
import { Animador, poseAndar, poseLevantarse, poseReposo } from '../calle/poses.ts';
import { ejes, NOMBRES, type Puntos, Trapo, type V3 } from '../calle/trapo.ts';

const g = Muneco.crear(new THREE.MeshToonMaterial());
let hecho = g.next();
while (!hecho.done) hecho = g.next();
const MUNECO = hecho.value as Muneco;
const lejos = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dePie = (rumbo: number, x = 0): Puntos => { MUNECO.poner(poseAndar(0.1)); MUNECO.colocar([x, 0, 0], rumbo); return MUNECO.puntos(); };
type Caso = { kmh: number; rumbo?: number; x?: number; casco?: Casco; apartar?: (a: [number, number], p: [number, number], r: number) => [number, number]; suelo?: (x: number, z: number) => number; mirar?: (t: Trapo, coche: number) => void };
/** Un coche hacia +z contra quien está de pie en z = 0; tras el golpe frena. */
function atropellar({ kmh, rumbo = Math.PI / 2, x = 0, casco = TURISMO, apartar, suelo = () => 0, mirar }: Caso): Trapo {
 const t = new Trapo(dePie(rumbo, x), [0, 0, 0]);
 let v = kmh / 3.6, z = -2.45;
 for (let k = 0; k < 420; k++) {
  z += v / 60;
  t.avanzar(1 / 60, { suelo, apartar, coches: [{ p: [0, z], rumbo: 0, velocidad: v, casco, y: suelo(0, z) }] });
  v = Math.max(0, v - 8 / 60);
  mirar?.(t, z);
  if (!v && t.quieto) break;
 }
 return t;
}
const CASOS: Caso[] = [20, 35, 50, 58].flatMap(kmh => [0, 1.6, Math.PI, -2.2].flatMap(rumbo => [0, 0.5, -0.8].map(x => ({ kmh, rumbo, x, casco: kmh === 35 ? PATRULLA : TURISMO }))));

test('de los huesos a los puntos y vuelta: el muñeco no cambia de postura', () => {
 for (const rumbo of [0, 1, 4]) {
  const p = dePie(rumbo);
  MUNECO.trapo(p);
  const q = MUNECO.puntos();
  for (const n of NOMBRES) assert.ok(lejos(p[n], q[n]) < 0.06, `${n}: ${lejos(p[n], q[n]).toFixed(3)}`);
  const e = ejes(p);
  assert.ok(Math.abs(e.frente[0] - Math.sin(rumbo)) < 0.15 && Math.abs(e.frente[2] - Math.cos(rumbo)) < 0.15);
 }
});
/** El cuerpo tal como acaba en cada caso, para no repetir los cálculos. */
const FINALES = new Map<Caso, Puntos>();
test('en 48 atropellos: nada se estira, ni atraviesa el suelo ni el coche, y acaba quieto', () => {
 for (const c of CASOS) {
  const nombre = `${c.kmh} km/h, rumbo ${c.rumbo}, x ${c.x}`;
  let estira = 0, hondo = 0, dentro = 0;
  const t = atropellar({ ...c, mirar: (t, z) => {
   const p = t.puntos;
   for (const n of NOMBRES) { hondo = Math.max(hondo, -p[n][1]); const d = dentroDelCasco(c.casco!, p[n][0], p[n][1], p[n][2] - z, 0.02); dentro = Math.max(dentro, d?.hondo ?? 0); }
   for (const l of ['I', 'D'] as const) estira = Math.max(estira, Math.abs(lejos(p[`cadera${l}`], p[`rodilla${l}`]) / MUSLO - 1), Math.abs(lejos(p[`rodilla${l}`], p[`pie${l}`]) / PIERNA - 1));
  } });
  FINALES.set(c, t.puntos);
  assert.ok(estira < 0.12, `${nombre}: se estira ${estira.toFixed(2)}`);
  assert.ok(hondo < 0.01, `${nombre}: bajo el suelo ${hondo.toFixed(3)}`);
  assert.ok(dentro < 0.08, `${nombre}: dentro del coche ${dentro.toFixed(3)}`);
  assert.ok(t.quieto, `${nombre}: no para (${t.rapidez.toFixed(2)} m/s)`);
  assert.ok(Object.values(t.puntos).flat().every(Number.isFinite));
 }
});
test('a más velocidad, más lejos: a 20 km/h cae al lado y a 50, a 10–25 m', () => {
 const d = [20, 35, 50].map(kmh => atropellar({ kmh }).centro[2]);
 assert.ok(d[0] < 5 && d[1] > d[0] && d[2] > d[1] && d[2] > 10 && d[2] < 25, d.map(x => x.toFixed(1)).join());
});
test('a más de 40 km/h el cuerpo sube al coche o sale por el aire', () => {
 let alto = 0;
 atropellar({ kmh: 50, mirar: t => { alto = Math.max(alto, Math.min(...Object.values(t.puntos).map(p => p[1]))); } });
 assert.ok(alto > 0.5, String(alto));
});
test('rodillas: no se quedan dobladas al revés', () => {
 for (const c of CASOS) {
  const p = FINALES.get(c) ?? atropellar(c).puntos, { derecha } = ejes(p);
  for (const l of ['I', 'D'] as const) {
   const [a, b, d] = [p[`cadera${l}`], p[`rodilla${l}`], p[`pie${l}`]], L = d.map((x, k) => (x - a[k]) / lejos(a, d)) as V3;
   const u: V3 = [derecha[1] * L[2] - derecha[2] * L[1], derecha[2] * L[0] - derecha[0] * L[2], derecha[0] * L[1] - derecha[1] * L[0]], m = Math.hypot(...u);
   if (m > 0.5) assert.ok(b.reduce((s, x, k) => s + ((x - a[k]) * u[k]) / m, 0) > -0.04, `${c.kmh} km/h ${c.rumbo} ${c.x} ${l}`);
  }
 }
});
test('contra una pared: no la atraviesa', () => {
 const t = atropellar({ kmh: 50, apartar: (_a, p, r) => [p[0], Math.min(p[1], 5 - r)], mirar: x => assert.ok(Object.values(x.puntos).every(p => p[2] < 5.02)) });
 assert.ok(t.centro[2] < 5);
});
test('en una cuesta el cuerpo queda sobre ella', () => {
 const suelo = (_x: number, z: number) => z * 0.1, t = atropellar({ kmh: 50, suelo });
 for (const p of Object.values(t.puntos)) assert.ok(p[1] > suelo(0, p[2]) - 0.02 && p[1] < suelo(0, p[2]) + 0.9);
});
test('da casi igual a 30 que a 60 fotogramas: siempre pasos de 1/240 s', () => {
 for (const dt of [1 / 30, 1 / 60, 0.1]) {
  const t = new Trapo(dePie(0), [0, 0, 6]);
  for (let k = 0; k < 3 / dt; k++) t.avanzar(dt, { suelo: () => 0 });
  assert.ok(t.centro[2] > 0.5 && t.centro[2] < 4, `${dt}: ${t.centro[2]}`);
 }
});
test('levantarse: de la foto a de pie, sin saltos', () => {
 const t = atropellar({ kmh: 25 });
 MUNECO.trapo(t.puntos);
 const f = MUNECO.foto(), antes = MUNECO.puntos();
 MUNECO.poner(poseLevantarse(poseReposo(0), 0)); MUNECO.colocar([t.centro[0], 0, t.centro[2]], 0, 1); MUNECO.mezclar(f, 0);
 for (const n of NOMBRES) assert.ok(lejos(antes[n], MUNECO.puntos()[n]) < 0.01, n);
 MUNECO.poner(poseReposo(0)); MUNECO.colocar([0, 0, 0], 0);
 assert.deepEqual([MUNECO.hueso('pelvis').position.x, MUNECO.hueso('pelvis').position.z], [0, 0]);
});
test('cojo: ni corre ni salta, anda despacio y no hunde los pies', () => {
 const o = cojear({ dir: [1, 0], corre: true, saltar: true });
 assert.deepEqual([o.corre, o.saltar, o.dir], [false, false, [1, 0]]);
 assert.ok(o.velocidad! < 1.5);
 assert.deepEqual(cojear(QUIETO).dir, [0, 0]);
 const a = new Animador(), rodillas = { I: 0, D: 0 };
 for (let k = 0; k < 240; k++) {
  const p = a.avanzar({ velocidad: 1.1, vy: 0, estado: 'suelo', t: 0, cojera: 1 }, 1 / 60);
  if (k < 60) continue;
  rodillas.I = Math.min(rodillas.I, p.rodillaI); rodillas.D = Math.min(rodillas.D, p.rodillaD);
  MUNECO.poner(p); MUNECO.colocar([0, 0, 0], 0);
  const q = MUNECO.puntos(), bajo = Math.min(q.pieI[1], q.pieD[1]);
  assert.ok(bajo > 0.05 && bajo < 0.12, `pie a ${bajo}`);
 }
 assert.ok(rodillas.D > rodillas.I * 0.75, `la mala dobla menos: ${rodillas.D} ${rodillas.I}`);
});
