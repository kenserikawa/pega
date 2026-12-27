import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Brazo, cuerpoPara, type Vec3 } from '../calle/brazo.ts';
import { Muneco } from '../calle/muneco.ts';
import { type Pose, poseReposo } from '../calle/poses.ts';

const g = Muneco.crear(new THREE.MeshToonMaterial());
let r = g.next(); while (!r.done) r = g.next();
const muneco = r.value;
const DT = 1 / 60;
const donde = (h: string) => muneco.hueso(h).getWorldPosition(new THREE.Vector3());
/** El muñeco en el origen, parado (o a `velocidad`), durante `s` segundos con la mano hacia `punto`. */
function correr(b: Brazo, s: number, rumbo = 0, velocidad = 0, cada?: (p: Pose) => void) {
 for (let k = 0; k < Math.round(s * 60); k++) {
  const c = b.avanzar(poseReposo(k * DT), { pies: [0, 0, 0], rumbo, libre: velocidad > 0 }, DT);
  rumbo = c.rumbo;
  muneco.poner(c.pose); muneco.colocar([0, 0, 0], rumbo); muneco.alcanzar(c.punto, c.peso, rumbo);
  muneco.grupo.updateMatrixWorld(true);
  cada?.(c.pose);
 }
 return rumbo;
}
/** Lo que falta de la punta de la mano al punto. */
const falta = (p: Vec3) => muneco.punta(new THREE.Vector3()).distanceTo(new THREE.Vector3(...p));
const pared = (x: number, y: number, z = 0.6): Vec3 => [x, y, z]; // mirando a +z, su derecha es −x

test('la mano llega al punto: a la altura del pecho, abajo, arriba y a los lados', () => {
 for (const p of [pared(0, 1.3), pared(-0.3, 1.3), pared(0.3, 1.2), pared(0, 0.6, 0.5), pared(-0.2, 1.9, 0.4), pared(0, 0.9)]) {
  const b = new Brazo(); b.apuntar(p); correr(b, 2);
  assert.ok(falta(p) < 0.03, `${p}: faltan ${falta(p).toFixed(3)} m`);
 }
});
test('si no llega, apunta: el brazo queda recto hacia el punto', () => {
 for (const p of [pared(0, 1.25, 1.2), pared(0.9, 0.5, 1.2), pared(-0.9, 2, 1.2)]) {
  const b = new Brazo(); b.apuntar(p); correr(b, 2);
  const h = donde('brazoD'), d = new THREE.Vector3(...p).sub(h).normalize(), m = muneco.punta(new THREE.Vector3()).sub(h);
  assert.ok(m.clone().normalize().dot(d) > 0.995, `${p}: ${m.normalize().dot(d)}`);
  assert.ok(m.length() > 0);
 }
});
test('el codo queda por debajo del hombro al trabajar a la altura del pecho, no por encima', () => {
 const p = pared(-0.1, 1.3, 0.4), b = new Brazo(); b.apuntar(p); correr(b, 2);
 assert.ok(donde('anteD').y < donde('brazoD').y - 0.1);
});
test('los pies siguen en el suelo al agacharse y al estirarse', () => {
 for (const p of [pared(0, 0.5, 0.5), pared(0, 1.3), pared(0, 2.1, 0.3)]) {
  const b = new Brazo(); b.apuntar(p); correr(b, 2);
  const bajo = Math.min(donde('pieI').y, donde('pieD').y);
  assert.ok(bajo > 0.05 && bajo < 0.16, `${p}: ${bajo}`);
 }
});
test('cuerpoPara: más bajo, más agachado; a la altura del pecho, casi de pie', () => {
 assert.ok(cuerpoPara(0.5, 0.5).cadera < cuerpoPara(0.5, 0.8).cadera && cuerpoPara(0.5, 0.8).cadera < cuerpoPara(0.5, 1.2).cadera);
 const c = cuerpoPara(0.5, 1.25); assert.ok(c.cadera > 0.85 && c.tronco < 0.15, JSON.stringify(c));
 assert.ok(cuerpoPara(1.2, 1.25).tronco < 0.45, 'lejos no se dobla del todo');
});
test('se gira hacia un punto a su espalda, y con uno a 20° no mueve los pies', () => {
 const b = new Brazo(); b.apuntar([0, 1.3, -0.5]); const r1 = correr(b, 2);
 assert.ok(Math.abs(Math.cos(r1) + 1) < 0.2, `${r1}`);
 const c = new Brazo(); c.apuntar([Math.sin(0.35) * 0.6, 1.3, Math.cos(0.35) * 0.6]); assert.equal(correr(c, 1), 0);
});
test('sigue un punto que se mueve deprisa sin tirones', () => {
 const b = new Brazo(); let k = 0, cuando = 0; const antes = new THREE.Vector3(), ahora = new THREE.Vector3(); let peor = 0;
 b.apuntar(pared(0, 1.65)); correr(b, 1); muneco.punta(antes);
 correr(b, 3, 0, 0, () => { muneco.punta(ahora); { const q = ahora.distanceTo(antes); if (q > peor) { peor = q; cuando = k; } } antes.copy(ahora); k++; const a = k / 15; b.apuntar(pared(Math.sin(a) * 0.35, 1.25 + Math.cos(a * 1.3) * 0.4)); });
 assert.ok(peor < 0.06, `${peor} m en el fotograma ${cuando}`);
 // Y un salto de punta a punta de la pared se recorre, no se teletransporta.
 b.apuntar(pared(-0.3, 1.8)); correr(b, 1); muneco.punta(antes); b.apuntar(pared(0.3, 0.7)); peor = 0;
 correr(b, 1, 0, 0, () => { muneco.punta(ahora); peor = Math.max(peor, ahora.distanceTo(antes)); antes.copy(ahora); });
 assert.ok(peor < 0.25, `${peor} m`);
});
test('al soltar, o al echar a andar, vuelve a su postura y queda quieto', () => {
 for (const andando of [false, true]) {
  const b = new Brazo(); b.apuntar(pared(0, 0.7)); correr(b, 1);
  if (!andando) b.apuntar(null);
  const pose = poseReposo(1), c = (() => { let x; for (let k = 0; k < 90; k++) x = b.avanzar(pose, { pies: [0, 0, 0], rumbo: 0, libre: andando }, DT); return x!; })();
  assert.equal(c.peso, 0); assert.deepEqual(c.pose, pose);
  assert.equal(b.quieto, true);
 }
});
test('con el punto fijo acaba quieto; al moverlo, deja de estarlo', () => {
 const b = new Brazo(); assert.equal(b.quieto, true);
 b.apuntar(pared(0, 1)); assert.equal(b.quieto, false); correr(b, 3); assert.equal(b.quieto, true);
 b.apuntar(pared(0.1, 1)); assert.equal(b.quieto, false);
});
