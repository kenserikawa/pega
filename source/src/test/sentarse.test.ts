import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TOBILLO } from '../calle/cuerpo.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Muneco } from '../calle/muneco.ts';
import { poseDibujo } from '../calle/poses.ts';
import { avanzarOjos, avanzarSentada, DE_PIE, HOJA_EN_MANO, puedeLevantarse, quieta, rumboSentado, SENTARSE_S } from '../calle/sentarse.ts';
import { ZONA_PRUEBA } from './zonaPrueba.ts';

const g = Muneco.crear(new THREE.MeshToonMaterial());
let r = g.next(); while (!r.done) r = g.next();
const muneco = r.value;
const en = (hueso: string) => muneco.hueso(hueso).getWorldPosition(new THREE.Vector3());

test('sentado a dibujar: la cadera en el suelo, los pies apoyados, las rodillas arriba y las manos en el cuaderno', () => {
 muneco.poner(poseDibujo()); muneco.colocar([0, 0, 0], Math.PI / 2); muneco.grupo.updateMatrixWorld(true); // mirando a +x
 const cadera = en('pelvis').y;
 assert.ok(cadera > 0.08 && cadera < 0.2, `cadera a ${cadera}`);
 for (const l of ['I', 'D']) {
  assert.ok(Math.abs(en('pie' + l).y - TOBILLO) < 0.02, `pie ${l} a ${en('pie' + l).y}`);
  assert.ok(en('pierna' + l).y > 0.35, `rodilla ${l} a ${en('pierna' + l).y}`);
  const mano = en('mano' + l), d = Math.hypot(mano.x - HOJA_EN_MANO.p[0], mano.y - HOJA_EN_MANO.p[1]);
  assert.ok(d < 0.2, `mano ${l} a ${d} m del cuaderno`);
 }
 assert.ok(en('cabeza').y > HOJA_EN_MANO.p[1] + 0.15);
});

test('sentarse y levantarse: poco a poco, sin pasarse, y sin movimiento de golpe', () => {
 let s = { ...DE_PIE, meta: 1 };
 assert.equal(quieta(s), false);
 s = avanzarSentada(s, SENTARSE_S / 2, false);
 assert.ok(s.k > 0.4 && s.k < 0.6);
 s = avanzarSentada(s, 5, false);
 assert.deepEqual(s, { k: 1, meta: 1 }); assert.equal(quieta(s), true);
 s = avanzarSentada({ ...s, meta: 0 }, SENTARSE_S / 4, false);
 assert.ok(s.k < 1 && s.k > 0);
 assert.deepEqual(avanzarSentada({ k: 0, meta: 1 }, 0.001, true), { k: 1, meta: 1 });
});

test('la cámara entra a medio sentarse, y para levantarse espera a que salga', () => {
 assert.equal(avanzarOjos(0, { k: 0.3, meta: 1 }, 0.1, false), 0);
 const o = avanzarOjos(0, { k: 0.8, meta: 1 }, 0.1, false);
 assert.ok(o > 0 && o < 1); assert.equal(avanzarOjos(o, { k: 1, meta: 1 }, 9, false), 1); assert.equal(avanzarOjos(1, { k: 1, meta: 0 }, 9, false), 0);
 assert.equal(avanzarOjos(0, { k: 0, meta: 1 }, 0.001, true), 1);
 assert.equal(puedeLevantarse(1), false); assert.equal(puedeLevantarse(0), true);
});
test('se sienta hacia donde mira la cámara; junto a una pared, sin meter los pies en ella', () => {
 const m = crearMundo(ZONA_PRUEBA), hacia = (rumbo: number, c: number) => Math.cos(rumbo - c);
 for (const c of [0, 1, 2.5, -2]) assert.ok(hacia(rumboSentado(m, [100, 100], c), c) > 0.5, `cámara ${c}`);
 // La manzana va de 50 a 60: pegado a cada pared, los pies quedan fuera de ella mire a donde mire la cámara.
 for (const [p, n] of [[[55, 49.5], [0, -1]], [[55, 60.5], [0, 1]], [[49.5, 55], [-1, 0]], [[60.5, 55], [1, 0]]] as const) for (let c = 0; c < 6.28; c += 0.4) {
  const a = rumboSentado(m, [p[0], p[1]], c);
  assert.ok(Math.sin(a) * n[0] + Math.cos(a) * n[1] > -0.3, `en ${p}, cámara ${c}: ${a}`);
 }
});
