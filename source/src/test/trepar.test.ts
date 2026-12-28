import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { alturaSuelo, crearMundo, cruzaValla, libre } from '../calle/mundo.ts';
import { Muneco } from '../calle/muneco.ts';
import { Animador, type Pose, poseTrepar } from '../calle/poses.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { pasoTrepar, vallaDelante } from '../calle/trepar.ts';
import { ZONA_PRUEBA } from './zonaPrueba.ts';
import { zonaReal } from './zonaReal.ts';

const M = crearMundo(ZONA_PRUEBA, [[[100, 100], [120, 100]]]), R = crearMundo(zonaReal(), VALLAS, RECINTOS);

test('trepar: solo con la reja delante y a mano', () => {
 const x = vallaDelante(M, [110, 99.2], 0)!;
 assert.ok(x && x.de[1] < 100 && x.a[1] > 100 && libre(M, x.a) && libre(M, x.de));
 assert.ok(vallaDelante(M, [110, 99.2], 0.8), 'de medio lado');
 assert.equal(vallaDelante(M, [110, 99.2], Math.PI), null, 'de espaldas');
 assert.equal(vallaDelante(M, [110, 98.4], 0), null, 'lejos');
 assert.equal(vallaDelante(M, [110, 50], 0), null);
});
test('trepar: dura 1,5 s, pasa por encima y acaba de pie al otro lado', () => {
 const x = vallaDelante(M, [110, 99.4], 0)!, ys: [Punto, number][] = [];
 let t = 0;
 for (let acaba = false; !acaba; t += 1 / 60) { const r = pasoTrepar(M, x, 1 / 60); acaba = r.acaba; ys.push([r.p, r.y]); }
 assert.ok(Math.abs(t - AJUSTES.sigilo.trepar) < 0.05, String(t));
 const [p, y] = ys.at(-1)!;
 assert.deepEqual(p, x.a);
 assert.equal(y, alturaSuelo(M, x.a));
 const cruce = ys.reduce((a, b) => (Math.abs(b[0][1] - 100) < Math.abs(a[0][1] - 100) ? b : a));
 assert.ok(cruce[1] >= 1.6, String(cruce[1]));
 for (let k = 1; k < ys.length; k++) assert.ok(Math.abs(ys[k][1] - ys[k - 1][1]) < 0.15 && Math.hypot(ys[k][0][0] - ys[k - 1][0][0], ys[k][0][1] - ys[k - 1][0][1]) < 0.15, `salto en ${k}`);
});
test('trepar: las 75 rejas se pueden trepar en los dos sentidos', () => {
 VALLAS.forEach(([a, b], n) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: Punto = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], bien = [0, 0];
  for (let t = 0.2; t < l; t += 0.2) [1, -1].forEach((s, k) => {
   const p: Punto = [a[0] + u[0] * t - u[1] * s * 0.6, a[1] + u[1] * t + u[0] * s * 0.6];
   const x = libre(R, p) && vallaDelante(R, p, Math.atan2(u[1] * s, -u[0] * s));
   if (!x) return;
   assert.ok(libre(R, x.a) && libre(R, x.de) && cruzaValla(R, x.de, x.a) && !cruzaValla(R, p, x.de));
   bien[k]++;
  });
  // La 69 de Alberto Aguilera da al borde del mapa: por allí no hay dónde caer.
  if (Math.hypot(a[0] + 6.8, a[1] + 522.4) > 1) assert.ok(bien[0] && bien[1], `valla ${n}: ${bien}`);
 });
});

const g = Muneco.crear(new THREE.MeshToonMaterial());
let r = g.next(); while (!r.done) r = g.next();
const muneco = r.value;
const alto = (p: Pose, hueso: string) => { muneco.poner(p); muneco.colocar([0, 0, 0], 0); muneco.grupo.updateMatrixWorld(true); return muneco.hueso(hueso).getWorldPosition(new THREE.Vector3()).y; };
test('agachado: baja la cabeza, no hunde los pies y se queda quieto', () => {
 for (const velocidad of [0, 1.2]) {
  const a = new Animador();
  let p!: Pose, cabeza = 0;
  for (let k = 0; k < 300; k++) {
   p = a.avanzar({ velocidad, vy: 0, estado: 'suelo', t: 1, agachado: true }, 1 / 60);
   if (k < 60) continue;
   cabeza = Math.max(cabeza, alto(p, 'cabeza'));
   assert.ok(Math.min(alto(p, 'pieI'), alto(p, 'pieD')) > 0.05, String(k));
  }
  assert.ok(cabeza < 1.2, `${velocidad}: ${cabeza}`); // de pie, 1,47
  assert.equal(a.quieto, velocidad === 0);
 }
});
test('trepar: la postura empieza y acaba de pie, y arriba las piernas libran la reja', () => {
 const reposo = new Animador().avanzar({ velocidad: 0, vy: 0, estado: 'suelo', t: 0 }, 1 / 60);
 for (const k of [0, 1]) for (const h of ['cabeza', 'pieI', 'manoD']) assert.ok(Math.abs(alto(poseTrepar(reposo, k), h) - alto(reposo, h)) < 0.02, `${k} ${h}`);
 for (let k = 0.52; k < 0.68; k += 0.02) assert.ok(Math.min(alto(poseTrepar(reposo, k), 'pieI'), alto(poseTrepar(reposo, k), 'pieD')) > 0.3, String(k));
});
