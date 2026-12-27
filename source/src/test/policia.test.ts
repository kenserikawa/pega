import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { crearJugador } from '../calle/fisica.ts';
import { poseEncogido, poseReposo } from '../calle/poses.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Muneco } from '../calle/muneco.ts';
import { Policia } from '../calle/policia.ts';
import { ZONA_PRUEBA as ZONA } from './zonaPrueba.ts';

const g = Muneco.crear(new THREE.MeshToonMaterial());
let r = g.next(); while (!r.done) r = g.next();
const jugador = r.value;
const M = crearMundo(ZONA);
const sitio = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

test('policía: mismo esqueleto y misma malla que el jugador, con gorra en la cabeza y porra en la mano', () => {
 const p = new Policia(jugador, '#1f3fae'), a = { ...crearJugador(M, [48, 48], 0), porra: 0, golpe: 0 };
 p.poner(a, 1 / 60); p.grupo.updateMatrixWorld(true);
 const mallas: THREE.SkinnedMesh[] = [];
 for (const m of [jugador, p.muneco]) m.grupo.traverse(o => { if (o instanceof THREE.SkinnedMesh) mallas.push(o); });
 assert.equal(mallas[0].geometry, mallas[1].geometry);
 assert.notEqual(mallas[0].material, mallas[1].material, 'cada uno se desvanece por su cuenta');
 assert.notEqual(mallas[0].skeleton, mallas[1].skeleton);
 const gorra = p.grupo.getObjectByName('gorra')!, porra = p.grupo.getObjectByName('porra')!;
 assert.equal(gorra.parent!.name, 'cabeza'); assert.equal(porra.parent!.name, 'manoD');
 const alto = new THREE.Box3().setFromObject(gorra);
 assert.ok(alto.min.y > 1.6 && alto.max.y > 1.75 && alto.max.y < 1.95, `${alto.min.y}–${alto.max.y}`);
 assert.ok(sitio(porra).distanceTo(sitio(p.muneco.hueso('manoD'))) < 0.3);
});
test('policía: al llegar levanta la porra por encima del hombro', () => {
 const p = new Policia(jugador, '#1f3fae'), a = crearJugador(M, [48, 48], 0);
 for (let i = 0; i < 30; i++) p.poner({ ...a, porra: 1, golpe: 0 }, 1 / 60);
 p.grupo.updateMatrixWorld(true);
 assert.ok(sitio(p.muneco.hueso('manoD')).y > sitio(p.muneco.hueso('brazoD')).y + 0.1);
});
test('policía: el porrazo baja la mano hasta la altura de quien está en el suelo', () => {
 const p = new Policia(jugador, '#1f3fae'), a = crearJugador(M, [48, 48], 0), alto = (golpe: number) => {
  p.poner({ ...a, porra: 1, golpe }, 1 / 60); p.grupo.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(p.grupo.getObjectByName('porra')!).min.y;
 };
 for (let i = 0; i < 30; i++) alto(0);
 assert.ok(alto(0) > 1.3); assert.ok(alto(1) < 0.9 && alto(1) > 0.05, String(alto(1)));
});
test('jugador: cae y se queda recogido en el suelo, sin hundirse; al recolocarlo está de pie', () => {
 const huesos = ['pelvis', 'pecho', 'cabeza', 'piernaI', 'piernaD', 'pieI', 'pieD', 'manoI', 'manoD'];
 const ver = (k: number) => { jugador.poner(poseEncogido(poseReposo(0), k, 0)); jugador.colocar([0, 0, 0], 0.7, k); jugador.grupo.updateMatrixWorld(true); return huesos.map(h => sitio(jugador.hueso(h))); };
 const suelo = ver(1);
 assert.ok(suelo.every(v => v.y > 0.03 && v.y < 0.5), suelo.map(v => v.y.toFixed(2)).join());
 assert.ok(suelo.every(v => Math.hypot(v.x, v.z) < 0.75), 'hecho un ovillo');
 assert.ok(suelo[7].distanceTo(suelo[2]) < 0.4 && suelo[8].distanceTo(suelo[2]) < 0.4, 'las manos cubren la cabeza');
 assert.ok(ver(0)[2].y > 1.4);
});
