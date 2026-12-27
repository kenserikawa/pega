import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Visor } from '../calle/visible.ts';

const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0], limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [{ id: 'e', planta: [[50, 50], [70, 50], [70, 60], [50, 60], [50, 50]], plantas: 3, altura: 9.6 }],
 calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [],
};
const M = crearMundo(ZONA);
/** Una cámara a 2 m de altura en `p`, mirando hacia +z salvo que se diga. */
function camara(p: Punto, rumbo = 0): THREE.PerspectiveCamera {
 const c = new THREE.PerspectiveCamera(65, 1, 0.2, 600);
 c.position.set(p[0], 2, p[1]);
 c.rotation.set(0, rumbo + Math.PI, 0, 'YXZ');
 return c;
}
const mira = (v: Visor, c: THREE.Camera, p: Punto, dt = 1 / 60, id = 1) => { v.mirar(c); return v.ve(M, id, { p, y: 0 }, dt); };

test('visor: delante se ve y detrás no', () => {
 const c = camara([20, 20]);
 assert.equal(mira(new Visor(), c, [20, 40]), true);
 assert.equal(mira(new Visor(), c, [20, 5]), false);
});
test('visor: justo fuera del borde de la pantalla ya cuenta, por su sombra', () => {
 const c = camara([20, 20]), borde = Math.tan((65 * Math.PI) / 360) * 20;
 assert.equal(mira(new Visor(), c, [20 + borde + 3, 40]), true);
 assert.equal(mira(new Visor(), c, [20 + borde + 9, 40]), false);
});
test('visor: tras un edificio no se ve; asomando por la esquina, sí', () => {
 const c = camara([60, 40]);
 assert.equal(mira(new Visor(), c, [60, 70]), false);
 // Desde [48, 40], la esquina [50, 60] tapa a partir de x ≈ 49 a z = 70.
 const d = camara([48, 40]);
 assert.equal(mira(new Visor(), d, [51, 70]), true);
 assert.equal(mira(new Visor(), d, [60, 70]), false);
});
test('visor: quien deja de estar tapado aparece en 0,1 s como mucho', () => {
 const v = new Visor(), c = camara([60, 40]);
 assert.equal(mira(v, c, [60, 70]), false);
 let t = 0;
 while (!mira(v, c, [60, 45]) && t < 1) t += 1 / 60;
 assert.ok(t <= 0.1, String(t));
});
test('visor: al girar la cámara se ve en ese mismo fotograma', () => {
 const v = new Visor();
 assert.equal(mira(v, camara([20, 20]), [20, 5]), false);
 assert.equal(mira(v, camara([20, 20], Math.PI), [20, 5]), true);
});
test('visor: cada uno lleva su cuenta', () => {
 const v = new Visor(), c = camara([60, 40]);
 assert.equal(mira(v, c, [60, 70], 1 / 60, 1), false);
 assert.equal(mira(v, c, [60, 45], 1 / 60, 2), true);
});
